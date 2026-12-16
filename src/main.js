import LEVELS from './levels.json';
import {settle,solve,turns,isWon,isDead,DOWN,DIRS} from './engine.js';
import {createWorld} from './world.js';
import * as audio from './audio.js';
import {T} from './text.js';
import {Haptics,ImpactStyle} from '@capacitor/haptics';
import {App} from '@capacitor/app';
import {Capacitor} from '@capacitor/core';

const $=id=>document.getElementById(id);
const store={ get(){try{return JSON.parse(localStorage.getItem('tiltgarden'))||{};}catch{return {};}}, put(){try{localStorage.setItem('tiltgarden',JSON.stringify(save));}catch{}} };
const save=Object.assign({stars:{},sound:true,lang:(navigator.language||'en').startsWith('bn')?'bn':'en'},store.get());
audio.setSound(save.sound);
let world;
try{ world=createWorld($('c')); }catch(e){ document.body.classList.add('nogl'); throw e; }

let idx=0, cells='', g=DOWN, history=[], moves=0, busy=false, playing=false, screen='title';
const t=k=>T[save.lang][k];
const num=v=>save.lang==='bn'?String(v).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]):String(v);
const chapter=i=>Math.floor(i/6);
const unlocked=()=>{let i=0; while(i<LEVELS.length-1&&save.stars[i]) i++; return i;};
const buzz=style=>{ if(Capacitor.isNativePlatform()) Haptics.impact({style}).catch(()=>{}); };

function show(name){
  screen=name;
  for(const s of ['title','map','hud','win','menu']) $(s).hidden = !(s===name || (s==='hud'&&(name==='win'||name==='menu')));
  world.setIdle(name==='title'||name==='map');
  world.view.shift = name==='title' ? .5 : 0;
  world.view.zoom = name==='title' ? 1.25 : 1;
}
function texts(){
  document.documentElement.lang=save.lang;
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  $('soundBtn').textContent=save.sound?t('soundOn'):t('soundOff');
  if(playing) hud();
}
function hud(){
  $('lvl').textContent=`${t('level')} ${num(idx+1)}`;
  $('chap').textContent=t('chapters')[chapter(idx)];
  $('moves').textContent=`${t('moves')} ${num(moves)}`;
  $('par').textContent=`${t('best')} ${num(LEVELS[idx].par)}`;
  $('undo').disabled=!history.length;
}
function say(msg,ms=0){ const e=$('tip'); e.textContent=msg||''; e.classList.toggle('on',!!msg); clearTimeout(say.h); if(msg&&ms) say.h=setTimeout(()=>e.classList.remove('on'),ms); }
const unhint=()=>document.querySelectorAll('.tilt').forEach(b=>b.classList.remove('hint'));

function load(i){
  idx=i; const L=LEVELS[i]; cells=L.c; g=DOWN; history=[]; moves=0; busy=false; playing=true;
  world.setQuaternion(world.quaternion.clone().identity()); world.build(cells,L.n,g);
  show('hud'); world.snap(); unhint(); hud();
  say(t('tips')[i]||'');
}
async function tilt(side){
  if(busy||screen!=='hud') return;
  audio.unlock(); unhint();
  const q=world.rotationFor(side), ng=world.localGravity(q);
  if(ng===g) return;
  busy=true; say(idx<3?t('tips')[idx]:'');
  history.push({cells,g,moves,q:world.quaternion.clone()});
  audio.sfx.turn(); buzz(ImpactStyle.Light);
  world.orient(ng);
  await world.rotateTo(q);
  const log=[], r=settle(cells,LEVELS[idx].n,ng,log);
  cells=r.cells; g=ng; moves++;
  let landed={};
  await world.play(log,ev=>{
    if(ev==='bloom'){audio.sfx.bloom(); buzz(ImpactStyle.Medium);} else if(ev==='burn') audio.sfx.burn(); else if(ev==='cool'){audio.sfx.cool(); buzz(ImpactStyle.Heavy);}
    else if(ev.startsWith('land-')&&!landed[ev]){landed[ev]=1; ev==='land-o'?audio.sfx.stone():audio.sfx.drop();}
  });
  hud();
  if(isWon(cells)) return win();
  if(isDead(cells)) say(t('burned'));
  busy=false;
}
async function undo(){
  if(busy||!history.length) return;
  busy=true; audio.unlock(); audio.sfx.tap(); unhint(); say('');
  const h=history.pop(); cells=h.cells; g=h.g; moves=h.moves;
  const now=world.quaternion.clone(); world.build(cells,LEVELS[idx].n,g); world.setQuaternion(now);
  await world.rotateTo(h.q,300); busy=false; hud();
}
function hint(){
  if(busy) return;
  if(isDead(cells)) return say(t('burned'),3000);
  const path=solve(cells,LEVELS[idx].n,g,200000);
  if(!path){ audio.sfx.no(); return say(t('stuck'),3500); }
  // find the button (or two) that produces the next gravity
  const side=['left','right','away','near'].find(s=>world.localGravity(world.rotationFor(s))===path[0]);
  if(side){ $('t-'+side).classList.add('hint'); audio.sfx.tap(); say(`${t('hintSay')} ${num(path.length)}`,3500); }
}
function win(){
  const par=LEVELS[idx].par, stars=moves<=par?3:moves<=par+2?2:1;
  save.stars[idx]=Math.max(save.stars[idx]||0,stars); store.put();
  world.celebrate(); audio.sfx.win(); say('');
  setTimeout(()=>{
    if(screen!=='hud'&&screen!=='menu') return;
    $('winStars').innerHTML=[1,2,3].map(k=>`<i class="${k<=stars?'on':''}" style="--d:${k*.18}s">★</i>`).join('');
    $('winTitle').textContent=idx===LEVELS.length-1?t('finished'):t('won')[stars-1];
    $('winInfo').textContent=`${t('moves')} ${num(moves)} · ${t('best')} ${num(par)}`;
    $('next').textContent=idx===LEVELS.length-1?t('levels'):t('next');
    show('win');
  },1100);
}
function map(){
  playing=false;
  const u=unlocked(), total=Object.values(save.stars).reduce((a,b)=>a+b,0);
  $('total').textContent=`★ ${num(total)} / ${num(LEVELS.length*3)}`;
  $('grid').innerHTML=t('chapters').map((name,c)=>`<section><h3>${name}</h3><div class="row">${LEVELS.slice(c*6,c*6+6).map((_,k)=>{const i=c*6+k,s=save.stars[i]||0; return `<button data-i="${i}" ${i>u?'disabled':''} class="${i===u?'now':''}"><b>${num(i+1)}</b><small>${'★'.repeat(s)}${'☆'.repeat(3-s)}</small></button>`;}).join('')}</div></section>`).join('');
  world.build(LEVELS[u].c,LEVELS[u].n,DOWN); show('map');
}
function home(){ playing=false; const u=unlocked(); world.setQuaternion(world.quaternion.clone().identity()); world.build(LEVELS[u].c,LEVELS[u].n,DOWN); show('title'); }

const on=(id,fn)=>$(id).addEventListener('click',()=>{audio.unlock(); fn();});
on('play',()=>load(unlocked())); on('levelsBtn',map); on('mapBack',home);
$('grid').addEventListener('click',e=>{const b=e.target.closest('button'); if(b&&!b.disabled){audio.unlock(); audio.sfx.tap(); load(+b.dataset.i);}});
for(const s of ['left','right','away','near']) on('t-'+s,()=>tilt(s));
on('undo',undo); on('hintBtn',hint); on('restart',()=>{if(!busy){audio.sfx.tap(); load(idx);}});
on('menuBtn',()=>{ if(!busy) show('menu'); }); on('resume',()=>show('hud')); on('toMap',map);
on('next',()=>idx===LEVELS.length-1?map():load(idx+1)); on('again',()=>load(idx));
on('soundBtn',()=>{save.sound=!save.sound; store.put(); audio.setSound(save.sound); texts();});
on('langBtn',()=>{save.lang=save.lang==='bn'?'en':'bn'; store.put(); texts();});

let drag=null;
$('c').addEventListener('pointerdown',e=>{audio.unlock(); if(screen==='hud'){drag={x:e.clientX,y:e.clientY}; $('c').setPointerCapture(e.pointerId);}});
$('c').addEventListener('pointermove',e=>{if(drag){world.drag(e.clientX-drag.x,e.clientY-drag.y); drag={x:e.clientX,y:e.clientY};}});
for(const ev of ['pointerup','pointercancel']) $('c').addEventListener(ev,()=>{if(drag){drag=null; world.snap();}});
addEventListener('keydown',e=>{const k={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'away',ArrowDown:'near'}[e.key]; if(k){e.preventDefault(); tilt(k);} else if(e.key==='z') undo(); else if(e.key==='Escape') back();});
function back(){ if(screen==='menu') show('hud'); else if(screen==='hud'||screen==='win') map(); else if(screen==='map') home(); else if(Capacitor.isNativePlatform()) App.exitApp(); }
if(Capacitor.isNativePlatform()){ App.addListener('backButton',back); App.addListener('appStateChange',({isActive})=>{world.setRunning(isActive); audio.pause(!isActive);}); }
document.addEventListener('visibilitychange',()=>audio.pause(document.hidden));

texts(); home();
window.__game={load,tilt,hint,undo,world,state:()=>({idx,cells,g,moves,busy,screen})};
