"""
tools/walls.py -- jigsaw walls whose stones share their exact edges, and their meshes:  python3 tools/walls.py [hero giant shake pave]

A wall starts as a grid of small cells; stones are grown from cells (irregular rectangles whose corners bite into their
neighbours), the corners of the outlines are pushed about, every side is bowed a little, and because two neighbours use the
SAME outline between them, they fit with nothing in between. Each stone then gets a mesh: a pillowed face with rounded
edges, and sides that run back into the wall.

  renders/cache/walls/<name>.json   for each stone: outline, centre, area, box; the hero stone's twelve corners
  renders/cache/walls/<name>.bin    Float32: position 3, normal 3, uv 2, edge distance 1, stone 1, random 1, side 1 (12 a vertex); Uint32 index
"""
from __future__ import annotations

import json
import sys
from multiprocessing import Process
from pathlib import Path

import numba as nb
import numpy as np
import shapely
from scipy.spatial import Delaunay
from shapely.geometry import LineString, Polygon

OUT = Path(__file__).resolve().parents[1] / "renders" / "cache" / "walls"

# the twelve-angled stone of Hatun Rumiyoc: a block with a bite out of each corner (4 corners x 3 = 12), cells as in the wall
TWELVE = ["..#####..",
          "..#######",
          "#########",
          "#########",
          "#########",
          "########.",
          ".#######."]


def layout(W, H, seed, wmin, wmax, hmin, hmax, hero=None, notch=0.55):
    """cells -> stone number; row 0 is the bottom."""
    r = np.random.default_rng(seed); g = -np.ones((H, W), int); n = 0
    if hero:
        mask, x0, y0 = hero
        for j, row in enumerate(reversed(mask)):
            for i, c in enumerate(row):
                if c == "#": g[y0 + j, x0 + i] = 0
        n = 1
    def top(x, y):                                                # how far up column x is filled, from row y
        while y < H and g[y, x] >= 0: y += 1
        return y
    while (g < 0).any():
        ys, xs = np.nonzero(g < 0); y = ys.min(); x = xs[ys == y].min()
        run = 0
        while x + run < W and g[y, x + run] < 0: run += 1
        joints = {u for u in range(x + 1, x + run) if y > 0 and g[y - 1, u - 1] != g[y - 1, u]}      # where the course below has its joints
        opts = [w for w in range(wmin, wmax + 1) if w == run or run - w >= wmin]
        if not opts: opts = [run]
        sc = [r.random() + (0 if w == run else -3.0 * (x + w in joints) - 1.2 * (x + w - 1 in joints or x + w + 1 in joints)) + 0.6 * any(x < u < x + w for u in joints) for w in opts]
        w = opts[int(np.argmax(sc))]
        # height: often level with a neighbour, so that the next stone can lie across both
        flush = [t - y for t in ([top(x - 1, y)] if x else []) + ([top(x + w, y)] if x + w < W else []) if hmin <= t - y <= hmax]
        h = int(r.choice(flush)) if flush and r.random() < 0.72 else int(r.integers(hmin, hmax + 1))
        k = 1
        while k < h and y + k < H and (g[y + k, x:x + w] < 0).all(): k += 1
        if 0 < H - (y + k) < hmin and (g[y + k:, x:x + w] < 0).all(): k = H - y
        g[y:y + k, x:x + w] = n; n += 1
    # slivers join the neighbour they touch most
    for _ in range(6):
        for s in range(1 if hero else 0, n):
            m = g == s; a = m.sum()
            if a == 0: continue
            ys, xs = np.nonzero(m); bw, bh = np.ptp(xs) + 1, np.ptp(ys) + 1
            if a < wmin * hmin * 0.6 or min(bw, bh) < 2:
                cnt = {}
                for y, x in zip(ys, xs):
                    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                        v, u = y + dy, x + dx
                        if 0 <= v < H and 0 <= u < W and g[v, u] != s and not (hero and g[v, u] == 0): cnt[g[v, u]] = cnt.get(g[v, u], 0) + 1
                if cnt: g[m] = max(cnt, key=cnt.get)
    # corners bite into neighbours: a corner cell (or a 2 x 1 pair) of one stone goes to the stone beside it
    for s in range(1 if hero else 0, n):
        if not (g == s).any() or r.random() > notch: continue
        for _ in range(2):
            m = g == s; ys, xs = np.nonzero(m)
            if m.sum() < 9: break
            cy, cx = [(ys.min(), xs.min()), (ys.min(), xs.max()), (ys.max(), xs.min()), (ys.max(), xs.max())][r.integers(4)]
            if not m[cy, cx]: continue
            sy, sx = (1 if cy == ys.min() else -1), (1 if cx == xs.min() else -1)
            hh, ww = [(1, 2), (2, 1), (2, 2), (1, 3)][r.integers(4)]
            if hh > np.ptp(ys) * 0.55 or ww > np.ptp(xs) * 0.6: continue
            cells = [(cy + sy * j, cx + sx * i) for j in range(hh) for i in range(ww)]
            side = (cy, cx - sx) if r.random() < 0.7 else (cy - sy, cx)
            if not (0 <= side[0] < H and 0 <= side[1] < W): continue
            o = g[side]
            if o == s or (hero and o == 0) or not all(m[c] for c in cells): continue
            old = g.copy()
            for c in cells: g[c] = o
            if any(not Polygonish(g == q) for q in (s, o)): g = old
    ids = [i for i in np.unique(g)]
    if hero: ids = [0] + [i for i in ids if i != 0]
    return np.vectorize({v: k for k, v in enumerate(ids)}.get)(g), len(ids)


def Polygonish(m):
    """one simply connected piece, no corner-to-corner touching"""
    from scipy.ndimage import label
    if label(m)[1] != 1 or label(np.pad(~m, 1, constant_values=True), np.ones((3, 3)))[1] != 1: return False
    p = np.pad(m, 1); a, b, c, d = p[:-1, :-1], p[:-1, 1:], p[1:, :-1], p[1:, 1:]
    return not ((a & d & ~b & ~c) | (b & c & ~a & ~d)).any()


def outlines(g, n, cell, seed, push=0.32, bow=0.035, step=0.025, hero_push=0.2, warp=0.34, free=()):
    """the shared outlines: nodes pushed about, every side one bowed curve used by both stones"""
    H, W = g.shape; r = np.random.default_rng(seed + 100); p = np.pad(g, 1, constant_values=-1)
    def corner(y, x): return p[y, x], p[y, x + 1], p[y + 1, x], p[y + 1, x + 1]              # the four cells round a grid point
    node, pts = {}, []
    for y in range(H + 1):
        for x in range(W + 1):
            a, b, c, d = corner(y, x)
            if a == b == c == d or (a == b and c == d) or (a == c and b == d): continue
            pts.append((x, y))
    A = np.array(pts, float)
    for x, y in pts:
        near = np.sort(np.abs(A - [x, y]).sum(1))[1]; a, b, c, d = corner(y, x); hero0 = hero_push and 0 in (a, b, c, d)
        turn = [a, b, c, d].count(0) in (1, 3); k = (hero_push if hero0 and turn else 0.04 if hero0 else push) * min(near, 3) * (0.8 if near < 2 else 0.62); o = r.uniform(-k, k, 2)
        wx = warp * np.sin(x * 0.31 + y * 0.53 + seed) + warp * 0.7 * np.sin(y * 0.9 - x * 0.17 + 2.0 * seed); wy = warp * np.sin(x * 0.37 + 1.7 * seed) + warp * 0.8 * np.sin(x * 0.83 + y * 0.21 + seed)
        if hero0: wx, wy = wx * 0.3, wy * 0.3
        o = o + [wx, wy]
        if x in (0, W): o[0] = 0
        if y == 0 or y == H: o[1] = 0
        node[(x, y)] = (np.array([x, y], float) + o) * cell
    sides, rings = {}, []
    def side(a, b):
        key = (min(a, b), max(a, b))
        if key not in sides:
            A, B = node[key[0]], node[key[1]]; L = np.linalg.norm(B - A); k = max(2, int(np.ceil(L / step))); t = np.linspace(0, 1, k + 1)
            nn = np.array([-(B - A)[1], (B - A)[0]]) / L; edge = (key[0][0] == key[1][0] and key[0][0] in (0, W)) or (key[0][1] == key[1][1] and key[0][1] in (0, H))
            w = 0 if edge and not free else r.uniform(-1, 1) * bow * L * np.sin(np.pi * t) + r.uniform(-1, 1) * bow * 0.45 * L * np.sin(2 * np.pi * t) + r.uniform(-1, 1) * bow * 0.25 * L * np.sin(3 * np.pi * t)
            sides[key] = A + (B - A) * t[:, None] + nn * np.asarray(w).reshape(-1, 1)
        return sides[key] if key[0] == a else sides[key][::-1]
    for s in range(n):
        m = p == s; nxt = {}
        for y, x in zip(*np.nonzero(m)):                                                      # counter-clockwise, y up
            Y, X = y - 1, x - 1
            if not m[y - 1, x]: nxt[(X, Y)] = (X + 1, Y)
            if not m[y, x + 1]: nxt[(X + 1, Y)] = (X + 1, Y + 1)
            if not m[y + 1, x]: nxt[(X + 1, Y + 1)] = (X, Y + 1)
            if not m[y, x - 1]: nxt[(X, Y + 1)] = (X, Y)
        st = next(k for k in nxt if k in node); ring, cur, prev = [st], nxt[st], st
        while cur != st:
            if cur in node: ring.append(cur)
            cur = nxt[cur]
        pts = np.concatenate([side(ring[i], ring[(i + 1) % len(ring)])[:-1] for i in range(len(ring))])
        rings.append((pts, [node[q] for q in ring], ring))
    return rings, sides




def score(rings, hero):
    """lower is better: thin spikes, stubs, tall seams that run straight through several courses"""
    bad, corners = 0.0, 0
    for i, (pts, nodes, ring) in enumerate(rings):
        q = np.array(nodes); a, b = np.roll(q, 1, 0) - q, np.roll(q, -1, 0) - q; la, lb = np.linalg.norm(a, axis=1), np.linalg.norm(b, axis=1)
        ang = np.degrees(np.arccos(np.clip((a * b).sum(1) / (la * lb), -1, 1))); bad += 3.0 * (ang < 58).sum() + 6.0 * (ang < 42).sum()
        P = Polygon(pts); bad += 8.0 * (not P.is_valid) + 4.0 * (P.buffer(-0.09 * np.sqrt(P.area)).geom_type != "Polygon") + 2.0 * max(0, 0.62 - P.area / P.minimum_rotated_rectangle.area) * 10
        corners += min(((ang > 60) & (ang < 140)).sum(), 9)
    ups = {}                                                                                        # chains of nearly upright sides
    for _, _, ring in rings:
        for p, q in zip(ring, ring[1:] + ring[:1]):
            if p[0] == q[0] and p[1] < q[1]: ups.setdefault(p[0], set()).update(range(p[1], q[1]))
    for x, ys in ups.items():
        run = best = 0
        for y in range(max(ys) + 2): run = run + 1 if y in ys else 0; best = max(best, run)
        bad += 0.9 * max(0, best - 7)
    return bad - 0.30 * corners


def best(W, H, cell, seeds, lay, out, hero=None):
    r = []
    for sd in seeds:
        try: g, n = layout(W, H, sd, *lay[0], hero=hero, **lay[1]); rings, _ = outlines(g, n, cell, sd, **out); r.append((score(rings, hero), sd))
        except Exception: continue
    r.sort(); sd = r[0][1]; print(f"   seed {sd}: {r[0][0]:.1f} (median {r[len(r) // 2][0]:.1f})", flush=True)
    g, n = layout(W, H, sd, *lay[0], hero=hero, **lay[1]); rings, _ = outlines(g, n, cell, sd, **out)
    return g, n, rings


def lown(x, y, seed, L):
    """a smooth random surface, -1..1: a few waves in random directions"""
    r = np.random.default_rng(seed); s = 0
    for k in range(7):
        a = r.uniform(0, 2 * np.pi); f = 2 * np.pi / L * r.uniform(0.6, 1.9); s = s + np.sin(f * (x * np.cos(a) + y * np.sin(a)) + r.uniform(0, 6.28))
    return s / 3.2


def mesh(ring, i, grid, depth, edge=0.05, drop=0.04, puff=0.05, lump=0.014, gap=0.0004, seed=0, back=False, dback=4):
    """one stone -> vertex rows (12 floats) and triangles"""
    P = Polygon(ring).buffer(-gap); step = grid
    P = P if P.geom_type == "Polygon" else max(P.geoms, key=lambda q: q.area)
    def rim(d, st):
        q = P.buffer(-d, join_style=2) if d else P; out = []
        for pg in (q.geoms if q.geom_type == "MultiPolygon" else [q]):
            if pg.is_empty or pg.area < 1e-5: continue
            L = pg.exterior.length; k = max(8, int(L / st)); e = [pg.exterior.interpolate(L * j / k) for j in range(k)]
            out.append(np.array([[a.x, a.y] for a in e]))
        return out
    # the outer ring keeps the outline's own points, so its corners stay sharp
    outer = np.array(shapely.segmentize(P.exterior, step).coords)[:-1]
    if Polygon(outer).exterior.is_ccw is False: outer = outer[::-1]
    pts = [outer] + [q for f in (0.12, 0.32, 0.62, 1.05) for q in rim(edge * f, step)]
    x0, y0, x1, y1 = P.bounds; gx, gy = np.meshgrid(np.arange(x0, x1 + step, step), np.arange(y0, y1 + step * 0.87, step * 0.87)); gx[1::2] += step / 2
    r = np.random.default_rng(seed * 1000 + i); G = np.stack([gx.ravel(), gy.ravel()], 1) + r.uniform(-0.12, 0.12, (gx.size, 2)) * step
    inner = P.buffer(-edge * 1.05 - step * 0.5)
    if not inner.is_empty: G = G[shapely.contains_xy(inner, G[:, 0], G[:, 1])]; pts.append(G)
    V = np.concatenate(pts); V = V[np.unique((V * 1e5).round().astype(np.int64), axis=0, return_index=True)[1]] if False else V
    T = Delaunay(V).simplices; c = V[T].mean(1); T = T[shapely.contains_xy(P, c[:, 0], c[:, 1])]
    a, b, d = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; ar = (b[:, 0] - a[:, 0]) * (d[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (d[:, 0] - a[:, 0])
    T[ar < 0] = T[ar < 0][:, ::-1]; T = T[np.abs(ar) > 1e-10]
    line = LineString(np.vstack([outer, outer[:1]])); D = shapely.distance(line, shapely.points(V)); D[:len(outer)] = 0
    size = np.sqrt(P.area); e = np.clip(D / edge, 0, 1)
    z = -drop * (1 - np.sqrt(np.clip(1 - (1 - e) ** 2, 0, 1))) + puff * (1 - np.exp(-D / (0.24 * size))) + lump * lown(V[:, 0], V[:, 1], seed * 77 + i, 0.55 * size) * np.clip(D / (0.10 * size), 0, 1) + lump * 0.16 * lown(V[:, 0], V[:, 1], seed * 91 + i, 0.24 * size) * np.clip(D / (0.06 * size), 0, 1)
    F = np.column_stack([V, z]); fn = np.cross(F[T[:, 1]] - F[T[:, 0]], F[T[:, 2]] - F[T[:, 0]]); N = np.zeros_like(F)
    for k in range(3): np.add.at(N, T[:, k], fn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    rnd = float(np.random.default_rng(seed * 31 + i).random())
    row = lambda pos, nor, uv, dd, sd: np.column_stack([pos, nor, uv, dd, np.full(len(pos), i), np.full(len(pos), rnd), np.full(len(pos), sd)])
    # the texture is laid from the front, and wrapped round the rolled edge by its true length, so it is never stretched there
    td = np.concatenate([[0], np.linspace(0.02, 1.05, 60)]) * edge; te = np.clip(td / edge, 0, 1); tz = -drop * (1 - np.sqrt(np.clip(1 - (1 - te) ** 2, 0, 1)))
    seg = np.hypot(np.diff(td), np.diff(tz)) - np.diff(td); extra = np.interp(D, td, np.concatenate([np.cumsum(seg[::-1])[::-1], [0]]))
    near = shapely.get_coordinates(shapely.line_interpolate_point(line, shapely.line_locate_point(line, shapely.points(V)))) - V
    away = near / np.maximum(np.linalg.norm(near, axis=1, keepdims=True), 1e-9)
    t0 = np.roll(outer, -1, 0) - np.roll(outer, 1, 0); t0 /= np.linalg.norm(t0, axis=1, keepdims=True); away[:len(outer)] = np.column_stack([t0[:, 1], -t0[:, 0]])
    UV = V + away * extra[:, None]
    vs, ts, off = [row(F, N, UV, D, 0.0)], [T], len(F)
    # the sides: the outline pulled back into the wall, a separate ring per depth row; not quite flat, like a hand-cut bed
    k = len(outer); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([outer, outer[:1]]), axis=0), axis=1))]); ring2 = np.vstack([outer, outer[:1]])
    tang = np.roll(outer, -1, 0) - np.roll(outer, 1, 0); tang /= np.linalg.norm(tang, axis=1, keepdims=True); on = np.column_stack([tang[:, 1], -tang[:, 0]]); on2 = np.vstack([on, on[:1]])
    zs = -drop - (depth - drop) * np.linspace(0, 1, dback + 1) ** 1.3
    for j, zz in enumerate(zs):
        vs.append(row(np.column_stack([ring2, np.full(k + 1, zz)]), np.column_stack([on2, np.zeros(k + 1)]), np.column_stack([s, np.full(k + 1, zz)]), np.full(k + 1, min(1.0, -zz - drop)), 1.0))
    for j in range(dback):
        A = off + j * (k + 1) + np.arange(k); B = A + 1; C = A + k + 1; E = C + 1
        ts += [np.column_stack([A, C, B]), np.column_stack([B, C, E])]
    if back:
        o2 = off + (dback + 1) * (k + 1); vs.append(row(np.column_stack([V, np.full(len(V), -depth)]), np.tile([0, 0, -1.0], (len(V), 1)), V, D, 1.0)); ts.append(T[:, ::-1] + o2)
    return np.concatenate(vs).astype(np.float32), np.concatenate(ts).astype(np.uint32)


@nb.njit(cache=True)
def _reorder(T, n, C=14):
    """Tipsify (Sander et al. 2007): puts triangles that share vertices next to each other, so the software renderer reuses
    the vertices it has just computed instead of running the vertex shader two or three times for each."""
    m = len(T); cnt = np.zeros(n + 1, np.int64)
    for t in T.ravel(): cnt[t + 1] += 1
    off = np.cumsum(cnt); fill = off[:-1].copy(); adj = np.empty(3 * m, np.int64)
    for i in range(m):
        for j in range(3): adj[fill[T[i, j]]] = i; fill[T[i, j]] += 1
    live = cnt[1:].copy(); stamp = np.zeros(n, np.int64); dead = np.empty(3 * m, np.int64); nd = 0; done = np.zeros(m, np.bool_)
    out = np.empty((m, 3), np.int64); k = 0; clock = C + 1; cur = 0; f = 0
    while f >= 0:
        ring0 = nd
        for a in range(off[f], off[f + 1]):
            i = adj[a]
            if done[i]: continue
            for j in range(3):
                v = T[i, j]; out[k, j] = v; dead[nd] = v; nd += 1; live[v] -= 1
                if clock - stamp[v] > C: stamp[v] = clock; clock += 1
            done[i] = True; k += 1
        best, f = -1, -1
        for a in range(ring0, nd):
            v = dead[a]
            if live[v] > 0:
                p = clock - stamp[v] if clock - stamp[v] + 2 * live[v] <= C else 0
                if p > best: best, f = p, v
        while f < 0 and nd > 0:
            nd -= 1
            if live[dead[nd]] > 0: f = dead[nd]
        while f < 0 and cur < n:
            if live[cur] > 0: f = cur
            cur += 1
    return out


def misses(T, C=16):
    """vertex shader runs per triangle with a small first-in first-out cache"""
    q, n = [], 0
    for v in T[:20000].ravel().tolist():
        if v not in q:
            n += 1; q.append(v); q = q[-C:]
    return n / min(len(T), 20000)


def tidy(v, t):
    """one stone's mesh with its triangles in cache order and its vertices in the order they are first used"""
    t = _reorder(t.astype(np.int64), len(v)); u, first = np.unique(t.ravel(), return_index=True); o = u[np.argsort(first)]; new = np.full(len(v), -1, np.int64); new[o] = np.arange(len(o))
    return v[o], new[t].astype(np.uint32)


def write(name, rings, x0=0.0, y0=0.0, corners=None, fine=None, **kw):
    OUT.mkdir(parents=True, exist_ok=True); VS, TS, info, off, before, after = [], [], [], 0, 0, 0
    for i, (pts, nodes, ring) in enumerate(rings):
        q = pts + [x0, y0]; near = fine and Polygon(q).distance(Polygon([(fine[0] - fine[2], fine[1] - fine[2]), (fine[0] + fine[2], fine[1] - fine[2]), (fine[0] + fine[2], fine[1] + fine[2]), (fine[0] - fine[2], fine[1] + fine[2])])) < 1e-6
        v, t = mesh(q, i, **{**kw, **({'grid': 0.009} if near else {})}); before = misses(t) if i == 0 else before; v, t = tidy(v, t); after = misses(t) if i == 0 else after; VS.append(v); TS.append(t + off); off += len(v)
        P = Polygon(q); c = P.representative_point() if not P.contains(P.centroid) else P.centroid
        info.append({"n": len(t), "c": [round(c.x, 4), round(c.y, 4)], "area": round(P.area, 4), "box": [round(b, 4) for b in P.bounds],
                     "ring": np.round(q[::2], 4).tolist(), "nodes": np.round(np.array(nodes) + [x0, y0], 4).tolist()})
    V, T = np.concatenate(VS), np.concatenate(TS); (OUT / f"{name}.bin").write_bytes(V.tobytes() + T.tobytes())
    (OUT / f"{name}.json").write_text(json.dumps({"verts": len(V), "tris": len(T), "depth": kw.get("depth", 0.9), "stones": info, "corners": [] if corners is None else np.round(corners + [x0, y0], 4).tolist()}))
    print(f"   {name}: {len(rings)} stones, {len(V)} vertices, {len(T)} triangles, vertices per triangle {before:.2f} -> {after:.2f}", flush=True)


def hero():
    """the street wall in Cusco: 9.6 m x 9.2 m, stones about a metre across, the twelve-angled stone in the middle"""
    c = 0.2; W, H = 48, 46; g, n, rings = best(W, H, c, range(160), ((4, 8, 3, 6), dict(notch=0.62)), {}, hero=(TWELVE, 20, 10))
    own = [k for k, q in enumerate(rings[0][2]) if [np.pad(g, 1, constant_values=-1)[q[1] + dy, q[0] + dx] for dy in (0, 1) for dx in (0, 1)].count(0) in (1, 3)]
    assert len(own) == 12, len(own)
    write("hero", rings, corners=np.array([rings[0][1][k] for k in own]), fine=(0.93, 2.62, 0.25), x0=-W * c / 2 - 0.1, y0=0.0, grid=0.03, depth=0.9, edge=0.045, drop=0.038, puff=0.045, seed=1)


def street():
    """the same street seen along its length: 26 m x 5.4 m, with the twelve-angled stone at eye level"""
    c = 0.2; W, H = 130, 27; g, n, rings = best(W, H, c, range(28), ((4, 8, 3, 6), dict(notch=0.62)), {}, hero=(TWELVE, 60, 5))
    write("street", rings, x0=-W * c / 2, y0=0.0, grid=0.042, depth=0.5, edge=0.045, drop=0.038, puff=0.045, seed=1, dback=2)


def giant():
    """Sacsayhuaman: limestone giants, pillowed, 4 to 8 m tall, small stones between"""
    c = 0.62; W, H = 46, 14; g, n, rings = best(W, H, c, range(200), ((3, 7, 3, 7), dict(notch=0.7)), dict(push=0.36, bow=0.05, step=0.07, hero_push=0))
    write("giant", rings, -W * c / 2, 0.0, grid=0.1, depth=2.2, edge=0.24, drop=0.2, puff=0.26, lump=0.07, seed=2)


def shake():
    """a free-standing piece of jigsaw wall for the shaking test, 2.6 m x 3.6 m"""
    c = 0.2; W, H = 13, 18; g, n, rings = best(W, H, c, range(400), ((4, 7, 3, 5), dict(notch=1.0)), dict(push=0.3, hero_push=0))
    write("shake", rings, -W * c / 2, 0.0, grid=0.03, depth=0.6, edge=0.045, drop=0.035, puff=0.035, lump=0.010, seed=3, back=True)


def bricks():
    """the same size in square blocks: long straight joints"""
    bw, bh = 0.65, 0.40; rings = []
    for j in range(9):
        xs = np.arange(0, 2.6 + 1e-6, bw) if j % 2 == 0 else np.concatenate([[0], np.arange(bw / 2, 2.6, bw), [2.6]])
        for a, b in zip(xs[:-1], xs[1:]):
            q = np.array([[a, j * bh], [b, j * bh], [b, (j + 1) * bh], [a, (j + 1) * bh]]); pts = np.concatenate([np.linspace(q[k], q[(k + 1) % 4], max(2, int(np.linalg.norm(q[(k + 1) % 4] - q[k]) / 0.03)), endpoint=False) for k in range(4)])
            rings.append((pts, list(q), None))
    write("bricks", rings, -1.3, 0.0, grid=0.035, depth=0.6, edge=0.03, drop=0.022, puff=0.012, lump=0.005, seed=4, back=True)


def pave():
    """street paving, laid flat by the scene: 9 m x 7 m"""
    c = 0.2; W, H = 44, 34; g, n, rings = best(W, H, c, range(60), ((3, 6, 2, 4), dict(notch=0.4)), dict(push=0.3, hero_push=0))
    write("pave", rings, -W * c / 2, 0.0, grid=0.05, depth=0.12, edge=0.03, drop=0.02, puff=0.010, lump=0.008, seed=5, dback=1)


def temple():
    """Coricancha: straight courses that get lower toward the top, with trapezoid niches (left open)"""
    r = np.random.default_rng(5); rings, y, W, niches = [], 0.0, 9.6, [(-3.0,), (0.0,), (3.0,)]
    hs = np.linspace(0.52, 0.30, 11); n0, n1 = 3, 7                                          # the niche spans courses n0..n1-1
    Y = np.concatenate([[0], np.cumsum(hs)]); half = lambda yy: 0.46 - 0.10 * (yy - Y[n0]) / (Y[n1] - Y[n0])
    for j, h in enumerate(hs):
        a, b = Y[j], Y[j + 1]; spans = [(-W / 2, None, W / 2, None)]
        if n0 <= j < n1:
            e = [-W / 2]; spans = []
            for (cx,) in niches: spans.append((e[-1], (e[-1] if len(e) > 1 else None), cx, "L")); e.append(cx)
            spans.append((e[-1], e[-1], W / 2, None))
        for x0, lo, x1, hi in spans:
            la, lb = (x0, x0) if lo is None else (x0 + half(a), x0 + half(b)); ra, rb = (x1, x1) if hi is None else (x1 - half(a), x1 - half(b))
            k = max(1, round((ra - la) / r.uniform(0.62, 0.85))); t = np.linspace(0, 1, k + 1); t[1:-1] += r.uniform(-0.16, 0.16, k - 1) / k
            for p, q in zip(t[:-1], t[1:]):
                Q = np.array([[la + (ra - la) * p, a], [la + (ra - la) * q, a], [lb + (rb - lb) * q, b], [lb + (rb - lb) * p, b]])
                pts = np.concatenate([np.linspace(Q[m], Q[(m + 1) % 4], max(2, int(np.linalg.norm(Q[(m + 1) % 4] - Q[m]) / 0.03)), endpoint=False) for m in range(4)]); rings.append((pts, list(Q), None))
    write("temple", rings, 0.0, 0.0, grid=0.04, depth=0.8, edge=0.028, drop=0.018, puff=0.022, lump=0.004, seed=6)


def church():
    """the colonial church front that hid the Inca wall: one plastered slab with a door, two windows and a bell gable, broken into some 230 pieces"""
    from scipy.spatial import Voronoi
    from shapely.geometry import box, Point
    from shapely.ops import unary_union
    arch = lambda x, y0, w, h: unary_union([box(x - w / 2, y0, x + w / 2, y0 + h - w / 2), Point(x, y0 + h - w / 2).buffer(w / 2, 24)])
    curve = [(-1.9 - 1.3 * (1 - np.sin(t)), 6.6 + 1.0 * np.sin(t) if t < 1.57 else 7.6) for t in np.linspace(0, 1.57, 12)]
    gable = Polygon([(-3.2, 6.55), *curve, (-1.9, 7.6), (-1.9, 9.1), (-1.45, 9.25), (-0.9, 9.9), (0, 10.25), (0.9, 9.9), (1.45, 9.25), (1.9, 9.1), (1.9, 7.6), *[(-x, y) for x, y in curve[::-1]], (3.2, 6.55)]).buffer(0)
    S = unary_union([box(-7.2, 0, 7.2, 6.6), gable]).difference(unary_union([arch(0, -0.01, 1.7, 3.1), arch(-3.6, 2.9, 0.85, 1.6), arch(3.6, 2.9, 0.85, 1.6), arch(-0.85, 7.55, 0.8, 1.5), arch(0.85, 7.55, 0.8, 1.5), arch(0, 4.35, 0.95, 0.95 + 0.001)]))
    r = np.random.default_rng(12); P = []
    for _ in range(40000):                                                                        # finer near the crack that splits it, coarser at the ends
        x, y = r.uniform(-7.2, 7.2), r.uniform(0, 10.3); d = 0.30 + 0.062 * abs(x - 0.35 * np.sin(y)) + 0.015 * y
        if all((x - a) ** 2 + (y - b) ** 2 > d * d for a, b in P): P.append((x, y))
    P = np.array(P); far = np.array([[-60, 0], [60, 0], [0, -60], [0, 70]]); V = Voronoi(np.vstack([P, far])); rings = []
    for i in range(len(P)):
        reg = V.regions[V.point_region[i]]
        if -1 in reg or not reg: continue
        c = Polygon(V.vertices[reg]).intersection(S)
        for q in (c.geoms if c.geom_type == "MultiPolygon" else [c]):
            if q.geom_type != "Polygon" or q.area < 0.02: continue
            pts = np.array(shapely.segmentize(q.exterior, 0.09).coords)[:-1]; pts = pts if q.exterior.is_ccw else pts[::-1]; rings.append((pts, [np.array(a) for a in np.array(q.exterior.coords)[:-1]], None))
    write("church", rings, 0.0, 0.0, grid=0.10, depth=0.26, edge=0.02, drop=0.0, puff=0.0, lump=0.0, gap=0.0, seed=7, back=True, dback=3)


if __name__ == "__main__":
    ALL = {f.__name__: f for f in (hero, street, giant, shake, bricks, pave, temple, church)}
    ps = [Process(target=ALL[k]) for k in (sys.argv[1:] or ALL)]
    [p.start() for p in ps]; [p.join() for p in ps]
