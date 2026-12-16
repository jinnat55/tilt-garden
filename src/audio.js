let ctx, master, on = true, pad;
export function setSound(v){ on=v; if(master) master.gain.value = v?0.8:0; }
export function unlock(){
  if (ctx){ if(ctx.state==='suspended') ctx.resume(); return; }
  const AC = window.AudioContext||window.webkitAudioContext; if(!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = on?0.8:0; master.connect(ctx.destination);
  // soft evolving pad
  pad = ctx.createGain(); pad.gain.value=0.035; const lp=ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=700; pad.connect(lp); lp.connect(master);
  [146.8,220,293.7,370].forEach((f,i)=>{ const o=ctx.createOscillator(), g=ctx.createGain(), l=ctx.createOscillator(), lg=ctx.createGain();
    o.type='triangle'; o.frequency.value=f; o.detune.value=i*3-4; g.gain.value=.5; l.frequency.value=.05+i*.023; lg.gain.value=.4; l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(pad); o.start(); l.start(); });
}
export function pause(p){ if(ctx) p?ctx.suspend():ctx.resume(); }
function tone(f,dur,{type='sine',vol=.25,slide=0,at=0}={}){
  if(!ctx||!on) return; const t=ctx.currentTime+at, o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(f*slide,t+dur);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.012); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+.02);
}
export const sfx = {
  tap:()=>tone(520,.08,{vol:.12}),
  turn:()=>tone(180,.45,{type:'triangle',vol:.18,slide:1.8}),
  drop:()=>tone(760+Math.random()*120,.16,{slide:.45,vol:.2}),
  stone:()=>tone(90,.18,{type:'triangle',vol:.4,slide:.6}),
  bloom:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.7,{at:i*.08,vol:.16})),
  burn:()=>tone(300,.5,{type:'sawtooth',vol:.09,slide:.3}),
  cool:()=>{tone(70,.4,{type:'square',vol:.12,slide:.7}); tone(1800,.3,{vol:.05,slide:.3});},
  win:()=>[392,523,659,784,1047,1319].forEach((f,i)=>tone(f,1.1,{at:i*.11,type:'triangle',vol:.17})),
  no:()=>tone(150,.15,{type:'square',vol:.07}),
};
