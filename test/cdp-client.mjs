import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function openCDP({width=1920,height=1080,mobile=false}={}){
 const port=10000+Math.floor(Math.random()*20000),dir=mkdtempSync('/tmp/deck-cdp-');
 const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new',`--remote-debugging-port=${port}`,`--user-data-dir=${dir}`,`--window-size=${width},${height}`,'--hide-scrollbars','about:blank'],{stdio:'ignore'});
 let tabs;for(let i=0;i<80;i++){try{tabs=await(await fetch(`http://127.0.0.1:${port}/json`)).json();break;}catch{await sleep(100);}}
 if(!tabs){ch.kill();throw Error('Chrome did not start');}
 const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const pending=new Map(),errors=[],consoleErrors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [resolve,reject,timer]=pending.get(m.id);clearTimeout(timer);pending.delete(m.id);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')consoleErrors.push(m.params.args.map(a=>a.value??a.description??'').join(' '));if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
 const cmd=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const i=++id,timer=setTimeout(()=>{pending.delete(i);reject(Error('CDP timeout: '+method));},30000);pending.set(i,[resolve,reject,timer]);ws.send(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})}));});
 await cmd('Page.enable');await cmd('Runtime.enable');
 await cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?5:1});
 if(mobile)await cmd('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'});
 const evaluate=async expression=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text+': '+r.exceptionDetails.exception?.description);return r.result?.value;};
 const close=async()=>{ws.close();ch.kill();await sleep(150);try{rmSync(dir,{recursive:true,force:true});}catch{}};
 return {cmd,evaluate,close,errors,consoleErrors};
}
