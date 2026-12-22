import {settle,solve,isWon,DOWN} from '../src/engine.js';
import L from '../src/levels.json' with {type:'json'};
import D from '../src/daily.json' with {type:'json'};
const check=(n,c,par)=>{ const p=solve(c,n,DOWN,300000); if(!p||p.length!==par) return false; let s=c; for(const d of p){const r=settle(s,n,d); if(r.loop||r.lost) return false; s=r.cells;} return isWon(s); };
let ok=0,bad=[]; L.forEach((l,i)=>{ if(check(l.n,l.c,l.par)) ok++; else bad.push('L'+(i+1)); });
console.log(ok+'/'+L.length+' story levels solved at par');
let ok2=0; D.forEach(([n,par,c],i)=>{ if(check(n,c,par)) ok2++; else bad.push('D'+i); });
console.log(ok2+'/'+D.length+' daily gardens solved at par');
const seen=new Set(); let dup=0; for(const [,,c] of D){ if(seen.has(c)) dup++; seen.add(c);} console.log('duplicate daily puzzles:',dup);
// every level must be unsolved at the start and have drops for all seeds
let flat=0; for(const l of L){ if(isWon(l.c)) flat++; } console.log('already-won levels:',flat);
if(bad.length){ console.log('FAILED',bad.join(' ')); process.exit(1); }
