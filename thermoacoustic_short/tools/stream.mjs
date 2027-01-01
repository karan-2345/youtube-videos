// A native capture path for the same Three.js scene. Send each unique mesh once,
// then its world matrix and material for every visible copy at each shutter time.
import fs from 'node:fs';
import {once} from 'node:events';
import {setup} from '../scenes/3d/Thermoacoustic.js';
const data=JSON.parse(fs.readFileSync('renders/cache/scene.json'));
const S=await setup({data}), ids=new Map(), out=process.stdout, times=JSON.parse(process.argv[2]);
const bin=x=>out.write(Buffer.from(x.buffer,x.byteOffset,x.byteLength)), floats=x=>bin(new Float32Array(x)), ints=x=>bin(new Int32Array(x));
for (const t of times) {
  S.update(t); S.scene.updateMatrixWorld(true);
  const groups=new Map();
  S.scene.traverseVisible(o=>{
    if(!o.isMesh || o.material.opacity<.001)return;
    const g=o.geometry, m=o.material, u=m.userData;
    if(!ids.has(g)){
      const id=ids.size+1;ids.set(g,id);
      const p=g.getAttribute('position'), n=g.getAttribute('normal'), a=new Float32Array(6*p.count);
      for(let j=0;j<p.count;j++){a[6*j]=p.getX(j);a[6*j+1]=p.getY(j);a[6*j+2]=p.getZ(j);a[6*j+3]=n.getX(j);a[6*j+4]=n.getY(j);a[6*j+5]=n.getZ(j);}
      ints([-id,p.count,g.index?.count||0]);bin(a);if(g.index)bin(new Uint32Array(g.index.array));
    }
    const id=ids.get(g), pass=u.kind===1?3:m.opacity<.999||u.kind===5?2:!o.castShadow?1:0,key=pass*100000+id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(...o.matrixWorld.elements,m.color.r,m.color.g,m.color.b,m.roughness??.6,m.metalness||0,m.opacity,u.kind||0,u.strength||0,...(o.userData.fx||[0,0,0,0]));
  });
  const vp=S.camera.projectionMatrix.clone().multiply(S.camera.matrixWorldInverse);
  ints([0,groups.size,0]);floats([...vp.elements,...S.camera.position.toArray(),t,...S.settings]);
  for(const [key,buf] of [...groups].sort(([a],[b])=>a-b)){
    if(!buf.every(Number.isFinite)||buf.length%28)throw new Error('Invalid pose '+t);
    ints([key%100000,buf.length/28,Math.floor(key/100000)]);floats(buf);
  }
  if(out.writableNeedDrain)await once(out,'drain');
}
