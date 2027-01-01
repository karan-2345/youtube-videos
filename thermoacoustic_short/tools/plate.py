"""Headless EGL capture of the Three.js scene, without browser screenshot overhead.
python3 -m tools.plate stills 0 2.5    | preview | render [shot ...] | bench
"""
from pathlib import Path
import os, sys, subprocess as sp, time, struct, json, math
os.environ.setdefault('LP_NUM_THREADS','2')
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import moderngl as gl
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
os.chdir(root)
cache=Path('renders/cache')
meta=json.loads((cache/'scene.json').read_text())
shots=meta['shots']['cuts']
end=meta['frames']
fps=meta['fps']
framecuts=[(name,math.ceil(x*fps-1e-6),math.ceil(y*fps-1e-6)) for (name,x),(_,y) in zip(shots,shots[1:]+[['end',end/fps]])]

screen="""#version 330
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}"""
finish="""#version 330
in vec2 uv;
out vec4 outputColor;
uniform sampler2D src;
uniform float at;
void main(){
 vec2 p=vec2(uv.x,1.-uv.y), st=p-.5;
 vec3 c=texture(src,p).rgb;
 vec2 s=1./vec2(textureSize(src,0));
 vec3 around=(texture(src,p+s*vec2(3,1)).rgb+texture(src,p-s*vec2(3,1)).rgb+
   texture(src,p+s*vec2(1,-3)).rgb+texture(src,p-s*vec2(1,-3)).rgb)*.25;
 c+=.055*max(vec3(0.),around-.62);
 c*=1.16-.57*dot(st,st);
 float peak=max(c.r,max(c.b,c.g));
 float soft=.745+.255*(1.-exp(-max(0.,peak-.745)*3.92));
 c*=min(1.,soft/max(.0001,peak));
 c=pow(max(c,vec3(0)),vec3(.45));
 float rnd=fract(52.982*fract(dot(gl_FragCoord.xy+at,vec2(.06711056,.00583715))));
 outputColor=vec4(clamp(c*1.035-.019+.012*(rnd-.5),0.,1.),1.);
}"""
class Capture:
 def __init__(self,w=1080,aa=4):
    self.w,self.h=w,round(w*16/9)
    size=(self.w,self.h)
    self.ctx=c=gl.create_standalone_context(backend='egl',require=330)
    glsl=Path("scenes/3d/lib/lens.glsl").read_text()
    self.shader=p=c.program(vertex_shader='#version 330\n#define VERT\n'+glsl,fragment_shader='#version 330\n'+glsl)
    self.depth=d=c.program(vertex_shader='#version 330\n#define SHADOW\n#define VERT\n'+glsl,fragment_shader='#version 330\nvoid main() {}')
    self.post=post=c.program(vertex_shader=screen,fragment_shader=finish)
    self.quad=c.vertex_array(post,[])
    self.shadowtex=c.depth_texture((1536,1536) if w>=900 else (768,768))
    self.shadowtex.repeat_x=self.shadowtex.repeat_y=False
    self.shadowtex.compare_func='<='
    self.shadow=c.framebuffer(depth_attachment=self.shadowtex)
    self.tex=c.texture(size,4,dtype='f2')
    self.resolve=c.framebuffer([self.tex],depth_attachment=c.depth_renderbuffer(size))
    self.target=c.framebuffer([c.renderbuffer(size,4,samples=aa,dtype='f2')],c.depth_renderbuffer(size,samples=aa)) if aa else self.resolve
    self.final=c.simple_framebuffer(size)
    grain=np.random.default_rng(7).integers(0,256,(256,256,3),np.uint8)
    self.noise=c.texture((256,256),3,grain.tobytes())
    self.noise.build_mipmaps()
    p['grain']=1;p['shadows']=0;post['src']=2
    self.geos={}
    c.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
 def add(self,ident,n,ni,stream):
    c=self.ctx
    mesh=c.buffer(stream.read(n*24))
    index=c.buffer(stream.read(ni*4)) if ni else None
    inst=c.buffer(reserve=28*4*4096,dynamic=True)
    v=c.vertex_array(self.shader,[(mesh,'3f 3f','pos','normal'),(inst,'16f 4f 4f 4f /i','world','base','surface','attr')],index)
    s=c.vertex_array(self.depth,[(mesh,'3f 12x','pos'),(inst,'16f 48x /i','world')],index)
    self.geos[ident]=(v,s,inst)
 def render(self,stream):
    read=lambda:struct.unpack('iii',stream.read(12))
    i,n,j=read()
    while i<0:
        self.add(-i,n,j,stream)
        i,n,j=read()
    vp=stream.read(64)
    x,y,z,t,foc,spread,cx,cy,cz,rad,level,move=struct.unpack('12f',stream.read(48))
    sun=np.array([-3.,5.,4.])
    sun/=np.linalg.norm(sun)
    right=np.cross([0,1,0],sun);right/=np.linalg.norm(right)
    mat=np.eye(4);mat[:3,:3]=np.array([right,np.cross(sun,right),-sun*.65])/rad
    mat[:3,3]=-mat[:3,:3] @ [cx,cy,cz]
    light=mat.T.astype('f4').tobytes()
    self.shadow.use();self.shadow.clear(depth=1)
    c=self.ctx;c.enable_only(gl.DEPTH_TEST|gl.CULL_FACE);c.cull_face='back'
    self.depth['vp'].write(light)
    groups=[]
    for l in range(n):
        gid,count,layer=read()
        buf=stream.read(count*112)
        v,s,inst=self.geos[gid]
        if layer==0:
            inst.write(buf)
            s.render(instances=count)
        groups.append((layer,v,inst,count,buf))
    self.target.use();self.target.clear(.041,.049,.057,depth=1)
    p=self.shader;p['vp'].write(vp);p['sun'].write(light)
    p['eye']=(x,y,z);p['scene']=(t,1.25 if self.w<900 else 1.0,foc,spread)
    self.shadowtex.use(0);self.noise.use(1)
    last=0
    for layer,v,inst,count,buf in groups:
        if layer>=2 and last<2:
            c.enable(gl.BLEND)
            self.target.depth_mask=False
        if layer!=0:inst.write(buf)
        v.render(instances=count)
        last=layer
    self.target.depth_mask=True
    if self.resolve!=self.target:c.copy_framebuffer(self.resolve,self.target)
    self.final.use();c.enable_only(0);self.tex.use(2)
    self.post['at']=int(t*60+.5)%47
    self.quad.render(vertices=3)
    return self.final.read(components=3,alignment=1)
 def frames(self,times):
    p=sp.Popen(['node','tools/stream.mjs',json.dumps(times)],stdout=sp.PIPE)
    for t in times:
        yield self.render(p.stdout)
    assert p.wait()==0
 def encode(self,times,out,rate,preview=False):
    a=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{self.w}x{self.h}','-r',str(rate),'-i','-']
    if preview:a+=['-i','renders/final/stems/master.wav' if Path('renders/final/stems/master.wav').exists() else 'audio/voice.wav','-c:a','aac']
    a+=['-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','veryfast','-crf','13','-threads','2',str(out)]
    enc=sp.Popen(a,stdin=sp.PIPE)
    start=time.time()
    for j,x in enumerate(self.frames(times)):
        enc.stdin.write(x)
        if j%120==119:print(f'    {j+1}/{len(times)} at {(j+1)/(time.time()-start):.1f} fps',flush=True)
    enc.stdin.close()
    assert enc.wait()==0
    print(f'{out}   {len(times)} frames  {time.time()-start:.1f}s',flush=True)

def main(cmd,*args):
    for s in ('stills','preview','frames'):Path('renders/'+s).mkdir(exist_ok=True,parents=True)
    w=int(os.getenv('W',360 if cmd=='preview' else 1080))
    aa=int(os.getenv('AA',0 if cmd=='preview' else 4))
    r=Capture(w,aa)
    if cmd=='stills':
        times=list(map(float,args)) or [(a+b)/120 for k,a,b in framecuts]
        for t,x in zip(times,r.frames(times)):
            Image.frombytes('RGB',(r.w,r.h),x).save(f'renders/stills/t{t:06.2f}.png',compress_level=2)
    if cmd=='preview':
        step=int(args[0]) if args else 6
        r.encode([f/fps for f in range(0,end,step)],'renders/preview/quick.mp4',fps/step,True)
    if cmd=='bench':
        times=[i/60 for k,a,b in framecuts for i in range((a+b)//2,(a+b)//2+3)]
        start=time.time()
        for j,x in enumerate(r.frames(times)):
            if j%3==2:
                print(framecuts[j//3][0],round((time.time()-start)/3,3),flush=True);start=time.time()
    if cmd=='render':
        manifest=[]
        for name,a,b in framecuts:
            f=Path('renders/frames')/(name+'.mp4')
            manifest.append("file '"+f.name+"'\n")
            if name in args or (not args and not f.exists()):
                temp=f.with_suffix('.part.mp4')
                r.encode([i/fps for i in range(a,b)],temp,fps)
                temp.replace(f)
        if all((Path('renders/frames')/(k+'.mp4')).exists() for k,a,b in framecuts):
            Path('renders/frames/list.txt').write_text(''.join(manifest))
            sp.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i','renders/frames/list.txt','-c','copy','renders/scene.mp4'],check=True)
if __name__=='__main__':main(*sys.argv[1:])
