import { V, tau } from './parts.js';
import { sm, lin, mix } from './common.js';

const top=Math.PI/2;
// Camera keys give the target, vertical field in world units, azimuth, elevation and lens.
function lens(camera,[x,y,z,h,az,el,fov=33,bank=0]){
  const d=h*.5/Math.tan(fov*Math.PI/360), r=Math.cos(el)*d;
  camera.near=d*.065;camera.far=d*5.2+9;camera.fov=fov;
  camera.position.set(x+r*Math.sin(az),y+d*Math.sin(el),z+r*Math.cos(az));
  camera.up.set(0,1,0);camera.lookAt(x,y,z);camera.rotateZ(bank);
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  return {d,h,az,el};
}

// Like Vortex Rings, one continuous camera and model clock goes through time zero.
function heroCam(t,pose){
  const snap=sm(t,.14,1.12),s=sm(t,-1.13,1.65);
  pose.angle=1.03-2.85*t;
  pose.deform=sm(t,.14,.57);
  pose.camZ=1.49*(1-sm(t,-.04,.88));
  pose.shellZ=-1.95*(1-sm(t,.35,1.14));
  pose.glow=.68*sm(t,.88,1.22);
  return [0,-.46,-.08,9.59-1.22*s+.16*snap,.68-.9*s,-.97+.69*s,31,-.17+.21*s];
}

export function blocking({A,D,st,en,camera,G,arm,light}){
  function shot(t,s){
    const a=st(s),u=lin(t,a,en(s)), k=sm(u,0,1),v=.58*u+.42*k;
    const p={angle:top};
    const robot=s==='place'||s==='arm';
    const take=(b,c)=>b.map((x,i)=>mix(x,c[i],v));
    G.outer.position.y=G.cup.position.y=0;
    G.root.visible=!robot;arm.root.visible=robot;
    let c,clock=t;
    switch(s){
    case 'last':case 'hero':
      clock=s==='last'?t-D:t;
      c=heroCam(clock,p);break;
    case 'place':case 'arm':{
      const down=s==='place',r=arm.pose(u,down);
      if(down) c=take([-.18,1.88,.05,8.18,.38,.15,33,-.045],[.17,1.61,.02,7.58,.09,.16,35,0]);
      else c=take([r.x-.06,r.y-1.51,0,1.87,-.56,.31,29,0],[r.x-.12,r.y-1.08,0,3.67,.15,.19,32,.02]);
      break;}
    case 'watch':case 'dot':{
      p.angle=top-tau*(t-st('watch'))*.70;
      if(s==='watch') c=take([0,-.055,0,9.95,-.22,-.12,30],[0,-.09,0,9.46,0,0,30]);
      else c=take([-.225,1.476,0,2.34,.10,.28,27],[-.245,1.50,0,1.51,.0,0,27]);
      break;}
    case 'explode':{
      const d=sm(t,A.why-.15,A.lift+.12);
      p.angle=-.24-1.51*v; p.camZ=2.83*d;p.cupZ=-2.73*d;
      p.deform=1-sm(d,.075,.31);
      c=take([0,0,-.37,7.95,-.99,-.39,29,.25],[0,-.07,-.05,13.4,.07,-1.09,23,-.08]);break;}
    case 'case':
      p.showCup=p.showCam=false;
      c=take([0,-.06,-.15,8.93,.34,-.57,34,.06],[0,.02,-.2,8.34,-.28,-.94,31,-.18]);break;
    case 'cup':
      p.showCam=p.showShell=false;p.deform=0;
      c=take([0,0,-.63,6.13,-.69,-.95,30,-.15],[0,0,-.64,6.59,.13,-.60,33,.12]);break;
    case 'flank':
      p.showCam=p.showShell=false;p.deform=0;
      c=take([.19,-1.48,-.16,1.40,-.97,-.66,26,.10],[-.18,-1.51,-.11,.83,-.35,-.80,21,-.1]);break;
    case 'input':
      p.angle=.6-2.87*v;p.camZ=mix(2.65,.446,k);p.deform=0;
      c=take([0,0,1.29,10.4,.35,-1.24,26,-.11],[0,-.32,.11,9.4,-.26,-.69,30,0]);break;
    case 'press':
      p.angle=.75-1.11*v; p.camZ=.46*(1-sm(t,A.flex-.1,A.flex+.60));
      p.deform=sm(t,A.flex-.14,A.flex+.16);p.glow=sm(t,A.seat-.18,A.seat+.14)*.72;
      c=take([0,-.29,0,8.63,-.41,-.55,32,.09],[0,.04,-.1,8.96,.035,-.09,27,0]);break;
    case 'mesh':
      p.angle=-.36-.68*v;p.glow=.14;
      c=take([1.551,-.679,0,1.14,.46,.49,28,.16],[.912,-1.431,0,1.42,.27,.48,28,.05]);break;
    case 'wave':
      p.angle=-1.04-3.46*v;p.glow=.74;
      c=take([0,-.02,0,9.5,.04,.08,29,0],[0,-.01,0,8.48,-.19,.14,29,-.15]);break;
    case 'chase':{
      const q=1.38-1.29*v;p.angle=q;p.glow=.46;
      c=[1.48*Math.cos(q),1.48*Math.sin(q),0,2.76+v*1.26,.65*Math.cos(q),.64*Math.sin(q),30,.14-.33*v];break;}
    case 'count':{
      p.showCam=false;p.deform=0;
      // Pull the cup clear of the ring before separating their axes.
      const clear=A.count+.13, apart=A.inner+.04;
      const d=sm(t,clear,apart);
      G.outer.position.y=1.995*d;G.cup.position.y=-1.893*d;
      p.cupZ=.72+1.05*sm(t,A.count-.14,clear)*(1-sm(t,apart,apart+.53));
      c=take([0,-.11,.21,9.1,.63,-.36,29,-.10],[0,-.38,.2,12.58,-.21,-.78,21,.04]);break;}
    case 'turn': case 'index':{
      const w=sm(t,A.once-.16,A.two+.19);
      p.angle=top-tau*w;p.glow=.68*(1-sm(w,.48,.86));
      if(s==='turn')c=take([0,.03,0,9.5,.11,.41,31,.12],[0,0,0,8.71,0,.03,31,0]);
      else c=take([-.04,1.48,0,1.75,-.18,.17,21],[-.052,1.689,0,.935,0,.01,22]);break;}
    case 'output':
      p.angle=top-(t-a)*5.37;
      c=take([0,-.24,-.18,8.56,-.73,-.43,31,-.24],[0,-.02,0,9.83,.38,-.24,28,.02]);break;
    default:throw new Error('missing camera '+s);
    }
    G.pose(p);
    const l=lens(camera,c);
    light(s,l.az,l.el,clock,robot);
    const point=obj=>{const v=obj.getWorldPosition(V()).project(camera);return [(v.x+1)*540,(1-v.y)*960];};
    const project=(x,y,z)=>{const v=V(x,y,z).project(camera);return [(v.x+1)*540,(1-v.y)*960];};
    const arcs=[0,1].map(side=>Array.from({length:25},(_,j)=>{
      const b=p.angle+side*Math.PI+(j-12)*.017;
      return project(1.845*Math.cos(b),1.845*Math.sin(b),.048);
    }));
    return {...l,s,robot,angle:p.angle,dot:point(G.dot),arcs,index:project(0,1.813,.03)};
  }
  return shot;
}
