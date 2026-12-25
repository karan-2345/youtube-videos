"""
tools/nasal.py -- the inside of the nose as outlines: one cavity (the person's left; the scene mirrors it), its three
turbinates shrunken and swollen, and the maxillary sinus, seen from the front; plus a map of what a cut through the middle
of the face shows (distance to air, bone).   python3 -m tools.nasal  -> assets/nose/nose.json, section.webp

Sizes (cm) follow textbook adult anatomy: cavity about 4.6 high, floor about 1.6 wide, inferior turbinate the largest.
The swelling is drawn at the strong end of what happens, so that it reads at a glance (said in the notes).
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

OUT = Path(__file__).resolve().parents[1] / "assets" / "nose"
H = .01
X, Y = np.meshgrid(np.arange(-.6, 5.2, H), np.arange(-1.2, 6.2, H))


def spline(K, n=400, closed=False):
    K = np.array(K, float); m = len(K); t = np.linspace(0, m if closed else m - 1, n, endpoint=not closed); i = np.floor(t).astype(int); f = (t - i)[:, None]
    if not closed: i = np.minimum(i, m - 2); f = (t - i)[:, None]
    g = lambda k: K[k % m] if closed else K[np.clip(k, 0, m - 1)]
    p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)


def contour(D, n):
    from skimage.measure import find_contours
    c = max(find_contours(gaussian_filter(D, 1.2), 0), key=len); p = np.stack([X[0, 0] + c[:, 1] * H, Y[0, 0] + c[:, 0] * H], 1)[:-1]
    a = p[:, 0] @ np.roll(p[:, 1], -1) - p[:, 1] @ np.roll(p[:, 0], -1); p = p if a > 0 else p[::-1]              # counter-clockwise
    return p


def resample(p, n, start):
    k = np.argmin(np.linalg.norm(p - start, axis=1)); p = np.roll(p, -k, 0); q = np.concatenate([p, p[:1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); t = np.linspace(0, s[-1], n, endpoint=False)
    return np.stack([np.interp(t, s, q[:, k]) for k in range(2)], 1)


def curl(K, r0, r1):
    """distance to a thick curl: a spine with a radius that goes r0 -> r1"""
    P = spline(K, 160); R = np.interp(np.linspace(0, 1, 160), [0, .22, .6, 1], [r0, r0 * 1.05, (r0 + r1) * .56, r1]); D = np.full(X.shape, 9.)
    for p, r in zip(P, R): D = np.minimum(D, np.hypot(X - p[0], Y - p[1]) - r)
    return D, P


def rad(P, r0, r1, n=22):
    """the spine as n points with their radii"""
    i = np.linspace(0, len(P) - 1, n).round().astype(int); r = np.interp(i / (len(P) - 1), [0, .22, .6, 1], [r0, r0 * 1.05, (r0 + r1) * .56, r1]); return np.c_[P[i], r].round(4).tolist()


def polyD(P):
    from skimage.draw import polygon2mask
    m = polygon2mask(X.shape, np.stack([(P[:, 1] - Y[0, 0]) / H, (P[:, 0] - X[0, 0]) / H], 1)); return (distance_transform_edt(~m) - distance_transform_edt(m)) * H


CAV = [(.17, .12), (.5, .0), (1.15, -.02), (1.72, .12), (1.98, .55), (1.93, 1.15), (1.72, 1.66), (1.42, 2.02), (1.34, 2.5), (1.30, 3.0), (1.05, 3.35), (.86, 3.7), (.66, 4.2), (.40, 4.62), (.20, 4.55), (.16, 3.6), (.17, 2.2), (.18, 1.0)]
SIN = [(2.30, .75), (2.75, .25), (3.5, .25), (4.1, .95), (4.2, 1.9), (3.7, 2.75), (2.8, 2.95), (2.05, 2.65), (1.95, 2.1), (2.15, 1.4)]
#            spine shrunken / swollen, radii
TURB = [
    ([(1.84, 1.62), (1.56, 1.62), (1.22, 1.42), (1.06, 1.06), (1.16, .74), (1.40, .68)], .115, .175, [(1.80, 1.62), (1.52, 1.60), (1.04, 1.48), (.74, 1.08), (.86, .62), (1.34, .55)], .19, .47),
    ([(1.42, 3.08), (1.18, 3.06), (.94, 2.90), (.80, 2.58), (.88, 2.30), (1.04, 2.26)], .08, .125, [(1.40, 3.08), (1.16, 3.05), (.80, 2.92), (.585, 2.58), (.64, 2.26), (.92, 2.20)], .14, .285),
    ([(1.02, 3.95), (.86, 3.92), (.64, 3.80), (.56, 3.62)], .06, .09, [(1.02, 3.95), (.84, 3.92), (.56, 3.82), (.46, 3.60)], .09, .155),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True); cav = spline(CAV, 1200, True); sin = spline(SIN, 900, True); N = 160
    J = {"cavity": resample(cav if (cav[:, 0] @ np.roll(cav[:, 1], -1) - cav[:, 1] @ np.roll(cav[:, 0], -1)) > 0 else cav[::-1], 220, np.array([.17, 1.2])).round(4).tolist(), "sinus": resample(sin, 140, np.array([2.0, 2.0])).round(4).tolist(), "turb": []}
    open_ = np.minimum(polyD(cav), polyD(sin)); Dc = polyD(cav); print("  gap to the septum (cm), shrunken -> swollen:")
    for K0, a0, a1, K1, b0, b1 in TURB:
        D0, S0 = curl(K0, a0, a1); D1, S1 = curl(K1, b0, b1); st = np.array(K0[0]) + [a0, 0]
        A, B = resample(contour(D0, N), N, st), resample(contour(D1, N), N, st)
        J["turb"].append({"a": A.round(4).tolist(), "b": B.round(4).tolist(), "sa": rad(S0, a0, a1), "sb": rad(S1, b0, b1)}); print(f"    {A[:, 0].min() - .17:.2f} -> {B[:, 0].min() - .17:.2f}")
    # the cut face, both sides at once: x -5.2..5.2, y -3..9
    n = 1024; gx, gy = np.meshgrid(np.linspace(-5.2, 5.2, n), np.linspace(9., -3., n)); ax = np.abs(gx)
    from scipy.ndimage import map_coordinates
    look = lambda D: map_coordinates(D, [(gy - Y[0, 0]) / H, (ax - X[0, 0]) / H], order=1, mode="nearest") + np.hypot(np.maximum(0, Y[0, 0] - gy) + np.maximum(0, gy - Y[-1, 0]), np.maximum(0, ax - X[0, -1])) * .8
    d = look(open_); dc = look(Dc)
    # bone: a thin shell round the air spaces, the plate of the septum, the hard palate, the orbit's wall
    b1 = np.abs(d - .20) - .055; pal = np.maximum(np.abs(gy + .42 + .06 * gx ** 2 * .4) - .20, ax - 2.4); sep = np.maximum(ax - .045, np.maximum(-.1 - gy, gy - 4.7)); bone = np.minimum(np.minimum(b1, pal), sep)
    enc = lambda D, r: np.clip(D / r * .5 + .5, 0, 1); A = np.stack([enc(d, 1.6), enc(bone, .5), enc(dc, 1.6)], -1); Image.fromarray((A * 255 + .5).astype(np.uint8)).save(OUT / "section.webp", lossless=True)
    (OUT / "nose.json").write_text(json.dumps(J)); print(f"  nose.json {(OUT / 'nose.json').stat().st_size / 1e3:.0f} kB, section.webp {(OUT / 'section.webp').stat().st_size / 1e3:.0f} kB")


if __name__ == "__main__":
    main()
