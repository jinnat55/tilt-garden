// usage: node gen2.mjs story|daily shard shards   -> writes tools/out-<mode>-<shard>.json
import {settle,solve,DOWN} from '../src/engine.js';
import fs from 'fs';
const [,,mode='story',shard='0',shards='1']=process.argv; const SH=+shard, NS=+shards;
let seed=(mode==='daily'?4242:1717)+9973*SH; const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
// n rocks drops seeds stones grates embers cracks portalPairs targetPar
const L=(n,r,w,s,o,g,e,c,pp,t)=>({n,r,w,s,o,g,e,c,pp,t});
const story=[
 // chapter 6: wormholes (levels 31-45)
 L(3,4,1,1,0,0,0,0,1,2),L(3,4,1,1,0,0,0,0,1,3),L(4,10,1,1,0,0,0,0,1,3),L(4,10,1,1,0,0,0,0,1,4),L(4,11,2,2,0,0,0,0,1,4),
 L(4,11,2,2,0,0,0,0,1,5),L(4,11,2,2,1,0,0,0,1,5),L(4,11,2,2,2,0,0,0,1,6),L(4,10,2,2,2,2,0,0,1,6),L(4,10,3,3,2,2,0,0,1,7),
 L(4,10,2,2,2,0,3,0,1,6),L(4,10,3,3,2,0,3,0,1,7),L(4,10,2,2,2,0,0,0,2,6),L(4,10,3,3,2,2,0,0,2,8),L(4,10,3,3,3,0,3,0,2,9),
 // chapter 7: cracked peaks (46-60)
 L(3,3,1,1,1,0,0,2,0,2),L(3,3,1,1,2,0,0,3,0,3),L(4,9,1,1,1,0,0,3,0,3),L(4,9,1,1,2,0,0,4,0,4),L(4,8,2,2,2,0,0,5,0,5),
 L(4,8,2,2,3,0,0,6,0,6),L(4,8,2,2,3,2,0,5,0,6),L(4,8,2,2,3,0,2,5,0,7),L(4,8,3,3,3,0,0,6,0,7),L(4,8,3,3,4,2,0,6,0,8),
 L(4,8,3,3,4,0,3,5,0,8),L(4,8,3,3,4,2,3,5,0,9),L(4,8,3,3,4,3,0,6,0,9),L(4,8,3,3,4,0,0,7,0,10),L(4,8,3,3,4,3,3,6,0,10),
 // chapter 8: twin worlds (61-75)
 L(4,9,2,2,3,0,0,4,1,6),L(4,9,2,2,3,0,0,4,1,7),L(4,9,2,2,3,2,0,4,1,7),L(4,9,3,3,3,0,3,4,1,8),L(4,9,3,3,3,3,0,4,1,8),
 L(4,9,3,3,4,0,0,4,2,8),L(4,9,3,3,4,2,0,4,2,9),L(4,9,3,3,4,0,3,4,2,9),L(4,9,3,3,4,3,3,4,2,10),L(5,24,2,2,3,0,0,4,1,6),
 L(5,26,3,3,3,3,0,4,1,7),L(5,26,3,3,4,0,4,4,1,8),L(5,26,3,3,4,3,4,4,2,9),L(5,26,4,4,4,4,4,5,2,10),L(5,26,4,4,5,4,4,5,2,11),
 // chapter 9: grand garden (76-90)
 L(5,30,3,3,4,3,0,4,1,7),L(5,30,3,3,4,3,3,4,1,8),L(5,30,3,3,4,4,4,5,1,8),L(5,30,4,4,4,4,4,5,1,9),L(5,30,4,4,4,4,4,5,2,9),
 L(5,30,4,4,5,4,4,5,2,10),L(5,30,4,4,5,5,5,6,2,10),L(5,30,5,5,5,5,5,6,2,11),L(5,30,4,4,5,5,5,6,2,11),L(5,30,5,5,5,5,5,6,2,12),
 L(5,30,5,5,5,5,5,6,2,12),L(5,30,5,5,6,5,5,6,2,13),L(5,30,5,5,6,5,5,7,2,13),L(5,30,5,5,6,6,6,7,2,13),L(5,30,6,6,6,6,6,7,2,14)];
function make(p){
  const N=p.n**3, ids=[...Array(N).keys()];
  for(let i=N-1;i>0;i--){const j=rnd()*(i+1)|0;[ids[i],ids[j]]=[ids[j],ids[i]];}
  const c=Array(N).fill('.'); let k=0;
  const list=[['#',p.r],['w',p.w],['s',p.s],['o',p.o],['g',p.g],['e',p.e],['c',p.c]];
  if(p.pp>=1) list.push(['P',1],['Q',1]); if(p.pp>=2) list.push(['R',1],['S',1]);
  for(const [ch,m] of list) for(let i=0;i<m;i++)c[ids[k++]]=ch;
  const r=settle(c.join(''),p.n,DOWN);
  return (r.loop||r.lost||[...r.cells].filter(x=>x==='s').length!==p.s)?null:r.cells;
}
const same=(a,b)=>a&&b&&a.length===b.length;
function usedCount(c,p,sol,lim){
  let used=0,kinds=0; const abl=[['o',p.o,['o']],['g',p.g,['g']],['e',p.e,['e']],['c',p.c,['c']],['p',p.pp,['P','Q','R','S']]];
  for(const [,m,chs] of abl){ if(!m) continue; kinds++; let t=c; for(const ch of chs) t=t.replaceAll(ch,'.');
    if(!same(solve(t,p.n,DOWN,lim),sol)) used++; }
  return {used,kinds};
}
function search(p,{cap,lim,tol=1,needAll=false,lo,hi}){
  let best=null,found=0; const start=Date.now();
  for(let tries=0;tries<400000;tries++){
    const el=Date.now()-start;
    if(el>cap && best) break; if(el>cap*5) break;
    const c=make(p); if(!c) continue;
    const sol=solve(c,p.n,DOWN,lim); if(!sol||!sol.length) continue;
    const inWin = lo!==undefined ? (sol.length>=lo&&sol.length<=hi) : Math.abs(sol.length-p.t)<=tol;
    if(!inWin && !(el>cap*2 && Math.abs(sol.length-(lo!==undefined?(lo+hi)/2:p.t))<=tol+1)) continue;
    const {used,kinds}=usedCount(c,p,sol,lim);
    if(kinds && used<(needAll?kinds:Math.min(kinds,2))) continue;
    const dist=lo!==undefined?0:Math.abs(sol.length-p.t);
    const score=used*3-dist*5+rnd();
    if(!dist) found++;
    if(!best||score>best.score) best={score,c,par:sol.length};
    if(lo!==undefined) break; if(found>=8) break;
  }
  return best;
}
const out=[], t0=Date.now();
if(mode==='story'){
  story.forEach((p,i)=>{ if(i%NS!==SH) return;
    const lim=p.n>=5?40000:20000, best=search(p,{cap:p.n>=5?20000:10000,lim,tol:1});
    if(!best){console.log('FAIL',i);process.exit(1);}
    out.push({i,n:p.n,c:best.c,par:best.par}); console.log('S'+(i+31),'n='+p.n,'par='+best.par,'t='+p.t,((Date.now()-t0)/1000|0)+'s');
  });
} else {
  const pool=['o','g','e','c','p'];
  const R=[ // n rocks drops kinds lo hi
    [4,11,[1,2],[0,1],4,5],[4,11,[2,2],[1,1],5,6],[4,10,[2,2],[2,2],6,7],[4,10,[2,3],[2,2],7,8],[4,10,[3,3],[3,3],8,9],[5,28,[2,3],[2,3],7,9],[5,30,[3,3],[3,4],9,11]];
  for(let i=0;i<364;i++){ if(i%NS!==SH) continue;
    const wd=(2+i)%7, [n,r,dr,kd,lo,hi]=R[wd];
    let best=null;
    for(let attempt=0;attempt<40&&!best;attempt++){
      const kinds=ri(kd[0],kd[1]); const pick=[...pool].sort(()=>rnd()-.5).slice(0,kinds);
      const has=k=>pick.includes(k); const w=ri(dr[0],dr[1]);
      const p={n,r,w,s:w,o:has('o')||has('c')?ri(2,3):0,g:has('g')?ri(3,4):0,e:has('e')?3:0,c:has('c')?ri(3,5):0,pp:has('p')?1:0,t:(lo+hi)/2};
      best=search(p,{cap:n>=5?4000:2500,lim:n>=5?30000:15000,lo,hi,needAll:false});
    }
    if(!best){console.log('FAILD',i);continue;}
    out.push({i,n,c:best.c,par:best.par}); if(i%20===SH%20) console.log('D'+i,'wd='+wd,'par='+best.par,((Date.now()-t0)/1000|0)+'s');
  }
}
fs.writeFileSync(`tools/out-${mode}-${SH}.json`,JSON.stringify(out));
console.log('done',out.length,((Date.now()-t0)/1000|0)+'s');
