import {settle,solve,isWon,DOWN} from '../src/engine.js';
import fs from 'fs';
let seed=20261216; const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
// [size, rocks, drops, seeds, stones, grates, embers, target shortest solution]
const L=(n,r,w,s,o,g,e,t)=>({n,r,w,s,o,g,e,t});
const specs=[
 L(3,3,1,1,0,0,0,1),L(3,4,1,1,0,0,0,2),L(3,5,1,1,0,0,0,3),L(4,10,1,1,0,0,0,4),L(4,12,2,2,0,0,0,4),L(4,14,2,2,0,0,0,5),
 L(4,10,1,1,2,0,0,3),L(4,11,1,1,3,0,0,4),L(4,11,2,2,2,0,0,5),L(4,12,2,2,3,0,0,6),L(4,12,2,2,4,0,0,6),L(4,12,3,3,3,0,0,7),
 L(4,10,1,1,2,3,0,4),L(4,10,2,2,2,3,0,5),L(4,10,2,2,3,4,0,6),L(4,11,2,2,3,4,0,7),L(4,11,3,3,3,4,0,7),L(4,11,3,3,3,4,0,8),
 L(4,10,1,1,1,0,3,4),L(4,10,2,2,2,0,3,5),L(4,10,2,2,3,0,4,6),L(4,10,2,2,3,0,4,7),L(4,10,3,3,3,0,4,8),L(4,10,3,3,3,0,4,9),
 L(5,28,2,2,3,4,3,6),L(5,30,2,2,4,4,4,7),L(5,30,3,3,3,4,4,8),L(5,32,3,3,4,5,4,9),L(5,32,3,3,4,5,4,10),L(5,32,4,4,4,5,4,11)];
function make(p){
  const N=p.n**3, ids=[...Array(N).keys()];
  for(let i=N-1;i>0;i--){const j=rnd()*(i+1)|0;[ids[i],ids[j]]=[ids[j],ids[i]];}
  const c=Array(N).fill('.'); let k=0;
  for(const [ch,m] of [['#',p.r],['w',p.w],['s',p.s],['o',p.o],['g',p.g],['e',p.e]]) for(let i=0;i<m;i++)c[ids[k++]]=ch;
  const r=settle(c.join(''),p.n,DOWN); 
  return (r.lost||[...r.cells].filter(x=>x==='s').length!==p.s)?null:r.cells;
}
const same=(a,b)=>a&&b&&a.length===b.length;
const levels=[], t0=Date.now();
for(const [li,p] of specs.entries()){
  let best=null, found=0; const start=Date.now();
  for(let tries=0; tries<400000 && found<12 && !(Date.now()-start>25000&&best); tries++){
    const c=make(p); if(!c) continue;
    const sol=solve(c,p.n,DOWN,20000); if(!sol||!sol.length) continue;
    const diff=Math.abs(sol.length-p.t); if(diff>1) continue;
    // the chapter's new element must actually matter
    let used=0;
    for(const [ch,m,rep] of [['o',p.o,'.'],['g',p.g,'.'],['e',p.e,'.']]) if(m){ if(!same(solve(c.replaceAll(ch,rep),p.n,DOWN,20000),sol)) used++; }
    const kinds=[p.o,p.g,p.e].filter(Boolean).length;
    if(kinds && used<Math.min(kinds,2)) continue;
    const score=used*3-diff*5+rnd();
    if(!diff) found++;
    if(!best||score>best.score) best={score,c,sol};
  }
  if(!best){console.log('no level',li+1);process.exit(1);}
  levels.push({n:p.n,c:best.c,par:best.sol.length});
  console.log('L'+(li+1),'n='+p.n,'par='+best.sol.length,'target='+p.t,((Date.now()-t0)/1000|0)+'s');
}
fs.writeFileSync('src/levels.json',JSON.stringify(levels));
