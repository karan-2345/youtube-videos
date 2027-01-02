"""
tools/gas.py -- one ion on its way through a crowd of neutral air molecules: hard spheres that really collide (equal masses, no energy lost).
    python3 tools/gas.py       -> assets/phys/gas.bin + gas.json   (about 20 s: 40 crowds in 4 processes, the one with the clearest path is kept)
The field pulls only the ion (+x). Everything the neutrals do afterwards comes from the hits, and the picture, the counter and the clicks all read this run.
SIMPLIFIED (said on screen): the ion is far rarer, and the heat motion far faster, than can be drawn. Units: molecule radii of about 0.5; 60 steps a second of film.
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from numba import njit

OUT = Path(__file__).resolve().parents[1] / "assets/phys"
BOX = np.array([[-17., 31.], [-15., 15.], [-7.0, 2.2]]); N, R, FPS, SUB, T = 1900, .52, 60, 8, 4.0
ACC, V0 = 36., .55                                                    # the pull on the ion, the neutrals' own slow motion


@njit(cache=True)
def run(p, v, nf, sub, dt, lo, hi, acc, R):
    n = len(p); out = np.zeros((nf, n, 3), np.float32); hits = []; cs = 2 * R + .02; nc = np.maximum(1, ((hi - lo) / cs).astype(np.int64)); w = (hi - lo) / nc
    head = np.full((nc[0], nc[1], nc[2]), -1, np.int64); nxt = np.zeros(n, np.int64); ci = np.zeros((n, 3), np.int64)
    for f in range(nf):
        out[f] = p
        for s in range(sub):
            v[0, 0] += acc * dt; v[0, 1] += (-9. * p[0, 1] - 3. * v[0, 1]) * dt; v[0, 2] += (-16. * p[0, 2] - 3. * v[0, 2]) * dt      # pulled along, and held near the middle as by the field lines
            head[:] = -1
            for i in range(n):
                for k in range(3):
                    p[i, k] += v[i, k] * dt
                    if i and p[i, k] < lo[k]: p[i, k] = 2 * lo[k] - p[i, k]; v[i, k] = abs(v[i, k])
                    if i and p[i, k] > hi[k]: p[i, k] = 2 * hi[k] - p[i, k]; v[i, k] = -abs(v[i, k])
                    ci[i, k] = min(nc[k] - 1, max(0, int((p[i, k] - lo[k]) / w[k])))
                a, b, c = ci[i]; nxt[i] = head[a, b, c]; head[a, b, c] = i
            for i in range(n):
                for a in range(max(0, ci[i, 0] - 1), min(nc[0], ci[i, 0] + 2)):
                    for b in range(max(0, ci[i, 1] - 1), min(nc[1], ci[i, 1] + 2)):
                        for c in range(max(0, ci[i, 2] - 1), min(nc[2], ci[i, 2] + 2)):
                            j = head[a, b, c]
                            while j >= 0:
                                if j > i:
                                    dx, dy, dz = p[j, 0] - p[i, 0], p[j, 1] - p[i, 1], p[j, 2] - p[i, 2]; d2 = dx * dx + dy * dy + dz * dz
                                    if d2 < 4 * R * R and d2 > 1e-9:
                                        d = d2 ** .5; dx /= d; dy /= d; dz /= d; u = (v[i, 0] - v[j, 0]) * dx + (v[i, 1] - v[j, 1]) * dy + (v[i, 2] - v[j, 2]) * dz
                                        if u > 0:
                                            v[i, 0] -= u * dx; v[i, 1] -= u * dy; v[i, 2] -= u * dz; v[j, 0] += u * dx; v[j, 1] += u * dy; v[j, 2] += u * dz
                                            if u > 1.5: hits.append((f + s / sub, float(i), float(j), u, p[i, 0], p[i, 1]))
                                        o = (2 * R - d) / 2; p[i, 0] -= dx * o; p[i, 1] -= dy * o; p[i, 2] -= dz * o; p[j, 0] += dx * o; p[j, 1] += dy * o; p[j, 2] += dz * o
                                j = nxt[j]
    return out, hits


def start(seed):
    g = np.random.default_rng(seed); p = [np.array([-8.6, 0., 0.])]; lo, hi = BOX[:, 0], BOX[:, 1]
    while len(p) < N:
        q = lo + (hi - lo) * g.random((4000, 3))
        for c in q:
            if len(p) >= N: break
            if np.min(((np.array(p) - c) ** 2).sum(1)) > (2.15 * R) ** 2 and not (c[0] < -6.6 and abs(c[1]) < 1.3 and abs(c[2]) < 1.3 and c[0] > -10): p.append(c)
    v = g.normal(0, V0, (N, 3)); v[0] = [3., 0, 0]
    return np.array(p), v


def trial(seed):
    p, v = start(seed); nf = int(T * FPS); o, h = run(p.copy(), v.copy(), nf, SUB, 1 / FPS / SUB, BOX[:, 0], BOX[:, 1], ACC, R); H = np.array(h); I = H[H[:, 1] == 0]; k = int(3.7 * FPS)
    t = I[:, 0] / FPS; t = t[t < 3.7]; gaps = np.diff(np.r_[.0, t, 3.7]); x = o[k, 0, 0]; off = np.abs(o[:k, 0, 1:]).max(); hard = (I[:, 3] > 5).sum()
    score = -abs(len(t) - 12) * .3 - gaps.max() * 3 - gaps.std() * 3 - max(0, off - 2.) * 2 - max(0, x - 23) * .3 + .25 * min(hard, 10)
    return seed, score, f"{seed}: {len(t)} hits, {hard} hard, longest wait {gaps.max():.2f} s, reaches {x:.1f}, off {off:.1f}, score {score:.2f}", o, H, I


if __name__ == "__main__":
    nf, best = int(T * FPS), None
    with ProcessPoolExecutor(4) as ex:
        for seed, score, line, o, H, I in ex.map(trial, range(1, 41)):
            print(line)
            if best is None or score > best[0]: best = (score, seed, o, H, I)
    _, seed, o, H, I = best; q = np.round((o - BOX[:, 0]) / (BOX[:, 1] - BOX[:, 0]) * 65000 + 200).clip(0, 65535).astype(np.uint16); (OUT / "gas.bin").write_bytes(q.tobytes())
    drift = (o[-1, 1:, 0] - o[-30, 1:, 0]).mean() / (29 / FPS)
    (OUT / "gas.json").write_text(json.dumps({"n": N, "nf": nf, "fps": FPS, "box": BOX.tolist(), "seed": seed, "r": R, "ion": [[round(float(a[0] / FPS), 4), round(float(a[3]), 2), round(float(a[4]), 2), round(float(a[5]), 2)] for a in I], "other": [[round(float(a[0] / FPS), 4), round(float(a[3]), 2)] for a in H[H[:, 1] > 0]], "hit": [[round(float(a[0] / FPS), 3), int(a[1]), int(a[2]), round(float(a[3]), 1)] for a in H]}))
    print("seed", seed, "ion hits", len(I), "other hits", len(H) - len(I), "mean drift of the neutrals at the end", round(float(drift), 3), (OUT / "gas.bin").stat().st_size // 1024, "KB")
