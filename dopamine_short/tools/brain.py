"""
tools/brain.py -- the film's brain is a real one: the 100-micron ex vivo MRI of Edlow et al. 2019 (OpenNeuro ds002179, CC0), in MNI space.

    MRI=<folder with syn_mni_500.nii.gz and syn_mni_200.nii.gz> python3 -m tools.brain surface     -> assets/brain/brain.bin/.json   the outer surface, with occlusion and depth
                                                                 python3 -m tools.brain volume      -> assets/brain/vol.bin/.json     a small 3D texture for the moving cut
                                                                 python3 -m tools.brain slices      -> assets/brain/axial.webp, ...   the sharp sections (midbrain level, head cutaway)
Units in the files: cm, x to the person's left, y up, z forward, origin at MNI (0, 0, 0) (the anterior commissure).
"""
from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import numpy as np
from scipy import ndimage as ni

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "brain"
MRI = Path(os.environ.get("MRI", "/tmp/claude-0/s/454959934498/scratchpad/brain"))


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def load(mm=500):
    """-> volume (float32), matrix voxel -> MNI mm"""
    import nibabel as nib
    n = nib.load(MRI / f"syn_mni_{mm}.nii.gz"); return np.asarray(n.dataobj, np.float32), n.affine


def to_film(P):
    """MNI mm (x right, y front, z up) -> film cm (x left, y up, z front)"""
    return np.stack([-P[:, 0], P[:, 2], P[:, 1]], 1) / 10


def dump(name, arrays, extra=None):
    blobs, meta, off = [], {}, 0
    for k, a in arrays.items():
        a = np.ascontiguousarray(a); b = a.tobytes(); pad = (-len(b)) % 4; meta[k] = {"off": off, "len": a.size, "type": str(a.dtype), "shape": list(a.shape)}; blobs.append(b + b"\0" * pad); off += len(b) + pad
    (OUT / f"{name}.bin").write_bytes(b"".join(blobs)); (OUT / f"{name}.json").write_text(json.dumps({"arrays": meta, **(extra or {})})); print(f"  {name}.bin {off / 1e6:.2f} MB")


def tissue(V):
    """the brain without the fluid, the bag it lay in and the stray threads of its skins"""
    m = ni.gaussian_filter(V, .6) > 14.5; m = ni.binary_opening(m, ni.generate_binary_structure(3, 1), 2); lab, n = ni.label(m); c = np.bincount(lab.ravel()); c[0] = 0; m = lab == c.argmax()
    m = ni.binary_dilation(m, iterations=1) & (V > 13.5); return ni.binary_fill_holes(m)


def rays(P, T, Pq, Nq, n=48, far=3., seed=1):
    from embreex import rtcore_scene as rtcs
    from embreex.mesh_construction import TriangleMesh
    s = rtcs.EmbreeScene(); TriangleMesh(s, P[T].astype(np.float32)); rng = np.random.default_rng(seed); a = np.zeros(len(Pq)); t = np.cross(Nq, [.13, .97, .21]); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.cross(Nq, t)
    for k in range(n):
        u, v = (k + rng.random(len(Pq))) / n, (k * .618034 + rng.random(len(Pq))) % 1; r, z = np.sqrt(u), np.sqrt(1 - u)
        d = t * (r * np.cos(6.2832 * v))[:, None] + b * (r * np.sin(6.2832 * v))[:, None] + Nq * z[:, None]
        h = np.asarray(s.run((Pq + Nq * .02).astype(np.float32), d.astype(np.float32), np.full(len(Pq), far, np.float32), query="DISTANCE")); a += np.minimum(h, far) / far
    return a / n


def normals(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): N[:, 0] += np.bincount(T[:, k], n[:, 0], len(P)); N[:, 1] += np.bincount(T[:, k], n[:, 1], len(P)); N[:, 2] += np.bincount(T[:, k], n[:, 2], len(P))
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def lap(n, T):
    import scipy.sparse as sp
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); W = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); W.data[:] = 1
    return sp.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W


def surface(target=520_000):
    import fast_simplification as fs
    from skimage.measure import marching_cubes
    t0 = time.time(); V, A = load(); m = tissue(V); print("tissue", int(m.sum() * .125 / 1000), "ml", round(time.time() - t0)); np.save(MRI / "mask500.npy", m)
    n = even(V, m); f = ni.gaussian_filter(np.where(ni.binary_dilation(m), np.clip(n, 0, 1.0), 0) .astype(np.float32), .62); f = np.where(ni.binary_erosion(m, iterations=7), 1., f); P, T, _, _ = marching_cubes(f, .66); P = (A[:3, :3] @ P.T).T + A[:3, 3]; P = to_film(P); T = T.astype(np.int64)
    if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * P[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    print("cubes", len(P), len(T), round(time.time() - t0)); W = lap(len(P), T)
    for _ in range(7): P = P + .55 * (W @ P - P); P = P - .56 * (W @ P - P)
    N = normals(P, T); a = rays(P, T, P, N, 24, 3.); print("light", round(time.time() - t0)); g = a
    for _ in range(4): g = np.maximum(g, W @ g * 1.2)
    vis = g > .02; T = T[vis[T].any(1)]; u, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P = P[u]; print("seen", len(T))
    # the largest piece only
    import scipy.sparse as sp
    k, lab = sp.csgraph.connected_components(lap(len(P), T), directed=False); big = np.bincount(lab).argmax(); T = T[lab[T[:, 0]] == big]; u, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P = P[u]
    P, T = fs.simplify(P.astype(np.float32), T.astype(np.int32), 1 - target / len(T)); T = T.astype(np.int64); P = P.astype(np.float64); print("simple", len(P), len(T), round(time.time() - t0))
    W = lap(len(P), T); N = normals(P, T); ao = rays(P, T, P, N, 96, 2.5); near = rays(P, T, P, N, 48, .5, 2)
    for _ in range(2): ao = .5 * ao + .5 * (W @ ao); near = .5 * near + .5 * (W @ near)
    # how far below the brain's own hull each point lies (0 on the crowns of the folds), from a closed-up mask
    hull = ni.binary_closing(np.pad(m[::2, ::2, ::2], 14), ni.generate_binary_structure(3, 1), 12)[14:-14, 14:-14, 14:-14]; D = ni.distance_transform_edt(hull) * .1; I = np.linalg.inv(A); q = (I[:3, :3] @ (np.stack([-P[:, 0], P[:, 2], P[:, 1]]) * 10) + I[:3, 3:4]) / 2
    dep = ni.map_coordinates(D, q, order=1); print("depth", np.percentile(dep, [5, 50, 95]).round(2), round(time.time() - t0))
    dump("brain", {"pos": P.astype(np.float32), "nor": np.round(N * 32000).astype(np.int16), "tri": T.astype(np.uint32), "ao": (np.clip(ao, 0, 1) * 255).astype(np.uint8), "near": (np.clip(near, 0, 1) * 255).astype(np.uint8), "dep": (np.clip(dep / 3, 0, 1) * 255).astype(np.uint8)})


# ---------------------------------------------------------------- colour: from the scanner's grey to a fresh brain
def even(V, m, sig=20):
    """take the slow drift of brightness out of the scan"""
    B = ni.gaussian_filter(np.where(m, V, 0), sig, truncate=2.5) / np.maximum(ni.gaussian_filter(m.astype(np.float32), sig, truncate=2.5), .05); return V / np.maximum(B, 5)


SN = np.array([[13.2, -6.3], [10.0, -9.0], [7.9, -12.6], [7.5, -16.6], [8.8, -20.8], [11.0, -24.6]])      # the middle of the substantia nigra at MNI z = -12 (mm: |x|, y), read off the 200-micron scan


def nigra(x, y, z=-12.):
    """0..1: how far inside the substantia nigra a point lies (MNI mm)"""
    x = np.abs(x); d = np.full(np.shape(x), 99.); n = len(SN) - 1
    for i in range(n):
        a, b = SN[i], SN[i + 1]; u = np.clip(((x - a[0]) * (b - a)[0] + (y - a[1]) * (b - a)[1]) / ((b - a) ** 2).sum(), 0, 1); w = 2.3 * np.sin(np.pi * np.clip((i + u) / n * .86 + .07, 0, 1)) ** .6; d = np.minimum(d, np.hypot(x - a[0] - u * (b - a)[0], y - a[1] - u * (b - a)[1]) - w)
    return ss(.55, -.75, d) * ss(-19.5, -17, z) * ss(-6.5, -9, z)


RAMP = np.array([[0, .10, .030, .028], [.30, .20, .070, .060], [.46, .50, .33, .27], [.60, .72, .56, .46], [.76, .89, .79, .69], [.92, .92, .83, .735], [1.04, .82, .63, .555], [1.18, .725, .525, .465], [1.45, .665, .455, .405], [1.8, .62, .41, .365]])


def flesh(n):
    """evened-out scan value -> sRGB of a fresh cut: cream white matter, rosy grey bark, brownish iron-rich cores"""
    return np.stack([np.interp(n, RAMP[:, 0], RAMP[:, k]) for k in (1, 2, 3)], -1)


def volume():
    V, A = load(); m = np.load(MRI / "mask500.npy"); n = even(V, m); lo = [int(np.flatnonzero(m.any(tuple(k for k in range(3) if k != a)))[0]) - 3 for a in range(3)]; hi = [int(np.flatnonzero(m.any(tuple(k for k in range(3) if k != a)))[-1]) + 4 for a in range(3)]
    q = n[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]; mm = m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]; q = np.where(ni.binary_dilation(mm, iterations=2), q, 0); o = A[:3, 3] + np.array(lo) * .5; print("  volume", q.shape, "corner", o, "percentiles", np.percentile(q[mm], [2, 25, 50, 75, 98]).round(2))
    b = (np.clip(q / 1.8, 0, 1) * 255 + .5).astype(np.uint8); (OUT / "vol.bin").write_bytes(np.ascontiguousarray(b.transpose(2, 1, 0)).tobytes()); (OUT / "vol.json").write_text(json.dumps({"dim": list(b.shape), "corner": o.tolist(), "step": .5, "sn": SN.tolist(), "ramp": RAMP.tolist()})); print("  vol.bin", round(b.size / 1e6, 1), "MB")


def vessels():
    """arteries and veins that run in the grooves: shortest ways over the real surface, thicker where many meet"""
    import scipy.sparse as sp
    J = json.loads((OUT / "brain.json").read_text())["arrays"]; b = (OUT / "brain.bin").read_bytes(); g = lambda k: np.frombuffer(b, J[k]["type"], J[k]["len"], J[k]["off"]).reshape(J[k]["shape"])
    P, T, N, dep = g("pos").astype(np.float64), g("tri").astype(np.int64), g("nor") / 32000., g("dep") / 255. * 3; rng = np.random.default_rng(4); e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); l = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1); de = (dep[e[:, 0]] + dep[e[:, 1]]) / 2
    cost = l * (1.6 - 1.25 * np.exp(-((de - .28) / .22) ** 2) + 1.6 * np.maximum(0, de - .7)); G = sp.csr_matrix((np.concatenate([cost, cost]), (np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]]))), shape=(len(P),) * 2)
    near = lambda q: int(np.argmin(np.linalg.norm(P - np.array(q), axis=1) + 9 * (dep > .8))); out = {"p": [], "r": [], "k": []}; nl = []
    sets = [((s * 5.6, -.6, 1.6), 0, lambda Q, s=s: (Q[:, 0] * s > 3.2) & (Q[:, 1] > -3.4), 64, .0135) for s in (1, -1)] + [((s * .7, 7.2, z), 1, lambda Q, s=s, z=z: (Q[:, 0] * s > .5) & (Q[:, 1] > 1.0) & (np.abs(Q[:, 2] - z) < 4.2), 30, .0175) for s in (1, -1) for z in (3.4, -2.6, -7.)] + [((s * 2.2, -4.4, -7.2), 0, lambda Q, s=s: (Q[:, 0] * s > .3) & (Q[:, 1] < -1.8) & (Q[:, 2] < -2.8), 26, .012) for s in (1, -1)]
    for root, kind, where, n, rad in sets:
        r0 = near(root); d, pre = sp.csgraph.dijkstra(G, indices=r0, return_predecessors=True); c = np.flatnonzero(where(P) & (dep < .45) & np.isfinite(d)); tg = rng.choice(c, n, replace=False); cnt = {}
        for t in tg:
            k = int(t)
            while k != r0 and k >= 0: q = int(pre[k]); cnt[(q, k)] = cnt.get((q, k), 0) + 1; k = q
        kids = {}
        for (a, b_), c_ in cnt.items(): kids.setdefault(a, []).append((c_, b_))
        st = [(r0, None)]
        while st:                                                          # chains: always carry on with the thickest child
            a, frm = st.pop(); path = ([frm] if frm is not None else []) + [a]; w = []
            while a in kids:
                ks = sorted(kids[a], reverse=True); w.append(ks[0][0]); [st.append((q, a)) for _, q in ks[1:]]; a = ks[0][1]; path.append(a)
            if len(path) < 6: continue
            X = P[path]; R = rad * np.array(([w[0]] * (len(path) - len(w)) if w else [1] * len(path)) + w, float)[:len(path)] ** .40
            for _ in range(5): X[1:-1] = (X[:-2] + 2 * X[1:-1] + X[2:]) / 4; R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
            X = X + N[path] * (R * .55 + .012)[:, None]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; m = max(4, int(L[-1] / .09)); s = np.linspace(0, L[-1], m); X = np.stack([np.interp(s, L, X[:, i]) for i in range(3)], 1); R = np.interp(s, L, R) * (1 - .55 * ss(.7, 1., s / L[-1])); wob = .02 * np.sin(s * 5 + rng.random() * 9); X += np.cross(np.gradient(X, axis=0), [.3, .5, .8]) * wob[:, None] * 4
            out["p"].append(X); out["r"].append(R); out["k"].append(np.full(m, kind)); nl.append(m)
    print("  vessels:", len(nl), "branches,", sum(nl), "points"); dump("vessels", {"pos": np.concatenate(out["p"]).astype(np.float32), "rad": np.concatenate(out["r"]).astype(np.float32), "kind": np.concatenate(out["k"]).astype(np.uint8), "len": np.array(nl, np.uint32)})


HEAD = dict(cut=84.62, x=0., s=(.93, .93, .907), o=(0., 82.75, 7.97))          # where the brain sits in her head: film = o + s * brain (cm)
PX = .0125                                                                # cm per pixel of the cut faces


def _smooth(shape, cell, seed):
    r = np.random.default_rng(seed); h, w = shape; a = r.random((h // cell + 3, w // cell + 3)); return np.clip(ni.zoom(a, cell, order=3)[:h, :w], 0, 1)


def _cells(shape, cell, seed):
    """distance to the nearest of scattered points, in cells; and that point's random number"""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); h, w = shape; gy, gx = np.mgrid[-1:h // cell + 2, -1:w // cell + 2]; P = np.stack([gy.ravel(), gx.ravel()], 1) + r.random((gx.size, 2)); y, x = np.mgrid[:h, :w]; d, k = cKDTree(P).query(np.stack([y.ravel(), x.ravel()], 1) / cell, k=2, workers=4)
    return d[:, 0].reshape(shape), d[:, 1].reshape(shape), r.random(len(P))[k[:, 0]].reshape(shape)


def _save(name, rgb, H, rough, alpha, px, sc=1.):
    from PIL import Image
    gy, gx = np.gradient(H, px); n = np.stack([-gx * sc, gy * sc, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=2, keepdims=True); q = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(np.dstack([q(rgb), q(alpha)])).save(OUT / f"{name}.webp", quality=93, method=4); Image.fromarray(np.dstack([q(n * .5 + .5), q(rough)])).save(OUT / f"{name}_n.webp", quality=94, method=4, exact=True); print("   ", name, rgb.shape)


def _levels():
    V, A = load(); m = np.load(MRI / "mask500.npy"); B = ni.gaussian_filter(np.where(m, V, 0), 20, truncate=2.5) / np.maximum(ni.gaussian_filter(m.astype(np.float32), 20, truncate=2.5), .05); return np.maximum(B, 5), m, A


def _brainlook(n, seed, gain=1.):
    """fresh tissue from the evened scan: colour, height, roughness"""
    f1, f2 = _smooth(n.shape, 28, seed), _smooth(n.shape, 5, seed + 1); c = flesh(n + (f2 - .5) * .035); c = c * (.95 + .10 * f1[..., None]); d1, _, r = _cells(n.shape, 26, seed + 2); spot = ss(.07, .035, d1) * (r > .82) * (n > .7) * (n < 1.02); c = c * (1 - .55 * spot[..., None] * np.array([.35, .9, .85]))      # little cut vessels
    return c, .030 * ss(.35, .75, n) + .010 * ni.gaussian_filter(n, 2) + .004 * f2, .50 - .06 * f1


def slices():
    from scipy.ndimage import map_coordinates as mc
    from PIL import Image
    Z = np.load(MRI / "planes200.npz"); B, m, A = _levels(); o5 = A[:3, 3]; off = np.array([-98.05, -134.05, -72.05]); bias = lambda x, y, z: mc(B, [(x - o5[0]) / .5, (y - o5[1]) / .5, (z - o5[2]) / .5], order=1, mode="nearest"); msk = lambda x, y, z: mc(m.astype(np.float32), [(x - o5[0]) / .5, (y - o5[1]) / .5, (z - o5[2]) / .5], order=1)
    # the level with the two dark patches, seen from above: u to her right (screen right), v to the front (up)
    px = .1; X0, X1, Y0, Y1 = -73, 73, -107, 77; x, y = np.meshgrid(np.arange(X0, X1, px), np.arange(Y1, Y0, -px)); a = (Z["a-12"] + Z["a-11"]) / 2; v = mc(a, [(y - off[1]) / .2, (x - off[0]) / .2], order=3, mode="nearest"); n = v / bias(x, y, 0 * x - 12); n = n + .35 * (n - ni.gaussian_filter(n, 3)); M = msk(x, y, 0 * x - 12)
    c, H, R = _brainlook(n, 5); sn = nigra(x, y); d1, d2, r = _cells(n.shape, 7, 40); f = _smooth(n.shape, 14, 41); fine = n - ni.gaussian_filter(n, 5); k = sn * np.clip(.80 + .35 * (1.0 - n) + .34 * (f - .5) - 2.6 * np.maximum(fine, 0) + .30 * ss(.5, .2, d1) * (r > .5), 0, .97); c = c * (1 - k[..., None]) + np.array([.085, .062, .060]) * k[..., None]
    rn = np.exp(-((np.hypot((np.abs(x) - 4.9) / 3.0, (y + 18.6) / 3.6)) / .9) ** 4); c = c * (1 - .30 * rn[..., None] * np.array([.05, .55, .60]))       # the red nuclei, a little rosy
    M = np.maximum(M, sn); al = np.maximum(ss(.35, .55, M) * ss(.30, .46, n), ss(0, .3, sn)); _save("axial", c, H + .004 * k, R, al, px / 10); np.save(MRI / "al.npy", al)
    # her head cut open: skin, fat, bone with its spongy middle, the dura, and the real brain behind it
    J = json.loads((ROOT / "assets/woman/head.json").read_text())["arrays"]; b = (ROOT / "assets/woman/head.bin").read_bytes(); g = lambda k_: np.frombuffer(b, J[k_]["type"], J[k_]["len"], J[k_]["off"]).reshape(J[k_]["shape"]); P, T = g("pos").astype(float), g("ptri").astype(np.int64); N = normals(P, T); u = (P[:, 1] > 79) & ~((np.abs(P[:, 0]) > 7.3) & (P[:, 1] < 84) & (P[:, 2] < 7)) & ~((P[:, 2] > 9) & (P[:, 1] < 83))
    from scipy.spatial import cKDTree
    tr = cKDTree(P[u]); PU, NU = P[u], N[u]
    def depth(Q): d, i = tr.query(Q, k=4, workers=4); w = 1 / (d + 1e-3) ** 2; w /= w.sum(1, keepdims=True); return -(((Q[:, None] - PU[i]) * NU[i]).sum(2) * w).sum(1)
    (sx, sy, sz), (ox, oy, oz) = HEAD["s"], HEAD["o"]; ZZ = np.arange(-4, 18, PX)
    for name, U, W in (("sag", ZZ, np.arange(93.4, HEAD["cut"], -PX)), ("floor", ZZ, np.arange(0, 9.4, PX))):
        uu, ww = np.meshgrid(U, W); sh = uu.shape; Q = np.stack([0 * uu + HEAD["x"], ww, uu] if name == "sag" else [ww, 0 * uu + HEAD["cut"], uu], -1).reshape(-1, 3); D = depth(Q).reshape(sh)
        if name == "sag": yy, zz = (uu - oz - .1) / .965 * 10, (ww - oy) / 1.075 * 10; v = mc((Z["s5"] + Z["s6"]) / 2, [(zz - off[2]) / .2, (yy - off[1]) / .2], order=3, mode="nearest"); xx = 0 * yy + 5.5
        else: yy, xx = (uu - oz) / sz * 10, -(ww - ox) / sx * 10; zz = 0 * yy + (HEAD["cut"] - oy) / sy * 10; v = mc(Z["a20"], [(yy - off[1]) / .2, (xx - off[0]) / .2], order=3, mode="nearest")
        n = v / bias(xx, yy, zz); n = n + .3 * (n - ni.gaussian_filter(n, 2)); M = msk(xx, yy, zz); seed = 60 if name == "sag" else 80; c, H, R = _brainlook(n, seed); H = H * 1.4
        w1, w2 = _smooth(sh, 60, seed + 5), _smooth(sh, 9, seed + 6); dd = D + (w1 - .5) * .10; br = ss(.35, .6, M) * ss(.36, .50, n) * ss(1.10, 1.17, dd); wet = np.array([.23, .075, .065]) * (.8 + .5 * w2[..., None]); c = wet * (1 - br[..., None]) + c * br[..., None]; H = -.09 * (1 - br) + H * br; R = np.where(br > .5, R, .30)
        def lay(a, b_, col, h, ro, e=.012):
            nonlocal c, H, R
            k_ = ss(a - e, a + e, dd) * ss(b_ + e, b_ - e, dd); c = c * (1 - k_[..., None]) + col * k_[..., None]; H = H * (1 - k_) + h * k_; R = R * (1 - k_) + ro * k_
        one = np.ones(sh + (1,)); f1, f2, fr = _cells(sh, 15, seed + 7); lay(1.06, 1.13, one * np.array([.80, .66, .60]), .02, .4)                          # dura
        p1, p2, pr = _cells(sh, 9, seed + 8); por = ss(.48, .22, p1) * ss(.60, .68, dd) * ss(.95, .87, dd) * (pr > .25); bone = np.array([.90, .845, .74]) * (.94 + .10 * w2[..., None]); bone = bone * (1 - por[..., None]) + np.array([.42, .12, .09]) * por[..., None]; lay(.46, 1.07, bone, .05 - .07 * por, .62)
        lob = ss(.0, .16, f2 - f1); fat = np.array([.93, .78, .52]) * (.80 + .22 * lob[..., None]) * (.95 + .10 * fr[..., None]); lay(.20, .43, fat, .03 * lob + .02, .38); lay(.425, .465, one * np.array([.80, .50, .44]), .03, .45)
        lay(-.2, .21, one * np.array([.70, .40, .30]) * (.92 + .16 * w2[..., None]), .045, .5); lay(-.2, .035, one * np.array([.55, .33, .24]), .045, .5)
        _save(name, c, H, R, ss(-.03, 0., D), PX)
    (OUT / "head.json").write_text(json.dumps({**HEAD, "z": [-4, 18], "y": [HEAD["cut"], 93.4], "w": 9.4}))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for a in sys.argv[1:] or ["surface", "volume", "vessels", "slices"]: globals()[a]()
