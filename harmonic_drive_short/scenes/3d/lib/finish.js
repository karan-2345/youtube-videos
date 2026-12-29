// Turned faces reflect long strips of light. Tool marks are mipmapped for distant views.
import * as T from 'three';
import { metal } from './metal.js';
import { mulberry } from './common.js';

function stock() {
  const r=mulberry(736), w=256, u=new Uint8Array(w*w*4);
  for(let i=0;i<u.length;i+=4) {
    u[i]=r()*255; u[i+1]=r()*255; u[i+2]=r()*255; u[i+3]=r()*255;
  }
  const t=new T.DataTexture(u,w,w);
  t.wrapS=t.wrapT=T.RepeatWrapping; t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter; t.magFilter=T.LinearFilter; t.needsUpdate=true;
  return t;
}

export const AMP=.152;
const displace=`
uniform float uAngle, uBend;
vec3 polar(vec3 p) {
  vec2 u=normalize(p.xy);
  return vec3(u,atan(u.y,u.x)-uAngle);
}
vec3 flexN(vec3 p, vec3 n) {
  vec3 d=polar(p);
  float g=uBend*smoothstep(-1.3,-.34,p.z);
  vec2 b=vec2(-d.y,d.x);
  float k=dot(n.xy,d.xy), h=clamp((p.z+1.3)/.96,0.,1.);
  float dz=uBend*6.*h*(1.-h)/.96*cos(2.*d.z);
  return normalize(n+vec3(b*(2.*k*g*sin(2.*d.z)/length(p.xy)),-dz*k));
}
vec3 bend(vec3 p) {
  vec3 d=polar(p);
  float g=smoothstep(-1.3,-.34,p.z)*uBend;
  // Small tangential correction keeps pitch aligned across each engaged arc.
  float a=-.005*sin(2.*d.z)*g/.152;
  return vec3((length(p.xy)+g*cos(2.*d.z))*(d.xy+a*vec2(-d.y,d.x)),p.z);
}`;

export function finishes() {
  const tex=stock(), bend={uAngle:{value:0},uBend:{value:AMP}}, zone={uWave:{value:0},uSee:{value:0}};
  const brush=(color,m,r,params={})=>metal({color,metalness:m,roughness:r+.022,anisotropy:.38},
    {tex,kind:'turn',bump:.008,dirt:.068,rough:.078,rings:.045,...params});
  const mat=(color,m=.52,r=.3)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
  const glow=`
    float k=dot(normalize(vOP.xy),vec2(cos(uWave),sin(uWave)));
    float w=smoothstep(.956,.984,abs(k))*uSee;
    totalEmissiveRadiance+=w*vec3(1.19,.41,.1);`;
  const flex={vHead:displace, vert:'transformed=bend(transformed);',uniforms:bend};
  const hot={fHead:'uniform float uWave, uSee;',emit:glow,uniforms:zone};
  const hotCup={...flex,...hot,uniforms:{...bend,...zone,uWave:bend.uAngle}};
  return {
    bend,zone,
    cup:brush('#f58d50',.78,.31,flex), teeth:brush('#ffb67a',.73,.24,hotCup),
    inner:brush('#d46d38',.74,.38,flex), liner:brush('#a3c8e6',.8,.23,hot),
    red:brush('#ed4722',.48,.28), blue:brush('#285d98',.66,.28), copper:brush('#e78349',.73,.26),
    silver:brush('#d6e1e6',.89,.23), dark:brush('#385169',.8,.31),
    ceramic:mat('#f5e7d1',.14,.26), enamel:mat('#126953',.28,.32), bolt:mat('#b0c2cf',.85,.255),
    black:mat('#14202b',.4,.32), rubber:mat('#10191d',.04,.58), steel:mat('#95abc1',.82,.24),
    glass:mat('#153448',.51,.11), orange:mat('#fc5826',.28,.23), brass:mat('#ffa063',.64,.27),
    pearl:new T.MeshStandardMaterial({color:0xfff6e1,emissive:0xfffbea,emissiveIntensity:1.1,roughness:.25}),
    lit:new T.MeshBasicMaterial({color:new T.Color(1.4,.33,.1)}),
  };
}
