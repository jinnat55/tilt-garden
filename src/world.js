// The 3D scene: floating glass-edged island, pieces, sky particles, camera.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {DIRS} from './engine.js';

let seed=7; const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
function noiseTexture(base, speck, count=900){
  const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d');
  x.fillStyle=base; x.fillRect(0,0,128,128);
  for(let i=0;i<count;i++){ x.fillStyle=speck[i%speck.length]; x.globalAlpha=.15+rand()*.45; x.beginPath(); x.arc(rand()*128,rand()*128,.6+rand()*3.4,0,7); x.fill(); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function lumpy(geo, amount){
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo=mergeVertices(geo);
  const p=geo.attributes.position, v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); v.multiplyScalar(1+(rand()-.5)*amount); p.setXYZ(i,v.x,v.y,v.z); }
  geo.computeVertexNormals(); return geo;
}

export function createWorld(canvas){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=.95;
  const scene=new THREE.Scene();
  const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture; scene.environmentIntensity=.35;
  const camera=new THREE.PerspectiveCamera(34,1,.1,200);
  scene.add(new THREE.HemisphereLight(0xcfe6ff,0x3a2a55,.55));
  const sun=new THREE.DirectionalLight(0xfff0d8,2.2); sun.position.set(5,11,6); sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024); Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:2,far:28}); sun.shadow.bias=-.0006; sun.shadow.normalBias=.03;
  scene.add(sun);
  const rim=new THREE.DirectionalLight(0x8a7bff,1.1); rim.position.set(-7,2,-6); scene.add(rim);

  // ---- shared geometry and materials
  const std=o=>new THREE.MeshStandardMaterial(o);
  const M={
    rock:std({map:noiseTexture('#6a5a92',['#3d3064','#9a86c4','#4f4278']),roughness:.86,envMapIntensity:.35}),
    moss:std({map:noiseTexture('#2fa86f',['#14704a','#8fdc6a','#1f8c5c']),roughness:.9,envMapIntensity:.35}),
    stone:std({color:0xc9782f,roughness:.6,metalness:.15,flatShading:true}),
    water:new THREE.MeshPhysicalMaterial({color:0x12a8ff,emissive:0x0058e0,emissiveIntensity:.8,roughness:.06,clearcoat:1,transparent:true,opacity:.9}),
    ember:std({color:0x882000,emissive:0xff4a00,emissiveMap:noiseTexture('#c8551a',['#3a0800','#ffd257','#7a1500'],500),emissiveIntensity:1.1,map:noiseTexture('#ff8a3d',['#4a0d00','#ffd257','#8a1c00'],500),roughness:.5}),
    metal:std({color:0xffd98a,roughness:.28,metalness:.9}),
    soil:std({color:0x7a4a3a,roughness:.95}),
    trunk:std({color:0x8a5a3c,roughness:.9}),
    leaf:std({color:0x5fe0a0,roughness:.6,flatShading:true}),
    leaf2:std({color:0x2fbf8f,roughness:.6,flatShading:true}),
    petal:std({color:0xff8fc7,emissive:0x9b1f66,emissiveIntensity:.5,roughness:.45}),
    bud:std({color:0xb6ff7a,emissive:0x3f9d1d,emissiveIntensity:.8,roughness:.4}),
    xray:(c)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.28,depthFunc:THREE.GreaterDepth,depthWrite:false}),
  };
  const G={
    box:new RoundedBoxGeometry(.97,.97,.97,3,.1),
    cap:new RoundedBoxGeometry(1.0,.2,1.0,3,.09),
    stone:lumpy(new THREE.IcosahedronGeometry(.44,1),.22),
    drop:new THREE.SphereGeometry(.34,32,24),
    ember:new RoundedBoxGeometry(.8,.8,.8,3,.18),
    pot:new THREE.CylinderGeometry(.34,.24,.26,20),
    bud:new THREE.SphereGeometry(.17,20,16),
    ring:new THREE.TorusGeometry(.4,.025,8,40),
    leaf:new THREE.IcosahedronGeometry(.25,0),
    bar:new THREE.CylinderGeometry(.035,.035,.96,8),
  };
  const mesh=(g,m,shadow=true)=>{const o=new THREE.Mesh(g,m); o.castShadow=shadow; o.receiveShadow=shadow; return o;};
  const xray=(o,g,color)=>{const x=new THREE.Mesh(g,M.xray(color)); x.renderOrder=5; o.add(x);};

  const make={
    '#':()=>{const g=new THREE.Group(); g.add(mesh(G.box,M.rock)); const c=mesh(G.cap,M.moss); c.userData.cap=true; g.add(c); g.userData.kind='#'; return g;},
    o:()=>{const g=new THREE.Group(), s=mesh(G.stone,M.stone); s.rotation.set(rand()*3,rand()*3,0); g.add(s); xray(g,G.stone,0xffb86b); return g;},
    w:()=>{const g=new THREE.Group(), s=mesh(G.drop,M.water); g.add(s); const hi=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),new THREE.MeshBasicMaterial({color:0xffffff})); hi.position.set(-.12,.16,.24); g.add(hi); xray(g,G.drop,0x55d8ff); g.userData.body=s; return g;},
    s:()=>{const g=new THREE.Group(); const ring=mesh(G.ring,M.metal,false); g.add(ring); const bud=mesh(G.bud,M.bud,false); g.add(bud); const pot=mesh(G.pot,M.soil); pot.position.y=-.28; g.add(pot); xray(g,G.bud,0xc8ff8a); g.userData={ring,bud}; return g;},
    T:()=>{const g=new THREE.Group(); const t=mesh(new THREE.CylinderGeometry(.07,.11,.5,10),M.trunk); t.position.y=-.24; g.add(t);
      [[0,.14,0,1.35],[.2,.02,.08,.95],[-.2,.05,-.06,1],[.02,.02,-.22,.85],[-.04,.0,.22,.85]].forEach(([x,y,z,s],i)=>{const l=mesh(G.leaf,i%2?M.leaf2:M.leaf); l.position.set(x,y,z); l.scale.setScalar(s); g.add(l);});
      for(let i=0;i<9;i++){const f=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),M.petal); const a=i*2.4, y=(i/9)*.7-.2, r=Math.sqrt(Math.max(.05,1-y*y*3)); f.position.set(Math.cos(a)*.37*r,.12+y*.55,Math.sin(a)*.37*r); g.add(f);} return g;},
    e:()=>{const g=new THREE.Group(), s=mesh(G.ember,M.ember,false); g.add(s); xray(g,G.ember,0xff7a3d); g.userData.body=s; return g;},
    g:()=>{const g=new THREE.Group(); for(const a of [-.27,0,.27]) for(const axis of [0,1,2]){ for(const side of [-.47,.47]){const b=mesh(G.bar,M.metal,false); const p=[0,0,0]; p[(axis+1)%3]=a; p[(axis+2)%3]=side; b.position.set(...p); if(axis===0)b.rotation.z=Math.PI/2; if(axis===2)b.rotation.x=Math.PI/2; g.add(b);} } return g;},
  };

  // ---- island group (rotates), pedestal (does not)
  const island=new THREE.Group(); scene.add(island);
  let frame=null, pieces=new Map(), statics=new THREE.Group(), n=4;
  const base=new THREE.Group(); scene.add(base);
  const floorRock=mesh(lumpy(new THREE.ConeGeometry(1,1.1,9,3),.25),std({color:0x54467a,roughness:.9,flatShading:true})); floorRock.rotation.x=Math.PI; base.add(floorRock);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(1.05,.018,8,90),new THREE.MeshBasicMaterial({color:0x8ff3ff,transparent:true,opacity:.7})); halo.rotation.x=Math.PI/2; base.add(halo);
  const pebbles=[]; for(let i=0;i<14;i++){const p=mesh(G.stone,i%3?M.rock:M.moss,false); p.scale.setScalar(.18+rand()*.35); p.userData={a:rand()*6.3,r:1+rand()*.55,y:rand(),s:.1+rand()*.2}; base.add(p); pebbles.push(p);}

  const starGeo=new THREE.BufferGeometry(), sp=new Float32Array(420*3);
  for(let i=0;i<420;i++){const a=rand()*6.28, b=(rand()-.5)*2.4, r=30+rand()*30; sp.set([Math.cos(a)*r*Math.cos(b),Math.sin(b)*r,Math.sin(a)*r*Math.cos(b)],i*3);}
  starGeo.setAttribute('position',new THREE.BufferAttribute(sp,3));
  const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xfff6dc,size:.22,transparent:true,opacity:.85})); scene.add(stars);

  const sparks=[]; const sparkGeo=new THREE.OctahedronGeometry(.07);
  function burst(pos,color,count=22){ for(let i=0;i<count;i++){const m=new THREE.Mesh(sparkGeo,new THREE.MeshBasicMaterial({color,transparent:true})); m.position.copy(pos); m.userData={v:new THREE.Vector3(rand()-.5,rand()-.2,rand()-.5).multiplyScalar(4.5),life:1}; scene.add(m); sparks.push(m);} }

  const local=i=>new THREE.Vector3(i%n-(n-1)/2,(i/n|0)%n-(n-1)/2,(i/(n*n)|0)-(n-1)/2);
  const upQuat=g=>new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...DIRS[g]).negate());

  // Keep plants, seeds and moss upright relative to current gravity.
  function orient(g,instant){
    const q=upQuat(g);
    island.traverse(o=>{ if(o.userData.cap){ if(instant){o.quaternion.copy(q); o.position.set(0,.41,0).applyQuaternion(q);} else o.userData.target=q; } });
    for(const [,p] of pieces) if(p.k==='s'||p.k==='T'){ instant?p.o.quaternion.copy(q):p.o.userData.target=q; }
  }
  function build(cells,size,g){
    n=size; M.rock.transparent=M.moss.transparent=n>=5; M.rock.opacity=M.moss.opacity=n>=5?.74:1; M.rock.needsUpdate=M.moss.needsUpdate=true; island.clear(); pieces=new Map(); statics=new THREE.Group(); island.add(statics);
    const box=new THREE.BoxGeometry(n+.08,n+.08,n+.08);
    frame=new THREE.Group();
    frame.add(new THREE.Mesh(box,new THREE.MeshPhysicalMaterial({color:0xbfe8ff,transparent:true,opacity:.055,roughness:.02,side:THREE.BackSide,depthWrite:false})));
    const edges=new THREE.EdgesGeometry(box).attributes.position, up=new THREE.Vector3(0,1,0);
    for(let i=0;i<edges.count;i+=2){const a=new THREE.Vector3().fromBufferAttribute(edges,i), b=new THREE.Vector3().fromBufferAttribute(edges,i+1); const rod=mesh(new THREE.CylinderGeometry(.035,.035,a.distanceTo(b),8),M.metal,false); rod.position.copy(a).lerp(b,.5); rod.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize()); frame.add(rod);
      const knob=mesh(new THREE.SphereGeometry(.085,12,10),M.metal,false); knob.position.copy(a); frame.add(knob);}
    // faint cell guides on the six walls
    const pts=[]; for(let i=1;i<n;i++){const t=-n/2+i, h=n/2; for(const s of [-h,h]) pts.push(t,s,-h,t,s,h, -h,s,t,h,s,t, s,t,-h,s,t,h, s,-h,t,s,h,t, t,-h,s,t,h,s, -h,t,s,h,t,s);}
    const lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    frame.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0x9fd8ff,transparent:true,opacity:.09,depthWrite:false})));
    island.add(frame);
    for(let i=0;i<cells.length;i++){ let k=cells[i]; if(k==='.') continue;
      const list=k==='G'?['g','w']:[k];
      for(const t of list){ const o=make[t](); o.position.copy(local(i)); if(t==='#'||t==='g'){statics.add(o);} else {island.add(o); pieces.set(i,{o,k:t});} } }
    base.position.y=-n*.5-1.05; floorRock.scale.set(n*.36,n*.3,n*.36); floorRock.position.y=-n*.15; halo.scale.setScalar(n*.56); halo.position.y=.25;
    orient(g,true); resize();
  }

  // ---- camera
  const view={az:.5,el:.5,taz:.5,tel:.5,shift:0,zoom:1};
  function resize(){
    const w=canvas.clientWidth||innerWidth, h=canvas.clientHeight||innerHeight;
    renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
  }
  function placeCamera(){
    const t=Math.tan(camera.fov*Math.PI/360), radius=n*.87;
    const dist=Math.max(radius/(t*camera.aspect), radius/(t*.66))*1.02*view.zoom;
    camera.position.set(Math.sin(view.az)*Math.cos(view.el),Math.sin(view.el),Math.cos(view.az)*Math.cos(view.el)).multiplyScalar(dist);
    camera.lookAt(0,-.35+view.shift,0);
  }
  // screen-relative directions snapped to world axes
  function axes(){
    const a=Math.round((view.taz-.5)/(Math.PI/2))*(Math.PI/2);
    const f=new THREE.Vector3(-Math.round(Math.sin(a)),0,-Math.round(Math.cos(a)));
    const r=f.clone().cross(new THREE.Vector3(0,1,0));
    return {right:r,left:r.clone().negate(),away:f,near:f.clone().negate()};
  }
  const localGravity=q=>{const v=new THREE.Vector3(0,-1,0).applyQuaternion(q.clone().invert()); return DIRS.findIndex(d=>Math.round(v.x)===d[0]&&Math.round(v.y)===d[1]&&Math.round(v.z)===d[2]);};
  const rotationFor=side=>new THREE.Quaternion().setFromUnitVectors(axes()[side],new THREE.Vector3(0,-1,0)).multiply(island.quaternion);

  // ---- animation
  const tweens=[];
  const tween=(ms,fn)=>new Promise(done=>tweens.push({t:0,ms,fn,done}));
  const rotateTo=(q,ms=460)=>{const from=island.quaternion.clone(); return tween(ms,k=>{const e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2; island.quaternion.slerpQuaternions(from,q,e);});};
  async function play(log,onEvent){
    for(const step of log){
      const moving=step.map(s=>({...s,p:pieces.get(s.from)}));
      for(const s of step) pieces.delete(s.from);
      await tween(95,k=>{for(const s of moving){ s.p.o.position.lerpVectors(local(s.from),local(s.to),k); }});
      for(const s of moving){
        const at=s.p.o.getWorldPosition(new THREE.Vector3());
        if(s.ev==='move'){ pieces.set(s.to,s.p); s.p.moved=true; }
        else if(s.ev==='bloom'){ const seedPiece=pieces.get(s.to); island.remove(s.p.o,seedPiece.o); const t=make.T(); t.position.copy(local(s.to)); t.quaternion.copy(upQuat(localGravity(island.quaternion))); island.add(t); pieces.set(s.to,{o:t,k:'T'}); burst(at,0xc8ff8a,34); burst(at,0xff8fc7,14); tween(520,k=>t.scale.setScalar(.2+.8*(1+2.7*Math.pow(k-1,3)+1.7*Math.pow(k-1,2)))); }
        else if(s.ev==='cool'){ island.remove(s.p.o,pieces.get(s.to).o); pieces.delete(s.to); const r=make['#'](); r.position.copy(local(s.to)); statics.add(r); burst(at,0xffa04a,28); const q=upQuat(localGravity(island.quaternion)), cap=r.children[1]; cap.quaternion.copy(q); cap.position.set(0,.41,0).applyQuaternion(q); }
        else if(s.ev==='burn'){ island.remove(s.p.o); burst(at,0xbfefff,30); }
        onEvent(s.ev);
      }
    }
    for(const [,p] of pieces) if(p.moved){ p.moved=false; onEvent('land-'+p.k); const o=p.o; if(p.k==='w'){const q=upQuat(localGravity(island.quaternion)); o.quaternion.copy(q); tween(260,k=>{const s=Math.sin(k*Math.PI)*.22*(1-k*.4); o.userData.body.scale.set(1+s,1-s,1+s);});} }
  }

  let time=0, last=performance.now(), running=true, idleSpin=true;
  function frameStep(dt){
    time+=dt;
    for(let i=tweens.length-1;i>=0;i--){const t=tweens[i]; t.t+=dt*1000; const k=Math.min(1,t.t/t.ms); t.fn(k); if(k===1){tweens.splice(i,1); t.done();}}
    if(idleSpin){view.taz+=dt*.12;}
    const s=1-Math.pow(.001,dt); view.az+=(view.taz-view.az)*s; view.el+=(view.tel-view.el)*s;
    placeCamera();
    for(const [,p] of pieces){ if(p.k==='s'){p.o.userData.ring.rotation.set(time*1.3,time*.9,0); p.o.userData.bud.scale.setScalar(1+Math.sin(time*3.2)*.14);} else if(p.k==='e'){p.o.userData.body.scale.setScalar(1+Math.sin(time*5+p.o.position.x)*.05);} else if(p.k==='w'){p.o.children[0].rotation.y=time;} if(p.o.userData.target) p.o.quaternion.slerp(p.o.userData.target,s); }
    island.traverse(o=>{if(o.userData.cap&&o.userData.target){o.quaternion.slerp(o.userData.target,s); o.position.set(0,.41,0).applyQuaternion(o.quaternion);}});
    M.ember.emissiveIntensity=1.05+Math.sin(time*4)*.3;
    halo.material.opacity=.45+Math.sin(time*2)*.2; stars.rotation.y=time*.008;
    for(const p of pebbles){const u=p.userData; const a=u.a+time*u.s*.4; p.position.set(Math.cos(a)*u.r*n*.52,-u.y*n*.22+Math.sin(time*u.s*4+u.a)*.12,Math.sin(a)*u.r*n*.52); p.rotation.x+=dt*u.s;}
    for(let i=sparks.length-1;i>=0;i--){const m=sparks[i], u=m.userData; u.life-=dt*1.1; u.v.y-=6*dt; m.position.addScaledVector(u.v,dt); m.material.opacity=Math.max(0,u.life); if(u.life<=0){scene.remove(m); m.material.dispose(); sparks.splice(i,1);}}
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(now=>{const dt=Math.min(.05,(now-last)/1000); last=now; if(running) frameStep(dt);});
  addEventListener('resize',resize);

  return {
    build, play, rotateTo, rotationFor, localGravity, orient, resize, axes, view, step:frameStep,
    get quaternion(){return island.quaternion;},
    setQuaternion(q){island.quaternion.copy(q);},
    setIdle(v){idleSpin=v; if(!v){const base=Math.round((view.taz-.5)/(Math.PI*2))*Math.PI*2; view.taz=base+.5;}},
    setRunning(v){running=v;},
    celebrate(){for(let i=0;i<6;i++) setTimeout(()=>burst(new THREE.Vector3((rand()-.5)*n,(rand()-.2)*n,(rand()-.5)*n),[0xffd257,0xff8fc7,0x8ff3ff,0xc8ff8a][i%4],26),i*120);},
    drag(dx,dy){view.taz-=dx*.0085; view.az=view.taz; view.tel=view.el=Math.max(.15,Math.min(1.15,view.tel+dy*.006));},
    snap(){view.taz=Math.round((view.taz-.5)/(Math.PI/2))*(Math.PI/2)+.5;},
  };
}
