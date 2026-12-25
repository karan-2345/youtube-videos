"""
tools/brain.py -- a human brain for the see-through head (cm, in the head's own space): two hemispheres, frontal, temporal and
occipital lobes, a finely ridged cerebellum and the stem that runs on down the neck. The folds are grown on the surface: a
labyrinth pattern (Swift-Hohenberg equation solved on the mesh) gives ridges of even width that meander like real gyri.
    python3 -m tools.brain  ->  assets/brain/brain.bin/.json   (about half a minute)
"""
import json
from pathlib import Path

import numpy as np
from scipy import sparse
from scipy.sparse.linalg import splu
from skimage.measure import marching_cubes

OUT = Path(__file__).resolve().parents[1] / "assets" / "brain"
S, C = 15.6, np.array([0, 85.7, 4.7])                 # length in cm, centre in the head


def ell(P, c, r): q = (P - np.array(c)) / np.array(r); k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((q / np.array(r)) ** 2).sum(-1)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k / 4
def smax(a, b, k): return -smin(-a, -b, k)


def cerebrum(P):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; A = np.stack([np.abs(x), y, z], -1)
    d = ell(A, (.200, .075, -.01), (.212, .290, .492)); d = smin(d, ell(A, (.165, .035, .24), (.178, .235, .255)), .10); d = smin(d, ell(A, (.13, .02, -.33), (.15, .19, .17)), .10)
    t = ell(A, (.285, -.135, .075), (.115, .115, .285)); d = smin(d, t, .035)
    d = smax(d, -.285 - y + .10 * z * z, .07); d = smax(d, -np.maximum(np.abs(x) - .008, -(y + .05)), .022)
    ax = A[..., 0]; g = np.abs((y + .055) - .30 * (z - .06)) * .95 - .004; cut = np.maximum(np.maximum(g, -(ax - .25)), np.maximum(z - .33, -(z + .17))); return smax(d, -cut, .03)


def main():
    OUT.mkdir(parents=True, exist_ok=True); h = .0068; X = [np.arange(a, b, h) for a, b in ((-.47, .47), (-.36, .42), (-.55, .55))]; P = np.stack(np.meshgrid(*X, indexing="ij"), -1).astype(np.float32)
    V, F, _, _ = marching_cubes(cerebrum(P), 0, spacing=(h,) * 3); V += np.array([x[0] for x in X]); F = F[:, ::-1]
    # keep the one big piece
    n = len(V); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); W = sparse.csr_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)); W.data[:] = 1; _, lab = sparse.csgraph.connected_components(W); k = np.bincount(lab).argmax(); keep = lab == k; m = -np.ones(n, int); m[keep] = np.arange(keep.sum()); V = V[keep]; F = m[F[keep[F].all(1)]]; n = len(V)
    # a little smoothing, then cotangent weights for an even pattern
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); W = sparse.csr_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)); W.data[:] = 1; D = np.asarray(W.sum(1)).ravel()
    for _ in range(6): V = V + .5 * (W @ V / D[:, None] - V)
    I, J, wt = [], [], []; ar = np.zeros(n)
    for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        u, v = V[F[:, b]] - V[F[:, a]], V[F[:, c]] - V[F[:, a]]; cr = np.linalg.norm(np.cross(u, v), axis=1); ct = np.clip((u * v).sum(1) / np.maximum(cr, 1e-12), -.5, 4); I += [F[:, b], F[:, c]]; J += [F[:, c], F[:, b]]; wt += [ct / 2, ct / 2]; np.add.at(ar, F[:, a], cr / 6)
    L = sparse.csr_matrix((np.concatenate(wt), (np.concatenate(I), np.concatenate(J))), (n, n)); L = L - sparse.diags(np.asarray(L.sum(1)).ravel())
    lam = 1.30 / S; rng = np.random.default_rng(5); q = rng.normal(0, 1, (n, 1)); q = smooth(W, D, q, 260)[:, 0]; q /= np.abs(q).max(); k2 = (2 * np.pi / lam) ** 2 * (1 + .55 * q);   # ridges a little wider here, narrower there
    r, dt = .80, .8; g = np.sqrt(1 / dt - r); Ma = sparse.diags(ar); LU = splu(((1 - 1j * g) * Ma + sparse.diags(1 / np.sqrt(k2)) @ L @ sparse.diags(1 / np.sqrt(k2))).tocsc(), permc_spec="MMD_AT_PLUS_A", options=dict(SymmetricMode=True))   # 1/(B^2 + g^2) = Im(1/(B - ig))/g: one light factorisation
    u = smooth(W, D, rng.normal(0, 1, (n, 1)), 6)[:, 0]; u *= .5 / u.std()
    for i in range(16): u = LU.solve((ar * (u / dt - u ** 3)).astype(complex)).imag / g
    u /= np.percentile(np.abs(u), 97); N = normals(V, F); d = cerebrum(V); void = np.abs(V[:, 0]) < .02
    s = np.clip((-u - .42) / .55, 0, 1); s = s * s * (3 - 2 * s); crown = np.clip(u, -1, 1); dep = .0205 * s - .0055 * crown; dep[void] *= .3; U = V - N * dep[:, None]; fold = s; print(f"  cerebrum: {n} vertices, folds {s.mean():.2f}", d.std().round(4))
    # cerebellum with its fine leaves, and the stem down the neck
    h2 = .0052; X = [np.arange(a, b, h2) for a, b in ((-.32, .32), (-.40, -.08), (-.52, -.12))]; P = np.stack(np.meshgrid(*X, indexing="ij"), -1).astype(np.float32); A = P.copy(); A[..., 0] = np.abs(A[..., 0]); c = ell(A, (.135, -.225, -.325), (.165, .115, .150)); c = smax(c, -np.maximum(np.abs(P[..., 0]) - .004, .12 - np.hypot(P[..., 1] + .225, P[..., 2] + .325)), .02); wv = P[..., 1] * 1.0 + .35 * (P[..., 2] + .325) ** 2 + .25 * np.abs(P[..., 0]) ** 1.5; c = c + .0052 * (np.abs(np.sin(wv * 118)) ** .6 * -1 + .6)
    V2, F2, _, _ = marching_cubes(c, 0, spacing=(h2,) * 3); V2 += np.array([x[0] for x in X]); F2 = F2[:, ::-1]; f2 = np.clip(1 - np.abs(np.sin((V2[:, 1] + .35 * (V2[:, 2] + .325) ** 2 + .25 * np.abs(V2[:, 0]) ** 1.5) * 118)) ** .6, 0, 1) * .8
    K = 60; H = np.linspace(0, 1, 90); pts = []; ff = []
    for a in H:
        y = -.10 - 1.75 * a; zc = -.115 - .10 * np.clip(a * 3, 0, 1) - .03 * a; ra = .058 + .030 * np.exp(-((y + .235) / .055) ** 2) + .012 * np.exp(-((y + .36) / .05) ** 2) - .030 * np.clip((a - .16) * 5, 0, 1); q = np.linspace(0, 2 * np.pi, K, endpoint=False); rr = ra * (1 + .02 * np.sin(q * 2)); pts.append(np.stack([rr * np.cos(q), np.full(K, y), zc + rr * np.sin(q)], 1)); ff.append(np.full(K, .02 + .25 * (np.abs(np.sin(y * 160)) > .985)))
    V3 = np.concatenate(pts); i = np.arange(len(H) - 1)[:, None] * K + np.arange(K); j = np.arange(len(H) - 1)[:, None] * K + (np.arange(K) + 1) % K; F3 = np.concatenate([np.stack([i, j, i + K], -1).reshape(-1, 3), np.stack([j, j + K, i + K], -1).reshape(-1, 3)]); f3 = np.concatenate(ff)
    Vs, Fs, Ns, fo, o = [], [], [], [], 0
    for a, b, f in ((U, F, fold), (V2, F2, f2), (V3, F3, f3)):
        nn = normals(a, b)
        if (nn * (a - a.mean(0))).sum(1).mean() < 0: b = b[:, ::-1]; nn = -nn
        Vs.append(a); Fs.append(b + o); Ns.append(nn); fo.append(f); o += len(a)
    V, F, N, fo = np.concatenate(Vs), np.concatenate(Fs), np.concatenate(Ns), np.concatenate(fo); V = V * S + C; lo, hi = V.min(0), V.max(0); q = np.round((V - lo) / (hi - lo) * 65535).astype(np.uint16); nq = np.round(np.c_[N, fo * 2 - 1] * 127).astype(np.int8)
    if len(q) % 2: q = np.r_[q, q[-1:]]; nq = np.r_[nq, nq[-1:]]
    (OUT / "brain.bin").write_bytes(q.tobytes() + nq.tobytes() + F.astype(np.uint32).tobytes()); (OUT / "brain.json").write_text(json.dumps({"nv": len(q), "ni": int(F.size), "lo": lo.tolist(), "hi": hi.tolist()})); print(f"  {len(V)} vertices, {len(F)} triangles, {(OUT / 'brain.bin').stat().st_size / 1e6:.1f} MB; y {lo[1]:.1f}..{hi[1]:.1f}, x {lo[0]:.1f}..{hi[0]:.1f}, z {lo[2]:.1f}..{hi[2]:.1f}")


def smooth(W, D, q, n):
    for _ in range(n): q = .5 * q + .5 * (W @ q) / D[:, None]
    return q


def normals(V, F):
    n = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


if __name__ == "__main__": main()
