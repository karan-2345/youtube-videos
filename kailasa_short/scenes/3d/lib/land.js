import {group,box,surface,stone,between as R,pi,rod} from './shapes.js';
const {sin,cos,min,max,abs}=Math;
function ground(x,z){
 return 24.55-.217*z+sin(.087*x+.113*z)*.72+cos(z*.25-x*.12)*.44+max(0,abs(x)-24)*.08+max(0,-z-41)*(-.19);
}
function tree(o,x,y,z,h){
 let p=group(o,x,y-.34,z);p.scale.setScalar(h);
 rod(p,[0,0,0],[.07,.73,-.07],.05,.027,0x524034,4,6);
 for(let j=0;j<5;j++){
 const a=j*2.38,r=R(.16,.42),u=sin(a)*r,v=cos(a)*r,w=R(.64,1.1);
 rod(p,[.05,.43,0],[u,w,v],.02,.009,0x453225,4,5);
 for(let k=0;k<9;k++)stone(p,u+R(-.17,.17),w+R(-.12,.12),v+R(-.16,.16),R(.1,.24),R(.065,.16),.18,[0x827d43,0x616332,0x545d36,0x414825,0x8a874a][k%5],3);
 }
}
export function landscape(p){
 box(p,0,-5.04,0,350,10,340,0xb9a994,9);
 for(let j=0;j<3;j++){
 let f=group(p,0,0,0,[pi/2,-pi/2,pi][j]);
 let w=j==2?258:85,d=j==2?41.25:23.6;
 // The inside of each escarpment has a setback below the overhang.
 const height=(x,z)=>ground(x*cos(f.rotation.y)+z*sin(f.rotation.y),z*cos(f.rotation.y)-x*sin(f.rotation.y));
 surface(f,206,46,(u,v,i,l)=>{
 let x=w*(u-.5), t=v*v, a=d+t*106;
 return [x,height(x,a)+R(-.25,.25),a]},0xb9a485,2);
 surface(f,206,52,(u,v,i,l)=>{
 let x=w*(u-.5),y=height(x,d)*v;
 return [x,y,d+sin(pi*v)*(.47*sin(.8*x)+.23*sin(2*x+.2*y)+.17*cos(y*1.6)+R(-.25,.25))+(v<.99?.41:0)]},0x9b8977,1);
 for(let i=0;i<Math.floor(w/3);i++){
 let x=(i+.5)*3-w/2;
 box(f,x,2.49,d-.48,.795,5,1.11,0x968571);
 for(let y of [.35,3.46,4.27])box(f,x,y,d-.49,1.03,.37,1.42,0xb9a488);
 box(f,x,5.04,d-.49,3.1,1.04,1.75,0xbdaa94);
 box(f,x,2.31,d+.04,3.04,4.65,.18,0x271f1a);
 }
 for(let i=0;i<270;i++){
 let x=R(-w/2,w/2),z=d+R(.55,75);
 if(i<80)tree(f,x,height(x,z),z,R(.7,3.68));
 else stone(f,x,height(x,z),z,R(.3,2.21),R(.16,.77),R(.29,1.6),0xa18d77);
 }
 if(j<2){
 // Outlying hill beyond the court, and weathered western face
 surface(f,96,28,(u,v)=>{let x=(u-.5)*w,a=d+106+u*0;return [x,height(x,a)*v,a]},0x998572,1);
 const dir=j==0?-1:1;
 surface(f,150,65,(u,v)=>{let a=d+106*u,x=dir*(42.5+sin(pi*v)*(R(0,1)+3*cos(a*.42)+.45*sin(v*19)));return [x,height(dir*42.5,a)*v,a]},0x928371,1)
 }
 }
 for(let i=0;i<170;i++){let x=R(-110,110),z=R(46,147);if(abs(x)>12)tree(p,x,0,z,R(2.2,9))}
 for(let j=0;j<3;j++)surface(p,150,14,(u,v)=>{let a=2*pi*u,r=138+92*j+v*62;
 return [sin(a)*r,-4+v*(37+18*j+10*sin(12*a)+7*sin(21*a+.3)+R(-2,2)),cos(a)*r]},0x78745a,2)
}
// Sloping rock volumes. The top and every side share a boundary. The vertex shader
// lowers the work fronts, exposing the immobile finished geometry underneath.
export function quarry(o){
 function mass(x1,x2,z1,z2,k){
 const a=Math.ceil((x2-x1)*2.5),b=Math.ceil((z2-z1)*2.5),c=0xb4a18b;
 const top=(x,z)=>[x,ground(x,z)+.11*sin(2*x)*cos(z*2.71),z];
 surface(o,a,b,(u,v)=>top(x1+u*(x2-x1),z1+v*(z2-z1)),c,k);
 for(let z of [z1,z2])surface(o,a,1,(u,v)=>{let x=x1+u*(x2-x1);return v?top(x,z):[x,-1,z]},c,k);
 for(let x of [x1,x2])surface(o,b,1,(u,v)=>{let z=z1+u*(z2-z1);return v?top(x,z):[x,-1,z]},c,k)
 }
 mass(-24.6,24.6,-42,-31,6);mass(-24.6,-12,-31,42.51,6);mass(12,24.6,-31,42.51,6);
 mass(-12,12,-31,42.51,7);
}
export function section(o){
 // Slice through the rear sanctuary, shown in isolation against a warm studio background.
 box(o,0,-5,-16,69,10,22,0x8b6950,10);
 for(let s of [-1,1]){
 box(o,s*28.8,14.3,-16,11.5,28.7,22,0x967660,10);
 box(o,s*17.1,14.3,-16,12,28.7,22,0xc2a78b,11);
 }
 box(o,0,14.3,-16,22.5,28.7,22,0xc6a788,12);
}
