import {openCDP,sleep} from './cdp-client.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const results=[];
for(const [width,height,mobile] of [[1920,1080,false],[390,844,true]]){
 const b=await openCDP({width,height,mobile});try{
 await b.cmd('Page.navigate',{url:'http://127.0.0.1:8765/#47'});for(let i=0;i<150;i++){if(await b.evaluate(`!!document.querySelector('.practice-link')`))break;await sleep(100);}await b.evaluate(`document.getAnimations().forEach(a=>{try{a.finish()}catch{}})`);
 const anchor=await b.evaluate(`(()=>{const a=document.querySelector('.practice-link'),r=a.getBoundingClientRect();return {url:a.href,target:a.target,x:r.x+r.width/2,y:r.y+r.height/2}})()`);assert.equal(anchor.url,'https://sudoai.alluser.kr/');assert.equal(anchor.target,'_blank');
 if(mobile){await b.cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:anchor.x,y:anchor.y}]});await b.cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else{await b.cmd('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:anchor.x,y:anchor.y});await b.cmd('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:anchor.x,y:anchor.y});}
 await sleep(400);let targets=(await b.cmd('Target.getTargets')).targetInfos;const popup=targets.find(t=>t.type==='page'&&t.url.startsWith('https://sudoai.alluser.kr'));assert.ok(popup,'new tab opened');assert.equal(await b.evaluate('location.hash'),'#47');await b.cmd('Target.closeTarget',{targetId:popup.targetId});
 // Keyboard activation on a focused anchor must not call the deck next handler.
 await b.evaluate(`document.querySelector('.practice-link').focus()`);await b.cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await b.cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await sleep(250);assert.equal(await b.evaluate('location.hash'),'#47');
 results.push({width,height,pointerLinkNewTab:true,slideStayed47:true,keyboardSlideStayed47:true});
 }finally{await b.close();}
}
writeFileSync(new URL('../shots/deck-link.json',import.meta.url),JSON.stringify({passed:true,results},null,2));console.log(results);
