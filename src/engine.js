// Rules shared by the game, the hint solver and the level generator.
// Cells: . empty  # rock  s seed  T grown tree  e ember  g grate  o stone  w drop  G drop inside grate
export const DIRS = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
export const DOWN = 3;
export const turns = g => [0,1,2,3,4,5].filter(d => (d>>1) !== (g>>1));
const cache = {};
function table(n){ // per direction: neighbour of each cell, and scan order (deepest first)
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
  const c = cells.split(''), {next, order} = table(n)[g];
  let lost = 0, moved = true;
  while (moved){
    moved = false; const step = [], done = new Set();
    for (const i of order){
      const k = c[i];
      if (done.has(i) || (k!=='o' && k!=='w' && k!=='G')) continue;
      const j = next[i]; if (j<0) continue;
      const t = c[j], left = k==='G' ? 'g' : '.';
      let ev = 'move';
      if (k==='o'){
        if (t==='.') c[j]='o';
        else if (t==='e'){ c[j]='#'; ev='cool'; }
        else continue;
      } else {
        if (t==='.') c[j]='w';
        else if (t==='g') c[j]='G';
        else if (t==='s'){ c[j]='T'; ev='bloom'; }
        else if (t==='e'){ lost++; ev='burn'; }
        else continue;
      }
      c[i]=left; done.add(j); moved=true; step.push({from:i,to:j,ev});
    }
    if (log && step.length) log.push(step);
  }
  return {cells:c.join(''), lost};
}
const count = (s,set) => { let k=0; for (const ch of s) if (set.includes(ch)) k++; return k; };
export const isWon = s => !s.includes('s');
export const isDead = s => count(s,'wG') < count(s,'s');
// Breadth-first search: shortest list of gravity directions that grows every seed.
export function solve(cells, n, g, limit=60000){
  if (isWon(cells)) return [];
  const seen = new Set([g+cells]); let front = [{cells,g,path:[]}];
  while (front.length){
    const nxt = [];
    for (const s of front) for (const d of turns(s.g)){
      const r = settle(s.cells,n,d);
      if (isDead(r.cells)) continue;
      const key = d+r.cells; if (seen.has(key)) continue; seen.add(key);
      const path = [...s.path,d];
      if (isWon(r.cells)) return path;
      nxt.push({cells:r.cells,g:d,path});
      if (seen.size>limit) return null;
    }
    front = nxt;
  }
  return null;
}
