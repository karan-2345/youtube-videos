"""
tools/seep.py -- two bakes for the water in the rock.

    python3 -m tools.seep       -> assets/seep/sheet.bin (one crack seen face on), cracks.bin (a well from the side, and the cracks that run out of it)

sheet.bin: a crack is a thin rough gap, so the water follows Darcy's law in two dimensions. Pressure is solved once on a field of uneven gaps between the cold
well (0, -Y) and the hot well (0, +Y); every pixel is then traced back to the cold well. RGBA half floats: travel time (0..1), which thread it is on (angle it left
the well at), distance to the edge of the crack, how hot it has become.
cracks.bin: a random tree of cracks. RGBA half floats: distance to the nearest crack, how wide that crack is there, when its tip arrives (0..1), a random number.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter
from scipy.sparse import diags
from scipy.sparse.linalg import spsolve

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "seep"
SW, SH, NX, NY, WELL = 1.5, 2.0, 288, 384, .55                          # the sheet: its box in units of the well spacing / 1.1, its grid, the wells at y = -WELL and +WELL


def noise(shape, scales, rng):
    o = np.zeros(shape)
    for s, a in scales:
        n = gaussian_filter(rng.standard_normal(shape), s, mode="wrap"); o += a * n / n.std()
    return o


@njit(parallel=True, fastmath=True)
def trace(vx, vy, mask, dx, wx, wy, r0):
    h, w = vx.shape; T = np.full((h, w), 1e9, np.float32); S = np.zeros((h, w), np.float32)
    for j in prange(h):
        for i in range(w):
            if not mask[j, i]: continue
            x, y, t = float(i), float(j), 0.0
            for k in range(6000):
                a = min(max(int(x), 0), w - 2); b = min(max(int(y), 0), h - 2); u, v = x - a, y - b
                q = lambda F: (F[b, a] * (1 - u) + F[b, a + 1] * u) * (1 - v) + (F[b + 1, a] * (1 - u) + F[b + 1, a + 1] * u) * v
                p, s = q(vx), q(vy); m = np.sqrt(p * p + s * s) + 1e-12; d = .5
                x -= p / m * d; y -= s / m * d; t += d / m
                if (x - wx) ** 2 + (y - wy) ** 2 < r0 * r0: T[j, i] = t; S[j, i] = np.arctan2(x - wx, y - wy); break
    return T, S


def sheet():
    rng = np.random.default_rng(11); x = (np.arange(NX) + .5) / NX * SW - SW / 2; y = (np.arange(NY) + .5) / NY * SH - SH / 2; X, Y = np.meshgrid(x, y); dx = SW / NX
    ang = np.arctan2(Y, X * 1.28); wob = sum(a * np.sin(k * ang + p) for k, a, p in ((2, .03, .4), (3, .045, 1.9), (5, .035, .2), (8, .022, 2.2), (13, .014, .9), (21, .008, 3.)))
    edge = .86 + wob - np.sqrt((X * 1.28) ** 2 + Y ** 2); mask = edge > 0                     # a rough oval
    k = np.exp(.72 * noise((NY, NX), ((15, .8), (7, .6), (3, .28)), rng)) * np.where(mask, 1, 1e-7)
    hx = 2 * k[:, 1:] * k[:, :-1] / (k[:, 1:] + k[:, :-1]); hy = 2 * k[1:] * k[:-1] / (k[1:] + k[:-1]); n = NX * NY
    ex = np.zeros((NY, NX)); ex[:, :-1] = hx; ey = np.zeros((NY, NX)); ey[:-1] = hy; wx = np.zeros((NY, NX)); wx[:, 1:] = hx; wy = np.zeros((NY, NX)); wy[1:] = hy
    main = ex + ey + wx + wy + 1e-9; rhs = np.zeros((NY, NX)); d0, d1 = np.hypot(X, Y + WELL) < .05, np.hypot(X, Y - WELL) < .05; main[d0] += 1e4; rhs[d0] += 1e4; main[d1] += 1e4
    P = spsolve(diags([main.ravel(), -ex.ravel()[:-1], -wx.ravel()[1:], -ey.ravel()[:-NX], -wy.ravel()[NX:]], [0, 1, -1, NX, -NX]).tocsc(), rhs.ravel()).reshape(NY, NX)
    gy, gx = np.gradient(P); vx, vy = gaussian_filter(-k * gx, .7), gaussian_filter(-k * gy, .7); vx[~mask] = 0; vy[~mask] = 0
    T, S = trace(vx, vy, mask, dx, NX / 2 - .5, (SH / 2 - WELL) / SH * NY - .5, .05 / dx); ok = T < 1e8; ref = np.percentile(T[ok & (np.hypot(X, Y - WELL) < .10)], 50); tau = np.where(ok, T / ref, 3.); tau = np.minimum(tau, 3.); tau[np.hypot(X, Y + WELL) < .062] = 0.
    hot = 1 - np.exp(-2.6 * tau); hot = gaussian_filter(hot, .8); out = np.stack([tau, S / np.pi, np.clip(edge, -1, 1), hot], 2).astype(np.float16); (OUT / "sheet.bin").write_bytes(out.tobytes())
    print(f"  sheet: {ok.sum() / mask.sum():.1%} of the crack traced back to the cold well, hot at the other well {hot[np.hypot(X, Y - WELL) < .08].mean():.2f}")


CX, CY, CNX, CNY = 8.0, 14.0, 896, 1568                                 # the side view: its box, its grid; the well comes down x = 0 to y = YB
YB, RB = -1.0, .30


@njit(parallel=True, fastmath=True)
def nearest(seg, nx, ny, cx, cy):
    o = np.zeros((ny, nx, 4), np.float32)
    for j in prange(ny):
        y = (j + .5) / ny * cy - cy / 2
        for i in range(nx):
            x = (i + .5) / nx * cx - cx / 2; best = 1e9
            for s in range(seg.shape[0]):
                ax, ay, bx, by, w0, w1, t0, t1, r = seg[s]; ux, uy = bx - ax, by - ay; q = ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy + 1e-12); q = min(1., max(0., q)); d = np.sqrt((x - ax - ux * q) ** 2 + (y - ay - uy * q) ** 2); w = w0 + (w1 - w0) * q
                if d - w < best: best = d - w; o[j, i, 0] = d; o[j, i, 1] = w; o[j, i, 2] = t0 + (t1 - t0) * q; o[j, i, 3] = r
    return o


def cracks():
    rng = np.random.default_rng(23); seg = []

    def grow(x, y, a, L, w, t, depth):
        step, n = .13, int(L / .13); a0, r, kink = a, rng.random(), 0.
        for i in range(n):
            u = i / n; kink = .55 * kink + rng.normal(0, .36); d = a0 + kink; X, Y = x + np.cos(d) * step, y + np.sin(d) * step; w0, w1 = w * (1 - u) ** .7, w * (1 - (i + 1) / n) ** .7
            seg.append((x, y, X, Y, w0, w1, t + i * step, t + (i + 1) * step, r)); x, y = X, Y
            if depth and i > 2 and rng.random() < (.17 if depth > 1 else .11): grow(x, y, d + rng.choice([-1, 1]) * rng.uniform(.45, 1.05), (L - i * step) * rng.uniform(.28, .62), w1 * .62, t + (i + 1) * step, depth - 1)

    for x, y, a, L, w in ((RB, 1.9, .42, 4.6, .062), (-RB, 1.2, 2.72, 4.8, .070), (RB, -.35, -.38, 4.9, .075), (-RB, -.55, 3.62, 4.7, .066), (.10, YB, -1.32, 5.6, .078), (-RB, 3.9, 2.45, 4.2, .05), (RB, 4.4, .75, 4.0, .05)): grow(x, y, a, L, w, 0., 2)
    s = np.array(seg); tm = s[:, 7].max(); s[:, 6:8] /= tm; o = nearest(s, CNX, CNY, CX, CY); (OUT / "cracks.bin").write_bytes(o.astype(np.float16).tobytes()); print(f"  cracks: {len(s)} pieces, the longest run {tm:.1f} units")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True); sheet(); cracks()
