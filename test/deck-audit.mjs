import {writeFileSync,mkdirSync,readFileSync,existsSync} from 'node:fs';
import {openCDP,sleep} from './cdp-client.mjs';
import {auditLayout} from '../../08_모션강의안/brief/motion_check/layout-audit.mjs';
const [w='1920',h='1080',base='http://127.0.0.1:8765',selection='']=process.argv.slice(2),width=+w,height=+h,mobile=width<=1180;
const out=new URL(`../shots/deck/${width}x${height}/`,import.meta.url);mkdirSync(out,{recursive:true});
const {cmd,evaluate,close,errors}=await openCDP({width,height,mobile});
const results=[];
async function ready(page){
 for(let i=0;i<100;i++){await sleep(50);if(await evaluate(`!!document.querySelector('.slide.active')&&location.hash==='#${page}'&&document.fonts.status==='loaded'`))return;}
 throw Error('Page not ready '+page);
}
async function settle(){await evaluate(`Promise.resolve(document.fonts.ready).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>{document.getAnimations().forEach(a=>{try{if(a.effect.getTiming().iterations!==Infinity)a.finish();else a.pause();}catch{}})})`);await sleep(70);}
async function key(k='ArrowRight'){await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:k,windowsVirtualKeyCode:k==='ArrowRight'?39:37});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k,windowsVirtualKeyCode:k==='ArrowRight'?39:37});}
async function shot(name){const r=await cmd('Page.captureScreenshot',{format:'jpeg',quality:76});writeFileSync(new URL(name,out),Buffer.from(r.data,'base64'));}
async function measure(page,state){const a=await evaluate(`(${auditLayout.toString()})()`);results.push({...a,page,state});}
try{
 for(const page of (selection?selection.split(',').map(Number):Array.from({length:92},(_,i)=>i+1))){
  await cmd('Page.navigate',{url:`${base}/?audit=v7-${width}-${page}#${page}`});await ready(page);
  const automatic=await evaluate(`!!document.querySelector('.slide.active .lm-climax')||document.querySelector('.slide.active').classList.contains('t-ending')`);
  if(automatic){for(let i=0;i<5;i++){await key();await sleep(50);}}
  if(page===62)await sleep(4200);
  await settle();if(page===47)await shot(`${page}.jpg`);await measure(page,'base');
  const state=await evaluate(`({quiz:document.querySelector('.slide.active').classList.contains('t-quiz'),steps:document.querySelectorAll('.slide.active .step').length})`);
  if(!automatic){
   const count=state.quiz?2:state.steps;
   for(let n=1;n<=count;n++){
    await key();if(state.quiz&&n===1)await sleep(3100);await settle();if(page===47)await shot(`${page}_step${n}.jpg`);await measure(page,`step${n}`);
   }
  }
 }
 const auditFile=new URL('audit.json',out);
 if(selection&&existsSync(auditFile)){const old=JSON.parse(readFileSync(auditFile));results.unshift(...old.results.filter(r=>!selection.split(',').map(Number).includes(r.page)));}
 writeFileSync(auditFile,JSON.stringify({width,height,mobile,errors,results},null,2));
 const issue=r=>r.overflow.length+r.overlaps.length+r.clipped.length+r.orphans.length+Number(!r.stageFits)+Number(r.horizontalScroll)+Number(r.noticeOverlap);
 console.log(JSON.stringify({viewport:`${width}x${height}`,states:results.length,issues:results.reduce((a,r)=>a+issue(r),0),errors:errors.length}));
}finally{await close();}
