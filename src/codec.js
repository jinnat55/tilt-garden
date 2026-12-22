import {settle, DOWN} from './engine.js';
const SYM = '.#seogwcPQRSTG';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BODY = {3:20, 4:44, 5:84};
function pack(cells){
  const bytes = [];
  for (let i=0;i<cells.length;i+=2) bytes.push(SYM.indexOf(cells[i])<<4 | (i+1<cells.length ? SYM.indexOf(cells[i+1]) : 0));
  let s = '';
  for (let i=0;i<bytes.length;i+=3){
    const v = bytes[i]<<16 | (bytes[i+1]||0)<<8 | (bytes[i+2]||0);
    s += B64[v>>18&63]+B64[v>>12&63]+B64[v>>6&63]+B64[v&63];
  }
  return s;
}
function unpack(body, len){
  const bytes = [];
  for (let i=0;i<body.length;i+=4){
    const v = B64.indexOf(body[i])<<18 | B64.indexOf(body[i+1])<<12 | B64.indexOf(body[i+2])<<6 | B64.indexOf(body[i+3]);
    bytes.push(v>>16&255, v>>8&255, v&255);
  }
  let s = '';
  for (const b of bytes){ s += SYM[b>>4]; s += SYM[b&15]; }
  return s.slice(0,len);
}
const check = s => { let k=0; for (const ch of s) k = (k*31 + ch.charCodeAt(0)) % 1296; return k.toString(36).padStart(2,'0'); };
export function encode(n, par, cells){
  const body = pack(cells), head = 'TG1' + n + Math.min(1295,par).toString(36).padStart(2,'0');
  return head + body + check(head+body);
}
export function decode(text){
  const m = /TG1[345][0-9a-z]{2}[A-Za-z0-9_-]{20,}/.exec((text||'').replace(/\s+/g,''));
  if (!m) return null;
  const s = m[0], n = +s[3], L = BODY[n]; if (!L) return null;
  const par = parseInt(s.slice(4,6),36), body = s.slice(6,6+L), chk = s.slice(6+L,8+L);
  if (body.length!==L || chk.length!==2 || check(s.slice(0,6)+body)!==chk) return null;
  const cells = unpack(body, n**3);
  if ([...cells].some(ch => !SYM.includes(ch))) return null;
  return {n, par, cells};
}
// Checks an island as the author drew it. Returns {ok,start} or {ok:false,error}.
export function checkIsland(raw, n){
  const cnt = ch => { let k=0; for (const x of raw) if (x===ch) k++; return k; };
  for (const [a,b] of ['PQ','RS']) if ((cnt(a)>0)!==(cnt(b)>0)) return {ok:false,error:'portal'};
  const seeds = cnt('s'), drops = cnt('w');
  if (!seeds) return {ok:false,error:'noseed'};
  if (drops < seeds) return {ok:false,error:'fewdrops'};
  const r = settle(raw, n, DOWN);
  if (r.loop) return {ok:false,error:'loop'};
  if (r.lost) return {ok:false,error:'burned'};
  if (!r.cells.includes('s')) return {ok:false,error:'won'};
  return {ok:true, start:r.cells};
}
