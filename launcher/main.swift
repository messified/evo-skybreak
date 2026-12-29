import AppKit
import CoreImage
import Foundation

private let fm = FileManager.default
private let args = Array(CommandLine.arguments.dropFirst())
private let diagnostics: URL? = {
    guard let i = args.firstIndex(of:"--verify-directory") else { return nil }
    guard i+1 < args.count, args[i+1].hasPrefix("/") else { exit(64) }
    let dir = URL(fileURLWithPath:args[i+1],isDirectory:true)
    var isDir: ObjCBool = false
    guard fm.fileExists(atPath:dir.path,isDirectory:&isDir),isDir.boolValue else { exit(64) }
    return dir
}()

private func qrCode(_ value: URL) throws -> CGImage {
    guard let filter = CIFilter(name:"CIQRCodeGenerator") else { throw LocalError.noCode }
    filter.setValue(Data(value.absoluteString.utf8), forKey:"inputMessage")
    filter.setValue("M", forKey:"inputCorrectionLevel")
    guard let qr = filter.outputImage else { throw LocalError.noCode }
    let n = Int(qr.extent.width)
    let scale = 12
    let side = (n+8)*scale
    guard let raw = qr.cgImage ?? CIContext().createCGImage(qr,from:qr.extent),
          let canvas = CGContext(data:nil,width:side,height:side,bitsPerComponent:8,bytesPerRow:0,
            space:CGColorSpaceCreateDeviceGray(),bitmapInfo:CGImageAlphaInfo.none.rawValue)
            else { throw LocalError.noCode }
    canvas.interpolationQuality = .none
    canvas.setFillColor(gray:1,alpha:1)
    canvas.fill(CGRect(x:0,y:0,width:side,height:side))
    canvas.draw(raw, in:CGRect(x:4*scale,y:4*scale,width:n*scale,height:n*scale))
    guard let result = canvas.makeImage() else { throw LocalError.noCode }
    return result
}

private struct Session {
    let server: GameServer
    let code: CGImage
    init() throws {
        guard let page = Bundle.main.url(forResource:"index",withExtension:"html") else { throw LocalError.missingGame }
        let active = try GameServer(page:Data(contentsOf:page,options:.mappedIfSafe))
        let qr = try qrCode(active.url)
        server = active
        code = qr
        if let dir=diagnostics {
            guard let png = NSBitmapImageRep(cgImage:qr).representation(using:.png,properties:[:])
                else { throw LocalError.noCode }
            try png.write(to:dir.appendingPathComponent("code.png"), options:.withoutOverwriting)
            try Data((active.url.absoluteString+"\n").utf8).write(
                to:dir.appendingPathComponent("link.txt"), options:.withoutOverwriting)
        }
    }
}

private func message(_ error:Error) -> String {
    switch error {
    case LocalError.noLAN: return "Connect this Mac to a private Wi-Fi network and try again."
    case LocalError.missingGame: return "The game file is missing. Please rebuild this app."
    case LocalError.noCode: return "The QR code could not be generated."
    case LocalError.failed: return "The local game could not start. Check your network and try again."
    default: return "Unable to open the game. Check your files and try again."
    }
}

private func writeError(_ error:Error) {
    if let dir = diagnostics {
        try? Data(message(error).utf8).write(to:dir.appendingPathComponent("error.txt"),options:.withoutOverwriting)
    }
}

// The diagnostic launch has a short lifetime unless the user has the app open.
if diagnostics != nil && !args.contains("--show-window") {
    do {
        let s = try Session()
        withExtendedLifetime(s) { Thread.sleep(forTimeInterval:120) }
        s.server.stop()
        exit(0)
    } catch {
        writeError(error)
        exit(1)
    }
}

private func color(_ hex: Int) -> NSColor {
    NSColor(srgbRed:CGFloat((hex>>16)&255)/255,green:CGFloat((hex>>8)&255)/255,
            blue:CGFloat(hex&255)/255,alpha:1)
}

private class Sky: NSView {
    override var isFlipped:Bool { true }
    let hero = Bundle.main.url(forResource:"EVO",withExtension:"png").flatMap {NSImage(contentsOf:$0)}
    override func draw(_ dirtyRect:NSRect) {
        NSGradient(starting:color(0x101f3b),ending:color(0x070e20))?.draw(in:bounds,angle:42)
        NSGradient(starting:color(0x225481),ending:color(0x163866).withAlphaComponent(0))?.draw(
            fromCenter:NSPoint(x:499,y:227),radius:3,toCenter:NSPoint(x:499,y:227),radius:245,
            options:[.drawsBeforeStartingLocation])
        for i in 0..<49 {
            let x=CGFloat((i*127)%330)+337, y=CGFloat((i*103)%351)+48
            color(i%3==0 ? 0xffc64f : 0x5af0ff).withAlphaComponent(0.37).setFill()
            let d=CGFloat(i%3+1)
            NSBezierPath(ovalIn:NSRect(x:x,y:y,width:d,height:d)).fill()
        }
        for i in 0..<3 {
            let h=CGFloat(i*9+19)
            let ring=NSBezierPath(ovalIn:NSRect(x:360-CGFloat(i*11),y:392-h/2,width:280+CGFloat(i*22),height:h))
            color(0x44e7ef).withAlphaComponent(0.49-CGFloat(i)*0.14).setStroke()
            ring.lineWidth=1.6
            ring.stroke()
        }
        if let hero=hero {
            let h:CGFloat=352
            let w=hero.size.width/hero.size.height*h
            hero.draw(in:NSRect(x:500-w/2,y:48,width:w,height:h),from:.zero,operation:.sourceOver,
                      fraction:1,respectFlipped:true,hints:nil)
        }
    }
}

private final class ScanView:NSView {
    var code:CGImage? {didSet{needsDisplay=true}}
    override func draw(_ dirtyRect:NSRect) {
        guard let code=code,let context=NSGraphicsContext.current?.cgContext else {return}
        let dots=code.width/12
        let side=CGFloat(dots)*floor(bounds.width/CGFloat(dots))
        let pad=floor((bounds.width-side)/2)
        NSColor.white.setFill()
        NSBezierPath(roundedRect:bounds,xRadius:17,yRadius:17).fill()
        context.interpolationQuality = .none
        context.draw(code,in:CGRect(x:pad,y:pad,width:side,height:side))
    }
}

private final class Action:NSButton {
    var bright=false
    override func resetCursorRects() { addCursorRect(bounds,cursor:.pointingHand) }
    override func draw(_ dirtyRect:NSRect) {
        let panel=NSBezierPath(roundedRect:bounds.insetBy(dx:1,dy:1),xRadius:13,yRadius:13)
        let fill = bright ? color(0xffc343) : color(0x213658)
        fill.withAlphaComponent(isHighlighted ? 0.68 : 1).setFill()
        panel.fill()
        if !bright { color(0x415875).setStroke(); panel.stroke() }
        let a:[NSAttributedString.Key:Any]=[.foregroundColor:bright ? color(0x111b34) : NSColor.white,
                                            .font:NSFont.systemFont(ofSize:16,weight:.bold)]
        let t=NSAttributedString(string:title,attributes:a)
        t.draw(at:NSPoint(x:(bounds.width-t.size().width)/2,y:(bounds.height-t.size().height)/2))
    }
}

private final class App:NSObject,NSApplicationDelegate {
    private var window:NSWindow!
    private var session:Session?
    private let screen=Sky(frame:NSRect(x:0,y:0,width:680,height:502))
    private let qr=ScanView(frame:NSRect(x:38,y:159,width:238,height:238))
    private let status=NSTextField(labelWithString:"")
    private let text=NSTextField(wrappingLabelWithString:"")
    private let share=Action()
    private let play=Action()
    private let foot=NSTextField(labelWithString:"")
    private func label(_ view:NSTextField,_ s:String,_ rect:NSRect,_ size:CGFloat,_ weight:NSFont.Weight,_ c:Int) {
        view.frame=rect
        view.stringValue=s
        view.font=NSFont.systemFont(ofSize:size,weight:weight)
        view.textColor=color(c)
        screen.addSubview(view)
    }
    private func button(_ b:Action,_ name:String,_ rect:NSRect,_ sel:Selector) {
        b.frame=rect; b.title=name; b.target=self; b.action=sel; b.isBordered=false
        b.setButtonType(.momentaryPushIn)
        b.setAccessibilityLabel(name)
        screen.addSubview(b)
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        let w=NSWindow(contentRect:screen.frame, styleMask:[.titled,.closable,.miniaturizable,.fullSizeContentView],
                       backing:.buffered,defer:false)
        w.appearance = NSAppearance(named:.darkAqua)
        w.title="EVO Skybreak"
        w.titleVisibility = .hidden
        w.titlebarAppearsTransparent=true
        w.isMovableByWindowBackground=true
        w.isReleasedWhenClosed=false
        w.contentView=screen
        w.center()
        window=w
        let menu=NSMenu()
        let item=NSMenuItem()
        menu.addItem(item)
        let actions=NSMenu()
        actions.addItem(withTitle:"Close",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        actions.addItem(withTitle:"Quit EVO Skybreak",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        item.submenu=actions
        NSApplication.shared.mainMenu=menu
        label(NSTextField(labelWithString:""),"EVO",NSRect(x:36,y:49,width:83,height:44),35,.black,0xffffff)
        label(NSTextField(labelWithString:""),"SKYBREAK",NSRect(x:118,y:49,width:237,height:44),35,.black,0xffc343)
        label(status,"",NSRect(x:390,y:16,width:260,height:20),13,.semibold,0x85ebce)
        status.alignment = .right
        label(text,"",NSRect(x:37,y:98,width:324,height:54),17,.medium,0xdce9ff)
        label(foot,"",NSRect(x:36,y:469,width:607,height:24),14,.medium,0xabc2d9)
        foot.alignment = .center
        screen.addSubview(qr)
        button(share,"Copy link",NSRect(x:36,y:414,width:252,height:46),#selector(copyLink))
        share.bright=true
        button(play,"Play on this Mac",NSRect(x:303,y:414,width:340,height:46),#selector(playNow))
        start()
        w.makeKeyAndOrderFront(nil)
        NSApplication.shared.activate(ignoringOtherApps:true)
    }
    private func start() {
        do {
            let s=try Session()
            session=s
            qr.code=s.code
            status.stringValue="●  Ready on your network"
            status.textColor=color(0x85ebce)
            text.stringValue="On the same Wi-Fi, scan with the iPad\ncamera and open the link in Safari."
            foot.stringValue="Keep this window open while you play. Closing it turns off the link."
            share.title="Copy link"
        } catch {
            writeError(error)
            status.stringValue="●  Offline"
            status.textColor=color(0xffc343)
            text.stringValue="Play on this Mac or connect to Wi-Fi\nto play on iPad."
            foot.stringValue=message(error)
            share.title="Try again"
        }
        share.setAccessibilityLabel(share.title)
    }
    @objc private func copyLink() {
        guard let s=session else { start(); return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(s.server.url.absoluteString,forType:.string)
        share.title="Link copied"
        DispatchQueue.main.asyncAfter(deadline:.now()+1.8) { [weak self] in self?.share.title="Copy link" }
    }
    @objc private func playNow() {
        if let url=Bundle.main.url(forResource:"index",withExtension:"html") {
            NSWorkspace.shared.open(url)
        }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification:Notification) { session?.server.stop() }
}

private let app=NSApplication.shared
private let delegate=App()
app.setActivationPolicy(.regular)
app.delegate=delegate
app.run()
