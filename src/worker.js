import {solveEx} from './engine.js';
onmessage = e => { const {id,cells,n,g,limit} = e.data; const r = solveEx(cells,n,g,limit); postMessage({id,path:r.path,exceeded:r.exceeded}); };
