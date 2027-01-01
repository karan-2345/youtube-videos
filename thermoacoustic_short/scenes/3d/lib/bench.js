// Turned parts all share one acoustic axis. X increases toward the rigid plug.
import * as T from 'three';
import {rbox,ringZ,screwRing,turnedZ,screwGeo} from './geo.js';
import {mesh,mix,sm,cl,DEG} from './common.js';
export const TAU=2*Math.PI, V=(...a)=>new T.Vector3(...a);
export function add(p,q,x=0,y=0,z=0){p.add(q);q.position.set(x,y,z);return q}
export const group=(p,...a)=>add(p,new T.Group(),...a);
export function part(p,g,m,...a){const q=add(p,mesh(g,m),...a);if(m.userData.kind===1||m.transparent||m.userData.kind===7)q.castShadow=false;return q}
export function special(color,roughness=.5,metalness=.1,kind=0,strength=0,opacity=1){
 const m=new T.MeshStandardMaterial({color,roughness,metalness,opacity,transparent:opacity<1});
 m.userData={kind,strength,wet:kind===1};
 if(kind===1||kind===5){m.transparent=true;m.depthWrite=false;m.opacity=opacity;}
 if(strength){m.emissive.set(color);m.emissiveIntensity=strength;}
 return m;
}
export const thermal=(x,base='#c2c1ba')=>new T.Color(base).lerp(new T.Color(x>0?'#ed301b':'#176fea'),cl(Math.abs(x)));
const cache=new Map();
function reuse(k,f){k=k.join('_');if(!cache.has(k))cache.set(k,f());return cache.get(k);}
export function box(p,m,w,h,d,x=0,y=0,z=0,b=.012){
 const g=reuse(['b',w,h,d,b],()=>b?rbox(w,h,d,b,1):new T.BoxGeometry(w,h,d));
 return part(p,g,m,x,y,z);
}
export function ball(p,m,r,x,y,z,n=24){
 const g=reuse(['s',n],()=>new T.SphereGeometry(1,n,Math.max(6,n/2)));
 let q=part(p,g,m,x,y,z);q.scale.setScalar(r);return q
}
export function ring(p,m,ri,ro,a,b,bevel=.008,n=72){
 const g=reuse(['x',ri,ro,a,b,bevel,n],()=>ringZ(ri,ro,a,b,bevel,n).rotateY(Math.PI/2));
 return part(p,g,m);
}
export function roll(p,m,R,r,x,n=72){
 const geo=reuse(['t',R,r,n],()=>new T.TorusGeometry(R,r,10,n).rotateY(Math.PI/2));
 return part(p,geo,m,x);
}
export const lathe=(p,m,profile,n=112)=>part(p,turnedZ(profile,n).rotateY(Math.PI/2),m);
export function cable(p,m,r,pts,n=28){
 let a=new T.CatmullRomCurve3(pts.map(x=>V(...x)));
 return part(p,new T.TubeGeometry(a,n,r,12,false),m)
}
const face=(p,m,r,z,thick)=>part(p,reuse(['d',r,thick],()=>new T.CylinderGeometry(r,r,thick,80).rotateX(Math.PI/2)),m,0,0,z);
export function segment(p,m,a,b,r,n=10){
 const g=reuse(['seg',n],()=>new T.CylinderGeometry(1,1,1,n));
 return place(part(p,g,m),a,b,r)
}
export function place(q,a,b,r){
 const d=V(...b).sub(V(...a)),l=d.length();q.visible=l>1e-5&&r>1e-6;if(!q.visible)return q;
 q.position.copy(d).multiplyScalar(.5).add(V(...a));q.scale.set(r,l,r);
 q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return q
}
export function arrow(p,m){
 const a=group(p);const bar=part(a,new T.CylinderGeometry(.48,.48,.77,16),m,0,.385,0);
 const tip=part(a,new T.ConeGeometry(1.16,.28,24),m,0,.86,0);
 a.point=(u,v,w)=>place(a,u,v,w);return a;
}
function driver(p,m){
 const mount=group(p), coil=group(mount),body=group(mount);
 // Ferrite, pole piece, basket windows and lugs.
 ring(body,m.cast,.001,.62,-2.84,-2.49,.035);
 ring(body,m.brushed,.001,.58,-2.90,-2.84,.01);
 ring(body,m.turnedDark,.001,.61,-2.49,-2.39,.012);
 ring(body,m.copper,.26,.355,-2.41,-2.23);
 for(let i=0;i<10;i++){
   const a=group(body);a.rotation.x=i*TAU/10;
   box(a,m.plate,.70,.096,.16,-2.135,.79,0,.022).rotation.z=.86;
   box(a,m.brushed,.61,.019,.035,-2.159,.83,0,.005).rotation.z=.86;
 }
 ring(body,m.rubber,1.02,1.17,-1.915,-1.77,.016);
 ring(body,m.turned,.995,1.135,-1.78,-1.72,.012);
 ring(body,m.cast,.96,1.045,-1.735,-1.699,.009);
 part(body,screwRing(12,1.088,-1.721,.029).rotateY(Math.PI/2),m.screw);
 for(let i=0;i<12;i++){
   let q=group(body);q.rotation.x=TAU*i/12;
   box(q,m.dark,.007,.024,.015,-1.684,1.088,0,0);
 }
 // A tapered paper cone and cap translate together. The flexible roll meets the fixed surround.
 const paper=special('#333538',.82,.07,2);
 lathe(coil,paper,[[.29,-2.21],[.45,-2.155],[.58,-2.074],[.86,-1.803],[.887,-1.804],[.879,-1.772],[.59,-2.02],[.42,-2.116],[.28,-2.145]]);
 let cap=ball(coil,special('#222528',.64,.09,2),.35,-2.119,0,0,56);cap.scale.x=.214;
 roll(coil,m.dark,.344,.012,-2.074);
 for(let i=0;i<5;i++){const R=.61+.046*i;roll(coil,paper,R,.007,-2.01+.87*(R-.59));}
 ring(coil,m.copper,.26,.299,-2.39,-2.17);
 for(let i=0;i<10;i++)roll(coil,m.brass,.30,.007,-2.39+i*.018,48);
 const rubber=group(body,-1.787);
 roll(rubber,m.rubber,.924,.087,112);
 for(const z of [-1,1]){
   const terminal=group(body,-2.52,-.37,z*.49);
   box(terminal,m.cast,.18,.18,.12);
   segment(terminal,m.brass,[0,-.04,0],[0,-.21,0],.047,16);
   cable(body,z>0?m.rubber:m.turnedDark,.029,[[-2.52,-.58,z*.49],[-2.58,-.94,z*.53],[-2.95,-1.3,z*.6],[-3.00,-1.64,z*.47],[-2.88,-1.83,z*.29],[-2.91,-2.02,z*.23]]);
 }
 return {mount,coil,beat(d){coil.position.x=d;rubber.position.x=.46*d-1.787;rubber.scale.x=1+Math.abs(d)*2.5;}};
}
function readout(p,m,x,side) {
 const g=group(p,x,1.045,.095);
 const needle=group(g,0,0,.084);
 segment(g,m.brass,[0,-.52,0],[0,-.308,0],.049,16);
 segment(g,m.turned,[0,-.473,0],[0,-.397,0],.074,6);
 face(g,m.plate,.36,-.053,.14);
 part(g,ringZ(.293,.354,.012,.076,.009),m.turned);
 part(g,ringZ(.281,.299,.022,.059,.004),m.dark);
 face(g,m.plaster,.289,.034,.026);
 for(let j=-12;j<=12;j++){
    const a=group(g);a.rotation.z=j*.162;
    let c=j>=5?m.blue:j<=-5?m.red:m.plate;
    box(a,c,j%3===0?.015:.008,j%3===0?.062:.029,.006,0,j%3===0?.223:.24,.052,0);
 }
 // Engraved +/- and a thermometer rather than invented measurements.
 for(let k of [-1,1]){
   box(g,m.plate,.049,.011,.01,.185*k,-.124,.055,0);
   if(k>0)box(g,m.plate,.011,.049,.01,.185,-.124,.055,0)
 }
 box(g,m.plate,.02,.086,.01,0,-.144,.055,.003);ball(g,m.cast,.031,0,-.19,.056,16);
 box(needle,m.dark,.024,.266,.011,0,.054,0,.005);
 box(needle,side>0?m.red:m.blue,.019,.134,.008,0,.154,.008,.003);
 face(g,m.turnedDark,.047,.094,.032);face(g,m.brass,.023,.116,.012);
 face(g,m.glass,.283,.136,.005);
 return {g,needle,pose(u){needle.rotation.z=-side*(.1+u*1.39)}};
}
export function makeStack(p,m){
 const g=group(p),plates=[];
 const plate=special('#d4d0c2',.65,.17,4);
 for(let i=-9;i<=9;i++){
    const y=i*.052,w=Math.sqrt(.51*.51-y*y)*2;
    const q=box(g,plate,.92,.024,w,0,y,0,.005);
    plates.push([q,y]);
 }
 return {g,pose(explode,heat){
    for(const [q,y] of plates){
       q.position.y=y*(1+1.68*explode);
       q.position.x=y*.63*explode;
       q.userData.fx=[heat,0,0,0];
    }
 }};
}
function exchanger(p,m,x,sign) {
 const g=group(p,x),casing=special('#a7785f',.4,.55,0,.085);
 ring(g,m.turned,.49,.635,-.143,-.098,.008);
 ring(g,m.turned,.49,.635,.098,.143,.008);
 for(let j=-3;j<=3;j++)ring(g,casing,.502,.666-Math.abs(j)*.012,j*.028-.011,j*.028+.011,.004);
 for(let i=-8;i<=8;i++){
   const y=i*.057,w=Math.sqrt(.496*.496-y*y)*2;
   box(g,m.copper,.18,.023,w,0,y,0,.003);
 }
 for(let k=0;k<8;k++){
   const a=group(g);a.rotation.x=TAU*(k+.5)/8;
   box(a,m.turnedDark,.284,.042,.056,0,.63,0,.01);
 }
 const gauge=readout(g,m,0,sign);
 function pose(h){casing.color.copy(thermal(h*sign,'#b39782'));gauge.pose(h);}
 return {g,pose,gauge}
}
function load(p,m){
 const g=group(p,.76,-1.35,.03);
 // Thermal strap and a sectioned insulated compartment. The lid is cut away on the camera side.
 box(g,m.copper,.33,.353,.37,.22,.598,-.01);
 box(g,m.blue,.264,.34,.39,.213,.60,0);
 const lining=special('#d1d8da',.47,.25);
 for(const s of [-1,1]){
   box(g,m.brushed,.105,.98,.86,s*.54,0,0,.023);
   box(g,lining,.98,.092,.86,0,.443*s,0,.015);
   box(g,m.turnedDark,1.178,.05,.89,0,.508*s,0,.009);
   box(g,m.rubber,.04,.978,.024,s*.521,0,.439,.008);
 }
 box(g,m.turnedDark,1.02,.86,.1,0,0,-.38);
 for(let i=0;i<8;i++)box(g,m.blue,.095,.63,.087,-.366+i*.105,.08,-.32,.008);
 for(let i=-1;i<=1;i++){
   const a=group(g,.30*i,-.397,-.044);
   // Three little aluminium drink cans with seams, pulls and a cold blue band.
   const can=group(a);can.rotation.z=Math.PI/2;
   ring(can,lining,.001,.125,.01,.488,.014,48);
   ring(can,m.blue,.122,.128,.075,.177,.001,48);
   ring(can,m.brushed,.001,.118,.472,.52,.007,48);
   roll(can,m.turned,.114,.009,.521,40);
   ring(can,m.screw,.001,.042,.52,.532,.004,20).position.z=.028;
   roll(can,lining,.028,.009,.54,20);
 }
 return g;
}
function sink(p,m){
 const g=group(p,2.28,-1.23,0);
 for(let z of [-.26,.26]){
   cable(g,m.copper,.059,[[-.07,.66,z],[-.07,.51,z],[.146,.29,z],[.15,-.32,z],[-.029,-.48,z],[-.257,-.32,z],[-.257,.265,z]]);
 }
 for(let j=0;j<10;j++)box(g,j===9?m.copper:m.brushed,.9,.042,.9,0,-.358+.081*j,0,.009);
 for(let k of [-1,1])segment(g,m.copper,[.002,-.407,k*.36],[.002,.433,k*.36],.032);
 return g;
}
export function rig(scene,m){
 const root=group(scene);
 m.red=special('#ce241e',.51,.15,0,.16);m.blue=special('#145acb',.52,.16,0,.20);m.glass=special('#d8ecf3',.19,.25,1,0,.88);
 m.white=special('#fff9ea',.48,.08,0,.52);
 const speaker=driver(root,m),tube=group(root);
 // Glass reducer, clear barrel, sealing rings and the plug.
 lathe(tube,m.glass,[[1.009,-1.707],[.977,-1.612],[.593,-1.11],[.552,-1.026],[.54,2.716]],112);
 for(let [x,r] of [[-1.69,1.013],[-1.05,.571],[2.66,.556]]){
   roll(tube,m.turned,r,.023,x);roll(tube,m.rubber,r,.015,x+.034);
 }
 ring(tube,m.brushed,.542,.586,-1.052,-.98);
 ring(tube,m.turnedDark,.548,.592,-1.025,-1.005,.003);
 ring(tube,m.turned,.01,.616,2.70,2.844,.023);
 ring(tube,m.cast,.565,.62,2.669,2.707);
 ring(tube,m.turnedDark,.001,.444,2.83,2.853);
 part(tube,screwRing(10,.533,2.841,.032).rotateY(Math.PI/2),m.screw);
 // Fine etched scale along the edge of the resonator, away from the ray path.
 for(let i=0;i<=42;i++){
   let x=-.912+.083*i;
   box(tube,m.screw,.009,i%5?.043:.089,.012,x,-.377,.396,0);
 }
 const stack=makeStack(root,m);stack.g.position.x=1.595;
 const left=exchanger(root,m,.99,-1),right=exchanger(root,m,2.20,1);
 const boxLoad=load(root,m),radiator=sink(root,m);
 const support=group(root);
 for(const [x,h,r] of [[-2.66,1.40,.58],[-.842,1.47,.51],[2.775,1.37,.56]]){
    const foot=group(support,x,-1.99);
    box(foot,m.plate,.22,h,.37,0,h/2,-.1,.032);
    box(foot,m.brushed,.266,.1,.59,0,h-.02,-.09);
    box(foot,m.turnedDark,.514,.09,.75,0,.044,0);
    for(let z of [-.254,.254])for(let y of [-.18,.18])part(foot,reuse(['screw'],()=>screwGeo(.034).rotateX(-Math.PI/2)),m.screw,y,.09,z);
 }
 ring(support,m.turnedDark,.544,.603,-.901,-.78);
 box(support,m.plate,6.47,.136,1.39,0,-2.047,0,.045);
 box(support,m.brushed,6.41,.045,1.34,0,-2.13,0);
 const coldArrow=arrow(root,m.white);
 const hotArrows=[-.27,0,.27].map(()=>arrow(root,m.red));
 function flow(t,which){
    const u=(t*1.18)%1;
    coldArrow.visible=which===-1;
    if(which===-1)coldArrow.point([.99,-1.35+.24*u,.56],[.99,-.61+.1*u,.56],.081*Math.sin(Math.PI*u)**.38);
    hotArrows.forEach((a,i)=>{
       a.visible=which===1;
       if(which===1){const v=(u+i*.09)%1,x=2.57+.27*v, y=-1.17+(i-1)*.214;
          a.point([x,y,.59],[x+.51,y+(i-1)*.167,.70],.073*Math.sin(Math.PI*v)**.4);}
    });
 }
 const rings=group(root);
 const guides=Array.from({length:11},(_,j)=>{
    const g=roll(rings,special('#dce9f4',.46,.1,0,.31,.47),.39,.012,0,48);
    return g;
 });
 function operate(t,visible){
    rings.visible=visible;
    for(const [j,q] of guides.entries()){
       let u=(j+.5)/11,r=Math.sin(TAU*t*2.12),x=-1.0+1.83*u;
       q.position.x=x+.116*r*Math.sin(Math.PI*(x+1.72)/4.42);
       q.material.opacity=(.29+.16*r*Math.cos(Math.PI*(x+1.72)/4.42))*Math.sin(Math.PI*u)**.42;
    }
 }
 return {root,speaker,tube,stack,left,right,boxLoad,radiator,support,flow,operate};
}
