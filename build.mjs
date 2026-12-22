import {build} from 'esbuild'; import fs from 'fs';
const w=await build({entryPoints:['src/worker.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2020'});
const out=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2020',define:{__WORKER__:JSON.stringify(w.outputFiles[0].text)}});
const font=(set,w)=>`@font-face{font-family:'Baloo';font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/baloo-da-2/files/baloo-da-2-${set}-${w}-normal.woff2`).toString('base64')}) format('woff2');unicode-range:${set==='bengali'?'U+0964-0965,U+0980-09FF,U+200C-200D,U+25CC':'U+0000-00FF,U+2000-206F,U+2605-2606'}}`;
const fonts=['latin','bengali'].flatMap(s=>[500,700,800].map(w=>font(s,w))).join('\n');
const html=fs.readFileSync('src/index.html','utf8').replace('/*FONTS*/',()=>fonts).replace('/*APP*/',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'));
fs.mkdirSync('www',{recursive:true}); fs.writeFileSync('www/index.html',html); console.log((html.length/1024|0)+' KB');
