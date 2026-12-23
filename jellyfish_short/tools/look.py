"""tools/look.py -- a contact sheet from any stills:  python3 tools/look.py out.png scale file1.png file2.png ...  (CROP=x,y,w,h crops first)"""
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw

out, s, files = sys.argv[1], float(sys.argv[2]), sys.argv[3:]
crop = [int(v) for v in os.environ["CROP"].split(",")] if os.environ.get("CROP") else None
ims = []
for f in files:
    im = Image.open(f).convert("RGB")
    if crop:
        im = im.crop((crop[0], crop[1], crop[0] + crop[2], crop[1] + crop[3]))
    ims.append(im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS))
cols = int(os.environ.get("COLS", len(ims)))
w, h = ims[0].size
sheet = Image.new("RGB", (cols * (w + 6), -(-len(ims) // cols) * (h + 22)), "white")
for i, im in enumerate(ims):
    x, y = i % cols * (w + 6), i // cols * (h + 22)
    sheet.paste(im, (x, y + 20))
    ImageDraw.Draw(sheet).text((x + 3, y + 4), Path(files[i]).stem, fill="black")
sheet.save(out)
