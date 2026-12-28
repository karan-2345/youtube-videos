import * as T from 'three';
import { fixed, flexible } from './splines.js';
import { group, add, ring, bolts, tau } from './parts.js';
import { ringZ, rbox } from './geo.js';
import { AMP } from './finish.js';

// The race and the toothed cup share a radius at every azimuth, including at the minor axis.
function oval(g) {
  const p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),a=Math.atan2(y,x),r=Math.sqrt(x*x+y*y);
    const k=(r+AMP*Math.cos(2*a))/r;
    p.setXYZ(i,x*k,y*k,p.getZ(i));
    const q=new T.Vector3().fromBufferAttribute(n,i);
    const d=(q.x*x+q.y*y)*2*AMP*Math.sin(2*a)/(r*r*k);
    q.x-=d*y/r; q.y+=d*x/r; q.normalize(); n.setXYZ(i,q.x,q.y,q.z);
  }
  return g;
}
function generator(root,M) {
  const p=group(root);
  const lathe=(m,a,b,z,Z,c=.009)=>add(p,oval(ringZ(a,b,z,Z,c,186)),m);
  lathe(M.silver,1.356,1.407,-.35,.029);
  lathe(M.dark,1.348,1.363,-.24,.017,.004);
  lathe(M.rubber,1.16,1.367,-.30,-.117);
  lathe(M.silver,1.134,1.183,-.35,.035);
  lathe(M.black,1.092,1.143,-.323,.016);
  lathe(M.red,.694,1.121,-.323,.072,.023);
  lathe(M.lit,1.047,1.06,.071,.074,.001);
  lathe(M.red,.65,.836,-.29,.108,.018);
  ring(p,M.red,.33,.794,-.30,.109,.024);
  ring(p,M.dark,.355,.60,.105,.119,.006);
  ring(p,M.silver,.289,.507,-.33,.165,.015);
  ring(p,M.black,.237,.336,-.345,.158);
  ring(p,M.steel,.180,.265,-.35,.19,.013);
  ring(p,M.rubber,.003,.181,-.331,.022);
  ring(p,M.silver,.001,.394,-.58,-.32);
  bolts(p,M,6,.423,.164,.038,Math.PI/6);
  // Machined recesses in the two lobes. One white inlay identifies a full revolution.
  for(const sign of [-1,1]) {
    const x=.955*sign;
    add(p,rbox(.325,.236,.052,.025),M.red,x,0,.076);
    add(p,rbox(.28,.185,.04,.019),M.black,x,0,.087);
    add(p,rbox(.25,.143,.026,.012),sign===1?M.ceramic:M.dark,x,0,.10);
    for(const k of [-1,1]) {
      const q=group(p,sign*.797,k*.322,.073);
      ring(q,M.black,.001,.083,-.006,.006,.004,32);
      ring(q,M.copper,.051,.071,.005,.012,.002,32);
    }
  }
  const pointer=new T.Shape();
  pointer.moveTo(.665,-.089);pointer.lineTo(.81,0);pointer.lineTo(.665,.089);pointer.closePath();
  add(p,new T.ShapeGeometry(pointer),M.pearl,0,0,.118);
  const cage=new T.InstancedMesh(new T.SphereGeometry(.082,22,15),M.bolt,30);
  cage.frustumCulled=false; p.add(cage);
  const mat=new T.Matrix4();
  return {p,roll(a){
    for(let i=0;i<cage.count;i++){
      const v=i*tau/cage.count-.52*a, b=v-.06*Math.sin(2*v),r=1.265+AMP*Math.cos(2*b);
      cage.setMatrixAt(i,mat.makeTranslation(r*Math.cos(b),r*Math.sin(b),-.043));
    }
    cage.instanceMatrix.needsUpdate=true;
  }};
}
export function drive(scene,M,F) {
  const root=group(scene),outer=fixed(root,M,F.ring),cup=flexible(root,M,F.cup),cam=generator(root,M);
  const ratio=(F.cup-F.ring)/F.cup;
  const reference=Math.PI/2;
  function pose({angle, deform=1, glow=0, shellZ=0, camZ=0, cupZ=0, showCam=true, showShell=true, showCup=true}) {
    const out=(angle-reference)*ratio;
    cam.p.position.z=camZ; outer.position.z=shellZ; cup.p.position.z=cupZ;
    cam.p.visible=showCam; outer.visible=showShell; cup.p.visible=showCup;
    cam.p.rotation.z=angle; cam.roll(angle);
    cup.p.rotation.z=out;
    const rel=angle-out;
    M.bend.uBend.value=AMP*deform; M.bend.uAngle.value=rel;
    M.zone.uWave.value=angle; M.zone.uSee.value=glow;
    const a=reference-rel,r=1.628-AMP+deform*AMP*Math.cos(2*a);
    cup.dot.position.set(.005*deform*r*Math.sin(2*a),r,0);
  }
  return {root,outer,cup:cup.p,dot:cup.dot,cam:cam.p,pose};
}
