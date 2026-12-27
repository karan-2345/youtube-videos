"""
tools/colour.py -- what the PHONE shows, in full colour: the same butterfly, leaf by leaf and wing by wing, that the sticker shows in black
and white (tools/picture.py), so that the change from light to ink lines up exactly.   python3 -m tools.colour -> assets/img/
  kite_col.jpg                      orange wings over green leaves, 960 x 1248
  coffee_col.png, sale_col.png, tea_col.png, blank_col.png   the shop labels as the app shows them, 960 x 1248
"""
from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, gaussian_filter, label as components, map_coordinates

from tools import picture as pic
from tools.picture import H, K, OUT, ROOT, W, Pic, leaf, spline, wing

BC = str(ROOT / "assets/fonts/BarlowCondensed_800ExtraBold.ttf")
BS = str(ROOT / "assets/fonts/BarlowCondensed_600SemiBold.ttf")
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
yy, xx = np.mgrid[0:H * K, 0:W * K] / K


def ramp(u, stops):
    """a colour ramp in linear light: [(at, '#hex'), ...]"""
    x = [s for s, _ in stops]; c = np.array([lin(rgb(h)) for _, h in stops])
    return np.stack([np.interp(u, x, c[:, k]) for k in range(3)], -1)


def noise(shape, s, seed):
    n = gaussian_filter(np.random.default_rng(seed).standard_normal(shape), s, mode="wrap"); return n / n.std()


def over(a, c, m):
    return a * (1 - m[..., None]) + c * m[..., None]


def moved(a, dy, dx):
    """a picture shifted down and right, with nothing coming round from the other side"""
    o = np.zeros_like(a); o[dy:, dx:] = a[:a.shape[0] - dy, :a.shape[1] - dx]; o[:dy] = o[dy]; o[:, :dx] = o[:, dx:dx + 1]; return o


def leafmask(x, y, L, w, ang, seed):
    """the leaf's outline alone (the drawn side veins run a little past it)"""
    u = np.linspace(0, 1, 90); prof = np.sin(np.pi * u ** .8) ** .9 * w; bend = .16 * L * np.sin(np.pi * u) * (1 if seed % 2 else -1); c, s = np.cos(ang), np.sin(ang)
    T = lambda a, b: np.stack([x + a * c - b * s, y + a * s + b * c], 1); return mask(lambda p: p.poly(np.concatenate([T(u * L, bend + prof), T(u * L, bend - prof)[::-1]]), 255))


def mask(draw):
    p = Pic(0); draw(p); return np.asarray(p.im, float) / 255


def foliage():
    d = np.sqrt((xx - 90) ** 2 + (yy - 40) ** 2) / 420
    a = ramp(d, [(0, "#5E9A6A"), (.35, "#256049"), (.7, "#123C33"), (1, "#0B2926")])
    r = np.random.default_rng(3)
    for _ in range(26):                                                               # soft spots of light far behind
        x, y, q = r.uniform(-10, 330), r.uniform(-10, 420), r.uniform(8, 26); m = np.clip(1.2 - np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / q * 1.0, 0, 1) ** .5
        a = over(a, np.broadcast_to(lin(rgb(["#A9CF8E", "#E9D9A0", "#79B79A"][r.integers(3)])), a.shape), m * r.uniform(.05, .20))
    a = np.stack([gaussian_filter(a[..., k], 26) for k in range(3)], -1)
    # the very leaves of the ink picture, far ones first
    L = [(-24, 96, 190, 34, -.62), (344, 60, 200, 36, 2.55), (-20, 250, 170, 32, .30), (346, 236, 190, 34, 2.92), (30, 440, 210, 38, -1.05), (300, 446, 210, 38, -2.12), (160, 452, 150, 30, -1.52), (96, -24, 150, 30, 1.25), (236, -26, 140, 28, 1.85)]
    tone = [("#1E5C40", "#6FB061"), ("#23684A", "#8CC06C"), ("#1A5444", "#58A071"), ("#205E3F", "#7CB865"), ("#2A7046", "#A5CC74"), ("#1F6249", "#7DBB6E"), ("#2C7550", "#93C86F"), ("#184E42", "#4F9A74"), ("#1C5745", "#62A877")]
    for i, ((x, y, ln, w, an), (lo, hi)) in enumerate(zip(L, tone)):
        body = leafmask(x, y, ln, w, an, i); rib = mask(lambda p: leaf(p, x, y, ln, w, an, 0, 255, i)) * body
        c, s = np.cos(an), np.sin(an); u = ((xx - x) * c + (yy - y) * s) / ln; bend = .16 * ln * np.sin(np.pi * np.clip(u, 0, 1)) * (1 if i % 2 else -1); v = (-(xx - x) * s + (yy - y) * c - bend) / w
        side = np.tanh(v * 9 * (1 if s * .3 - c > 0 else -1)) * .5 + .5; quilt = .5 + .5 * np.cos(np.abs(v) * 5.5 - u * 34); lit = .16 + .50 * side + .16 * quilt + .22 * np.clip(u, 0, 1)
        dep = np.clip(distance_transform_edt(body > .5) / (3.2 * K), 0, 1)
        col = ramp(np.clip(lit * (.55 + .45 * dep), 0, 1), [(0, "#0C2E27"), (.35, lo), (.85, hi), (1, "#DCEBA6")]); col = over(col, np.broadcast_to(lin(rgb("#D3E8A8")), col.shape), gaussian_filter(rib, 2) * .62)
        sh = moved(gaussian_filter(body, 9 * K / 3), 4 * K, 3 * K); a = a * (1 - .55 * sh * (1 - body))[..., None]
        m = gaussian_filter(body, 1.2); a = over(a, col, m)
    calm = np.sqrt(((xx - 160) / 150) ** 2 + ((yy - 205) / 190) ** 2); return a * np.clip(.46 + .62 * calm, 0, 1.08)[..., None]


class Spots(Pic):
    """keeps only the pale dots of a wing"""
    def poly(self, P, v): return Pic.poly(self, P, v) if getattr(self, "on", 0) else None
    def stroke(self, *a): pass
    def dot(self, x, y, rx, ry, v, rot=0.):
        self.on = v > 200; Pic.dot(self, x, y, rx, ry, v, rot); self.on = 0


def butterfly(a):
    cx, cy = 160, 206
    ref = Pic(128); [wing(ref, sx, cx, cy, 1.0) for sx in (1, -1)]; g = np.asarray(ref.im, float)
    wmask = gaussian_filter((np.abs(g - 128) > 40).astype(float), 1.6); paper = gaussian_filter((g > 190).astype(float), 1.4); ink = (g < 60)
    sh = moved(gaussian_filter((np.abs(g - 128) > 40).astype(float), 8 * K / 2.2), 9 * K, 5 * K); a = a * (1 - .72 * sh)[..., None]
    # each cell between the veins: brighter towards its middle; the small spots in the border stay cream
    lab, n = components(g > 190); area = np.bincount(lab.ravel(), minlength=n + 1) / K ** 2; dt = distance_transform_edt(g > 190) / K; S = Spots(0); [wing(S, sx, cx, cy, 1.0) for sx in (1, -1)]; spot = (np.asarray(S.im) > 100) & (lab > 0)
    X, Y = np.abs(xx - cx), yy - cy; rad = np.sqrt(X ** 2 + (Y * 1.05) ** 2) / 158; fore = Y < X * .06 + 2; th = np.arctan2(Y, X)
    st = noise((900, 700), (1.1, 26), 4); fib = map_coordinates(st, [((th + 2) * 210) % 899, (rad * 640) % 699], order=1, mode="wrap")
    cF = ramp(rad + .05 * fib * .4, [(0, "#8E1F12"), (.18, "#C63A17"), (.48, "#EA6A1E"), (.78, "#FA9530"), (1, "#FFC060")]); cH = ramp(rad * 1.12, [(0, "#7E1B12"), (.20, "#B9341A"), (.50, "#E25A1E"), (.82, "#F58A2E"), (1, "#FFB255")])
    c = np.where(fore[..., None], cF, cH); glow = np.clip(dt / 9, 0, 1) ** .7; c = c * (.62 + .62 * glow)[..., None] * (1 + .10 * np.clip(fib, -2, 2))[..., None]
    c = np.where(spot[..., None], np.broadcast_to(lin(rgb("#FFF3DC")), c.shape), c)
    # the black: velvet, with a cool sheen where the light from the upper left grazes it
    sheen = np.clip(1 - np.sqrt((xx - 60) ** 2 + (yy - 70) ** 2) / 190, 0, 1) ** 1.5; blk = ramp(np.clip(.10 + .55 * sheen + .06 * np.clip(fib, -1.5, 1.5), 0, 1), [(0, "#0A0B0D"), (.5, "#1E2A30"), (1, "#4A6470")])
    w = blk * (1 - paper[..., None]) + c * paper[..., None]
    edge = np.clip(1 - distance_transform_edt(np.abs(g - 128) > 40) / (1.3 * K), 0, 1); w = w + (edge * np.clip((60 - xx + 200 - yy) / 260 + .2, 0, 1) * .16)[..., None] * lin(rgb("#FFE3BE"))
    a = over(a, w, wmask)
    B = Pic(128)                                                                       # the body, drawn exactly as in the ink picture
    for sx in (1, -1):
        q = spline([(cx + sx * 2, cy - 34), (cx + sx * 12, cy - 66), (cx + sx * 30, cy - 98)], 20); B.stroke(q, 3.4, 3.0, 12); B.stroke(q, 1.6, 1.4, 240); B.dot(*q[-1], 4.4, 3.0, 240, -1.0 * sx)
    for y, rx, ry in ((-31, 6.6, 6.4), (-14, 9.2, 14), (30, 6.8, 40)): B.dot(cx, cy + y, rx, ry, 10)
    for y in np.linspace(4, 62, 9): B.stroke([(cx - 5.4 + (y - 4) * .03, cy + y), (cx + 5.4 - (y - 4) * .03, cy + y)], 1.5, 1.5, 236)
    for sx in (1, -1): B.dot(cx + sx * 3.8, cy - 20, 2.0, 2.6, 240); B.dot(cx + sx * 4.4, cy - 9, 1.8, 2.6, 240); B.dot(cx + sx * 3.4, cy - 32, 1.4, 1.6, 240)
    b = np.asarray(B.im, float); m = gaussian_filter((np.abs(b - 128) > 40).astype(float), 1.4); round_ = np.clip(1 - ((xx - cx + 2.2) / 8.5) ** 2, 0, 1); bc = over(ramp(round_, [(0, "#0B0A0A"), (1, "#4B3A32")]), np.broadcast_to(lin(rgb("#FFE9C8")), a.shape), gaussian_filter((b > 200).astype(float), 1.2))
    return over(a, bc, m)


def kite_colour():
    a = butterfly(foliage()); a = a + .10 * np.stack([gaussian_filter(np.clip(a[..., k] - .45, 0, None), 30) for k in range(3)], -1)
    im = Image.fromarray((np.clip(srgb(a * 1.06), 0, 1) * 255).astype(np.uint8)); return im.resize((960, 1248), Image.LANCZOS)


def card(name, sub, price, bg, ink, art, band=None):
    """a label as the app shows it, in colour: the same layout as the one-bit label"""
    s = 6; im = Image.new("RGB", (W * s, H * s), bg); d = ImageDraw.Draw(im); F = lambda f, px: ImageFont.truetype(f, int(px * s)); p = lambda *q: tuple(int(v * s) for v in q)
    if name:
        d.text(p(160, 42), name, font=F(BC, 64), fill=ink, anchor="mm"); d.rectangle(p(28, 76, 292, 79), fill=ink)
        if band: d.rectangle(p(0, 90, W, 196), fill=band)
        d.text(p(160, 144), price, font=F(BC, 108), fill="#FFF6E8" if band else ink, anchor="mm"); d.text(p(160, 356), sub, font=F(BS, 25), fill=ink, anchor="mm")
        a = lin(np.asarray(im, float) / 255); k = s / K
        if art == "bean":
            for i, (x, y, q, an) in enumerate(((112, 264, 1.15, -.5), (190, 246, 1.15, .75), (170, 300, 1.15, .05))):
                b = mask(lambda z: z.dot(x, y, 30 * q, 20 * q, 255, an)); o = Pic(0); pic.bean(o, x, y, q, an, 0); cr = np.asarray(o.im, float) / 255 * b
                sh = np.clip(1 - np.sqrt((xx - x + 8) ** 2 + (yy - y + 9) ** 2) / 36, 0, 1); a = over(a, ramp(sh, [(0, "#3A1C10"), (.6, "#7A4022"), (1, "#C98A58")]), gaussian_filter(b, 1.5)); a = over(a, np.broadcast_to(lin(rgb("#1E0E08")), a.shape), gaussian_filter(cr, 1.5))
        else:
            for x, y, ln, w, an, sd, lo, hi in ((158, 320, 92, 17, -2.35, 1, "#1D5B40", "#5FA561"), (162, 320, 92, 17, -.79, 0, "#1D5B40", "#6DB067"), (160, 318, 104, 18, -1.57, 0, "#2B7447", "#A2CB70")):
                b = leafmask(x, y, ln, w, an, sd); rb = mask(lambda z: leaf(z, x, y, ln, w, an, 0, 255, sd)) * b; a = over(a, ramp(np.clip((320 - yy) / 110, 0, 1), [(0, lo), (1, hi)]), gaussian_filter(b, 1.5)); a = over(a, np.broadcast_to(lin(rgb("#E6F1BE")), a.shape), gaussian_filter(rb, 1.5) * .8)
        im = Image.fromarray((np.clip(srgb(a), 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); r = np.random.default_rng(7 if art == "bean" else 9); q = 92
        while q < 225: b = r.integers(1, 4); d.rectangle(p(q, 378, q + b, 404), fill=ink); q += b + r.integers(1, 4)
    else:
        for i in range(0, 20):                                                         # an empty label: a dashed outline
            for x0, y0, x1, y1 in ((40 + i * 12.4, 60, 47 + i * 12.4, 63), (40 + i * 12.4, 353, 47 + i * 12.4, 356), (40, 60 + i * 15, 43, 68 + i * 15), (277, 60 + i * 15, 280, 68 + i * 15)):
                if x1 <= 281: d.rectangle(p(x0, y0, x1, y1), fill="#C9BBA2")
    return im.resize((960, 1248), Image.LANCZOS)


def main():
    kite_colour().save(OUT / "kite_col.jpg", quality=95)
    card("COFFEE", "WHOLE BEANS, 250 g", "$8.50", "#F5EBDD", "#2A1A12", "bean").save(OUT / "coffee_col.png")
    card("COFFEE", "WHOLE BEANS, 250 g", "$5.90", "#F5EBDD", "#2A1A12", "bean", "#D65332").save(OUT / "sale_col.png")
    card("TEA", "GREEN LEAF, 100 g", "$6.40", "#E4ECD8", "#193D38", "leaf").save(OUT / "tea_col.png")
    card("", "", "", "#F5EBDD", "#193D38", "").save(OUT / "blank_col.png")


if __name__ == "__main__":
    main()
