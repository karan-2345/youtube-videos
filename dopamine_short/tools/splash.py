"""tools/splash.py -- coffee that has just left a tipped mug and hangs in the air: one smooth body with fingers, holes and beads. -> assets/props/splash.bin/.json
Local cm: the mug's mouth is a circle of radius 3.9 round the origin, open towards +x; the coffee flies out along +x."""
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as ni
from skimage.measure import marching_cubes

OUT = Path(__file__).resolve().parents[1] / "assets" / "props"
rng = np.random.default_rng(12)


def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25


def curve(P, n=26):
    P = np.array(P, float); t = np.linspace(0, len(P) - 1, n); i = np.clip(t.astype(int), 0, len(P) - 2); f = (t - i)[:, None]; g = lambda k: P[np.clip(k, 0, len(P) - 1)]
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def main():
    st = .16; x, y, z = np.meshgrid(np.arange(-6, 24, st), np.arange(-9, 12, st), np.arange(-9, 9, st), indexing="ij"); n = [ni.zoom(rng.random((14, 10, 9)), [a / b for a, b in zip(x.shape, (14, 10, 9))], order=3) - .5 for _ in range(3)]; n2 = ni.zoom(rng.random((40, 28, 24)), [a / b for a, b in zip(x.shape, (40, 28, 24))], order=3) - .5
    X, Y, Z = x + n[0] * 1.8, y + n[1] * 1.8, z + n[2] * 1.8; D = np.full(x.shape, 50.)
    def tube(Q, k, flat=1.):
        nonlocal D
        d = np.full(x.shape, 50.)
        for a, b in zip(Q[:-1], Q[1:]):
            e = b[:3] - a[:3]; L = (e ** 2).sum(); u = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1] + (Z - a[2]) * e[2]) / L, 0, 1); r = a[3] + (b[3] - a[3]) * u; d = np.minimum(d, np.sqrt((X - a[0] - u * e[0]) ** 2 + ((Y - a[1] - u * e[1]) * flat) ** 2 + (Z - a[2] - u * e[2]) ** 2) - r)
        D = smin(D, d, k)
    tube(curve([(-5, -.4, 0, 3.4), (-1, -.5, 0, 3.2), (3, .8, .2, 2.7), (7, 2.2, .3, 2.1), (11, 2.4, .2, 1.4), (14, 1.2, .1, .7)]), .5, 1.9)
    F = [((4, 1.2, 1.6), (9, 5.6, 4.2), (13.5, 6.4, 6.0), .95, .36), ((5, 1.6, -1.6), (10, 4.8, -4.6), (14, 4.2, -6.6), .9, .34), ((8, 2.4, .8), (13, 5.4, 1.6), (17.5, 5.2, 2.4), .8, .30), ((10, 2.2, -.6), (15, 2.2, -1.6), (19.5, -.4, -2.2), .8, .30), ((6, 1.6, 1.8), (10, 1.0, 5.4), (13, -1.6, 7.4), .8, .28), ((11, 2.2, .6), (15.5, .2, 1.6), (18, -3.4, 2.2), .7, .26), ((5, 1.5, -2.0), (8, .2, -5.4), (10, -2.8, -7.2), .75, .28), ((3, 2.4, .2), (5.5, 6.4, -.6), (7.4, 8.8, -1.4), .7, .26)]
    for a, b, c, r0, r1 in F:
        m = np.array(c) + (np.array(c) - np.array(b)) * .16; Q = curve([(*a, r0), (*((np.array(a) + b) / 2 + rng.normal(0, .3, 3)), r0 * .8), (*b, (r0 + r1) / 2 * .8), (*c, r1)], 16); Q[:, 3] *= 1 + .22 * np.sin(np.arange(16) * 1.5 + rng.random() * 6); tube(Q, .9); D = smin(D, np.sqrt((X - m[0]) ** 2 + (Y - m[1]) ** 2 + (Z - m[2]) ** 2) - r1 * 1.75, .5)
    D += .22 * n2; mk = lambda F_, lv, g=.7: marching_cubes(ni.gaussian_filter(F_, g), lv, gradient_direction="ascent"); P, T, _, _ = mk(D, 0.); P = P * st + [-6, -9, -9]; lab, k = ni.label(D < 0); print("  pieces", k)
    e = ni.gaussian_filter(D, .8); N = np.stack([ni.map_coordinates(g, ((P - [-6, -9, -9]) / st).T, order=1) for g in np.gradient(e)], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    # loose drops: where they are and where they are heading
    k = 120; u = rng.uniform(.25, 1, k) ** .7; dr = np.stack([np.ones(k), rng.normal(.18, .30, k), rng.normal(0, .36, k)], 1); p = dr * (u * 24)[:, None] + [2, 1.2, 0]; p[:, 1] -= (u * 24) ** 2 * .009; r = rng.uniform(.10, .26, k) + .28 * (rng.random(k) > .84); B = {"pos": P.astype(np.float32), "nor": N.astype(np.float32), "tri": T.astype(np.uint32), "drops": np.concatenate([p, r[:, None], dr], 1).astype(np.float32)}
    OUT.mkdir(parents=True, exist_ok=True); bl, meta, off = [], {}, 0
    for q, a in B.items(): b = np.ascontiguousarray(a).tobytes(); meta[q] = {"off": off, "len": a.size, "type": str(a.dtype)}; bl.append(b); off += len(b)
    (OUT / "splash.bin").write_bytes(b"".join(bl)); (OUT / "splash.json").write_text(json.dumps({"arrays": meta})); print("  splash", len(P), "points", round(off / 1e6, 2), "MB")


if __name__ == "__main__":
    main()
