// Run in the actual player with Q=type=only node tools/capture.js eval 0 "$(cat tools/clearance.js)"
// Sample the mid-face section of both manufactured profiles. Check every corner
// against the opposing straight segment. The cup uses the shader's displacement.
(()=>{
  const {G,M}=window.dbg,pi=Math.PI,tau=pi*2;
  function corners(parent) {
    const row=parent.children.find(p=>p.name.endsWith('Teeth'));
    const a=row.geometry.attributes.position,pts=[];
    for(let j=12;j<a.count;j+=30){
      const i=parent===G.outer?j+1:j;
      const x=a.getX(i),y=a.getY(i);
      pts.push([Math.atan2(y,x),Math.hypot(x,y)]);
    }
    return pts;
  }
  const ext=corners(G.cup),fixed=corners(G.outer);
  const zero=(a)=>a-tau*Math.floor(a/tau);
  function clearance(inA) {
    G.pose({angle:inA});
    const t=M.bend.uAngle.value, out=G.cup.rotation.z;
    function shape([a,r],deform){
      if(!deform)return [zero(a),r];
      const k=M.bend.uBend.value,phase=2*(a-t);
      const tangent=-.005*Math.sin(phase)*k/.152;
      return [zero(a+Math.atan(tangent)+out),(r+k*Math.cos(phase))*Math.hypot(1,tangent)];
    }
    const tooth=ext.map(pt=>shape(pt,true)).sort((a,b)=>a[0]-b[0]);
    const band=fixed.map(pt=>shape(pt,false)).sort((a,b)=>a[0]-b[0]);
    function diff(A,B,s){
      let j=0,min=Infinity;
      const seq=[[B.at(-1)[0]-tau,B.at(-1)[1]],...B,[B[0][0]+tau,B[0][1]]];
      for(const [a,r] of A) {
        while(seq[j+1][0]<a)j++;
        const [b,h]=seq[j], [c,k]=seq[j+1];
        const d=h*k*Math.sin(c-b)/(k*Math.sin(c-a)+h*Math.sin(a-b));
        min=Math.min(min,s*(d-r));
      }
      return min;
    }
    return Math.min(diff(tooth,band,1),diff(band,tooth,-1));
  }
  let gap=Infinity;
  for(let i=0;i<=404;i++)gap=Math.min(gap,clearance(pi/2-tau*i/404));
  if(!(gap>.002)||ext.length!==1800||fixed.length!==1818)throw Error('profile gap '+gap+' '+ext.length+' '+fixed.length);
  const net=G.cup.rotation.z*360/tau;
  if(Math.abs(net-3.6)>1e-6)throw Error('wrong output '+net);
  return {cup:ext.length/9,ring:fixed.length/9,samples:405,minClearance:gap,outputDegrees:net};
})()
