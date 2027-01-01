// A section through five gaps. A boundary is a marker around some gas, not a
// membrane. The moving patch contacts the same wall sites as its neighbours.
import * as T from 'three';
import {group,box,roll,ball,arrow,segment,place,special,thermal,part,V,TAU} from './bench.js';
import {sm,mix,lin,cl,mulberry,fadeWin} from './common.js';
const {cos,sin,PI}=Math;
export function channel(scene,m,A,st){
 const root=group(scene),S=.686, pitch=S*2, R=mulberry(801);
 const plates=[], parcels=[], marks=[], arrows=[],walk=[];
 const wall=special('#b1b2ab',.57,.32,3), core=special('#6a6b68',.50,.38,3);
 const ivory=special('#fff7de',.45,.15,7,0,.96);
 for(let k=-2;k<=3;k++){
   const y=(k-.5)*1.85;
   const q=group(root,0,y,0);
   // The interior faces have a satin finish, the section through the plate is darker.
   plates.push(box(q,wall,9.8,.47,2.50,0,0,-.59,.038));
   plates.push(box(q,core,9.81,.30,.028,0,0,.662,.012));
   for(const s of [-1,1])plates.push(box(q,wall,9.79,.031,.024,0,.177*s,.667,.006));
 }
 const twins=new T.SphereGeometry(1,12,8),hero=new T.SphereGeometry(1,20,12);
 function molecule(q,mat,r,hi){
   const p=group(q);
   for(const sign of [-1,1]){
     const z=part(p,hi?hero:twins,mat,sign*r*.69,0,0);
     z.scale.setScalar(r);z.castShadow=false;
   }
   return p;
 }
 // A lightly marked volume. The two real solids in this shot are above and below it.
 function buildParcel(j,k=0){
    const central=j===0&&k===0,h=central||k===0&&Math.abs(j)<=1;
    const g=group(root),pack=group(g),mat=special('#ccd2d6',.43,.18,9,.14),particles=[];
    const halo=special('#c5cbca',.65,.0,5,0,central?.60:.31);
    const boundary=ball(g,halo,1,0,0,0,h?40:20);
    for(let z=h?-1:0;z<=0;z++)for(let i=-2;i<=2;i++)for(let l=-2;l<=2;l++){
       if(l*l+i*i>7||(!h&&i%2!==0))continue;
       const x=i*.316+(R()-.5)*.17,y=l*.181+(R()-.5)*.109;
       let r=TAU*R();
       const q=molecule(pack,mat,z===0?(h?.056:.052):.043,h&&z===0);
       particles.push({q,x,y,z:z*.37+(R()-.5)*.23,r});
    }
    parcels.push({g,j,k,central,particles,mat,boundary,halo,pack});
    if(central){
       // Short lines follow the projected outline of the tracked gas.
       for(let i=0;i<28;i++)marks.push(segment(g,ivory,[0,0,0],[.1,0,0],.008,8));
    }
 }
 for(let j=-3;j<=3;j++)buildParcel(j);
 for(let k of [-2,-1,1,2])for(let j=-2;j<=2;j++)buildParcel(j,k);
 // Arrows across the gap reverse at the *other* wall site.
 for(let j=-2;j<=2;j++)for(let s of [-1,1])for(let offset of [-1,0,1]){
    let p=arrow(root,ivory);arrows.push({p,j,s,offset});
 }
 for(let j=-2;j<=2;j++){
    const a=arrow(root,ivory);walk.push({a,j});
 }
 // Undercrank the stroke, nearly dwell at each contact, then let all parcels repeat.
 const t0=st('patch'),t1=st('relay'),t2=st('net'),t3=st('chain'),t4=st('gradient');
 function stroke(t){
    let out=sm(t,A.hot-.13,A.compressed+.42),
        back=sm(t,A.cold-.13,A.larger+.49),
        hot=sm(t,A.hot+.16,A.hotter-.04),cold=sm(t,A.cold+.14,A.colder);
    let pos=-1+2*out-2*back;
    let temp=-.04+1.08*hot-.70*sm(t,A.give-.23,A.heatOut+.36)-1.35*cold+.90*sm(t,A.take-.1,A.left+.14);
    let deliver=fadeWin(t,A.hotter+.10,A.cold-.12,.41),collect=fadeWin(t,A.colder+.07,A.left+.34,.46);
    if(t>t1){
       const a=PI*2*sm(t,t1,t2);
       let ph=t<t2?a:(t<t3?PI*sm(t,t2,t3):PI+3*PI*lin(t,t3,t4));
       pos=-cos(ph);temp=.93*pos+.09*sin(ph);
       if(t<t1+.29)temp=mix(-.10,temp,sm(t,t1,t1+.29));
       deliver=sm(pos,.52,.988);collect=sm(-pos,.52,.988)*sm(t,t1,t1+.17);
    }
    return {pos,temp,deliver,collect};
 }
 function pose(t){
    const {pos,temp,deliver,collect}=stroke(t);
    const wide=sm(t,t1-.16,t3+.52),chain=sm(t,t2,t3+.47);
    const gradient=.19+.41*sm(t,A.give-.57,A.left)+.38*sm(t,t2+.19,t4);
    const contact=deliver-collect;
    const width=.550-.123*pos-.034*deliver+.023*collect;
    for(const p of plates)p.userData.fx=[gradient,sm(t,A.give-.14,A.heatOut+.26)*(1-sm(t,t3-.24,t3+.21)),pos*S,contact*.94];
    for(let {g,j,k,central,particles,mat,boundary,halo} of parcels){
       // Perspective reveal of the neighbouring cells. The gas on either side follows the same phase.
       const near=central?1:(k===0?sm(wide,.03,.84):sm(wide,.32,1));
       g.position.set((j*pitch+pos*S),k*1.85,0);
       g.visible=Math.abs(j)<(wide>.08?4:3);
       if(!g.visible)continue;
       const q=thermal((temp*.98+j*.11)*(central?1:near),central?'#d8d5ca':'#626d77');
       mat.color.copy(q);mat.emissive.copy(q);
       mat.userData.strength=.055+.16*near;
       const size=(central?1:.62+.28*near)*(k===0?1:.78);
       boundary.scale.set(width*1.11,.527+.013*pos,.538);
       boundary.visible=central||near>.008;
       halo.color.copy(q);halo.opacity=central?.39:near*.14;
       boundary.userData.fx=[temp,central?1:near,0,0];
       for(const {q,x,y,z,r} of particles){
          q.position.set(x*width+.022*sin(7*t+r),y+.029*cos(8*t+r),z+.062*sin(5*t+r));
          q.rotation.set(r+.5*t,.66*sin(3*t+r),r+1.74*t+.31*temp);
          q.scale.setScalar(size);
       }
    }
    const radius=width*1.13;
    const boundary=a=>[cos(a)*radius,sin(a)*.558,.481];
    for(const [i,q] of marks.entries()){
       const a=TAU*i/28;
       place(q,boundary(a),boundary(a+.126),.0087*(1-.53*wide));
    }
    for(const {p,j,s,offset} of arrows){
       let amp=Math.max(deliver,collect)*(j===0?1:chain);
       const dir=deliver>collect?1:-1;
       amp*=1-.44*sm(t,t2-.14,t2+.14);
       const x=pos*S+j*pitch+offset*.255;
       const from=dir>0?.295:.781,to=dir>0?.791:.368;
       p.point([x,s*from,.714],[x,s*(from+(to-from)*amp),.714],.054*amp);
    }
    for(let {a,j} of walk){
       const tStart=j===0?t2+.06:j===1?t3+.05:t3+.62+Math.abs(j-1)*.15;
       const f=sm(t,tStart,tStart+(j===0?1.17:.60));
       const x=j*pitch-S+.07;
       a.point([x,-.904,.772],[x+1.20*f,-.904,.772],.10*f);
    }
 }
 function lens(t,c){
    let a=lin(t,t0,t1),z=sm(t,t1-.13,t4),u=sm(t,t0,t0+1.6);
    const x=-.25*(1-u)+.35*stroke(t).pos+.39*z,
      yaw=9-17*a+22*z, tilt=6*cos(a*PI)+14*z;
    const w=2.75-.21*u+.24*a+3.25*z;
    c(x,-.105,.25,w,yaw,tilt,3-5*a+6*z);
 }
 return {root,lens,pose,stroke}
}
