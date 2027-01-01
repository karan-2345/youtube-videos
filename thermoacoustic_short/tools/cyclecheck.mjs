// Exercise the actual scene, including the movements and arrow endpoints
// at the measured voice times. Run after python3 build.py export.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../scenes/web/node_modules/three/build/three.module.js';
import {channel,standingWave} from '../scenes/3d/lib/air.js';
import {rig} from '../scenes/3d/lib/bench.js';
import {buildMats} from '../scenes/3d/lib/materials.js';
const scene=new T.Scene(),m=buildMats(null),r=rig(scene,m);
const data=JSON.parse(fs.readFileSync('renders/cache/scene.json'));
const A=data.anchors, times=new Map(data.shots.cuts), st=n=>times.get(n);
const wave=standingWave(scene,m), ch=channel(scene,m,A,st);
const close=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps, a+' != '+b);
const arrows=group=>group.children.filter(g=>g.point&&g.visible).map(g=>
 [new T.Vector3(0,0,0).applyMatrix4(g.matrixWorld),new T.Vector3(0,1,0).applyMatrix4(g.matrixWorld)]);
// An independent check of the phase seen on screen. Compare the distance
// between adjacent tracer columns to the sign of the drawn pressure.
const mode=wave.root.children[1],rows=mode.children.filter(o=>o.isGroup&&o.children.length===5);
const curve=mode.children.filter(o=>o.isMesh&&o.material.userData.kind===7&&o.material.opacity===1);
assert.equal(rows.length,23);assert.equal(curve.length,52);
const sample=f=>{
  wave.pose(A.standing+f/.78,'mode',A);
  return {x:rows.map(q=>q.position.x),y:curve.map(q=>q.position.y)};
};
const high=sample(0),rest=sample(.25),low=sample(.5),again=sample(1);
assert(high.y[0]>0&&low.y[0]<0&&high.y.at(-1)<0&&low.y.at(-1)>0);
for(let i=0;i<52;i++){
  close(rest.y[i],0);close(high.y[i],-low.y[i]);close(high.y[i],again.y[i]);
}
close(high.y[25]+high.y[26],0);
for(let i=0;i<23;i++){
  close(high.x[i],again.x[i]);close((high.x[i]+low.x[i])/2,rest.x[i]);
  if(i===0)continue;
  const shrink=(rest.x[i]-rest.x[i-1])-(high.x[i]-high.x[i-1]);
  const x=(rest.x[i]+rest.x[i-1])/2, p=high.y[Math.floor(52*(x+1.72)/4.42)];
  if(Math.abs(p)>.05)assert(p*shrink>0);
  if(x>r.left.g.position.x&&x<r.right.g.position.x){
    assert(high.x[i]<rest.x[i]&&low.x[i]>rest.x[i]&&p<0);
  }
}
const travel=high.x.map((v,i)=>Math.abs(v-low.x[i]));
assert(travel[11]>10*Math.max(travel[0],travel.at(-1)));
console.log('PASS  The pressure line follows compression. Gas travels most at the pressure node.');
// Track the outlined group and the actual material in a second group, one pitch farther right.
const packs=ch.root.children.filter(q=>q.children[1]?.material?.userData.kind===5);
const parcel=packs.find(q=>q.children.length>2);
assert(parcel);
function sampleContact(t,dir){
  ch.pose(t);ch.root.updateMatrixWorld(true);
  const a=arrows(ch.root);
  assert.equal(a.length,6);
  assert(a.every(([u,v])=>dir*(Math.abs(v.y)-Math.abs(u.y))>0 && dir*v.x>0));
  const paint=parcel.children[0].children[0].children[0].material.color;
  assert(dir*(paint.r-paint.b)>0);
  return {x:parcel.position.x,width:parcel.children[1].scale.x};
}
const hot=sampleContact(A.give,1),cold=sampleContact(A.take,-1);
assert(hot.x>cold.x&&hot.width<cold.width);
const next=packs.find(q=>q!==parcel&&q.position.y===0&&Math.abs(q.position.x-hot.x)<1e-6);
assert(next);
ch.pose(A.hot-.14);close(cold.x,parcel.position.x);
ch.pose(st('net'));close(cold.x,parcel.position.x);
for(let i=Math.ceil(st('patch')*60);i<Math.ceil(st('gradient')*60);i++){
  const {pos,temp,deliver,collect}=ch.stroke(i/60);
  assert(deliver*collect===0&&Math.abs(pos)<=1.000001);
  if(deliver>.1)assert(temp>0&&pos>0);
  if(collect>.1)assert(temp<0&&pos<0);
}
ch.pose(st('gradient')-.05);ch.root.updateMatrixWorld(true);
const net=arrows(ch.root).filter(([u,v])=>Math.abs(u.y-v.y)<.001);
assert(net.length>=3&&net.every(([u,v])=>v.x>u.x));
console.log('PASS  Hot air gives heat to the right. The returning parcel takes heat on the left.');
console.log('PASS  Adjacent parcels share a contact site. The net arrows point right.');
assert(.49<r.left.g.position.x&&r.left.g.position.x<r.stack.g.position.x&&r.stack.g.position.x<r.right.g.position.x&&r.right.g.position.x<2.70);
r.left.pose(1);r.right.pose(1);
assert(r.left.gauge.needle.rotation.z>0&&r.right.gauge.needle.rotation.z<0);
r.flow(A.absorb,-1);r.root.updateMatrixWorld(true);
const intake=arrows(r.root);
assert(intake.length===1&&intake[0][0].y<intake[0][1].y);
r.flow(A.reject,1);r.root.updateMatrixWorld(true);
const outlet=arrows(r.root);
assert(outlet.length===3&&outlet.every(([u,v])=>u.x<v.x));
console.log('PASS  Gauges split. Heat leaves the compartment and is rejected at the fins.');
