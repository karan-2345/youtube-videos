import * as T from 'three';
import { group, add, ring, bolts, line3, block, radial } from './parts.js';
import { sm } from './common.js';

function axis(parent,M,r) {
  const p=group(parent);p.scale.setScalar(r);
  ring(p,M.black,.012,.958,-.79,.57,.06);
  ring(p,M.ceramic,.05,1,-.58,.404,.145);
  ring(p,M.enamel,.001,.906,.33,.526,.04);
  ring(p,M.black,.001,.82,.50,.573,.027);
  ring(p,M.silver,.002,.78,.538,.628,.036);
  ring(p,M.red,.001,.691,.624,.698,.039);
  ring(p,M.dark,.001,.494,.679,.742,.03);
  ring(p,M.copper,.001,.28,.724,.765,.018);
  bolts(p,M,8,.565,.692,.043);
  return p;
}
function link(parent,M,len,w,sign) {
  const p=group(parent);
  block(p,M.ceramic,len,w,.75*w,len*.5,0,0,w*.28);
  block(p,M.black,.19,w*1.018,w*.756,len*.42,0,0,.069);
  block(p,M.orange,.114,w*1.032,w*.767,len*.435,0,0,.045);
  block(p,M.enamel,len*.36,w*.63,w*.15,len*.69,0,w*.329,.059);
  block(p,M.dark,len*.30,w*.35,w*.125,len*.69,0,w*.355,.044);
  for(let j=0;j<7;j++)
    block(p,M.black,.045,w*.256,w*.065,len*.69+(j-3)*.072,0,w*.396,.019).rotation.z=-.31;
  for(const k of [-1,1]) {
    const y=k*w*.242;
    for(const x of [.54,.84]) {
      const g=group(p,len*x,y,w*.401);
      ring(g,M.steel,0,.026,0,.009,.003,14);
      ring(g,M.rubber,0,.016,.008,.011,.001,6);
    }
  }
  for(let i=0;i<3;i++) {
    const a=w*sign*(.73+.099*i),z=(i-1)*w*.14;
    line3(p,i===1?M.orange:M.rubber,[[.21,0,z],[.53,a,z],[len*.45,a*1.11,z],[len-.5,a*.94,z],[len-.13,0,z]],.055-i*.005);
  }
  for(const k of [.32,.71])block(p,M.dark,.098,w*1.15,w*.52,len*k,w*sign*.38,-.02,.032);
  return p;
}

export function robot(scene,M) {
  const root=group(scene),base=group(root,-1.07,.02,0);
  base.rotation.x=-Math.PI/2;
  ring(base,M.black,0,.86,0,.13,.04);bolts(base,M,10,.767,.121,.045);
  ring(base,M.ceramic,0,.684,.105,.65,.091);
  ring(base,M.enamel,0,.642,.49,.73,.038);
  ring(base,M.copper,0,.66,.569,.609);
  block(root,M.ceramic,1.03,.61,.835,-1.07,.856,0,.14);
  const shoulder=group(root,-1.07,1.15,0);
  const L=2.99,B=2.72;
  link(shoulder,M,L,.79,1);axis(shoulder,M,.621);
  const elbow=group(shoulder,L,0,0);
  link(elbow,M,B,.673,1);
  axis(elbow,M,.627);
  const wrist=group(elbow,B,0,0);
  axis(wrist,M,.397);
  const barrel=group(wrist);barrel.rotation.x=Math.PI/2;
  ring(barrel,M.ceramic,0,.302,.1,.651,.028);
  ring(barrel,M.dark,0,.349,.446,.542,.016);
  ring(barrel,M.copper,0,.323,.563,.655);
  ring(barrel,M.black,0,.28,.61,.777);
  block(wrist,M.dark,.84,.241,.42,0,-.81,0,.05);
  block(wrist,M.ceramic,.72,.175,.083,0,-.81,.22,.024);
  const fingers=[-1,1].map(k=>{
    const p=group(wrist);
    block(p,M.silver,.155,.45,.215,0,-1.109,0,.038);
    block(p,M.dark,.118,.35,.132,-k*.027,-1.424,0,.024);
    block(p,M.orange,.055,.215,.131,-k*.085,-1.485,0,.016);
    for(const y of [-1.075,-1.23])ring(group(p,0,y,.108),M.black,0,.038,0,.007,.003,6);
    return p;
  });
  // A hobbed pinion and its locating arbor.
  const part=group(root);part.rotation.x=-Math.PI/2;
  ring(part,M.copper,.081,.187,0,.188,.012);
  add(part,radial(new T.BoxGeometry(.048,.04,.143),18,.189,.09),M.brass);
  ring(part,M.silver,.071,.125,.169,.236,.01);
  const jig=group(root,1.29,.024,.08);jig.rotation.x=-Math.PI/2;
  ring(jig,M.rubber,0,.612,0,.089);ring(jig,M.enamel,.001,.53,.076,.303,.046);
  ring(jig,M.silver,.01,.41,.266,.368,.015);bolts(jig,M,6,.316,.365,.034);
  ring(jig,M.dark,0,.067,.35,.6,.004);
  function pose(u,lower) {
    const q=lower?sm(u,-.07,.85):sm(u,-.15,1.13);
    const x=1.29+(lower?-.73*(1-q):-.74*q),y=1.977+(lower?.84*(1-q):.88*q);
    const X=x+1.07,Y=y-1.15;
    const b=-Math.acos((X*X+Y*Y-L*L-B*B)/(2*L*B));
    const a=Math.atan2(Y,X)-Math.atan2(B*Math.sin(b),L+B*Math.cos(b));
    shoulder.rotation.z=a;elbow.rotation.z=b;wrist.rotation.z=-a-b;
    fingers.forEach((p,i)=>p.position.x=(2*i-1)*(.323+(lower?.075*sm(u,.84,1):0)));
    part.position.set(x,y-1.584,.08);
    return {x,y,a,b,ex:-1.07+L*Math.cos(a),ey:1.15+L*Math.sin(a)};
  }
  return {root,pose};
}
