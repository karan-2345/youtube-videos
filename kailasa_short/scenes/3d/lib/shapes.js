import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry } from './common.js';
export const random=mulberry(1719), between=(a,b)=>a+(b-a)*random(), pi=Math.PI;
export const V=(...p)=>new T.Vector3(...p);
export function group(parent,x=0,y=0,z=0,rot=0){
 const o=new T.Group();if(parent)parent.add(o);o.position.set(x,y,z);o.rotation.y=rot;return o;
}
const cube=new T.BoxGeometry(),boulder=new T.IcosahedronGeometry(1,0),cache={};
export function place(o,g,x,y,z,w,h,d,c=0xb8a996,k=0){
 const m=new T.Mesh(g); m.userData={c,k}; o.add(m);m.position.set(x,y,z);m.scale.set(w,h,d); return m;
}
export function box(o,x,y,z,w,h,d,c,k=0,r=0){
 if(!r)return place(o,cube,x,y,z,w,h,d,c,k);
 const key=[w,h,d,r].join('_');return place(o,cache[key]??=new RoundedBoxGeometry(w,h,d,1,r),x,y,z,1,1,1,c,k);
}
export function ball(o,x,y,z,w,h,d,c,k=0,n=10){
 return place(o,cache['s'+n]??=new T.SphereGeometry(1,n,Math.max(5,n*.65|0)),x,y,z,w,h,d,c,k);
}
export function stone(o,x,y,z,w,h,d,c,k=1){const m=place(o,boulder,x,y,z,w,h,d,c,k);m.rotation.set(random(),random()*6,random());return m}
export function rod(o,a,b,r,s,c,k=0,n=8){
 a=V(...a);b=V(...b);const p=a.clone().lerp(b,.5);
 const key=[s/r,n].join(',');
 const m=place(o,cache[key]??=new T.CylinderGeometry(s/r,1,1,n),...p.toArray(),r,a.distanceTo(b),r,c,k);
 m.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize());return m
}
export function ring(o,x,y,z,r,s,c,k=0,n=18){
 const key=[r,s,n,'t'].join();return place(o,cache[key]??=new T.TorusGeometry(r,s,6,n),x,y,z,1,1,1,c,k)
}
export function lathe(o,x,y,z,points,c,n=16,k=0){
 const key=[...points,n,'l'].join();return place(o,cache[key]??=new T.LatheGeometry(points.map(q=>new T.Vector2(...q)),n),x,y,z,1,1,1,c,k)
}
export function surface(o,n,m,fn,c,k){
 let g=new T.PlaneGeometry(1,1,n,m),p=g.attributes.position;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)p.setXYZ(j*(n+1)+i,...fn(i/n,j/m,i,j));
 g.computeVertexNormals();return place(o,g,0,0,0,1,1,1,c,k);
}
