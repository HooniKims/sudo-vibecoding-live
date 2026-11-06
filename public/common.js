'use strict';
window.$=s=>document.querySelector(s);
window.escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.api=async(url,{method='GET',data,token}={})=>{const r=await fetch(url,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});const d=await r.json();if(!r.ok){const e=Error(d.error||'연결을 확인해 주세요.');e.status=r.status;throw e;}return d;};
window.statusText=r=>({queued:'대기 '+r.queuePosition+'번째',running:'만드는 중',retrying:'잠시 기다리는 중',done:'완료',failed:'실패'}[r.status]);
window.badge=r=>`<span class="badge ${r.status}">${escapeHTML(statusText(r))}</span>`;
window.appFrame=(url,title,cls='')=>`<iframe ${cls?`class="${cls}"`:''} src="${escapeHTML(url)}" title="${escapeHTML(title)}" loading="lazy" sandbox="allow-scripts allow-forms allow-modals" tabindex="-1"></iframe>`;
window.showMessage=(selector,text,error=false)=>{const el=$(selector);el.textContent=text;el.classList.toggle('error',error);};
api('/api/config').then(c=>{window.classConfig=c;$('#mode').textContent=c.mock?'MOCK 연습 중':'실시간 수업';}).catch(()=>{$('#mode').textContent='연결 확인';});

window.duration=ms=>{const s=Math.max(1,Math.ceil(ms/1000));return s>=60?Math.floor(s/60)+'분 '+s%60+'초':s+'초';};
window.qrSVG=text=>{const q=qrcodegen.QrCode.encodeText(text,qrcodegen.QrCode.Ecc.MEDIUM),b=4,size=q.size+b*2;let d='';for(let y=0;y<q.size;y++)for(let x=0;x<q.size;x++)if(q.getModule(x,y))d+=`M${x+b},${y+b}h1v1h-1z `;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="${d}" fill="#132322"/></svg>`;};
