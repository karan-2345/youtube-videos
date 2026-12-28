// At the top index the cup has completed 50 pitches and the ring 50.5.
// Equal angular origins therefore put every engaged tooth opposite a gap.
import * as T from 'three';
import { tau, group, add, ring, ticks, bolts, radial } from './parts.js';
import { turnedZ, ringZ } from './geo.js';
import { AMP } from './finish.js';

function row(count, inside) {
  const P=[], N=[], step=tau/count;
  const profile=[[-.5,0],[-.365,0],[-.307,.093],[-.176,.88],[-.122,1],
                 [.122,1],[.176,.88],[.307,.093],[.365,0],[.5,0]];
  const p=(a,r,z)=>new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,z);
  function face(a,b,c,d) {
    const normal=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(d,a)).normalize();
    for(const v of [a,b,d,b,c,d]){P.push(v.x,v.y,v.z);N.push(normal.x,normal.y,normal.z);}
  }
  for(let i=0;i<count;i++){
    let prev;
    for(const [v,h] of profile) {
      const sign=inside?-1:1, a=(i+v)*step;
      const r=(inside?1.736:1.704-AMP)+sign*.028*h, core=inside?1.79:1.686-AMP;
      const chain=[p(a,core,-.344),p(a,r-sign*.003,-.344),p(a,r,-.339),
                   p(a,r,-.001),p(a,r-sign*.003,.004),p(a,core,.004)];
      if(prev)for(let k=0;k<5;k++) {
        const [A,B]=inside?[chain,prev]:[prev,chain]; face(A[k],B[k],B[k+1],A[k+1]);
      }
      prev=chain;
    }
  }
  const g=new T.BufferGeometry();
  for(const [k,v] of [['position',P],['normal',N]]) g.setAttribute(k,new T.Float32BufferAttribute(v,3));
  return g;
}

export function fixed(parent,M,n) {
  const p=group(parent);
  add(p,row(n,true),M.liner).name='ringTeeth';
  ring(p,M.blue,1.78,2.149,-.485,.017,.021,224);
  ring(p,M.dark,1.789,2.1,-.508,-.462);
  ring(p,M.silver,2.115,2.16,-.396,-.306);
  ring(p,M.black,2.115,2.155,-.233,-.193,.004);
  ring(p,M.silver,2.111,2.152,-.052,.033,.009,224);
  ring(p,M.steel,1.784,1.812,-.369,.026,.004,224);
  ring(p,M.black,1.818,1.831,.016,.022,.002);
  ring(p,M.dark,1.938,2.096,.016,.025,.004);
  bolts(p,M,12,2.021,.029,.057,Math.PI/12);
  add(p,radial(ringZ(.0001,.032,.023,.028,.002,24),12,2.021,0),M.black);
  ticks(p,M.steel,100,1.86,.019,.008,.048);
  ticks(p,M.ceramic,20,1.88,.021,.017,.083);
  // Single fixed index aligns with the witness on the cup at the start of the turn.
  const tri=new T.Shape(); tri.moveTo(0,1.812);tri.lineTo(.052,1.925);tri.lineTo(-.052,1.925);tri.closePath();
  add(p,new T.ShapeGeometry(tri),M.pearl,0,0,.03);
  return p;
}

export function flexible(parent,M,n) {
  const p=group(parent);
  const lip=1.563-AMP;
  // The toothed collar follows the cam. Flexure fades down the wall to zero at the web.
  add(p,turnedZ([[.42,-1.393],[1.327,-1.393],[1.39,-1.37],[1.441,-1.32],
    ...Array.from({length:20},(_,i)=>[1.456+.015*i/19,-1.27+.877*i/19]),
    [1.496,-.357],[1.54,-.346],[1.54,.002],[1.533,.019],[lip+.012,.019],[lip,.007],
    [lip,-.335],[1.425,-.39],
    ...Array.from({length:20},(_,i)=>[1.424-.02*i/19,-.40-.84*i/19]),
    [1.38,-1.271],[1.318,-1.292],[.42,-1.292],[.42,-1.393]],176),M.cup);
  const teeth=add(p,row(n,false),M.teeth); teeth.name='cupTeeth'; teeth.frustumCulled=false;
  ring(p,M.inner,lip+.027,lip+.036,.018,.022,.0016,200);
  ring(p,M.teeth,lip+.09,lip+.10,.018,.022,.0016,200);
  ring(p,M.inner,1.45,1.476,-.45,-.406,.004);
  ring(p,M.copper,.42,1.08,-1.49,-1.38,.018);
  ring(p,M.dark,.35,1.17,-1.58,-1.48,.025);
  ring(p,M.dark,.36,.9,-1.31,-1.234,.018);
  ring(p,M.silver,.34,.52,-1.61,-1.20,.014);
  bolts(p,M,8,.731,-1.234,.067);
  ticks(p,M.ceramic,10,.92,-1.29,.013,.15);
  const dot=group(p);
  ring(dot,M.black,.0001,.067,.018,.031,.003,44);
  ring(dot,M.pearl,.0001,.047,.031,.04,.003,44);
  return {p,dot};
}
