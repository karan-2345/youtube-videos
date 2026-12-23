#version 330
in vec2 uv;
out vec4 frag;
uniform sampler2D normalTex,baseTex,cliff,stone,grass,cloud;
uniform sampler2DShadow depthMap,movingMap;
uniform mat4 lightProj;
uniform mat3 basis;
uniform vec3 eye,sun;
uniform float clock,focus,aperture,exposure,dust;
uniform int section;
uniform vec2 size;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float shadow(vec3 p,vec3 n){
 vec3 q=(lightProj*vec4(p+n*.032+sun*.019,1.)).xyz*.5+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))>.499)return 1.;
 vec2 s=1./vec2(textureSize(depthMap,0));
 return min(texture(movingMap,q),.25*(texture(depthMap,q+vec3(s*vec2(.65,.31),0))+texture(depthMap,q+vec3(s*vec2(-.31,.65),0))+texture(depthMap,q+vec3(s*vec2(-.65,-.31),0))+texture(depthMap,q+vec3(s*vec2(.31,-.65),0))));
}
float ao(vec3 r,float d,vec3 n,float ran){
 vec2 v=vec2(cos(ran*6.28),sin(ran*6.28));float o=0.;
 float scale=clamp(1./d,.014,.085);
 for(int i=0;i<12;i++){
  float a=(float(i)+.63)/12.;
  vec2 w=uv+v*(.002+a*a*scale)*vec2(1.7778,1.);
  vec2 j=(floor(w*size)+.5)/size;
  float z=1./max(.0001,texture(normalTex,j).w);
  vec3 delta=(basis*vec3(2.*j-1.,1.))*z-r*d;
  float dist=length(delta);
  o+=max(0.,dot(n,delta)/max(dist,.0001)-.102)/(1.+dist*dist*3.);
  v=mat2(-.737,.675,-.675,-.737)*v;
 }
 return clamp(1.-o*.255,.19,1.);
}
vec3 sky(vec3 r){
 vec3 col=mix(vec3(1.08,.93,.755),vec3(.352,.497,.56),smoothstep(-.02,.68,r.y));
 vec2 p=r.xz/(max(.01,r.y)+.04)*.081;
 float w=.55*texture(cloud,p+.265).r+.45*texture(cloud,p*.635+.651).r;
 return col+vec3(.32,.26,.19)*smoothstep(.42,.73,w)+vec3(.98,.63,.34)*pow(max(dot(r,normalize(vec3(.43,.19,.88))),0.),12.);
}
void main(){
 vec3 ray=basis*vec3(uv*2.-1.,1.),rd=normalize(ray);
 vec4 g=texture(normalTex,uv),base=texture(baseTex,uv);
 float d=1./max(g.a,.0001),k=round(base.a*255.);
 vec3 p=eye+d*ray,n=g.xyz,c=base.rgb;
 float noise=hash(gl_FragCoord.xy);
 if(g.a==0.){
  vec3 bg=section==1?vec3(.244,.19,.135)*(.41+.66*uv.y+.16*texture(cloud,uv*.5).r):sky(rd);
  frag=vec4(bg,1.);return;
 }
 float occ=ao(ray,d,n,noise);
 vec3 an=abs(n);vec2 tc=an.y>max(an.x,an.z)?p.xz:(an.x>an.z?p.zy:p.xy);
 vec3 n0=n;
 bool mountain=(k==1.||k==6.||k==7.||k==8.||k>=10.);
 if(k!=4.&&k!=5.&&k!=3.&&k!=13.){
 float scale=mountain?.082:(k==9.?.119:.235);
 vec2 rockUV=tc*scale;
 if(mountain||k==9.)rockUV+=.113*vec2(sin(tc.x*.43+tc.y*.25),cos(tc.y*.44+tc.x*.31));
 vec4 x=texture(stone,rockUV+.35),y=texture(cliff,tc.yx*vec2(.38,.214)+.19),z=texture(stone,tc*.731),v=texture(stone,tc*3.73);
 float mott=texture(cloud,tc*.035+.13).r;
 float h=x.r*.53+y.r*.23+z.r*.24;
 vec2 slope=(x.gb-.5)*.81+(z.gb-.5)*.57+(v.gb-.5)*.26;
 if(k==2.||((k==6.||k==7.)&&n.y>.72&&p.y>23.-.21*p.z)){
   vec3 green=texture(grass,tc*.063).rgb;
   float moss=smoothstep(.51,.79,mott*.57+.43*x.r);
   c=mix(c*.88,green*vec3(1.04,1.15,1.02),moss);
 }
 if(k>=10.){
   float flow=sin(p.y*1.58+.25*sin(p.x*.39)+.68*y.r);
   c*=.81+.21*flow+.14*sin(p.y*8.1)+.21*x.r;
 }
 c*=clamp(.92+1.45*(h-.49)+.53*(mott-.5)+.36*(v.r-.5),.39,1.43);
 if(k==0.)c=mix(c,c*vec3(.61,.66,.716),smoothstep(.46,.71,.63*mott+.37*y.r));
 if(mountain)c*=vec3(.94,.96,.997);
 vec3 b=an.y>max(an.x,an.z)?vec3(slope.x,0.,slope.y):(an.x>an.z?vec3(0.,slope.y,slope.x):vec3(slope,0.));
 n=normalize(n+b*(mountain?1.06:.834));
 }else c*=.75+.44*texture(cloud,tc*.94).r;
 float vis=shadow(p,n0),diff=max(0.,dot(n,sun)),skyV=.76+.24*n.y;
 float indoor=(1.-smoothstep(7.6,10.,abs(p.x)))*(1.-smoothstep(8.,10.,abs(p.z-1.)))*step(p.y,13.19)*step(7.65,p.y);
 vec3 amb=mix(vec3(.383,.412,.458),vec3(.53,.401,.29),indoor)*skyV;
 vec3 warm=vec3(1.,.766,.51);
 vec3 lighting=amb*occ+warm*(vis*diff*1.06+.042*occ);
 if(section==1)lighting+=vec3(.23,.174,.125)*max(n.z,0.);
 if(k<4.||k>5.)c*=vec3(.821,.823,.846);
 if(k==4.||k==13.)c*=.83;
 if(k==5.)c*=.68+.55*texture(stone,tc*3.4).r;
 if(k==0.&&n0.y<.4)c*=.96+.15*smoothstep(.39,.71,texture(cloud,tc*.39).r);
 if(k==1.)c*=.92+.18*sin(p.y*.69+texture(cloud,tc*.053).r*4.7)+.072*cos(p.y*3.57+texture(cloud,tc*.21).r*4.);

 float pool=smoothstep(.68,2.,abs(p.x)) * smoothstep(.68,2.,abs(p.z-1.));
 lighting+=indoor*(1.-pool)*vec3(.45,.315,.21)*occ;
 float bounce = smoothstep(6.,10.,p.x)*(1.-smoothstep(13.,21.,p.x))*(1.-smoothstep(-4.,2.,p.z));
 lighting+=vec3(.32,.235,.148)*bounce*occ*max(.25,n.x);
 vec3 color=c*lighting;
 float shine=pow(max(dot(n,normalize(sun-rd)),0.),k==5.?26.:11.);
 color+=warm*vis*shine*(k==5.?.61:.057);
 if(k==5.)color+=vec3(.32,.31,.29)*pow(max(0.,1.-abs(dot(rd,n))),2.);
 color*=exposure;
 color=color*(1.32*color+.16)/(color*(1.04*color+.29)+.241);
 color=max(vec3(0),color*.99+.017);
 float haze=1.-exp(-.0028*max(0.,d-5.));
 vec3 air=vec3(.95,.806,.667);
 if(section==0)color=mix(color,air,haze*.59);
 // Sunlit dust in the foreground. World-space rays keep the mist tied to the excavation.
 if(dust>0.){
 float w=texture(cloud,(uv-.5)*.61+clock*vec2(-.049,.063)).r;
 // suspended particles and the short-lived plume around the impact
 vec2 q=uv*vec2(22.,39.)-clock*vec2(1.52,1.89);
 vec2 id=floor(q);
 vec2 off=fract(q)-vec2(.2+.6*hash(id),.2+.6*hash(id.yx));
 float mote=(1.-smoothstep(.01,.059,length(off)))*step(.71,hash(id+7.));
 color+=mote*air*dust*.62;
 if(eye.y>28. && abs(eye.z+16.)<1.4){
  float h=clock<16.?14.68:(clock<23.?20.47:(clock<40.353?39.14:40.43));
  float age=mod(clock-h,.69);
  vec3 plume=vec3(.642+age*.082,29.061+age*.226,-16.);
  float dist=length(cross(plume-eye,rd));
  float den=1.-smoothstep(0.,.016+.53*age,dist);
  color=mix(color,air,den*w*1.14*(1.-age/.69));
 }

 float rayband=smoothstep(.48,.75,texture(cloud,vec2(.241*uv.x+.146*uv.y+.008*clock,.4)).r);
 color+=air*dust*(.104+.16*w+rayband*.168)*sat(d*1.5);
 }
 float coc=sat(abs(d-focus)/max(.1,d)*aperture);
 frag=vec4(color,coc);
}
