"""tools/mouse.py -- a house mouse: one smooth body from distance functions, its fur as combed strands, whiskers. -> assets/mouse/mouse.bin/.json. Units: cm; it looks along +z, feet on y = 0."""
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as ni
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

OUT = Path(__file__).resolve().parents[1] / "assets" / "mouse"; H = .052
LO, HI = np.array([-2.6, -.08, -5.0]), np.array([2.6, 5.0, 4.7])
smin = lambda a, b, k: np.minimum(a, b) - (np.maximum(k - np.abs(a - b), 0) / k) ** 2 * k * .25
ss = lambda x, a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))


def ell(P, c, r, tilt=0.):
    q = P - np.array(c); y, z = q[..., 1], q[..., 2]; C, S = np.cos(tilt), np.sin(tilt); q = np.stack([q[..., 0], y * C - z * S, y * S + z * C], -1) / np.array(r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / np.array(r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cap(P, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); e = b - a; t = np.clip(((P - a) @ e) / (e @ e), 0, 1); return np.linalg.norm(P - a - t[..., None] * e, axis=-1) - (ra + (rb - ra) * t)


def field(P):
    X = np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1)
    d = ell(X, (0, 1.95, -2.35), (1.72, 1.62, 2.05), .10); d = smin(d, ell(X, (0, 1.80, -.2), (1.36, 1.34, 1.9), -.12), 1.0); d = smin(d, ell(X, (0, 2.25, 1.35), (1.06, 1.06, 1.2), -.35), .8)
    d = smin(d, ell(X, (0, 2.72, 2.35), (.93, .88, 1.12), .10), .55); d = smin(d, cap(X, (0, 2.62, 2.7), (0, 2.34, 3.93), .74, .255), .35); d = smin(d, ell(X, (.36, 2.28, 3.30), (.36, .30, .46)), .26); d = smin(d, ell(X, (.52, 2.32, 2.65), (.44, .42, .6)), .30)
    d = smin(d, cap(X, (0, 2.10, 2.7), (0, 2.08, 3.62), .40, .16), .16)                                       # lower jaw
    d = np.maximum(d, -(np.linalg.norm((X - [.655, 2.90, 3.02]) * [1, 1, .9], axis=-1) - .20))                  # the eye's bed
    d = smin(d, ell(X, (1.20, 1.25, -2.0), (.66, 1.12, 1.22), -.3), .55)                                       # thigh
    paw = cap(X, (1.22, .22, -2.35), (1.34, .16, -.75), .22, .20)
    for k, x in enumerate((-.24, -.08, .08, .24)): paw = smin(paw, cap(X, (1.34 + x * .8, .16, -.8), (1.36 + x * 1.7, .09, -.34 + .05 * (1.5 - abs(k - 1.5))), .085, .062), .08)
    arm = cap(X, (.88, 1.25, .75), (.92, .62, .95), .40, .22); arm = smin(arm, cap(X, (.92, .62, .95), (.84, .16, 1.35), .20, .13), .15); hand = arm
    for k, x in enumerate((-.17, -.055, .06, .17)): hand = smin(hand, cap(X, (.84 + x * .7, .13, 1.40), (.84 + x * 1.7, .07, 1.72 - .05 * abs(k - 1.5)), .062, .046), .07)
    d = smin(d, hand, .22); d = smin(d, paw, .18)
    # ears: a thin cup that opens forwards and outwards
    c = np.array([.98, 3.62, 1.72]); n = np.array([.50, .30, .81]); n /= np.linalg.norm(n); u = np.cross([0, 1, 0], n); u /= np.linalg.norm(u); v = np.cross(n, u); q = X - c; a, b, w = q @ u, q @ v, q @ n; r = np.sqrt((a / .88) ** 2 + (b / 1.02) ** 2); bowl = w + .34 - .46 * r ** 2
    ear = np.maximum(np.abs(bowl) - .055, (r - 1) * .85); ear = smin(ear, cap(X, (.62, 2.95, 1.75), (.80, 3.14, 1.62), .34, .22), .30); d = smin(d, ear, .16)
    return smin(d, np.linalg.norm((X - [.075, 2.44, 4.10]) * [1, 1.15, 1.], axis=-1) - .098, .10)


def main():
    g = [np.arange(LO[i], HI[i], H) for i in range(3)]; G = np.stack(np.meshgrid(*g, indexing="ij"), -1); D = np.concatenate([field(s) for s in np.array_split(G, 8)]); V, T, _, _ = marching_cubes(D, 0., gradient_direction="ascent"); dN = [ni.gaussian_filter(q, .7) for q in np.gradient(D)]; N = np.stack([ni.map_coordinates(q, V.T, order=1) for q in dN], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; P = V * H + LO
    if (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    ao = np.clip(ni.map_coordinates(ni.gaussian_filter(np.clip(D, -.6, .6), 5), V.T, order=1) * 1.6 + .62, 0, 1); ax = np.abs(P[:, 0])
    ear = ss(P[:, 1], 3.05, 3.35) * ss(ax, .5, .72) * ss(P[:, 2], 2.9, 2.6) * ss(P[:, 2], .85, 1.15); nose = ss(np.linalg.norm(P - [0, 2.45, 4.16], axis=1), .235, .16); paw = np.maximum(ss(P[:, 1], .36, .20) * ss(P[:, 2], -2.6, -2.2), ss(P[:, 1], .62, .30) * ss(P[:, 2], .7, 1.0)); w = ss(P[:, 2] * .8 + P[:, 1] * .25, 1.0, 2.4)
    # fur: roots by area, combed back along the body, shorter on the face
    rng = np.random.default_rng(3); A = P[T]; ar = .5 * np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1); bare = np.maximum.reduce([ear * .97, nose, paw])[T].mean(1); c = A.mean(1); face = ss(c[:, 2], 1.6, 3.0); pr = ar * (1 - bare) * (1 + 1.4 * face); n = 82000; t = rng.choice(len(T), n, p=pr / pr.sum()); a, b = np.sqrt(rng.random(n)), rng.random(n); bw = np.stack([1 - a, a * (1 - b), a * b], 1); R = (A[t] * bw[..., None]).sum(1); M = (N[T[t]] * bw[..., None]).sum(1); M /= np.linalg.norm(M, axis=1, keepdims=True)
    eye = np.linalg.norm(np.stack([np.abs(R[:, 0]) - .655, R[:, 1] - 2.90, R[:, 2] - 3.02], 1), axis=1); k = eye > .265; R, M = R[k], M[k]; n = len(R); fc = ss(R[:, 2], 1.8, 3.4); d = np.stack([.30 * np.sign(R[:, 0]) * np.minimum(1, np.abs(R[:, 0])), -.30 - .15 * fc, -1. + 0 * fc], 1); lk = ni.gaussian_filter(rng.normal(0, 1, (40, 40, 60, 3)), (1.1, 1.1, 1.1, 0)) * 4.2; ix = np.clip(((R - LO) / (HI - LO) * [39, 39, 59]).astype(int), 0, [39, 39, 59]); d = d + .34 * lk[ix[:, 0], ix[:, 1], ix[:, 2]] + rng.normal(0, .13, (n, 3)); d -= M * (d * M).sum(1, keepdims=True); d /= np.linalg.norm(d, axis=1, keepdims=True)
    L = (.46 * (1 - fc) + .155 * fc) * rng.uniform(.65, 1.15, n) * (1 - .62 * ss(R[:, 1], 2.95, 3.35) * ss(R[:, 2], .7, 1.2) * ss(np.abs(R[:, 0]), .55, .75) * ss(R[:, 2], 2.6, 2.3)) * (1 + .5 * ss(np.abs(R[:, 0]), .6, .3) * ss(R[:, 1], 3.0, 3.4) * ss(R[:, 2], 1.0, 1.8)); K = 4; S = np.zeros((n, K, 3)); p = R - M * .02; q = d + M * (.55 - .15 * fc)[:, None]
    for i in range(K): S[:, i] = p; q /= np.linalg.norm(q, axis=1, keepdims=True); p = p + q * (L / (K - 1))[:, None]; q = q - M * .22 + [0, -.05, 0]
    # whiskers
    Wk = []
    for s in (1, -1):
        for i in range(15):
            y, z = 2.52 - .13 * (i % 4), 3.76 - .14 * (i // 4) - .03 * (i % 4); p = np.array([s * (.27 + .05 * (i // 4)), y, z]); q = np.array([s * 1., .28 - .22 * (i % 4) + rng.normal(0, .06), .28 - .24 * (i // 4)]); q /= np.linalg.norm(q); ln = rng.uniform(1.5, 2.5) * (1 - .12 * (i // 4)); w_ = []
            for j in range(10): w_.append(p.copy()); p = p + q * ln / 9; q = q + np.array([-.02 * s, -.055, -.05]); q /= np.linalg.norm(q)
            Wk.append(w_)
    hw = lambda Z: ss(Z[..., 2] * .8 + Z[..., 1] * .25, 1.0, 2.4); belly = ss(R[:, 1], 1.35, .75) * ss(M[:, 1], .1, -.35); O = {"pos": P, "nor": N, "ao": ao, "kind": np.stack([ear, nose, paw], 1), "w": w, "fur": S, "furw": hw(S), "furr": rng.random(n), "belly": belly, "whisk": np.array(Wk)}
    OUT.mkdir(parents=True, exist_ok=True); bl, meta, off = [], {}, 0
    for q, a in {**{k: v.astype(np.float32) for k, v in O.items()}, "tri": T.astype(np.uint32)}.items(): b = np.ascontiguousarray(a).tobytes(); meta[q] = {"off": off, "len": int(a.size), "type": str(a.dtype), "shape": list(a.shape)}; bl.append(b); off += len(b)
    (OUT / "mouse.bin").write_bytes(b"".join(bl)); (OUT / "mouse.json").write_text(json.dumps({"arrays": meta})); print("  mouse", len(P), "points,", n, "hairs,", round(off / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
