#!/bin/bash
# tools/faces.sh out.png t...   the engineer's face at several times, cropped and laid side by side (two browsers, so a render can go on)
out=$1; shift; rm -f renders/test/face[0-9][0-9][0-9].[0-9][0-9].png; n=$#; k=$(( (n+1)/2 )); a=("$@")
for i in 0 1; do s=("${a[@]:$((i*k)):$k}"); [ ${#s[@]} -gt 0 ] && STILLS=renders/test PFX=face Q="${Q:-ss=0.6&mb=1}" node tools/capture.js stills "${s[@]}" 2>&1 | grep -i "error\|not\b" & done; wait
python3 - "$out" <<'P'
import sys,glob
from PIL import Image,ImageDraw
F=sorted(glob.glob('renders/test/face[0-9][0-9][0-9].[0-9][0-9].png')); n=len(F); c=min(n,6); r=(n+c-1)//c; W=Image.new('RGB',(c*400,r*400)); d=ImageDraw.Draw(W)
for i,f in enumerate(F):
    W.paste(Image.open(f).convert('RGB').crop((60,0,1020,960)).resize((394,394)),((i%c)*400,(i//c)*400)); d.text(((i%c)*400+6,(i//c)*400+4),f[-10:-4],fill='white')
W.save(sys.argv[1])
P
