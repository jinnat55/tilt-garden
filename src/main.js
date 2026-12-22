import LEVELS from './levels.json';
import DAILY from './daily.json';
import {settle,isWon,isDead,DOWN} from './engine.js';
import {createWorld} from './world.js';
import {THEMES} from './themes.js';
import * as audio from './audio.js';
import * as solver from './solver.js';
import * as monet from './monet.js';
import {encode,decode,checkIsland} from './codec.js';
import {STORE_URL,PRIVACY_URL,DAILY_EPOCH} from './config.js';
import {T,f} from './text.js';
import {Haptics,ImpactStyle} from '@capacitor/haptics';
import {App} from '@capacitor/app';
import {Share} from '@capacitor/share';
import {Filesystem,Directory} from '@capacitor/filesystem';
import {Capacitor} from '@capacitor/core';

const $=id=>document.getElementById(id);
const store={ get(){try{return JSON.parse(localStorage.getItem('tiltgarden'))||{};}catch{return {};}}, put(){try{localStorage.setItem('tiltgarden',JSON.stringify(save));}catch{}} };
const save=Object.assign({stars:{},sound:true,music:true,haptics:true,quality:'auto',qAuto:2,arrows:true,islands:[],daily:{last:-9999,streak:0,best:{}},hint:{day:-1,left:3},lang:(navigator.language||'en').startsWith('bn')?'bn':'en'},store.get());
audio.setSound(save.sound); audio.setMusic(save.music);
let world;
try{ world=createWorld($('c')); }catch(e){ document.body.classList.add('nogl'); throw e; }

// ---- chapters: five of six levels, then four of fifteen
const CH=[0,6,12,18,24,30,45,60,75,LEVELS.length];
const chapterOf=i=>{let c=0; while(c<CH.length-2&&i>=CH[c+1]) c++; return c;};
const MOOD=[146.8,164.8,174.6,130.8,196,155.6,185,138.6,174.6];

let cur=null, mode='story', idx=0, cells='', g=DOWN, history=[], moves=0, busy=false, playing=false, screen='title', hintToken=0, backTo='title';
const t=k=>T[save.lang][k];
const num=v=>save.lang==='bn'?String(v).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]):String(v);
const reach=()=>{let i=0; while(i<LEVELS.length-1&&save.stars[i]) i++; return i;};
const isOpen=i=>i<=reach()+2;
const buzz=style=>{ if(save.haptics&&Capacitor.isNativePlatform()) Haptics.impact({style}).catch(()=>{}); };
let toastTimer; function toast(m){ const e=$('toast'); e.textContent=m; e.classList.add('on'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>e.classList.remove('on'),2400); }

// ---- today's garden
const today=()=>{const d=new Date(); return Math.max(0,Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(...DAILY_EPOCH))/864e5));};
const dailyLevel=day=>{ const b=DAILY.length?DAILY[((day%DAILY.length)+DAILY.length)%DAILY.length]:null;
  const L=b?{n:b[0],par:b[1],c:b[2]}:LEVELS[30+((day%60)+60)%60]; return {n:L.n,par:L.par,c:L.c}; };
const streakNow=()=>{ const d=save.daily, n=today(); return d.last===n||d.last===n-1?d.streak:0; };

function applyTheme(i){
  const T0=world.setTheme(i), s=document.body.style;
  s.setProperty('--s0',T0.sky[0]); s.setProperty('--s1',T0.sky[1]); s.setProperty('--s2',T0.sky[2]); s.setProperty('--glow',T0.glow);
  audio.setMood(MOOD[i%MOOD.length]);
}
const SCREENS=['title','map','hud','win','menu','settings','studio','islands','codeDlg','impDlg'];
function show(name){
  screen=name;
  for(const s of SCREENS) $(s).hidden = !(s===name || (s==='hud'&&(name==='win'||name==='menu')) || (s==='studio'&&(name==='codeDlg'||name==='impDlg')) || (s==='islands'&&name==='impDlg'&&false));
  const w=(name==='codeDlg'||name==='impDlg')?'studio':name;
  world.setIdle(w==='title'||w==='map'||w==='settings'||w==='islands');
  world.view.shift = w==='title' ? .5 : 0;
  world.view.zoom = w==='title' ? 1.25 : 1; world.view.cy=.5;
  if(w==='studio') studioFrame();
  if(w!=='studio') world.setLayer(null);
}
function texts(){
  document.documentElement.lang=save.lang;
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  const s=streakNow(); $('streakBadge').hidden=!s; $('streakBadge').textContent='🔥 '+num(s);
  $('eName').placeholder=t('eNameDef'); document.querySelector('#hud .pad').hidden=!save.arrows;
  if(screen==='settings') renderSettings(); if(screen==='islands') renderIslands(); if(screen==='studio'){ studioDraw(); studioStatus(...(studioStatus.last||[])); }
  if(playing) hud();
}
function hud(){
  $('lvl').textContent= mode==='daily' ? f(t('dailyTitle'),{n:num(today()+1)}) : mode==='story' ? `${t('level')} ${num(idx+1)}` : (cur.name||t('eNameDef'));
  $('chap').textContent= mode==='story' ? t('chapters')[chapterOf(idx)] : mode==='daily' ? t('daily') : t('studio');
  $('moves').textContent=`${t('moves')} ${num(moves)}`;
  $('par').textContent=`${t('best')} ${num(cur.par)}`;
  $('undo').disabled=!history.length;
  $('hintBtn').textContent = !monet.active() ? t('hint') : save.hint.left>0 ? `${t('hint')} · ${num(save.hint.left)}` : '▶ '+t('hint');
}
function say(msg,ms=0){ const e=$('tip'); e.textContent=msg||''; e.classList.toggle('on',!!msg); clearTimeout(say.h); if(msg&&ms) say.h=setTimeout(()=>e.classList.remove('on'),ms); }
const unhint=()=>document.querySelectorAll('.tilt').forEach(b=>b.classList.remove('hint'));

// ---- play
function start(level,m,theme,i=0){
  cur=level; mode=m; idx=i; cells=level.c; g=DOWN; history=[]; moves=0; busy=false; playing=true; hintToken++; solver.cancel();
  applyTheme(theme);
  world.setQuaternion(world.quaternion.clone().identity()); world.build(cells,level.n,g);
  show('hud'); world.snap(); unhint(); hud();
  say(m==='story'?(t('tips')[i]||''):'');
}
const loadStory=i=>start({...LEVELS[i]},'story',chapterOf(i),i);
const loadDaily=()=>{ const n=today(); start(dailyLevel(n),'daily',((n%9)+9)%9,0); };
async function tilt(side,base){
  if(busy||screen!=='hud') return;
  audio.unlock(); unhint(); hintToken++;
  const q=world.rotationFor(side,base), ng=world.localGravity(q);
  if(ng===g){ if(base) world.rotateTo(base,160); return; }
  busy=true; say(mode==='story'&&idx<3?t('tips')[idx]:'');
  history.push({cells,g,moves,q:(base||world.quaternion).clone()});
  audio.sfx.turn(); buzz(ImpactStyle.Light);
  world.orient(ng);
  await world.rotateTo(q);
  const log=[], r=settle(cells,cur.n,ng,log);
  cells=r.cells; g=ng; moves++;
  const landed={};
  await world.play(log,ev=>{
    if(ev==='bloom'){audio.sfx.bloom(); buzz(ImpactStyle.Medium);} else if(ev==='burn') audio.sfx.burn(); else if(ev==='cool'){audio.sfx.cool(); buzz(ImpactStyle.Heavy);}
    else if(ev==='warp') audio.sfx.warp(); else if(ev==='smash'){audio.sfx.smash(); buzz(ImpactStyle.Medium);}
    else if(ev.startsWith('land-')&&!landed[ev]){landed[ev]=1; if(ev==='land-o'){audio.sfx.stone(); world.shake(.05);} else audio.sfx.drop();}
  });
  hud();
  if(isWon(cells)) return win();
  if(isDead(cells)||r.loop) say(t('burned'));
  busy=false;
}
async function undo(){
  if(busy||!history.length) return;
  busy=true; hintToken++; audio.unlock(); audio.sfx.tap(); unhint(); say('');
  const h=history.pop(); cells=h.cells; g=h.g; moves=h.moves;
  const now=world.quaternion.clone(); world.build(cells,cur.n,g); world.setQuaternion(now);
  await world.rotateTo(h.q,300); busy=false; hud();
}
async function giveHint(){
  if(isDead(cells)) return say(t('burned'),3000);
  const my=++hintToken; say(t('thinking'));
  const r=await solver.run(cells,cur.n,g,200000);
  if(my!==hintToken||screen!=='hud') return;
  if(!r.path){ audio.sfx.no(); return say(r.exceeded?t('hintFail'):t('stuck'),3500); }
  const side=['left','right','away','near'].find(s=>world.localGravity(world.rotationFor(s))===r.path[0]);
  if(side){ $('t-'+side).classList.add('hint'); audio.sfx.tap(); say(`${t('hintSay')} ${num(r.path.length)}`,3500); }
}
async function hint(){
  if(busy) return;
  if(monet.active()){
    const d=today(); if(save.hint.day!==d) save.hint={day:d,left:3};
    if(save.hint.left>0){ save.hint.left--; store.put(); hud(); }
    else { say(t('adHint')); if(!await monet.watchForHint()) return; }
  }
  giveHint();
}
function win(){
  const par=cur.par, stars=moves<=par?3:moves<=par+2?2:1;
  let extra='';
  if(mode==='story'){ save.stars[idx]=Math.max(save.stars[idx]||0,stars); }
  else if(mode==='daily'){
    const d=today(), D=save.daily;
    D.best[d]=Math.min(D.best[d]||99,moves);
    if(D.last!==d){ D.streak=(D.last===d-1)?D.streak+1:1; D.last=d; }
    for(const k of Object.keys(D.best)) if(+k<d-30) delete D.best[k];
    extra=`🔥 ${f(t('dailyStreak'),{n:num(D.streak)})} · ${t('comeBack')}`;
  } else if(mode==='island'){ const il=save.islands.find(x=>x.id===cur.id); if(il) il.stars=Math.max(il.stars||0,stars); }
  store.put();
  world.celebrate(); world.bloomShow(i=>audio.sfx.petal(i)); audio.sfx.win(); say(''); lastWin={stars,moves,par};
  setTimeout(()=>{
    if(screen!=='hud'&&screen!=='menu') return;
    $('winStars').innerHTML=[1,2,3].map(k=>`<i class="${k<=stars?'on':''}" style="--d:${k*.18}s">★</i>`).join('');
    const last=mode==='story'&&idx===LEVELS.length-1;
    $('winTitle').textContent=last?t('finished'):t('won')[stars-1];
    $('winInfo').textContent=`${t('moves')} ${num(moves)} · ${t('best')} ${num(par)}`;
    $('dailyInfo').hidden=!extra; $('dailyInfo').textContent=extra;
    $('next').textContent= mode==='story'? (last?t('levels'):t('next')) : mode==='daily'? t('menu') : mode==='test'? t('backToEditor') : t('backToIslands');
    $('shareBtn').hidden=mode==='test';
    show('win'); texts();
  },2600);
}
let lastWin=null;
function next(){
  if(mode==='story') return idx===LEVELS.length-1?map():loadStory(idx+1);
  back();
}
function again(){ if(mode==='story') loadStory(idx); else if(mode==='daily') loadDaily(); else start(cur,mode,cur.theme??7,0); }

// ---- sharing
async function card(){
  try{ await document.fonts.load('800 70px Baloo'); await document.fonts.load('700 40px Baloo'); }catch{}
  const W=1080,H=1350, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d');
  const th=THEMES[(mode==='daily'?((today()%9)+9)%9:mode==='story'?chapterOf(idx):7)];
  const gr=x.createLinearGradient(0,0,0,H); gr.addColorStop(0,th.sky[0]); gr.addColorStop(.55,th.sky[1]); gr.addColorStop(1,th.sky[2]); x.fillStyle=gr; x.fillRect(0,0,W,H);
  const gl=x.createRadialGradient(W/2,H*1.02,10,W/2,H*1.02,H*.7); gl.addColorStop(0,th.glow); gl.addColorStop(1,'transparent'); x.globalAlpha=.65; x.fillStyle=gl; x.fillRect(0,0,W,H); x.globalAlpha=1;
  const img=new Image(); await new Promise(r=>{img.onload=r; img.onerror=r; img.src=world.snapshot();});
  if(img.width){ const s=Math.min(img.width,img.height*.8), sx=(img.width-s)/2, sy=Math.max(0,Math.min(img.height-s,img.height*.47-s/2)); x.drawImage(img,sx,sy,s,s,70,250,940,940); }
  x.textAlign='center'; x.fillStyle='#fff8ec'; x.font="800 84px Baloo, sans-serif";
  const title=mode==='daily'?f(t('dailyTitle'),{n:num(today()+1)}):mode==='story'?`${t('level')} ${num(idx+1)}`:(cur.name||t('name'));
  x.shadowColor='rgba(20,8,50,.7)'; x.shadowBlur=14; x.fillText(title,W/2,140);
  x.font="700 46px Baloo, sans-serif"; x.fillStyle='#ffd166'; x.fillText('★'.repeat(lastWin.stars)+'☆'.repeat(3-lastWin.stars),W/2,208);
  x.fillStyle='#fff8ec'; x.font="700 50px Baloo, sans-serif"; x.fillText(`${t('moves')} ${num(lastWin.moves)} · ${t('best')} ${num(lastWin.par)}`,W/2,1240);
  x.font="800 56px Baloo, sans-serif"; x.fillStyle='#ffd9a0'; x.fillText(t('name'),W/2,1310);
  return new Promise(r=>cv.toBlob(r,'image/png'));
}
function shareText(){
  const st='★'.repeat(lastWin.stars)+'☆'.repeat(3-lastWin.stars);
  const head=mode==='daily'?`${t('name')} · ${f(t('dailyTitle'),{n:num(today()+1)})} 🌱`:`${t('name')} · ${t('level')} ${mode==='story'?num(idx+1):''} 🌱`;
  const streak=mode==='daily'&&streakNow()>1?`\n🔥 ${f(t('dailyStreak'),{n:num(streakNow())})}`:'';
  return `${head}\n${st} ${t('moves')} ${num(lastWin.moves)} / ${t('best')} ${num(lastWin.par)}${streak}${STORE_URL?'\n'+STORE_URL:''}`;
}
const toB64=b=>new Promise(r=>{const fr=new FileReader(); fr.onload=()=>r(String(fr.result).split(',')[1]); fr.readAsDataURL(b);});
async function shareOut(text,blob){
  if(Capacitor.isNativePlatform()){
    try{
      if(blob){ await Filesystem.writeFile({path:'tilt-garden-share.png',data:await toB64(blob),directory:Directory.Cache}); const u=await Filesystem.getUri({path:'tilt-garden-share.png',directory:Directory.Cache}); await Share.share({text,files:[u.uri],dialogTitle:t('share')}); return true; }
      await Share.share({text,dialogTitle:t('share')}); return true;
    }catch(e){ if(String(e&&e.message).toLowerCase().includes('cancel')) return true; try{ await Share.share({text}); return true; }catch{ return false; } }
  }
  try{
    if(blob&&navigator.canShare&&navigator.canShare({files:[new File([blob],'tilt-garden.png',{type:'image/png'})]})){ await navigator.share({text,files:[new File([blob],'tilt-garden.png',{type:'image/png'})]}); return true; }
    if(navigator.share){ await navigator.share({text}); return true; }
  }catch(e){ if(e&&e.name==='AbortError') return true; }
  try{ await navigator.clipboard.writeText(text); toast(t('copied')); return true; }catch{ return false; }
}
async function shareResult(){ if(!lastWin) return; const text=shareText(); let blob=null; try{ blob=await card(); }catch{} if(!await shareOut(text,blob)) toast(t('shareFail')); }

// ---- level map
function map(){
  playing=false; hintToken++; solver.cancel();
  const u=reach(), total=Object.values(save.stars).reduce((a,b)=>a+b,0);
  $('total').textContent=`★ ${num(total)} / ${num(LEVELS.length*3)}`;
  $('grid').innerHTML=t('chapters').map((name,c)=>`<section><h3>${name}</h3><div class="row">${LEVELS.slice(CH[c],CH[c+1]).map((_,k)=>{const i=CH[c]+k,s=save.stars[i]||0; return `<button data-i="${i}" ${isOpen(i)?'':'disabled'} class="${i===u?'now':''}"><b>${num(i+1)}</b><small>${'★'.repeat(s)}${'☆'.repeat(3-s)}</small></button>`;}).join('')}</div></section>`).join('');
  applyTheme(chapterOf(u)); world.setQuaternion(world.quaternion.clone().identity()); world.build(LEVELS[u].c,LEVELS[u].n,DOWN); show('map');
  const now=$('grid').querySelector('.now'); if(now) now.scrollIntoView({block:'center'});
}
function home(){ playing=false; hintToken++; solver.cancel(); const u=reach(); applyTheme(chapterOf(u)); world.setQuaternion(world.quaternion.clone().identity()); world.build(LEVELS[u].c,LEVELS[u].n,DOWN); show('title'); texts(); }

// ---- settings
const QUAL=['auto','high','med','low'], QN={auto:'qAuto',high:'qHigh',med:'qMed',low:'qLow'};
function applyQuality(){
  if(save.quality==='auto'){ world.setAutoQuality(true); world.setQuality(save.qAuto??2,false); }
  else { world.setAutoQuality(false); world.setQuality({high:2,med:1,low:0}[save.quality],false); }
}
world.onQuality(q=>{ if(save.quality==='auto'){ save.qAuto=q; store.put(); } });
let resetArmed=false;
function renderSettings(){
  const row=(label,id,val)=>`<div class="setrow"><span>${label}</span><button id="${id}">${val}</button></div>`;
  $('setList').innerHTML=
    row(t('setSound'),'sSound',save.sound?t('on'):t('off'))+row(t('setMusic'),'sMusic',save.music?t('on'):t('off'))+
    row(t('setHaptics'),'sHap',save.haptics?t('on'):t('off'))+row(t('setArrows'),'sArr',save.arrows?t('on'):t('off'))+row(t('setQuality'),'sQual',t(QN[save.quality]))+
    row(t('setLang'),'sLang',t('langName'))+
    (monet.active()?row(t('supporter'),'sSup','★'):'')+
    row(t('setReset'),'sReset',resetArmed?t('resetAsk'):'✕')+
    `<button class="ghost" id="sPriv">${t('privacy')}</button>`;
}
$('setList').addEventListener('click',async e=>{
  const id=e.target.closest('button')?.id; if(!id) return; audio.unlock(); audio.sfx.tap();
  if(id==='sSound'){ save.sound=!save.sound; audio.setSound(save.sound); }
  else if(id==='sMusic'){ save.music=!save.music; audio.setMusic(save.music); }
  else if(id==='sHap'){ save.haptics=!save.haptics; if(save.haptics) buzz(ImpactStyle.Medium); }
  else if(id==='sArr'){ save.arrows=!save.arrows; }
  else if(id==='sQual'){ save.quality=QUAL[(QUAL.indexOf(save.quality)+1)%QUAL.length]; applyQuality(); }
  else if(id==='sLang'){ save.lang=save.lang==='bn'?'en':'bn'; }
  else if(id==='sSup'){ if(await monet.buySupporter()) toast(t('supporterThanks')); }
  else if(id==='sReset'){ if(!resetArmed){ resetArmed=true; setTimeout(()=>{resetArmed=false; if(screen==='settings') renderSettings();},4000); } else { resetArmed=false; save.stars={}; save.daily={last:-9999,streak:0,best:{}}; toast(t('resetDone')); } }
  else if(id==='sPriv'){ window.open(PRIVACY_URL,'_blank'); return; }
  store.put(); texts();
});

// ---- island studio
const TOOLS=['.','#','s','w','o','e','g','c','P','Q','R','S','X'];
const GLYPH={'.':'','#':'🟪',s:'🌱',w:'💧',o:'🟠',e:'🔥',g:'🟨',c:'🧱',P:'A',Q:'A′',R:'B',S:'B′'};
const gl=ch=>GLYPH[ch]===undefined?ch:GLYPH[ch];
const toolCls=ch=>'PQ'.includes(ch)?'pa':'RS'.includes(ch)?'pb':'';
let sn=4, raw=Array(64).fill('.'), layer=0, tool='#', verified=null, checkTimer=0, editId=null;
function studioNew(size,keep){
  sn=size; raw=keep&&keep.length===size**3?keep.slice():Array(size**3).fill('.'); layer=Math.min(layer,sn-1); verified=null;
  studioDraw(); studioSync();
}
// Keep the 3D island in the free space between the header and the editor panel.
function studioFrame(){
  requestAnimationFrame(()=>{ if(screen!=='studio'&&screen!=='codeDlg'&&screen!=='impDlg') return;
    const H=innerHeight, p=$('stPanel'), gone=p.classList.contains('gone'), top=gone?H*.9:p.getBoundingClientRect().top, head=72;
    const R=Math.max(120,top-head);
    world.view.cy=(head+R/2)/H; world.view.shift=0; world.view.zoom=Math.max(1,Math.min(2.6,.4*H/(.85*R)));
  });
}
function studioDraw(){
  const grid=$('eGrid'); grid.className='egrid n'+sn; grid.style.gridTemplateColumns=`repeat(${sn},auto)`;
  let h=''; for(let z=0;z<sn;z++) for(let x=0;x<sn;x++){ const ch=raw[x+sn*(layer+sn*z)]; h+=`<button data-x="${x}" data-z="${z}" class="${ch==='.'?'':'fill1'} ${toolCls(ch)}" aria-label="${t('tool')[ch]}">${gl(ch)}</button>`; }
  grid.innerHTML=h;
  $('eTools').innerHTML=TOOLS.map(ch=>`<button data-k="${ch}" class="${tool===ch?'sel':''} ${toolCls(ch)}" aria-label="${ch==='X'?t('eClear'):t('tool')[ch]}" title="${ch==='X'?t('eClear'):t('tool')[ch]}">${ch==='.'?'⌫':ch==='X'?'🗑':gl(ch)}</button>`).join('');
  $('layTxt').textContent=f(t('eLayer'),{a:num(layer+1),b:num(sn)});
  document.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('on',+b.dataset.n===sn));
  world.setLayer(layer); studioFrame();
}
function studioSync(){
  world.setQuaternion(world.quaternion.clone().identity()); world.build(raw.join(''),sn,DOWN); world.setLayer(layer); world.snap();
  verified=null; solver.cancel(); clearTimeout(checkTimer); studioStatus('wait'); checkTimer=setTimeout(studioCheck,500);
}
function studioStatus(kind,arg){
  const e=$('eStatus'); studioStatus.last=[kind,arg];
  e.className=''; if(!kind||kind==='wait'){ e.textContent=kind==='wait'?t('eChecking'):t('eHint'); return; }
  if(kind==='ok'){ e.className='ok'; e.textContent=f(t('eOk'),{n:num(arg)}); }
  else if(kind==='err'){ e.className='bad'; e.textContent=t('eErr')[arg]; }
  else { e.className='bad'; e.textContent=t(kind); }
}
async function studioCheck(){
  const s=raw.join(''); if(s.split('').every(c=>c==='.')) return studioStatus(null);
  const v=checkIsland(s,sn); if(!v.ok) return studioStatus('err',v.error);
  studioStatus('wait'); const mine=s;
  const r=await solver.run(v.start,sn,DOWN,300000);
  if(r.cancelled||mine!==raw.join('')) return;
  if(r.path){ verified={n:sn,c:v.start,par:r.path.length}; studioStatus('ok',r.path.length); }
  else studioStatus(r.exceeded?'eTooBig':'eNoSol');
}
$('eGrid').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return; audio.unlock(); audio.sfx.tap();
  const i=+b.dataset.x+sn*(layer+sn*(+b.dataset.z));
  if('PQRS'.includes(tool)){ const k=raw.indexOf(tool); if(k>=0) raw[k]='.'; }
  raw[i]=raw[i]===tool&&tool!=='.'?'.':tool; studioDraw(); studioSync();
});
$('eTools').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; audio.sfx.tap(); if(b.dataset.k==='X'){ raw=Array(sn**3).fill('.'); studioDraw(); return studioSync(); } tool=b.dataset.k; studioDraw(); });
document.querySelectorAll('[data-n]').forEach(b=>b.addEventListener('click',()=>{ audio.sfx.tap(); if(+b.dataset.n!==sn){ layer=0; studioNew(+b.dataset.n); } }));
on('layUp',()=>{ if(layer<sn-1){ layer++; studioDraw(); } }); on('layDn',()=>{ if(layer>0){ layer--; studioDraw(); } });
function openStudio(il){
  playing=false; hintToken++; applyTheme(7); tool='#';
  if(il){ editId=il.id; layer=0; $('eName').value=il.name; sn=il.n; raw=il.c.split(''); }
  else if(!editId&&raw.every(c=>c==='.')){ $('eName').value=''; }
  $('stPanel').classList.remove('gone'); show('studio'); studioDraw(); studioSync();
}
function saveIsland(){
  if(!verified) return toast(t('eNoSol'));
  const name=($('eName').value.trim()||t('eNameDef')).slice(0,24);
  const ex=editId&&save.islands.find(x=>x.id===editId);
  if(ex){ Object.assign(ex,{name,n:verified.n,c:verified.c,par:verified.par,stars:0}); }
  else { if(save.islands.length>=60) return toast(t('eFull')); const id=Date.now().toString(36); save.islands.unshift({id,name,n:verified.n,c:verified.c,par:verified.par,stars:0}); editId=id; }
  store.put(); toast(t('eSaved'));
}
on('eSave',saveIsland);
on('eTest',()=>{ if(!verified) return toast(t('eNoSol')); start({n:verified.n,c:verified.c,par:verified.par,name:$('eName').value.trim()||t('eNameDef')},'test',7); });
on('eCode',()=>{ if(!verified) return toast(t('eNoSol')); openCode(encode(verified.n,verified.par,verified.c)); });
on('eImport',()=>{ $('impBox').value=''; $('impMsg').textContent=''; show('impDlg'); });
on('stBack',()=>home()); on('stEye',()=>{ $('stPanel').classList.toggle('gone'); studioFrame(); }); on('stIslands',()=>islandsScreen());
function openCode(code){ $('codeTitle').textContent=t('codeTitle'); $('codeBox').value=code; show('codeDlg'); }
on('codeClose',()=>show('studio')); on('impClose',()=>show('studio'));
on('codeCopy',async()=>{ try{ await navigator.clipboard.writeText($('codeBox').value); toast(t('copied')); }catch{ $('codeBox').select(); } });
on('codeShare',async()=>{ const txt=`${t('name')} 🌱\n${$('codeBox').value}${STORE_URL?'\n'+STORE_URL:''}`; if(!await shareOut(txt,null)) toast(t('shareFail')); });
on('impAdd',async()=>{
  const d=decode($('impBox').value); const m=$('impMsg'); m.textContent='';
  if(!d) return m.textContent=t('codeBad');
  const v=checkIsland(d.cells,d.n); if(!v.ok) return m.textContent=t('codeBad');
  if(save.islands.length>=60) return m.textContent=t('eFull');
  m.textContent=t('eChecking'); const r=await solver.run(v.start,d.n,DOWN,300000);
  if(!r.path) return m.textContent=t('codeNoSol');
  save.islands.unshift({id:Date.now().toString(36),name:t('eNameDef'),n:d.n,c:v.start,par:r.path.length,stars:0}); store.put();
  toast(t('codeAdded')); islandsScreen();
});
function islandsScreen(){ playing=false; hintToken++; solver.cancel(); applyTheme(7); show('islands'); renderIslands();
  world.setQuaternion(world.quaternion.clone().identity()); const il=save.islands[0]; if(il) world.build(il.c,il.n,DOWN); }
function renderIslands(){
  const L=save.islands; $('isList').innerHTML=L.length?L.map(il=>`<div class="item" data-id="${il.id}"><div><b>${esc(il.name)}</b><br><small>${num(il.n)}×${num(il.n)}×${num(il.n)} · ${t('best')} ${num(il.par)} · ${'★'.repeat(il.stars||0)}${'☆'.repeat(3-(il.stars||0))}</small></div>
    <div class="pair"><button data-a="play">${t('play')}</button><button data-a="code">${t('eCode')}</button><button data-a="edit">${t('eEdit')}</button><button data-a="del">${t('eDelete')}</button></div></div>`).join(''):`<p style="text-align:center;color:var(--dim)">${t('eNone')}</p>`;
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
$('isList').addEventListener('click',e=>{
  const b=e.target.closest('button'), it=e.target.closest('.item'); if(!b||!it) return; audio.unlock(); audio.sfx.tap();
  const il=save.islands.find(x=>x.id===it.dataset.id); if(!il) return;
  if(b.dataset.a==='play') start({...il},'island',7);
  else if(b.dataset.a==='edit'){ openStudio(il); }
  else if(b.dataset.a==='code'){ show('studio'); openCode(encode(il.n,il.par,il.c)); }
  else if(b.dataset.a==='del'){ save.islands=save.islands.filter(x=>x.id!==il.id); if(editId===il.id) editId=null; store.put(); renderIslands(); }
});
on('isBack',()=>home()); on('isNew',()=>{ editId=null; openStudio(); });

// ---- wiring
function on(id,fn){ $(id).addEventListener('click',()=>{audio.unlock(); fn();}); }
on('play',()=>loadStory(reach())); on('dailyBtn',loadDaily); on('levelsBtn',map); on('mapBack',home);
on('studioBtn',()=>{ editId=null; raw=Array(sn**3).fill('.'); $('eName').value=''; openStudio(); }); on('islandsBtn',islandsScreen);
on('setBtn',()=>{ resetArmed=false; show('settings'); renderSettings(); }); on('setBack',home);
$('grid').addEventListener('click',e=>{const b=e.target.closest('button'); if(b&&!b.disabled){audio.unlock(); audio.sfx.tap(); loadStory(+b.dataset.i);}});
for(const s of ['left','right','away','near']) on('t-'+s,()=>tilt(s));
on('undo',undo); on('hintBtn',hint); on('restart',()=>{if(!busy){audio.sfx.tap(); again();}});
on('menuBtn',()=>{ if(!busy){ $('toMap').textContent=mode==='story'?t('levels'):mode==='test'?t('backToEditor'):mode==='island'?t('backToIslands'):t('menu'); show('menu'); } }); on('resume',()=>show('hud')); on('toMap',()=>back(true));
on('next',next); on('again',again); on('shareBtn',shareResult);

// Swipe the island to tilt it; hold still for a moment, then drag, to look around. In the studio a drag just looks around.
const SWIPE=46; let ptr=null;
function swipeSide(dx,dy){ const ax=Math.abs(dx), ay=Math.abs(dy); if(Math.hypot(dx,dy)<14) return null; if(ax>ay*1.25) return dx<0?'left':'right'; if(ay>ax*1.25) return dy<0?'away':'near'; return null; }
$('c').addEventListener('pointerdown',e=>{
  audio.unlock(); if(screen!=='hud'&&screen!=='studio') return; if(screen==='hud'&&busy) return;
  ptr={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,mode:screen==='studio'?'look':'tilt',side:null,armed:false,base:world.quaternion.clone()};
  if(ptr.mode==='tilt') ptr.timer=setTimeout(()=>{ if(ptr&&!ptr.side){ ptr.mode='look'; buzz(ImpactStyle.Light); } },380);
  $('c').setPointerCapture(e.pointerId);
});
$('c').addEventListener('pointermove',e=>{
  if(!ptr) return; const dx=e.clientX-ptr.x, dy=e.clientY-ptr.y;
  if(ptr.mode==='look'){ world.drag(e.clientX-ptr.lx,e.clientY-ptr.ly); ptr.lx=e.clientX; ptr.ly=e.clientY; return; }
  const side=swipeSide(dx,dy), d=Math.hypot(dx,dy); if(side) clearTimeout(ptr.timer);
  ptr.side=side; world.preview(ptr.base,side,d/110);
  const armed=!!side&&d>=SWIPE; if(armed&&!ptr.armed) buzz(ImpactStyle.Light); ptr.armed=armed;
});
for(const ev of ['pointerup','pointercancel']) $('c').addEventListener(ev,e=>{
  if(!ptr) return; const p=ptr; ptr=null; clearTimeout(p.timer);
  if(p.mode==='look'){ world.snap(); return; }
  if(ev==='pointerup'&&p.armed&&p.side) tilt(p.side,p.base); else world.rotateTo(p.base,160);
});
addEventListener('keydown',e=>{ if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName)) return; const k={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'away',ArrowDown:'near'}[e.key]; if(k){e.preventDefault(); tilt(k);} else if(e.key==='z') undo(); else if(e.key==='Escape') back(); });
function back(fromMenu){
  if(screen==='menu'&&!fromMenu) return show('hud');
  if(screen==='codeDlg'||screen==='impDlg') return show('studio');
  if(screen==='hud'||screen==='win'||screen==='menu'){
    playing=false; hintToken++; solver.cancel();
    if(mode==='story') return map(); if(mode==='test') return openStudio(); if(mode==='island') return islandsScreen(); return home();
  }
  if(screen==='studio'||screen==='settings'||screen==='islands'||screen==='map') return home();
  if(Capacitor.isNativePlatform()) App.exitApp();
}
if(Capacitor.isNativePlatform()){ App.addListener('backButton',()=>back()); App.addListener('appStateChange',({isActive})=>{world.setRunning(isActive); audio.pause(!isActive);}); }
document.addEventListener('visibilitychange',()=>audio.pause(document.hidden));
$('eName').addEventListener('keydown',e=>e.stopPropagation());

applyQuality(); texts(); home(); monet.init();
window.__game={load:loadStory,daily:loadDaily,tilt,hint,undo,world,openStudio,map,home,show,save,state:()=>({idx,cells,g,moves,busy,screen,mode,verified,raw:raw.join('')})};
