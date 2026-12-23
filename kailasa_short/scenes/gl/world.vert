#version 330
in vec3 pos,nor,col,tint;
in float kind;
in mat4 model;
uniform mat4 VP;
uniform vec3 levels;
uniform float clock;
out vec3 P,N,C;
flat out float K;
void main(){
 vec3 p=(model*vec4(pos,1.)).xyz;
 K=kind;
 if(kind==13.)p.x+=.043*sin(clock*4.+p.y*6.)*max(0.,1.-pos.y*3.);
 if (kind==3.) p.x+=.08*sin(clock*2.7+p.z*1.57+p.x*.3);
 if (kind==7. && levels.x>38.)p.y=min(p.y,27.96+max(abs(p.x)-4.5,0.)*.31);
 if (kind==6.||kind==7.||kind==11.||kind==12.){
   float level=kind==6.||kind==11.?levels.x:levels.y;
   float layer=.54*sin(p.x*.77+p.z*.25+2.5*sin(p.z*.34))+.37*sin(p.z*1.26+p.x*.51)+.17*cos(p.x*3.1-p.z*1.35)+.13*sin(71.*sin(p.x*13.+p.z*.91));
   p.y=min(p.y,level+.5*layer+.132*floor(p.x*.28));
 }
 if(kind==8.)p.z=min(p.z,15.64+levels.z*2.4+.042*sin(p.x*3.+p.y*3.3));
 if(kind==0.)p+=.013*sin(p.yzx*18.+p.xyz*14.)+.022*cos(p.zxy*3.8+p.xyz*2.);
 P=p;N=normalize(mat3(model)*nor);C=col*tint;
 gl_Position=VP*vec4(P,1.);
}
