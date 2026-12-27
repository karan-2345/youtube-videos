"""
tools/capsim.py -- the pigment inside one ink capsule, simulated: white particles (+) and black ones (-) in thick oil.

Everything is overdamped, as it is at this size: a particle's speed is the force on it over the oil's drag, and nothing coasts.
Forces: the field from the electrode below, a short hard push between touching particles and at the capsule's wall, a weak pull
between neighbours once the polymer holds them (depletion, a fraction of a radius long), a little Brownian shaking.
The oil that a moving crowd pushes aside flows back past the others (a mean counterflow, so two crowds pass through one another in fingers).

    python3 -m tools.capsim            -> assets/sim/<name>.bin (uint16 x, y, z for each particle and step) + capsim.json
      swap     starts loosely mixed and drifting; at 3.0 s the electrode turns negative: white sinks, black rises; at 6.5 s it is off
      flip     starts black up; at 0.3 s the electrode turns positive: white rises
      loose    starts black up, field off, no polymer: it drifts apart into grey
"""
from __future__ import annotations

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from numba import njit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "sim"
N, R, FPS = 1500, 0.052, 30                              # particles, their radius (the capsule is 1 wide in x and z, SY high), steps a second kept
SX, SY = 1.0, 0.86


@njit(cache=True, fastmath=True)
def step(P, V, q, E, stick, kT, dt, seed, flow, T):
    np.random.seed(seed); n = len(P); d0 = 2 * R; cell = d0 * 1.35; G = int(2.2 / cell) + 1
    head = np.full(G * G * G, -1, np.int32); nxt = np.full(n, -1, np.int32); ix = np.empty((n, 3), np.int32); F = np.zeros((n, 3))
    for i in range(n):
        for k in range(3): ix[i, k] = min(G - 1, max(0, int((P[i, k] + 1.1) / cell)))
        c = (ix[i, 0] * G + ix[i, 1]) * G + ix[i, 2]; nxt[i] = head[c]; head[c] = i
    for i in range(n):
        for a in range(max(0, ix[i, 0] - 1), min(G, ix[i, 0] + 2)):
            for b in range(max(0, ix[i, 1] - 1), min(G, ix[i, 1] + 2)):
                for c in range(max(0, ix[i, 2] - 1), min(G, ix[i, 2] + 2)):
                    j = head[(a * G + b) * G + c]
                    while j >= 0:
                        if j > i:
                            x = P[j, 0] - P[i, 0]; y = P[j, 1] - P[i, 1]; z = P[j, 2] - P[i, 2]; r2 = x * x + y * y + z * z
                            if r2 < (1.3 * d0) ** 2 and r2 > 1e-12:
                                r = np.sqrt(r2); u = r / d0; f = 0.
                                if u < 1.: f = -34. * (1. - u)                                     # they never pass through each other
                                elif q[i] * q[j] > 0: f = stick * (u - 1.) * (1.3 - u) * 44.          # held by the crowd of chains outside
                                x *= f / r; y *= f / r; z *= f / r
                                F[i, 0] += x; F[i, 1] += y; F[i, 2] += z; F[j, 0] -= x; F[j, 1] -= y; F[j, 2] -= z
                        j = nxt[j]
    # the counterflow: the mean motion of the crowd in a coarse column, given back by the oil
    C = 7; m = np.zeros((C, C, C)); k_ = np.zeros((C, C, C))
    for i in range(n):
        a = min(C - 1, int((P[i, 0] + 1) * C / 2)); b = min(C - 1, max(0, int((P[i, 1] + 1) * C / 2))); c = min(C - 1, int((P[i, 2] + 1) * C / 2)); m[a, b, c] += q[i]; k_[a, b, c] += 1
    s = np.sqrt(2 * kT / dt)
    for i in range(n):
        a = min(C - 1, int((P[i, 0] + 1) * C / 2)); b = min(C - 1, max(0, int((P[i, 1] + 1) * C / 2))); c = min(C - 1, int((P[i, 2] + 1) * C / 2))
        drag = 1. + .10 * k_[a, b, c] * .5                                                       # a crowded place is slower
        w = E * q[i] * (.72 + .56 * ((i * 7919) % 97) / 97.) + .55 * E * m[a, b, c] / (k_[a, b, c] + 2.)                 # a crowd of one kind drags its strays along
        vx = F[i, 0] + s * np.random.normal(); vy = F[i, 1] + w + s * np.random.normal(); vz = F[i, 2] + s * np.random.normal()
        if flow > 0:                                                                             # slow eddies in the oil, still at the wall
            X, Y, Z = P[i, 0], P[i, 1], P[i, 2]; g = flow * max(0., 1.08 - (X * X + (Y / SY) ** 2 + Z * Z)) * drag
            vx += g * (np.sin(3.1 * Y + .7 * T) + .6 * np.cos(4.3 * Z - .5 * T)); vy += g * (np.sin(3.4 * X + 1.9 + .4 * T) + .7 * np.cos(3.7 * Z + .8 * T)); vz += g * (np.cos(3.9 * X - .6 * T) + .6 * np.sin(4.1 * Y + 1.1))
        P[i, 0] += vx / drag * dt; P[i, 1] += vy / drag * dt; P[i, 2] += vz / drag * dt
        e = np.sqrt((P[i, 0] / SX) ** 2 + (P[i, 1] / SY) ** 2 + (P[i, 2] / SX) ** 2); lim = 1. - R * 1.08
        if e > lim:
            g = lim / e; P[i, 0] *= g; P[i, 1] *= g; P[i, 2] *= g


def start(rs, layered):
    P = np.empty((N, 3)); q = np.where(np.arange(N) % 2 == 0, 1., -1.); i = 0
    while i < N:
        p = rs.uniform(-1, 1, 3) * (1, SY, 1)
        if np.sqrt(p[0] ** 2 + (p[1] / SY) ** 2 + p[2] ** 2) > .93: continue
        if layered and np.sign(p[1] + .0) != -q[i] * layered: continue
        P[i] = p; i += 1
    return P, q


def run(name):
    T, warm, lay, field, stick, kT = {"swap": (8.0, .5, 0, lambda t: 0. if t < 3.0 else -.95 if t < 6.5 else 0., lambda t: 0. if t < 3.0 else 1., lambda t: .0032 if t < 3. else .0010),
                                      "flip": (4.5, 1.6, 1, lambda t: -.95 if t < 0 else 0. if t < .3 else .95, lambda t: 1., lambda t: .0010),
                                      "loose": (5.0, 1.6, 1, lambda t: -.95 if t < 0 else 0., lambda t: 1. if t < 0 else 0., lambda t: .0010 if t < .1 else .012)}[name]
    flow = {"swap": lambda t: .16 * min(1., max(0., (3.1 - t) / .3)), "flip": lambda t: 0., "loose": lambda t: .62 * min(1., max(0., (t - .15) / .6))}[name]
    rs = np.random.default_rng(11); P, q = start(rs, lay); V = np.zeros_like(P); sub = 50; dt = 1 / FPS / sub; out = []; k = 0
    for f in range(-int(warm * FPS), int(T * FPS) + 1):
        t = f / FPS
        if f >= 0: out.append(P.astype(np.float32).copy())
        for _ in range(sub):
            step(P, V, q, field(t), stick(t), kT(t), dt, k, flow(t), t); k += 1
    A = np.stack(out); (OUT / f"{name}.bin").write_bytes(np.clip((A + 1.1) / 2.2 * 65535, 0, 65535).astype(np.uint16).tobytes())
    top = lambda a: float(np.mean(q[np.argsort(-a[:, 1])[:N // 3]] < 0))
    return name, len(A), [round(top(A[i]), 2) for i in np.linspace(0, len(A) - 1, 9).astype(int)], round(float(np.abs(np.diff(A, axis=0)).max()), 3)


def main():
    OUT.mkdir(parents=True, exist_ok=True); names = sys.argv[1:] or ["swap", "flip", "loose"]; meta = {"n": N, "r": R, "sy": SY, "fps": FPS, "steps": {}}
    P, q = start(np.random.default_rng(1), 0); step(P, P * 0, q, 0., 0., .001, 1e-4, 1, 0., 0.)                      # compile once, before the processes
    with ProcessPoolExecutor(3) as ex:
        for n, k, tops, mv in ex.map(run, names):
            meta["steps"][n] = k; print(f"  {n}: {k} steps, black among the top third {tops}, fastest particle {mv} a step")
    f = OUT / "capsim.json"; old = json.loads(f.read_text()) if f.exists() else {"steps": {}}; meta["steps"] = {**old["steps"], **meta["steps"]}; f.write_text(json.dumps(meta))


if __name__ == "__main__":
    main()
