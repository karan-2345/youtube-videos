"""
tools/human.py -- the film's person: one realistic young man (synthetic, nobody's likeness), built from the CC0
MakeHuman base mesh, with a new texture layout that spends its detail on the nose and lips, a painted 4K skin (blood and
melanin layers, pores, lip creases, stubble), hair, brow and lash strands, face-muscle morphs and three other ages.

    python3 -m tools.human            -> assets/human/head.bin/.json, skin_*.webp (the men: the files of windscreen_short, linked)
    WHO=woman python3 -m tools.human  -> assets/woman/...  a woman of her own: female mesh, skin without a beard, finer brows, longer lashes and a chin-length bob whose
                                         strands are combed from a side parting, laid over the skull in layers and then left to hang (bob())
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt

from tools import mh

ROOT = Path(__file__).resolve().parents[1]
WHO = os.environ.get("WHO", "man"); LADY = WHO == "woman"
OUT = ROOT / "assets" / ("woman" if LADY else "human")
TEX = 4096
MIX = (("caucasian", .55), ("asian", .2), ("african", .25))
HERO = [("nose/nose-width2-decr", .3), ("nose/nose-hump-incr", .22), ("nose/nose-nostrils-width-incr", .35), ("nose/nose-flaring-incr", .25),
        ("nose/nose-point-up", .15), ("nose/nose-volume-decr", .15), ("head/head-oval", .45), ("chin/chin-prominent-incr", .3), ("chin/chin-width-incr", .15),
        ("mouth/mouth-lowerlip-volume-incr", .35), ("mouth/mouth-upperlip-volume-incr", .3), ("mouth/mouth-cupidsbow-incr", .4), ("eyebrows/eyebrows-trans-down", .25),
        ("cheek/l-cheek-bones-incr", .4), ("cheek/r-cheek-bones-incr", .4), ("eyes/l-eye-scale-incr", .35), ("eyes/r-eye-scale-incr", .35),
        ("eyes/l-eye-height2-incr", .45), ("eyes/r-eye-height2-incr", .45), ("neck/neck-scale-horiz-incr", .25), ("fu/mouthClose", 0.0)]
MORPHS = ["eyeBlinkLeft", "eyeBlinkRight", "eyeSquintLeft", "eyeSquintRight", "eyeWideLeft", "eyeWideRight", "eyeLookDownLeft", "eyeLookDownRight",
          "eyeLookUpLeft", "eyeLookUpRight", "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight", "cheekSquintLeft", "cheekSquintRight", "cheekPuff",
          "jawOpen", "mouthClose", "mouthSmileLeft", "mouthSmileRight", "mouthFrownLeft", "mouthFrownRight", "mouthPressLeft", "mouthPressRight", "mouthPucker", "mouthRollUpper", "mouthStretchLeft", "mouthStretchRight", "mouthUpperUpLeft", "mouthUpperUpRight", "mouthLowerDownLeft", "mouthLowerDownRight",
          "mouthShrugUpper", "noseSneerLeft", "noseSneerRight"]
_LR = lambda n, w: [(n.replace("*", q), w) for q in "lr"]
CA = (("caucasian", 1.0),)
PEOPLE = {   # name -> (mix, body, features, how much of an older face)
    "capt": (CA, {}, [("nose/nose-hump-incr", .35), ("nose/nose-scale-vert-incr", .15), ("nose/nose-nostrils-width-incr", .15), ("nose/nose-flaring-incr", .2), ("head/head-rectangular", .45), ("chin/chin-prominent-incr", .5), ("chin/chin-width-incr", .45), ("chin/chin-cleft-incr", .3), ("chin/chin-jaw-drop-incr", .25),
        ("mouth/mouth-lowerlip-volume-incr", .15), ("mouth/mouth-upperlip-volume-incr", .1), ("eyebrows/eyebrows-trans-down", .35), *_LR("cheek/*-cheek-bones-incr", .55), *_LR("eyes/*-eye-scale-incr", .3), *_LR("eyes/*-eye-height2-incr", .35), *_LR("cheek/*-cheek-inner-decr", .25)], .30),
    "crew": ((("caucasian", .8), ("african", .2)), {}, [("nose/nose-width2-incr", .2), ("nose/nose-curve-concave", .3), ("nose/nose-point-up", .35), ("nose/nose-volume-incr", .15), ("head/head-invertedtriangular", .5), ("head/head-scale-vert-incr", .25), ("chin/chin-height-decr", .15), ("chin/chin-triangle", .35),
        ("mouth/mouth-scale-horiz-incr", .3), ("mouth/mouth-lowerlip-volume-incr", .3), ("mouth/mouth-upperlip-volume-incr", .15), ("eyebrows/eyebrows-angle-up", .3), ("eyebrows/eyebrows-trans-up", .15), *_LR("eyes/*-eye-scale-incr", .5), *_LR("eyes/*-eye-height2-incr", .5), *_LR("ears/*-ear-wing-incr", .4), *_LR("cheek/*-cheek-bones-incr", .3)], .10),
    "mech": (CA, dict(weight="maxweight"), [("nose/nose-scale-horiz-incr", .35), ("nose/nose-volume-incr", .5), ("nose/nose-point-down", .2), ("nose/nose-flaring-incr", .3), ("head/head-square", .55), ("head/head-fat-incr", .15), ("chin/chin-width-incr", .5), ("chin/chin-prominent-incr", .15),
        ("mouth/mouth-upperlip-volume-decr", .3), ("eyebrows/eyebrows-trans-down", .5), ("eyebrows/eyebrows-angle-down", .3), *_LR("eyes/*-eye-bag-incr", .5), *_LR("cheek/*-cheek-volume-incr", .25), ("forehead/forehead-temple-incr", .3)], .55),
}
MANMIX, MANHERO = MIX, HERO
if LADY:
    PEOPLE = {   # the other women at the party: the same body, other faces
        "mia": ((("african", .75), ("caucasian", .25)), {}, [("nose/nose-width3-incr", .25), ("nose/nose-flaring-incr", .25), ("nose/nose-curve-concave", .25), ("head/head-oval", .5), ("head/head-scale-horiz-decr", .35), ("mouth/mouth-lowerlip-volume-incr", .40), ("mouth/mouth-upperlip-volume-incr", .35), ("chin/chin-triangle", .25), ("chin/chin-width-decr", .2), *_LR("cheek/*-cheek-bones-incr", .7), *_LR("eyes/*-eye-scale-incr", .45), *_LR("eyes/*-eye-height2-incr", .25)], .10),
        "zoe": ((("caucasian", .55), ("asian", .45)), {}, [("nose/nose-hump-incr", .15), ("nose/nose-width1-decr", .3), ("nose/nose-scale-vert-incr", .15), ("head/head-rectangular", .35), ("head/head-scale-horiz-decr", .45), ("chin/chin-width-incr", .1), ("chin/chin-prominent-incr", .25), ("mouth/mouth-scale-horiz-incr", .35), ("mouth/mouth-upperlip-volume-decr", .1), *_LR("cheek/*-cheek-bones-incr", .3), *_LR("cheek/*-cheek-inner-decr", .3), *_LR("eyes/*-eye-scale-incr", .25)], .30),
    }
    MIX = (("caucasian", .60), ("african", .22), ("asian", .18))
    HERO = [("nose/nose-width2-decr", .35), ("nose/nose-point-up", .25), ("nose/nose-point-width-decr", .30), ("nose/nose-nostrils-width-decr", .10), ("nose/nose-scale-horiz-decr", .15), ("nose/nose-curve-concave", .15),
            ("head/head-oval", .60), ("head/head-scale-horiz-decr", .55), ("head/head-fat-decr", .20), ("neck/neck-scale-horiz-decr", .45), ("neck/neck-scale-depth-decr", .25), ("hip/hip-scale-horiz-decr", .35), ("torso/measure-hips-circ-decr", .3), ("chin/chin-triangle", .35), ("chin/chin-width-decr", .35), ("chin/chin-height-decr", .10), ("mouth/mouth-lowerlip-volume-incr", .22), ("mouth/mouth-upperlip-volume-incr", .15), ("mouth/mouth-cupidsbow-incr", .45), ("mouth/mouth-scale-horiz-incr", .05),
            ("eyebrows/eyebrows-trans-up", .25), ("eyebrows/eyebrows-angle-up", .20), *_LR("cheek/*-cheek-bones-incr", .55), *_LR("eyes/*-eye-scale-incr", .45), *_LR("eyes/*-eye-height2-incr", .22), *_LR("eyes/*-eye-corner2-up", .25), ("torso/measure-bust-circ-decr", .55), ("fu/mouthClose", 0.0)]
EYES = lambda H: (H[14598:14670].mean(0) + H[14670:14742].mean(0)) / 2


def base(V):
    """the person's mesh. The woman is brought to the man's height (eyes and floor on the same levels, so every measure of the clothes and the shaders holds) and
    is drawn a little smaller in the scene. Returns the mesh and that scale"""
    if not LADY: return mh.person(V, mix=MIX, details=HERO), 1.
    M, H = mh.person(V, mix=MANMIX, details=MANHERO), mh.person(V, sex="female", mix=MIX, details=HERO); body = slice(0, 13380); em, eh = EYES(M), EYES(H)
    k = (em[1] - M[body, 1].min()) / (eh[1] - H[body, 1].min()); H = (H - eh) * k + em * [0, 1, 1] ; return H, float(k)


EXTRA = {"flareL": [("nose/nose-flaring-incr", 1.), ("nose/nose-nostrils-width-incr", .6)]}


# ---------------------------------------------------------------- noise (numba)
@njit(cache=True, fastmath=True)
def _h(i, j, k, s):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791) ^ (s * 2654435761)
    n &= 0xFFFFFFFF; n = (n ^ (n >> 15)) * 2246822519 & 0xFFFFFFFF; n = (n ^ (n >> 13)) * 3266489917 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFFFF) / 4294967296.0


@njit(cache=True, fastmath=True)
def _vn(x, y, z, s):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); u, v, w = x - i, y - j, z - k
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); r = 0.
    for a in range(2):
        for b in range(2):
            for c in range(2):
                r += _h(i + a, j + b, k + c, s) * (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
    return r


@njit(cache=True, parallel=True, fastmath=True)
def fbm(P, f, s, oct=4):
    out = np.empty(len(P), np.float32)
    for n in prange(len(P)):
        a, q, r = .5, f, 0.
        for o in range(oct):
            r += a * _vn(P[n, 0] * q, P[n, 1] * q, P[n, 2] * q, s + o); a *= .5; q *= 2.03
        out[n] = r / (1 - .5 ** oct)
    return out


@njit(cache=True, parallel=True, fastmath=True)
def worley(P, f, s):
    """-> F1, F2 distances (cells of size 1/f cm) and the cell's random number"""
    out = np.empty((len(P), 3), np.float32)
    for n in prange(len(P)):
        x, y, z = P[n, 0] * f, P[n, 1] * f, P[n, 2] * f; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z))
        d1 = d2 = 9.; r = 0.
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    I, J, K = i + a, j + b, k + c
                    dx = I + _h(I, J, K, s) - x; dy = J + _h(I, J, K, s + 1) - y; dz = K + _h(I, J, K, s + 2) - z
                    d = dx * dx + dy * dy + dz * dz
                    if d < d1: d2 = d1; d1 = d; r = _h(I, J, K, s + 3)
                    elif d < d2: d2 = d
        out[n, 0] = np.sqrt(d1); out[n, 1] = np.sqrt(d2); out[n, 2] = r
    return out


@njit(cache=True, fastmath=True)
def raster(UV, T, A, size):
    """draw triangles T with corner attributes A (n, k) into a UV image: -> (size, size, k), mask"""
    k = A.shape[1]; img = np.zeros((size, size, k), np.float32); mask = np.zeros((size, size), np.uint8)
    for t in range(len(T)):
        a, b, c = T[t]
        x0, y0, x1, y1, x2, y2 = UV[a, 0] * size, UV[a, 1] * size, UV[b, 0] * size, UV[b, 1] * size, UV[c, 0] * size, UV[c, 1] * size
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for j in range(max(0, int(min(y0, y1, y2) - 1)), min(size, int(max(y0, y1, y2) + 2))):
            for i in range(max(0, int(min(x0, x1, x2) - 1)), min(size, int(max(x0, x1, x2) + 2))):
                px, py = i + .5, j + .5
                w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / d; w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / d; w0 = 1 - w1 - w2
                if w0 < -1e-4 or w1 < -1e-4 or w2 < -1e-4: continue
                mask[j, i] = 1
                for q in range(k): img[j, i, q] = w0 * A[a, q] + w1 * A[b, q] + w2 * A[c, q]
    return img, mask


def tris(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])


def normals(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- mesh, texture layout, morphs
class Head:
    def __init__(self):
        V, VT, F, FT, G = mh.load(); self.V0 = V
        self.H, self.k = base(V); print(f"  {WHO}: scale {self.k:.3f}")
        body = G == "body"
        y = self.H[F][:, :, 1]
        near = body & (y.min(1) > 57) & (np.abs(self.H[F][:, :, 0]).max(1) < 23)
        self.F0, self.FT0, self.G = F[near], FT[near], G
        self.eyeC = np.stack([self.H[14598:14670].mean(0), self.H[14670:14742].mean(0)])     # left (x > 0), right
        # islands of the texture layout
        lab = mh.islands(len(VT), self.FT0); isl = lab[self.FT0[:, 0]]
        ids, cnt = np.unique(isl, return_counts=True); order = [ids[i] for i in np.argsort(-cnt)]
        UV = VT.copy(); self.isl = isl
        boxes = {}
        for k in order:
            sel = isl == k; u, L = mh.compact(self.FT0[sel]); P = np.zeros((len(u), 3))
            P[L.reshape(-1)] = self.H[self.F0[sel].reshape(-1)]
            ymean = P[:, 1].mean(); q = VT[u].copy(); q -= q.min(0); q /= q.max(0)
            if sel.sum() > 2500 and ymean > 74:                     # the head: all the room it can get
                nose = P[np.argmax(P[:, 2])] - [0, .3, .8]
                r = np.linalg.norm((P - nose) * [1, 1, .8], axis=1)
                dens = .75 + .55 * ss(10.5, 5., r) + 1.5 * ss(4.8, 2.0, r)
                for e in self.eyeC: dens += .5 * ss(3.2, 1.6, np.linalg.norm(P - e, axis=1))
                dens *= .5 + .5 * ss(-2, 5, P[:, 2])
                q, st = mh.relax(mh.outline(q, P, L, .78, .988), P, L, dens)
                q = np.array([.215, .006]) + q
                print(f"  head island: {sel.sum()} quads, stretch {st:.2f}"); boxes["head"] = u
            elif ymean < 74 and sel.sum() > 300: q = [.004, .5] + q * [.2, .49]                       # neck and shoulders (mostly under the shirt)
            elif P[:, 1].max() < 80 and np.abs(P[:, 0]).max() < 6: q = [.004, .3] + q * [.2, .19]     # inside of the mouth
            else: q = [.004, .01 if P[:, 0].mean() > 0 else .15] + q * [.2, .13]                      # ears
            UV[u] = q
        self.UV0 = UV
        # subdivide twice: positions and UVs each on their own topology
        self.pu, L = mh.compact(self.F0); self.uu, M = mh.compact(self.FT0); isl4 = isl
        self.Sp = None; Su = None; n, m = len(self.pu), len(self.uu)
        for _ in range(2):
            S, L = mh.catmull(n, L); n = S.shape[0]; self.Sp = S if self.Sp is None else S @ self.Sp
            S, M = mh.catmull(m, M); m = S.shape[0]; Su = S if Su is None else S @ Su
            isl4 = np.tile(isl4, 4)
        self.L, self.M, self.isl4 = L, M, isl4
        self.P = self.Sp @ self.H[self.pu]; self.UV = Su @ UV[self.uu]; self.UVold = Su @ VT[self.uu]
        self.sculpt()
        # render vertices: unique (position, uv) pairs
        pair = np.stack([L.reshape(-1), M.reshape(-1)], 1); uq, inv = np.unique(pair, axis=0, return_inverse=True)
        self.pid, self.uvr = uq[:, 0], self.UV[uq[:, 1]]; self.R = inv.reshape(L.shape); self.uvold = self.UVold[uq[:, 1]]
        print(f"  {len(self.P)} points, {len(uq)} render vertices, {len(L) * 2} triangles")

    def lift(self, D):
        """offsets of the base mesh -> offsets of the fine mesh"""
        return self.Sp @ D[self.pu] * self.k

    def sculpt(self):
        """by hand, on the fine mesh: deeper nostrils with a real opening, a crisper wing crease, closed lips"""
        P = self.P; T = tris(self.L); N = normals(P, T); E = self.eyeC[0]
        nose = np.abs(P[:, 0]) < 2.4; tip = P[np.argmax(P[:, 2])]; self.tip = tip
        # the nostril pits: what little sky reaches a point tells how deep inside it sits
        near = np.flatnonzero((np.abs(P[:, 0]) < 2.2) & (P[:, 1] < tip[1] + 1.6) & (P[:, 1] > tip[1] - 1.8) & (P[:, 2] > tip[2] - 5))
        a = np.ones(len(P)); a[near] = ao(P, T, P[near], N[near], rays=96, far=3.)
        e = np.concatenate([self.L[:, [0, 1]], self.L[:, [1, 2]], self.L[:, [2, 3]], self.L[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]])
        import scipy.sparse as sp
        W = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2); W = sp.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
        # a flatter columella: the base mesh has a groove under the tip
        g = np.exp(-(P[:, 0] / .42) ** 2 - ((P[:, 1] - (tip[1] - .75)) / .75) ** 2 - ((P[:, 2] - (tip[2] - 1.3)) / 1.0) ** 2)
        for _ in range(60): P += (W @ P - P) * (g * .9)[:, None]
        self.pit = np.zeros(len(P)); inside = ss(.74, .52, a)
        for _ in range(9): inside = W @ inside
        for s in (1, -1):
            w = inside * (P[:, 0] * s > .12) * (P[:, 1] < tip[1] + .5); c = (P * w[:, None]).sum(0) / w.sum()
            d = np.array([s * -.10, .90, -.42]); d /= np.linalg.norm(d)
            r = P - c; r -= np.outer(r @ d, d); wide = np.exp(-(np.linalg.norm(r, axis=1) / .62) ** 2) * (P[:, 0] * s > .1) * np.exp(-np.maximum(0, np.abs((P - c) @ d) - .5) ** 2 * 4)
            P += r * (wide * .16)[:, None]                                    # a wider opening
            P += np.outer(ss(.25, .85, w) * 1.5, d)                           # and a real passage behind it
            self.pit = np.maximum(self.pit, w)
            if s > 0: self.pitL = c
            else: self.pitR = c
        # the wall turns inwards over a few stretched rows: relax them, or the rim shows teeth and the mesh as a lattice
        rim = np.clip(self.pit * 6, 0, 1)
        for _ in range(4): rim = np.maximum(rim, W @ rim)
        for _ in range(14): P += (W @ P - P) * (rim * .6)[:, None]
        for _ in range(4): self.pit = W @ self.pit
        self.P = P; print("  nose tip", tip.round(2), "nostrils at", self.pitL.round(2), self.pitR.round(2))

    def morphs(self):
        out = {}
        for m in MORPHS: out[m] = self.lift(mh.target("fu/" + m))
        fl = self.lift(sum(w * mh.target(t) for t, w in EXTRA["flareL"]))
        wl = ss(-.15, .35, self.P[:, 0])[:, None]
        out["flareL"], out["flareR"] = fl * wl, fl * (1 - wl)
        # other people on the same mesh: whole faces as morphs, laid over the first one (eyes on the same line, the same neck)
        for who, (mix, kw, det, oldw) in PEOPLE.items():
            sx = dict(sex="female") if LADY else {}; A = mh.person(self.V0, mix=mix, details=det, **sx, **kw)
            if oldw: A = A * (1 - oldw) + oldw * mh.person(self.V0, mix=mix, details=[(n, w * .8) for n, w in det], age="old", **sx)
            A = A * self.k
            ex = lambda Q: (Q[14598:14670].mean(0) + Q[14670:14742].mean(0)) / 2; A = A - ex(A) + ex(self.H)
            k = ss(66, 74, self.H[:, 1])[:, None]; A = self.H + (A - self.H) * k
            out["age_" + who] = self.lift(A - self.H); setattr(self, "H_" + who, A); print(f"  {who}: moves up to {np.abs(A - self.H)[self.F0].max():.2f} cm")
        return out


def bake_maps(h: Head):
    """position, normal, old UV per texel"""
    T = tris(h.R); P = h.P[h.pid]; N = normals(h.P, tris(h.L))[h.pid]
    A = np.concatenate([P, N, h.uvold, h.pit[h.pid][:, None]], 1).astype(np.float32)
    uv = h.uvr.copy(); uv[:, 1] = 1 - uv[:, 1]
    img, mask = raster(uv, T, A, TEX)
    return img, mask


def ao(P, T, Pq, Nq, rays=64, far=6., seed=1):
    from embreex import rtcore_scene as rtcs
    from embreex.mesh_construction import TriangleMesh
    s = rtcs.EmbreeScene(); TriangleMesh(s, P[T].astype(np.float32)); rng = np.random.default_rng(seed); a = np.zeros(len(Pq))
    t = np.cross(Nq, [.13, .97, .21]); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.cross(Nq, t)
    for k in range(rays):
        u, v = (k + rng.random(len(Pq))) / rays, (k * .618034 + rng.random(len(Pq))) % 1
        r, z = np.sqrt(u), np.sqrt(1 - u); d = t * (r * np.cos(6.2832 * v))[:, None] + b * (r * np.sin(6.2832 * v))[:, None] + Nq * z[:, None]
        hit = s.run((Pq + Nq * .03).astype(np.float32), d.astype(np.float32), np.full(len(Pq), far, np.float32), query="DISTANCE")
        a += 1 - np.clip(1 - np.asarray(hit) / far, 0, 1) * (np.asarray(hit) < far)
    return a / rays


def hairline(P, eyeY, noise):
    """> 0 on the scalp: how far (cm) above the hairline a point sits"""
    c = np.array([0, 0, 4.6]); az = np.degrees(np.arctan2(np.abs(P[:, 0]), P[:, 2] - c[2]))          # 0 front, 180 back
    y0 = np.interp(az, [0, 20, 36, 48, 56, 63, 69, 73, 77, 82, 90, 97, 103, 110, 118, 130, 150, 180],
                   [5.7, 5.9, 6.4, 6.0, 4.4, 2.2, .6, -1.6, -1.9, 1.0, 1.35, .7, -.9, -3.0, -4.6, -5.5, -6.0, -6.1] if not LADY else
                   [5.7, 6.1, 6.0, 5.1, 3.9, 2.4, 1.2, .1, -.3, 1.0, 1.35, .7, -.9, -3.0, -4.6, -5.5, -6.0, -6.1])
    return P[:, 1] - eyeY - y0 + (noise - .5) * .9


def paint(h: Head):
    t0 = time.time(); img, mask = bake_maps(h); m = mask > 0
    P, N, old = img[m][:, :3].astype(np.float64), img[m][:, 3:6].astype(np.float64), img[m][:, 6:8]
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    print(f"  raster {time.time() - t0:.0f} s, {m.mean() * 100:.0f} % of the texture used")
    E = h.eyeC[0]; ex, ey, ez = E; tip = h.tip
    def mk(name):
        a = np.asarray(Image.open(mh.MH / f"mpfb2/textures/mpfb_{name}.jpg").convert("L"), np.float32) / 255; s = a.shape[0]
        x, y = np.clip(old[:, 0] * s - .5, 0, s - 1.01), np.clip((1 - old[:, 1]) * s - .5, 0, s - 1.01); i, j = x.astype(int), y.astype(int); u, v = x - i, y - j
        return a[j, i] * (1 - u) * (1 - v) + a[j, i + 1] * u * (1 - v) + a[j + 1, i] * (1 - u) * v + a[j + 1, i + 1] * u * v
    lips = ss(.35, .75, mk("lips")); lids = mk("eyelids"); ear = mk("ears")
    ax = np.abs(P[:, 0]); front = ss(2, 6, P[:, 2])
    def blob(x, y, z, r, soft=1.): return np.exp(-(((ax - x) ** 2 + (P[:, 1] - y) ** 2 + ((P[:, 2] - z) * .7) ** 2) / r ** 2) ** soft)
    n1, n2, n3 = fbm(P, .55, 3), fbm(P, 2.2, 11), fbm(P, 7., 23)
    noseMask = blob(0, tip[1] + .3, tip[2] - 1, 2.2, 1.5); alae = blob(1.7, tip[1] - .2, tip[2] - 2.1, .95)
    # blood and melanin
    hb = .25 + .30 * blob(5.2, ey - 4.6, ez - .5, 3.0) + .30 * noseMask + .26 * alae + .5 * ss(.2, .8, ear) + .10 * blob(0, ey - 11, tip[2] - 2, 2.2)
    hb += (n1 - .5) * .32 + (n2 - .5) * .30 + (n3 - .5) * .20
    veins = np.abs(fbm(P, 1.7, 40, 5) - .5); hb += .16 * ss(.016, .002, veins) * (.35 * noseMask + .5 * blob(4.4, ey - 3.4, ez, 2.2))
    mel = .10 + (fbm(P, .8, 60) - .5) * .16 + (fbm(P, 12., 61, 3) - .5) * .13 + .10 * ss(ey + 1, ey + 6, P[:, 1]) + .10 * blob(ex, ey + .1, ez, 1.9)
    fr = worley(P, 3.1, 71); mel += .22 * ss(.16, .05, fr[:, 0]) * (fr[:, 2] > .72) * (.25 + .75 * blob(3.8, ey - 3, ez, 3.4)) * front
    mole = worley(P, .33, 75); mel += .0 * mole[:, 0]
    dark = blob(ex, ey - 1.35, ez, 1.25)                                                        # the hollow under the eye
    # beard: follicles and short hairs
    chinY = ey - 11.6; mouthY = ey - 7.4
    beard = ss(ey - 3.4, ey - 7.2, P[:, 1] + (ax - 5) * -.42 * (ax > 5)) * ss(chinY - 5.2, chinY - 2.2, P[:, 1]) * ss(-1.2, 1.8, P[:, 2])
    beard *= 1 - .85 * blob(0, mouthY + .2, tip[2] - 2, 1.0) * 0
    beard *= 1 - ss(.02, .3, lips)
    hollow = blob(4.9, mouthY + 1.7, ez - .5, 1.9); beard *= 1 - .75 * hollow
    beard *= .55 + .9 * fbm(P, .9, 90)
    beard = np.clip(beard, 0, 1) * (0 if LADY else 1)
    fol = worley(P, 11.5, 101)
    d = P * np.array([15., 5.0, 15.]); d[:, 1] += n2 * 2; st = worley(d, 1., 111)                 # little strokes that hang down
    hairS = ss(.22, .08, st[:, 0]) * (st[:, 2] < beard * .95); hairF = ss(.30, .12, fol[:, 0]) * (fol[:, 2] < beard)
    # scalp shows the roots of the hair
    hl = hairline(P, ey, fbm(P, 1.6, 120)); scalp = ss(-.5, .9, hl) * (1 - ss(.05, .3, ear))
    # brows: a soft shadow of hair under the strands
    bx = np.clip((ax - 1.35) / 4.5, 0, 1); by = ey + 1.72 + .72 * np.sin(np.clip(bx * 1.15, 0, 1) * 2.4) - .30 * bx; bw = .56 * (1 - .55 * bx)
    if LADY: by = ey + 1.95 + 1.02 * np.sin(np.clip(bx * 1.10, 0, 1) * 2.35) - .42 * bx; bw = .40 * (1 - .50 * bx); hb += .20 * blob(4.6, ey - 3.6, ez, 2.0); dark = dark * .55; hb = hb * .62
    brow = np.exp(-((P[:, 1] - by) / bw) ** 2) * ss(1.0, 1.7, ax) * ss(6.2, 5.2, ax) * front
    # colour
    base = np.array([.95, .80, .715]); sm, sh = np.array([.30, .62, 1.02]), np.array([.16, .86, .70])
    lin = base ** 2.2 * np.exp(-mel[:, None] * sm - hb[:, None] * sh)
    lin *= 1 - dark[:, None] * np.array([.10, .17, .10])
    lipc = np.array([.74, .36, .35] if LADY else [.76, .43, .39]) ** 2.2 * (.8 + .45 * n2[:, None]) * (1 + .22 * (n3[:, None] - .5)); lin = lin * (1 - .72 * lips[:, None]) + lipc * .72 * lips[:, None]
    lin *= 1 - (.12 * beard * (1 - lips))[:, None] * np.array([1., .88, .74])
    hc = np.array([.045, .032, .028])
    for a, k in ((hairS * .34, 1), (hairF * .16, 1), (brow * (.34 if LADY else .50), 1), (scalp * .74, 1)): lin = lin * (1 - a[:, None]) + hc * a[:, None]
    # inside the nostrils: redder, darker
    pit = np.clip(img[m][:, 8], 0, 1); k = ss(.05, .35, pit)[:, None]; lin = lin * (1 - .8 * k) + np.array([.26, .045, .04]) * .8 * k; k = ss(.3, .75, pit)[:, None]; lin = lin * (1 - k) + np.array([.030, .003, .003]) * k
    # height (cm): pores, the fine net of skin lines, creases of the lips, stubble, larger lumps
    age = .30 if LADY else 1.                                                                   # how deep the lines of the forehead and round the eyes are
    zone = (.55 if LADY else 1) * np.clip(.30 + .9 * noseMask + .75 * blob(3.6, ey - 3.6, ez + .5, 2.4) + .35 * blob(0, ey + 4, ez + 2, 3.2), 0, 1.3)
    po = worley(P, 8.2, 131); pore = ss(.30, .06, po[:, 0]) * (.35 + .65 * po[:, 2]); po2 = worley(P, 21., 141); net = ss(.0, .30, po2[:, 1] - po2[:, 0])
    H = -.0078 * pore * zone + .00075 * net * (1 - .6 * lips) + .010 * (n3 - .5) + .022 * (fbm(P, 3.2, 150) - .5) * (.4 + .6 * front)
    lipP = P[:, 0] * 7.5 + (P[:, 1] - mouthY) * P[:, 0] * -.8 + n2 * 1.6; H += lips * (-.0085 * (.3 + 1.1 * n2) * ss(.45, 1.,  np.abs(np.sin(lipP * 1.9 + 2 * n1))) + .010 * (fbm(P * [2.2, .8, 1], 5., 160) - .5))
    fy = P[:, 1] - (ey + 4.2); fore = blob(0, ey + 5.0, ez + 2.4, 3.6, 2) * ss(4.6, 2.6, ax)
    for q, a in ((-.9, .6), (.35, 1.), (1.6, .8)): H -= .016 * age * a * fore * np.exp(-((fy - q - .22 * np.sin(P[:, 0] * .8 + q) - .25 * (n1 - .5)) / .055) ** 2)
    crow = blob(ex + 2.7, ey - .1, ez - 1.7, .95); ang = np.arctan2(P[:, 1] - ey, ax - ex - 1.6); H -= .016 * age * crow * ss(.75, 1., np.abs(np.sin(ang * 5.5 + n1 * 2)))
    under = blob(ex, ey - 1.5, ez, 1.35); H -= .010 * age * under * ss(.8, 1., np.abs(np.sin((P[:, 1] - ey + .10 * (ax - ex) ** 2) * 7 + n2 * 2)))
    H += .006 * hairS + .004 * hairF * beard
    rough = .56 - .10 * noseMask - .05 * blob(0, ey + 4, ez + 2, 3.) - .14 * lips + .05 * (n3 - .5) + .06 * beard + .15 * scalp + .06 * pore * zone - .06 * lids * (1 - lips) * 0
    print(f"  paint {time.time() - t0:.0f} s")
    # occlusion, baked at a quarter of the size
    q = 4; sm_img, sm_mask = img[q // 2::q, q // 2::q], m[q // 2::q, q // 2::q]
    T = tris(h.L); a = ao(h.P, T, sm_img[sm_mask][:, :3], sm_img[sm_mask][:, 3:6] / (np.linalg.norm(sm_img[sm_mask][:, 3:6], axis=1, keepdims=True) + 1e-9))
    A = np.ones(sm_mask.shape, np.float32); A[sm_mask] = a; A = fill(A[..., None], sm_mask)[..., 0]; A = gaussian_filter(A, .8)
    print(f"  occlusion {time.time() - t0:.0f} s")
    C = np.zeros((TEX, TEX, 3), np.float32); C[m] = np.clip(lin, 0, 1) ** (1 / 2.2)
    HH = np.zeros((TEX, TEX), np.float32); HH[m] = H
    R = np.zeros((TEX, TEX), np.float32); R[m] = rough
    SK = np.zeros((TEX, TEX), np.float32); SK[m] = np.clip(1 - scalp * .8 - brow * .3, 0, 1)
    idx = distance_transform_edt(~m, return_distances=False, return_indices=True)
    C, HH, R, SK = C[tuple(idx)], HH[tuple(idx)], R[tuple(idx)], SK[tuple(idx)]
    # height -> tangent-space normal map: how many centimetres one texel spans, each way
    px = img[..., :3].copy(); px = px[tuple(idx)]; mi = np.ones((TEX, TEX), bool)
    du = np.linalg.norm(np.roll(px, -1, 1) - np.roll(px, 1, 1), axis=2) / 2; dv = np.linalg.norm(np.roll(px, -1, 0) - np.roll(px, 1, 0), axis=2) / 2
    du, dv = np.clip(gaussian_filter(np.clip(du, 1e-4, .2), 6), 1e-3, .2), np.clip(gaussian_filter(np.clip(dv, 1e-4, .2), 6), 1e-3, .2)
    gx = (np.roll(HH, -1, 1) - np.roll(HH, 1, 1)) / (2 * du); gy = (np.roll(HH, -1, 0) - np.roll(HH, 1, 0)) / (2 * dv)
    gx, gy = np.clip(gx, -1.2, 1.2), np.clip(gy, -1.2, 1.2)
    nn = np.stack([-gx, gy, np.ones_like(gx)], -1); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    print("  texel size on the nose tip (mm):", (du[m][np.argmin(np.linalg.norm(P - tip, axis=1))] * 10).round(3))
    save("skin_albedo.webp", C, 93); save("skin_normal.webp", nn * .5 + .5, 95)
    k = TEX // 2; half = lambda a: np.asarray(Image.fromarray(a).resize((k, k), Image.BOX))
    A2 = np.asarray(Image.fromarray(A).resize((k, k), Image.BICUBIC))
    save("skin_rough.webp", np.stack([A2, half(R), half(SK)], -1), 92)             # r: occlusion, g: roughness, b: bare skin
    print(f"  textures {time.time() - t0:.0f} s")


def fill(a, m):
    idx = distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(idx)]


def save(name, a, q):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / name, quality=q, method=4); print(f"    {name} {(OUT / name).stat().st_size / 1e6:.1f} MB")


# ---------------------------------------------------------------- strands
class Surf:
    def __init__(self, P, T):
        from embreex import rtcore_scene as rtcs
        from embreex.mesh_construction import TriangleMesh
        self.P, self.T = P, T; self.N = normals(P, T); self.s = rtcs.EmbreeScene(); TriangleMesh(self.s, P[T].astype(np.float32))

    def hit(self, o, d):
        r = self.s.run(o.astype(np.float32), d.astype(np.float32), query="INTERSECT", output=1); t = r["primID"]; w = np.stack([1 - r["u"] - r["v"], r["u"], r["v"]], 1)
        return t, w

    def at(self, t, w, A=None): A = self.P if A is None else A; return (A[self.T[t]] * w[..., None]).sum(1)


def bob(h, S, T, n=52000, K=12, seed=17):
    """a chin-length bob, combed: every strand runs from its root over the skull (a hull without the ears) towards the azimuth where it leaves it, in a layer of its own, and
    then hangs, the ends turning in under the jaw. The front strands leave the skull beside the eyes, so the hair frames the face and covers the ears"""
    rng = np.random.default_rng(seed); ey = h.eyeC[0][1]; P = h.P; xp = 1.9; C = np.array([0, ey + 1.5, 4.2])
    # the hull: how far the skull reaches in every direction, without the ears
    na, ne = 180, 60; az = (np.arange(na) + .5) / na * 2 * np.pi - np.pi; el = np.linspace(-.35, np.pi / 2, ne); A, E = np.meshgrid(az, el); D = np.stack([np.sin(A) * np.cos(E), np.sin(E), np.cos(A) * np.cos(E)], -1).reshape(-1, 3)
    cT = P[T].mean(1); ear = (np.abs(cT[:, 0]) > 7.0) & (cT[:, 1] < ey + 2.8) & (cT[:, 2] > -1.5) & (cT[:, 2] < 6.5); Se = Surf(P, T[~ear]); t, w = Se.hit(np.repeat(C[None], len(D), 0), D); q = np.linalg.norm(Se.at(t, w) - C, axis=1); bad = (t < 0) | (q > 16.6); q[bad] = 0; ok = (~bad).astype(float).reshape(ne, na); q = q.reshape(ne, na)
    for sg in (3.5, 1.4): g = lambda a: gaussian_filter(a, sg, mode=("nearest", "wrap")); q = np.where(ok > 0, q, g(q * ok) / np.maximum(g(ok), 1e-4)) if sg > 2 else g(q)
    from scipy.interpolate import RegularGridInterpolator
    I = RegularGridInterpolator((el, np.concatenate([[az[0] - 2 * np.pi / na], az, [az[-1] + 2 * np.pi / na]])), np.concatenate([q[:, -1:], q, q[:, :1]], 1), bounds_error=False, fill_value=None); hull = lambda u: I(np.stack([np.arcsin(np.clip(u[..., 1], -.34, 1)), np.arctan2(u[..., 0], u[..., 2])], -1))
    # roots
    area = .5 * np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); hlT = hairline(cT, ey, np.full(len(cT), .5)); w = area * (hlT > -.5) * ~ear * (cT[:, 1] > ey - 5) * (1 + 1.6 * ss(ey + 3, ey + 9, cT[:, 1])) * (1 + 3.5 * np.exp(-((cT[:, 0] - xp) / .7) ** 2) * ss(ey + 5, ey + 7, cT[:, 1])); t = rng.choice(len(T), n, p=w / w.sum())
    a, b = np.sqrt(rng.random(n)), rng.random(n); bw = np.stack([1 - a, a * (1 - b), a * b], 1); R = S.at(t, bw); keep = hairline(R, ey, fbm(R, 1.6, 120)) > rng.normal(0, .20, n); R, t, bw = R[keep], t[keep], bw[keep]; n = len(R)
    lock = np.stack([fbm(R, .75, 300 + k) - .5 for k in range(3)], 1); fine = rng.normal(0, 1, (n, 3)); sd = np.where(R[:, 0] > xp + .8 * lock[:, 0] + .26 * fine[:, 1], 1., -1.); u0 = R - C; r0 = np.linalg.norm(u0, axis=1); u0 /= r0[:, None]
    phi = np.abs(np.arctan2(R[:, 0] - xp * ss(ey + 3, ey + 8, R[:, 1]), R[:, 2] - C[2])); top = ss(.25, 1.05, np.arcsin(np.clip(u0[:, 1], -1, 1)))                       # the part line runs from the forehead (front strands) to the crown (the back of the head)
    away = np.interp(R[:, 2], [-4.5, -1.5, 3, 7.5, 11.5], [3.0, 2.55, 1.80, 1.42, 1.22]); th1 = (phi * (1 - top) + away * top); th1 = np.maximum(th1, 1.12 + .10 * lock[:, 1] + .25 * rng.random(n) ** 2) + .05 * fine[:, 0] * .5; th1 = np.minimum(th1, 3.12) * sd
    u1 = np.stack([np.sin(th1), np.zeros(n) - .04, np.cos(th1)], 1); u1 /= np.linalg.norm(u1, axis=1, keepdims=True); om = np.arccos(np.clip((u0 * u1).sum(1), -1, 1)); lay = ss(-.1, 1.1, np.arcsin(np.clip(u0[:, 1], -1, 1))); off = .16 + .85 * lay ** 1.3 + rng.uniform(0, .32, n) + .30 * lock[:, 0]
    low = u0[:, 1] < -.04; M1, M2 = 26, 26; path = []; arc = np.zeros(n); prev = R
    for k in range(M1):                                                                          # over the skull
        f = k / (M1 - 1); so = np.maximum(np.sin(om), 1e-3); u = (np.sin((1 - f) * om) / so)[:, None] * u0 + (np.sin(f * om) / so)[:, None] * u1; u /= np.linalg.norm(u, axis=1, keepdims=True); rr = hull(u); rise = .42 * ss(0, .7, arc) + .58 * ss(.4, 6.5, arc); q = C + u * (r0 * (1 - ss(0, 1.2, arc)) + ss(0, 1.2, arc) * (rr + off * rise))[:, None]
        q = np.where(low[:, None], R, q); arc = arc + np.linalg.norm(q - prev, axis=1); prev = q; path.append(q)
    e0 = path[-1]; yend = ey - 11.0 + 1.5 * ss(1.35, 2.7, np.abs(th1)) + rng.normal(0, .42, n) + 1.7 * lock[:, 1] + 1.6 * (1 - lay) * rng.random(n); hx = e0 * [1, 0, 1] - [0, 0, C[2]]; rad = np.linalg.norm(hx, axis=1, keepdims=True); hx = hx / rad; aa = np.abs(th1)
    # below the eyes: the outer face of cheeks and ears, seen from outside, and the hair falls over it like cloth
    yg = np.arange(ey + 1.6, ey - 14, -.4); Rg = np.zeros((len(yg), na)); d2 = np.stack([np.sin(az), 0 * az, np.cos(az)], 1); Sa = Surf(P, T)
    for i, y in enumerate(yg): o = np.array([0, y, C[2]]); t2, w2 = Sa.hit(o + d2 * 22, -d2); x2 = Sa.at(t2, w2); q2 = np.linalg.norm(x2 - o, axis=1); q2[t2 < 0] = 0; Rg[i] = q2
    Rg = gaussian_filter(Rg, (1.2, 3.0), mode=("nearest", "wrap"))
    for i in range(1, len(yg)): Rg[i] = np.maximum(Rg[i], Rg[i - 1] - .05)
    Rg = gaussian_filter(Rg, (2.0, 2.5), mode=("nearest", "wrap")); I2 = RegularGridInterpolator((-yg, np.concatenate([[az[0] - 2 * np.pi / na], az, [az[-1] + 2 * np.pi / na]])), np.concatenate([Rg[:, -1:], Rg, Rg[:, :1]], 1), bounds_error=False, fill_value=None); azi = np.arctan2(hx[:, 0], hx[:, 2])
    side = ss(2.35, 1.7, aa)
    for k in range(1, M2):
        f = k / (M2 - 1); y = e0[:, 1] + (yend - e0[:, 1]) * f; d = e0[:, 1] - y; tip = ss(.50, 1., f); env = I2(np.stack([-np.clip(y, yg[-1], yg[0]), azi], 1)) + off * .75 + .10
        r = rad[:, 0] + (env - rad[:, 0]) * ss(0, 2.2, d); r = np.maximum(r, rad[:, 0] * (1 - .25 * f * (1 - side))) - (1.2 + 1.3 * (1 - lay)) * tip ** 1.5
        q = hx * r[:, None]; q = np.stack([q[:, 0], y, q[:, 2] + C[2] + .5 * side * ss(.2, 1., f)], 1); path.append(q)
    X = np.stack(path, 1); seg = np.linalg.norm(np.diff(X, axis=1), axis=2); cum = np.concatenate([np.zeros((n, 1)), np.cumsum(seg, 1)], 1); tot = cum[:, -1]; out = np.zeros((n, K, 3)); u = np.linspace(0, 1, K) ** 1.12
    for k in range(K):
        g = u[k] * tot; j = np.clip((cum < g[:, None]).sum(1) - 1, 0, X.shape[1] - 2); f = np.clip((g - cum[np.arange(n), j]) / np.maximum(cum[np.arange(n), j + 1] - cum[np.arange(n), j], 1e-6), 0, 1)[:, None]; out[:, k] = X[np.arange(n), j] * (1 - f) + X[np.arange(n), j + 1] * f
    wild = np.where(rng.random(n) < .06, 4.0, 1.) * .10; wave = np.sin(u[None] * tot[:, None] * .36 + 9 * lock[:, :1]) * .40 * ss(.25, 1, u)[None]; out += fine[:, None] * (wild[:, None] * u[None] ** 1.5)[..., None]; out += (lock / (np.linalg.norm(lock, axis=1, keepdims=True) + .05))[:, None] * wave[..., None]
    out[:, 0] = R; print(f"  bob: {n} strands, {tot.mean():.1f} cm long on average"); return out, rng.random(n), (T[t], bw)


def bun(h, S, T, n=30000, K=12, seed=23):
    """hair combed back over the skull into a knot at the back of the head"""
    rng = np.random.default_rng(seed); ey = h.eyeC[0][1]; P = h.P; C = np.array([0, ey + 1.5, 4.2]); goal = np.array([0, ey + 5.2, -4.6]); knot = np.array([0, ey + 5.6, -6.6])
    area = .5 * np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); c = P[T].mean(1); hl = hairline(c, ey, np.full(len(c), .5)); ear = (np.abs(c[:, 0]) > 7.0) & (c[:, 1] < ey + 2.8) & (c[:, 2] > -1.5) & (c[:, 2] < 6.5)
    w = area * (hl > -.5) * ~ear; t = rng.choice(len(T), n, p=w / w.sum()); a, b = np.sqrt(rng.random(n)), rng.random(n); bw = np.stack([1 - a, a * (1 - b), a * b], 1); R = S.at(t, bw); keep = hairline(R, ey, fbm(R, 1.6, 120)) > rng.normal(0, .18, n); R, t, bw = R[keep], t[keep], bw[keep]; n = len(R)
    Se = Surf(P, T[~ear]); fine = rng.normal(0, 1, (n, 3)); u0 = R - C; r0 = np.linalg.norm(u0, axis=1); u0 /= r0[:, None]; u1 = goal - C; u1 /= np.linalg.norm(u1); om = np.arccos(np.clip(u0 @ u1, -1, 1)); so = np.maximum(np.sin(om), 1e-3); X = [R]; off = rng.uniform(.12, .55, n) + .25 * (fbm(R, 1.3, 7) - .5)
    for k in range(1, K):
        f = k / (K - 1); u = (np.sin((1 - f) * om) / so)[:, None] * u0 + (np.sin(f * om) / so)[:, None] * u1; u /= np.linalg.norm(u, axis=1, keepdims=True); tt, ww = Se.hit(np.repeat(C[None], n, 0), u); q = np.linalg.norm(Se.at(tt, ww) - C, axis=1); q[(tt < 0) | (q > 16.6)] = 9.2; X.append(C + u * (q + off * min(1, k / 2.) + .8 * f ** 3)[:, None] + fine * .03)
    X = np.stack(X, 1); X[:, 1:-1] = .25 * X[:, :-2] + .5 * X[:, 1:-1] + .25 * X[:, 2:]
    m = 11000; a0, ph, rr, tl = rng.uniform(0, 2 * np.pi, m), rng.normal(0, .55, m), rng.uniform(.75, 1.02, m) * 3.05, rng.uniform(1.6, 3.4, m); u = np.linspace(0, 1, K)[None]; ang = a0[:, None] + tl[:, None] * u; el = ph[:, None] + .35 * np.sin(ang * 1. + ph[:, None] * 3) + .15 * u; rk = rr[:, None] * (1 + .05 * np.sin(ph[:, None] * 14))
    B = np.stack([np.cos(ang) * np.cos(el) * rk, np.sin(ang) * np.cos(el) * rk, np.sin(el) * rk * .85], 2); B = knot + B + rng.normal(0, .03, (m, 1, 3)); tb = np.argmin(((c - goal) ** 2).sum(1)); X = np.concatenate([X, B]); t = np.concatenate([t, np.full(m, tb)]); bw = np.concatenate([bw, np.full((m, 3), 1 / 3)]); o = rng.permutation(len(X)); print(f"  bun: {len(X)} strands")
    return X[o], rng.random(len(X)), (T[t[o]], bw[o])


def strands(h: Head, M: dict):
    rng = np.random.default_rng(7); T = tris(h.L); S = Surf(h.P, T); E = h.eyeC[0]; ey = E[1]; out = {}
    # scalp hair: roots spread evenly over the scalp, a parting-free short crop brushed forward
    area = .5 * np.linalg.norm(np.cross(h.P[T[:, 1]] - h.P[T[:, 0]], h.P[T[:, 2]] - h.P[T[:, 0]]), axis=1)
    c = h.P[T].mean(1); hlT = hairline(c, ey, np.full(len(c), .5)); earish = (np.abs(c[:, 0]) > 7.75) & (c[:, 1] < ey + 2.0) & (c[:, 1] > ey - 6) & (c[:, 2] > 2.2) & (c[:, 2] < 6.6)
    w = area * (hlT > -.9) * ~earish; n = 42000
    t = rng.choice(len(T), n, p=w / w.sum()); a, b = np.sqrt(rng.random(n)), rng.random(n); bw = np.stack([1 - a, a * (1 - b), a * b], 1)
    R = S.at(t, bw); N = S.at(t, bw, S.N); N /= np.linalg.norm(N, axis=1, keepdims=True)
    hl = hairline(R, ey, fbm(R, 1.6, 120)); keep = hl > rng.normal(0, .22, n); R, N, hl, t, bw = R[keep], N[keep], hl[keep], t[keep], bw[keep]
    top = ss(ey + 5.5, ey + 9.5, R[:, 1]); 
    ln = (.80 + 3.0 * top) * ss(-.2, 1.3, hl) + .28; ln *= rng.uniform(.75, 1.15, len(R)) * (.82 + .4 * fbm(R, .9, 200))
    # direction: from the crown outwards and forwards, down on the sides
    crown = np.array([1.0, ey + 10.2, -6.0]); f = R - crown; f[:, 2] += 2.5 * top; f[:, 0] += 2.0 * top * ss(0, 8, R[:, 2] + 4); f = f * (1 - top[:, None]) + np.stack([f[:, 0] * .35 + 1.8, np.zeros(len(R)), np.abs(f[:, 2]) + 5], 1) * top[:, None]
    f[:, 1] -= 6 * (1 - top)
    cl = np.stack([fbm(R, 1.15, 210 + k) - .5 for k in range(3)], 1) * 5.5 + rng.normal(0, .55, R.shape); f = f / np.linalg.norm(f, axis=1, keepdims=True) + cl * (.26 + .22 * top)[:, None]
    f -= N * (f * N).sum(1, keepdims=True); f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-9
    K = 5; pts = np.zeros((len(R), K, 3)); fr = ss(4, 10, R[:, 2]) * top; lift = .85 * top + .9 * fr + .30 + rng.uniform(-.12, .18, len(R)); pos = R - N * .03; d = N * lift[:, None] + f * .8; d /= np.linalg.norm(d, axis=1, keepdims=True)
    for k in range(K):
        pts[:, k] = pos; pos = pos + d * (ln / (K - 1))[:, None]; d = d + (f * .42 - N * .24 * (1 + .4 * top[:, None])) ; d[:, 1] -= .05; d /= np.linalg.norm(d, axis=1, keepdims=True)
    out["hair"] = (pts, rng.random(len(R)), (T[t], bw))
    if LADY: out["hair"] = bob(h, S, T)
    if LADY: out["hairB"] = bun(h, S, T)
    # brows
    B, BD, BL = [], [], []
    for s in (1, -1):
        k = 900 if LADY else 1150; u = rng.beta(1.0, 1.2, k); v = rng.normal(0, .5, k).clip(-1, 1); x = 1.32 + 4.6 * u; yc = ey + 1.72 + .72 * np.sin(np.clip(u * 1.15, 0, 1) * 2.4) - .30 * u; hw = .56 * (1 - .58 * u) * ss(-.06, .12, u)
        if LADY: yc = ey + 1.95 + 1.02 * np.sin(np.clip(u * 1.10, 0, 1) * 2.35) - .42 * u; hw *= .62
        o = np.stack([s * x, yc + v * hw, np.full(k, 40.)], 1); tt, ww = S.hit(o, np.repeat([[0, 0, -1.]], k, 0)); ok = tt >= 0
        r = S.at(tt[ok], ww[ok]); nn = S.at(tt[ok], ww[ok], S.N); u, v = u[ok], v[ok]
        ang = np.radians(78 - 92 * np.clip(u * 1.35, 0, 1) - v * 26 + rng.normal(0, 8, len(u))); dr = np.stack([s * np.cos(ang), np.sin(ang), np.zeros(len(u))], 1)
        dr -= nn * (dr * nn).sum(1, keepdims=True); dr /= np.linalg.norm(dr, axis=1, keepdims=True); kp = rng.random(len(u)) < .10 + .90 * ss(-.02, .24, u + .10 * v) ** 1.3          # the inner end thins out, it doesn't stop
        B.append((r[kp], nn[kp], dr[kp], tt[ok][kp], ww[ok][kp])); BL.append((rng.uniform(.50, .88, len(u)) * (1 - .25 * u) * (.62 + .38 * ss(0, .22, u)))[kp])
    r, nn, dr, tt, ww = (np.concatenate(q) for q in zip(*B)); L = np.concatenate(BL); K = 4; pts = np.zeros((len(r), K, 3)); pos = r - nn * .02; d = nn * .32 + dr
    for k in range(K): pts[:, k] = pos; pos = pos + d / np.linalg.norm(d, axis=1, keepdims=True) * (L / (K - 1))[:, None]; d = d - nn * .20 + np.array([0, -.10, 0]) * (k > 0)
    out["brow"] = (pts, rng.random(len(r)), (T[tt], ww))
    # lashes, on MakeHuman's own lash strips (they carry every morph, so the lashes ride the blink)
    LS = []
    V, VT, F, FT, G = mh.load()
    for side in "lr":
        for part, cnt, lg in (("1", 0, 0), ("2", 0, 0)):
            fs = F[G == f"helper-{side}-eyelashes-{part}"]; LS.append((side, part, fs))
    out["lash_faces"] = LS
    return out, S


def lash_strands(h: Head, LS, morphs):
    """hairs along the lash strips; returns points and, per morph, the points' offsets"""
    rng = np.random.default_rng(9); res, rn = [], []; ups = []
    for side, part, fs in LS:
        vs, L = mh.compact(fs); X = h.H[vs]; eye = h.eyeC[0 if side == "l" else 1]
        lp = mh.loops(L)[0]; q = X[lp]
        # the strip's two long sides: near the eyeball (roots) and far (tips)
        dist = np.linalg.norm(X - eye, axis=1); root = dist < np.median(dist)
        out_i = vs[root], vs[~root]; upper = X[~root][:, 1].mean() > X[root][:, 1].mean() - .02
        ups.append((side, part, len(vs), root.sum(), round(float(X[:, 1].mean() - eye[1]), 2), upper)); res.append((vs, root, upper, side))
    return res, ups


def mouth(h: Head):
    """teeth (one by one), gums and tongue, tied to MakeHuman's own helper meshes so that they ride the jaw"""
    from scipy.spatial import cKDTree
    V, VT, F, FT, G = mh.load(); P, T, kind, src = [], [], [], []; n = 0
    def add(p, t, k, g): nonlocal n; P.append(p); T.append(t + n); kind.append(np.full(len(p), k)); src.append([g] * len(p)); n += len(p)
    for g, top in (("helper-upper-teeth", 1), ("helper-lower-teeth", 0)):
        Q = h.H[np.unique(F[G == g])]; x1, z0, z1 = np.abs(Q[:, 0]).max(), Q[:, 2].min(), Q[:, 2].max(); ye = Q[:, 1].min() if top else Q[:, 1].max() - .42
        a = np.linspace(0, 1, 400); X = x1 * np.sin(a * np.pi / 2) ** .92 * .93; Z = z0 + (z1 - .12 - z0) * np.cos(a * np.pi / 2) ** .80; L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(Z)))])
        wd = np.array([.86, .68, .78, .72, .70, 1.02, 1.0] if top else [.56, .60, .70, .72, .74, 1.08, 1.04]); wd = wd * (L[-1] * .97 / wd.sum()); ht = np.array([1.02, .90, 1.02, .84, .78, .74, .70]) if top else np.array([.82, .84, .94, .82, .76, .72, .70])
        c = np.cumsum(wd) - wd / 2; nu, nv = 18, 13
        for sd in (1, -1):
            for i in range(7):
                x, z = np.interp(c[i], L, X), np.interp(c[i], L, Z); dx, dz = np.interp(c[i] + .05, L, X) - np.interp(c[i] - .05, L, X), np.interp(c[i] + .05, L, Z) - np.interp(c[i] - .05, L, Z); l = np.hypot(dx, dz); tx, tz = dx / l, dz / l; nx, nz = -tz, tx
                if nx * x + nz * (z - z0) < 0: nx, nz = -nx, -nz
                th = np.arange(nu) / nu * 2 * np.pi; ph = np.linspace(0, 1, nv); W = wd[i] * .485; D = .30 if i < 3 else .46; pts = []
                for q in ph:                                                 # from the biting edge to the root
                    e = np.sqrt(np.clip(1 - np.clip((.16 - q) / .16, 0, 1) ** 2, 0, 1)); sw = W * (.90 + .10 * np.sin(np.pi * min(1, q * 1.25)) - .20 * max(0, q - .6)) * (.80 + .20 * e); sdp = D * (.45 + .55 * min(1, q * 1.9) if i < 3 else 1) * (.55 + .45 * e) * (1 if q > 0 else .05); sw = sw if q > 0 else sw * .55
                    r = 1 / (np.abs(np.cos(th)) ** 3.2 + np.abs(np.sin(th)) ** 3.2) ** (1 / 3.2); u, v = sw * r * np.cos(th), sdp * r * np.sin(th); y = ye + (q * ht[i] * 1.25 + (.05 if i == 1 else 0) - (.10 if i == 2 else 0) * (1 - np.abs(np.cos(th)))) * (1 if top else -1)
                    pts.append(np.stack([sd * (x + tx * u + nx * v), np.full(nu, 0.) + y, z + tz * u + nz * v], 1))
                pts = np.stack(pts).reshape(-1, 3); I = np.array([[a_ * nu + b, (a_ + 1) * nu + b, (a_ + 1) * nu + (b + 1) % nu, a_ * nu + b, (a_ + 1) * nu + (b + 1) % nu, a_ * nu + (b + 1) % nu] for a_ in range(nv - 1) for b in range(nu)]).reshape(-1, 3)
                cp = np.concatenate([I, np.array([[0, (b + 1) % nu, b] for b in range(1, nu - 1)])]); nn = normals(pts, cp); out_ = (nn * (pts - pts.mean(0))).sum(1).mean(); add(pts, cp if out_ > 0 else cp[:, ::-1], 0, g)
        # the gum: a scalloped tube over the roots
        m = 180; gr = .42 if top else .16; s_ = np.linspace(-L[-1], L[-1], m) * (.97 if top else .74); gx, gz = np.sign(s_) * np.interp(np.abs(s_), L, X), np.interp(np.abs(s_), L, Z); e_ = np.cumsum(np.concatenate([[0], wd])); sc = np.array([np.min(np.abs(np.abs(q) - e_)) for q in s_]); k = 14; th = np.arange(k) / k * 2 * np.pi
        tg = np.gradient(np.stack([gx, gz], 1), axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); no = np.stack([-tg[:, 1], tg[:, 0]], 1); no *= np.sign((no * np.stack([gx, gz - z0], 1)).sum(1, keepdims=True)); hh = np.interp(np.abs(s_), np.cumsum(wd) - wd / 2, ht); yb = hh * .80 - .16 * np.exp(-(sc / .12) ** 2)
        pts = np.stack([np.stack([gx + no[:, 0] * gr * np.cos(t), ye + (yb + .70 + .70 * np.sin(t)) * (1 if top else -1), gz + no[:, 1] * gr * np.cos(t)], 1) for t in th], 1).reshape(-1, 3); I = np.array([[a_ * k + b, (a_ + 1) * k + b, (a_ + 1) * k + (b + 1) % k, a_ * k + b, (a_ + 1) * k + (b + 1) % k, a_ * k + (b + 1) % k] for a_ in range(m - 1) for b in range(k)]).reshape(-1, 3); ctr = np.repeat(pts.reshape(m, k, 3).mean(1), k, 0)
        add(pts, I if (normals(pts, I) * (pts - ctr)).sum(1).mean() > 0 else I[:, ::-1], 1, g)
    pu, L = mh.compact(F[G == "helper-tongue"]); nn = len(pu); Sm = None
    for _ in range(2): S, L = mh.catmull(nn, L); nn = S.shape[0]; Sm = S if Sm is None else S @ Sm
    add(Sm @ h.H[pu] - [0, .55, .5], tris(L), 2, "helper-tongue"); P, T, kind, src = np.concatenate(P), np.concatenate(T), np.concatenate(kind), np.concatenate(src); out = {}
    J = mh.target("fu/jawOpen") * h.k; D = {"jaw": J, **{a: getattr(h, "H_" + a) - h.H for a in PEOPLE}}
    for k in D:
        d = np.zeros_like(P)
        for g in np.unique(src):
            v = np.unique(F[G == g]); t, i = cKDTree(h.H[v]).query(P[src == g], k=8); w = 1 / (t + .15) ** 2; w /= w.sum(1, keepdims=True); d[src == g] = (D[k][v][i] * w[..., None]).sum(1)
        out["mth_d_" + k] = d.astype(np.float32)
    print(f"  mouth: {len(P)} points"); return {"mth_pos": P.astype(np.float32), "mth_kind": kind.astype(np.float32), "mth_tri": T.astype(np.uint32), **out}


def write(h: Head, M: dict, ST: dict):
    blobs, meta, off = [], {}, 0
    def put(name, a):
        nonlocal off
        a = np.ascontiguousarray(a); b = a.tobytes(); pad = (-len(b)) % 4; meta[name] = {"off": off, "len": a.size, "type": str(a.dtype), "shape": list(a.shape)}
        blobs.append(b + b"\0" * pad); off += len(b) + pad
    T = tris(h.R); put("pos", h.P.astype(np.float32)); put("pid", h.pid.astype(np.uint32)); uv = h.uvr.astype(np.float32); put("uv", uv); put("tri", T.astype(np.uint32)); put("ptri", tris(h.L).astype(np.uint32))
    from embreex import rtcore_scene as rtcs
    from embreex.mesh_construction import TriangleMesh
    sc = rtcs.EmbreeScene(); TriangleMesh(sc, h.P[tris(h.L)].astype(np.float32)); N = normals(h.P, tris(h.L)); th = np.zeros(len(h.P)); rg = np.random.default_rng(3)
    for k in range(12):
        d = -N + rg.normal(0, .35, N.shape); d /= np.linalg.norm(d, axis=1, keepdims=True)
        th += np.exp(-np.asarray(sc.run((h.P - N * .02).astype(np.float32), d.astype(np.float32), np.full(len(d), 30., np.float32), query="DISTANCE")) / .42) / 12
    th = th * (1 - ss(.02, .2, h.pit)) - ss(.03, .42, h.pit); put("thin", th.astype(np.float32))      # below zero: inside a nostril
    for k, a in mouth(h).items(): put(k, a)
    ms = {}
    for k, d in M.items():
        nz = np.flatnonzero(np.abs(d).max(1) > 2e-4); s = float(np.abs(d).max() / 32000)
        if len(nz) == 0: continue
        put("m_" + k + "_i", nz.astype(np.uint32)); put("m_" + k + "_d", np.round(d[nz] / s).astype(np.int16)); ms[k] = s
    ex = {}
    for k in ("hair", "brow", "lash") + (("hairB",) if LADY else ()):
        pts, rnd, bind = ST[k]; put(k, pts.astype(np.float32)); put(k + "_r", rnd.astype(np.float32))
        if bind is not None: put(k + "_t", bind[0].astype(np.uint32)); put(k + "_w", bind[1].astype(np.float32))
    for k, v in ST.get("lashm", {}).items(): put("lm_" + k, v.astype(np.float32))
    ages = {a: {"eyes": np.stack([H[14598:14670].mean(0), H[14670:14742].mean(0)]).tolist(), "r": float(np.linalg.norm(H[14598:14670] - H[14598:14670].mean(0), axis=1).mean())}
            for a, H in (("adult", h.H), *((a, getattr(h, "H_" + a)) for a in PEOPLE))}
    (OUT / "head.bin").write_bytes(b"".join(blobs))
    (OUT / "head.json").write_text(json.dumps({"arrays": meta, "morphScale": ms, "ages": ages, "hairK": int(ST["hair"][0].shape[1]), "scale": h.k, "tip": h.tip.tolist(), "pitL": h.pitL.tolist(), "pitR": h.pitR.tolist()}))
    print(f"  head.bin {off / 1e6:.1f} MB")


def main():
    if not LADY: raise SystemExit("the men's heads are windscreen_short's files (assets/human is a link): run  WHO=woman python3 -m tools.human")
    OUT.mkdir(parents=True, exist_ok=True); h = Head(); M = h.morphs()
    ST, S = strands(h, M)
    # lashes
    res, ups = lash_strands(h, ST["lash_faces"], M); print("  lash strips", ups)
    ST["lash"], ST["lashm"] = lashes(h, res)
    write(h, M, ST)
    if "nopaint" not in sys.argv: paint(h)
    return h


def lashes(h, res):
    rng = np.random.default_rng(5); names = [m for m in MORPHS if m.startswith("eye")]; tg = {m: mh.target("fu/" + m) * h.k for m in names}
    ages = {"age_" + a: getattr(h, "H_" + a) - h.H for a in PEOPLE}; tg.update(ages)
    pts, rn, md = [], [], {k: [] for k in tg}
    for vs, root, upper, side in res:
        X = h.H[vs]; ro, ti = vs[root], vs[~root]
        o = np.argsort(h.H[ro][:, 0]); ro = ro[o]; o = np.argsort(h.H[ti][:, 0]); ti = ti[o]
        k = 150 if upper else 85; u = (np.arange(k) + rng.uniform(.1, .9, k)) / k
        def samp(ids, A, uu):
            x = np.clip(uu, 0, 1) * (len(ids) - 1); i = np.minimum(x.astype(int), len(ids) - 2); f = (x - i)[:, None]; return A[ids[i]] * (1 - f) + A[ids[i + 1]] * f
        fan = u + rng.normal(0, .012, k); ln = rng.uniform(.75, 1.1, k) * (1.15 if LADY else 1.) * (1. if upper else (.40 if LADY else .62)) * (.55 + .45 * np.sin(np.pi * np.clip(u, .04, .96)) ** .5)
        def strand(H):
            a, b = samp(ro, H, u), samp(ti, H, fan); d = (b - a) * ln[:, None]; K = 5; P = np.zeros((k, K, 3)); up = np.array([0, 1., 0]) * (1 if upper else -1)
            L = np.linalg.norm(d, axis=1, keepdims=True)
            for q in range(K): s = q / (K - 1); P[:, q] = a + d * s + up * L * .20 * (s * s - .8 * s)
            return P
        base = strand(h.H); pts.append(base); rn.append(rng.random(k))
        for m, D in tg.items(): md[m].append(strand(h.H + D) - base)
    return (np.concatenate(pts), np.concatenate(rn), None), {k: np.concatenate(v) for k, v in md.items()}


if __name__ == "__main__":
    main()
