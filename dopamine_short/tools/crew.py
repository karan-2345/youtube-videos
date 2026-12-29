"""
tools/crew.py -- whole people who can be posed: uniform shirt with collar, cuffs and shoulder boards, trousers, belt, shoes and
hands with fingers that grip, all cut from the MakeHuman body (CC0) and tied to its own rig (skinned at run time by
scenes/3d/lib/crew.js). Same centimetres as the head (tools/human.py), so the head sits on the collar by itself.

    python3 -m tools.crew             -> assets/human/crew.bin/.json
"""
from __future__ import annotations

import json
import sys

import numpy as np
import scipy.sparse as sp

from tools import mh, people
from tools.body import R as RIGS, dump
from tools.human import HERO, MIX, OUT, Surf, ao, fbm, normals, ss, tris

BONES = (["root", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "neck03", "head"]
         + [f"{b}.{s}" for s in "LR" for b in (["pelvis", "clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist"]
            + [f"metacarpal{i}" for i in range(1, 5)] + [f"finger{i}-{k}" for i in range(1, 6) for k in (1, 2, 3)]
            + ["upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot"])])
BI = {b: i for i, b in enumerate(BONES)}


class Body:
    def __init__(self):
        V, self.VT, self.F, self.FT, self.G = mh.load(); self.H = H = people.base(V); F, G = self.F, self.G
        self.rig = rig = json.loads((RIGS / "rig.default.json").read_text()); W = json.loads((RIGS / "weights.default.json").read_text())["weights"]
        def J(n, k):
            s = rig[n][k]
            if s["strategy"] == "CUBE": return H[np.unique(F[G == s["cube_name"]])].mean(0)
            return H[np.atleast_1d(s.get("vertex_index", s.get("vertex_indices")))].mean(0)
        self.hd = {b: J(b, "head") for b in BONES}; self.tl = {b: J(b, "tail") for b in BONES}
        up = {}
        def home(n):                                                     # a small bone's weight goes to the nearest kept one above it
            while n not in BI:
                n = {"breast.L": "spine02", "breast.R": "spine02"}.get(n) or rig[n]["parent"] or "root"
            return n
        self.parent = {b: (home(rig[b]["parent"]) if rig[b]["parent"] else None) for b in BONES}
        w = np.zeros((len(V), len(BONES)))
        for n, vs in W.items():
            j = BI[home(n)]
            for v, x in vs: w[v, j] += x
        self.W = w / np.maximum(w.sum(1, keepdims=True), 1e-9); self.body = G == "body"; self.c = H[F].mean(1)

    def cut(self, sel, levels=2):
        """a piece of the body's surface, subdivided: points, quads, weights"""
        pu, L = mh.compact(self.F[sel]); n = len(pu); S = None
        for _ in range(levels): s, L = mh.catmull(n, L); n = s.shape[0]; S = s if S is None else s @ S
        return S @ self.H[pu], L, S @ self.W[pu], S, pu


def lap(n, L):
    e = np.concatenate([L[:, [0, 1]], L[:, [1, 2]], L[:, [2, 3]], L[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    W = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); W.data[:] = 1; return sp.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W


def top4(w):
    i = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, i, 1); q /= np.maximum(q.sum(1, keepdims=True), 1e-9); return i.astype(np.uint16), q.astype(np.float32)


def pack(out, name, P, T, w, extra=None, N=None, occ=True, far=6.):
    N = normals(P, T) if N is None else N; i, q = top4(w)
    out.update({name + "_pos": P.astype(np.float32), name + "_nor": N.astype(np.float32), name + "_si": i, name + "_sw": q, name + "_tri": T.astype(np.uint32),
                name + "_ao": (ao(P, T, P, N, rays=40, far=far) if occ else np.ones(len(P))).astype(np.float32)})
    for k, v in (extra or {}).items(): out[f"{name}_{k}"] = v.astype(np.float32)
    print(f"  {name}: {len(P)} points, {len(T)} triangles, {P.min(0).round(0)} {P.max(0).round(0)}")


def ridged(P, f, s, o=3): return 1 - np.abs(2 * fbm(P, f, s, o) - 1)


def near_w(Pq, P, w, k=6):
    from scipy.spatial import cKDTree
    d, i = cKDTree(P).query(Pq, k=k); a = 1 / (d + .05) ** 2; a /= a.sum(1, keepdims=True); return (w[i] * a[..., None]).sum(1)


def grid(nu, nv, closed):
    I = []
    for i in range(nu if closed else nu - 1):
        for j in range(nv - 1): a, b = i * nv + j, ((i + 1) % nu) * nv + j; I += [[a, b, b + 1], [a, b + 1, a + 1]]
    return np.array(I)


def arm_s(B, P):
    """0 at the shoulder, 1 at the elbow, 2 at the wrist, for points of either arm; and the vector from the arm's axis"""
    s = np.zeros(len(P)); rad = np.zeros_like(P); best = np.full(len(P), 1e9); Q = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]
    a, b, c = B.hd["upperarm01.L"], B.hd["lowerarm01.L"], B.hd["wrist.L"]
    for k, (p, q) in enumerate(((a, b), (b, c))):
        d = q - p; u = ((Q - p) @ d) / (d @ d); v = np.clip(u, -.6 if k == 0 else 0, 1 if k == 0 else 1.35); r = Q - p - np.outer(v, d); l = np.linalg.norm(r, axis=1)
        m = l < best; best[m] = l[m]; s[m] = k + u[m]; rad[m] = r[m]
    rad[:, 0] *= np.sign(P[:, 0]) + (P[:, 0] == 0); return s, rad


def rigid(w, a):
    """the waistband moves as one piece, so shirt, belt and trousers never cut through each other"""
    w *= (1 - a)[:, None]; w[:, BI["root"]] += a


def shirt(B, out):
    H, c = B.H, B.c; s, _ = arm_s(B, c); AJ = [BI[f"{b}.{q}"] for q in "LR" for b in ("upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist")]; HJ = [BI[b] for b in ("neck02", "neck03", "head")]; LJ = [BI[f"{b}.{q}"] for q in "LR" for b in ("upperleg01", "upperleg02")]
    fw = B.W[B.F].mean(1); hands = fw[:, [i for i, b in enumerate(BONES) if "finger" in b or "metac" in b]].sum(1)
    sel = B.body & (fw[:, HJ].sum(1) < .5) & (c[:, 1] < 72) & (hands < .02) & ((c[:, 1] > 5) | (np.abs(c[:, 0]) > 30)) & (fw[:, LJ].sum(1) < .6) & ~((np.abs(c[:, 0]) > 30) & (s > 1.99))
    P, L, w, _, _ = B.cut(sel); n = len(P); T = tris(L); W = lap(n, L); raw = P.copy(); s, rad = arm_s(B, P); aw = w[:, AJ].sum(1); 
    for _ in range(30): aw = W @ aw
    arm = ss(.35, .85, aw) * ss(-.05, .35, s)
    for _ in range(140): P = P + (.6 * (1 - .75 * arm))[:, None] * (W @ P - P)
    for _ in range(12): w = W @ w
    N = normals(P, T); down = ss(62, 30, P[:, 1]) * (1 - arm); xs = np.abs(P[:, 0]); waist = ss(24, 15, P[:, 1]) * (1 - arm)
    # the sleeve is a tube, wider than the arm; folds gather at the elbow, the armpit and the waist
    r = np.linalg.norm(rad, axis=1); want = np.interp(s, [0, .4, .9, 1.1, 1.6, 1.95], [7.4, 7.2, 6.6, 6.4, 5.6, 4.7]); inn = np.maximum(0, -rad[:, 0] * np.sign(P[:, 0]) + .5 * rad[:, 1] * 0) / np.maximum(r, 1e-6); grow = arm * np.maximum(0, want - r) * .85 * (1 - ss(.1, .6, inn) * ss(.75, .35, s))
    q = np.stack([P[:, 0] * .5 + 4 * fbm(P, .07, 5), P[:, 1] * .18, P[:, 2] * .32], 1)
    f1, f2 = ridged(q, .42, 9), ridged(P * [.5, .4, .5] + 3 * fbm(P, .1, 21)[:, None], .5, 19)
    # rings round the arm, bent by noise: the folds of a sleeve
    g = s * 11 + 3.2 * fbm(P, .16, 31) + .9 * fbm(P, .5, 33); rings = (1 - np.abs(np.sin(g * 1.7))) ** 1.6; el = np.exp(-((s - 1) / .30) ** 2) + .55 * np.exp(-((s - .25) / .25) ** 2) + .6 * np.exp(-((s - 1.75) / .22) ** 2) + .22
    pit = np.exp(-((xs - 16) ** 2 + (P[:, 1] - 47) ** 2) / 80.) * (1 - arm)
    off = (1 - arm) * (.55 + .9 * down + (.25 + .75 * down + .9 * pit) * (f1 - .6) * 1.35 + .30 * (f2 - .6)) * (1 - .55 * waist) + arm * (.25 + grow + (rings - .3) * 1.05 * el + .35 * (f2 - .6))
    P = P + N * off[:, None]; P[:, 2] += 1.0 * down * ss(-2, 8, P[:, 2]) * (1 - waist)
    N = normals(P, T); d = ((raw - P) * N).sum(1); P += N * np.maximum(0, d + .28)[:, None]
    for _ in range(3): P = P + .5 * (W @ P - P)
    if people.ME['sex'] == 'female':                                        # a loose jumper: one smooth hanging shape, not the body's own surface
        k = ((1 - arm) * ss(59, 50, P[:, 1]))[:, None]; NA, NY = 72, 60; Y0, Y1 = 8., 66.; zc = np.interp(P[:, 1], [10, 30, 45, 60], [.5, 1.5, 1.8, 1.5]); az = np.arctan2(P[:, 0], P[:, 2] - zc); r0 = np.hypot(P[:, 0], P[:, 2] - zc); ia = ((az / (2 * np.pi)) % 1 * NA).astype(int) % NA; iy = np.clip(((P[:, 1] - Y0) / (Y1 - Y0) * (NY - 1)).round().astype(int), 0, NY - 1); R = np.zeros((NY, NA)); m = arm < .3; np.maximum.at(R, (iy[m], ia[m]), r0[m])
        from scipy import ndimage as ni
        c = R > 0; R = ni.gaussian_filter(np.where(c, R, 0), (1, 1), mode=("nearest", "wrap")) / np.maximum(ni.gaussian_filter(c.astype(float), (1, 1), mode=("nearest", "wrap")), 1e-3)
        for q in range(NY - 2, -1, -1): R[q] = np.maximum(R[q], R[q + 1] - .035)         # the cloth hangs from where the body is widest
        R = ni.gaussian_filter(R, (3.4, 5.2), mode=("nearest", "wrap")); R *= np.interp(np.linspace(Y0, Y1, NY), [8, 14, 22, 40], [.80, .86, .97, 1.])[:, None]
        r1 = ni.map_coordinates(np.concatenate([R, R[:, :1]], 1), [np.clip((P[:, 1] - Y0) / (Y1 - Y0) * (NY - 1), 0, NY - 1), ((az / (2 * np.pi)) % 1) * NA], order=1); u = np.stack([np.sin(az), 0 * az, np.cos(az)], 1); fold = .34 * np.sin(az * 9 + 2.2 * fbm(P, .09, 77) * 3) * ss(46, 26, P[:, 1]) + .5 * (f1 - .6)
        q = np.stack([0 * zc, P[:, 1], zc], 1) + u * (r1 + .5 + fold)[:, None]; P = P * (1 - k) + q * k
        for _ in range(26): P = P + (.55 * (1 - arm * .8) * ss(64, 58, P[:, 1]))[:, None] * (W @ P - P)
    ap = B.hd["upperarm01.L"]; pd = np.hypot(np.abs(P[:, 0]) - (ap[0] - 1.5), (P[:, 1] - (ap[1] - 9.)) * .8); pm = ss(13, 5, pd); print("  armpit near", np.round(ap + [-1.5, -9, 0], 1), "softened points", int((pm > .5).sum()))
    for _ in range(90): P = P + (.6 * pm)[:, None] * (W @ P - P)                                                # the armpit is a smooth web of cloth: no flap to tear when the arm goes up
    Nt = normals(P, T); P = P - Nt * (2.0 * ss(17.2, 13.5, P[:, 1]) * (1 - arm))[:, None]                 # tucked in behind the belt
    # neckline
    if people.ME['sex'] == 'female': return crewneck(B, out, P, T, w, arm, s, W)
    Sf = Surf(P, T); K = 200; th = np.radians(np.linspace(3, 357, K)); O = np.array([0, 64.6, 1.7]); fo = np.minimum(th, 2 * np.pi - th)
    EL = lambda az: np.radians(np.interp(np.degrees(az), [0, 20, 45, 70, 90, 115, 140, 180], [-10, -9, -1, 9, 14, 18, 19, 19])); e = EL(fo)
    D = np.stack([np.sin(th) * np.cos(e), np.sin(e), np.cos(th) * np.cos(e)], 1); Bs = Surf(B.H, tris(B.F[B.body])); t, ww = Bs.hit(np.repeat(O[None], K, 0), D); C = Bs.at(t, ww) + D * .45
    def sm(A, k):
        for _ in range(k): A = np.concatenate([A[:1], (A[:-2] + 2 * A[1:-1] + A[2:]) / 4, A[-1:]])
        return A
    C = sm(C, 14); h = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); upv = np.array([0, 1., .16]); upv /= np.linalg.norm(upv)
    front = np.exp(-(np.degrees(fo) / 34) ** 2); top = C + upv * (2.9 - .3 * front)[:, None] - h * (.75 - .55 * front)[:, None]
    ln = 1.1 + 4.4 * front ** 1.3; side = np.sign(np.sin(th)); raw_e = C - upv * ln[:, None] + h * (1.6 + 1.2 * front)[:, None]; raw_e[:, 0] += side * 3.0 * np.exp(-(np.degrees(fo) / 20) ** 2)
    d = raw_e - O; dl = np.linalg.norm(d, axis=1); t, ww = Sf.hit(np.repeat(O[None], K, 0), d / dl[:, None]); X = Sf.at(t, ww); hitl = np.linalg.norm(X - O, axis=1); E = O + d / dl[:, None] * np.maximum(dl * .2, hitl + .55)[:, None]; E = sm(E, 6)
    prof = []
    for a in np.linspace(0, 1, 5): prof.append(C * (1 - a) + top * a - h * .05)
    prof.append(top + upv * .22 + h * .22); prof.append(top + upv * .10 + h * .62)
    o1 = top + h * .62; 
    for a in np.linspace(.12, 1, 9): prof.append(o1 * (1 - a) + E * a + (h * .55 + upv * .1) * (np.sin(np.pi * a) * .8)[..., None])
    prof.append(E - h * .30 + upv * .12); 
    for a in (.5, .1): prof.append(o1 * (1 - a) + E * a - h * .22 + h * .55 * np.sin(np.pi * a) * .8)
    col = np.stack(prof, 1); kp = col.shape[1]; CP = col.reshape(-1, 3); CI = grid(K, kp, False)
    if (normals(CP, CI) * np.repeat(h, kp, 0)).sum(1).reshape(K, kp)[:, 9].mean() < 0: CI = CI[:, ::-1]
    # keep the shirt below the neckline and above the trousers
    v = P - O; rho = np.hypot(v[:, 0], v[:, 2]); keep = ~((np.arctan2(v[:, 1], rho) > EL(np.arctan2(np.abs(v[:, 0]), v[:, 2])) + .03) & (rho < 13) & (P[:, 1] > 55))
    sh = ss(-1.2, -.5, s) * ss(.75, .35, s) * (np.abs(P[:, 0]) > 8) * (P[:, 1] > 30)                                       # the shoulder bends softly, so the cloth never tears
    for _ in range(190): w = w + sh[:, None] * (W @ w - w)
    rigid(w, ss(25, 17.5, P[:, 1]) * (1 - arm))
    T2 = T[keep[T].all(1) & (P[T][:, :, 1].min(1) > 9.5) | (arm[T].min(1) > .5)]; use, T2 = np.unique(T2, return_inverse=True); T2 = T2.reshape(-1, 3)
    pack(out, "shirt", P[use], T2, w[use], {"s": np.where(arm[use] > .02, s[use], -1)}); wc = near_w(CP, P, w)
    # the collar follows the chest and the neck half and half
    pack(out, "collar", CP, CI, wc, {"s": np.tile(np.arange(kp) / (kp - 1), K)}, occ=True, far=3.)
    # cuffs: a buttoned one at the wrist, a rolled one below the elbow
    for nm, s0, hw, th_ in (("cuffL", 1.86, 2.9, .34), ("rollL", 1.36, 2.3, .62)): sleeve_end(B, out, Sf, P, w, nm, s0, hw, th_)
    # shoulder boards
    nu, nv = 26, 11; u, v_ = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing="ij"); x = 8.6 + 9.2 * u; wid = 2.55 * np.where(u < .12, np.sqrt(np.clip(1 - ((.12 - u) / .12) ** 2, 0, 1)) * .75 + .25, 1); z = 1.0 - 1.0 * u + v_ * wid
    o = np.stack([x, np.full_like(x, 90.), z], -1).reshape(-1, 3); t, ww = Sf.hit(o, np.repeat([[0, -1., 0]], len(o), 0)); X = Sf.at(t, ww); X[:, 1] = np.maximum(X[:, 1], 40); X = X.reshape(nu, nv, 3)
    for _ in range(10): X[1:-1, 1:-1] = (X[:-2, 1:-1] + X[2:, 1:-1] + X[1:-1, :-2] + X[1:-1, 2:]) / 4
    up_ = np.array([.28, .95, 0]); edge = np.minimum(1, np.minimum((1 - np.abs(v_)) / .22, np.minimum(u, 1 - u) / .05)); lift = .34 + .42 * np.sqrt(np.clip(edge, 0, 1)); EP = (X + up_ * lift[..., None]).reshape(-1, 3); EI = grid(nu, nv, False)
    if (normals(EP, EI) @ up_).mean() < 0: EI = EI[:, ::-1]
    pack(out, "boardL", EP, EI, near_w(EP, P, w), {"s": u.reshape(-1)}, occ=False)
    # where the tie lies: down the front of the chest
    ty = np.linspace(61.2, 15.5, 40); o = np.stack([0 * ty, ty, 0 * ty + 60], 1); t, ww = Sf.hit(o, np.repeat([[0, 0, -1.]], 40, 0)); X = Sf.at(t, ww); zf = X[:, 2]
    for _ in range(30): zf = np.concatenate([zf[:1], np.maximum(zf[1:-1], (zf[:-2] + zf[2:]) / 2), zf[-1:]])
    X = np.stack([0 * ty, ty, zf + .7], 1); i, q_ = top4(near_w(X, P, w)); out.update(tie_pos=X.astype(np.float32), tie_si=i, tie_sw=q_)
    return P, T, w


def sleeve_end(B, out, Sf, P, w, nm, s0, hw, th_):
    a, b = B.hd["lowerarm01.L"], B.hd["wrist.L"]; d = (b - a) / np.linalg.norm(b - a); o = a + (b - a) * (s0 - 1); u = np.cross(d, [0, 1., 0]); u /= np.linalg.norm(u); v = np.cross(d, u); K2 = 72; th2 = np.arange(K2) / K2 * 2 * np.pi
    dirs = np.cos(th2)[:, None] * u + np.sin(th2)[:, None] * v; rr = []
    for off_ in (-hw * .9, 0, hw * .9):
        t, ww = Sf.hit(np.repeat((o + d * off_)[None], K2, 0), dirs); X = Sf.at(t, ww); r_ = np.where(t >= 0, np.linalg.norm(X - (o + d * off_), axis=1), np.nan); r_ = np.where(np.isnan(r_), np.nanmedian(r_), r_); rr.append(r_)
    r0 = np.median(rr, 0); 
    for _ in range(8): r0 = (np.roll(r0, 1) + 2 * r0 + np.roll(r0, -1)) / 4
    r0 = r0 * (.93 if nm == "cuffL" else 1.0); wav = .12 * np.sin(th2 * 3 + 1) + .08 * np.sin(th2 * 5)
    pf = [(-hw, -.1), (-hw, .55 * th_), (-hw * .92, th_), (-hw * .3, th_ * 1.1), (hw * .3, th_ * 1.1), (hw * .92, th_), (hw, .55 * th_), (hw, -.1), (hw * .9, -.55), (hw * .3, -.7)]
    if nm == "rollL": pf = [(-hw, -.1), (-hw, .6 * th_), (-hw * .8, th_), (-hw * .15, th_ * 1.05), (-hw * .02, th_ * .72), (hw * .12, th_ * 1.25), (hw * .8, th_ * 1.3), (hw, th_ * .8), (hw, -.1), (hw * .9, -.5), (hw * .3, -.6)]
    RP = np.stack([o + d * (x + (wav * (1.6 if nm == "rollL" else .4))[:, None]) + dirs * (r0 + y)[:, None] for x, y in pf], 1).reshape(-1, 3); RI = grid(K2, len(pf), True)
    if (normals(RP, RI) * np.repeat(dirs, len(pf), 0)).sum(1).mean() < 0: RI = RI[:, ::-1]
    pack(out, nm, RP, RI, near_w(RP, P, w), {"s": np.tile(np.array([x for x, _ in pf]) / hw, K2)}, far=3.)


def crewneck(B, out, P, T, w, arm, s, W):
    """a plain knitted top: a ribbed band that lies round the foot of the neck, and sleeves turned up over the forearm"""
    Sf, Bs = Surf(P, T), Surf(B.H, tris(B.F[B.body])); K = 192; az = (np.arange(K) / K * 2 * np.pi + np.pi) % (2 * np.pi); O = np.array([0, 62.3, 3.0])
    fa = np.degrees(np.minimum(az, 2 * np.pi - az)); sm_ = lambda e: [e := (np.roll(e, 1) + 2 * e + np.roll(e, -1)) / 4 for _ in range(40)][-1]; dr = lambda e: np.stack([np.sin(az) * np.cos(e), np.sin(e), np.cos(az) * np.cos(e)], 1)
    e0, e1 = (sm_(np.radians(np.interp(fa, [0, 25, 50, 90, 135, 180], v))) for v in ([-25, -21, -7, 17, 24, 26], [-15, -11, 3, 27, 34, 36]))
    def at(S_, e): t, ww = S_.hit(np.repeat(O[None], K, 0), dr(e)); Y = S_.at(t, ww); r = np.linalg.norm(Y - O, axis=1); [r := (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4 for _ in range(10)]; return O + dr(e) * r[:, None]
    lo, hi = np.where(np.linalg.norm(at(Sf, e0) - O, axis=1)[:, None] > np.linalg.norm(at(Bs, e0) - O, axis=1)[:, None], at(Sf, e0), at(Bs, e0)), at(Bs, e1) + .28 * dr(e1); up = hi - lo; up /= np.linalg.norm(up, axis=1, keepdims=True); tn = np.roll(lo, -1, 0) - np.roll(lo, 1, 0); no = np.cross(tn, up); no /= np.linalg.norm(no, axis=1, keepdims=True); no *= np.sign((no * (lo - O)).sum(1).mean())
    L = np.linalg.norm(hi - lo, axis=1)[:, None]; pf = [(-.10, -.25), (-.08, .10), (0, .24), (.2, .36), (.5, .42), (.8, .36), (.97, .20), (1.03, 0), (.97, -.20), (.7, -.32), (.3, -.35)]
    RP = np.stack([lo + up * L * a + no * b for a, b in pf], 1).reshape(-1, 3); RI = grid(K, len(pf), True)
    if (normals(RP, RI) * np.repeat(no, len(pf), 0)).sum(1).reshape(K, -1)[:, 4].mean() < 0: RI = RI[:, ::-1]
    pack(out, "collar", RP, RI, near_w(RP, P, w), {"s": np.repeat(np.arange(K) / K, len(pf))}, occ=True, far=3.); print("  crew neck: front", lo[K // 2].round(1), "side", lo[K // 4].round(1), "back", lo[0].round(1))
    v = P - O; el = np.arctan2(v[:, 1], np.hypot(v[:, 0], v[:, 2])); a_ = np.arctan2(v[:, 0], v[:, 2]) % (2 * np.pi); keep = ~((el > np.interp(a_, np.append(np.sort(az), 2 * np.pi), np.append(e0[np.argsort(az)], e0[np.argmin(az)])) + .02) & (np.hypot(v[:, 0], v[:, 2]) < 12) & (P[:, 1] > O[1] - 12))
    sh = ss(-1.2, -.5, s) * ss(.75, .35, s) * (np.abs(P[:, 0]) > 8) * (P[:, 1] > 30)
    for _ in range(190): w = w + sh[:, None] * (W @ w - w)
    rigid(w, ss(25, 17.5, P[:, 1]) * (1 - arm)); T2 = T[keep[T].all(1) & (P[T][:, :, 1].min(1) > 9.5) | (arm[T].min(1) > .5)]; use, T2 = np.unique(T2, return_inverse=True); T2 = T2.reshape(-1, 3); pack(out, "shirt", P[use], T2, w[use], {"s": np.where(arm[use] > .02, s[use], -1)})
    for nm, s0, hw, th_ in (("cuffL", 1.86, 2.9, .30), ("rollL", 1.36, 2.3, .50)): sleeve_end(B, out, Sf, P, w, nm, s0, hw, th_)
    return P, T, w


def trousers(B, out):
    c = B.c; ax = np.abs(c[:, 0]); sel = B.body & (c[:, 1] < 19.5) & (c[:, 1] > -75) & (ax < 33); P, L, w, _, _ = B.cut(sel); n = len(P); T = tris(L); W = lap(n, L); raw = P.copy()
    for _ in range(70): P = P + .6 * (W @ P - P)
    for _ in range(12): w = W @ w
    # each leg follows only its own side
    leg = ss(6, -4, P[:, 1]); 
    for s, sg in (("L", 1), ("R", -1)):
        j = [BI[f"{b}.{s}"] for b in ("upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot", "pelvis")]; w[:, j] *= (1 - leg * (P[:, 0] * sg < 0))[:, None]
    w /= w.sum(1, keepdims=True); N = normals(P, T); y = P[:, 1]; hip, knee, ank = B.hd["upperleg01.L"], B.hd["lowerleg01.L"], B.hd["foot.L"]
    k = np.clip((y - knee[1]) / (hip[1] - knee[1]), 0, 1)[:, None]; axis = np.where(y[:, None] > knee[1], knee + (hip - knee) * k, knee + (ank - knee) * np.clip((y - knee[1]) / (ank[1] - knee[1]), 0, 1)[:, None])
    axis = axis * np.stack([np.sign(P[:, 0]), np.ones(n), np.ones(n)], 1); r = P - axis; r[:, 1] = 0; rl = np.linalg.norm(r, axis=1); rd = r / np.maximum(rl, 1e-6)[:, None]
    want = np.interp(-y, [-10, 10, 31, 55, 74], [8.8, 9.0, 7.9, 7.6, 7.9]); low = ss(-2, -24, y); grow = low * np.maximum(0, want - rl) * .9
    crease = low * np.exp(-((np.arctan2(rd[:, 0], np.abs(rd[:, 2]))) / .16) ** 2) * .55
    g = y * .30 + 3.0 * fbm(P, .13, 41) + .8 * fbm(P, .45, 43); rings = (1 - np.abs(np.sin(g * 1.5))) ** 1.6; at = np.exp(-((y - knee[1]) / 9) ** 2) * .8 + np.exp(-((y + 70) / 6) ** 2) * 1.1 + .8 * np.exp(-((y - 4) / 7) ** 2) * ss(-2, 4, P[:, 2]) + .16
    f2 = ridged(P * [.5, .22, .5] + 3 * fbm(P, .1, 51)[:, None], .45, 53); P = P + rd * (grow + crease)[:, None] + N * (.62 + (rings - .3) * .95 * at + .35 * (f2 - .6))[:, None]
    N = normals(P, T); d = ((raw - P) * N).sum(1); P += N * np.maximum(0, d + .42)[:, None]
    for _ in range(3): P = P + .5 * (W @ P - P)
    rigid(w, ss(5, 12.5, P[:, 1])); T2 = T[P[T][:, :, 1].max(1) < 19.0]; use, T2 = np.unique(T2, return_inverse=True); T2 = T2.reshape(-1, 3); pack(out, "trousers", P[use], T2, w[use])
    # belt
    Sf = Surf(P, T); K = 120; th = np.arange(K) / K * 2 * np.pi; D = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); rr = []
    for yy in (15.0, 16.6, 18.0): t, ww = Sf.hit(np.repeat([[0, yy, -.5]], K, 0), D); X = Sf.at(t, ww); rr.append(np.where(t >= 0, np.linalg.norm(X - [0, yy, -.5], axis=1), np.nan))
    r0 = np.nanmax(rr, 0); 
    for _ in range(10): r0 = (np.roll(r0, 1) + 2 * r0 + np.roll(r0, -1)) / 4
    pf = [(-1.75, 0), (-1.7, .30), (-1.4, .42), (1.4, .42), (1.7, .30), (1.75, 0), (1.7, -.4)]; BP = np.stack([np.array([0, 16.8 + a, -.5]) + D * (r0 + .12 + b)[:, None] for a, b in pf], 1).reshape(-1, 3); BI_ = grid(K, len(pf), True)
    if (normals(BP, BI_) * np.repeat(D, len(pf), 0)).sum(1).mean() < 0: BI_ = BI_[:, ::-1]
    wb = np.zeros((len(BP), len(BONES))); wb[:, BI["root"]] = 1; pack(out, "belt", BP, BI_, wb, occ=False); out["buckle"] = (np.array([0, 16.8, -.5]) + D[0] * (r0[0] + .5)).astype(np.float32)


def sock(B, out):
    c = B.c; sel = B.body & (c[:, 1] < -52) & (c[:, 1] > -78.5) & (c[:, 0] > 0) & (c[:, 2] < 9); P, L, w, _, _ = B.cut(sel, 1); T = tris(L); pack(out, "sockL", P + normals(P, T) * .28, T, w, occ=False)


def shoe(B, out):
    """a plain black lace-up shoe round the left foot: slices from heel to toe"""
    b = np.unique(B.F[B.body]); Q = B.H[b]; Q = Q[(Q[:, 1] < -70) & (Q[:, 0] > 0)]; z0, z1 = Q[:, 2].min(), Q[:, 2].max(); y0 = Q[:, 1].min(); ns = 44; zs = np.linspace(z0 - .5, z1 + 1.6, ns); cx, hw, hh = [], [], []
    for z in zs:
        q = Q[np.abs(Q[:, 2] - np.clip(z, z0 + .6, z1 - .8)) < 1.3]; q = q[q[:, 1] < -71.5]; cx.append((q[:, 0].min() + q[:, 0].max()) / 2); hw.append((q[:, 0].max() - q[:, 0].min()) / 2); hh.append(q[:, 1].max() - y0)
    f = lambda a, k=8: [a := np.concatenate([a[:1], (a[:-2] + 2 * a[1:-1] + a[2:]) / 4, a[-1:]]) for _ in range(k)][-1]
    cx, hw, hh = f(np.array(cx), 20), f(np.array(hw), 14), f(np.array(hh), 14); u = np.linspace(0, 1, ns); endc = np.sqrt(np.clip(1 - (np.clip((u - .86) / .14, 0, 1)) ** 2.2, 0, 1)); heel = np.sqrt(np.clip(1 - (np.clip((.08 - u) / .08, 0, 1)) ** 2.2, 0, 1)); taper = np.maximum(endc * heel, .02)
    hw = (hw + .55) * taper; hh = np.maximum(hh + .7, 3.4) * (.35 + .65 * np.sqrt(endc)) + .2; hh = np.where(u > .8, np.minimum(hh, np.interp(u, [.8, 1], [4.6, 2.2])), hh); m = 40; a = np.arange(m) / m * 2 * np.pi
    ca, sa = np.cos(a), np.sin(a); bx = np.sign(ca) * np.abs(ca) ** .80; by = np.where(sa > 0, np.abs(sa) ** .85, -np.abs(sa) ** .35 * .0)
    P = np.stack([cx[:, None] + bx * hw[:, None], y0 - .1 + by * hh[:, None], np.repeat(zs[:, None], m, 1)], -1)
    wr = .10 * np.exp(-((u - .62) / .05) ** 2) * np.sin(u * 160); P[..., 1] += wr[:, None] * np.maximum(by, 0)          # creases where the toes bend
    P = P.reshape(-1, 3); I = []; 
    for i in range(ns - 1):
        for j in range(m): p, q = i * m + j, i * m + (j + 1) % m; I += [[p, p + m, q + m], [p, q + m, q]]
    I = np.array(I); I = I if (normals(P, I)[(ns // 2) * m + m // 4] @ [0, 1, 0]) > 0 else I[:, ::-1]; w = np.zeros((len(P), len(BONES))); w[:, BI["foot.L"]] = 1
    pack(out, "shoeL", P, I, w, {"s": np.repeat(u, m)}, occ=False)
    # sole: a welt that stands proud, and a heel
    pr = [(0, .30), (.42, .30), (.50, .12), (.46, -.75), (.1, -.80), (0, -.80)]; ring = np.stack([np.concatenate([cx + hw, (cx - hw)[::-1]]), np.concatenate([zs, zs[::-1]])], 1); c0 = ring.mean(0); K = len(ring)
    tn = np.roll(ring, -1, 0) - np.roll(ring, 1, 0); no = np.stack([tn[:, 1], -tn[:, 0]], 1); no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9); no *= np.sign((no * (ring - c0)).sum(1, keepdims=True).mean())
    hz = np.concatenate([zs, zs[::-1]]); SP = []
    for x, yy in pr:
        q = ring + no * x if x > 0 else c0 + (ring - c0) * .6; yv = y0 + yy - (1.5 * ss(z0 + 7.4, z0 + 7.0, hz) if yy < -.5 else 0); SP.append(np.stack([q[:, 0], np.full(K, 0.) + yv, q[:, 1]], 1))
    SP = np.stack(SP, 1).reshape(-1, 3); SI = grid(K, len(pr), True); nn = normals(SP, SI); SI = SI if (nn.reshape(K, -1, 3)[:, 2, [0, 2]] * no).sum(1).mean() > 0 else SI[:, ::-1]; w = np.zeros((len(SP), len(BONES))); w[:, BI["foot.L"]] = 1
    pack(out, "soleL", SP, SI, w, occ=False); print("  shoe length", (zs[-1] - zs[0]).round(1), "floor at", round(y0 - .8, 2)); out["floor"] = np.array([y0 - 2.3], np.float32)


def hand(B, out):
    """the left hand and forearm in the rest pose, on the texture layout of hand_*.webp (tools/body.py), with finger bones"""
    H, F, FT = B.H, B.F, B.FT; names = ["lowerarm01.L", "lowerarm02.L", "wrist.L"] + [f"metacarpal{i}.L" for i in range(1, 5)] + [f"finger{i}-{k}.L" for i in range(1, 6) for k in (1, 2, 3)]
    wr = B.hd["wrist.L"]; W = json.loads((RIGS / "weights.default.json").read_text())["weights"]; wd = np.zeros((len(H), len(names)))
    for j, n in enumerate(names):
        for v, x in W[n]: wd[v, j] = x
    on = wd.sum(1) > .3; ax = wr - B.hd["lowerarm01.L"]; ax /= np.linalg.norm(ax); f = B.body & on[F].all(1) & ((H[F].mean(1) - wr) @ ax > -17)
    F0, FT0 = F[f], FT[f]; pu, L = mh.compact(F0); uu, M = mh.compact(FT0); n, m = len(pu), len(uu); Sp = None
    for _ in range(2): S, L = mh.catmull(n, L); n = S.shape[0]; Sp = S if Sp is None else S @ Sp; S, M = mh.catmull(m, M); m = S.shape[0]
    rest = Sp @ H[pu]; pair = np.stack([L.reshape(-1), M.reshape(-1)], 1); uq, inv = np.unique(pair, axis=0, return_inverse=True); RT = inv.reshape(L.shape); pid = uq[:, 0]
    J = json.loads((OUT / "hand.json").read_text())["arrays"]; b = (OUT / "hand.bin").read_bytes(); m_ = J["uv"]; uv = np.frombuffer(b, np.float32, m_["len"], m_["off"]).reshape(m_["shape"]); tri = np.frombuffer(b, np.uint32, J["tri"]["len"], J["tri"]["off"]).reshape(-1, 3)
    T = tris(RT); assert len(uv) == len(pid) and (tri == T).all(), "the hand's mesh changed: run tools.body again"
    wn = np.zeros((len(H), len(BONES)))
    for j, q in enumerate(names): wn[:, BI[q]] = wd[:, j]
    wn = wn[pu]; wn /= wn.sum(1, keepdims=True); N = normals(rest, tris(L))[pid]; pack(out, "handL", rest[pid], T, (Sp @ wn)[pid], {"uv": uv}, N=N, occ=False)
    idx, pin = B.hd["finger2-1.L"], B.hd["finger5-1.L"]; pn = np.cross(idx - wr, pin - wr); pn /= np.linalg.norm(pn); pn *= np.sign(pn @ (B.hd["finger1-2.L"] - (idx + pin) / 2)); ac = pin - idx; ac /= np.linalg.norm(ac)
    fd = (B.hd["finger3-1.L"] - wr); fd /= np.linalg.norm(fd); return {"palm": pn.tolist(), "across": ac.tolist(), "fingers": fd.tolist()}


def main():
    B = Body(); out = {}; only = sys.argv[1:]
    P, T, w = shirt(B, out); trousers(B, out); h = hand(B, out)
    if people.NAME == 'man': sock(B, out); shoe(B, out)              # her feet are never in the picture
    dump("crew", out, {"bones": BONES, "parent": [BI[B.parent[b]] if B.parent[b] else -1 for b in BONES], "head": [B.hd[b].tolist() for b in BONES], "tail": [B.tl[b].tolist() for b in BONES], "hand": h})


if __name__ == "__main__":
    main()
