// Three.js scene compiler. Static meshes are flattened once. The animated cast shares
// a library of meshes and emits only the active joint matrices on each film frame.
import * as T from 'three';
import fs from 'node:fs';
import {temple} from './lib/temple.js';
import {landscape,quarry,section} from './lib/land.js';
import {group,box,ball,rod,ring,stone,between as R,V,pi} from './lib/shapes.js';
import {buildPeople,walkPose} from './lib/human.js';
const out='renders/cache/',D=JSON.parse(fs.readFileSync(out+'scene.json')),items={};
function compile(name,o){
 o.updateMatrixWorld(true);
 let vert=0,ind=0;
 o.traverse(m=>{if(m.isMesh){let g=m.geometry;vert+=g.attributes.position.count;ind+=g.index?g.index.count:g.attributes.position.count}});
 let buf=new Float32Array(vert*10),idx=new Uint32Array(ind),u=0,b=0;
 let v=V(),n=V(),matrix=new T.Matrix3();
 o.traverse(m=>{
 if(!m.isMesh)return;
 let g=m.geometry,a=g.attributes,base=u/10,col=new T.Color(m.userData.c??0xffffff).convertLinearToSRGB(), k=m.userData.k??4;
 matrix.getNormalMatrix(m.matrixWorld);
 for(let i=0;i<a.position.count;i++){
 v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrixWorld);
 n.fromBufferAttribute(a.normal,i).applyMatrix3(matrix).normalize();
 v.toArray(buf,u);n.toArray(buf,u+3);
 for(let j=0;j<3;j++)buf[u+6+j]=(j===0?col.r:j===1?col.g:col.b)*(a.color?Math.sqrt(a.color.array[3*i+j]):1);
 buf[u+9]=k;u+=10
 }
 if(g.index)for(let i of g.index.array)idx[b++]=base+i;else for(let i=0;i<a.position.count;i++)idx[b++]=base+i
 });
 items[name]=[vert,ind];fs.writeFileSync(out+name+'.vert',buf);fs.writeFileSync(out+name+'.idx',idx);
}
for(let [key,fn] of Object.entries({temple,landscape,quarry,section,
plug:o=>box(o,0,3,15.64,4.02,6.35,9.57,0xb3997f,8),
bench:o=>{
 box(o,-1.84,-1.13,-2.46,4.39,2.26,10.82,0x9e907f,1,.035);
 for(let i=0;i<320;i++){
 let x=R(-3.53,.22),z=R(-7.76,2.93),r=R(.018,.15);if(Math.abs(x)<.41)continue;
 stone(o,x,.015,z,r,.57*r,r,0x877869)
 }
},
joint:o=>ball(o,0,0,0,.039,.041,.038,0x935236,4,12),
grip:o=>{
 const flesh=0x985d3e;
 ball(o,-.045,0,-.015,.063,.049,.037,flesh,4,20);
 ball(o,.003,0,-.026,.036,.046,.019,flesh,4,16);
 for(let i=0;i<4;i++){
 let y=(1.5-i)*.021, r=.0114-i*.00052;
 ball(o,.02,y,-.004,.013,r,.027,flesh,4,15);
 ball(o,.007,y,.017,.023,r,.012,flesh,4,15).rotation.y=.15;
 ball(o,-.015,y,.02,.015,r,.011,flesh,4,14);
 ball(o,-.018,y,.03,.008,.006,.0025,0xb58767,4,12)
 }
 ball(o,-.034,.018,.011,.03,.025,.023,flesh,4,15);
 ball(o,-.015,.025,.032,.034,.013,.013,0xad6947,4,18).rotation.z=-.46;
},
apron:o=>{for(let i=-4;i<=4;i++)ball(o,-.005,.291,i*.036,.116+.013*Math.cos(i*5),.253+.014*Math.cos(i),.048,0xe9cf9f,13,9)},
slab:o=>{box(o,0,-1.2,0,3,2.4,2.46,0x938d84,1,.028);for(let i=0;i<180;i++){let r=R(.006,.05);stone(o,R(-1.1,1.1),.002,R(-1,1),r,.54*r,r,0x93867a)}},
hammer:o=>{rod(o,[0,.058,0],[0,-.35,0],.018,.021,0x60371c,4,18);box(o,0,0,0,.146,.075,.077,0x514f4e,5,.009);box(o,0,0,0,.059,.078,.083,0x4a4946,5,.011)},
chisel:o=>{rod(o,[0,0,0],[0,.23,0],.012,.016,0x514f4e,5,12);rod(o,[0,.219,0],[0,.238,0],.017,.018,0x868076,5,16);rod(o,[0,-.03,0],[0,0,0],.004,.012,0x625e58,5,7)},
flake:o=>stone(o,0,0,0,1,.51,.75,0xb2a594),
})){let root=group();fn(root);compile(key,root)}
console.log(items);
const pop=buildPeople(7,70),M=()=>new T.Matrix4(),white=new T.Color(1,1,1);
for(let [k,m] of Object.entries(pop.meshes))compile(k,m);
for(let i=0;i<7;i++)pop.dress(i,{skin:['#a3633e','#925635','#78432b'][i%3],coat:['#a65431','#d6bb89','#945739','#c7996a'][i%4],trousers:'#e1cba5',hair:'#28180e',beard:'#321e13',hat:i%2?'wrap':'turban',hatC:i%2?'#a8532e':'#f7e6bd',boot:'skin'});
const shots=D.shots.cuts;
let record={},frames=[],time=0;
function emit(key,mat,c=white){(record[key]??=[]).push([...mat.elements,...c.toArray()])}
function tr(x,y,z){return M().makeTranslation(x,y,z)}
function rot(a){return M().makeRotationZ(a)}
function mul(...m){return m.reduce((a,b)=>a.clone().multiply(b))}
function ik(i,side,target){
 const id=2*i+side,start=V().setFromMatrixPosition(pop.meshes.uarm.getMatrixAt(id,tmp)||tmp);
 const e=target.clone().sub(start),dir=e.clone().normalize(),d=e.length(),q=(.3**2-.34**2+d*d)/(2*d);
 const down=V(0,-1,side?.5:-.5);down.addScaledVector(dir,-dir.dot(down)).normalize();
 const mid=start.clone().addScaledVector(dir,q).addScaledVector(down,Math.sqrt(Math.max(0,.09-q*q)));
 function limb(a,b,len){
 const m=M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,-1,0),b.clone().sub(a).normalize()));
 return m.scale(V(1,a.distanceTo(b)/len,1)).setPosition(a)
 }
 pop.meshes.uarm.setMatrixAt(id,limb(start,mid,.3));
 let f=limb(mid,target,.34);pop.meshes.farm.setMatrixAt(id,f);emit("joint",tr(...V(0,-.291,0).applyMatrix4(f).toArray()));emit("joint",tr(...V(0,-.31,0).applyMatrix4(f).toArray()));pop.meshes.hand.setMatrixAt(id,f)
}
const tmp=M(),TAU=2*pi;
function smith(i,x,y,z,yaw,mode,t,slo=false){
 let L=mul(tr(x,y,z),M().makeRotationY(yaw)),p=V(.642,1.069,0),ch=.28,dir=V(-Math.sin(ch),Math.cos(ch),0);
 if(mode){p.set(.79,1.37,0);ch=1.24;dir.set(-Math.sin(ch),Math.cos(ch),0)}
 let phase=((t+.69)% .69)/.69, lift=Math.sin(pi*phase)**1.38;
 let head=p.clone().addScaledVector(dir,.268+.063+(mode?.167:.301)*lift);
 let handle=mode?-.32+lift*.57:1.08+.91*lift;
 head.y+=.13*lift;
 let h=mul(L,tr(...head.toArray()),rot(handle));
 emit('chisel',mul(L,tr(...p.clone().addScaledVector(dir,.03).toArray()),rot(ch)));
 // handle extends down the local Y axis toward the right hand
 if(!mode){handle=-1.13-.44*lift;h=mul(L,tr(...head.toArray()),rot(handle))}
 emit('hammer',h);
 pop.set(i,{x,y,z,yaw,lean:.28-.09*lift,headTilt:mode?.1:-.28,twist:-.09*lift});
 ik(i,0,p.clone().addScaledVector(dir,.122).add(V(0,0,-.026)).applyMatrix4(L));
 ik(i,1,V(0,-.245,.015).applyMatrix4(h));
 emit('grip',mul(L,tr(...p.clone().addScaledVector(dir,.122).toArray()),rot(ch)));
 emit('grip',mul(h,tr(0,-.245,0),M().makeRotationY(pi)));
 emit('apron',mul(L,tr(0,.526,0)));
 if(i<2){
 for(let j=0;j<39;j++){
 let age=phase*.69*(slo?.41:1),theta=2.4*j,sz=.004+.012*((j*29)%17)/17,v=.44+(j%9)*.17;
 let pos=p.clone().add(V((mode?-.9:Math.cos(theta))*v*age,v*age-4.9*age**2,Math.sin(theta)*v*age));
 if(!mode && pos.y<p.y)continue;
 emit('flake',mul(L,tr(...pos.toArray()),rot(theta+age*15)).scale(V(sz,sz,sz)))
 }}
}
function walker(i,x,y,z,yaw,t){
 pop.set(i,{x,y,z,yaw,...walkPose(t*5.28+i*.7,.91)})
}
for(let frame=0;frame<D.frames;frame++){
 let t=frame/D.fps,[s,a]=shots.findLast(q=>q[1]<=t),u=t-a;
 record={};pop.begin();
 if(['crew','iron','hillside','mark','impact','chips'].includes(s)){
 const tick=t-(s=='iron'?14.68:s=='impact'?39.14:s=='chips'?40.43:s=='mark'?20.47:12.81);
 emit('bench',tr(0,27.99,-16));
 for(let i=0;i<3;i++){
 let z=-16-i*2.46;
 emit('slab',tr(1.8,29.06,z));smith(i,0,27.99,z,0,0,tick+i*.123,s=='chips');
 }
 walker(4,-2.52,27.99,-19+u*1.11,-pi/2,u);
 }else if(s=='pillar'){
 smith(0,1.61,7.91,4,0,1,u-.31);
 }else if(s=='sculpt'){
 smith(0,12.312,0,-9.5-19+8*2.53,pi,1,u-.24);
 }else if(['through','tilt','bridge','court','crane','passage','return','rise','herdline','base','flight'].includes(s)){
 let t1=s=='rise'?t:s=='return'?t-D:u;
 for(let i=0;i<3;i++)walker(i,6.45+.9*i,0,18.1+i*2.34-t1*1.06,pi/2,t1);
 for(let i=0;i<2;i++)walker(i+3,15.87+i*.91,0,1.13-t1*1.06-i*3,pi/2,t1)
 }
 pop.commit();
 for(let [name,m] of Object.entries(pop.meshes)){
 for(let i=0;i<m.count;i++){if(name=="hand"&&record.grip&&i<6)continue;m.getMatrixAt(i,tmp);if(tmp.elements[15]&&tmp.elements[0]**2+tmp.elements[1]**2+tmp.elements[2]**2>.01){
 let c=new T.Color();m.getColorAt(i,c);emit(name,tmp,c.convertLinearToSRGB())}}
 }
 frames.push(record)
}
fs.writeFileSync(out+'rig.json',JSON.stringify(frames,(k,v)=>typeof v=='number'?Math.round(v*1e6)/1e6:v));
fs.writeFileSync(out+'items.json',JSON.stringify(items))
