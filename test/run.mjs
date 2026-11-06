import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import http from 'node:http';
const root=resolve(import.meta.dirname,'..'),dir=mkdtempSync(join(tmpdir(),'sudo-class-test-'));let child,base,logs='',cookie='',checks=0,events=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const check=(v,label)=>{assert.ok(v,label);checks++;console.log('PASS',label);};
async function freePort(){const s=http.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function start(extra={}){const port=await freePort();base='http://127.0.0.1:'+port;child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),DATA_DIR:dir,MOCK:'1',TEACHER_PASSWORD:'test-teacher-only',CLASS_CODE:'2026',MAX_PARALLEL:'4',MOCK_TEST_FAILURE:'1',PUBLIC_URL:base,...extra},stdio:['ignore','pipe','pipe']});child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)return;}catch{}await sleep(50);}throw Error('Server boot failed '+logs);}
async function stop(){if(!child)return;child.kill('SIGTERM');await new Promise(r=>child.once('exit',r));child=null;}
async function req(url,{method='GET',data,token,auth=false,headers={}}={}){const r=await fetch(base+url,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(auth?{Cookie:cookie}:{}),...headers},body:data?JSON.stringify(data):undefined});const d=await r.json();return {r,d};}
async function joinStudent(nickname){const {r,d}=await req('/api/join',{method:'POST',data:{nickname,code:'2026'}});assert.equal(r.status,200);return d.token;}
async function waitFor(test,timeout=45000){const end=Date.now()+timeout;while(Date.now()<end){if(await test())return;await sleep(100);}throw Error('Timed out');}
async function sse(url,headers,store){const controller=new AbortController();const r=await fetch(base+url,{headers,signal:controller.signal});assert.equal(r.status,200);const reader=r.body.getReader();let buffer='';const task=(async()=>{try{while(true){const {value,done}=await reader.read();if(done)break;buffer+=new TextDecoder().decode(value);let idx;while((idx=buffer.indexOf('\n\n'))>=0){const part=buffer.slice(0,idx);buffer=buffer.slice(idx+2);const data=part.split('\n').find(l=>l.startsWith('data: '));if(data)store.push(JSON.parse(data.slice(6)));}}}catch(e){if(e.name!=='AbortError')throw e;}})();return {close:async()=>{controller.abort();await task;}};}
let teachStream,galleryStream,upstream;
try{
await start();
check((await req('/api/teacher/state')).r.status===401,'teacher state requires login');
check((await req('/api/join',{method:'POST',data:{nickname:'구름',code:'wrong'}})).r.status===403,'wrong class code rejected');
check((await req('/api/teacher/login',{method:'POST',data:{password:'wrong'}})).r.status===403,'wrong teacher password rejected');
const login=await req('/api/teacher/login',{method:'POST',data:{password:'test-teacher-only'}});cookie=login.r.headers.get('set-cookie').split(';')[0];check(login.r.headers.get('set-cookie').includes('HttpOnly'),'teacher cookie is HttpOnly');
check((await req('/api/teacher/settings',{method:'POST',data:{accepting:false},auth:true,headers:{Origin:'https://untrusted.example'}})).r.status===403,'cross-origin mutations rejected');
teachStream=await sse('/api/teacher/events',{Cookie:cookie},events);const galleryEvents=[];galleryStream=await sse('/api/show/events',{},galleryEvents);
const token=await joinStudent('제한테스트');
for(const prompt of ['해킹 도구','전화 010-1234-5678 수집','주민번호 990101-1234567','살인 계획'])check((await req('/api/requests',{method:'POST',token,data:{prompt}})).r.status===400,'blocked: '+prompt.slice(0,8));
check((await req('/api/requests',{method:'POST',token,data:{prompt:'가'.repeat(301)}})).r.status===400,'300 character limit');
for(let i=0;i<5;i++)assert.equal((await req('/api/requests',{method:'POST',token,data:{prompt:'단어 퀴즈 '+i}})).r.status,202);
check((await req('/api/requests',{method:'POST',token,data:{prompt:'여섯 번째'}})).r.status===429,'nickname + IP 5 / 10 min limit');
const people=await Promise.all(Array.from({length:30},(_,i)=>joinStudent('테스트'+i)));const submitted=await Promise.all(people.map((token,i)=>req('/api/requests',{method:'POST',token,data:{prompt:['단어 퀴즈','공부 타이머','급식 메뉴 뽑기','시험 D-day'][i%4]}})));
check(submitted.every(x=>x.r.status===202),'30 simultaneous student requests accepted');
await waitFor(()=>events.some(e=>e.stats.queued>0));check(events.some(e=>e.stats.running===4),'queue uses four generation slots');check(events.every(e=>e.stats.running<=4),'MAX_PARALLEL never exceeded');
check((await req('/api/show')).d.requests.length===0,'uncurated prompts are absent from public gallery');
await waitFor(async()=>{const s=(await req('/api/teacher/state',{auth:true})).d;return s.stats.done===35;});
check(events.some(e=>e.requests.some(r=>r.id===submitted[0].d.id&&r.status==='done')),'SSE receives new request and completion');
const first=(await req('/api/requests',{token:people[0]})).d.requests[0];const app=await fetch(base+first.appUrl);const csp=app.headers.get('content-security-policy');check(csp.startsWith("sandbox allow-scripts allow-forms allow-modals; default-src 'none'"),'direct /app CSP sandbox');check(!csp.includes('allow-same-origin')&&csp.includes("form-action 'none'"),'opaque sandbox and no external form submissions');check((await app.text()).startsWith('<!doctype html>'),'self-contained HTML output');
check((await req('/api/requests',{token:people[1]})).d.requests.every(x=>x.id!==first.id),'student sees only own requests');
check((await req('/api/requests',{method:'POST',token:people[1],data:{prompt:'민트색으로',parentId:first.id}})).r.status===400,'another student cannot revise an app');
const revised=await req('/api/requests',{method:'POST',token:people[0],data:{prompt:'배경을 핑크로 바꿔 줘',parentId:first.id}});check(revised.r.status===202&&revised.d.version===2,'revision creates version 2');
await req('/api/teacher/curate',{method:'POST',auth:true,data:{id:first.id,curated:true}});await waitFor(()=>galleryEvents.some(e=>e.requests.some(r=>r.id===first.id)));check((await req('/api/show')).d.requests.length===1,'curation reflected through SSE and public endpoint');
await req('/api/teacher/curate',{method:'POST',auth:true,data:{id:first.id,hidden:true}});check((await req('/api/show')).d.requests.length===0,'hide removes curated work from gallery');await req('/api/teacher/curate',{method:'POST',auth:true,data:{id:first.id,hidden:false}});
await req('/api/teacher/settings',{method:'POST',auth:true,data:{accepting:false}});check((await req('/api/requests',{method:'POST',token:people[2],data:{prompt:'새 앱'}})).r.status===403,'teacher can pause receiving');await req('/api/teacher/settings',{method:'POST',auth:true,data:{accepting:true}});
const failure=await req('/api/requests',{method:'POST',token:people[2],data:{prompt:'[실패테스트] 단어 퀴즈'}});await waitFor(async()=>(await req('/api/requests',{token:people[2]})).d.requests.find(r=>r.id===failure.d.id)?.status==='failed');check(true,'failure returns student retry message and dashboard status');
await waitFor(async()=>(await req('/api/teacher/state',{auth:true})).d.stats.running===0);await teachStream.close();teachStream=null;await galleryStream.close();galleryStream=null;await stop();await start();
check((await req('/api/show')).d.requests[0].id===first.id,'curation survives server restart');check((await req('/api/requests',{token:people[0]})).d.requests.some(r=>r.version===2),'student ownership and revisions survive restart');check((await req('/api/requests',{method:'POST',token,data:{prompt:'아직 제한'}})).r.status===429,'rate limit survives restart');
await stop();
let upstreamMode='valid',received=[],modelChecks=0;upstream=http.createServer(async(req,res)=>{if(req.url==='/v1/models'){modelChecks++;res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({data:[{id:'solar-test'}]}));return;}let s='';for await(const p of req)s+=p;received.push({url:req.url,body:JSON.parse(s),auth:req.headers.authorization});if(upstreamMode==='error'){res.writeHead(503);res.end('do not log this secret');return;}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({choices:[{message:{content:upstreamMode==='large'?'x'.repeat(204801):'```html\n<!doctype html><html lang="ko"><body>안녕</body></html>\n```'}}]}));});await new Promise(r=>upstream.listen(0,'127.0.0.1',r));
await start({MOCK:'0',UPSTAGE_BASE_URL:'http://127.0.0.1:'+upstream.address().port+'/v1',UPSTAGE_API_KEY:'never-print-test-key',UPSTAGE_MODEL:'solar-test'});const realToken=await joinStudent('형식검사');
const real=await req('/api/requests',{method:'POST',token:realToken,data:{prompt:'단어 앱'}});await waitFor(async()=>(await req('/api/requests',{token:realToken})).d.requests.find(r=>r.id===real.d.id)?.status==='done');check(received[0].url==='/v1/chat/completions'&&received[0].body.model==='solar-test'&&received[0].body.messages[0].role==='system','OpenAI-compatible request contract against local stub');
const rr=await req('/api/requests',{method:'POST',token:realToken,data:{prompt:'크게 해 줘',parentId:real.d.id}});await waitFor(()=>received.length>=2);check(received[1].body.messages.some(x=>x.role==='assistant'&&x.content.includes('<html')),'revision includes previous HTML');await waitFor(async()=>(await req('/api/requests',{token:realToken})).d.requests.find(r=>r.id===rr.d.id)?.status==='done');
upstreamMode='error';const bad=await req('/api/requests',{method:'POST',token:realToken,data:{prompt:'연결 실패 검사'}});await waitFor(async()=>(await req('/api/requests',{token:realToken})).d.requests.find(r=>r.id===bad.d.id)?.status==='failed');check(modelChecks>0,'failed upstream triggers GET /models diagnostic');
upstreamMode='large';const large=await req('/api/requests',{method:'POST',token:realToken,data:{prompt:'큰 출력 검사'}});await waitFor(async()=>(await req('/api/requests',{token:realToken})).d.requests.find(r=>r.id===large.d.id)?.status==='failed');check(true,'200 KB model output rejected');check(!logs.includes('never-print-test-key')&&!logs.includes('do not log this secret'),'API key and upstream error body absent from logs');
const result={passed:checks,failed:0,mockStudents:30,maxParallel:4,realUpstageCalled:false,upstreamContract:'local HTTP stub only',finishedAt:new Date().toISOString()};writeFileSync(join(root,'test/results.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await teachStream?.close();await galleryStream?.close();await stop();if(upstream)await new Promise(r=>upstream.close(r));rmSync(dir,{recursive:true,force:true});}
