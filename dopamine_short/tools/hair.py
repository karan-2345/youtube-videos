"""tools/hair.py -- hair styles as strands: 'bun' (parted at the side, combed back over the ears into a low knot, with loose wisps) and 'swept' (short sides, wavy top).
Each returns (points n x K x 3, a random number per strand, (triangle vertices, weights) of the root, so the hair follows the scalp)."""
import numpy as np


def _roots(h, T, S, ey, rng, n, low=-.9, sharp=.22, dh=0.):
    from tools import human as hu
    tri = h.P[T]; area = .5 * np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1); c = tri.mean(1); hl = hu.hairline(c, ey, np.full(len(c), .5)) - dh
    ear = (np.abs(c[:, 0]) > 7.45) & (c[:, 1] < ey + 2.0) & (c[:, 1] > ey - 6) & (c[:, 2] > 2.2) & (c[:, 2] < 6.6); w = area * (hl > low) * ~ear
    t = rng.choice(len(T), n, p=w / w.sum()); a, b = np.sqrt(rng.random(n)), rng.random(n); bw = np.stack([1 - a, a * (1 - b), a * b], 1); R = S.at(t, bw); N = S.at(t, bw, S.N); N /= np.linalg.norm(N, axis=1, keepdims=True)
    hl = hu.hairline(R, ey, hu.fbm(R, 1.6, 120)) - dh; k = hl > rng.normal(0, sharp, n); return R[k], N[k], hl[k], t[k], bw[k]


def bun(h, S, T, ey, rng, K=14):
    from tools import human as hu
    ss, fbm = hu.ss, hu.fbm; R, N, hl, t, bw = _roots(h, T, S, ey, rng, 33000, sharp=.42, dh=-.75); n = len(R); C = np.array([0, ey + .8, 3.2])
    def on(P, off):                                                       # lay points on the scalp, `off` above it
        d = P - C; d /= np.linalg.norm(d, axis=1, keepdims=True); q, w = S.hit(np.repeat(C[None], len(P), 0), d); X = S.at(q, w); r = np.linalg.norm(X - C, axis=1); return C + d * (r + off)[:, None]
    B = on(np.array([[0, ey - 2.6, -20.]]), np.array([0.]))[0]; print("  bun at", B.round(2))
    part = 1.5 - .12 * np.maximum(0, 11 - R[:, 2]); side = np.where(R[:, 0] > part, 1., -1.); front = ss(-5, 9, R[:, 2]); top = ss(ey + 3.5, ey + 9, R[:, 1])
    lock = np.stack([fbm(R, .75, 310 + k) - .5 for k in range(3)], 1); fine = rng.normal(0, .10, (n, 3))
    way = np.stack([side * (7.9 + .6 * lock[:, 0]), ey + 3.2 + 2.6 * top + 3.4 * lock[:, 1] - 1.5 * (1 - front), 1.2 + 3.2 * front + 2.5 * lock[:, 2]], 1); low = ss(ey + 1, ey - 3, R[:, 1]); way = way * (1 - .75 * low[:, None]) + (R + B) / 2 * .75 * low[:, None]
    end = B + np.stack([side * rng.uniform(.0, 1.3, n), rng.uniform(-1.0, 1.0, n), 0 * side], 1); u = np.linspace(0, 1, K) ** 1.15; P = np.zeros((n, K, 3)); lay = rng.random(n) * .55 + .45 * front; ln = np.linalg.norm(R - way, axis=1) + np.linalg.norm(way - end, axis=1)
    for k, a in enumerate(u):
        q = R * (1 - a) ** 2 + way * 2 * a * (1 - a) + end * a * a + (lock * 1.1 + fine * 2.2) * np.sin(np.pi * a)[..., None] if k else R
        off = .02 + (.22 + .85 * lay) * (.55 + .55 * top) * (1 - np.exp(-a * ln / 1.7)) * (1 - .45 * a) + .05 * np.sin(a * 19 + lock[:, 0] * 30) * a
        P[:, k] = on(q, off) if k else R - N * .03
    A = [P]; TT = [T[t]]; WW = [bw]
    # the knot: strands wound round a flattened ball
    m = 6500; c = B + np.array([0, -.2, -1.9]); th = rng.uniform(0, 2 * np.pi, m); tw = rng.uniform(0, 2 * np.pi, m); tube = 1.55 * np.sqrt(rng.uniform(.55, 1., m)); Q = np.zeros((m, K, 3)); loc = np.floor(tw / (2 * np.pi) * 7) * 1.7
    for k in range(K):
        a = th + k / (K - 1) * 2.4; b = tw + k / (K - 1) * 1.5 + .25 * np.sin(a * 3 + loc); r = 1.55 + tube * np.cos(b); r2 = tube * np.sin(b); Q[:, k] = c + np.stack([r * np.cos(a) * 1.08, r * np.sin(a), -r2 * .95], 1) + .10 * np.sin(k * .8 + loc)[:, None]
    # wisps that got away: at the temples, and a few fine ones over the crown
    W = []; seeds = [(sd, z, y, l, cu) for sd in (1, -1) for z, y, l, cu in ((8.9, 3.4, 12.5, .8), (7.4, 1.6, 9.5, -.5))]
    for sd, z, y, l, cu in seeds:
        o = on(np.array([[sd * 9., ey + y, z]]), np.array([0.]))[0]; j = rng.integers(16, 24)
        for _ in range(j):
            p = o + rng.normal(0, .12, 3); l2 = l * rng.uniform(.72, 1.05); ph = rng.normal(0, .16); pts = [p.copy()]; d = np.array([sd * .22, -.10, .45])
            for k in range(1, K):
                a = k / (K - 1); d = d * .70 + .30 * np.array([sd * (.02 + .34 * cu * np.sin(a * 5.4 + ph)), -1., .06 + .30 * np.cos(a * 4.6 + ph)]); d /= np.linalg.norm(d); p = p + d * l2 / (K - 1); e = p - C; e2 = e.copy(); e2[1] = 0; pts.append(p.copy())
            W.append(pts)
    W = np.array(W); sh = W.shape; F = W.reshape(-1, 3); X = on(F, np.full(len(F), .28)); lo = F[:, 1] > ey - 9; dF, dX = np.linalg.norm(F - C, axis=1), np.linalg.norm(X - C, axis=1); F = np.where(((dF < dX) & lo)[:, None], X, F); W = F.reshape(sh)
    i = rng.choice(n, 420, p=(top + .05) / (top + .05).sum()); G = P[i].copy(); up = N[i] * rng.uniform(.25, 1.0, (420, 1)) + rng.normal(0, .35, (420, 3)); G += up[:, None, :] * (np.sin(np.linspace(0, 1, K) * np.pi * .8) ** 1.5)[None, :, None]; f = rng.uniform(.25, .6, 420)
    G2 = np.stack([np.stack([np.interp(np.linspace(0, fj, K), np.linspace(0, 1, K), g[:, c]) for c in range(3)], 1) for g, fj in zip(G, f)])
    dl = lambda X: np.repeat(T[t[np.argmin(np.linalg.norm(R - X, axis=1))]][None], 1, 0)
    for Z, at in ((Q, B), (W, None), (G2, None)):
        A.append(Z); 
        if at is not None: TT.append(np.repeat(dl(at), len(Z), 0)); WW.append(np.tile([1., 0, 0], (len(Z), 1)))
        elif Z is G2: TT.append(T[t[i]]); WW.append(bw[i])
        else: TT.append(np.concatenate([dl(z[0]) for z in Z])); WW.append(np.tile([1., 0, 0], (len(Z), 1)))
    P = np.concatenate(A); print("  hair:", len(P), "strands of", K); return P, rng.random(len(P)), (np.concatenate(TT), np.concatenate(WW))


def swept(h, S, T, ey, rng, K=8):
    from tools import human as hu
    ss, fbm = hu.ss, hu.fbm; R, N, hl, t, bw = _roots(h, T, S, ey, rng, 42000); n = len(R); top = np.maximum(ss(ey + 5.0, ey + 9.0, R[:, 1]), ss(2.5, 7.0, R[:, 2]) * ss(ey + 3.6, ey + 5.0, R[:, 1]))
    ln = (.75 + 3.9 * top) * ss(-.2, 1.3, hl) + .28; ln *= rng.uniform(.75, 1.15, n) * (.80 + .45 * fbm(R, .9, 200))
    crown = np.array([-1.5, ey + 10.2, -6.0]); f = R - crown; f = f * (1 - top[:, None]) + np.stack([f[:, 0] * .25 - 3.2, np.zeros(n), -3.4 - 0 * f[:, 2]], 1) * top[:, None]; f[:, 1] -= 6 * (1 - top)
    cl = np.stack([fbm(R, .95, 210 + k) - .5 for k in range(3)], 1) * 5.5 + rng.normal(0, .4, R.shape); f = f / np.linalg.norm(f, axis=1, keepdims=True) + cl * (.24 + .30 * top)[:, None]; f -= N * (f * N).sum(1, keepdims=True); f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-9; sd = np.cross(N, f)
    P = np.zeros((n, K, 3)); fr = ss(4, 10, R[:, 2]) * top; lift = .95 * top + 1.5 * fr + .30 + rng.uniform(-.12, .18, n); pos = R - N * .03; d = N * lift[:, None] + f * .8; d /= np.linalg.norm(d, axis=1, keepdims=True); ph = 9 * fbm(R, .55, 230) + rng.normal(0, .22, n)
    for k in range(K):
        P[:, k] = pos; w = np.sin(ph + k * 1.15)[:, None] * top[:, None]; dd = d + sd * w * .55 + N * np.cos(ph + k * 1.15)[:, None] * .28 * top[:, None]; dd /= np.linalg.norm(dd, axis=1, keepdims=True); pos = pos + dd * (ln / (K - 1))[:, None]; d = d + (f * .30 - N * .20 * (1 + .3 * top[:, None])); d[:, 1] -= .035; d /= np.linalg.norm(d, axis=1, keepdims=True)
    return P, rng.random(n), (T[t], bw)


STYLES = {"bun": bun, "swept": swept}
