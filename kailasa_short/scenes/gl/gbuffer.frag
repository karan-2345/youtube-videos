#version 330
in vec3 P,N,C;
flat in float K;
uniform int section;
uniform vec3 eye;
layout(location=0) out vec4 G;
layout(location=1) out vec4 B;
void main(){
 if(section==1 && K==0. && (P.z> -5.06 || P.z< -27. || abs(P.x)>11.11))discard;
 vec3 n=normalize(N);
 if(K==6.||K==7.)n=normalize(cross(dFdx(P),dFdy(P)));
 if(dot(n,eye-P)<0.)n=-n;
 G=vec4(n,gl_FragCoord.w);
 B=vec4(C,K/255.);
}
