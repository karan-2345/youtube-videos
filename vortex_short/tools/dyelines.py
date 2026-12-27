"""
tools/dyelines.py -- the dye in the cross-section, drawn from its own edges. A flow map (tools/ringmap.py) can't show a sheet of dye thinner
than one of its cells, so after a few turns fine lines break up into dots. Here the edges of the dyed water themselves are carried
forwards by the solved flow, with new points put in wherever a line stretches, and every picture is filled exactly: what is thinner
than a pixel comes out as its true share of that pixel.

    python3 -m tools.dyelines k0 k1 [k0 k1 ...]    # -> renders/cache/ring/dye/<k>.bin (two bytes a texel: share of crimson, share of white)
"""

from __future__ import annotations

import json
import sys
import time

import numpy as np
from numba import njit, prange

from tools.ringmap import CA, FINE, load, vel

GI, GO = 0.5, 0.557                                              # the glass, inside and outside
GLASS = [(0.524, 0.0), (0.557, -0.206)]                          # the outside of the tube, as in the solver: thinner towards the lip
WHITE = tuple(0.170 - 0.075 * np.linspace(0, 1, 22) ** 1.6)      # the white water's reach round the lip: 22 edges make one soft one
A = dict(tex=1500, wr=1500, wz=3150)                             # the first moments, seen very close; z starts at -0.6
B = dict(tex=1000, wr=1150, wz=2850)                             # later: from 2.2 below the core


@njit(parallel=True, fastmath=True, cache=True)
def carry(Va, Vb, P, pin, ih, z0, dt, sub):
    """one stored moment forwards (RK4, `sub` steps, the flow linear in time between two moments)"""
    h = dt / sub
    for p in prange(P.shape[0]):
        if pin[p]:
            continue
        r, z = P[p]
        for s in range(sub):
            f = (s / sub, (s + 0.5) / sub, (s + 1) / sub)
            u = np.zeros((4, 2))
            for q in range(4):
                a = 0.0 if q == 0 else 0.5 if q < 3 else 1.0
                t = f[0] if q == 0 else f[1] if q < 3 else f[2]
                x, y = (r + a * h * u[q - 1, 0], z + a * h * u[q - 1, 1]) if q else (r, z)
                ua, wa = vel(Va, 0, x, y, ih, z0)
                ub, wb = vel(Vb, 0, x, y, ih, z0)
                u[q, 0], u[q, 1] = ua + (ub - ua) * t, wa + (wb - wa) * t
            r = abs(r + h / 6 * (u[0, 0] + 2 * u[1, 0] + 2 * u[2, 0] + u[3, 0]))
            z += h / 6 * (u[0, 1] + 2 * u[1, 1] + 2 * u[2, 1] + u[3, 1])
        o = 0.512 + min(0.045, 0.012 - z * 0.16)                  # never through the glass: back to the nearest face
        if z < 0 and GI < r < o:
            if -z < min(r - GI, o - r):
                z = 0.0
            else:
                r = GI if r - GI < o - r else o
        P[p, 0], P[p, 1] = r, z


def refine(C, rc, zc, lo):
    """a new point on every stretch that has grown too long (a cubic through its neighbours); C = [r, z, pinned, where it started]"""
    for _ in range(6):
        d = np.hypot(*np.diff(C[:, :2], axis=0).T)
        m = (C[1:, :2] + C[:-1, :2]) / 2
        far = np.clip(0.12 * np.hypot(m[:, 0] - rc, m[:, 1] - zc), 0.0006, 0.005) * np.clip((m[:, 0] - GI) ** 2 * 400 + (m[:, 1] / .05) ** 2, .2, 1)
        far[m[:, 1] < lo] = 0.05
        i = np.nonzero(d > far)[0]
        if not len(i):
            break
        p0, p1, p2, p3 = C[np.maximum(i - 1, 0)], C[i], C[i + 1], C[np.minimum(i + 2, len(C) - 1)]
        q = (p1 + p2) / 2
        ok = (np.hypot(*(p1 - p0)[:, :2].T) < 3 * d[i]) & (np.hypot(*(p3 - p2)[:, :2].T) < 3 * d[i]) & (i > 0) & (i + 2 < len(C)) & (d[i] < .03)
        q[ok, :2] = ((9 * (p1 + p2) - p0 - p3) / 16)[ok, :2]
        q[:, 0], q[:, 2] = np.abs(q[:, 0]), 0
        C = np.insert(C, i + 1, q, 0)
    return C


@njit(cache=True)
def fill(P, w0, tex, wr, wz):
    """the exact share of every texel that lies inside the closed outline P"""
    a = np.zeros((wz, wr + 2), np.float64)
    n = len(P)
    for e in range(n):
        x0, y0 = P[e, 0] * tex, (P[e, 1] - w0) * tex
        x1, y1 = P[(e + 1) % n, 0] * tex, (P[(e + 1) % n, 1] - w0) * tex
        if y0 == y1:
            continue
        sg = 1.0
        if y0 > y1:
            x0, y0, x1, y1, sg = x1, y1, x0, y0, -1.0
        k = (x1 - x0) / (y1 - y0)
        if y0 < 0:
            x0, y0 = x0 - y0 * k, 0.0
        y1 = min(y1, float(wz))
        x = x0
        for j in range(int(y0), int(np.ceil(y1))):
            dy = min(j + 1.0, y1) - max(float(j), y0)
            if dy <= 0:
                continue
            xn = x + k * dy
            d = dy * sg
            l, h = min(max(min(x, xn), 0.0), float(wr)), min(max(max(x, xn), 0.0), float(wr))
            x = xn
            i0, i1 = int(l), int(np.ceil(h))
            if i1 <= i0 + 1:
                f = 0.5 * (l + h) - i0
                a[j, i0] += d * (1 - f)
                a[j, i0 + 1] += d * f
            else:                                                 # the edge crosses several texels in this row: each gets its trapezium
                c0 = 0.0
                for i in range(i0, i1):
                    u, v = max(l, float(i)), min(h, i + 1.0)
                    t = (v - u) / (h - l)
                    f = 0.5 * (u + v) - i
                    a[j, i] += d * t * (1 - f)
                    a[j, i + 1] += d * t * f
                    c0 += t
    out = np.empty((wz, wr), np.float32)
    for j in range(wz):
        s = 0.0
        for i in range(wr):
            s += a[j, i]
            out[j, i] = min(1.0, abs(s))
    return out


def main(spans) -> None:
    info, tr = json.loads((CA / "info.json").read_text()), json.loads((CA / "track.json").read_text())
    want = {k for a, b in zip(spans[::2], spans[1::2]) for k in range(a, b + 1)}
    V, D, t0 = load(max(want) + 2), CA / "dye", time.time()
    D.mkdir(exist_ok=True)
    ih, z0, dt = 1 / info["h"], info["z0"], info["dt"]
    line = lambda a, b, n: np.stack([np.linspace(a[0], b[0], n), np.linspace(a[1], b[1], n)], 1)
    mk = lambda P: np.column_stack([P, np.zeros(len(P)), P[:, 0]])
    # the top of the tube's water, from the axis to the lip, where it stays stuck
    I = mk(line((0, 0), (GI, 0), 300))
    I[:, 0] = I[:, 3] = GI * (1 - (1 - np.linspace(0, 1, 300)) ** 2.2)                     # denser towards the lip, where the lines stretch most
    I[-1, 2] = 1
    # the white water's outer edge: up the outside of the glass, over the lip, and down to the tube's water
    W = []
    for w in WHITE:
        arc = np.linspace(0, np.pi, 160)
        P = np.concatenate([line((GO, -.42 - w), (GI + w, -.42 - w), 20)[:-1], line((GI + w, -.42 - w), (GI + w, 0), 80)[:-1], np.stack([GI + w * np.cos(arc), w * np.sin(arc)], 1)])
        P = mk(P)
        P[0, 2] = 1
        P[0, 0] = GO
        W.append(P)
    REACH = list(WHITE)
    for k in range(max(want) + 1):
        if k == FINE + 1:                                          # from further away fewer edges look just as soft
            W, REACH = W[1::3], REACH[1::3]
        if k:
            for q, C in enumerate([I, *W]):
                C = C.copy()
                carry(V[k - 1:k], V[k:k + 1], C[:, :2], C[:, 2] > 0, ih, z0, dt, 3)
                C = refine(C, tr["r"][k], tr["z"][k], tr["z"][k] - 2.4)
                if k < 9 and not q:                              # the first curl is only a few of the solver's cells across: iron out their corners
                    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(C[:, :2], axis=0).T))])
                    e = np.linspace(0, L[-1], int(L[-1] / .0006) + 1)          # evenly spaced, so that every corner is smoothed over the same length
                    from scipy.ndimage import gaussian_filter1d
                    P = np.stack([np.interp(e, L, C[:, c]) for c in (0, 1)], 1)
                    G = np.stack([gaussian_filter1d(np.pad(P[:, c], 60, mode="reflect", reflect_type="odd"), 4.5)[60:-60] for c in (0, 1)], 1)
                    C = np.column_stack([G, np.zeros(len(e)), np.interp(e, L, C[:, 3])])
                    C[0, 0], C[-1, :3] = 0, (GI, 0, 1)
                if q:
                    W[q - 1] = C
                else:
                    I = C
        if k in want:
            s, w0 = (A, -0.6) if k <= FINE else (B, tr["z"][k] - 2.2)
            red = fill(np.concatenate([I[:, :2], [(GI, -3.9), (0, -3.9)]]), w0, **s)
            wht = 0
            for w, C in zip(REACH, W):
                seam = I[I[:, 3] >= GI - w][:, :2]
                # both edges end at the same drop of water: the outer line's last point
                wht = wht + fill(np.concatenate([C[:, :2], seam, GLASS]), w0, **s) / len(W)
            f = D / f"{k:04d}.bin"
            np.stack([red, np.minimum(wht, 1 - red)], -1).__mul__(255).round().astype(np.uint8).tofile(f.with_suffix(".tmp"))
            f.with_suffix(".tmp").rename(f)
        if k % 40 == 0:
            print(f"  dye lines {k}  {len(I)} + {sum(map(len, W))} points  ({time.time() - t0:.0f} s)", flush=True)
    (CA / "dye.json").write_text(json.dumps({"fine": FINE, "a": {**A, "w0": -0.6}, "b": {**B, "below": 2.2}}))
    print("  dye lines: done", flush=True)


if __name__ == "__main__":
    main([int(x) for x in sys.argv[1:]])
