"""
tools/body.py -- the rest of the person: a posed hand with one pointing finger (skinned with MakeHuman's own CC0 weights,
painted like the face) and a white crew-neck T-shirt cut from the body's own surface.

    python3 -m tools.body             -> assets/human/hand.bin/.json, hand_albedo/normal/rough.webp, shirt.bin/.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.ndimage import distance_transform_edt, gaussian_filter

from tools import human as hu, mh
from tools.human import MIX, HERO, OUT, ao, fbm, normals, raster, ss, tris, worley

R = mh.MH / "mpfb2" / "rigs" / "standard"
TEXH = 4096


import tools.human as _hu
OUT = _hu.OUT = Path(__file__).resolve().parents[1] / "assets/hand"; OUT.mkdir(exist_ok=True)      # this film's own hand: no veins across the nail (the men's files are the windscreen Short's)
def dump(name, arrays, extra=None):
    blobs, meta, off = [], {}, 0
    for k, a in arrays.items():
        a = np.ascontiguousarray(a); b = a.tobytes(); pad = (-len(b)) % 4; meta[k] = {"off": off, "len": a.size, "type": str(a.dtype), "shape": list(a.shape)}; blobs.append(b + b"\0" * pad); off += len(b) + pad
    (OUT / f"{name}.bin").write_bytes(b"".join(blobs)); (OUT / f"{name}.json").write_text(json.dumps({"arrays": meta, **(extra or {})})); print(f"  {name}.bin {off / 1e6:.2f} MB")


def rot(a, th):
    a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * K @ K


def hand():
    V, VT, F, FT, G = mh.load(); H = mh.person(V, mix=MIX, details=HERO)
    rig = json.loads((R / "rig.default.json").read_text()); W = json.loads((R / "weights.default.json").read_text())["weights"]
    cube = lambda n: H[np.unique(F[G == n])].mean(0)
    names = ["lowerarm01.L", "lowerarm02.L", "wrist.L"] + [f"metacarpal{i}.L" for i in range(1, 5)] + [f"finger{i}-{k}.L" for i in range(1, 6) for k in (1, 2, 3)]
    hd = {n: cube(rig[n]["head"]["cube_name"]) if rig[n]["head"]["strategy"] == "CUBE" else None for n in names}; tl = {n: cube(rig[n]["tail"]["cube_name"]) if rig[n]["tail"]["strategy"] == "CUBE" else None for n in names}
    for n in names:                                                     # joints defined by single vertices or averages
        for d, k in ((hd, "head"), (tl, "tail")):
            if d[n] is None: d[n] = H[np.atleast_1d(rig[n][k].get("vertex_index", rig[n][k].get("vertex_indices")))].mean(0)
    wr = hd["wrist.L"]; idx, pin = hd["finger2-1.L"], hd["finger5-1.L"]
    pn = np.cross(idx - wr, pin - wr); pn /= np.linalg.norm(pn)
    pad = hd["finger1-3.L"]; pn *= np.sign(pn @ (hd["finger1-2.L"] - (idx + pin) / 2) + 1e-9)           # the thumb leans to the palm's side
    wd = np.zeros((len(V), len(names)))
    for j, n in enumerate(names):
        for v, w in W[n]: wd[v, j] = w
    body = G == "body"; on = wd.sum(1) > .3; f = body & on[F].all(1) & ((H[F].mean(1) - wr) @ ((wr - hd["lowerarm01.L"]) / np.linalg.norm(wr - hd["lowerarm01.L"])) > -17)
    F0, FT0 = F[f], FT[f]; pu, L = mh.compact(F0); uu, M = mh.compact(FT0); n, m = len(pu), len(uu); Sp = Su = None
    for _ in range(2): S, L = mh.catmull(n, L); n = S.shape[0]; Sp = S if Sp is None else S @ Sp; S, M = mh.catmull(m, M); m = S.shape[0]; Su = S if Su is None else S @ Su
    wn = wd[pu]; wn /= wn.sum(1, keepdims=True)
    J = {n: j for j, n in enumerate(names)}; par = {n: rig[n]["parent"] for n in names}
    def pose(flex, spread={}, thumb=((0, 0), (0, 0), (0, 0)), wrist=0.):
        """flex: finger -> three bends (degrees); returns the skinned control points and joints"""
        A = {}
        for n in names:
            R0 = np.eye(3)
            if n.startswith("finger") and not n.startswith("finger1"):
                i, k = int(n[6]), int(n[8]); d = tl[n] - hd[n]; d /= np.linalg.norm(d); R0 = rot(np.cross(d, pn), np.radians(flex[i][k - 1]))
                if k == 1: R0 = R0 @ rot(pn, np.radians(spread.get(i, 0)))
            elif n.startswith("finger1"):
                k = int(n[8]); d = tl[n] - hd[n]; d /= np.linalg.norm(d); across = pin - idx; across /= np.linalg.norm(across); a, b = thumb[k - 1]
                R0 = rot(np.cross(d, across), np.radians(a)) @ rot(np.cross(d, pn), np.radians(b))
            elif n == "wrist.L": d = idx - wr; R0 = rot(np.cross(d, pn), np.radians(wrist))
            p = par[n]; Rp, tp = A.get(p, (np.eye(3), np.zeros(3))); h = hd[n]; A[n] = (Rp @ R0, tp + Rp @ h - Rp @ R0 @ h)
        P = np.zeros((len(pu), 3))
        for n in names: Rn, t = A[n]; P += wn[:, [J[n]]] * (H[pu] @ Rn.T + t)
        q = lambda n, x: A[n][0] @ x + A[n][1]
        return P, {n: (q(n, hd[n]), q(n, tl[n])) for n in names}, A
    curl = {3: (72, 98, 60), 4: (78, 100, 60), 5: (80, 96, 55)}
    PA, JA, AA = pose({2: (4, 16, 10), **curl}, {2: 2}, ((26, -26), (26, -4), (40, 4)), -30)
    PB, JB, AB = pose({2: (12, 30, -12), **curl}, {2: 2}, ((26, -26), (26, -4), (40, 4)), -34)
    rest = Sp @ H[pu]; UV = Su @ VT[uu]
    def frame(P, Jn, A):
        """origin: the pad of the index finger; z along the finger's last bone, y out of the pad"""
        a, b = Jn["finger2-3.L"]; z = b - a; z /= np.linalg.norm(z); y = A["finger2-3.L"][0] @ pn; y -= z * (y @ z); y /= np.linalg.norm(y); x = np.cross(y, z); B = np.stack([x, y, z], 1)
        o = a + (b - a) * .62 + y * .72; return (P - o) @ B
    X = frame(Sp @ PA, JA, AA); XB = frame(Sp @ PB, JB, AB)
    pair = np.stack([L.reshape(-1), M.reshape(-1)], 1); uq, inv = np.unique(pair, axis=0, return_inverse=True); RT = inv.reshape(L.shape); pid = uq[:, 0]
    # every island of the old layout at its true size, packed on shelves
    lab = mh.islands(m, M); q = np.zeros((m, 2)); p3 = np.zeros((m, 3)); p3[M.reshape(-1)] = rest[L.reshape(-1)]; ids, cnt = np.unique(lab[M[:, 0]], return_counts=True); box = []
    area = lambda A, F: np.linalg.norm(np.cross(A[F[:, 1]] - A[F[:, 0]], A[F[:, 2]] - A[F[:, 0]]).reshape(len(F), -1), axis=1).sum()
    for i, c_ in zip(ids, cnt):
        f_ = M[lab[M[:, 0]] == i]; v = np.unique(f_); k = np.sqrt(area(p3, f_) / area(np.c_[UV, UV[:, :1] * 0], f_)); w = (UV[v] - UV[v].min(0)) * k; dn = 1.6 if np.linalg.norm(p3[v].mean(0) - tl['finger2-3.L']) < 9 else .8; w = w * dn; w = w[:, ::-1] if w[:, 1].max() > w[:, 0].max() else w; box.append([w[:, 1].max(), v, w]); print('  island', len(v), w.max(0).round(1))
    box.sort(key=lambda b: -b[0]); wid = max(b[2][:, 0].max() for b in box); best = None
    for W_ in np.linspace(wid + .3, wid * 3, 60):
        x = y = .15; hh = 0; pl = []
        for h_, v, w in box:
            if x + w[:, 0].max() > W_: x = .15; y += hh + .25; hh = 0
            pl.append((x, y)); x += w[:, 0].max() + .25; hh = max(hh, h_)
        side = max(W_, y + hh + .15)
        if best is None or side < best[0]: best = (side, pl)
    for (x, y), (h_, v, w) in zip(best[1], box): q[v] = (w + [x, y]) / best[0]
    print(f'  {TEXH / best[0]:.0f} texels/cm'); u2 = q[uq[:, 1]]
    T = tris(L); NA, NB = normals(X, T), normals(XB, T)
    dump("hand", dict(pos=X[pid].astype(np.float32), nor=NA[pid].astype(np.float32), posB=XB[pid].astype(np.float32), norB=NB[pid].astype(np.float32), uv=u2.astype(np.float32), tri=tris(RT).astype(np.uint32)))
    print(f"  hand: {len(X)} points, box {X.min(0).round(1)} {X.max(0).round(1)}")
    if "nopaint" in sys.argv: return X, T
    # paint, in the rest pose's coordinates
    NR = normals(rest, T); occ = ao(X, T, X, NA, rays=96, far=3.)
    img, mask = raster(u2, tris(RT), np.concatenate([rest[pid], NR[pid], uq * 0 + UV[uq[:, 1]], occ[pid][:, None]], 1).astype(np.float32), TEXH); m = mask > 0
    P, N, old, oc = (img[m][:, a:b].astype(np.float64) for a, b in ((0, 3), (3, 6), (6, 8), (8, 9)))
    from PIL import Image
    a = np.asarray(Image.open(mh.MH / "mpfb2/textures/mpfb_fingernails.jpg").convert("L"), np.float32) / 255; s = a.shape[0]; nail = ss(.35, .7, a[np.clip(((1 - old[:, 1]) * s).astype(int), 0, s - 1), np.clip((old[:, 0] * s).astype(int), 0, s - 1)])
    dors = ss(.15, -.35, N @ pn); palm = ss(.05, .5, N @ pn); n1, n2, n3 = fbm(P, .6, 3), fbm(P, 2.4, 11), fbm(P, 8., 23)
    joint = np.zeros(len(P)); Hh = np.zeros(len(P))
    for i in range(1, 6):
        for k in (1, 2, 3):
            n = f"finger{i}-{k}.L"; c, d = hd[n], tl[n] - hd[n]; d /= np.linalg.norm(d); q = P - c; s_ = q @ d; r = np.linalg.norm(q - np.outer(s_, d), axis=1); near = ss(1.25, .8, r); w = s_ + .10 * (n2 - .5) + .05 * (n3 - .5)
            joint = np.maximum(joint, near * np.exp(-(s_ / .55) ** 2) * (1 if k > 1 else .7))
            if k > 1:
                for o, g in ((0, 1.), (.16, .5), (-.17, .45)): Hh -= .030 * g * near * palm * np.exp(-((w - o) / .028) ** 2)
                for o in (-.42, -.28, -.15, -.03, .09, .22, .34): Hh -= .018 * near * dors * np.exp(-((w - o - .10 * np.sin(r * 3 + i)) / .030) ** 2) * (.5 + n2)
            else: Hh -= .024 * near * palm * np.exp(-((w - 1.9) / .035) ** 2)
    hb = .22 + .34 * joint + .22 * palm + (n1 - .5) * .3 + (n2 - .5) * .28 + (n3 - .5) * .18
    for i in range(1, 6): hb += .28 * ss(1.6, .5, np.linalg.norm(P - tl[f"finger{i}-3.L"], axis=1))
    mel = .10 + (n1 - .5) * .12 + .10 * dors * joint; base = np.array([.955, .81, .73])
    lin = base ** 2.2 * np.exp(-mel[:, None] * np.array([.30, .62, 1.02]) - hb[:, None] * np.array([.16, .86, .70]))
    vein = np.abs(fbm(P * [1, 1, 1], .55, 41, 3) - .5); lin *= 1 - (ss(.022, .0, vein) * dors * .02 * (1 - nail))[:, None] * np.array([1.4, .8, .5])
    nc = np.array([.90, .66, .62]) ** 2.2; lin = lin * (1 - .55 * nail[:, None]) + nc * .55 * nail[:, None]
    po = worley(P, 20., 141); Hh += (1 - nail) * (.0016 * ss(0, .3, po[:, 1] - po[:, 0]) + .008 * (n3 - .5)) + .0015 * ss(.022, .0, vein) * dors * (1 - nail)
    rough = .56 - .10 * nail + .05 * (n3 - .5) - .05 * palm; idx_ = distance_transform_edt(~m, return_distances=False, return_indices=True)
    fl = lambda v, c=1: (lambda Z: (Z.__setitem__(m, v.reshape(-1, c)), Z)[1][tuple(idx_)])(np.zeros((TEXH, TEXH, c), np.float32))
    C, HH, RR, AA_ = fl(np.clip(lin, 0, 1) ** (1 / 2.2), 3), fl(Hh)[..., 0], fl(rough)[..., 0], fl(np.clip(oc, 0, 1))[..., 0]
    px = img[..., :3][tuple(idx_)]; du = np.linalg.norm(np.roll(px, -1, 1) - np.roll(px, 1, 1), axis=2) / 2; dv = np.linalg.norm(np.roll(px, -1, 0) - np.roll(px, 1, 0), axis=2) / 2
    du, dv = (np.clip(gaussian_filter(np.clip(d, 1e-4, .2), 5), 2e-3, .2) for d in (du, dv))
    gx, gy = np.clip((np.roll(HH, -1, 1) - np.roll(HH, 1, 1)) / (2 * du), -1.2, 1.2), np.clip((np.roll(HH, -1, 0) - np.roll(HH, 1, 0)) / (2 * dv), -1.2, 1.2)
    nn = np.stack([-gx, gy, np.ones_like(gx)], -1); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    hu.save("hand_albedo.webp", C, 92); hu.save("hand_normal.webp", nn * .5 + .5, 93); hu.save("hand_rough.webp", np.stack([gaussian_filter(AA_, 1), RR, np.ones_like(RR)], -1), 90)
    return X, T


def shirt():
    V, VT, F, FT, G = mh.load(); H = mh.person(V, mix=MIX, details=HERO); body = G == "body"; c = H[F].mean(1)
    f = body & (c[:, 1] > 18) & (c[:, 1] < 74) & (np.abs(c[:, 0]) < 33); F0 = F[f]
    sh = H[np.unique(F[G == "joint-l-shoulder"])].mean(0); el = H[np.unique(F[G == "joint-l-elbow"])].mean(0); ax = (el - sh) / np.linalg.norm(el - sh); ln = np.linalg.norm(el - sh)
    pu, L = mh.compact(F0); P = H[pu]; n = len(pu)
    for _ in range(2): S, L = mh.catmull(n, L); n = S.shape[0]; P = S @ P
    e = np.concatenate([L[:, [0, 1]], L[:, [1, 2]], L[:, [2, 3]], L[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); W = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); W.data[:] = 1; W = sp.diags(1 / np.asarray(W.sum(1)).ravel()) @ W
    T = tris(L); raw = P.copy()
    for _ in range(260): P = P + .6 * (W @ P - P)
    N = normals(P, T); arm = np.zeros(n)
    # cloth hangs: an offset that grows down the chest, with folds from the shoulder seams and under the arms
    down = ss(62, 36, P[:, 1]); xs = np.abs(P[:, 0]); q = np.stack([P[:, 0] * .55 + 4 * fbm(P, .07, 5), P[:, 1] * .16, P[:, 2] * .30], 1)
    f1 = 1 - np.abs(2 * fbm(q, .42, 9, 3) - 1); f2 = 1 - np.abs(2 * fbm(P * [.5, .35, .5] + 3 * fbm(P, .1, 21)[:, None], .5, 19, 3) - 1)
    pitd = np.exp(-((xs - 15) ** 2 + (P[:, 1] - 48) ** 2) / 90.); off = .55 + 1.1 * down + (.35 + .9 * down + .8 * pitd) * (f1 - .6) * 1.4 + .35 * (f2 - .6) * (1 - .5 * down)
    P = P + N * off[:, None]; P[:, 2] += 1.4 * down * ss(-2, 8, P[:, 2])
    # never under the skin
    N = normals(P, T); d = ((raw - P) * N).sum(1); P += N * np.maximum(0, d + .30)[:, None]
    for _ in range(4): P = P + .5 * (W @ P - P)
    # neckline: rays from inside the neck, dipping at the throat and rising over the shoulders to the nape
    from tools.human import Surf; Sf = Surf(P, T); K = 240; th = np.arange(K) / K * 2 * np.pi; O = np.array([0, 64.3, 1.6])
    EL = lambda az: np.radians(np.interp(np.degrees(az), [0, 20, 45, 70, 90, 115, 140, 180], [-24, -21, -8, 8, 14, 17, 17, 16]))
    el = EL(np.minimum(th, 2 * np.pi - th)); D = np.stack([np.sin(th) * np.cos(el), np.sin(el), np.cos(th) * np.cos(el)], 1); t, w = Sf.hit(np.repeat(O[None], K, 0), D); C = Sf.at(t, w)
    for _ in range(14): C = (np.roll(C, 1, 0) + 2 * C + np.roll(C, -1, 0)) / 4
    Nc = Sf.at(t, w, Sf.N); Nc /= np.linalg.norm(Nc, axis=1, keepdims=True)
    for _ in range(14): Nc = (np.roll(Nc, 1, 0) + 2 * Nc + np.roll(Nc, -1, 0)) / 4
    ctr = O; nrm = np.array([0, 1., 0]); rs = np.linalg.norm(C - ctr, axis=1)
    tn = np.roll(C, -1, 0) - np.roll(C, 1, 0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); up = np.cross(tn, Nc); up *= np.sign(up @ nrm)[:, None]; up /= np.linalg.norm(up, axis=1, keepdims=True); Nc = np.cross(up, tn); Nc *= np.sign((Nc * D).sum(1))[:, None]
    # the ribbed band: a flat ring, a rounded edge at the top
    prof = [(-.85, .10), (-.80, .24), (-.35, .30), (.15, .30), (.55, .27), (.72, .17), (.74, .0), (.62, -.14), (.1, -.20), (-.6, -.2)]; band = np.stack([C + up * a + Nc * (b + .05) for a, b in prof], 1); k = len(prof)
    I = []; 
    for i in range(K):
        for j in range(k - 1): a, b = i * k + j, ((i + 1) % K) * k + j; I += [[a, b, b + 1], [a, b + 1, a + 1]]
    I = np.array(I); B = band.reshape(-1, 3); nb = normals(B, I); 
    if (nb * (B - np.repeat(C, k, 0))).sum(1).mean() < 0: I = I[:, ::-1]; nb = -nb
    v = P - O; rho = np.hypot(v[:, 0], v[:, 2]); keep = ~((np.arctan2(v[:, 1], rho) > EL(np.arctan2(np.abs(v[:, 0]), v[:, 2])) - .02) & (rho < 17) & (P[:, 1] > 54)); sleeve = ((np.abs(P) * [1, 0, 0] + P * [0, 1, 1]) - sh) @ ax < ln * .62
    T = T[keep[T].all(1) & sleeve[T].all(1) & (P[T][:, :, 1].min(1) > 22)]; use, T2 = np.unique(T, return_inverse=True); T2 = T2.reshape(-1, 3); P = P[use]; N = normals(P, T2); oc = ao(P, T2, P, N, rays=64, far=5.)
    dump("shirt", dict(pos=P.astype(np.float32), nor=N.astype(np.float32), ao=oc.astype(np.float32), tri=T2.astype(np.uint32), bpos=B.astype(np.float32), bnor=nb.astype(np.float32), bu=np.repeat(np.arange(K) / K, k).astype(np.float32), btri=I.astype(np.uint32)), {"o": O.tolist()})
    print(f"  shirt: {len(use)} points; band radius {rs.min():.1f}..{rs.max():.1f}, front {C[0].round(1)}, back {C[K // 2].round(1)}")
    return P, T2, B, I


def arms():
    """the bare arms below the sleeves (both), for shots a couple of metres away"""
    V, VT, F, FT, G = mh.load(); H = mh.person(V, mix=MIX, details=HERO); c = H[F].mean(1); L = []
    sh, el = (H[np.unique(F[G == f"joint-l-{n}"])].mean(0) for n in ("shoulder", "elbow")); ax = (el - sh) / np.linalg.norm(el - sh); ln = np.linalg.norm(el - sh)
    along = (np.abs(c) * [1, 0, 0] + c * [0, 1, 1] - sh) @ ax; f = (G == "body") & (along > ln * .30) & (np.abs(c[:, 0]) > abs(sh[0])) & (c[:, 1] > el[1] - 45); pu, L = mh.compact(F[f]); P = H[pu]; n = len(pu)
    S, L = mh.catmull(n, L); P = S @ P; T = tris(L); N = normals(P, T); oc = ao(P, T, P, N, rays=48, far=4.)
    dump("arms", dict(pos=P.astype(np.float32), nor=N.astype(np.float32), ao=oc.astype(np.float32), tri=T.astype(np.uint32))); print(f"  arms: {len(P)} points, box {P.min(0).round(1)} {P.max(0).round(1)}")


if __name__ == "__main__":
    if len(sys.argv) < 2 or "arms" in sys.argv: arms()
    if "arms" in sys.argv: sys.exit()
    if "shirt" not in sys.argv: hand()
    if "hand" not in sys.argv: shirt()
