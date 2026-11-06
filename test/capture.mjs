import {writeFileSync,mkdirSync} from 'node:fs';
import {openCDP,sleep} from './cdp-client.mjs';
const base=process.env.TEST_URL||'http://127.0.0.1:3210',password=process.env.TEST_TEACHER_PASSWORD||'local-visual-check';
const out=new URL('../shots/',import.meta.url);mkdirSync(out,{recursive:true});let teacherCookie;
async function api(url,data,token,teacher=false){const r=await fetch(base+url,{method:data?'POST':'GET',headers:{...(data?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(teacher?{Cookie:teacherCookie}:{})},body:data?JSON.stringify(data):undefined});const d=await r.json();if(!r.ok)throw Error(url+': '+d.error);return {d,r};}
if(!(await api('/api/config')).d.mock)throw Error('MOCK=1 server required for capture');
const runStamp=Date.now().toString(36).slice(-4);
const login=await api('/api/teacher/login',{password});teacherCookie=login.r.headers.get('set-cookie').split(';')[0];
// Dedicated local MOCK server only. Distinct device tokens; real names are not used.
const seeds=[['민트구름','영어 단어 10개로 카드 뒤집기 퀴즈'],['복숭아노트','25분 공부 타이머'],['라벤더별','급식 메뉴 뽑기'],['버터달','시험 D-day 카운터'],['초록연필','단어 퀴즈'],['종이비행기','[실패테스트] 단어 퀴즈']];
const all=[];for(const [nickname,prompt]of seeds){const {d}=await api('/api/join',{code:'2026',nickname:nickname+runStamp});all.push((await api('/api/requests',{prompt},d.token)).d);}
for(let i=0;i<150;i++){const s=(await api('/api/teacher/state',undefined,undefined,true)).d;if(s.stats.running===0&&s.stats.queued===0)break;await sleep(200);}
for(const r of all.slice(0,5))await api('/api/teacher/curate',{id:r.id,curated:true},undefined,true);
const audits=[],flow=[];
async function audit(b,name){const value=await b.evaluate(`(()=>{const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]')};const overflow=[...document.querySelectorAll('main *,header *,footer *')].filter(visible).filter(e=>{const r=e.getBoundingClientRect();return r.left< -2||r.right>innerWidth+2}).map(e=>({tag:e.tagName,id:e.id,class:e.className}));const small=[...document.querySelectorAll('button,input,textarea,a')].filter(visible).filter(e=>e.getBoundingClientRect().height<47).map(e=>({tag:e.tagName,id:e.id,text:e.textContent.slice(0,30),height:e.getBoundingClientRect().height}));return {width:innerWidth,height:innerHeight,horizontalScroll:document.documentElement.scrollWidth>innerWidth+1,overflow,smallTouchTargets:small,frames:[...document.querySelectorAll('iframe')].map(f=>({sandbox:f.getAttribute('sandbox'),url:f.getAttribute('src')}))}})()`);audits.push({name,...value,exceptions:b.errors});if(value.horizontalScroll||value.overflow.length||value.smallTouchTargets.length||b.errors.length)console.log('AUDIT ISSUE',name,JSON.stringify(value));}
async function ready(b){await b.evaluate('document.fonts.ready');await sleep(350);}
async function shot(b,name){await ready(b);const r=await b.cmd('Page.captureScreenshot',{format:'png'});writeFileSync(new URL(name+'.png',out),Buffer.from(r.data,'base64'));await audit(b,name);}
for(const [width,height]of [[820,1180],[1180,820],[390,844]]){
 const b=await openCDP({width,height,mobile:true});try{await b.cmd('Page.navigate',{url:base});await sleep(600);await shot(b,`student_${width}x${height}_entry`);
 await b.evaluate(`document.querySelector('#join').elements.code.value='2026';document.querySelector('#join').elements.nickname.value='캡처${width}${runStamp}';document.querySelector('#join').requestSubmit()`);await sleep(400);
 await b.evaluate(`document.querySelector('[data-example="0"]').click();document.querySelector('#create').requestSubmit()`);await sleep(350);await shot(b,`student_${width}x${height}_printing`);
 for(let i=0;i<80;i++){if(await b.evaluate(`!document.querySelector('#workbench').hidden`))break;await sleep(100);}
 await b.evaluate('scrollTo(0,0)');await shot(b,`student_${width}x${height}_ready`);
 const ok=await b.evaluate(`({joined:!document.querySelector('#identity').hidden,complete:!!document.querySelector('#my-app').getAttribute('src'),items:document.querySelectorAll('.my-item').length})`);flow.push({viewport:width,step:'create',...ok});if(!ok.complete)throw Error('Browser submission did not finish');
 await b.evaluate(`document.querySelector('#revision').value='배경을 핑크색으로 바꿔 줘';document.querySelector('#revise').requestSubmit()`);
 for(let i=0;i<80;i++){if(await b.evaluate(`document.querySelector('#app-title').textContent.includes('v2')`))break;await sleep(100);}
 await b.evaluate(`document.querySelector('#fullscreen').click()`);await shot(b,`student_${width}x${height}_fullscreen_v2`);flow.push({viewport:width,step:'revision',version2:await b.evaluate(`document.querySelector('#app-title').textContent.includes('v2')`)});
 }finally{await b.close();}
}
const b=await openCDP({width:1920,height:1080});try{
 await b.cmd('Page.navigate',{url:base+'/teacher'});await sleep(450);await shot(b,'teacher_login_1920x1080');await b.evaluate(`document.querySelector('#login').elements.password.value=${JSON.stringify(password)};document.querySelector('#login').requestSubmit()`);await sleep(700);if(await b.evaluate(`document.querySelector('#board').hidden`))throw Error('Teacher login UI did not open');flow.push({step:'teacher-browser-login',opened:true});await shot(b,'teacher_board_1920x1080');
 await b.evaluate(`document.querySelector('[data-filter="failed"]').click()`);await shot(b,'teacher_failed_1920x1080');await b.evaluate(`document.querySelector('[data-filter="curated"]').click()`);await shot(b,'teacher_curated_1920x1080');
 await b.cmd('Page.navigate',{url:base+'/show'});await sleep(600);await shot(b,'gallery_grid_1920x1080');await b.evaluate(`document.querySelector('[data-work]').click()`);await shot(b,'gallery_focus_1920x1080');if(await b.evaluate(`document.querySelector('.gallery-single').getBoundingClientRect().bottom>innerHeight`))throw Error('Gallery focus must fit projector');
 const before=await b.evaluate(`document.querySelector('#gallery-focus iframe').src`);await b.cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight'});const after=await b.evaluate(`document.querySelector('#gallery-focus iframe').src`);flow.push({step:'gallery-keyboard',changed:before!==after});if(before===after)throw Error('Gallery keyboard did not advance');
 await b.cmd('Page.navigate',{url:base+'/qr'});await sleep(600);await shot(b,'qr_1920x1080');flow.push({step:'offline-qr',svg:await b.evaluate(`!!document.querySelector('#qr-image svg')`)});
}finally{await b.close();}
const issues=audits.reduce((a,r)=>a+r.overflow.length+r.smallTouchTargets.length+Number(r.horizontalScroll)+r.exceptions.length,0);writeFileSync(new URL('layout-audit.json',out),JSON.stringify({issues,audits,flow},null,2));console.log(JSON.stringify({screenshots:audits.length,issues,flow}));if(issues)process.exitCode=1;
