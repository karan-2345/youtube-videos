"""tools/psheet.py -- lay out the quick preview's frames as a contact sheet while it is still rendering.
    python3 tools/psheet.py out.png t0 t1 step [columns] [width]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
out, t0, t1, st = sys.argv[1], *map(float, sys.argv[2:5]); cols = int(sys.argv[5]) if len(sys.argv) > 5 else 12; w = int(sys.argv[6]) if len(sys.argv) > 6 else 164
F = sorted((Path(__file__).resolve().parents[1] / "renders/preview/f").glob("p*.png")); T = [float(f.stem[1:]) for f in F]; ims = []; t = t0
while t < t1:
    i = min(range(len(T)), key=lambda k: abs(T[k] - t)); im = Image.open(F[i]).convert("RGB"); im = im.resize((w, w * im.height // im.width)); ImageDraw.Draw(im).text((4, 4), f"{T[i]:.1f}", fill="white"); ims.append(im); t += st
h = ims[0].height; S = Image.new("RGB", (cols * (w + 3), -(-len(ims) // cols) * (h + 3)))
for k, im in enumerate(ims): S.paste(im, ((k % cols) * (w + 3), (k // cols) * (h + 3)))
S.save(out)
