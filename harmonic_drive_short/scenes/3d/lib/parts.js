import * as T from 'three';
import { ringZ, merge, screwRing, rbox } from './geo.js';
export const tau=2*Math.PI, V=(...a)=>new T.Vector3(...a);
export function group(parent,x=0,y=0,z=0){
  const p=new T.Group(); parent.add(p); p.position.set(x,y,z); return p;
}
export function add(p,g,m,x=0,y=0,z=0) {
  const q=new T.Mesh(g,m); q.position.set(x,y,z); p.add(q); return q;
}
export const ring=(p,m,ri,ro,z0,z1,c=.009,n=120)=>add(p,ringZ(ri,ro,z0,z1,c,n),m);
export const block=(p,m,w,h,d,x=0,y=0,z=0,r=.035)=>add(p,rbox(w,h,d,r,2),m,x,y,z);
export function radial(g,n,R,z,phase=0) {
  return merge(Array.from({length:n},(_,i)=>g.clone().translate(R,0,z).rotateZ(phase+i*tau/n)));
}
export function bolts(p,M,n,R,z,r,phase=0) {
  add(p,radial(ringZ(.0001,r*1.36,-r*.23,r*.08,r*.03,24),n,R,z,phase),M.black);
  add(p,screwRing(n,R,z-r*.16,r,phase),M.bolt);
  add(p,radial(new T.CircleGeometry(r*.565,6),n,R,z+r*.396,phase),M.rubber);
}
export function line3(p,m,pts,r,n=48) {
  const c=new T.CatmullRomCurve3(pts.map(q=>V(...q)));
  return add(p,new T.TubeGeometry(c,n,r,10,false),m);
}
export function ticks(p,m,n,R,z,w,len,phase=0) {
  return add(p,radial(new T.BoxGeometry(len,w,.005),n,R,z,phase),m);
}
