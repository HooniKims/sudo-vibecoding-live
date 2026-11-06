import Foundation
import Vision
import AppKit
for path in CommandLine.arguments.dropFirst() {
 let image=NSImage(contentsOfFile:path)!
 var rect=NSRect(origin:.zero,size:image.size)
 let cg=image.cgImage(forProposedRect:&rect,context:nil,hints:nil)!
 let request=VNDetectBarcodesRequest()
 request.symbologies=[.qr]
 try VNImageRequestHandler(cgImage:cg).perform([request])
 let values=(request.results ?? []).compactMap{$0.payloadStringValue}
 let data=try JSONSerialization.data(withJSONObject:["path":path,"decoded":values],options:[.sortedKeys])
 print(String(data:data,encoding:.utf8)!)
 if !values.contains(where: { $0.range(of: "^http://127\\.0\\.0\\.1:3242/app/[a-f0-9]{32}$", options: .regularExpression) != nil }) { exit(1) }
}
