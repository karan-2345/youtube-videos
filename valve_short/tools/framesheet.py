"""tools/framesheet.py -- contact sheets of the preview's frames, straight from renders/preview/f (works while it is still rendering).
    python3 tools/framesheet.py out.png t0 t1 [every_s=0.3] [width=150] [cols=15]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parents[1] / "renders/preview/f"
out, t0, t1 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
ev, w, cols = float(sys.argv[4]) if len(sys.argv) > 4 else .3, int(sys.argv[5]) if len(sys.argv) > 5 else 150, int(sys.argv[6]) if len(sys.argv) > 6 else 15
T = [round((t0 + i * ev) * 10) / 10 for i in range(int((t1 - t0) / ev + 1e-6) + 1)]
F = [(t, R / f"p{t:06.2f}.png") for t in T]; F = [(t, f) for t, f in F if f.exists()]
h = w * 16 // 9; S = Image.new("RGB", (cols * w, -(-len(F) // cols) * h)); d = ImageDraw.Draw(S)
for i, (t, f) in enumerate(F):
    x, y = i % cols * w, i // cols * h; S.paste(Image.open(f).convert("RGB").resize((w - 2, h - 2)), (x, y)); d.text((x + 3, y + h - 14), f"{t:.1f}", fill="white")
S.save(out); print(out, len(F))
