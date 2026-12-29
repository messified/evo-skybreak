import Foundation
import CoreGraphics
import ImageIO

let input = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2])
func block(_ type:String, _ bytes:Data) -> Data {
    var header = Data(type.utf8)
    var payload = UInt32(bytes.count+8).bigEndian
    withUnsafeBytes(of:&payload){header.append(contentsOf:$0)}
    header.append(bytes)
    return header
}
var payload=Data()
guard let source = CGImageSourceCreateWithURL(input as CFURL, nil),
      let hero = CGImageSourceCreateImageAtIndex(source, 0, nil) else {exit(1)}
for (tag,n) in [("icp4",16),("icp5",32),("icp6",64),("ic07",128),("ic08",256),("ic09",512),("ic10",1024)] {
        let rgb = CGColorSpaceCreateDeviceRGB()
        guard let c = CGContext(data:nil,width:n,height:n,bitsPerComponent:8,bytesPerRow:n*4,
            space:rgb,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else {exit(1)}
        c.scaleBy(x:CGFloat(n)/1024,y:CGFloat(n)/1024)
        c.addPath(CGPath(roundedRect:CGRect(x:47,y:47,width:930,height:930),
                         cornerWidth:208,cornerHeight:208,transform:nil))
        c.clip()
        let stops:[CGFloat] = [0.13,0.37,0.62,1, 0.019,0.071,0.138,1]
        if let gradient = CGGradient(colorSpace:rgb,colorComponents:stops,locations:nil,count:2) {
            c.drawLinearGradient(gradient,start:CGPoint(x:520,y:965),end:CGPoint(x:512,y:72),
                                 options:[.drawsBeforeStartLocation,.drawsAfterEndLocation])
        }
        c.interpolationQuality = .high
        let face = hero.cropping(to:CGRect(x:242,y:0,width:721,height:810))!
        c.draw(face,in:CGRect(x:62,y:-88,width:900,height:1011))
        let png=NSMutableData()
        guard let encoder = CGImageDestinationCreateWithData(png,"public.png" as CFString,1,nil),
              let out = c.makeImage() else {exit(1)}
        CGImageDestinationAddImage(encoder,out,nil)
        if !CGImageDestinationFinalize(encoder) {exit(1)}
        payload.append(block(tag,png as Data))
}
try block("icns",payload).write(to:output)
