// A north window, softboxes and two warm cards give each machined edge a reflected source.
import * as T from 'three';
import { group, block, ring } from './parts.js';
import { mulberry } from './common.js';

function reflectors(){
  const w=512,h=256, rgb=new Float32Array(w*h*4);
  const cards=[
    [-.94,.51,.21,.39,10,8.6,6.4],[-.55,.55,.046,.32,6,5.7,5],
    [1.16,.18,.31,.032,10,12,15],[1.16,.27,.31,.029,8,11,14],
    [2.44,.38,.41,.36,2.2,4.1,6.5],[-2.53,.13,.17,.51,7,3.5,1.4],
    [.17,1.27,1.23,.13,8,9,10],[.32,-.65,.63,.16,1.6,.83,.36],
    [1.98,-.33,.08,.4,2.4,3.4,4.5],[-1.31,-.48,.4,.045,4,3.6,2.7]
  ];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i/w-.5)*Math.PI*2, y=(j/h-.5)*Math.PI;
    const q=4*(j*w+i), floor=y<0;
    rgb.set(floor?[.055,.071,.055,1]:[.26,.36,.44,1],q);
    for(const [a,b,l,k,r,g,B] of cards) {
      const d=Math.max(Math.abs((x-a)/l),Math.abs((y-b)/k));
      if(d>1.35)continue;
      const f=.69/(1+d**12); rgb[q]+=f*r; rgb[q+1]+=f*g; rgb[q+2]+=f*B;
    }
  }
  const t=new T.DataTexture(rgb,w,h,T.RGBAFormat,T.FloatType);
  t.mapping=T.EquirectangularReflectionMapping; t.needsUpdate=true; return t;
}

// Defocused bays beyond the work area. Parallax comes from camera rotation and two depth planes.
function windows(){
  const c=document.createElement('canvas'); c.width=1500;c.height=1800;
  const g=c.getContext('2d'), rand=mulberry(878);
  function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h);}
  function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  const s=g.createLinearGradient(0,0,140,1680);
  ['#081a25','#173437','#2c6859','#578c78','#123938','#12212b','#151c28'].forEach((v,i)=>s.addColorStop(i/6,v));rect(0,0,c.width,c.height,s);
  g.save(); g.translate(80,75);g.transform(1,-.092,0,1,-35,0);
  for(let j=0;j<5;j++)for(let i=0;i<12;i++){
    const x=i*128,y=475+j*90;
    rect(x,y,115,81,`rgba(163,218,255,${.02+.30*rand()})`);
    if(j===0)rect(x,y,125,8,'#cfedf6');
  }
  for(let i=0;i<16;i++){
    const x=rand()*1350,y=225+rand()*780;
    rect(x,y,23,830,'#133e39'); rect(x+23,y,8,830,'#6e775b');
    rect(x-10,y+46,38,6,'#df9569');
  }
  for(let j=0;j<3;j++){
    rect(0,304+58*j,1500,29,'#102531');rect(0,301+58*j,1500,5,'#668981');
    rect(5+505*j,336+58*j,362,15,'#ffcfaa');
  }
  for(let i=0;i<18;i++){
    const x=rand()*1500,y=950+rand()*310;
    rect(x,y,100,370,rand()<.48?'#33514b':'#1b3339');
    rect(x+10,y+20,84,43,'#101f26');
    for(let k=0;k<6;k++)rect(x+15,y+95+k*26,69,9,'#0f2229');
    for(let k=0;k<4;k++) dot(x+24+17*k,y+42,6,k===1?'#f89967':'#7db7bd');
  }
  g.restore();
  const glow=g.createRadialGradient(35,760,0,35,760,830);
  glow.addColorStop(0,'#ffad6566');glow.addColorStop(1,'#e4783800');rect(0,0,1500,1800,glow);
  const d=document.createElement('canvas'); d.width=1500;d.height=1800;
  const b=d.getContext('2d');b.filter='blur(19px)';b.drawImage(c,0,0);b.filter='none';
  for(let i=0;i<92;i++) {
    const x=1500*rand(), y=(i%2?470:1110)+270*rand(), r=4+24*rand();
    b.fillStyle=i%3?'rgba(255,193,135,.23)':'rgba(215,244,255,.18)';
    b.beginPath(); b.arc(x,y,r,0,7); b.fill();
  }
  const t=new T.CanvasTexture(d);t.colorSpace=T.SRGBColorSpace;
  t.repeat.set(.48,.81);t.offset.set(.26,.095);return t;
}

export function atelier(scene,M){
  scene.environment=reflectors(); scene.environmentIntensity=.82;
  const panes=windows(); scene.background=panes;
  const hemi=new T.HemisphereLight(0xfff2e4,0xc7c0a5,.46);scene.add(hemi);
  function lamp(hex,p,x,y,z){
    const l=new T.DirectionalLight(hex,p);l.position.set(x,y,z);scene.add(l);return l;
  }
  const key=lamp(0xffe5cf,2,-3,5,4),edge=lamp(0xa6d0ff,2.65,3,2,-3);
  lamp(0xffae7a,1.0,1,-3,1);
  const cell=group(scene);
  block(cell,M.enamel,16,.50,9,0,-.28,-1,.12);
  block(cell,M.dark,15.8,.12,8.8,0,-.038,-1,.038);
  for(let i=-11;i<=11;i++) {
    block(cell,M.black,.056,.018,8.6,i*.61,.02,-1,.006);
    block(cell,M.bolt,.012,.02,8.6,i*.61+.035,.02,-1,.003);
  }
  for(const k of [-1,1]) {
    block(cell,M.dark,.34,8,.38,k*4.1,3.7,-3.5,.046);
    block(cell,M.copper,.08,8,.11,k*3.97,3.7,-3.29,.03);
    block(cell,M.pearl,.052,5.2,.07,k*4.13,3.8,-3.29,.02);
  }
  for(const y of [1.8,2.04,5.9])block(cell,M.steel,11,.1,.12,0,y,-4,.02);
  // Small fasteners and two independent fixtures behind the gripper.
  for(let i=0;i<8;i++) {
    const a=group(cell,-3.3+i*.95,.02,-1.6);a.rotation.x=-Math.PI/2;
    ring(a,M.black,.001,.14,0,.04);
    ring(a,M.steel,.07,.114,.02,.112,.008,6);
  }
  return function light(s,az,el,u,robot) {
    cell.visible=robot;
    panes.offset.set(.255+Math.sin(az)*.155+.008*u,.094+Math.sin(el)*.066);
    const macro=['flank','dot','index','chase'].includes(s);
    // Grazing reflection on the macro bevel was breaking into isolated specks.
    M.teeth.roughness=s==='flank'?.345:.262;
    scene.backgroundIntensity=robot?.75:macro?.45:s==='count'?.42:.64;
    scene.environmentRotation.y=.45+az*.12;
    key.position.set(-3+az,4,4.7); key.intensity=robot?1.72:macro?1.93:2.12;
    edge.intensity=robot?1.62:2.33;
  };
}
