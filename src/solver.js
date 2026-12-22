import {solveEx} from './engine.js';
// Runs the search in a Web Worker so the screen never freezes; falls back to the main thread.
let w = null, ok = true, seq = 0; const waiting = new Map();
function start(){
  if (w || !ok) return;
  try {
    w = new Worker(URL.createObjectURL(new Blob([__WORKER__],{type:'text/javascript'})));
    w.onmessage = e => { const f = waiting.get(e.data.id); if (f){ waiting.delete(e.data.id); f(e.data); } };
    w.onerror = () => { ok = false; w = null; for (const f of waiting.values()) f(null); waiting.clear(); };
  } catch { ok = false; w = null; }
}
export function cancel(){ if (w){ w.terminate(); w = null; } for (const f of waiting.values()) f(null); waiting.clear(); }
export function run(cells, n, g, limit=200000){
  start();
  return new Promise(res => {
    if (!w){ setTimeout(() => { const r = solveEx(cells,n,g,limit); res({path:r.path,exceeded:r.exceeded}); }, 20); return; }
    const id = ++seq; waiting.set(id, r => res(r || {path:null,cancelled:true}));
    w.postMessage({id,cells,n,g,limit});
  });
}
