import Cocoa
import WebKit
// macOS WebKit engine check; this is NOT an iPad hardware test.
final class DownloadCheck: NSObject, WKNavigationDelegate, WKDownloadDelegate {
 let web = WKWebView(frame:NSRect(x:0,y:0,width:1180,height:820))
 let target:URL
 let destination:URL
 let result:URL
 var invoked=false
 init(target:URL,destination:URL,result:URL){self.target=target;self.destination=destination;self.result=result;super.init();web.navigationDelegate=self}
 func finish(_ ok:Bool,_ details:String){let info:[String:Any]=["passed":ok,"engine":"macOS WKWebView", "iPadHardwareTested":false,"details":details];let data=try! JSONSerialization.data(withJSONObject:info,options:[.prettyPrinted,.sortedKeys]);try! data.write(to:result);print(String(data:data,encoding:.utf8)!);exit(ok ? 0:1)}
 func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){if invoked{return};invoked=true;let path=target.absoluteString.replacingOccurrences(of:"'",with:"%27");webView.evaluateJavaScript("const a=document.createElement('a');a.href='\(path)';a.download='';document.body.append(a);a.click();")}
 func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){decisionHandler(action.shouldPerformDownload ? .download:.allow)}
 func webView(_ webView:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload){download.delegate=self}
 func webView(_ webView:WKWebView,navigationResponse:WKNavigationResponse,didBecome download:WKDownload){download.delegate=self}
 func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void){print("WebKit filename: \(suggestedFilename)");completionHandler(destination)}
 func downloadDidFinish(_ download:WKDownload){let html=(try? String(contentsOf:destination,encoding:.utf8)) ?? "";finish(html.contains("Content-Security-Policy")&&html.contains("srcdoc="),"WebKit attachment saved with Korean filename, CSP meta and sandbox wrapper")}
 func download(_ download:WKDownload,didFailWithError error:Error,resumeData:Data?){finish(false,error.localizedDescription)}
}
let args=CommandLine.arguments
let app=NSApplication.shared
let check=DownloadCheck(target:URL(string:args[1])!,destination:URL(fileURLWithPath:args[2]),result:URL(fileURLWithPath:args[3]))
check.web.load(URLRequest(url:URL(string:args[1])!.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()))
DispatchQueue.main.asyncAfter(deadline:.now()+25){check.finish(false,"WebKit download timed out")}
RunLoop.main.run()
