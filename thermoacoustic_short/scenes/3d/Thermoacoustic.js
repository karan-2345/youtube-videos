// The same scene is sampled in the web player and the native offscreen capture.
import * as T from 'three';
import {cl,sm,mix,lin,fadeWin,DEG} from './lib/common.js';
import {buildType} from './lib/type.js';
import {buildEnv,grainTex,buildStudio} from './lib/studio.js';
import {buildMats,calm} from './lib/materials.js';
import {rig,special,part,box,group,makeStack,TAU,V} from './lib/bench.js';
import {airDemo,standingWave,channel} from './lib/air.js';

export async function setup({renderer,data,overlay:ov}){
 const A=data.anchors,D=data.duration,C=data.shots.cuts;
 const st=n=>C.find(x=>x[0]===n)[1],en=n=>C[C.findIndex(x=>x[0]===n)+1]?.[1]??D;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,9/16,.008,120);
 const scr=(x,y,z)=>{const p=V(x,y,z).project(camera);return [540+540*p.x,960-960*p.y]};
 const type=ov?buildType({ov,data,A,st,en,D,scr}):null;
 const only=ov&&new URLSearchParams(location.search).get('type')==='only';
 const noType=!ov||new URLSearchParams(location.search).get('type')==='none';
 const m=buildMats(ov&&!only?grainTex():null), settings=[1,1,0,0,0,4,1,0];
 let machine,packet,wave,micro,isolated,stand,lab;
 if(!only){
  if(renderer){
   T.ShaderChunk.opaque_fragment=T.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );','vec3 oc = outgoingLight; if (any(isnan(oc))) oc=vec3(0.); gl_FragColor=vec4(clamp(oc,vec3(0.),vec3(48.)),diffuseColor.a);');
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
   scene.environment=buildEnv(renderer);scene.background=new T.Color('#30373b');
   let sun=new T.DirectionalLight('#fff5ea',1.7),rim=new T.DirectionalLight('#e3edff',1.08);sun.position.set(-3,5,4);rim.position.set(4,2,-4);
   sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);scene.add(sun,rim,buildStudio(m.G).group);
  } else {
   part(scene,new T.PlaneGeometry(140,140),special('#30373b',.72,0,8),0,0,-6).castShadow=false;
  }
  stand=box(scene,special('#363b40',.78,.12,6),70,.2,70,0,-2.26,0,0);stand.castShadow=false;
  machine=rig(scene,m);packet=airDemo(scene,m);wave=standingWave(scene,m);micro=channel(scene,m,A,st);
  isolated=makeStack(scene,m);
  calm(scene);
  if(renderer)scene.traverse(q=>{if(q.material?.userData.kind===1)q.material.opacity=.15});
 }
 function lens(x,y,z,width,yaw=0,pitch=0,roll=0){
    const a=yaw*DEG,b=pitch*DEG,r=width/(2*Math.tan(camera.fov*DEG/2)*camera.aspect);
    camera.position.set(x+r*Math.sin(a)*Math.cos(b),y+r*Math.sin(b),z+r*Math.cos(a)*Math.cos(b));
    camera.up.set(0,1,0);camera.lookAt(x,y,z);camera.rotateZ(-roll*DEG);camera.updateMatrixWorld(true);
    settings.splice(0,8,r,.12*r,x,y,z,Math.max(1.6,width*.91),1,0);
 }
 const hookCam=u=>{
    const a=sm(u,-4.06,.8),b=sm(u,-.7,2.78);
    lens(-1.86+1.32*a+.61*b,-.017-.108*a,.02,2.42+2.50*a+.88*b,69-24*a-23*b,14-8*a-1*b,8+23*a-12*b);
 };
 function update(t,{frameT=t,typeOnly=false}={}){
   const shot=C.findLast(x=>x[1]<=frameT)||C[0],s=shot[0];
   const u=lin(t,st(s),en(s)),e=sm(u,0,1),w=t>D-5?t-D:t;
   const studio=['hero','detail','question','rig','return','couple','cabinet','fins'].includes(s);
   const gas=['cone','squeeze','expand','reset'].includes(s);
   const resonance=['reflect','mode','parcels','where'].includes(s);
   const explode=s==='plates'||s==='dive';
   const microscopic=!studio&&!gas&&!resonance&&!explode&&s!=='mount'&&s!=='gradient';
   // Interpolate position and field of view together at the loop.
   if(s==='hero'||s==='return')hookCam(w);
   if(s==='detail')lens(1.59,.39-.25*u,.10,2.53-.25*u,12-24*u,10-7*u,3-6*u);
   if(s==='question')lens(-.23+.14*u,-.06,.05,5.25-.64*u,41-8*u,12,32+5*u);
   if(s==='cone')lens(-1.94,.01,0,2.67-.25*u,72-21*u,10,5);
   if(['squeeze','expand'].includes(s)){
     const a=lin(t,st('squeeze'),st('reset'));lens(-.71+.13*a,0,0,3.18+.67*a,25-22*a,10-8*a,8-10*a);
   }
   if(s==='reset')lens(-.67,.005,0,3.63+.35*u,25+6*u,8,14);
   if(s==='mount')lens(-.05,0,0,5.80-.30*u,27-10*u,7,30+8*u);
   if(s==='reflect')lens(.24,0,0,5.28-.34*u,22-16*u,6,37+5*u);
   if(s==='mode')lens(.42,.02,.18,4.83+.17*u,6-7*u,3,32-12*u);
   if(s==='parcels')lens(.44,0,.16,5.16-.32*u,-6+5*u,4,0);
   if(s==='where')lens(1.23+.16*u,.02,.16,3.27-.40*u,14+8*u,8,5);
   if(s==='plates')lens(0,0,0,2.6-.78*u,64-32*u,18-6*u,18-17*u);
   if(s==='dive')lens(0,-.026,.42,1.56*Math.pow(.057,u**1.54),31*(1-e),10*(1-e),1-e);
   if(microscopic)micro?.lens(t,lens);
   if(s==='gradient')lens(1.53,.01,.16,1.35+1.45*sm(u,0,1.2),-6+18*u,3+10*u,-5+8*u);
   if(s==='couple')lens(1.56,-.03,.05,3.18-.15*u,11-8*u,6-4*u,3);
   if(s==='cabinet')lens(.79,-.93-.23*u,.04,1.98-.31*u,14-14*u,10,2);
   if(s==='fins')lens(2.64,-1.13-.06*u,.25,2.38-.18*u,18-10*u,11-5*u,-4);
   if(s==='rig')lens(-.1,.02-.11*u,.0,6.70-.72*u,11+23*u,9+4*u,4+11*u);
   if(!noType)type.draw(t,s);
   if(typeOnly||only)return;
   const {root,speaker,tube,stack,left,right,boxLoad,radiator,support,flow}=machine;
   stand.visible=studio&&s!=='couple';
   root.visible=!(microscopic||explode);
   speaker.mount.visible=true;
   tube.visible=!gas;tube.position.x=s==='mount'?2.43*(1-sm(t,A.attach-.38,A.pipe+.25)):0;
   support.visible=studio&&s!=='couple';
   const heat=s==='hero'||s==='return'?.46+.54*sm(w,-.15,1.98):s==='gradient'?sm(u,.03,.7):1;
   stack.g.visible=studio||s==='gradient';stack.pose(0,heat);
   left.g.visible=right.g.visible=boxLoad.visible=radiator.visible=studio;
   const d=s==='couple'?1-sm(t,A.two-.39,A.hx+.42):0;
   for(const [q,k] of [[left,-1],[right,1]]){
     q.g.position.x=1.595+k*(.605+1.02*d);
     q.pose(heat);q.gauge.g.rotation.y=studio?.24:0;
   }
   boxLoad.position.y=-1.35-2.6*d;radiator.position.y=-1.23-2.6*d;
   machine.operate(w,studio);flow(t,s==='cabinet'?-1:s==='fins'?1:0);
   const dx=gas?packet.pose(t,s,A):resonance&&s!=='reflect'?.042*Math.sin(TAU*.78*(t-A.standing)):.073*Math.sin(TAU*2.12*w);
   speaker.beat(dx);packet.root.visible=gas&&s!=='cone';
   wave.root.visible=resonance;if(resonance)wave.pose(t,s,A);
   isolated.g.visible=explode;
   if(explode){isolated.g.position.x=.13*(1-sm(u,0,1))*(s==='plates'?1:0);isolated.pose(s==='plates'?(.64+.36*sm(u,0,.27))*(1-sm(u,.4,1)):0,0);}
   micro.root.visible=microscopic;if(microscopic)micro.pose(t);
 }
 return {scene,camera,update,settings,post:{ss:1,msaa:0,grain:.016,vignette:.22,bloom:.04,tone:'neutral',samples:1,jitter:true,shadowOnce:true},look:()=>({exposure:1.24})};
}
