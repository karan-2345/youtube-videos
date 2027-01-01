// Air is drawn with paired tracers. Colour tracks temperature. The cream line is
// acoustic pressure as a function of position, never the path of a particle.
import * as T from 'three';
import {group,box,roll,ball,arrow,segment,place,special,thermal,part,V,TAU} from './bench.js';
import {sm,mix,lin,cl,mulberry,fadeWin} from './common.js';
const {sin,cos,PI}=Math;
function pair(p,mat,r,detail=12){
 const q=group(p);
 for(const s of [-1,1])ball(q,mat,r,s*r*.72,0,0,detail).castShadow=false;
 return q;
}
const tempMat=()=>special('#dfe5e7',.56,.12,0,.13);
export function airDemo(scene,m){
 const root=group(scene),R=mulberry(128),pairs=[],gas=tempMat();
 const surround=special('#bfc6d0',.51,.13,0,.05,.31);
 // A false-colour section through the moving gas. The soft sides mark
 // the limits of the sample, not a solid container.
 const section=part(root,new T.PlaneGeometry(2,2),special('#ffffff',.6,0,10,0,.35));
 for(let j=0;j<11;j++)for(let i=0;i<6;i++)for(let k=-1;k<=1;k++){
   let u=(j+.24+R()*.46)/11,y=(i-2.5)*.206+(R()-.5)*.081,z=k*.26+(R()-.5)*.14;
   const q=pair(root,k===0?gas:surround,k===0?.046:.034,12);
   pairs.push({q,u,y,z,r:R()*TAU});
 }
 const arrows=[arrow(root,m.white),arrow(root,m.white)];
 function pose(t,s,A){
   let h=sm(t,A.forward-.24,A.warm-.17)-2*sm(t,A.pull-.1,A.cool)+2*sm(t,A.cancel-.14,A.again+.62);
   if(s==='reset')h=Math.cos(Math.PI*1.77*(t-A.again-.62)*sm(t,A.again+.62,A.again+.87))-(1-h);
   const d=s==='cone'?.11*sin(TAU*1.34*(t-A.push)):.155*h;
   section.position.set(-.275+.03*h,0,-.32);
   section.scale.set(1.17-.33*h,.729-.105*h,1);
   section.userData.fx=[h,0,0,0];
   section.material.color.copy(thermal(h));
   section.material.opacity=.46*Math.abs(h)**.82;
   gas.color.copy(thermal(h,'#e3e3de'));gas.emissive.copy(gas.color);
   for(const {q,u,y,z,r} of pairs){
     const x=-1.37+.36*h+u*(2.19-.66*h);
     q.position.set(x+.027*sin(8*t+r),y*(1-.14*h)+.028*cos(r+9*t),z+.04*sin(6*t+r));
     q.rotation.set(.28*r+t*2,.42*sin(r+3*t),r+t*1.7);
   }
   const push=s==='squeeze'||s==='reset'&&h>=0;
   for(let i=0;i<2;i++){
     let sign=i?1:-1,x=-.288+sign*(.74-.17*h),v=push?-sign:sign;
     const a=arrows[i], y=.74-.1*h;
     a.point([x-v*.21,y,.23],[x+v*.21,y,.23],.064*fadeWin(t,s==='squeeze'?A.forward+.11:A.pull-.064,s==='squeeze'?A.pull-.08:A.cancel-.05,.17));
   }
   return d;
 }
 return {root,pose};
}
export function standingWave(scene,m){
 const root=group(scene),travel=group(root),mode=group(root),fronts=[],rows=[],curve=[],R=mulberry(581);
 const ink=special('#fff6df',.44,.16,7,0,1);
 const faint=special('#e3e0ce',.51,.1,7,0,.58);
 const lineGeo=new T.CylinderGeometry(1,1,1,10);
 for(let i=0;i<7;i++){
   const a=roll(travel,special('#e7eef5',.61,.1,0,.25,.65),.426,.024,0);
   fronts.push(a);
 }
 const go=arrow(travel,m.white);
 const x0=-1.72,L=4.42;
 const map=part(mode,new T.PlaneGeometry(2,2),special('#ccd4dc',.6,0,10,0,.55),x0+L/2,0,-.07);
 map.scale.set(L/2,.47,1);
 for(let j=0;j<23;j++){
   const u=(j+.6)/23;
   const q=group(mode),mat=tempMat();
   for(let i=-2;i<=2;i++){
     const particle=pair(q,mat,.033,10);
     particle.position.set(0,i*.164,-.04+.032*sin(j));particle.rotation.z=R()*PI;
   }
   rows.push({q,mat,u});
 }
 for(let i=0;i<52;i++){
   const a=part(mode,lineGeo,ink);a.castShadow=false;curve.push(a);
 }
 for(let i=0;i<25;i++){const x=x0+L*i/25;segment(mode,faint,[x,0,.59],[x+.077,0,.59],.006,6);}
 for(let s of [-1,1])for(let i=0;i<6;i++){
   const y=s*(.06+i*.129);
   segment(mode,faint,[.49,y,.573],[.49,y+.067*s,.573],.006,6);
 }
 const pointers=[arrow(mode,m.white),arrow(mode,m.white)];
 function pose(t,s,A){
    const phase=TAU*.78*(t-A.standing);
    travel.visible=s==='reflect';mode.visible=!travel.visible;
    if(travel.visible){
      const travelTime=(A.bounce-.34)-(A.oneTone-.12);
      let active=sin((t-A.oneTone+.21)*4.1)*.08;
      for(let i=0;i<fronts.length;i++){
        const a=fronts[i],l=(t-A.oneTone+.14)/travelTime-(i-3)*.076,
         x=x0+L*(1-Math.abs(1-l));
        a.visible=l>=0&&l<=2;
        a.position.x=x;
        a.material.opacity=(.72+active)*sm(l,0,.1)*(1-.1*Math.abs(i-3));
        a.scale.y=a.scale.z=1+.04*i;
      }
      const left=t>A.bounce-.34,X=mix(-1.18,2.18,1-Math.abs(1-(t-A.oneTone+.14)/travelTime));
      go.point([X+(left?.4:-.4),.78,.24],[X+(left?-.4:.4),.78,.24],.093*sm(Math.abs(t-A.bounce+.34),0,.18));
      return;
    }
    const gain=.35+.65*sm(t,A.reinforce-.15,A.standing);
    const a=gain*cos(phase);
    map.userData.fx=[a,1,0,0];
    // Compression = -d(displacement)/dx. A pressure node does not mean still air.
    for(const {q,u,mat} of rows){
      const h=cos(PI*u)*a;
      q.position.x=x0+u*L-.32*sin(PI*u)*a;
      mat.color.copy(thermal(h*1.28,'#e3e0d7'));mat.emissive.copy(mat.color);
    }
    const wavePoint=u=>[x0+L*u,.694*cos(PI*u)*a,.612];
    for(let i=0;i<52;i++)place(curve[i],wavePoint(i/52),wavePoint((i+1)/52),.018);
    for(const [i,p] of pointers.entries()){
       const v=(i?1:-1)*.94,x=.49-.32*a;
       p.point([x,-.714,.5],[x+v,-.714,.5],.076*fadeWin(t,A.rock-.1,A.problem3-.1,.27));
    }
 }
 return {root,pose}
}
export {channel} from './channel.js';
