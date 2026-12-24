"""Deterministic native OpenGL capture of the Three.js scene on CPU-only Cloud.
Run after build.py export. Modes: stills, proof, preview, render, redo <names>.
"""
import os,sys,subprocess,time,json,math
from pathlib import Path
os.environ.setdefault('LP_NUM_THREADS','2')
ROOT=Path(__file__).resolve().parents[1];os.chdir(ROOT)
C=Path('renders/cache');sys.path.insert(0,str(C/'deps'))
import moderngl as gl, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,zoom
from tools.camera import frame
D=json.loads((C/'scene.json').read_text());cuts=D['shots']['cuts'];fps=D['fps'];N=D['frames']
times=[math.ceil(t*fps) for _,t in cuts]+[N]
def norm(v):return v/np.linalg.norm(v)
def vec(v):return np.array(v,'f')
def matrices(cam,ortho=0,aspect=9/16):
 eye=vec(cam[:3]);z=norm(eye-vec(cam[3:6]));x=norm(np.cross(vec([0,1,0]),z));y=np.cross(z,x)
 view=np.eye(4,dtype='f');view[:3,:3]=[x,y,z];view[:3,3]=-view[:3,:3]@eye
 f=math.tan(math.radians(cam[-1])*.5);b=f*aspect
 if ortho:
    proj=vec([[1/ortho,0,0,0],[0,1/ortho,0,0],[0,0,-2/270,-1],[0,0,0,1]])
 else:proj=vec([[1/b,0,0,0],[0,1/f,0,0],[0,0,-1.0001,-.060003],[0,0,-1,0]])
 return (proj@view).T.copy(),vec([x*b,y*f,-z]),eye
class Engine:
 def __init__(self,w,h=None):
    h=h or round(w*16/9);self.size=(w,h);self.ctx=c=gl.create_standalone_context(backend='egl')
    self.last=None;self.prevLight=None
    self.rigs=json.loads((C/'rig.json').read_text())
    self.gpu={};self.batches={}
    def src(s):return Path('scenes/gl',s).read_text()
    self.main=c.program(vertex_shader=src('world.vert'),fragment_shader=src('gbuffer.frag'))
    self.shadow=c.program(vertex_shader=src('world.vert'),fragment_shader='#version 330\nvoid main(){}')
    self.quads=[]
    for s in ['light','finish']:
        p=c.program(vertex_shader=src('quad.vert'),fragment_shader=src(s+'.frag'))
        self.quads.append((p,c.vertex_array(p,[])))
    self.I=np.array([*np.eye(4).flatten(),1,1,1],'f')
    for key in json.loads((C/'items.json').read_text()):
        v=c.buffer((C/(key+'.vert')).read_bytes());i=c.buffer((C/(key+'.idx')).read_bytes())
        inst=c.buffer(reserve=76*144,dynamic=True)
        self.gpu[key]=(inst,[c.vertex_array(p,[(v,'3f 3f 3f f','pos','nor','col','kind'),(inst,'16f 3f /i','model','tint')],i,skip_errors=True) for p in [self.main,self.shadow]])
        inst.write(self.I)
        if key in ('temple','landscape'):
            pos=np.frombuffer(v.read(),'f').reshape(-1,10)[:,:3]
            tri=np.frombuffer(i.read(),'u4').reshape(-1,3)
            bins=((pos[tri[:,0]]+160)//6).astype('i')
            code=bins@np.array([1,128,16384])
            sort=np.argsort(code);tri=tri[sort];code=code[sort]
            start=np.r_[0,np.flatnonzero(np.diff(code))+1]
            xyz=pos[tri]
            low=np.minimum.reduceat(xyz.min(1),start,axis=0)-.135
            high=np.maximum.reduceat(xyz.max(1),start,axis=0)+.135
            self.batches[key]=[np.column_stack(((high+low)/2,np.ones(len(low)))),(high-low)/2,3*start,3*len(tri)]
            i.write(tri.tobytes())
    def buf(n=4,d='f1',linear=False):
        t=c.texture(self.size,n,dtype=d);t.repeat_x=t.repeat_y=False
        if not linear:t.filter=gl.NEAREST,gl.NEAREST
        return t
    self.g,self.b,self.l,self.rgb=buf(d='f4'),buf(),buf(d='f2',linear=True),buf()
    self.fbo=c.framebuffer([self.g,self.b],c.depth_renderbuffer(self.size))
    self.lit=c.framebuffer([self.l]);self.out=c.framebuffer([self.rgb])
    shadow=3072 if w>=900 else 1024
    self.z=c.depth_texture((shadow,shadow));self.z.repeat_x=self.z.repeat_y=False;self.sh=c.framebuffer(depth_attachment=self.z)
    self.dyn=c.depth_texture((shadow,shadow));self.dyn.repeat_x=self.dyn.repeat_y=False
    self.dshadow=c.framebuffer(depth_attachment=self.dyn)
    self.fixed=None
    def texture(x):
        a=np.ascontiguousarray(np.clip(x*255,0,255).astype('uint8'))
        t=c.texture(a.shape[:2][::-1],a.shape[-1],a.tobytes());t.build_mipmaps();t.filter=gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR
        return t
    def rock(n):
        a=np.array(Image.open('assets/materials/'+n+'.webp').convert('RGB'))/255.
        if n.startswith('grass'):return texture(a)
        a=a.mean(axis=2);a=.5+.193*(a-a.mean())/a.std()
        y,x=np.gradient(gaussian_filter(a,.78))
        return texture(np.stack([a,.5-x*3,.5-y*3],2))
    rng=np.random.default_rng(926)
    cloud=sum(zoom(rng.normal(size=(i,i)),512/i,order=2,mode='grid-wrap',grid_mode=True)*(8/i)**.34 for i in (8,16,32,64,128,256,512))
    self.maps=[rock('cliff_side'),rock('rock_face_04'),rock('grass_ground'),texture(.5+cloud[:,:,None]*.109)]
    self.sun=norm(vec([.73,1.06,.53]))
 def draw(self,fi,j,poster=None):
    s=cuts[j][0];a,b=times[j:j+2];t=fi/fps
    def state(t):return frame(s,t,a/fps,b/fps,N/fps)
    cam,levels,stage=state(t)
    if poster is not None:cam=vec(poster);levels=(-2.,-2.,-9.)
    vp,basis,eye=matrices(cam,aspect=self.size[0]/self.size[1])
    prev=matrices(state(t-1/fps)[0])[0] if poster is None else vp
    work=stage=='work';section=int(stage=='section')
    center=vec([0,8,0]);width=55
    if work:center=vec([.65,29,-16]);width=5
    if s in ['sculpt','pillar','herdline','base','columns','aisle']:center=vec([0,10,0] if s in ["columns","pillar","aisle"] else [10,3,-9]);width=15
    sun=norm(vec([.41,1.18,.44])) if s in ["sculpt","base","herdline"] else self.sun
    light=matrices([*(center+122*sun),*center,45],width)[0]
    rig=self.rigs[fi]
    solids=['temple','landscape']
    if work:solids=['landscape','quarry']
    elif section:solids=['section','temple']
    elif levels[1]>-2:solids+=['quarry']
    if levels[2]>-5:solids+=['plug']
    for key,v in rig.items():self.gpu[key][0].write(vec(v))
    keys=solids+list(rig)
    self.ctx.enable(gl.DEPTH_TEST)
    clock=t-N/fps if s=='return' else t
    fixed=[key for key in solids if key in ('landscape','temple','slab')]
    signature=(tuple(fixed),light.tobytes())
    for k,p,fb,m in [(1,self.shadow,self.sh,light),(1,self.shadow,self.dshadow,light),(0,self.main,self.fbo,vp)]:
        if fb is self.sh and self.fixed==signature:continue
        if fb is self.sh:self.fixed=signature
        if fb is self.dshadow and self.last==s and not rig and levels==(-2.,-2.,-9.) and self.prevLight==levels:continue
        fb.use();fb.clear()
        p['VP'].write(m);p['levels'].value=levels;p['clock'].value=clock
        if not k:p['section'].value=section;p['eye'].value=tuple(eye)
        for key in keys:
            if k and (fb is self.sh)!=(key in fixed):continue
            vao=self.gpu[key][1][k]
            if key in self.batches:
                pts,r,starts,last=self.batches[key]
                planes=np.stack([m[:,3]+m[:,i]*sign for sign in [-1,1] for i in range(3)])
                keep=np.all(pts@planes.T+r@np.abs(planes[:,:3].T)>0,axis=1)
                ix=np.flatnonzero(np.diff(np.r_[False,keep,False]))
                for u,v in np.append(starts,last)[ix].reshape(-1,2):
                    vao.render(vertices=int(v-u),first=int(u))
            else:vao.render(instances=len(rig[key]) if key in rig else 1)
    self.ctx.disable(gl.DEPTH_TEST)
    self.last=s;self.prevLight=levels
    focus=float(np.linalg.norm(eye-cam[3:6]));ap=.0
    if s in ['chips','impact','iron','mark']:ap=.98
    if s in ['pillar','sculpt','crew','herdline','base','crown']:ap=.32
    for l,(p,vao) in enumerate(self.quads):
        (self.out if l else self.lit).use()
        textures=dict(pic=self.l,depth=self.g) if l else dict(normalTex=self.g,baseTex=self.b,depthMap=self.z,movingMap=self.dyn,cliff=self.maps[0],stone=self.maps[1],grass=self.maps[2],cloud=self.maps[3])
        for i,(name,tex) in enumerate(textures.items()):tex.use(i);p[name].value=i
        p['basis'].write(basis);p['eye'].value=tuple(eye);p['clock'].value=clock
        if l:p['oldVP'].write(prev)
        else:
            p['sun'].value=tuple(sun);p['lightProj'].write(light);p['size'].value=self.size
            p['section'].value=section;p['focus'].value=focus;p['aperture'].value=ap
            p['exposure'].value=1.29 if s in ['pillar','aisle','columns'] else 1.11 if s in ["base","sculpt","herdline"] else 1.29 if s in ["tilt","through"] else .89 if work else 1.
            p['dust'].value=.36 if work or s in ['pillar','sculpt','passage'] else .15 if s in ['aisle','columns','trench','carve'] else .072 if s in ['court','through','tilt','bridge'] else .0
        vao.render(vertices=3)
    return self.out.read(components=3,alignment=1)
def encode(path,w,rate,preview=False):
 return subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{round(w*16/9)}','-r',str(rate),'-i','-','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv','-pix_fmt','yuv420p','-c:v','libx264','-threads','2','-preset','veryfast','-crf','17' if preview else '13','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',str(path)],stdin=subprocess.PIPE)
def run(mode,args):
    w=int(os.getenv('WIDTH',dict(proof=360,preview=288).get(mode,1080)))
    engine=Engine(w);root=Path('renders');st=root/'stills';st.mkdir(exist_ok=True);fr=root/'frames';fr.mkdir(exist_ok=True)
    start=time.time()
    if mode=='stills':
        for ts in args:
            fi=min(N-1,round(float(ts)*fps));j=int(np.searchsorted(times,fi,side='right'))-1
            Image.frombytes('RGB',engine.size,engine.draw(fi,j)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(st/f't{ts}.png')
        return
    if mode=='preview':
        (root/'preview').mkdir(exist_ok=True)
        step=int(os.getenv('STEP','5'));enc=encode(root/'preview/raw.mp4',w,fps/step,True)
    paths=[]
    for j,(s,lo) in enumerate(cuts):
        a,b=times[j:j+2];path=fr/(s+'.mp4');paths.append(path)
        if mode=='proof':
            if args and s not in args:continue
            fi=(a+b)//2;img=Image.frombytes('RGB',engine.size,engine.draw(fi,j)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            img.save(st/f'{j:02d}_{s}.png')
        elif mode=='preview':
            for fi in range(a+(-a)%step,b,step):enc.stdin.write(engine.draw(fi,j))
        else:
            if path.exists() and not (mode=='redo' and s in args):continue
            enc=encode(fr/'work.mp4',w,fps)
            for fi in range(a,b):enc.stdin.write(engine.draw(fi,j))
            enc.stdin.close();assert not enc.wait()
            (fr/'work.mp4').replace(path)
        print(j,s,round(time.time()-start,2),flush=True)
    if mode=='preview':
        enc.stdin.close();assert not enc.wait()
    elif mode!='proof':
        (fr/'order.txt').write_text(''.join(f"file '{p.name}'\n" for p in paths))
        subprocess.run('ffmpeg -loglevel error -y -f concat -safe 0 -i renders/frames/order.txt -c copy renders/scene.mp4'.split(),check=True)
if __name__=='__main__':run(sys.argv[1],sys.argv[2:])
