"""Contact sheets from decoded video, plus actual size proof crops."""
import glob,sys,subprocess,json,os,math
from PIL import Image,ImageDraw
import numpy as np
from pathlib import Path
P=Path('renders/check');P.mkdir(parents=True,exist_ok=True)
d=json.load(open('renders/cache/scene.json'))
shots=d['shots']['cuts']
def sheet(images,name,n=6):
 w,h=images[0].size
 out=Image.new("RGB",((w+2)*n,(h+2)*math.ceil(len(images)/n)))
 for i,img in enumerate(images):out.paste(img,(i%n*(w+2),i//n*(h+2)))
 out.save(P/(name+'.jpg'),quality=87)
def review(fn,fps,w,pre):
 h=int(w*16/9)
 cmd=['ffmpeg','-loglevel','error','-i',fn,'-vf',f'fps={fps},scale={w}:{h}:flags=area','-an','-pix_fmt','rgb24','-f','rawvideo','-']
 p=subprocess.Popen(cmd,stdout=subprocess.PIPE);pics=[]
 while True:
    b=p.stdout.read(w*h*3)
    if not b:break
    pics.append(Image.frombytes('RGB',(w,h),b))
 assert p.wait()==0
 for i in range(0,len(pics),30):sheet(pics[i:i+30],pre+str(i//30))
 return pics
if __name__=='__main__':
 if sys.argv[1]=='proof':
    ims=[Image.open(p) for p in sorted(glob.glob('renders/stills/[0-9][0-9]_*.png'))]
    for i in [0,14]:sheet([im.crop((396,776,684,1116)) for im in ims[i:i+14]],'detail'+str(i),5)
    sheet([im.resize((180,320)) for im in ims],'proof',7)
 elif sys.argv[1]=='preview':
    subprocess.run('ffmpeg -loglevel error -y -i renders/preview/raw.mp4 -i renders/final/stems/master.wav -vf subtitles=renders/final/kailasa_short.ass:fontsdir=assets/fonts -c:v libx264 -crf 13 -pix_fmt yuv420p -c:a aac -b:a 192k renders/preview/preview.mp4'.split(),check=True)
    pics=review('renders/preview/preview.mp4',6,144,'motion')
    picks=[]
    for i,(s,a) in enumerate(shots):
        b=shots[i+1][1] if i+1<len(shots) else d['duration']
        for f in [.12,.53,.87]:picks.append(pics[round((a+f*(b-a))*6)])
    for i in [0,42]:sheet(picks[i:i+42],'sequence'+str(i),6)
 else:review('renders/final/kailasa_short.mp4',1,207,'final')
