// scenes/3d/HarmonicDrive.js -- the Short's one continuous scene. setup(ctx) -> { scene, camera, update(t), post, look }
import * as THREE from 'three';
import { buildType } from './lib/type.js';

import { finishes } from './lib/finish.js';
import { drive } from './lib/drive.js';
import { atelier } from './lib/atelier.js';
import { robot } from './lib/manipulator.js';
import { blocking } from './lib/shots.js';

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };      // a shot's start and end
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.01, 300);
  // Hidden titles do not trigger font loading. Measure every label in Barlow
  // even when a worker starts with a caption and the first title appears later.
  await Promise.all(['800 96px "Barlow Condensed"', '800 96px "Barlow Semi Condensed"',
    '600 64px "Barlow Semi Condensed"'].map(font=>document.fonts.load(font)));
  const type = buildType({ ov, data, A, st, en, D });                         // captions (config/captions.py) and titles
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
  const M=finishes(),G=drive(scene,M,data.facts),arm=robot(scene,M);
  const light=atelier(scene,M),shot=blocking({A,D,st,en,camera,G,arm,light});
  const ss=+(Q.get('ss')||1.25);
  let cur;
  function update(t,{frameT=t,typeOnly=false}={}){
    const s=shotAt(frameT);
    cur=shot(t,s);
    if(typeOnly||Q.get('type')!=='none') type.draw(t,s,cur);
  }
  function look(){
    const {d,h,robot,s}=cur,macro=h<3.2;
    return {bloom:.062,bloomThreshold:1.58, exposure:['hero','last','index','mesh','flank'].includes(s)?.78:.88,vignette:.245,
      dof:{focus:d-(robot?.1:0),range:d*(macro?.29:.52),max:(macro?9:6)*ss},
      ao:{radius:Math.min(.18,h*.027),strength:1.53,bias:.055}};
  }
  window.dbg={cam(t){return shot(t,shotAt(t));},G,M};
  const blurSamples=Q.has('samples')?()=>1:t=>['place','arm','case','cup','count'].includes(shotAt(t))?3:5;
  return {scene,camera,update,look,blurSamples,post:{ss,msaa:0,grain:.021,vignette:.23,bloom:.135,
    tone:'neutral',shutter:.5,samples:+(Q.get('samples')||3),jitter:true,dofTaps:23,shadowOnce:true}};
}
