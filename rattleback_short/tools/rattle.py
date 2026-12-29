"""
tools/rattle.py -- the rattleback itself: one shape, its real mass properties, and a rigid-body simulation of it on a table.

The stone is a solid given by one implicit function (the same one, line for line, is in scenes/3d/lib/stone.js, so what is simulated is what is seen):
a boat-shaped outline, a slightly domed top, and a base that is a smooth bowl, long and flat one way (radius R1), tight the other (R2). The bowl is
TWISTED by SKEW against the outline. Volume, centre of mass and inertia tensor are integrated from that solid (uniform basalt), so the angle between
the axes of the weight and the axes of the base comes out of the geometry; nothing is put in by hand, and no spin is ever told to reverse.

The motion: six degrees of freedom, quaternion orientation, one contact with the table (a stiff, damped spring; the stone sinks in by about 1 um at
rest), Coulomb friction at the contact (regularised below 1 mm/s), plus small rolling and pivoting friction. Units: cm, g, s. z is up; angles
anticlockwise seen from above.

    python3 tools/rattle.py mass          # mass properties
    python3 tools/rattle.py scan          # tuning
    python3 tools/rattle.py runs          # the film's runs -> assets/sim/*.json (480 poses a second)
    python3 tools/rattle.py check         # energy, contact, convergence (halved step)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from numba import njit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "sim"
G = 981.0
# ---------------------------------------------------------------- the shape (cm); keep in step with stone.js
L, W, TOP, DOME, R1, R2, SKEW, KB, KT, RHO = 8.6, 2.15, 2.35, 0.32, 23.0, 2.3, np.radians(-8.0), 0.55, 0.42, 2.9


def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * h * k / 6


# the film's shapes. i1, i2: curvature of the base along and across (0 = flat); tp: how much wider the blade end is; x0: from the outline's middle to the bowl's middle
STONE = dict(L=L, W=W, TOP=TOP, DOME=DOME, i1=1 / R1, i2=1 / R2, skew=float(SKEW), tp=0., x0=0.)
SHAPES = {"stone": STONE, "round": {**STONE, "skew": 0.}, "flat": {**STONE, "skew": 0., "i1": 0., "i2": 0.},
          "axe": dict(L=7.4, W=2.75, TOP=2.55, DOME=1.05, i1=1 / 22., i2=1 / 2.9, skew=float(np.radians(-9.)), tp=.34, x0=.5026)}


def field(x, y, z, S=STONE):
    c, s = np.cos(S["skew"]), np.sin(S["skew"])
    u, v = c * x + s * y, -s * x + c * y
    base = (.5 * (u * u * S["i1"] + v * v * S["i2"]) - z) / np.sqrt(1 + (u * S["i1"]) ** 2 + (v * S["i2"]) ** 2)
    # the outline: |x/L|^2.2 + |y/W|^1.9 = 1, as a distance (value over gradient)
    L, W, TOP, DOME = S["L"], S["W"], S["TOP"], S["DOME"]
    x = x + S["x0"]; y = y / (1 + S["tp"] * x / L)
    ax, ay = np.abs(x) / L, np.abs(y) / W
    q = ax ** 2.2 + ay ** 1.9 + 1e-9
    gx, gy = 2.2 * ax ** 1.2 / L, 1.9 * ay ** 0.9 / W
    r = q ** 0.5
    side = (r - 1) * 2 * r / np.sqrt(gx * gx + gy * gy + 1e-4)
    top = z - TOP + DOME * (ax * ax + ay * ay)
    return smax(smax(side, top, KT), base, KB)


def mass(S=STONE, h=0.05):
    a, b = S["L"] + abs(S["x0"]) + .3, S["W"] * (1 + S["tp"]) + .3
    x = np.arange(-a, a, h); y = np.arange(-b, b, h); z = np.arange(-.1, S["TOP"] + .2, h)
    X, Y, Z = np.meshgrid(x, y, z, indexing="ij")
    w = np.clip(.5 - field(X, Y, Z, S) / h, 0, 1) * h ** 3 * RHO
    m = w.sum(); cz = (w * Z).sum() / m; cx, cy = (w * X).sum() / m, (w * Y).sum() / m
    Z = Z - cz
    I = np.array([[(w * (Y * Y + Z * Z)).sum(), -(w * X * Y).sum(), -(w * X * Z).sum()], [0, (w * (X * X + Z * Z)).sum(), -(w * Y * Z).sum()], [0, 0, (w * (X * X + Y * Y)).sum()]])
    I = I + np.triu(I, 1).T
    long_axis = .5 * np.degrees(np.arctan2(-2 * I[0, 1], I[1, 1] - I[0, 0]))      # the principal axis of least inertia, against the outline's long axis
    return dict(m=m, cx=cx, cy=cy, h=cz, I=I, weight_axis=long_axis)


def balance(S):
    """an axe is heavier at its blade: the middle of its bowl lies under its centre of mass, or it could not lie level"""
    S = dict(S)
    for _ in range(6): S["x0"] += mass(S, .1)["cx"]
    return S


@njit(cache=True)
def simulate(m, h, I, Iinv, skew, r1, r2, q, w, vel, T, dt, every, mu, roll, pivot, kick_t, kick, kick_p):
    """q: body to world (w, x, y, z); w: body angular velocity; returns rows [t, x, y, z, q0..3, wx, wy, wz (world), contact x, y, N, Fx, Fy, slip x, y, kinetic + potential]"""
    n = int(round(T / dt)); rows = np.zeros((n // every + 1, 22)); k = 0
    q = q.copy(); w = w.copy(); v = vel.copy(); c, s = np.cos(skew), np.sin(skew)
    kn = m * 1.0e7; cn = 2 * .35 * np.sqrt(kn * m); veps = .1
    R = np.zeros((3, 3)); x = np.zeros(3); first = True; kicked = False
    for i in range(n + 1):
        a, b, cc, d = q
        R[0, 0] = 1 - 2 * (cc * cc + d * d); R[0, 1] = 2 * (b * cc - a * d); R[0, 2] = 2 * (b * d + a * cc)
        R[1, 0] = 2 * (b * cc + a * d); R[1, 1] = 1 - 2 * (b * b + d * d); R[1, 2] = 2 * (cc * d - a * b)
        R[2, 0] = 2 * (b * d - a * cc); R[2, 1] = 2 * (cc * d + a * b); R[2, 2] = 1 - 2 * (b * b + cc * cc)
        # the point of the base whose outward normal points straight down: grad f = -(n_x, n_y) / n_z with n = R^T z
        gx, gy = -R[2, 0] / R[2, 2], -R[2, 1] / R[2, 2]
        u, vv = (c * gx + s * gy) * r1, (-s * gx + c * gy) * r2
        p = np.array([c * u - s * vv, s * u + c * vv, u * u / (2 * r1) + vv * vv / (2 * r2) - h])
        if first:
            x[2] = -(R[2, 0] * p[0] + R[2, 1] * p[1] + R[2, 2] * p[2]) - 981. * m / kn; first = False
        P = R @ p; ww = R @ w
        gap = x[2] + P[2]
        vc = v + np.array([ww[1] * P[2] - ww[2] * P[1], ww[2] * P[0] - ww[0] * P[2], ww[0] * P[1] - ww[1] * P[0]])
        N = max(0., -kn * gap - cn * vc[2]) if gap < 0 else 0.
        sp = np.sqrt(vc[0] ** 2 + vc[1] ** 2); f = -mu * N / np.sqrt(sp * sp + veps * veps)
        F = np.array([f * vc[0], f * vc[1], N])
        tq = np.array([P[1] * F[2] - P[2] * F[1], P[2] * F[0] - P[0] * F[2], P[0] * F[1] - P[1] * F[0]])
        tq[0] -= roll * N * ww[0] / 10.; tq[1] -= roll * N * ww[1] / 10.                           # rolling resistance, proportional to the rate (10 rad/s: lever = roll cm)
        tq[2] -= pivot * N * ww[2] / np.sqrt(ww[2] ** 2 + .05 ** 2)                               # pivoting friction of a small contact patch: constant
        if kick_t >= 0 and not kicked and i * dt >= kick_t:                                        # one tap, straight down, at kick_p (body)
            kicked = True; J = np.array([0., 0., -kick]); r = R @ kick_p; v += J / m
            w += Iinv @ (R.T @ np.array([r[1] * J[2] - r[2] * J[1], r[2] * J[0] - r[0] * J[2], r[0] * J[1] - r[1] * J[0]]))
        if i % every == 0:
            Iw = I @ w; E = .5 * m * (v @ v) + .5 * (w @ Iw) + m * 981. * x[2]
            rows[k, 0] = i * dt; rows[k, 1:4] = x; rows[k, 4:8] = q; rows[k, 8:11] = ww; rows[k, 11] = x[0] + P[0]; rows[k, 12] = x[1] + P[1]; rows[k, 13] = N; rows[k, 14] = F[0]; rows[k, 15] = F[1]
            rows[k, 16] = vc[0]; rows[k, 17] = vc[1]; rows[k, 18] = E; rows[k, 19] = gap; rows[k, 20] = p[0]; rows[k, 21] = p[1]; k += 1
        v += dt * (F / m + np.array([0., 0., -981.])); x += dt * v
        w = w + dt * (Iinv @ (R.T @ tq - np.array([w[1] * (I[2] @ w) - w[2] * (I[1] @ w), w[2] * (I[0] @ w) - w[0] * (I[2] @ w), w[0] * (I[1] @ w) - w[1] * (I[0] @ w)])))
        wx, wy, wz = w; h2 = .5 * dt
        q = q + h2 * np.array([-b * wx - cc * wy - d * wz, a * wx + cc * wz - d * wy, a * wy - b * wz + d * wx, a * wz + b * wy - cc * wx])
        q /= np.sqrt((q * q).sum())
    return rows[:k]


def quat(pitch=0., roll=0., yaw=0.):
    """yaw about z, then the stone's own tilt: pitch about its short axis, roll about its long one (radians)"""
    def mul(a, b):
        return np.array([a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]])
    return mul(mul(np.array([np.cos(yaw / 2), 0, 0, np.sin(yaw / 2)]), np.array([np.cos(pitch / 2), 0, np.sin(pitch / 2), 0])), np.array([np.cos(roll / 2), np.sin(roll / 2), 0, 0]))


def run(spin=0., pitch=0., roll=0., yaw=0., T=8., mu=.45, roll_f=.035, pivot=.006, kick=(-1., 0., 0., 0.), dt=1e-5, rate=480, S=STONE, M=None):
    M = M or mass(S); I = M["I"]; q = quat(pitch, roll, yaw)
    every = int(round(1 / rate / dt)); dt = 1 / rate / every
    # spin about the vertical, given in the body's frame
    a, b, c, d = q; zb = np.array([2 * (b * d - a * c), 2 * (c * d + a * b), 1 - 2 * (b * b + c * c)])
    return simulate(M["m"], M["h"], I, np.linalg.inv(I), S["skew"], 1 / S["i1"], 1 / S["i2"], q, spin * zb, np.zeros(3), T, dt, every, mu, roll_f, pivot, kick[0], kick[1], np.array([kick[2], kick[3], .8])), M


def slide(spin, vx, vy, T=.6, mu=.32, dt=2e-5, rate=480, S=SHAPES["flat"]):
    """a flat base on a flat table: it can only slide and turn. Even pressure over the whole base, Coulomb friction on every little piece of it"""
    M = mass(S); m, I = M["m"], M["I"][2, 2]; e = .1; X, Y = np.meshgrid(np.arange(-S["L"], S["L"], e * 2), np.arange(-S["W"], S["W"], e * 2), indexing="ij"); k = field(X, Y, np.full_like(X, .02), S) < .15; X, Y = X[k], Y[k]; f = mu * m * G / len(X)
    x, y, a, vx, vy, w = 0., 0., 0., vx, vy, spin; n, ev = int(round(T / dt)), int(round(1 / rate / dt)); rows = []
    for i in range(n + 1):
        c, s = np.cos(a), np.sin(a); px, py = c * X - s * Y, s * X + c * Y; ux, uy = vx - w * py, vy + w * px; sp = np.sqrt(ux * ux + uy * uy + .3 ** 2); fx, fy = -f * ux / sp, -f * uy / sp
        if i % ev == 0: r = np.zeros(22); r[0] = i * dt; r[1:4] = x, y, M["h"]; r[4] = np.cos(a / 2); r[7] = np.sin(a / 2); r[10] = w; r[11:13] = x, y; r[13] = m * G; r[14:16] = fx.sum(), fy.sum(); r[18] = .5 * m * (vx * vx + vy * vy) + .5 * I * w * w + m * G * M["h"]; rows.append(r)
        vx += dt * fx.sum() / m; vy += dt * fy.sum() / m; w += dt * (px * fy - py * fx).sum() / I; x += dt * vx; y += dt * vy; a += dt * w
    return np.array(rows), M


def analyse(r):
    """yaw (unwrapped, from the stone's long axis), tilt of the long axis, tilt of the short axis"""
    a, b, c, d = r[:, 4:8].T
    ax = np.stack([1 - 2 * (c * c + d * d), 2 * (b * c + a * d), 2 * (b * d - a * c)], 1); ay2 = 2 * (c * d + a * b)
    return np.unwrap(np.arctan2(ax[:, 1], ax[:, 0])), np.arcsin(ax[:, 2]), np.arcsin(ay2)


# ---------------------------------------------------------------- the film's runs
BEAD = dict(m=8.9, r=.62, x=6.05, y=.0, drop=11.0, e=.55, t=.40)                       # a small solid copper bead that falls on one end


def tap_impulse(M):
    """the bead's impulse on the resting stone, from both bodies' masses and the stone's inertia"""
    v = np.sqrt(2 * G * BEAD["drop"]); I = M["I"]; r = np.array([BEAD["x"], BEAD["y"], 0.]); n = np.array([0, 0, 1.])
    k = np.cross(r, n) @ np.linalg.inv(I) @ np.cross(r, n)
    J = (1 + BEAD["e"]) * v / (1 / BEAD["m"] + 1 / M["m"] + k)
    return J, v, J / BEAD["m"] - v                                                    # impulse, speed in, speed out (up)


STOPS = ROOT / "renders" / "cache" / "timings.json"


def film(M):
    """the film's recordings: [shape, start]. hook: the disturbance is chosen so that the stone stands still on the word "stops" (played in real time)"""
    J, *_ = tap_impulse(M); d = np.radians
    return {"hook": ["stone", dict(spin=-7.5, pitch=d(hook_tilt()), T=6.)], "wrong": ["stone", dict(spin=-6.5, pitch=d(.35), T=8.)], "right": ["stone", dict(spin=6.5, pitch=d(.35), T=8.)],
            "tap": ["stone", dict(T=6., kick=(BEAD["t"], J, BEAD["x"], BEAD["y"]))], "rock": ["stone", dict(pitch=d(4.6), T=4.)], "round": ["round", dict(spin=-5.5, pitch=d(3.6), T=8.)],
            "sway": ["round", dict(pitch=d(1.3), T=3.)], "axe": ["axe", dict(spin=-6.5, pitch=d(.8), T=7.)], "flat": ["flat", dict(spin=-14., vx=30., vy=0.)]}


def stop_of(r):
    """when the turning (mean over a tenth of a second) goes through nothing"""
    wz = np.convolve(r[:, 10], np.ones(48) / 48, "same"); up = np.sign(-r[60, 10]) or 1
    return next((float(r[i, 0]) for i in range(60, len(wz) - 60) if up * wz[i - 1] < 0 <= up * wz[i]), None)


def hook_tilt():
    f = OUT / "hook.json"; tm = json.loads(STOPS.read_text())["beats"]["hook"]["sentences"][0]["words"]; want = round(next(w[1] for w in tm if w[0].startswith("stops")) + .09, 3)
    if f.exists() and abs((old := json.loads(f.read_text()))["want"] - want) < .02: return old["tilt"]
    M = mass(); a, b = np.log(.004), np.log(.4)                                     # a smaller disturbance takes longer to grow
    for _ in range(8): c = (a + b) / 2; s = stop_of(run(-7.5, pitch=np.radians(np.exp(c)), T=4.5, M=M, dt=2e-5)[0]) or 9; a, b = (a, c) if s < want else (c, b)
    f.write_text(json.dumps(dict(want=want, tilt=float(np.exp(c)), stop=s))); return float(np.exp(c))


def energies(r, M):
    """spin (about the vertical) and rocking (all the rest above standing still and level), in erg"""
    spin = .5 * M["I"][2, 2] * r[:, 10] ** 2
    return spin, np.maximum(r[:, 18] - M["m"] * G * M["h"] - spin, 0)


def _one(a):
    name, shape, kw, dt = a
    return name, slide(**kw)[0] if shape == "flat" else run(**kw, dt=dt, S=SHAPES[shape])[0]


def runs(dt=1e-5, only=None):
    from multiprocessing import Pool
    M = mass(); R = {k: v for k, v in film(M).items() if not only or k in only}
    with Pool(4) as P:
        return M, dict(P.imap_unordered(_one, [(k, *v, dt) for k, v in R.items()]))


def build_mesh(S=STONE, name="stone", h=.046):
    """the solid's skin, for the renderer: marching cubes, then every vertex pulled onto the exact surface -> assets/sim/<name>.bin"""
    from skimage.measure import marching_cubes
    a, b = S["L"] + abs(S["x0"]) + .3, S["W"] * (1 + S["tp"]) + .3; x = np.arange(-a, a, h); y = np.arange(-b, b, h); z = np.arange(-.2, S["TOP"] + .25, h); F = lambda P: field(*P.T, S)
    V, Fc, *_ = marching_cubes(field(*np.meshgrid(x, y, z, indexing="ij"), S), 0., spacing=(h, h, h)); V = V + [x[0], y[0], z[0]]; e = 1e-4
    grad = lambda V: np.stack([(F(V + d) - F(V - d)) / (2 * e) for d in np.eye(3) * e], 1)
    for _ in range(4):
        g = grad(V); V = V - g * (F(V) / (g * g).sum(1).clip(.05))[:, None]
    g = grad(V); a, b, c = (V[Fc[:, k]] for k in range(3)); out = np.einsum("ij,ij->i", np.cross(b - a, c - a), g[Fc[:, 0]]).sum()
    if out < 0: Fc = Fc[:, ::-1]
    (OUT / f"{name}.bin").write_bytes(np.array([len(V), len(Fc)], np.uint32).tobytes() + V.astype(np.float32).tobytes() + Fc.astype(np.uint32).tobytes()); print(f"  {name}: {len(V)} points, {len(Fc)} triangles, off the surface by at most {np.abs(F(V)).max() * 1e4:.2f} um")
    if name == "stone": r = np.random.default_rng(4); P = r.uniform([-L, -W, 0], [L, W, TOP], (9000, 3)); P = P[F(P) < -.10][:900]; P.astype(np.float32).tofile(OUT / "grains.bin"); print("  grains:", len(P))


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "mass"
    if cmd == "mass":
        for k, S in SHAPES.items(): M = mass(S); print(k, {a: (np.round(v, 3).tolist() if hasattr(v, "tolist") else v) for a, v in M.items()}, "base axis", round(np.degrees(S["skew"]), 2))
        print(" tap", tap_impulse(mass()))
    if cmd == "runs":
        OUT.mkdir(parents=True, exist_ok=True); build_mesh(); build_mesh(SHAPES["axe"], "axe_solid"); build_mesh(SHAPES["flat"], "flat_solid"); M, R = runs(); J, vi, vo = tap_impulse(M); F = film(M); MS = {k: mass(S) for k, S in SHAPES.items()}
        tw = [(a, mass({**STONE, "skew": float(np.radians(a))}, .1)["weight_axis"]) for a in (0, -4, -8)]                    # how far the weight's axis follows when the base is twisted
        meta = dict(rate=480, cols="x y z qw qx qy qz cx cy N Fx Fy wz spinE rockE".split(), shapes=SHAPES, KB=KB, KT=KT, shape=dict(L=L, W=W, TOP=TOP, DOME=DOME, R1=R1, R2=R2, SKEW=float(SKEW), KB=KB, KT=KT), follow=tw,
                    m=float(M["m"]), h=float(M["h"]), I=M["I"].tolist(), base_axis=float(np.degrees(SKEW)), weight_axis=float(M["weight_axis"]), bead=dict(BEAD, vin=float(vi), vout=float(vo)), runs={})
        for k in F:
            r = R[k]; m = MS[F[k][0]]; es, er = energies(r, m); y, p, ro = analyse(r); wz = np.convolve(r[:, 10], np.ones(48) / 48, "same")
            a = np.column_stack([r[:, 1:8], r[:, 11:16], r[:, 10], es, er]).astype(np.float32); a.tofile(OUT / f"{k}.bin")
            flip = stop_of(r) if k in ("hook", "wrong", "axe") else None
            meta["runs"][k] = dict(n=len(a), stop=flip, yaw0=float(y[0]), shape=F[k][0], h=float(m["h"]), m=float(m["m"]))
            print(f"  {k:6s} {len(a)} poses; stop {flip}; turns {np.ptp(y) / 6.283:.2f}; pitch max {np.degrees(np.abs(p).max()):.1f}, roll max {np.degrees(np.abs(ro).max()):.1f} deg; N min {r[10:, 13].min() / m['m'] / G:.2f} weights; w {np.round(wz[60::480][:7], 2)}")
        (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    if cmd == "check":
        ok = True; M, A = runs(1e-5); _, B = runs(5e-6); F = film(M)
        for k in A:
            if k == "flat": e = A[k][:, 18]; good = bool((np.diff(e) < 1).all() and abs(A[k][-1, 10]) < .01); ok &= good; print(f"  flat   slides {np.hypot(*A[k][-1, 1:3]):.1f} cm, turns {np.degrees(analyse(A[k])[0][-1]):.0f} deg, stops after {A[k][np.abs(A[k][:, 10]) > .05][-1, 0]:.2f} s; energy never rises: {good}"); continue
            m = mass(SHAPES[F[k][0]]); a, b = A[k], B[k]; w = slice(0, 480 * 4); E = a[:, 18]; up = np.diff(E[480 if k == "tap" else 0:]).max() / (m["m"] * G * .1)
            dy = np.degrees(np.abs(analyse(a)[0][w] - analyse(b)[0][w]).max()); hop = max(a[:, 19].max(), 0) * 1e4; c = [dy < 6, hop < (50 if k in ("tap", "rock", "round", "sway") else .01), a[:, 19].min() > -.002, up < 1e-4]; ok &= all(c)      # the bead's knock may lift the stone by a hair (measured: 26 um for 4 ms)
            print(f"  {k:6s} half step: heading differs by {dy:.2f} deg over 4 s; leaves the table by {hop:.0f} um; sinks in at most {-a[:, 19].min() * 1e4:.1f} um; energy never rises: {c[3]} ({up:.1e})")
        r, wz = A["right"], A["right"][:, 10]; flips = bool((wz[:1920] < 0).any()); ok &= not flips; print("  spun the other way it reverses:", flips)
        rev = bool((A["round"][:, 10] > .05).any()); ok &= not rev; print("  the same stone with an untwisted base, rocking just as hard, reverses:", rev, f"(spin after 8 s: {A['round'][-1, 10]:.2f} rad/s)")
        S = {**STONE, "skew": -STONE["skew"]}; q, _ = run(6.5, pitch=np.radians(.35), T=4., S=S); rev = bool((q[:, 10] < -.5).any()); ok &= rev; print("  the mirror-image stone reverses from the opposite spin:", rev)
        # every rock pushes the same way: the turn the table gives the stone during each half rock, from rest
        r = A["rock"]; p = analyse(r)[1]; T = (r[:, 11] - r[:, 1]) * r[:, 15] - (r[:, 12] - r[:, 2]) * r[:, 14]; z = np.where(np.diff(np.sign(p)))[0]; z = z[z < 480 * 1.5]; imp = np.array([T[a:b].sum() / 480 for a, b in zip(z, z[1:]) if b - a > 4]); same = bool((imp > 0).all()); ok &= same; print(f"  {len(imp)} half rocks from rest, each one turns the stone the same way (anticlockwise):", same)
        r = A["wrong"]; p = analyse(r)[1]; T = (r[:, 11] - r[:, 1]) * r[:, 15] - (r[:, 12] - r[:, 2]) * r[:, 14]; z = np.where(np.diff(np.sign(p)))[0]; z = z[(z > 480 * .9) & (z < 480 * 2.6)]; imp = np.array([T[a:b].sum() / 480 for a, b in zip(z, z[1:]) if b - a > 4]); same = bool((imp > 0).all()); ok &= same; print(f"  {len(imp)} half rocks on both sides of the stop, the same:", same)
        print("ALL OK" if ok else "FAILED"); sys.exit(not ok)


if __name__ == "__main__":
    main()
