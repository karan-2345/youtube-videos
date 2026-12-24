"""Rasterize the exact ASS on black and check every caption's ink bounds."""
import json,subprocess
from tools.subs import events
import numpy as np
from pathlib import Path
def check():
    cues=list(events(json.loads(Path('renders/cache/timings.json').read_text())))
    ticks=[(a+b)/2 for a,b,_,_ in cues]
    # One 1080x1920 frame per phrase with an exact presentation timestamp.
    expr='0'
    for i,t in reversed(list(enumerate(ticks))):expr=f'if(eq(N,{i}),{round(t*1000)},{expr})'
    filt="settb=1/1000,setpts='"+expr+"',subtitles=renders/final/kailasa_short.ass:fontsdir=assets/fonts,format=gray"
    p=subprocess.Popen(['ffmpeg','-v','error','-f','lavfi','-i',f'color=black:size=1080x1920:rate=1:duration={len(cues)}','-vf',filt,'-fps_mode','passthrough','-f','rawvideo','-'], stdout=subprocess.PIPE)
    boxes=[]
    for i in range(len(cues)):
        pix=np.frombuffer(p.stdout.read(1080*1920),np.uint8).reshape(1920,1080)
        y,x=np.where(pix>97)
        boxes.append([x.min(),y.min(),x.max(),y.max()])
    assert p.wait()==0
    a,b=np.min(boxes,axis=0)[:2]
    c,d=np.max(boxes,axis=0)[2:]
    print('All',len(boxes),'cues. Ink bounds',int(a),int(b),int(c),int(d))
    assert a>=52 and b>=1200 and c<=946 and d<=1510
if __name__=='__main__':check()
