// Instanced studio pass. Model matrices and linear base colours come from Three.js.
#ifdef VERT
in vec3 pos, normal;
in mat4 world;
in vec4 base, surface, attr;
uniform mat4 vp, sun;
out vec3 N, P, local, lightPos;
flat out vec4 col, surf, fx;
void main(){
 vec4 q=world*vec4(pos,1.);
 gl_Position=vp*q;
 #ifndef SHADOW
 P=q.xyz; local=pos;
 N=transpose(inverse(mat3(world)))*normal;
 lightPos=(sun*q).xyz*.5+.5;
 col=base; surf=surface; fx=attr;
 #endif
}
#else
in vec3 N,P,local,lightPos;
flat in vec4 col, surf, fx;
uniform vec3 eye;
uniform sampler2DShadow shadows;
uniform sampler2D grain;
uniform vec4 scene;
out vec4 frag;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float ribbon(float v,float a,float w,float taper){return 1.-smoothstep(w,w+taper,abs(v-a));}
vec3 tint(float q){
 return mix(vec3(.53,.55,.57),q>0.?vec3(.88,.025,.009):vec3(.012,.16,.78),sat(abs(q)));
}
float visibility(float nl){
 vec3 q=lightPos;
 if(any(greaterThan(abs(q.xy-.5),vec2(.49)))) return 1.;
 q.z-=.00062+.0014*(1.-nl);
 vec2 d=vec2(.00086,.00042)*scene.y;
 return .25*(texture(shadows,q+d.xyy*vec3(1,1,0))+texture(shadows,q-d.xyy*vec3(1,1,0))
      +texture(shadows,q+vec3(d.y,-d.x,0))+texture(shadows,q-vec3(d.y,-d.x,0)));
}
void main(){
 vec3 V=normalize(eye-P),n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 vec3 r=reflect(-V,n);
 float facing=abs(dot(n,V)), edge=sq(1.-facing), metal=surf.x, alpha=surf.y, k=surf.z;
 float rough=col.w;
 vec3 c=col.rgb;
 if(k==1.){
   // The wall of the clear acrylic. Curved white softbox and dark flag reflections.
   float l=ribbon(r.x+r.y*.12,-.61,.018,.058)*.38+ribbon(r.x-r.y*.12,.79,.012,.044)*.26+
    ribbon(r.y+r.x*.11,.78,.026,.16)*.13+ribbon(r.z+r.y*.14,-.33,.01,.026)*.37;
   float F=pow(1.-facing,3.);
   vec3 glass=mix(vec3(.22,.29,.34),vec3(.8,.88,.94),sat(l*3.+F*.84));
   frag=vec4(glass,alpha*sat(.048+l+F*.77));return;
 }
 if(k==7.){frag=vec4(c,alpha);return;}
 if(k==10.){ // a temperature map in a section through the air
   float q=fx.x;
   float weight=(1.-smoothstep(.68,1.,abs(local.x)))*(1.-smoothstep(.63,1.,abs(local.y)));
   if(fx.y>0.){
     q*=cos(3.14159265*(local.x*.5+.5));
     weight=sqrt(max(0.,1.-sq(local.y)))*smoothstep(0.,.70,abs(q));
   }
   frag=vec4(tint(sign(q))*.61,alpha*weight);return;
 }
 if(k==8.){ // the soft pool on the cyclorama
   float x=local.x,y=local.y;
   float card=sq(ribbon(x,-4.8,.04,1.25))*.031+sq(ribbon(x,4.5,.07,1.35))*.022;
   float a=.012+.061*exp(-sq((x+1.)*.23)-sq((y-.28)*.29))+card;
   frag=vec4(a*vec3(.85,.97,1.12),1.);return;
 }
 if(k==3.){ // the two faces of each local channel wall
   float w=fx.x*clamp(P.x*.70,-1.,1.);
   float z=abs(abs(P.y)-.69);
   float nearWall=exp(-sq(z*1.79));
   float hot=exp(-sq((P.x-fx.z)*1.93));
   float printHeat=exp(-sq((P.x-.686)*2.25));
   float wave=(fx.w*hot+.65*fx.y*printHeat)*nearWall;
   c*=.76+.19*n.y+.033*sin(P.y*183.);
   c=mix(c,tint(sign(w)),.72*abs(w));
   c=mix(c,tint(sign(wave)),min(1.,abs(wave)));
   if(abs(P.y)<1.22){
     float h=abs(P.x-fx.z), lines=ribbon(h,.255,.012,.022)+ribbon(h,.343,.012,.022);
     c+=.16*lines*abs(fx.w)*nearWall;
   }
 }
 if(k==4.){ // ceramic stack, axial temperature profile
   float q=clamp((local.x)*2.25,-1.,1.)*fx.x;
   c=mix(c,tint(q),.92*abs(q));
 }
 if(k==5.){ // optical tracer for the boundary of the selected packet
   float w=.06+edge*.87+sq(edge)*.1;
   float colorDepth=fx.y*abs(fx.x)*sqrt(facing);
   vec3 ink=mix(c,.64*tint(sign(fx.x)),colorDepth);
   frag=vec4(mix(ink,vec3(1),.42*edge),alpha*(w+.73*colorDepth));return;
 }
 vec3 sun=normalize(vec3(-3.,5.,4.));
 float nl=sat(dot(n,sun)), vis=visibility(nl), wrap=.53+.47*vis;
 float sky=n.y*.5+.5;
 vec3 key=vec3(1.12,1.06,1.)*nl*vis;
 vec3 fill=vec3(.76,.88,1.)*(.145+sky*.33+.12*max(n.z,0.))*wrap;
 vec3 rim=vec3(.98,.9,.79)*sat(dot(n,normalize(vec3(4.,2.,-4.))))*.74;
 float f=rough*.45;
 // Analytic studio environment filtered for the finish of each part.
 float rail=ribbon(r.x+r.y*.24,-.67,.033,f+.13)*smoothstep(-.8,-.12,r.y);
 float flag=1.-.77*ribbon(.87*r.y-.5*r.x,.13,.028,f);
 float soft=.12+sq(sky)*.42+.31*r.y;
 float ceiling=ribbon(r.z-.22*r.x,.18,.046,f+.04)*smoothstep(.40,.8,r.y);
 float fillRight=ribbon(r.x-.17*r.y,.77,.04,f+.04)*smoothstep(-.7,-.1,r.y);
 float kick=ribbon(r.x-.14*r.y,.42,.016,.035+f)*smoothstep(.4,.84,r.z);
 float light=pow(max(0.,dot(r,sun)),max(6.,3./(rough*rough)))*vis;
 vec3 studio=vec3(.95,.99,1.05)*(max(.054,soft)*flag+rail*1.32+fillRight*.73+.45*kick+ceiling*1.55+light*1.2);
 studio+=vec3(1.,.82,.62)*1.65*ribbon(r.z,-.68,.015,.06+f)*smoothstep(.32,.8,r.x);
 vec3 grainSample=texture(grain,vec2(P.x+P.z*.64,P.y+P.z*.53)*.82).rgb-.5;
 float brushing=texture(grain,vec2(length(local.yz)*.95+local.x*1.48,local.z*.018)).r-.5;
 float textureGain=1.+(grainSample.r*.038+grainSample.b*.06)*(1.-.37*metal)+brushing*metal*.132;
 if(k==2.){ // radial paper fibres on the diaphragm
   float rad=length(local.yz);
   textureGain+=.10*grainSample.g+.048*sin(rad*470.)*(1.-smoothstep(.002,.01,fwidth(rad)));
 }
 vec3 lightColor=c*(key+fill+rim)*(1.-metal*.82)+studio*(mix(vec3(.026),c,metal)*(.87-.24*rough)+edge*(1.-.72*rough)*.12)*wrap;
 if(k==3.){
    float wall=exp(-sq((abs(P.y)-.70)*2.4));
    float a=fx.w*exp(-sq((P.x-fx.z)*2.25));
    lightColor+=tint(sign(a))*.35*abs(a)*wall;
    float gap=abs(abs(P.y)-.93);
    float brush=texture(grain,vec2(P.x*.039,P.y*2.24)).r;
    lightColor*=.80+.30*brush;
    lightColor+=.051*sq(1.-facing);
 }
 if(k==9.){
    lightColor+=vec3(.054,.069,.089)*edge+.075*c*sq(n.z);
    lightColor*=.57+.43*smoothstep(-.38,.16,P.z);
 }
 if(k==6.){ // roll-off from the mounting feet into the slate bench
   lightColor*=.42+.23*smoothstep(0.,2.,abs(P.z));
   lightColor=mix(lightColor,vec3(.033,.038,.044),smoothstep(1.,6.,abs(P.z)));
 }
 frag=vec4(max(vec3(0),lightColor*textureGain+surf.w*c),alpha);
}
#endif
