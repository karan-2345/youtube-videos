"""
tools/seedsim.py -- seeds as rigid bodies (each a chain of overlapping spheres), falling, rolling and piling up.

    python3 -m tools.seedsim spill pouch     -> assets/seeds/<name>.bin + .json   (60 frames a second)

Spring-dashpot contacts with friction, small time steps, a uniform grid for neighbours. Lengths in decimetres-ish scene
units (a wheat grain is about 0.7 long). Frame data: position (3 x uint16 over the box) and rotation (4 x int8) per seed.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from numba import njit, prange

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "seeds"
# half length, half width, half thickness: wheat, maize, black bean, chickpea, rice, squash seed, lentil, sunflower
SHAPE = np.array([[.34, .165, .145], [.42, .36, .20], [.46, .29, .24], [.33, .31, .30], [.36, .11, .10], [.62, .36, .12], [.23, .23, .115], [.55, .27, .16]])


@njit(fastmath=True)
def qrot(q, v0, v1, v2):
    x, y, z, w = q; tx = 2 * (y * v2 - z * v1); ty = 2 * (z * v0 - x * v2); tz = 2 * (x * v1 - y * v0)
    return v0 + w * tx + y * tz - z * ty, v1 + w * ty + z * tx - x * tz, v2 + w * tz + x * ty - y * tx


@njit(parallel=True, fastmath=True, cache=True)
def run(P, Q, V, W, mass, inert, S, SR, nS, t0, frames, sub, dt, lo, hi, mode, mu, kn, cn, out_p, out_q, gy):
    n = P.shape[0]; mS = S.shape[1]; cell = 1.05 * 2 * SR.max(); G = np.ceil((hi - lo) / cell).astype(np.int64) + 1; F = np.zeros((n, 3)); T = np.zeros((n, 3))
    C = np.zeros((n, mS, 3)); head = np.full(G[0] * G[1] * G[2], -1, np.int64); nxt = np.full(n * mS, -1, np.int64); ci = np.zeros((n * mS, 3), np.int64); time = 0.0
    for f in range(frames):
        for s in range(sub):
            time += dt; act = t0 <= time
            for i in prange(n):
                for k in range(nS[i]):
                    a, b, c = qrot(Q[i], S[i, k, 0], S[i, k, 1], S[i, k, 2]); C[i, k, 0] = P[i, 0] + a; C[i, k, 1] = P[i, 1] + b; C[i, k, 2] = P[i, 2] + c
            head[:] = -1
            for i in range(n):
                if not act[i]: continue
                for k in range(nS[i]):
                    j = i * mS + k
                    for d in range(3): ci[j, d] = min(max(int((C[i, k, d] - lo[d]) / cell), 0), G[d] - 1)
                    h = ci[j, 0] + G[0] * (ci[j, 1] + G[1] * ci[j, 2]); nxt[j] = head[h]; head[h] = j
            for i in prange(n):
                fx = fy = fz = tx = ty = tz = 0.0
                if act[i]:
                    fy = -gy * mass[i]
                    for k in range(nS[i]):
                        x, y, z, r = C[i, k, 0], C[i, k, 1], C[i, k, 2], SR[i, k]; rx, ry, rz = x - P[i, 0], y - P[i, 1], z - P[i, 2]
                        vx = V[i, 0] + W[i, 1] * rz - W[i, 2] * ry; vy = V[i, 1] + W[i, 2] * rx - W[i, 0] * rz; vz = V[i, 2] + W[i, 0] * ry - W[i, 1] * rx; j = i * mS + k
                        # other seeds
                        for a in range(max(ci[j, 0] - 1, 0), min(ci[j, 0] + 2, G[0])):
                            for b in range(max(ci[j, 1] - 1, 0), min(ci[j, 1] + 2, G[1])):
                                for c in range(max(ci[j, 2] - 1, 0), min(ci[j, 2] + 2, G[2])):
                                    m = head[a + G[0] * (b + G[1] * c)]
                                    while m >= 0:
                                        o, l = m // mS, m % mS
                                        if o != i:
                                            dx, dy, dz = x - C[o, l, 0], y - C[o, l, 1], z - C[o, l, 2]; d2 = dx * dx + dy * dy + dz * dz; rr = r + SR[o, l]
                                            if d2 < rr * rr and d2 > 1e-9:
                                                d = np.sqrt(d2); nx, ny, nz = dx / d, dy / d, dz / d; qx, qy, qz = C[o, l, 0] - P[o, 0], C[o, l, 1] - P[o, 1], C[o, l, 2] - P[o, 2]
                                                ux = vx - (V[o, 0] + W[o, 1] * qz - W[o, 2] * qy); uy = vy - (V[o, 1] + W[o, 2] * qx - W[o, 0] * qz); uz = vz - (V[o, 2] + W[o, 0] * qy - W[o, 1] * qx); un = ux * nx + uy * ny + uz * nz
                                                N = max(kn * (rr - d) - cn * un, 0.0); sx, sy, sz = ux - un * nx, uy - un * ny, uz - un * nz; sl = np.sqrt(sx * sx + sy * sy + sz * sz) + 1e-6; g = min(mu * N / sl, cn * .6)
                                                gx, gyy, gz = N * nx - g * sx, N * ny - g * sy, N * nz - g * sz; fx += gx; fy += gyy; fz += gz; tx += ry * gz - rz * gyy; ty += rz * gx - rx * gz; tz += rx * gyy - ry * gx
                                        m = nxt[m]
                        # walls: planes (nx, ny, nz, depth)
                        for w in range(6):
                            nx = ny = nz = 0.0; pen = -1.0
                            if mode == 0:                         # a tray: floor and four walls
                                if w == 0: ny = 1.0; pen = r - y
                                elif w == 1: nx = 1.0; pen = r - (x - (lo[0] + .3))
                                elif w == 2: nx = -1.0; pen = r - ((hi[0] - .3) - x)
                                elif w == 3: nz = 1.0; pen = r - (z - (lo[2] + .3))
                                elif w == 4: nz = -1.0; pen = r - ((hi[2] - .3) - z)
                            else:                                 # an open pouch: two leaning, bulging sheets that meet at the bottom
                                hw, D = 3.3, .30 + 1.55 * np.sin(min(max(y, 0.0) / 8.6, 1.0) * 1.9) * (1 - (x / 3.5) ** 2 * .75)
                                if w == 0: ny = 1.0; pen = r - y
                                elif w == 1: nx = 1.0; pen = r - (x + hw)
                                elif w == 2: nx = -1.0; pen = r - (hw - x)
                                elif w == 3 and y < 9.5: nz = 1.0; pen = r - (z + D)
                                elif w == 4 and y < 9.5: nz = -1.0; pen = r - (D - z)
                            if pen > 0:
                                un = vx * nx + vy * ny + vz * nz; N = max(kn * pen - cn * un, 0.0); sx, sy, sz = vx - un * nx, vy - un * ny, vz - un * nz; sl = np.sqrt(sx * sx + sy * sy + sz * sz) + 1e-6; g = min(mu * N / sl, cn * .6)
                                gx, gyy, gz = N * nx - g * sx, N * ny - g * sy, N * nz - g * sz; fx += gx; fy += gyy; fz += gz; tx += ry * gz - rz * gyy; ty += rz * gx - rx * gz; tz += rx * gyy - ry * gx
                F[i, 0], F[i, 1], F[i, 2], T[i, 0], T[i, 1], T[i, 2] = fx, fy, fz, tx, ty, tz
            for i in prange(n):
                if not act[i]: continue
                for d in range(3): V[i, d] = (V[i, d] + F[i, d] / mass[i] * dt) * .9997; W[i, d] = (W[i, d] + T[i, d] / inert[i] * dt) * .998
                for d in range(3): P[i, d] += V[i, d] * dt
                x, y, z, w = Q[i]; a, b, c = W[i, 0] * dt * .5, W[i, 1] * dt * .5, W[i, 2] * dt * .5
                qx, qy, qz, qw = x + a * w + b * z - c * y, y + b * w + c * x - a * z, z + c * w + a * y - b * x, w - a * x - b * y - c * z; l = 1 / np.sqrt(qx * qx + qy * qy + qz * qz + qw * qw)
                Q[i, 0], Q[i, 1], Q[i, 2], Q[i, 3] = qx * l, qy * l, qz * l, qw * l
        out_p[f] = P; out_q[f] = Q


def bodies(kinds, r):
    n = len(kinds); S, SR, nS = np.zeros((n, 5, 3)), np.zeros((n, 5)), np.zeros(n, np.int64)
    for i, k in enumerate(kinds):
        L, w, t = SHAPE[k]; rr = t if k not in (0, 4) else (w + t) / 2
        if k in (1, 5, 6, 7, 2):                                      # flat ones: a cross of spheres
            pts = [(L - rr, 0), (-(L - rr), 0), (0, w - rr), (0, -(w - rr)), (0, 0)]
            for j, (a, b) in enumerate(pts): S[i, j] = (a, b, 0); SR[i, j] = rr
            nS[i] = 5
        elif k == 3: SR[i, 0] = rr * 1.03; nS[i] = 1
        else:
            m = 3 if k == 0 else 4
            for j in range(m): u = (j / (m - 1) - .5) * 2; S[i, j] = (u * (L - rr * .8), 0, 0); SR[i, j] = rr * (1 - .20 * u * u)
            nS[i] = m
    vol = SHAPE[kinds].prod(1) * 4.19; mass = vol / vol.mean(); inert = mass * .4 * (SHAPE[kinds].max(1) * SHAPE[kinds].mean(1)); return S, SR, nS, mass, inert


def save(name, kinds, OP, OQ, lo, hi, t0, extra):
    OUT.mkdir(parents=True, exist_ok=True); m = OP.min((0, 1)) - .01, OP.max((0, 1)) + .01
    p = ((OP - m[0]) / (m[1] - m[0]) * 65535 + .5).astype(np.uint16); q = np.clip(np.round(OQ * 127), -127, 127).astype(np.int8); (OUT / f"{name}.bin").write_bytes(p.tobytes() + q.tobytes())
    (OUT / f"{name}.json").write_text(json.dumps({"frames": OP.shape[0], "n": OP.shape[1], "lo": m[0].tolist(), "hi": m[1].tolist(), "kind": [int(k) for k in kinds], "t0": [round(float(v), 3) for v in t0], **extra}))
    print(f"  {name}: {OP.shape[1]} seeds, {OP.shape[0]} frames, {(OUT / f'{name}.bin').stat().st_size / 1e6:.1f} MB, fastest at the end {np.abs(OP[-1] - OP[-2]).max() * 60:.2f}")


def sim(name):
    r = np.random.default_rng(6)
    if name == "spill":                                               # a mix of crops pouring into a shallow tray in front of the lens
        n, frames = 950, 150; kinds = r.choice(8, n, p=[.24, .12, .11, .12, .16, .06, .12, .07]); lo, hi = np.array([-5., -.5, -5.]), np.array([5., 26., 5.]); t0 = np.zeros(n)
        P = np.zeros((n, 3)); k0 = 420                                 # the first ones already lie there, the rest arrive as a stream
        P[:k0] = np.stack([r.uniform(-4.4, 4.4, k0), .4 + np.arange(k0) / k0 * 6.5, r.uniform(-4.4, 4.4, k0)], 1); m = n - k0; t0[k0:] = 1.2 + np.sort(r.uniform(0, 1.05, m)); a = r.uniform(0, 6.283, m); q = 1.5 * np.sqrt(r.random(m)); P[k0:] = np.stack([q * np.cos(a) - .4, r.uniform(15, 19, m), q * np.sin(a) - .4], 1)
        V = np.zeros((n, 3)); V[:, 1] = np.where(np.arange(n) < k0, 0, -16); mode, gy = 0, 60.; skip = 72
    else:                                                             # wheat falling into an open foil pouch
        n, frames = 620, 130; kinds = np.zeros(n, np.int64); lo, hi = np.array([-4., -.5, -3.]), np.array([4., 26., 3.]); t0 = np.sort(r.uniform(0, 1.35, n)); a = r.uniform(0, 6.283, n); q = np.sqrt(r.random(n)); P = np.stack([1.5 * q * np.cos(a), r.uniform(14, 17, n), .6 * q * np.sin(a)], 1); V = np.zeros((n, 3)); V[:, 1] = -14; mode, gy = 1, 60.; skip = 0
    Q = r.normal(size=(n, 4)); Q /= np.linalg.norm(Q, axis=1, keepdims=True); W = r.normal(size=(n, 3)) * 5; S, SR, nS, mass, inert = bodies(kinds, r); tot = frames + skip; OP, OQ = np.zeros((tot, n, 3)), np.zeros((tot, n, 4)); sub = 36
    run(P, Q, V, W, mass, inert, S, SR, nS, t0, tot, sub, 1 / 60 / sub, lo, hi, mode, .45, 9000., 26., OP, OQ, gy); save(name, kinds, OP[skip:], OQ[skip:], lo, hi, t0 - skip / 60, {})


if __name__ == "__main__":
    for nm in sys.argv[1:] or ["spill", "pouch"]: sim(nm)
