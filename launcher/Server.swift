import Foundation
import Darwin
import Security

// Accept IPv4 clients on one active, private Ethernet or Wi-Fi subnet.
// Bluetooth, VPN, peer-to-peer and public addresses are not fallbacks.
private struct LAN {
    var name: String
    var host: UInt32
    var mask: UInt32
    var ip: String {
        [24, 16, 8, 0].map { String((host >> $0) & 255) }.joined(separator: ".")
    }

    private static func local(_ ip: UInt32) -> Bool {
        ip >> 24 == 10 || ip >> 20 == 0xac1 || ip >> 16 == 0xc0a8
    }
    func allows(_ peer: in_addr) -> Bool {
        let ip = UInt32(bigEndian: peer.s_addr)
        return Self.local(ip) && (ip & mask) == (host & mask)
    }

    static func active() -> LAN? {
        var head: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&head) == 0, let first = head else { return nil }
        defer { freeifaddrs(first) }
        var candidates = [LAN]()
        var current = head
        while let p = current {
            let item = p.pointee
            current = item.ifa_next
            guard let ptr = item.ifa_addr, let net = item.ifa_netmask,
                  ptr.pointee.sa_family == AF_INET, net.pointee.sa_family == AF_INET else { continue }
            let flags = Int32(item.ifa_flags)
            let name = String(cString: item.ifa_name)
            guard name.hasPrefix("en"), name.dropFirst(2).allSatisfy({$0.isNumber}),
                  flags & IFF_UP != 0, flags & IFF_RUNNING != 0,
                  flags & (IFF_LOOPBACK | IFF_POINTOPOINT) == 0 else { continue }
            let host = UInt32(bigEndian: UnsafeRawPointer(ptr).load(as: sockaddr_in.self).sin_addr.s_addr)
            let mask = UInt32(bigEndian: UnsafeRawPointer(net).load(as: sockaddr_in.self).sin_addr.s_addr)
            guard local(host), mask >= 0xff000000, ~mask & (~mask &+ 1) == 0 else { continue }
            candidates.append(.init(name:name,host:host,mask:mask))
        }
        return candidates.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }.first
    }
}

enum LocalError: Error { case noLAN, failed, missingGame, noCode, badArguments }

final class GameServer {
    private let listener: DispatchSourceRead
    let url: URL
    init(page: Data) throws {
        guard !page.isEmpty else { throw LocalError.missingGame }
        guard let lan = LAN.active() else { throw LocalError.noLAN }
        var entropy = [UInt8](repeating: 0, count: 16)
        guard SecRandomCopyBytes(kSecRandomDefault, entropy.count, &entropy) == errSecSuccess else {
            throw LocalError.failed
        }
        let path = "/" + entropy.map { String(format: "%02x", $0) }.joined() + "/"
        let fd = socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else { throw LocalError.failed }
        var ready = false
        defer { if !ready { Darwin.close(fd) } }
        var addr = sockaddr_in()
        var len = socklen_t(MemoryLayout<sockaddr_in>.size)
        addr.sin_len = UInt8(len)
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = 0
        addr.sin_addr = in_addr(s_addr:lan.host.bigEndian)
        var idx = if_nametoindex(lan.name)
        guard idx > 0,
              setsockopt(fd, IPPROTO_IP, IP_BOUND_IF, &idx, socklen_t(MemoryLayout.size(ofValue:idx))) == 0,
              fcntl(fd,F_SETFL,O_NONBLOCK) == 0,
              withUnsafePointer(to:&addr,{pointer in
                  pointer.withMemoryRebound(to:sockaddr.self,capacity:1){bind(fd,$0,len)}
              }) == 0, listen(fd,8) == 0,
              withUnsafeMutablePointer(to:&addr,{pointer in
                  pointer.withMemoryRebound(to:sockaddr.self,capacity:1){getsockname(fd,$0,&len)}
              }) == 0 else { throw LocalError.failed }
        let port = UInt16(bigEndian:addr.sin_port)
        let host = "\(lan.ip):\(port)"
        guard let link = URL(string:"http://\(host)\(path)") else { throw LocalError.failed }
        url = link
        let queue = DispatchQueue(label:"local.skybreak.listener",qos:.userInitiated)
        let available = DispatchSemaphore(value:6)
        let source = DispatchSource.makeReadSource(fileDescriptor:fd,queue:queue)
        listener = source
        source.setEventHandler {
            for _ in 0..<12 {
                var remote = sockaddr_in()
                var length = socklen_t(MemoryLayout<sockaddr_in>.size)
                let client = withUnsafeMutablePointer(to:&remote) { peer in
                    peer.withMemoryRebound(to:sockaddr.self,capacity:1){ Darwin.accept(fd,$0,&length) }
                }
                if client < 0 { return }
                guard lan.allows(remote.sin_addr), available.wait(timeout:.now()) == .success else {
                    Darwin.close(client)
                    continue
                }
                DispatchQueue.global(qos:.userInitiated).async {
                    defer { Darwin.close(client); available.signal() }
                    Self.respond(client, host:host, path:path, page:page)
                }
            }
        }
        source.setCancelHandler { Darwin.close(fd) }
        ready = true
        source.resume()
    }
    func stop() { listener.cancel() }
    deinit { stop() }

    private static func sendAll(_ fd:Int32, _ data:Data) -> Bool {
        data.withUnsafeBytes { ptr in
            guard let base = ptr.baseAddress else { return data.isEmpty }
            var offset = 0
            while offset < ptr.count {
                let n = Darwin.send(fd,base.advanced(by:offset),ptr.count-offset,0)
                if n < 0 && errno == EINTR { continue }
                if n < 1 { return false }
                offset += n
            }
            return true
        }
    }
    private static func respond(_ fd:Int32, host:String, path:String, page:Data) {
        var yes:Int32 = 1
        var timeout = timeval(tv_sec:5,tv_usec:0)
        let n = socklen_t(MemoryLayout<timeval>.size)
        guard fcntl(fd,F_SETFL,0) == 0,
              setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,4) == 0,
              setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,n) == 0,
              setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,n) == 0 else { return }
        var head = Data()
        let end = Data("\r\n\r\n".utf8)
        var buf = [UInt8](repeating:0,count:2048)
        let start = DispatchTime.now().uptimeNanoseconds
        while head.range(of:end) == nil {
            guard head.count < 16384, DispatchTime.now().uptimeNanoseconds-start < 6_000_000_000 else { return }
            let got = Darwin.recv(fd,&buf,buf.count,0)
            if got <= 0 { return }
            head.append(contentsOf:buf[0..<got])
        }
        let lines = String(decoding:head,as:UTF8.self).components(separatedBy:"\r\n")
        let first = lines[0].split(separator:" ")
        let hosts = lines.dropFirst().prefix(while:{!$0.isEmpty}).filter{$0.lowercased().hasPrefix("host:")}
        guard first.count == 3, first[0] == "GET" || first[0] == "HEAD",
              first[1] == path, first[2] == "HTTP/1.1" || first[2] == "HTTP/1.0",
              hosts.count == 1, hosts.first?.dropFirst(5).trimmingCharacters(in:.whitespaces) == host else {
            _ = sendAll(fd,Data("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".utf8))
            return
        }
        let response = [
            "HTTP/1.1 200 OK","Content-Type: text/html; charset=utf-8",
            "Content-Length: \(page.count)","Cache-Control: no-store","X-Content-Type-Options: nosniff",
            "Referrer-Policy: no-referrer","X-Frame-Options: DENY",
            "Content-Security-Policy: default-src 'none'; img-src data: blob:; script-src 'unsafe-inline' blob: data:; style-src 'unsafe-inline' data:; font-src data: blob:; media-src data: blob:; worker-src blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
            "Connection: close","",""
        ].joined(separator:"\r\n")
        if sendAll(fd,Data(response.utf8)), first[0] == "GET" { _ = sendAll(fd,page) }
    }
}
