#version 330
in vec2 uv;
out vec4 frag;
uniform sampler2D pic,depth;
uniform mat3 basis;
uniform mat4 oldVP;
uniform vec3 eye;
uniform vec2 size;
uniform float clock;
void main(){
 vec4 q=texture(pic,uv);
 vec3 ray=basis*vec3(uv*2.-1.,1.);
 float d=1./max(.001,texture(depth,uv).w);
 vec4 last=oldVP*vec4(eye+ray*d,1.);
 vec2 motion=clamp((last.xy/last.w*.5+.5-uv)*.37,vec2(-.014),vec2(.014));
 vec2 r=vec2(q.w*.004,0.);
 vec3 color=q.rgb;
 for(int i=0;i<8;i++){
  float a=(float(i)-3.5)/8.;
  color+=texture(pic,uv+a*motion+r*vec2(1.778,1.)).rgb;
  r=mat2(-.737,.675,-.675,-.737)*r;
 }
 color/=9.;
 vec2 p=uv-.5;
 color*=1.036-.52*dot(p,p);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+clock*13.,vec2(.06711056,.00583715))));
 frag=vec4(color+(grain-.5)*.016,1.);
}
