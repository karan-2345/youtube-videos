"""
tools/map.py -- the round map on the cartel's table: the world seen from Geneva (azimuthal, with the distance squeezed by a square root,
so Europe is large enough to read and Tokyo still fits). Coast lines from Natural Earth (npm world-atlas, public domain).
    python3 tools/map.py <world-atlas/package dir>   -> assets/map/table.webp, assets/map/cities.json
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
S, SS = 2048, 2
N = S * SS
GEN = np.radians([46.204, 6.143])
DMAX = 17500.0
CITY = {"GENEVA": (46.204, 6.143), "BERLIN": (52.52, 13.405), "EINDHOVEN": (51.44, 5.47), "PARIS": (48.857, 2.352), "LONDON": (51.507, -0.128), "BUDAPEST": (47.498, 19.04), "NEW YORK": (40.713, -74.006), "TOKYO": (35.68, 139.69)}


def proj(lat, lon):
    la, lo = np.radians(lat), np.radians(lon)
    c = np.sin(GEN[0]) * np.sin(la) + np.cos(GEN[0]) * np.cos(la) * np.cos(lo - GEN[1])
    d = np.arccos(np.clip(c, -1, 1)) * 6371
    az = np.arctan2(np.sin(lo - GEN[1]) * np.cos(la), np.cos(GEN[0]) * np.sin(la) - np.sin(GEN[0]) * np.cos(la) * np.cos(lo - GEN[1]))
    r = np.sqrt(np.clip(d / DMAX, 0, 1.3))
    return r * np.sin(az), r * np.cos(az), d


def arcs(topo):
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    out = []
    for a in topo["arcs"]:
        p = np.cumsum(np.array(a, float), axis=0)
        out.append(np.stack([p[:, 0] * sx + tx, p[:, 1] * sy + ty], 1))
    return out


def rings(topo, A, name):
    for g in topo["objects"][name]["geometries"]:
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]] if g["type"] == "Polygon" else []
        for poly in polys:
            for ring in poly:
                pts = np.concatenate([A[i] if i >= 0 else A[~i][::-1] for i in ring])
                yield pts


def px(x, y):
    return N / 2 + x * N * 0.485, N / 2 - y * N * 0.485


def main(d):
    topo = json.loads((Path(d) / "land-50m.json").read_text())
    ctry = json.loads((Path(d) / "countries-50m.json").read_text())
    land = Image.new("L", (N, N), 0)
    dr = ImageDraw.Draw(land)
    line = Image.new("L", (N, N), 0)
    dl = ImageDraw.Draw(line)
    for pts in rings(topo, arcs(topo), "land"):
        # follow long edges closely, so straight map edges bend the way the projection does
        q = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            k = 1 if abs(b[0] - a[0]) > 180 else int(np.clip(np.hypot(*(b - a)) / 0.5, 1, 400))   # an edge across the date line is one point, not a way round the pole
            q += [a + (b - a) * (i + 1) / k for i in range(k)]
        q = np.array(q)
        x, y, dist = proj(q[:, 1], q[:, 0])
        if dist.max() > 19000:                                        # Antarctica's rim runs through the far side: leave it out
            continue
        X, Y = px(x, y)
        P = list(zip(X.tolist(), Y.tolist()))
        dr.polygon(P, fill=255)
        dl.line(P + P[:1], fill=255, width=4 * SS // 2, joint="curve")
    bord = Image.new("L", (N, N), 0)
    db = ImageDraw.Draw(bord)
    for a in arcs(ctry):
        x, y, dist = proj(a[:, 1], a[:, 0])
        if dist.max() < 17000:
            X, Y = px(x, y)
            db.line(list(zip(X.tolist(), Y.tolist())), fill=255, width=SS)
    dn = lambda im: np.asarray(im.resize((S, S), Image.LANCZOS), float) / 255
    L, C, B = dn(land), dn(line), dn(bord)
    soft = np.asarray(land.resize((S, S)).filter(ImageFilter.GaussianBlur(14)), float) / 255
    rng = np.random.default_rng(4)
    grain = np.asarray(Image.fromarray((rng.random((S, S)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), float) / 255 - 0.5
    blot = np.asarray(Image.fromarray((rng.random((48, 48)) * 255).astype(np.uint8)).resize((S, S), Image.BICUBIC), float) / 255 - 0.5
    sea, ld, ink = np.array([92, 7, 14.0]), np.array([214, 200, 192.0]), np.array([36, 2, 5.0])
    im = sea * (1 - 0.35 * soft[..., None]) * (1 - L[..., None]) + ld * L[..., None]
    im = im * (1 - 0.55 * (B * L)[..., None]) + np.array([130, 60, 58]) * 0.55 * (B * L)[..., None]
    im = im * (1 - 0.8 * C[..., None]) + ink * 0.8 * C[..., None]
    im *= (1 + 0.35 * grain + 0.14 * blot)[..., None]
    yy, xx = np.mgrid[0:S, 0:S]
    r = np.hypot(xx - S / 2, yy - S / 2) / (S * 0.485)
    for km in (500, 1000, 2500, 5000, 10000, 15000):                   # distance rings
        k = np.exp(-(((r - np.sqrt(km / DMAX)) * S * 0.485 / 1.1) ** 2)) * 0.30
        im = im * (1 - k[..., None]) + np.array([240, 210, 205]) * k[..., None]
    img = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
    d2 = ImageDraw.Draw(img)
    f = ImageFont.truetype(str(ROOT / "assets/fonts/Gelasio-Bold.ttf"), 38)
    cities = {}
    off = {"GENEVA": (0, 46), "BERLIN": (74, -22), "EINDHOVEN": (-60, -46), "PARIS": (-84, 16), "LONDON": (-100, 4), "BUDAPEST": (110, 14), "NEW YORK": (0, 52), "TOKYO": (-30, 50)}
    for n, (la, lo) in CITY.items():
        x, y, _ = proj(la, lo)
        cities[n] = [float(x), float(y)]
        cx, cy = S / 2 + x * S * 0.485, S / 2 - y * S * 0.485
        d2.text((cx + off[n][0], cy + off[n][1]), n, font=f, fill=(255, 250, 247), anchor="mm", stroke_width=6, stroke_fill=(70, 4, 10))
    (ROOT / "assets/map").mkdir(exist_ok=True)
    img.save(ROOT / "assets/map/table.webp", quality=90)
    (ROOT / "assets/map/cities.json").write_text(json.dumps(cities, indent=1))
    print({k: [round(v, 3) for v in c] for k, c in cities.items()})


main(sys.argv[1])
