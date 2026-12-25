"""
tools/mh.py -- the MakeHuman base mesh (CC0) and its targets, subdivision, and a texture layout with room for the nose.

The raw data (base.obj, *.target) comes from the `anny` package on PyPI (anny/data/mpfb2 and faceunits01, both CC0):
    pip download --no-deps anny -d /tmp/anny && unzip -q /tmp/anny/anny*.whl 'anny/data/*' -d ~/.cache     (or point MH at that data folder)
Units here are centimetres: y up, z forward (out of the face), x to the person's left.
"""

from __future__ import annotations

import gzip
import json
import os
from collections import defaultdict
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import splu

MH = Path(os.environ.get("MH", Path.home() / ".cache/anny/data"))
T = MH / "mpfb2" / "targets"


def load():
    """-> V (n,3) cm, VT (m,2), quads: v index (k,4), vt index (k,4), group per face"""
    v, vt, f, ft, g, grp = [], [], [], [], "", []
    for line in open(MH / "mpfb2/3dobjs/base.obj"):
        if line.startswith("v "): v.append([float(x) for x in line.split()[1:4]])
        elif line.startswith("vt"): vt.append([float(x) for x in line.split()[1:3]])
        elif line.startswith("g "): g = line.split()[1]
        elif line.startswith("f "):
            p = [q.split("/") for q in line.split()[1:]]
            f.append([int(q[0]) - 1 for q in p]); ft.append([int(q[1]) - 1 for q in p]); grp.append(g)
    return np.array(v) * 10, np.array(vt), np.array(f), np.array(ft), np.array(grp)


def target(name: str, n: int = 19158) -> np.ndarray:
    """a morph as dense offsets in cm; 'nose/nose-hump-incr' or 'fu/eyeBlinkLeft'"""
    p = (MH / "faceunits01/targets/faceunits" / (name[3:] + ".target")) if name.startswith("fu/") else T / (name + ".target.gz")
    d = np.zeros((n, 3))
    op = gzip.open if p.suffix == ".gz" else open
    with op(p, "rt") as fh:
        for line in fh:
            q = line.split()
            if len(q) == 4 and not line.startswith("#"): d[int(q[0])] = [float(x) for x in q[1:]]
    return d * 10


def person(V, sex="male", age="young", mix=(("caucasian", 1.0),), weight="averageweight", muscle="averagemuscle", details=()):
    P = V.copy()
    for eth, w in mix:
        P += w * target(f"macrodetails/{eth}-{sex}-{age}")
    P += target(f"macrodetails/universal-{sex}-{age}-{muscle}-{weight}")
    for name, w in details:
        for q in ([name] if not name.startswith("*") else ["l" + name[1:], "r" + name[1:]]):
            folder, base = q.split(":") if ":" in q else (None, q)
            P += w * target(q)
    return P


def catmull(nv: int, F: np.ndarray):
    """one Catmull-Clark step as a sparse matrix: (S, F2), with P2 = S @ P for positions, morphs or UVs"""
    nf = len(F)
    e = np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2); es = np.sort(e, 1)
    uq, inv = np.unique(es, axis=0, return_inverse=True); inv = inv.reshape(-1); ne = len(uq)
    fid = np.repeat(np.arange(nf), 4); cnt = np.bincount(inv, minlength=ne)
    r, c, d = [], [], []
    def add(i, j, w): r.append(np.asarray(i)); c.append(np.asarray(j)); d.append(np.broadcast_to(w, np.shape(i)).astype(float))
    fp = nv + ne + np.arange(nf)                                         # face points
    for k in range(4): add(fp, F[:, k], .25)
    ep = nv + np.arange(ne); inner = cnt == 2                            # edge points
    for k in range(2): add(ep, uq[:, k], np.where(inner, .25, .5))
    m = inner[inv]
    for k in range(4): add(ep[inv[m]], F[fid[m], k], .0625)
    val = np.zeros(nv); np.add.at(val, uq.reshape(-1), 1)                # vertex points
    bnd = np.zeros(nv, bool); be = uq[cnt == 1]; bnd[be.reshape(-1)] = True
    used = val > 0
    i = np.flatnonzero(used & ~bnd); n = np.maximum(val, 1)
    add(i, i, (n[i] - 3) / n[i])
    w = used & ~bnd
    for a, b in ((0, 1), (1, 0)):                                        # 2R/n: edge midpoints
        q = w[uq[:, a]]; va = uq[q, a]
        add(va, va, 1 / n[va] ** 2); add(va, uq[q, b], 1 / n[va] ** 2)
    for k in range(4):                                                   # Q/n: face points
        q = w[F[:, k]]; va = F[q, k]
        for j in range(4): add(va, F[q, j], .25 / n[va] ** 2)
    i = np.flatnonzero(bnd); add(i, i, .75)
    nb = np.zeros(nv); np.add.at(nb, be.reshape(-1), 1)
    for a, b in ((0, 1), (1, 0)): add(be[:, a], be[:, b], .25 / nb[be[:, a]])
    i = np.flatnonzero(~used); add(i, i, 1.)
    S = sp.csr_matrix((np.concatenate(d), (np.concatenate(r), np.concatenate(c))), shape=(nv + ne + nf, nv))
    E = ep[inv].reshape(nf, 4)
    F2 = np.concatenate([np.stack([F[:, k], E[:, k], fp, E[:, (k + 3) % 4]], 1) for k in range(4)])
    return S, F2


def compact(F):
    """renumber faces to the vertices they use -> (used vertex ids, F local)"""
    u, inv = np.unique(F, return_inverse=True)
    return u, inv.reshape(F.shape)


def islands(nv, F):
    e = np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2)
    g = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nv, nv))
    k, lab = sp.csgraph.connected_components(g, directed=False)
    return lab


def loops(F):
    """boundary loops of a quad mesh, each a list of vertex ids in order"""
    e = np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2)
    s = set(map(tuple, e)); nxt = defaultdict(list)
    for a, b in s:
        if (b, a) not in s: nxt[a].append(b)
    out, seen = [], set()
    for a in list(nxt):
        if a in seen: continue
        L, c = [], a
        while c not in seen and nxt[c]:
            seen.add(c); L.append(c); c = nxt[c][0]
        out.append(L)
    return sorted(out, key=len, reverse=True)


def outline(UV, P, F, w, h, r=.18, n=2.6):
    """put the outer boundary on a convex rounded box (w x h), spaced by its real length: a layout that can't fold"""
    L = loops(F)[0]; d = np.linalg.norm(P[np.roll(L, -1)] - P[L], axis=1); s = np.concatenate([[0], np.cumsum(d)[:-1]]) / d.sum()
    c = UV.mean(0); a = np.unwrap(np.arctan2(UV[L, 1] - c[1], UV[L, 0] - c[0])); sg = np.sign(a[-1] - a[0])
    th = np.linspace(0, 2 * np.pi, 4001); bx = np.sign(np.cos(th)) * np.abs(np.cos(th)) ** (2 / n) * w / 2; by = np.sign(np.sin(th)) * np.abs(np.sin(th)) ** (2 / n) * h / 2
    q = np.concatenate([[0], np.cumsum(np.hypot(np.diff(bx), np.diff(by)))]); q /= q[-1]
    # turn the ring so the boundary points stay as close as they can to where they were
    best = min(np.linspace(0, 1, 200, endpoint=False), key=lambda o: ((np.interp((o + sg * s) % 1, q, bx) - (UV[L, 0] - c[0]) * w) ** 2 + (np.interp((o + sg * s) % 1, q, by) - (UV[L, 1] - c[1]) * h) ** 2).sum())
    U = (UV - UV.mean(0)) * [w, h]; U[L] = np.stack([np.interp((best + sg * s) % 1, q, bx), np.interp((best + sg * s) % 1, q, by)], 1); return U + [w / 2, h / 2]


def relax(UV, P, F, dens, iters=40, power=.6):
    """spread texture space evenly over the surface (Yoshizawa's stretch-minimising iteration): UV (n,2) from the
    base layout, P (n,3), F quads, dens (n,) the wanted detail; the outer outline stays, holes are filled while solving"""
    Ls = loops(F); n = len(P)
    tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    # the other diagonal too, so the weights do not lean one way
    tri2 = np.concatenate([F[:, [1, 2, 3]], F[:, [1, 3, 0]]])
    U, Q, D = [UV], [P], [dens]; m = n; extra = []
    for L in Ls[1:]:
        U.append(UV[L].mean(0)[None]); Q.append(P[L].mean(0)[None]); D.append(dens[L].mean()[None] * .25)
        extra += [[L[i], m, L[(i + 1) % len(L)]] for i in range(len(L))]; m += 1
    U = np.concatenate(U); Q = np.concatenate(Q); D = np.concatenate(D)
    X = np.array(extra, int).reshape(-1, 3); t1 = np.concatenate([tri, X]); T2 = np.concatenate([tri, tri2, X, X])
    fixed = np.zeros(m, bool); fixed[Ls[0]] = True; free = np.flatnonzero(~fixed)
    i = np.concatenate([T2[:, [0, 1]], T2[:, [1, 2]], T2[:, [2, 0]]]); i = np.concatenate([i, i[:, ::-1]])
    ln = np.linalg.norm(Q[i[:, 0]] - Q[i[:, 1]], axis=1) + 1e-6
    W = sp.csr_matrix((1 / ln, (i[:, 0], i[:, 1])), shape=(m, m))
    A3 = .5 * np.linalg.norm(np.cross(Q[t1[:, 1]] - Q[t1[:, 0]], Q[t1[:, 2]] - Q[t1[:, 0]]), axis=1) * D[t1].mean(1) ** 2 + 1e-9
    best, bestS = U, 1e9
    for it in range(iters):
        d = np.asarray(W.sum(1)).ravel(); L = sp.diags(d) - W
        A = L[free][:, free].tocsc(); b = -L[free][:, np.flatnonzero(fixed)] @ U[fixed]
        lu = splu(A); N = U.copy(); N[free] = np.stack([lu.solve(b[:, k]) for k in range(2)], 1)
        a = N[t1[:, 1]] - N[t1[:, 0]]; c = N[t1[:, 2]] - N[t1[:, 0]]; A2 = np.abs(a[:, 0] * c[:, 1] - a[:, 1] * c[:, 0]) * .5 + 1e-12
        s = np.sqrt(A3 / A2); s /= np.sqrt(A3.sum() / A2.sum())
        tot = np.sqrt((s ** 2 * A3).sum() / A3.sum())
        if tot < bestS: best, bestS = N.copy(), tot
        U = N
        num = np.zeros(m); den = np.zeros(m)
        for k in range(3): np.add.at(num, t1[:, k], A3 * s ** 2); np.add.at(den, t1[:, k], A3)
        sig = np.sqrt(num / den) ** power
        W = W @ sp.diags(1 / sig)                           # softer springs around the starved vertices, so they spread
    return best[:n], bestS
