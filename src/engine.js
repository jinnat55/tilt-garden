// Rules shared by the game, the hint solver, the editor and the level generator.
// Cells: . empty  # rock  s seed  T grown tree  e ember  g grate  o stone  w drop  G drop inside grate
//        c cracked rock (a falling stone shatters it)  P Q / R S  wormhole pairs
export const DIRS = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
export const DOWN = 3;
export const PARTNER = {P:'Q',Q:'P',R:'S',S:'R'};
export const turns = g => [0,1,2,3,4,5].filter(d => (d>>1) !== (g>>1));
const cache = {};
function table(n){
  if (cache[n]) return cache[n];
  return cache[n] = DIRS.map(([dx,dy,dz]) => {
    const next = [], depth = [];
    for (let i=0;i<n*n*n;i++){
      const x=i%n, y=(i/n|0)%n, z=i/(n*n)|0, a=x+dx,b=y+dy,c=z+dz;
      next[i] = (a<0||b<0||c<0||a>=n||b>=n||c>=n) ? -1 : a+n*(b+n*c);
      depth[i] = x*dx+y*dy+z*dz;
    }
    const order = [...next.keys()].sort((p,q)=>depth[q]-depth[p]);
    return {next, order};
  });
}
export function settle(cells, n, g, log){
  const c = cells.split(''), {next, order} = table(n)[g], pos = {};
  for (let i=0;i<c.length;i++) if (PARTNER[c[i]]) pos[c[i]] = i;
  let lost = 0, moved = true, guard = 0;
  while (moved && guard++ < 300){
    moved = false; const step = [], done = new Set();
    for (const i of order){
      const k = c[i];
      if (done.has(i) || (k!=='o' && k!=='w' && k!=='G')) continue;
      let j = next[i]; if (j<0) continue;
      let via = null;
      const mate = PARTNER[c[j]];
      if (mate){ // wormhole: leave from the far side of its twin, still travelling the same way
        const pj = pos[mate]; if (pj===undefined) continue;
        const j2 = next[pj]; if (j2<0) continue;
        via = [j,pj]; j = j2;
      }
      const t = c[j], left = k==='G' ? 'g' : '.';
      let ev = via ? 'warp' : 'move';
      if (k==='o'){
        if (t==='.') c[j]='o';
        else if (t==='e'){ c[j]='#'; ev='cool'; }
        else if (t==='c'){ c[j]='.'; step.push({from:i,to:j,ev:'smash'}); moved=true; continue; }
        else continue;
      } else {
        if (t==='.') c[j]='w';
        else if (t==='g') c[j]='G';
        else if (t==='s'){ c[j]='T'; ev='bloom'; }
        else if (t==='e'){ lost++; ev='burn'; }
        else continue;
      }
      c[i]=left; done.add(j); moved=true; step.push(via?{from:i,to:j,ev,via}:{from:i,to:j,ev});
    }
    if (log && step.length) log.push(step);
  }
  return {cells:c.join(''), lost, loop: guard>=300};
}
const count = (s,set) => { let k=0; for (const ch of s) if (set.includes(ch)) k++; return k; };
export const isWon = s => !s.includes('s');
export const isDead = s => count(s,'wG') < count(s,'s');
// Breadth-first search: shortest list of gravity directions that grows every seed.
export function solveEx(cells, n, g, limit=60000){
  if (isWon(cells)) return {path:[], exceeded:false};
  const seen = new Set([g+cells]); let front = [{cells,g,path:[]}];
  while (front.length){
    const nxt = [];
    for (const s of front) for (const d of turns(s.g)){
      const r = settle(s.cells,n,d);
      if (r.loop || isDead(r.cells)) continue;
      const key = d+r.cells; if (seen.has(key)) continue; seen.add(key);
      const path = [...s.path,d];
      if (isWon(r.cells)) return {path, exceeded:false};
      nxt.push({cells:r.cells,g:d,path});
      if (seen.size>limit) return {path:null, exceeded:true};
    }
    front = nxt;
  }
  return {path:null, exceeded:false};
}
export const solve = (cells,n,g,limit) => solveEx(cells,n,g,limit).path;
