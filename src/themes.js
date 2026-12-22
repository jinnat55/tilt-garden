// One look per chapter: sky, light, tint and drifting particles.
const T = (sky, glow, hemi, sun, rim, rock, moss, halo, p) => ({sky, glow, hemi, sun, rim, rock, moss, halo, p});
export const THEMES = [
  T(['#150c36','#35206e','#6a3a86'],'#ff9f7a',[0xcfe6ff,0x3a2a55],0xfff0d8,0x8a7bff,0xffffff,0xffffff,0x8ff3ff,{k:'float',c:0xfff2b0,n:70,s:.07}),
  T(['#1b1030','#5a2d6b','#b4546a'],'#ffb15a',[0xffe0d0,0x4a2a55],0xffd0a0,0xff7a9a,0xffe4d8,0xfff0c8,0xffc58f,{k:'float',c:0xffc58f,n:60,s:.06}),
  T(['#231a08','#6b4b1a','#c98a3c'],'#ffd166',[0xfff0c8,0x5a3a18],0xffe2a0,0xffb347,0xfff0d0,0xf4ffd0,0xffe08a,{k:'float',c:0xffe08a,n:80,s:.05}),
  T(['#14060a','#4a0f1a','#9c2a1a'],'#ff5a2a',[0xffd0c0,0x4a1010],0xffb08a,0xff3d00,0xe0b8b8,0xd8f0b8,0xff8a3d,{k:'rise',c:0xff8a3d,n:90,s:.5}),
  T(['#031a2a','#0e5a66','#3fb7a0'],'#9ff5c9',[0xd8fff0,0x1a4a4a],0xe8fff2,0x5ad7ff,0xe8ffff,0xe0ffe8,0xb8ffe0,{k:'float',c:0xb8ffe0,n:80,s:.06}),
  T(['#12052e','#4b1a7a','#c13fa0'],'#ff6ad5',[0xffd8f5,0x3a1a5a],0xffd8f5,0x00e5ff,0xf0e0ff,0xf0ffe8,0xff9bf0,{k:'float',c:0xff9bf0,n:90,s:.09}),
  T(['#0a1a33','#2c5a8c','#a9d6f0'],'#e6f6ff',[0xe0f0ff,0x4a6a8a],0xf0f8ff,0x9ad0ff,0xcfe0ff,0xdff8ff,0xffffff,{k:'fall',c:0xffffff,n:110,s:.35}),
  T(['#0b0720','#301a5e','#1f6f8f'],'#7affc8',[0xdff0ff,0x2a1a4a],0xdff0ff,0xff5ad7,0xffffff,0xffffff,0x9dfcff,{k:'float',c:0x9dfcff,n:80,s:.08}),
  T(['#1a1033','#6a3a7a','#ffb27a'],'#ffe08a',[0xfff0e0,0x5a3a55],0xfff4d8,0xff9ac8,0xfff0f0,0xf8ffe0,0xffd9a0,{k:'fall',c:0xff9ec7,n:90,s:.25}),
];
