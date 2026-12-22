// Sound effects and a soft generative melody. Everything is synthesised, no audio files.
let ctx, master, music, delayIn, sfxOn=true, musicOn=true, timer=null, root=146.8, step=0, paused=false;
const SCALE=[0,2,4,7,9,12,14,16]; // major pentatonic over two octaves
export function setSound(v){ sfxOn=v; if(master) master.gain.value=v?0.8:0; }
export function setMusic(v){ musicOn=v; if(music) music.gain.value=v?1:0; if(v) startLoop(); }
export function setMood(r){ root=r; }
export function unlock(){
  if(ctx){ if(ctx.state==='suspended'&&!paused) ctx.resume(); return; }
  const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
  ctx=new AC(); master=ctx.createGain(); master.gain.value=sfxOn?0.8:0; master.connect(ctx.destination);
  music=ctx.createGain(); music.gain.value=musicOn?1:0; music.connect(ctx.destination);
  // echo for the melody
  delayIn=ctx.createGain(); const d=ctx.createDelay(1.5); d.delayTime.value=.46; const fb=ctx.createGain(); fb.gain.value=.38; const lp=ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1800;
  delayIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(music);
  // slow pad
  const pad=ctx.createGain(); pad.gain.value=.03; const pl=ctx.createBiquadFilter(); pl.type='lowpass'; pl.frequency.value=650; pad.connect(pl); pl.connect(music);
  [1,1.5,2,2.52].forEach((m,i)=>{ const o=ctx.createOscillator(), g=ctx.createGain(), l=ctx.createOscillator(), lg=ctx.createGain();
    o.type='triangle'; o.frequency.value=146.8*m; o.detune.value=i*3-4; g.gain.value=.5; l.frequency.value=.05+i*.023; lg.gain.value=.4; l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(pad); o.start(); l.start(); });
  startLoop();
}
function note(f,at,dur,vol){
  const t=ctx.currentTime+at, o=ctx.createOscillator(), g=ctx.createGain();
  o.type='sine'; o.frequency.value=f; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.02); g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  o.connect(g); g.connect(music); g.connect(delayIn); o.start(t); o.stop(t+dur+.05);
}
function startLoop(){
  if(timer||!ctx) return;
  timer=setInterval(()=>{
    if(!musicOn||paused||ctx.state!=='running') return;
    step++;
    if(step%2===0||Math.random()<.2){ const k=SCALE[(Math.random()*SCALE.length)|0], f=root*2*Math.pow(2,k/12); note(f,0,2.2,.05+Math.random()*.03); }
    if(step%8===0) note(root*Math.pow(2,SCALE[(Math.random()*3)|0]/12),0,3.5,.07);
  },620);
}
export function pause(p){ paused=p; if(ctx) p?ctx.suspend():ctx.resume(); }
function tone(f,dur,{type='sine',vol=.25,slide=0,at=0}={}){
  if(!ctx||!sfxOn) return; const t=ctx.currentTime+at, o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(f*slide,t+dur);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.012); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+.02);
}
export const sfx={
  tap:()=>tone(520,.08,{vol:.12}),
  turn:()=>tone(180,.45,{type:'triangle',vol:.18,slide:1.8}),
  drop:()=>tone(760+Math.random()*120,.16,{slide:.45,vol:.2}),
  stone:()=>tone(90,.18,{type:'triangle',vol:.4,slide:.6}),
  bloom:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.7,{at:i*.08,vol:.16})),
  burn:()=>tone(300,.5,{type:'sawtooth',vol:.09,slide:.3}),
  cool:()=>{tone(70,.4,{type:'square',vol:.12,slide:.7}); tone(1800,.3,{vol:.05,slide:.3});},
  warp:()=>{tone(420,.28,{type:'sine',vol:.14,slide:2.6}); tone(1100,.3,{type:'triangle',vol:.06,slide:.4,at:.06});},
  smash:()=>{tone(130,.22,{type:'sawtooth',vol:.14,slide:.4}); tone(900,.12,{type:'square',vol:.05,slide:.3});},
  win:()=>[392,523,659,784,1047,1319].forEach((f,i)=>tone(f,1.1,{at:i*.11,type:'triangle',vol:.17})),
  petal:i=>{ const P=[0,2,4,7,9], k=Math.min(i,24); tone(392*Math.pow(2,(P[k%5]+12*Math.floor(k/5))/12),.55,{vol:.07}); },
  no:()=>tone(150,.15,{type:'square',vol:.07}),
};
