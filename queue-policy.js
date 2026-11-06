'use strict';
const pending=r=>['queued','running','retrying'].includes(r.status);
function averageMs(requests){const last=requests.filter(r=>r.status==='done'&&Number.isFinite(r.elapsedMs)&&r.elapsedMs>0).sort((a,b)=>Date.parse(a.finishedAt)-Date.parse(b.finishedAt)).slice(-10);return last.length?Math.round(last.reduce((s,r)=>s+r.elapsedMs,0)/last.length):40000;}
function estimates(requests,maximum,now=Date.now()){
 const average=averageMs(requests),running=requests.filter(r=>['running','retrying'].includes(r.status)),queued=requests.filter(r=>r.status==='queued');
 const waveElapsed=running.length>=maximum?Math.min(...running.map(r=>Math.max(0,now-Date.parse(r.startedAt)))):0;
 const waitAt=position=>Math.max(1000,Math.ceil(position/maximum)*average-waveElapsed);
 const estimates=new Map();queued.forEach((r,i)=>estimates.set(r.id,{queuePosition:i+1,aheadCount:running.length+i,estimatedWaitMs:Math.round(waitAt(i+1))}));
 const remaining=queued.length?waitAt(queued.length)+average:running.length?Math.max(1000,...running.map(r=>average-(now-Date.parse(r.startedAt)))):0;
 return {averageMs:average,estimatedLastCompletionAt:remaining?new Date(now+remaining).toISOString():null,estimates};
}
module.exports={pending,averageMs,estimates};
