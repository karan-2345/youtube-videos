"""
tools/picture.py -- everything the e-paper shows, one bit a pixel, as a real tag gets it.  python3 -m tools.picture -> assets/img/
  kite.png       the hook's picture: a paper-kite butterfly over dark leaves, 320 x 416, dithered (kite_hi.png: the same in greys, for the phone)
  coffee.png, sale.png, tea.png   the product label: a price, a new price, a new product, 320 x 416
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "img"
W, H, K = 320, 416, 6                                    # the panel, and how much finer it is drawn
FONT = str(ROOT / "assets/fonts/Gelasio-Bold.ttf")


def spline(P, n=60, closed=False):
    P = np.asarray(P, float); m = len(P); out = []
    for i in range(m if closed else m - 1):
        g = lambda k: P[k % m] if closed else P[min(m - 1, max(0, k))]
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        u = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3))
    return np.concatenate(out + ([] if closed else [P[-1:]]))


class Pic:
    """draws in panel pixels, y down, with everything K times finer"""
    def __init__(self, bg=255):
        self.im = Image.new("L", (W * K, H * K), bg); self.d = ImageDraw.Draw(self.im)

    def poly(self, P, v): self.d.polygon([tuple(q) for q in np.asarray(P) * K], fill=v)

    def stroke(self, P, w0, w1, v):
        P = np.asarray(P) * K
        for i, (a, b) in enumerate(zip(P, P[1:])):
            w = (w0 + (w1 - w0) * i / len(P)) * K / 2; n = max(1, int(np.hypot(*(b - a)) / max(w * .4, 1)))
            for u in range(n + 1):
                x, y = a + (b - a) * u / n; self.d.ellipse((x - w, y - w, x + w, y + w), fill=v)

    def dot(self, x, y, rx, ry, v, rot=0.):
        a = np.linspace(0, 2 * np.pi, 40); c, s = np.cos(rot), np.sin(rot); p = np.stack([rx * np.cos(a), ry * np.sin(a)], 1); self.poly(np.stack([x + p[:, 0] * c - p[:, 1] * s, y + p[:, 0] * s + p[:, 1] * c], 1), v)

    def text(self, s, x, y, px, v=0, anchor="mm", sp=0):
        f = ImageFont.truetype(FONT, int(px * K))
        if not sp:
            self.d.text((x * K, y * K), s, font=f, fill=v, anchor=anchor, features=["lnum"]); return
        w = [self.d.textlength(c, font=f) + sp * K for c in s]; X = x * K - (sum(w) - sp * K) / 2
        for c, q in zip(s, w):
            self.d.text((X, y * K), c, font=f, fill=v, anchor="lm"); X += q

    def grey(self): return np.asarray(self.im.resize((W, H), Image.BOX), float) / 255


def blue(n=64, seed=3):
    """a blue-noise threshold tile (void and cluster by repeated filtering): dither without worms or a grid"""
    r = np.random.default_rng(seed); x = r.random((n, n))
    for _ in range(60):
        h = x - gaussian_filter(x, 1.5, mode="wrap"); x = np.argsort(np.argsort(h.ravel())).reshape(n, n) / (n * n)
    return (x + .5 / (n * n))


BN = blue()


def dither(g, amount=1.):
    t = np.tile(BN, (H // 64 + 1, W // 64 + 1))[:H, :W]
    return (g > .5 + (t - .5) * amount).astype(np.uint8) * 255


def leaf(p, x, y, L, w, ang, v, rib, seed=0):
    """a pointed leaf with a midrib and side veins"""
    u = np.linspace(0, 1, 50); prof = np.sin(np.pi * u ** .8) ** .9 * w; bend = .16 * L * np.sin(np.pi * u) * (1 if seed % 2 else -1)
    c, s = np.cos(ang), np.sin(ang); T = lambda a, b: np.stack([x + a * c - b * s, y + a * s + b * c], 1)
    p.poly(np.concatenate([T(u * L, bend + prof), T(u * L, bend - prof)[::-1]]), v)
    for k in np.linspace(.1, .86, 9):
        i = int(k * 49)
        for sg in (1, -1):
            q = np.linspace(0, 1, 8); p.stroke(T(u[i] * L + q * .15 * L, bend[i] + sg * q * prof[min(49, i + 7)] * .92), 1.5, .7, rib)
    p.stroke(T(u * L, bend), 2.6, .9, rib)


FORE = [(6, -10), (30, -46), (66, -82), (104, -108), (134, -116), (147, -102), (143, -76), (130, -48), (112, -22), (86, -6), (50, 2), (16, 4)]
HIND = [(8, 0), (44, 2), (84, -2), (112, 14), (122, 42), (112, 74), (88, 98), (62, 104), (42, 86), (28, 54), (14, 24)]


def wing(p, sx, cx, cy, sc):
    T = lambda P: np.stack([cx + sx * np.asarray(P, float)[:, 0] * sc, cy + np.asarray(P, float)[:, 1] * sc], 1)
    ink, paper = 8, 252
    for O, root, tips, cell in (
        (HIND, (10, 6), [(112, 14), (120, 34), (118, 58), (108, 80), (90, 97), (68, 104), (48, 92)], [(12, 8), (48, 14), (62, 32), (56, 48), (32, 34)]),
        (FORE, (8, -8), [(118, -113), (140, -112), (147, -94), (141, -70), (130, -48), (114, -25), (92, -8)], [(12, -10), (52, -56), (76, -72), (84, -58), (72, -36), (34, -12)])):
        S = spline(O, 24, True); p.poly(T(S), paper)
        # veins fan out from the end of the cell; a black border with white spots; black drops between the veins
        C = spline(cell, 16, True); hub = np.asarray(cell[2:5], float)
        lines = []
        for i, q in enumerate(tips):
            h = hub[min(2, i * 3 // len(tips))]; q = np.asarray(q, float); mid = (h + q) / 2 + np.array([q[1] - h[1], h[0] - q[0]]) * .05 * (1 if i < 3 else -1); V = spline([h, mid, q], 14); lines.append(V); p.stroke(T(V), 1.7 * sc, 2.8 * sc, ink)
        p.stroke(T(np.concatenate([C, C[:1]])), 2.0 * sc, 2.0 * sc, ink)
        p.stroke(T(np.concatenate([S, S[:1]])), 5.2 * sc, 5.2 * sc, ink)
        for a, b in zip(lines, lines[1:]):
            m, n = (a[-1] + b[-1]) / 2, (a[0] + b[0]) / 2; ax = m - n; L = np.hypot(*ax); e = ax / L; r = np.arctan2(e[1] * 1., e[0] * sx); w = np.hypot(*(a[-1] - b[-1])) * .5
            q = n + ax * .97; p.dot(*T([q])[0], 9.5 * sc, w * .98 * sc, ink, r); q = n + ax * .985; p.dot(*T([q])[0], 3.0 * sc, w * .44 * sc, paper, r)
            q = n + ax * .62; p.dot(*T([q])[0], 8.6 * sc, w * .46 * sc, ink, r); q = n + ax * .30; p.dot(*T([q])[0], 5.0 * sc, w * .22 * sc, ink, r) if L > 40 else None
        c = np.mean(cell, 0); p.dot(*T([c + (10, 0)])[0], 8 * sc, 4.4 * sc, ink, sx * (-.8 if O is FORE else .4)); p.stroke(T([root, c]), 1.6 * sc, .8 * sc, ink)


def kite():
    p = Pic(12); r = np.random.default_rng(5)
    for i, (x, y, L, w, a, v) in enumerate([(-24, 96, 190, 34, -.62, 62), (344, 60, 200, 36, 2.55, 54), (-20, 250, 170, 32, .30, 48), (346, 236, 190, 34, 2.92, 58), (30, 440, 210, 38, -1.05, 74), (300, 446, 210, 38, -2.12, 66), (160, 452, 150, 30, -1.52, 92), (96, -24, 150, 30, 1.25, 44), (236, -26, 140, 28, 1.85, 50)]):
        leaf(p, x, y, L, w, a, int(v * 1.5 + 10), 235, i)
    a = np.asarray(p.im, float); yy, xx = np.mgrid[0:H * K, 0:W * K] / K; d = np.sqrt(((xx - 160) / 150) ** 2 + ((yy - 205) / 190) ** 2)
    a = gaussian_filter(a, 2.) * np.clip(.30 + .72 * d, 0, 1.1); p.im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); p.d = ImageDraw.Draw(p.im)
    cx, cy, sc = 160, 206, 1.0
    for sx in (1, -1): wing(p, sx, cx, cy, sc)
    for sx in (1, -1):                                   # feelers
        q = spline([(cx + sx * 2, cy - 34), (cx + sx * 12, cy - 66), (cx + sx * 30, cy - 98)], 20); p.stroke(q, 3.4, 3.0, 12); p.stroke(q, 1.6, 1.4, 240); p.dot(*q[-1], 4.4, 3.0, 240, -1.0 * sx)
    for y, rx, ry in ((-31, 6.6, 6.4), (-14, 9.2, 14), (30, 6.8, 40)):
        p.dot(cx, cy + y, rx + 2, ry + 2, 250); p.dot(cx, cy + y, rx, ry, 10)
    for y in np.linspace(4, 62, 9): p.stroke([(cx - 5.4 + (y - 4) * .03, cy + y), (cx + 5.4 - (y - 4) * .03, cy + y)], 1.5, 1.5, 236)
    for sx in (1, -1): p.dot(cx + sx * 3.8, cy - 20, 2.0, 2.6, 240); p.dot(cx + sx * 4.4, cy - 9, 1.8, 2.6, 240); p.dot(cx + sx * 3.4, cy - 32, 1.4, 1.6, 240)
    return p


def bean(p, x, y, s, a, v=0):
    p.dot(x, y, 30 * s, 20 * s, v, a); c, sn = np.cos(a), np.sin(a); q = np.linspace(-1, 1, 30); X, Y = q * 28 * s, np.sin(q * np.pi) * 5.5 * s; p.stroke(np.stack([x + X * c - Y * sn, y + X * sn + Y * c], 1), 3.4 * s, 3.4 * s, 255)


def bars(p, x, y, w, h, seed):
    r = np.random.default_rng(seed); q = x
    while q < x + w - 3: b = r.integers(1, 4); p.poly([(q, y), (q + b, y), (q + b, y + h), (q, y + h)], 0); q += b + r.integers(1, 4)


def label(name, sub, price, art, sale=False):
    """name, price, drawing, bar code: the price sits high, so a phone that touches the lower edge leaves it in sight"""
    p = Pic(255); p.text(name, 160, 42, 58, sp=3); p.poly([(28, 76), (292, 76), (292, 79), (28, 79)], 0)
    if sale: p.poly([(0, 90), (W, 90), (W, 196), (0, 196)], 0)
    p.text(price, 160, 144, 96, 255 if sale else 0)
    if art == "bean":
        for x, y, s, a in ((112, 264, 1.15, -.5), (190, 246, 1.15, .75), (170, 300, 1.15, .05)): bean(p, x, y, s, a)
    else:
        leaf(p, 160, 318, 104, 18, -1.57, 0, 255, 0); leaf(p, 158, 320, 92, 17, -2.35, 0, 255, 1); leaf(p, 162, 320, 92, 17, -.79, 0, 255, 0); p.stroke([(160, 308), (160, 330)], 3, 3, 0)
    p.text(sub, 160, 356, 24, sp=1); bars(p, 92, 378, 136, 26, 7 if art == "bean" else 9)
    return p


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True); k = kite(); g = k.grey(); lo = .5 + (g - .5) * 1.02
    Image.fromarray(dither(lo, .92)).save(OUT / "kite.png"); k.im.resize((W * 3, H * 3), Image.LANCZOS).save(OUT / "kite_hi.png")
    for n, q in {"coffee": label("COFFEE", "WHOLE BEANS, 250 g", "$8.50", "bean"), "sale": label("COFFEE", "WHOLE BEANS, 250 g", "$5.90", "bean", True), "tea": label("TEA", "GREEN LEAF, 100 g", "$6.40", "leaf")}.items():
        Image.fromarray(((q.grey() > .5) * 255).astype(np.uint8)).save(OUT / f"{n}.png")
    ims = [Image.open(OUT / f"{n}.png").convert("L").resize((W * 2, H * 2), Image.NEAREST) for n in ("kite", "coffee", "sale", "tea")]; s = Image.new("L", (W * 8 + 60, H * 2), 128)
    for i, q in enumerate(ims): s.paste(q, (i * (W * 2 + 20), 0))
    (ROOT / "renders/stills").mkdir(parents=True, exist_ok=True); s.save(ROOT / "renders/stills/pictures.png")


if __name__ == "__main__":
    main()
