"""
tools/mapart.py -- the antique parchment map on the smith's bench: India to Persia and Syria (lon 30-85 E, lat 5-40 N),
equirectangular, real coastlines (world-atlas land-50m, Natural Earth, public domain / ISC). Engraving style: ink
coast, ripple lines in the sea, hatching inland, mountain marks, serif-italic labels, a compass rose and a double
border. Writes assets/map.png.   python3 -m tools.mapart
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
LON0, LON1, LAT0, LAT1 = 30.0, 85.0, 5.0, 40.0
W, H = 2048, int(2048 * (LAT1 - LAT0) / (LON1 - LON0))
SS = 2
INK = (58, 36, 18)
SERIF_I = "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf"
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
SERIF_B = "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"


def xy(lon, lat, s=1):
    return ((lon - LON0) / (LON1 - LON0) * W * s, (LAT1 - lat) / (LAT1 - LAT0) * H * s)


def land_mask():
    topo = json.loads((ROOT / "assets" / "land-50m.json").read_text())
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in arc:
            x += dx; y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    img = Image.new("L", (W * SS, H * SS), 0)
    d = ImageDraw.Draw(img)
    for g in topo["objects"]["land"]["geometries"]:
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        for poly in polys:
            for k, r in enumerate(poly):
                pts = []
                for i in r:
                    a = arcs[i] if i >= 0 else arcs[~i][::-1]
                    pts.extend(a if not pts else a[1:])
                if not pts:
                    continue
                lons = [p[0] for p in pts]; lats = [p[1] for p in pts]
                if max(lons) < LON0 - 5 or min(lons) > LON1 + 5 or max(lats) < LAT0 - 5 or min(lats) > LAT1 + 5:
                    continue
                d.polygon([xy(lo, la, SS) for lo, la in pts], fill=255 if k == 0 else 0)
    return img.resize((W, H), Image.LANCZOS)


def main():
    rng = np.random.default_rng(7)
    m = np.asarray(land_mask(), np.float32) / 255.0
    # parchment
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    def noise(scale, seed):
        r = np.random.default_rng(seed).random((int(H / scale) + 2, int(W / scale) + 2)).astype(np.float32)
        im = Image.fromarray((r * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        return np.asarray(im, np.float32) / 255.0
    n = 0.5 * noise(60, 1) + 0.3 * noise(18, 2) + 0.2 * noise(4, 3)
    base = np.array([214, 192, 150], np.float32)
    par = base[None, None, :] * (0.86 + 0.22 * n[..., None])
    vign = ((xx / W - 0.5) ** 2 + (yy / H - 0.5) ** 2 * 1.6)
    par *= (1.0 - 0.55 * np.clip(vign, 0, 1)[..., None])
    stains = np.clip(noise(140, 9) - 0.62, 0, 1) * 1.6
    par *= (1.0 - 0.35 * stains[..., None])
    from scipy.ndimage import distance_transform_edt
    land = m > 0.5
    dsea = distance_transform_edt(~land)          # px from the coast, in the sea
    dland = distance_transform_edt(land)          # px from the coast, inland
    sea = np.clip(1 - m, 0, 1)
    img = par.copy()
    # hand-coloured wash: pale green-blue sea, darker near the coast; ochre band along the land's edge
    seaTint = np.array([132, 150, 128], np.float32)
    ws = sea * (0.30 + 0.22 * np.exp(-dsea / 60.0))
    img = img * (1 - ws[..., None]) + seaTint * ws[..., None]
    band = np.clip(1 - dland / 26.0, 0, 1) * m
    img = img * (1 - 0.22 * band[..., None]) + np.array([176, 120, 60], np.float32) * 0.22 * band[..., None]
    # engraved ripple lines in the sea, parallel to the coast, fading out to sea
    rip = np.abs(((dsea + 3.5) % 13.0) - 6.5)
    ripple = np.clip(1.2 - rip, 0, 1) * np.clip(1 - dsea / 95.0, 0, 1) * (dsea > 4)
    img = img * (1 - 0.55 * ripple[..., None]) + np.array(INK, np.float32) * 0.55 * ripple[..., None]
    # hatching just inside the coast
    hatch = (np.sin((xx + yy) * 0.62) > 0.55).astype(np.float32) * m * np.clip(1 - dland / 22.0, 0, 1) * 0.45
    img = img * (1 - hatch[..., None]) + np.array(INK, np.float32) * hatch[..., None]
    coast = np.clip(1.9 - (dsea + dland) * 0.8, 0, 1)
    img = img * (1 - 0.92 * coast[..., None]) + np.array(INK, np.float32) * 0.92 * coast[..., None]
    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(out)
    # mountains: little hatched peaks along the ranges
    def peak(x, y, s):
        d.line([(x - s, y), (x, y - s * 1.3), (x + s, y)], fill=INK, width=3)
        for k in range(1, 4):
            d.line([(x + s * k / 4 * 0.9, y - s * 1.3 * (1 - k / 4)), (x + s * k / 4 * 0.9 + s * 0.25, y)], fill=INK, width=1)
    ranges = [[(46, 35), (48, 33.5), (50, 32), (52, 30.5), (54, 29), (56, 28.2)],          # Zagros
              [(73, 35.5), (76, 34.5), (79, 32.5), (81, 31), (83, 29.8)],                    # Himalaya
              [(73.8, 18), (74.4, 15.5), (75.2, 13), (76.2, 11), (77, 9.5)],                 # Western Ghats
              [(36.6, 34.2), (36.3, 33.2), (35.9, 32.2)],                                    # Lebanon
              [(58, 36.5), (54, 36.2), (51, 36.0)]]                                          # Alborz
    for r in ranges:
        for i in range(len(r) - 1):
            for k in range(3):
                lo = r[i][0] + (r[i + 1][0] - r[i][0]) * k / 3; la = r[i][1] + (r[i + 1][1] - r[i][1]) * k / 3
                x, y = xy(lo, la); peak(x + rng.normal(0, 6), y + rng.normal(0, 6), 14 + rng.random() * 6)
    def label(text, lon, lat, size, font=SERIF_I, spacing=0, fill=INK, anchor="mm"):
        f = ImageFont.truetype(font, size)
        x, y = xy(lon, lat)
        if spacing:
            text = (" " * spacing).join(text)
        d.text((x, y), text, font=f, fill=fill, anchor=anchor)
    label("INDIA", 78.5, 22.5, 86, SERIF, spacing=1)
    label("PERSIA", 57.8, 33.2, 74, SERIF, spacing=1)
    label("ARABIA", 45.0, 23.0, 70, SERIF, spacing=1)
    label("SYRIA", 38.6, 35.6, 50, SERIF, spacing=1)
    label("Arabian Sea", 63.5, 15.0, 60)
    label("Red Sea", 38.2, 20.6, 34)
    label("Persian Gulf", 50.6, 27.9, 32)
    for name, lo, la, dx, dy in [("Damascus", 36.3, 33.5, 0, 40), ("Isfahan", 51.7, 32.65, 0, 40), ("Golconda", 78.4, 17.4, 0, -38),
                                 ("Hormuz", 56.3, 27.1, 95, 38)]:
        x, y = xy(lo, la)
        d.ellipse([x - 9, y - 9, x + 9, y + 9], outline=INK, width=3); d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=INK)
        d.text((x + dx, y + dy), name, font=ImageFont.truetype(SERIF_I, 40), fill=INK, anchor="mm")
    # compass rose (lower left, in the sea)
    cx, cy = xy(36.5, 9.5)
    for k in range(16):
        a = k * math.pi / 8; L = 120 if k % 4 == 0 else (80 if k % 2 == 0 else 50)
        x1, y1 = cx + math.sin(a) * L, cy - math.cos(a) * L
        l, r = a - 0.12, a + 0.12
        d.polygon([(cx, cy), (cx + math.sin(l) * L * 0.22, cy - math.cos(l) * L * 0.22), (x1, y1)], fill=INK)
        d.polygon([(cx, cy), (cx + math.sin(r) * L * 0.22, cy - math.cos(r) * L * 0.22), (x1, y1)], outline=INK)
    d.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], outline=INK, width=3)
    d.text((cx, cy - 150), "N", font=ImageFont.truetype(SERIF_B, 54), fill=INK, anchor="mm")
    # border
    for k, wd in [(18, 6), (34, 2)]:
        d.rectangle([k, k, W - k, H - k], outline=INK, width=wd)
    # a fold crease
    out = out.filter(ImageFilter.GaussianBlur(0.6))
    a = np.asarray(out, np.float32)
    crease = np.exp(-((xx - W * 0.5) / 5) ** 2) * 0.12 + np.exp(-((yy - H * 0.5) / 5) ** 2) * 0.08
    a *= (1 - crease[..., None])
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(ROOT / "assets" / "map.png")
    print("assets/map.png", W, H)


if __name__ == "__main__":
    main()
