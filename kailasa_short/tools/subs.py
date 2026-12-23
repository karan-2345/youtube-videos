"""The SRT and both layers of the burn use the same phrase boundaries."""
from config.narration import LINES
from config import style
from PIL import ImageFont
def events(timing):
 font='assets/fonts/Gelasio-Bold.ttf'
 for key,line in LINES:
    ws=[w for s in timing['beats'][key]['sentences'] for w in s['words']]
    i=0
    for part in line.split('|'):
        words=part.replace('/',' ').split()
        k=i+len(words)
        assert words==[w[0] for w in ws[i:k]],(words,ws[i:k])
        lines=part.split('/')
        assert len(lines)<=2
        size=81
        while max(ImageFont.truetype(font,size).getlength(l) for l in lines)>837:size-=1
        end=ws[k][1] if k<len(ws) else ws[-1][2]+.16
        yield ws[i][1],end,lines,size
        i=k
    assert i==len(ws)
