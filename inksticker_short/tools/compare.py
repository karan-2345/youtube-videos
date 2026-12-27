"""
tools/compare.py -- the two versions side by side: frames of the first film above, the same moments of the second below, and one contact sheet of the second.
    python3 tools/refs.py renders/final/inksticker_short_v2.mp4 renders/v2_ref      # the frames (the first film's are in renders/v1/ref)
    python3 tools/compare.py [dir of the new frames] [output folder]                # -> before_after_1..4.jpg, contact_sheet_v2.jpg
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

R = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(R))
from tools.refs import T  # noqa: E402

NEW, OUT = Path(sys.argv[1] if len(sys.argv) > 1 else R / "renders/v2_ref"), Path(sys.argv[2] if len(sys.argv) > 2 else R / "renders/final/v2_review")
OLD, BG, INK, HOT = R / "renders/v1/ref", "#0C1A18", "#FFF6E8", "#FF8A4C"
F = lambda px, w="800ExtraBold": ImageFont.truetype(str(R / f"assets/fonts/BarlowSemiCondensed_{w}.ttf"), px)
SETS = {1: ("The hook and the desk", [0.0, 1.5, 5.2, 6.9, 9.3]), 2: ("The electronics", [12.2, 14.4, 18.2, 19.7, 23.6]),
        3: ("Inside the ink", [35.4, 39.6, 42.0, 49.2, 60.2]), 4: ("Nanometres, a switch and the cafe", [54.4, 58.2, 61.9, 65.2, 67.8])}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    w, h, g, top, side = 432, 768, 14, 96, 74
    for k, (name, ts) in SETS.items():
        im = Image.new("RGB", (side + len(ts) * (w + g) + g, top + 2 * (h + g) + 6), BG); d = ImageDraw.Draw(im)
        d.text((side + g, 26), name, font=F(44), fill=INK)
        for r, (folder, tag, col) in enumerate(((OLD, "Before", INK), (NEW, "After", HOT))):
            t = Image.new("L", (h, side)); ImageDraw.Draw(t).text((h // 2, side // 2), tag, font=F(44), fill=255, anchor="mm"); t = t.rotate(90, expand=True)
            im.paste(Image.new("RGB", t.size, col), (4, top + r * (h + g)), t)
            for i, x in enumerate(ts):
                im.paste(Image.open(folder / f"t{x:06.2f}.png").convert("RGB").resize((w, h), Image.LANCZOS), (side + g + i * (w + g), top + r * (h + g)))
        im.save(OUT / f"before_after_{k}.jpg", quality=92); print(f"  before_after_{k}.jpg {im.size}")
    c, w, g, L = 10, 288, 8, [t for t in T]; h = w * 16 // 9; rows = -(-len(L) // c)
    im = Image.new("RGB", (c * (w + g) + g, rows * (h + g) + g), BG); d = ImageDraw.Draw(im)
    for i, x in enumerate(L):
        X, Y = g + i % c * (w + g), g + i // c * (h + g); im.paste(Image.open(NEW / f"t{x:06.2f}.png").convert("RGB").resize((w, h), Image.LANCZOS), (X, Y))
        d.text((X + 10, Y + 8), f"{x:.1f} s", font=F(22, "600SemiBold"), fill=INK, stroke_width=2, stroke_fill=BG)
    im.save(OUT / "contact_sheet_v2.jpg", quality=92); print(f"  contact_sheet_v2.jpg {im.size}")


if __name__ == "__main__":
    main()
