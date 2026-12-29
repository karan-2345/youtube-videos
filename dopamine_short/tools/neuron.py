"""tools/neuron.py -- nerve cells of the substantia nigra: a body with tapering, forking arms as one smooth skin (neuron_0..2.bin), and one axon that forks until it fills a
region (tree.bin). -> assets/cells/. Units: the cell body is about 1 across."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ni
from skimage.measure import marching_cubes

OUT = Path(__file__).resolve().parents[1] / "assets" / "cells"


def pack(name, D):
    OUT.mkdir(parents=True, exist_ok=True); bl, meta, off = [], {}, 0
    for q, a in D.items():
        b = np.ascontiguousarray(a).tobytes(); b += b"\0" * (-len(b) % 4); meta[q] = {"off": off, "len": int(a.size), "type": str(a.dtype)}; bl.append(b); off += len(b)
    (OUT / f"{name}.bin").write_bytes(b"".join(bl)); (OUT / f"{name}.json").write_text(json.dumps({"arrays": meta})); print(f"  {name}.bin {off / 1e6:.2f} MB")


def walk(rng, p, d, L, r0, r1, wob, st=.12, pull=None):
    n = max(3, int(L / st)); P = [np.r_[p, r0]]; d = d / np.linalg.norm(d); w = rng.normal(0, 1, 3)
    for k in range(1, n + 1):
        w = w * .82 + rng.normal(0, .55, 3); d = d + wob * w * st + (0 if pull is None else pull * st); d /= np.linalg.norm(d); p = p + d * st; u = k / n; P.append(np.r_[p, r0 + (r1 - r0) * u ** .75])
    return np.array(P), d


def neuron(seed, name, H=.042):
    rng = np.random.default_rng(seed); S = []; k = rng.integers(5, 7); ax = rng.normal(0, 1, (k, 3)); ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    for _ in range(200): f = ax[:, None] - ax[None]; dd = np.linalg.norm(f, axis=2) + np.eye(k); ax = ax + .05 * (f / dd[..., None] ** 3).sum(1); ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    ax *= [1., 1.05, .8]
    def grow(p, d, L, r, lv):
        P, d2 = walk(rng, p, d, L, r, r * .52, .85); S.append(P)
        if lv < 3:
            for s in (1, -1): q = np.cross(d2, rng.normal(0, 1, 3)); q /= np.linalg.norm(q); grow(P[-1, :3], d2 + s * q * rng.uniform(.35, .75), L * rng.uniform(.75, 1.15), r * .50, lv + 1)
    for a in ax: grow(a * .25, a, rng.uniform(1.4, 2.0), .21, 1)
    allp = np.concatenate(S); lo, hi = allp[:, :3].min(0) - .4, allp[:, :3].max(0) + .4; lim = 5.6; lo, hi = np.maximum(lo, -lim), np.minimum(hi, lim); n = ((hi - lo) / H).astype(int) + 1; D = np.full(n, 9., np.float32); g = [lo[i] + np.arange(n[i]) * H for i in range(3)]
    def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
    X = np.stack(np.meshgrid(*g, indexing="ij"), -1).astype(np.float32); q = X / [.62, .74, .56]; D = (np.linalg.norm(q, axis=-1) - 1) * .58
    for P in S:                                                            # each arm is stamped in its own box only
        a = np.maximum(((P[:, :3].min(0) - lo - .75) / H).astype(int), 0); b = np.minimum(((P[:, :3].max(0) - lo + .75) / H).astype(int) + 1, n)
        if (b <= a).any(): continue
        sl = tuple(slice(a[i], b[i]) for i in range(3)); Y = X[sl]; d = np.full(Y.shape[:3], 9., np.float32)
        for u, v in zip(P[:-1:2], np.concatenate([P[2::2], P[-1:]])):
            e = v[:3] - u[:3]; t = np.clip(((Y - u[:3].astype(np.float32)) @ e.astype(np.float32)) / max((e ** 2).sum(), 1e-6), 0, 1); d = np.minimum(d, np.linalg.norm(Y - u[:3].astype(np.float32) - t[..., None] * e.astype(np.float32), axis=-1) - (u[3] + (v[3] - u[3]) * t))
        D[sl] = smin(D[sl], d, .34 if P[0, 3] > .15 else .12)
    nz = ni.zoom(rng.random((12, 12, 12)), np.array(n) / 12, order=3)[:n[0], :n[1], :n[2]] - .5; D += .05 * nz; V, T, _, _ = marching_cubes(D, 0., gradient_direction="ascent"); G = np.stack([ni.map_coordinates(q, V.T, order=1) for q in np.gradient(ni.gaussian_filter(D, .8))], 1); G /= np.linalg.norm(G, axis=1, keepdims=True) + 1e-9
    if (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * G[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    ao = np.clip(ni.map_coordinates(ni.gaussian_filter(np.clip(D, -.3, .3), 5), V.T, order=1) * 3 + .75, 0, 1); pack(name, {"pos": (V * H + lo).astype(np.float32), "nor": G.astype(np.float32), "tri": T.astype(np.uint32), "ao": ao.astype(np.float32)}); print("   ", len(V), "points")


def tree():
    """the axon: grows towards random targets in a wide cloud (space colonisation), so that it forks and fills it. Out: segments (a, b), radius, distance along the fibre, and beads"""
    rng = np.random.default_rng(4); from scipy.spatial import cKDTree
    n = 9000; u = rng.normal(0, 1, (n, 3)); u /= np.linalg.norm(u, axis=1, keepdims=True); T = u * rng.random((n, 1)) ** .42 * [17.5, 20, 8] + [0, 31, -4]; c = rng.normal(0, 1, (46, 3)); c = c / np.linalg.norm(c, axis=1, keepdims=True) * rng.random((46, 1)) ** .4 * [16, 18, 7] + [0, 31, -4]; T = T[np.linalg.norm((T[:, None] - c[None]) / rng.uniform(1.5, 3.4, (1, 46, 1)), axis=2).min(1) > 1]; n = len(T); T += 2.2 * np.stack([np.sin(T[:, 1] * .4), np.sin(T[:, 0] * .35 + 1), np.sin(T[:, 0] * .3 + T[:, 1] * .3)], 1)
    P = [np.array([0, .6, 0.])]; par = [-1]; d = np.array([.1, 1, 0.])
    for k in range(34): d = d + np.array([.16 * np.sin(k * .5), .15, .12 * np.cos(k * .37)]) * .5; d /= np.linalg.norm(d); P.append(P[-1] + d * .42); par.append(k)
    P, par = list(P), list(par); st = .34; alive = np.ones(n, bool); base = 18
    for it in range(170):
        A = np.array(P); kd = cKDTree(A[base:]); q = T[alive]
        if not len(q): break
        dist, ix = kd.query(q); near = dist < (7.5 if it < 60 else 14); ix = ix[near] + base; v = q[near] - A[ix]; v /= np.linalg.norm(v, axis=1, keepdims=True); S = np.zeros_like(A); np.add.at(S, ix, v); c = np.bincount(ix, minlength=len(A)); g = np.where(c > 0)[0]; new = []
        for i in g:
            e = S[i] / c[i] + rng.normal(0, .42, 3); L = np.linalg.norm(e)
            if L > .1: new.append((A[i] + e / L * st, i))
        for p, i in new: P.append(p); par.append(int(i))
        d2, _ = cKDTree(np.array(P)).query(T); alive &= d2 > .55
        if len(P) > 52000: break
    P, par = np.array(P), np.array(par); N = len(P); dist = np.zeros(N); kids = np.zeros(N)
    for i in range(1, N): dist[i] = dist[par[i]] + np.linalg.norm(P[i] - P[par[i]])
    for i in range(N - 1, 0, -1): kids[par[i]] += kids[i] + 1
    Q = P.copy()                                                           # smooth the steps
    for _ in range(3):
        c = np.bincount(par[1:], minlength=N); s = np.zeros_like(Q); np.add.at(s, par[1:], Q[1:]); m = c == 1; m[0] = False; Q[m] = .5 * Q[m] + .25 * (Q[par[m]] + s[m])
    r = .030 + .085 * np.minimum(1, (kids / 9000)) ** .45; i = np.arange(1, N); b = i[(rng.random(N - 1) < .30) & (kids[1:] < 160)]; print("  tree", N, "nodes, longest path", dist.max().round(1), "beads", len(b), "box", Q.min(0).round(1), Q.max(0).round(1))
    pack("tree", {"a": Q[par[i]].astype(np.float32), "b": Q[i].astype(np.float32), "r": np.stack([r[par[i]], r[i], dist[par[i]], dist[i]], 1).astype(np.float32), "bead": np.concatenate([Q[b], dist[b][:, None]], 1).astype(np.float32)})


if __name__ == "__main__":
    w = sys.argv[1:] or ["0", "1", "2", "tree"]
    for k in w: tree() if k == "tree" else neuron(21 + 7 * int(k), f"neuron_{k}")
