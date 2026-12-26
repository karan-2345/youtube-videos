"""
tools/bake_stone.py -- the surface maps of the film, made from scratch (no photos):  python3 tools/bake_stone.py [stone macro earth dust]

  assets/tex/stone_c.png  colour of 1 m x 1 m of hammer-dressed andesite (sRGB): feldspar and hornblende crystals, bruised pits
  assets/tex/stone_n.png  its relief: normal x, y (red, green) and height (blue); every pit is one carved hammer blow
  assets/tex/macro.png    8 m x 8 m of ageing: broad tone (red), lichen colonies (green), rain streaks (blue)
  assets/tex/earth_c.png, earth_n.png   2 m x 2 m of trodden earth with pebbles and stone chips
  assets/tex/dust.png     sixteen puffs of dust in a 4 x 4 atlas (red: density, green: lighting)
All of them tile. Each runs in its own process.
"""
from __future__ import annotations

import sys
from multiprocessing import Process
from pathlib import Path

import numpy as np
from numba import njit
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "assets" / "tex"


def noise(n: int, cells: int, seed: int, cy: int | None = None) -> np.ndarray:
    """Periodic value noise, smooth, 0..1, `cells` across (cy down)."""
    cy = cy or cells
    g = np.random.default_rng(seed).random((cy, cells)).astype(np.float32)
    def ax(c):
        x = np.arange(n, dtype=np.float32) * c / n
        i = np.floor(x).astype(int); f = x - i
        return i % c, (i + 1) % c, (f * f * f * (f * (f * 6 - 15) + 10)).astype(np.float32)
    i0, i1, fx = ax(cells); j0, j1, fy = ax(cy)
    a = g[np.ix_(j0, i0)] * (1 - fx) + g[np.ix_(j0, i1)] * fx
    b = g[np.ix_(j1, i0)] * (1 - fx) + g[np.ix_(j1, i1)] * fx
    return a * (1 - fy[:, None]) + b * fy[:, None]


def fbm(n, cells, seed, octaves=5, gain=0.5, cy=None):
    s, a, tot = 0, 1.0, 0
    for o in range(octaves):
        c = cells * 2 ** o
        if c > n // 2: break
        s = s + a * noise(n, c, seed + o, (cy * 2 ** o) if cy else None); tot += a; a *= gain
    return s / tot


@njit(cache=True, fastmath=True)
def carve(h, xs, ys, rs, dep, Rc, soft):
    """Hammer blows, one after the other: each presses a shallow bowl into the surface as it is by then."""
    n = h.shape[0]
    for k in range(len(xs)):
        cx, cy, r = xs[k], ys[k], rs[k]
        m, c = 0.0, 0
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                m += h[(int(cy) + dy * int(r / 4 + 1)) % n, (int(cx) + dx * int(r / 4 + 1)) % n]; c += 1
        m = m / c - dep[k]
        R = int(r * 1.9)
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                d2 = dx * dx + dy * dy
                if d2 > R * R: continue
                b = m + d2 / (2 * Rc[k])
                y, x = (int(cy) + dy) % n, (int(cx) + dx) % n
                a = h[y, x]
                t = max(soft - abs(a - b), 0.0) / soft
                h[y, x] = min(a, b) - t * t * soft * 0.25
    return h


@njit(cache=True, fastmath=True)
def specks(img, xs, ys, rs, col, amt, asp, ang):
    n = img.shape[0]
    for k in range(len(xs)):
        R = int(rs[k] * max(1.0, asp[k])) + 2
        ca, sa = np.cos(ang[k]), np.sin(ang[k])
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                u, v = (dx * ca + dy * sa) / asp[k], -dx * sa + dy * ca
                d = max(abs(u), abs(v)) * 0.6 + np.sqrt(u * u + v * v) * 0.4 - rs[k]
                if d > 0.7: continue
                w = amt[k] * min(1.0, max(0.0, 0.5 - d / 1.4))
                y, x = (int(ys[k]) + dy) % n, (int(xs[k]) + dx) % n
                for c in range(3): img[y, x, c] += (col[k, c] - img[y, x, c]) * w
    return img


def normals(h, px):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    # rows run down in the image, v runs up: flip the y slope
    n = np.stack([-gx, gy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def save(name, a):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name, optimize=False, compress_level=6)
    print("  ", name, a.shape, flush=True)


def pack(h, px, amp):
    n = normals(h, px); lo, hi = np.percentile(h, [0.2, 99.8])
    return np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip((h - lo) / (hi - lo), 0, 1)], -1)


def to_srgb(c):
    c = np.clip(c, 0, 1); return np.where(c < 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def stone():
    n, px = 2048, 1000 / 2048                                    # mm in a pixel
    r = np.random.default_rng(5)
    h = ((fbm(n, 6, 11, 4) - 0.5) * 7.0).astype(np.float32)     # what is left of the big flakes, mm
    for cnt, r0, r1, dep, Rh in ((900, 14, 26, 1.9, 95), (5200, 6, 14, 1.0, 42), (9000, 3, 7, 0.42, 18)):
        rad = r.uniform(r0, r1, cnt)
        h = carve(h, r.uniform(0, n, cnt), r.uniform(0, n, cnt), rad / px, dep * r.uniform(0.5, 1.4, cnt), Rh * r.uniform(0.7, 1.3, cnt) / px / px, 0.22)
    pits = h - fbm(n, 24, 40, 2) * 0
    blur = h.copy()
    for k in (1, 2, 4, 8, 16): blur = (blur + np.roll(blur, k, 0) + np.roll(blur, -k, 0) + np.roll(blur, k, 1) + np.roll(blur, -k, 1)) / 5
    cav = np.clip((h - blur) / 0.7, -1.5, 1.5)                   # ridge (+) or pit (-)
    grain = (noise(n, 1024, 21) - 0.5) * 0.05 + (noise(n, 512, 22) - 0.5) * 0.07 + (noise(n, 256, 23) - 0.5) * 0.10
    h2 = h + grain
    pore = noise(n, 340, 31) * noise(n, 420, 32); h2 -= np.clip(pore - 0.62, 0, 1) * 2.6
    # colour, linear light: grey-brown groundmass with crystals
    t = fbm(n, 5, 60, 5)[..., None]; t2 = fbm(n, 9, 70, 5)[..., None]
    base = np.array([0.190, 0.172, 0.152]) * (1 - t) + np.array([0.275, 0.246, 0.212]) * t
    base = base * (1 - 0.35 * np.clip(t2 - 0.55, 0, 1) * np.array([0.6, 1.1, 1.6]) * 2.0)       # warm iron stain
    img = np.ascontiguousarray(base, dtype=np.float32)
    k = 26000; cs = np.array([[0.58, 0.54, 0.47], [0.44, 0.41, 0.36], [0.055, 0.048, 0.042], [0.085, 0.072, 0.06]])
    which = r.choice(4, k, p=[0.28, 0.34, 0.24, 0.14])
    img = specks(img, r.uniform(0, n, k), r.uniform(0, n, k), np.clip(r.lognormal(0.35, 0.42, k), 0.6, 4.6), cs[which].astype(np.float32), r.uniform(0.35, 0.85, k), r.uniform(1, 2.4, k), r.uniform(0, 3.14, k))
    img *= (1 + 0.26 * cav)[..., None]
    img *= (0.93 + 0.14 * noise(n, 1024, 80))[..., None]
    save("stone_c.png", to_srgb(img)); save("stone_n.png", pack(h2, px, 1))


def macro():
    n = 1024; r = np.random.default_rng(9)
    tone = fbm(n, 4, 100, 7, 0.55); tone = np.clip((tone - 0.5) * 2.1 + 0.5, 0, 1)
    # lichen: colonies that grew outwards, ragged, pale in the middle
    lic = np.zeros((n, n), np.float32); yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); wob = fbm(n, 24, 130, 4) - 0.5; wob2 = fbm(n, 90, 140, 3) - 0.5
    where = fbm(n, 5, 150, 3)
    for _ in range(420):
        cx, cy = r.uniform(0, n, 2)
        if where[int(cy), int(cx)] < 0.47 + 0.1 * r.random(): continue
        R = np.clip(r.lognormal(1.9, 0.6), 3, 26); m = int(R * 2)
        ys, xs = (np.arange(-m, m + 1) + int(cy)) % n, (np.arange(-m, m + 1) + int(cx)) % n
        d = np.sqrt(np.add.outer(np.arange(-m, m + 1.0) ** 2, np.arange(-m, m + 1.0) ** 2)) / R + 1.5 * wob[np.ix_(ys, xs)] + 1.1 * wob2[np.ix_(ys, xs)]
        s = np.clip((1 - d) * 4, 0, 1) * (0.62 + 0.38 * np.clip((d - 0.45) * 3, 0, 1)) * r.uniform(0.5, 1)
        lic[np.ix_(ys, xs)] = np.maximum(lic[np.ix_(ys, xs)], s)
    lic *= 0.55 + 0.75 * noise(n, 256, 160)
    drip = fbm(n, 70, 170, 3, 0.6, cy=3) * 0.65 + fbm(n, 190, 180, 2, 0.6, cy=6) * 0.35
    drip = np.clip((drip - 0.5) * 3.0 + 0.3, 0, 1) * np.clip((fbm(n, 6, 190, 3) - 0.38) * 4, 0, 1)
    save("macro.png", np.stack([tone, np.clip(lic, 0, 1), drip], -1))


def earth():
    n, px = 2048, 2000 / 2048; r = np.random.default_rng(15)
    h = ((fbm(n, 5, 200, 6) - 0.5) * 26 + (fbm(n, 60, 210, 4) - 0.5) * 6).astype(np.float32)
    t = fbm(n, 6, 220, 5)[..., None]; t2 = fbm(n, 34, 230, 4)[..., None]
    img = (np.array([0.150, 0.098, 0.062]) * (1 - t) + np.array([0.255, 0.180, 0.122]) * t) * (0.72 + 0.56 * t2)
    img = np.ascontiguousarray(img, dtype=np.float32)
    peb(h, img, *[a.astype(np.float32) for a in pebbles(r, n, px)])
    h += (noise(n, 1024, 240) - 0.5) * 0.9 + (noise(n, 512, 241) - 0.5) * 1.1
    save("earth_c.png", to_srgb(img)); save("earth_n.png", pack(h, px, 1))


def pebbles(r, n, px):
    k = 9000; rad = np.clip(r.lognormal(1.1, 0.6, k), 1.2, 15) / px
    tone = r.uniform(0.6, 1.35, k)[:, None] * np.array([0.23, 0.185, 0.145]) * (1 + r.normal(0, 0.06, (k, 3)))
    o = np.argsort(rad)
    return r.uniform(0, n, k)[o], r.uniform(0, n, k)[o], rad[o], r.uniform(0.55, 1, k)[o], r.uniform(0, 3.14, k)[o], tone[o]


@njit(cache=True)
def peb(h, img, xs, ys, rs, asp, ang, col):
    n = h.shape[0]
    for k in range(len(xs)):
        R = int(rs[k]) + 2; ca, sa = np.cos(ang[k]), np.sin(ang[k]); b = h[int(ys[k]) % n, int(xs[k]) % n]
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                u, v = (dx * ca + dy * sa) / rs[k], (-dx * sa + dy * ca) / rs[k] / asp[k]
                d = u * u + v * v + 0.16 * np.sin(4 * np.arctan2(v, u) + k)
                if d >= 1: continue
                z = b - 0.15 * rs[k] + rs[k] * 0.62 * (1 - d) ** 0.42
                y, x = (int(ys[k]) + dy) % n, (int(xs[k]) + dx) % n
                if z > h[y, x]:
                    h[y, x] = z
                    for c in range(3): img[y, x, c] = col[k, c] * (0.8 + 0.25 * (1 - d))


def dust():
    n = 256; at = np.zeros((n * 4, n * 4, 3), np.float32); yy, xx = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    for k in range(16):
        f = fbm(n, 3, 300 + k * 10, 6, 0.58); f2 = fbm(n, 5, 900 + k * 10, 5, 0.55)
        ang = np.arctan2(yy, xx); rr = np.sqrt(xx ** 2 + yy ** 2)
        d = np.clip(1.15 - rr * (1.32 + 0.5 * (f2 - 0.5)), 0, 1); a = np.clip(d * 1.5 - (1 - f) * 0.95, 0, 1)
        a = a * a * (3 - 2 * a) * np.clip((1 - rr) * 5, 0, 1)
        g = np.gradient(a); lit = np.clip(0.55 + 2.6 * (g[0] * 6 - g[1] * 4) + 0.45 * (f - 0.5) - 0.12 * yy, 0, 1)
        y, x = k // 4 * n, k % 4 * n; at[y:y + n, x:x + n, 0] = a; at[y:y + n, x:x + n, 1] = lit; at[y:y + n, x:x + n, 2] = f
    save("dust.png", at)


if __name__ == "__main__":
    ALL = {"stone": stone, "macro": macro, "earth": earth, "dust": dust}
    ps = [Process(target=ALL[k]) for k in (sys.argv[1:] or ALL)]
    [p.start() for p in ps]; [p.join() for p in ps]
