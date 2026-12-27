"""
tools/textures.py -- the painted surfaces, made once (python3 tools/textures.py, ~20 s): assets/tex/
  stone.webp   honed limestone: clouds, faint veins, shells and pits (tiles) stone_h.webp  its height
  felt.webp    wool felt: R = light and dark of the fibres, G = height, B = clumps (tiles)
  plaster.webp limewash: R = brush clouds, G = fine grain (tiles)               barb.webp     a feather's barbs (alpha in A)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = Path(__file__).resolve().parents[1] / "assets" / "tex"
OUT.mkdir(parents=True, exist_ok=True)
R = np.random.default_rng(5)


def noise(n, sx, sy, seed):
    """tiling smooth noise, 0..1"""
    r = np.random.default_rng(seed).normal(size=(n, n)); a = gaussian_filter(r, (sy, sx), mode="wrap")
    a -= a.mean(); a /= a.std() * 2.2; return np.clip(a * .5 + .5, 0, 1)


def save(name, *ch, q=90):
    Image.fromarray((np.clip(np.stack(ch, -1), 0, 1) * 255).astype(np.uint8)).save(OUT / name, quality=q)


def stone(n=2048):
    """honed limestone: soft clouds, faint wandering veins, shell fragments and small round pits"""
    y, x = np.mgrid[0:n, 0:n].astype(float)
    wx, wy = (noise(n, 130, 130, 1) - .5) * 260, (noise(n, 130, 130, 2) - .5) * 260
    at = lambda a, k=1.: map_coordinates(a, [(y + wy * k) % n, (x + wx * k) % n], order=1, mode="wrap")
    cloud = .55 * at(noise(n, 190, 130, 3)) + .28 * at(noise(n, 60, 44, 4)) + .17 * noise(n, 17, 15, 5); cloud = np.clip((cloud - .5) * 1.9 + .5, 0, 1)
    vein = np.exp(-((at(noise(n, 210, 150, 6), 1.3) - .5) / .010) ** 2) * np.clip((noise(n, 120, 120, 7) - .35) * 2.4, 0, 1) + .6 * np.exp(-((at(noise(n, 110, 90, 12), 1.1) - .47) / .009) ** 2) * np.clip((noise(n, 100, 100, 13) - .45) * 2.4, 0, 1)
    fine, shell = noise(n, 1.1, 1.1, 8), np.clip((noise(n, 5, 4, 14) - .70) * 7, 0, 1) * np.clip((noise(n, 90, 90, 15) - .40) * 4, 0, 1)
    pits = np.clip((noise(n, 3.2, 3.0, 9) - .80) * 10, 0, 1) * np.clip((noise(n, 100, 100, 10) - .45) * 4, 0, 1) + .5 * np.clip((noise(n, 1.8, 1.8, 11) - .86) * 10, 0, 1); pits = np.clip(pits, 0, 1)
    lo, hi, ve, pi = (np.array(c) / 255. for c in ((188, 176, 160), (231, 223, 210), (176, 146, 120), (140, 124, 108)))
    c = lo + (hi - lo) * cloud[..., None]; c += (ve - c) * (.50 * np.clip(vein, 0, 1))[..., None]; c += (hi - c) * (.55 * shell)[..., None]; c *= (1 + (fine - .5) * .11)[..., None]; c += (pi - c) * pits[..., None] * .75
    save("stone.webp", c[..., 0], c[..., 1], c[..., 2]); h = np.clip(.62 + .10 * (cloud - .5) + .07 * (fine - .5) + .05 * shell - .5 * pits, 0, 1); save("stone_h.webp", h, h, h)


def felt(n=1024, N=15000):
    """fibres laid at random, each a wavy line over the ones before it, with a light side and a shadow"""
    S = 2; m = n * S; im = Image.new("L", (m, m), 70); hi = Image.new("L", (m, m), 30); d, e = ImageDraw.Draw(im), ImageDraw.Draw(hi)
    for i in range(N):
        a = R.uniform(0, 2 * np.pi); L = R.uniform(90, 330); k = R.normal(0, .010); p = R.uniform(0, m, 2); pts = []; w = R.uniform(.004, .02); ph = R.uniform(0, 6)
        for j in range(16):
            pts.append(tuple(p)); a += k * L / 16 + .16 * np.sin(j * .8 + ph) * w * 20; p = p + L / 16 * np.array([np.cos(a), np.sin(a)])
        u = i / N; v = int(70 + 150 * u * R.uniform(.55, 1.05) + R.uniform(-14, 14)); g = int(30 + 210 * u); wd = int(R.integers(3, 7))
        for ox in (-m, 0, m):
            for oy in (-m, 0, m):
                q = [(x + ox, y + oy) for x, y in pts]
                if max(x for x, _ in q) < 0 or min(x for x, _ in q) > m or max(y for _, y in q) < 0 or min(y for _, y in q) > m: continue
                d.line([(x + 2, y + 3) for x, y in q], fill=max(0, v - 62), width=wd + 1); d.line(q, fill=v, width=wd); e.line(q, fill=g, width=wd)
    f = lambda i: np.asarray(i.resize((n, n), Image.LANCZOS)).astype(float) / 255
    save("felt.webp", f(im), f(hi), noise(n, 46, 46, 22), q=92)


def plaster(n=1024):
    a = .5 * noise(n, 120, 60, 31) + .3 * noise(n, 34, 22, 32) + .2 * noise(n, 90, 7, 33); g = noise(n, 1.4, 1.4, 34)
    save("plaster.webp", np.clip((a - .5) * 2 + .5, 0, 1), g, noise(n, 8, 8, 35))


def barb(w=512, h=1400):
    """a feather, root at the bottom: a quill, barbs that sweep up and out, a few splits, down at the root"""
    S = 2; A = Image.new("L", (w * S, h * S), 0); C = Image.new("L", (w * S, h * S), 120); a, c = ImageDraw.Draw(A), ImageDraw.Draw(C)
    cx = w * S / 2; q = lambda v: cx + 26 * S * np.sin(v * 2.2)                                     # v: 0 root, 1 tip
    for side in (-1, 1):
        gap = 0
        for i in range(1500):
            v = .10 + .88 * i / 1500; W = (w * .46 * S) * np.sin(np.pi * min(1, (v - .04) * 1.02)) ** .55 * (1 if side > 0 else .86); gap = max(0, gap - .012)
            if R.random() < .006 and v > .2: gap = R.uniform(.04, .13)
            sw = .15 + .05 * np.sin(v * 9) + gap * .6; x0, y0 = q(v), (1 - v) * h * S; P = []
            down = v < .22; W2 = W * R.uniform(.9, 1.0) * (R.uniform(.5, 1.1) if down else 1)
            for j in range(12):
                s = j / 11; P.append((x0 + side * W2 * s, y0 - h * S * sw * s ** 1.5 * (.55 + .45 * (1 - v)) + (R.normal(0, 9) if down else 0)))
            a.line(P, fill=150 if down else 255, width=2 if down else 6); c.line(P, fill=int(110 + 70 * R.random() + 40 * np.sin(i * .02)), width=5)
    P = [(q(v), (1 - v) * h * S) for v in np.linspace(0, .97, 60)]
    for d_, col in ((a, 255), (c, 235)): d_.line(P, fill=col, width=9)
    al, co = (i.resize((w, h), Image.LANCZOS) for i in (A, C)); Image.merge("RGBA", (co, co, co, al)).save(OUT / "barb.webp", quality=90)


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(k) for k in (stone, felt, plaster, barb)]: f.result()
    print(*(f"{p.name} {p.stat().st_size // 1024} KB" for p in sorted(OUT.glob("*"))), sep="\n")
