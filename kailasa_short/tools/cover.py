"""Two separate lenses for the vertical cover and wide thumbnail."""
from tools.render_shots import Engine
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from pathlib import Path
import numpy as np
OUT=Path("renders/final")
def title(im,text,xy,size,fill='#FAF8F2',anchor='mm',track=0):
 font=ImageFont.truetype("assets/fonts/Gelasio-Bold.ttf",size)
 layer=Image.new("RGBA",im.size)
 dr=ImageDraw.Draw(layer)
 x,y=xy
 if track:
    x-=sum(font.getlength(i) for i in text)/2+track*(len(text)-1)/2
    for i in text:
        dr.text((x,y),i,fill,font,anchor='lm')
        x+=font.getlength(i)+track
 else:dr.text(xy,text,fill,font,anchor=anchor)
 shadow=layer.getchannel('A').filter(ImageFilter.GaussianBlur(max(3,size*.05)))
 im.paste('#1C1A18',(0,3,im.width,im.height+3),shadow)
 im.paste(layer,(0,0),layer)
def picture(w,h,lens,wide=False):
 eng=Engine(w,h)
 raw=eng.draw(64,0,lens)
 im=Image.frombytes('RGB',(w,h),raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
 y,x=np.mgrid[0:h,0:w]
 g=np.clip(1.03-(x/w*1.56 if wide else y/h*2.22),0,1)
 g=g*g*(3-2*g)
 a=np.array(im,dtype='f')*1.067-4
 a=a*(1-.93*g[:,:,None])+np.array([21.,16.,12.])*g[:,:,None]
 return Image.fromarray(a.clip(0,255).astype('uint8'))
def build():
 im=picture(1350,2400,[21,52,51,0,14,0,64]).resize((1080,1920),Image.Resampling.LANCZOS)
 title(im,"ELLORA  ·  INDIA",(540,292),34,"#E8E2D6",track=9)
 title(im,"Roof First",(540,425),174)
 d=ImageDraw.Draw(im);d.line((478,539,602,539),'#AD6548',6)
 im.save(OUT/'cover.png')
 im=picture(1920,1080,[32,42,46,-19,10,7,53],True).resize((1280,720),Image.Resampling.LANCZOS)
 title(im,"KAILASA TEMPLE",(292,172),28,'#E8E2D6',track=6)
 title(im,"Roof",(288,317),160)
 title(im,"First",(288,468),160)
 ImageDraw.Draw(im).line((224,586,352,586),'#AD6548',6)
 im.save(OUT/'thumbnail.jpg',quality=96,subsampling=0)
 return OUT/'cover.png'
if __name__=='__main__':print(build())
