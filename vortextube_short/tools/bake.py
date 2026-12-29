"""
tools/bake.py -- the solved flow (tools/vt2d.py, case "real") as textures for the scene.

    python3 -m tools.bake        -> assets/flow/{paths,map,field}.bin + flow.json   (about 20 s)

paths   what single bits of air do: NP streamlines from the slots, each NS moments long: r, height, angle turned, energy (total temperature). They leave through
        the cold hole or the hot slot and go on into the room as widening, slowing jets.
map     for every place in the tube, where its air was 1/16 .. 16/16 of TM earlier (r, height, angle turned): moves the smoke without smearing it.
field   on (r, height): total temperature, static temperature, swirl speed, pressure (all as differences or ratios to the inlet).
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from numba import njit

from tools.vt2d import CP, G, L, NR, NZ, OUT, RC, RH, ZI

ROOT = Path(__file__).resolve().parents[1]
DST = ROOT / "assets" / "flow"
NP, NS = 160, 512
MR, MZ, MT, TM = 40, 160, 16, 9.0


@njit(cache=True)
def bil(F, r, z):
    x = min(max(r * NR - .5, 0.), NR - 1.001); y = min(max(z / L * NZ - .5, 0.), NZ - 1.001); i, j = int(x), int(y); u, v = x - i, y - j
    return (F[i, j] * (1 - u) + F[i + 1, j] * u) * (1 - v) + (F[i, j + 1] * (1 - u) + F[i + 1, j + 1] * u) * v


@njit(cache=True)
def vel(ur, uz, om, r, z):
    a = bil(ur, r, z)
    if r < .5 / NR: a *= r * NR * 2
    return a, bil(uz, r, z), bil(om, r, z)


@njit(cache=True)
def path(ur, uz, om, T0, r, z, dt, nmax, P):
    """one streamline inside the tube; returns its length and where it left (0 = still inside, 1 = cold, 2 = hot)"""
    th = 0.
    for n in range(nmax):
        P[n, 0] = r; P[n, 1] = z; P[n, 2] = th; P[n, 3] = bil(T0, r, z)
        a1, b1, c1 = vel(ur, uz, om, r, z); r2, z2 = r + .5 * dt * a1, z + .5 * dt * b1; a2, b2, c2 = vel(ur, uz, om, r2, z2)
        r += dt * a2; z += dt * b2; th += dt * c2
        r = min(abs(r), .992)
        if z < 0:
            if r < RC + .03: return n + 1, 1
            z = .004
        if z > L:
            if r > RH - .03: return n + 1, 2
            z = L - .004
    return nmax, 0


def out_cold(p, dt):
    """from the hole through the nozzle and out into the room, downwards"""
    r, z, th, T = p[-1]; w0 = (p[-1, 2] - p[-2, 2]) / dt; v = max(.28, (p[-2, 1] - p[-1, 1]) / dt); r0 = max(r, .03); Q = []
    while z > -6.2:
        d = max(0., -z - 1.5); f = 1 + .10 * min(-z, 1.5) / 1.5 + .36 * d; z -= dt * v / (1 + .16 * d); th += dt * w0 / f ** 2; Q.append((r0 * f, z, th, T))
    return np.array(Q)


def out_hot(p, dt):
    """past the cone and out into the room, upwards"""
    r, z, th, T = p[-1]; w0 = (p[-1, 2] - p[-2, 2]) / dt; v = .34; r0 = min(max(r, .84), .97); Q = []; z0 = z
    while z < L + 6.5:
        d = max(0., z - L - 1.2); k = min(1., (z - z0) / .5); f = 1 + .20 * d; rr = (r * (1 - k) + r0 * k) * f; z += dt * v / (1 + .10 * d); th += dt * w0 / f ** 2; Q.append((rr, z, th, T))
    return np.array(Q)


@njit(cache=True, parallel=False)
def back(ur, uz, om, M):
    dt = TM / MT / 24
    for i in range(MR):
        for j in range(MZ):
            r, z, th = (i + .5) / MR, (j + .5) / MZ * L, 0.
            for k in range(MT):
                for s in range(24):
                    if r > .985 and ZI[0] - .02 < z < ZI[1] + .02 or r > .995:            # it came in just now: go on outwards, so that the smoke stays continuous
                        r += dt * .16; th -= dt * .92 / r; continue
                    a1, b1, c1 = vel(ur, uz, om, r, z); a2, b2, c2 = vel(ur, uz, om, r - .5 * dt * a1, z - .5 * dt * b1)
                    r = abs(r - dt * a2); z = min(max(z - dt * b2, .01), L - .01); th -= dt * c2
                M[k, j, i, 0] = r; M[k, j, i, 1] = z; M[k, j, i, 2] = th; M[k, j, i, 3] = 1


def main():
    W = np.load(OUT / "real.npz")["W"].astype(np.float64); r = (np.arange(NR) + .5) / NR
    rho, ur, uz, w, p = W; T = G * p / rho; T0 = T + .5 * (ur ** 2 + uz ** 2 + w ** 2) / CP; om = w / r[:, None]
    DST.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(3); dt = .05; P = np.zeros((60000, 4)); paths, life, end = [], [], []
    x = np.linspace(0, 1, 4001); c = np.cumsum(1 - (2 * x - 1) ** 2); c /= c[-1]                       # as much air as the slots let in, over their height
    for q in range(NP):
        z0 = ZI[0] + (ZI[1] - ZI[0]) * np.interp((q + .5) / NP, c, x); n, e = path(ur, uz, om, T0, .988, z0, dt, 3400, P); Q = P[:n].copy()          # the few that circle for good are let go after 170 time units
        if e == 1: Q = np.vstack([Q, out_cold(Q, dt)])
        if e == 2: Q = np.vstack([Q, out_hot(Q, dt)])
        s = np.linspace(0, len(Q) - 1, NS); paths.append(np.stack([np.interp(s, np.arange(len(Q)), Q[:, k]) for k in range(4)], 1)); life.append((len(Q) - 1) * dt); end.append(e)
    paths = np.array(paths, np.float32); paths[..., 3] -= 1; life = np.array(life); end = np.array(end)
    top = paths[..., 1].max(1)
    print(f"  {NP} streamlines: {np.mean(end == 1):.2f} leave cold, {np.mean(end == 2):.2f} hot, {np.sum(end == 0)} stay; life {np.percentile(life, [5, 50, 95]).round(0)}; the cold ones turn back at heights {np.percentile(top[end == 1], [5, 25, 50, 75, 95]).round(1)}")
    M = np.zeros((MT, MZ, MR, 4), np.float32); back(ur, uz, om, M)
    j = ((np.arange(MZ) + .5) / MZ * NZ).astype(int); i = ((np.arange(MR) + .5) / MR * NR).astype(int); F = np.stack([T0 - 1, T - 1, w, p * G], -1)[np.ix_(i, j)].transpose(1, 0, 2)
    paths.tofile(DST / "paths.bin"); M.astype(np.float32).tofile(DST / "map.bin"); F.astype(np.float32).tofile(DST / "field.bin")
    J = lambda a, n=3: [round(float(v), n) for v in a]
    jd = int(3.0 / L * NZ)
    (DST / "flow.json").write_text(json.dumps({"NP": NP, "NS": NS, "life": J(life, 2), "end": end.tolist(), "top": J(top, 2), "MR": MR, "MZ": MZ, "MT": MT, "TM": TM, "L": L, "RC": RC, "RH": RH,
        "disc": {"r": J(r), "om": J(om[:, jd]), "T0": J(T0[:, jd] - 1, 4), "T": J(T[:, jd] - 1, 4), "p": J(p[:, jd] * G)}}))


if __name__ == "__main__":
    main()
