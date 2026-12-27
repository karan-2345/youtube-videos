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


def field(x, y, z, skew=SKEW, r1=R1, r2=R2):
    c, s = np.cos(skew), np.sin(skew)
    u, v = c * x + s * y, -s * x + c * y
    base = (u * u / (2 * r1) + v * v / (2 * r2) - z) / np.sqrt(1 + (u / r1) ** 2 + (v / r2) ** 2)
    # the outline: |x/L|^2.2 + |y/W|^1.9 = 1, as a distance (value over gradient)
    ax, ay = np.abs(x) / L, np.abs(y) / W
    q = ax ** 2.2 + ay ** 1.9 + 1e-9
    gx, gy = 2.2 * ax ** 1.2 / L, 1.9 * ay ** 0.9 / W
    r = q ** 0.5
    side = (r - 1) * 2 * r / np.sqrt(gx * gx + gy * gy + 1e-4)
    top = z - TOP + DOME * (ax * ax + ay * ay)
    return smax(smax(side, top, KT), base, KB)


def mass(skew=SKEW, r1=R1, r2=R2, h=0.05):
    x = np.arange(-L - .3, L + .3, h); y = np.arange(-W - .3, W + .3, h); z = np.arange(-.1, TOP + .2, h)
    X, Y, Z = np.meshgrid(x, y, z, indexing="ij")
    w = np.clip(.5 - field(X, Y, Z, skew, r1, r2) / h, 0, 1) * h ** 3 * RHO
    m = w.sum(); cz = (w * Z).sum() / m; cx, cy = (w * X).sum() / m, (w * Y).sum() / m
    Z = Z - cz
    I = np.array([[(w * (Y * Y + Z * Z)).sum(), -(w * X * Y).sum(), -(w * X * Z).sum()], [0, (w * (X * X + Z * Z)).sum(), -(w * Y * Z).sum()], [0, 0, (w * (X * X + Y * Y)).sum()]])
    I = I + np.triu(I, 1).T
    long_axis = .5 * np.degrees(np.arctan2(-2 * I[0, 1], I[1, 1] - I[0, 0]))      # the principal axis of least inertia, against the outline's long axis
    return dict(m=m, cx=cx, cy=cy, h=cz, I=I, weight_axis=long_axis)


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


def run(spin=0., pitch=0., roll=0., yaw=0., T=8., mu=.45, roll_f=.035, pivot=.006, kick=(-1., 0., 0., 0.), dt=1e-5, rate=480, M=None, skew=SKEW, r1=R1, r2=R2):
    M = M or mass(skew, r1, r2); I = M["I"]; q = quat(pitch, roll, yaw)
    every = int(round(1 / rate / dt)); dt = 1 / rate / every
    # spin about the vertical, given in the body's frame
    a, b, c, d = q; zb = np.array([2 * (b * d - a * c), 2 * (c * d + a * b), 1 - 2 * (b * b + c * c)])
    return simulate(M["m"], M["h"], I, np.linalg.inv(I), skew, r1, r2, q, spin * zb, np.zeros(3), T, dt, every, mu, roll_f, pivot, kick[0], kick[1], np.array([kick[2], kick[3], .8])), M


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


def film(M):
    J, *_ = tap_impulse(M); d = np.radians
    return {"wrong": dict(spin=-6.5, pitch=d(.35), T=8.), "right": dict(spin=6.5, pitch=d(.35), T=8.),
            "glass": dict(pitch=d(3.2), roll=d(1.5), T=6.), "tap": dict(T=6., kick=(BEAD["t"], J, BEAD["x"], BEAD["y"]))}


def energies(r, M):
    """spin (about the vertical) and rocking (all the rest above standing still and level), in erg"""
    spin = .5 * M["I"][2, 2] * r[:, 10] ** 2
    return spin, np.maximum(r[:, 18] - M["m"] * G * M["h"] - spin, 0)


def _one(a):
    name, kw, dt = a
    return name, run(**kw, dt=dt, M=mass())[0]


def runs(dt=1e-5):
    from multiprocessing import Pool
    M = mass(); R = film(M)
    with Pool(4) as P:
        return M, dict(P.map(_one, [(k, v, dt) for k, v in R.items()]))


def build_mesh(h=.065):
    """the solid's skin, for the renderer: marching cubes, then every vertex pulled onto the exact surface -> assets/sim/stone.bin"""
    from skimage.measure import marching_cubes
    x = np.arange(-L - .25, L + .3, h); y = np.arange(-W - .25, W + .3, h); z = np.arange(-.2, TOP + .25, h)
    V, Fc, *_ = marching_cubes(field(*np.meshgrid(x, y, z, indexing="ij")), 0., spacing=(h, h, h)); V = V + [x[0], y[0], z[0]]; e = 1e-4
    grad = lambda V: np.stack([(field(*(V + d).T) - field(*(V - d).T)) / (2 * e) for d in np.eye(3) * e], 1)
    for _ in range(4):
        g = grad(V); V = V - g * (field(*V.T) / (g * g).sum(1).clip(.05))[:, None]
    g = grad(V); a, b, c = (V[Fc[:, k]] for k in range(3)); out = np.einsum("ij,ij->i", np.cross(b - a, c - a), g[Fc[:, 0]]).sum()
    if out < 0: Fc = Fc[:, ::-1]
    (OUT / "stone.bin").write_bytes(np.array([len(V), len(Fc)], np.uint32).tobytes() + V.astype(np.float32).tobytes() + Fc.astype(np.uint32).tobytes()); print(f"  stone: {len(V)} points, {len(Fc)} triangles, off the surface by at most {np.abs(field(*V.T)).max() * 1e4:.2f} um")
    r = np.random.default_rng(4); P = r.uniform([-L, -W, 0], [L, W, TOP], (9000, 3)); P = P[field(*P.T) < -.10][:900]; P.astype(np.float32).tofile(OUT / "grains.bin"); print("  grains:", len(P))


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "mass"
    if cmd == "mass":
        M = mass(); print({k: (np.round(v, 3).tolist() if hasattr(v, "tolist") else v) for k, v in M.items()}); print("base axis", np.degrees(SKEW), " weight axis", M["weight_axis"], " tap", tap_impulse(M))
    if cmd == "runs":
        OUT.mkdir(parents=True, exist_ok=True); build_mesh(); M, R = runs(); J, vi, vo = tap_impulse(M)
        meta = dict(rate=480, cols="x y z qw qx qy qz cx cy N Fx Fy wz spinE rockE".split(), shape=dict(L=L, W=W, TOP=TOP, DOME=DOME, R1=R1, R2=R2, SKEW=float(SKEW), KB=KB, KT=KT),
                    m=float(M["m"]), h=float(M["h"]), I=M["I"].tolist(), base_axis=float(np.degrees(SKEW)), weight_axis=float(M["weight_axis"]), bead=dict(BEAD, vin=float(vi), vout=float(vo)), runs={})
        for k, r in R.items():
            es, er = energies(r, M); y, p, ro = analyse(r); wz = np.convolve(r[:, 10], np.ones(48) / 48, "same")
            a = np.column_stack([r[:, 1:8], r[:, 11:16], r[:, 10], es, er]).astype(np.float32); a.tofile(OUT / f"{k}.bin")
            flip = next((float(r[i, 0]) for i in range(60, len(wz) - 60) if wz[i - 1] < 0 <= wz[i]), None) if k == "wrong" else None
            meta["runs"][k] = dict(n=len(a), stop=flip, yaw0=float(y[0]))
            print(f"  {k:6s} {len(a)} poses; stop {flip}; turns {np.ptp(y) / 6.283:.2f}; pitch max {np.degrees(np.abs(p).max()):.1f}, roll max {np.degrees(np.abs(ro).max()):.1f} deg; N min {r[10:, 13].min() / M['m'] / G:.2f} weights; w {np.round(wz[[480, 960, 1440, 1920, 2400]], 2)}")
        (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    if cmd == "check":
        from multiprocessing import Pool
        ok = True; M, A = runs(1e-5); _, B = runs(5e-6)
        for k in A:
            a, b = A[k], B[k]; w = slice(0, 480 * 4); E = a[:, 18]; up = np.diff(E[480 if k == "tap" else 0:]).max() / (M["m"] * G * .1)
            dy = np.degrees(np.abs(analyse(a)[0][w] - analyse(b)[0][w]).max()); hop = max(a[:, 19].max(), 0) * 1e4; c = [dy < 6, hop < (50 if k == "tap" else .01), a[:, 19].min() > -.002, up < 1e-4]; ok &= all(c)      # the bead's knock may lift the stone by a hair (measured: 26 um for 4 ms)
            print(f"  {k:6s} half step: heading differs by {dy:.2f} deg over 4 s; leaves the table by {hop:.0f} um; sinks in at most {-a[:, 19].min() * 1e4:.1f} um; energy never rises: {c[3]} ({up:.1e})")
        r, wz = A["right"], A["right"][:, 10]; flips = bool((wz[:1920] < 0).any()); ok &= not flips; print("  spun the other way it reverses:", flips)
        m = mass(SKEW * 0.); q, _ = run(-6.5, pitch=np.radians(.35), T=6., M=m, skew=0.); rev = bool((q[:, 10] > .05).any()); ok &= not rev; print("  the same stone with an untwisted base reverses:", rev)
        m = mass(-SKEW); q, _ = run(6.5, pitch=np.radians(.35), T=4., M=m, skew=-SKEW); rev = bool((q[:, 10] < -.5).any()); ok &= rev; print("  the mirror-image stone reverses from the opposite spin:", rev)
        print("ALL OK" if ok else "FAILED"); sys.exit(not ok)


if __name__ == "__main__":
    main()
