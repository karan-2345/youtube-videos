// Metres. Looking down -Z from the western gateway. Plan after Fergusson fig.186.
import {group,box,ball,rod,ring,lathe,stone,between as R,pi} from './shapes.js';
const soft=0xbdae98, light=0xcdbca3, dark=0x887d70, iron=0x736960,mid=0xa99a86;
function mould(p,y,w,d,h=.7){
 for(const [f,t,r,c] of [[.06,.12,0,dark],[.23,.22,.17,mid],[.40,.12,.26,light],[.57,.23,.11,dark],[.78,.2,.34,soft],[.94,.12,.48,mid]])
   box(p,0,y+h*f,0,w+r*h*2,h*t,d+r*h*2,c);
}
function lotus(p,x,y,z,r,n=12){
 const g=group(p,x,y,z);ring(g,0,0,0,r,.075*r,mid,0,n);
 for(let i=0;i<n;i++){let a=i*2*pi/n;ball(g,.61*r*Math.cos(a),.61*r*Math.sin(a),.02*r,.375*r,.135*r,.17*r,light,0,6).rotation.z=a}
 ball(g,0,0,0,.32*r,.32*r,.22*r,soft)
}
function pillar(o,x,y,z,h=5.2,w=1){
 const p=group(o,x,y,z);p.scale.set(w,h/5.2,w);
 mould(p,0,1.17,1.17,.55);
 box(p,0,1.48,0,1,1.93,1,soft,0,.045);
 for(let i=0;i<4;i++){
 const f=group(p,0,0,0,i*pi/2);
 box(f,0,1.49,.5,.8,1.6,.035,dark);box(f,0,1.48,.52,.703,1.5,.05,mid);
 lotus(f,0,1.58,.57,.306,8);
 for(let s of [-1,1])box(f,.42*s,1.49,.525,.068,1.8,.08,light)
 }
 mould(p,2.36,.96,.96,.32);
 lathe(p,0,0,0,[[.58,2.63],[.51,2.82],[.47,3.26],[.54,3.3],[.51,3.42],[.46,3.46],[.5,3.65],[.67,3.73],[.71,3.95],[.67,4.12],[.51,4.27],[.75,4.33],[.7,4.42],[.001,4.42]],soft);
 for(let i=0;i<16;i++){let a=2*pi*i/16;ball(p,.588*Math.sin(a),3.99,.588*Math.cos(a),.137,.29,.137,light,0,7)}
 for(let i=0;i<3;i++)box(p,0,4.52+i*.24,0,1.33+i*.45,.245,1.33+i*.13,[dark,light,mid][i]);
}
// Figure reliefs recessed between pilasters
function relief(o,x,y,z,sz){
 const p=group(o,x,y,z);p.scale.setScalar(sz);
 box(p,0,1.1,-.06,1.5,2.2,.13,iron);
 for(const s of [-1,1]){
 box(p,s*.72,1.1,.05,.1,2.2,.2,soft);
 rod(p,[.12*s,.97,.1],[.19*s,.54,.16],[.111][0],.081,light);
 rod(p,[.19*s,.54,.16],[.155*s,.11,.15],.096,.063,soft);
 const h=R(.85,1.65);rod(p,[.21*s,1.44,.12],[.435*s,1.21,.145],.078,.065,light);
 rod(p,[.435*s,1.21,.145],[.51*s,h,.21],.069,.047,soft);
 ball(p,.51*s,h,.21,.071,.105,.074,soft,0,7)
 }
 lathe(p,0,0,.13,[[.25,.68],[.22,.94],[.16,1.12],[.265,1.4],[.23,1.46],[.082,1.54],[.09,1.63]],soft,9).scale.z=.62;
 ring(p,0,1.69,.03,.308,.046,mid,0,12);ball(p,0,1.69,.16,.154,.197,.155,light);
 rod(p,[0,1.8,.17],[0,2.105,.17],.188,.074,soft);
 ring(p,0,1.38,.27,.128,.024,light,0,10);
 box(p,0,2.2,0,1.62,.101,.42,light);
}
function facade(o,x,y,z,rot,w,h,count){
 const p=group(o,x,y,z,rot);const step=w/count;
 for(let i=0;i<count;i++){
 let cx=-w/2+step*(i+.5);
 relief(p,cx,y*0+.13,0,Math.min(step/1.72,h/2.42));
 for(const s of [-1,1]){
 let a=cx+s*step*.44;
 box(p,a,h*.47,.1,.15,h*.92,.27,mid);
 for(let j of [.08,.68,.82,.91])box(p,a,h*j,.116,.27,.1,.35,light);
 }
 box(p,cx,h*.93,.11,step,.23,.56,dark);box(p,cx,h*.99,.12,step,.12,.64,soft)
 }
}
// Elephant faces local +Z. The trunk is a curved chain of tapered, overlapping rings.
function elephant(o,x,y,z,rot,sz,hero=false){
 let p=group(o,x,y,z,rot);p.scale.setScalar(sz);
 let c=mid;
 ball(p,0,1.28,0,.654,.755,1.06,c,0,hero?24:11);
 for(let s of [-1,1]){
 for(let t of [-1,1]){
 let bx=s*.373,bz=t*.599;
 lathe(p,bx,0,bz,[[.01,.01],[.218,.01],[.237,.1],[.177,.36],[.209,.65],[.252,1.28]],c,hero?14:8);
 if(hero)for(let i=-1;i<=1;i++)ball(p,bx+.103*i,.084,bz+.18-.03*Math.abs(i),.055,.058,.04,light)
 }
 ball(p,s*.522,1.47,.792,.31,.47,.153,c,0,12).rotation.z=s*.29;
 ball(p,s*.197,1.765,1.017,.303,.33,.318,soft);
 ball(p,s*.354,1.56,1.206,.068,.05,.065,iron);
 ball(p,s*.354,1.615,1.206,.117,.041,.07,mid).rotation.z=s*.18;
 rod(p,[s*.21,1.24,1.23],[s*.38,1.055,1.624],.086,.014,light)
 }
 ball(p,0,1.50,.965,.54,.592,.442,mid,0,hero?22:12);
 let a=[0,1.52,1.211];
 for(let i=1;i<=11;i++){
 let t=i/11,b=[.125*Math.sin(4*t),1.52-1.33*Math.sin(1.68*t),1.211+.222*Math.sin(4*t)+.595*t**6];
 rod(p,a,b,.228-.126*(t-1/11),.228-.126*t,soft,0,hero?16:8);
 ball(p,...b,.23-.127*t,.16-.06*t,.23-.127*t,mid,0,hero?13:7);a=b
 }
 if(hero){lotus(p,0,1.806,1.37,.115);for(let i=-6;i<=6;i++)ball(p,i*.075,1.77+.003*i*i,1.377-.009*i*i,.046,.046,.05,soft)}
}
function crown(p,x,y,z,w){
 let a=group(p,x,y,z);a.scale.setScalar(w);
 lathe(a,0,0,0,[[.001,0],[.46,0],[.46,.082],[.51,.096],[.5,.15],[.38,.27],[.21,.32],[.01,.32]],mid,8).rotation.y=pi/8;
 for(let i=0;i<8;i++){
 let g=group(a,0,0,0,i*pi/4);
 ring(g,0,.142,.39,.119,.036,soft,0,10);
 ball(g,0,.178,.38,.077,.113,.094,dark,0,8);
 }
 lathe(a,0,0,0,[[.14,.32],[.115,.355],[.095,.37],[.118,.41],[.07,.45],[.028,.47],[.001,.54]],dark,12)
}
function tower(p,x,y,z,w,big){
 let a=group(p,x,y,z);a.scale.setScalar(w/10);
 for(let i=0;i<3;i++){
 let b=group(a,0,i*2.06,0),v=9.6-i*1.92;
 box(b,0,.86,0,v,1.82,v,mid);mould(b,1.16,v,v,.63);
 for(let j=0;j<4;j++){
 let f=group(b,0,0,0,j*pi/2);
 for(let k=-2;k<=2;k++){
 let xx=k*(v/4-.15);
 box(f,xx,.75,v/2,.71,1.47,.45,soft);
 box(f,xx,.79,v/2+.251,.43,.775,.17,dark);
 if(big){ball(f,xx,.84,v/2+.37,.143,.34,.16,light);ring(f,xx,1.07,v/2+.4,.211,.065,mid,0,10)}
 let w2=k===0?2.22:1.2;
 box(f,xx,1.91,v/2-.16,w2,.48,1.21,soft);
 ball(f,xx,2.15,v/2-.16,w2*.594,.48,.69,dark,0,8);
 box(f,xx,2.103,v/2-.16,w2+.18,.1,1.42,light);
 if(big)ring(f,xx,2.21,v/2+.525,.24,.09,soft,0,9);
 }
 }
 }
 box(a,0,6.4,0,5.08,.63,5.08,soft);crown(a,0,6.71,0,5.26);
}
export function temple(p){
 const base=group(p,0,0,-9.5);
 box(base,0,3.9,0,20,7.8,41,mid);mould(base,0,20,41,.66);
 mould(base,3.04,20.55,41.55,.82);mould(base,6.85,20.52,41.52,1.08);
 for(let s of [-1,1]){
 for(let j=0;j<16;j++)elephant(base,s*9.84,.59,-19+j*2.53,s*pi/2,1.14,s==1&&j>9);
 facade(base,s*10,3.85,0,s*pi/2,41,2.94,16);
 for(let j=0;j<4;j++)elephant(base,s*(1.4+2.4*j),.59,20.4,0,1.14);
 facade(base,0,3.85,20.5*s,s===1?0:pi,20,2.94,8);
 }
 const hall=group(p,0,7.91,1);
 box(hall,0,5.53,0,20,.7,20,mid);
 mould(hall,5.8,20,20,.77);
 for(let x of [-6.65,-3,3,6.65])for(let z of [-6.65,-3,3,6.65])pillar(hall,x,0,z);
 for(let i=0;i<4;i++){
 let f=group(hall,0,0,0,i*pi/2);
 for(let s of [-1,1]){
 box(f,6.41*s,2.6,9.5,7.16,5.2,1,mid);
 facade(f,6.41*s,.29,10,0,7.16,4.55,2);
 pillar(f,s*2.14,0,10.6,5.2,.8);
 }
 box(f,0,5.56,10.96,6.34,.79,3.1,mid);mould(group(f,0,0,11),5.91,6,2.98,.49)
 }
 for(let j=0;j<4;j++)lathe(hall,0,6.49+j*.14,0,[[.01,0],[7.62-j*1.54,0],[7.54-j*1.54,.16],[.01,.16]],j%2?mid:soft,48);
 for(let i=0;i<24;i++){
 let f=group(hall,0,0,0,i*pi/12);
 ball(f,0,6.83,4.63,.461,.251,2.044,soft);
 }
 crown(hall,0,7.01,0,3.8);
 const core=group(p,0,7.92,-16.35);
 box(core,0,2.94,0,11.8,5.88,12.73,soft);mould(core,5.35,12,13,1);
 for(let s of [-1,1])facade(core,s*5.9,.2,0,s*pi/2,12.6,5,4);
 tower(core,0,6.23,0,12.57,true);
 for(let [x,z] of [[-8,-15],[8,-15],[-8,-23],[8,-23],[0,-27]]){
 let q=group(p,x,7.89,z);box(q,0,1.7,0,4.5,3.4,4.3,mid);
 mould(q,3.07,4.5,4.3,.66);facade(q,0,.1,2.15,0,4.4,3,2);tower(q,0,3.73,0,4.5,false)
 }
 const porch=group(p,0,0,25);
 box(porch,0,3.9,0,9.1,7.8,9.4,mid);mould(porch,0,9.2,9.5,.91);mould(porch,7.12,9.3,9.6,.87);
 for(let i=0;i<4;i++){
 let f=group(porch,0,0,0,i*pi/2);
 facade(f,0,1.1,4.71,0,9.1,5.64,3);for(let s of [-1,1])pillar(f,s*3.46,7.97,3.5,4.82);
 if(i%2){box(f,0,10.3,3.93,6.3,4.79,.7);facade(f,0,8.08,4.3,0,6.4,4.48,2)}
 }
 box(porch,0,13,0,9.67,.63,9.67,mid);mould(porch,13.31,9.3,9.3,.71);crown(porch,0,14,0,5.7);
 for(let [z,d] of [[15.64,9.5],[33.64,8.8]]){
 let b=group(p,0,0,z);box(b,0,7.03,0,3.86,1.83,d,mid);mould(b,7.32,3.93,d,.56);
 for(let s of [-1,1])box(b,s*1.86,8.31,0,.34,.83,d,soft);
 }
 for(let s of [-1,1]){
 let q=group(p,s*11.9,0,25);
 for(let j=0;j<6;j++)box(q,0,.184+j*.34,0,5.93-j*.579,.37,5.93-j*.579,mid);
 box(q,0,8.55,0,2.14,13,2.14,soft);
 for(let [y,w,h] of [[2,3.2,1.33],[4.1,2.61,.92],[11,2.36,.79],[12,2.42,.71],[13,2.68,.69],[14,3.16,.8],[15,2.66,.9]])mould(q,y,w,w,h);
 crown(q,0,15.86,0,3.62);
 elephant(p,s*13,0,33,pi,1.63,true);
 const gate=group(p,s*12.64,0,40);box(gate,0,6,0,20.9,12,5,mid);
 facade(gate,0,.55,2.5,0,20.87,5.09,7);facade(gate,0,6.2,2.5,0,20.87,5.53,7);
 mould(gate,11.76,21,5,.65);
 for(let i=0;i<23;i++)box(p,s*13.1,(i+.5)*.344,10.7-i*.53,3.14,.344*(i+1),.56,soft);
 box(p,s*11.56,3.94,-2,6.34,7.9,2.3,mid);
 }
 let gate=group(p,0,0,40);box(gate,0,9.36,0,7,6.1,6.24,mid);mould(gate,12.36,7,6.24,.77);crown(gate,0,13.06,0,5);
}
