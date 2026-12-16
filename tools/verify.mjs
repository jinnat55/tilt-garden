import {settle,solve,isWon,DOWN} from '../src/engine.js';
import L from '../src/levels.json' with {type:'json'};
let ok=0; for(const l of L){ const p=solve(l.c,l.n,DOWN,200000); let c=l.c,g=DOWN; for(const d of p){c=settle(c,l.n,d).cells;g=d;} if(isWon(c)&&p.length===l.par) ok++; }
console.log(ok+'/'+L.length+' levels solved at par');
