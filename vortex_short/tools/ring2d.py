"""
tools/ring2d.py -- the vortex ring itself: the incompressible Navier-Stokes equations, solved for a short pulse of water that leaves a
round tube into still water (axisymmetric: one half-plane r, z stands for the whole ring). Nothing about the ring is drawn by hand: the
shear at the lip, the curl, the spin, the glide and the slow growth all come out of this.

    python3 -m tools.ring2d run            # solve (about 10 min) -> renders/cache/ring/vel_*.npy (velocity every DT_S), info.json
    python3 -m tools.ring2d look           # contact sheet of vorticity and dye -> renders/stills/ring2d.png
    python3 -m tools.ring2d maps <name>    # flow maps for one sequence of tools/ring2d.SEQ -> renders/cache/seq/<name>/

Units: tube diameter D = 1, piston speed U = 1. Staggered (MAC) grid, third-order upwind-biased advection, RK2, exact projection
(cosine transform along z, tridiagonal solve along r); the tube's wall is held still inside the grid.
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")          # its threads would fight with numba's
import numpy as np
from numba import njit, prange, set_num_threads
from scipy.fft import dct, idct

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "renders" / "cache" / "ring"

N = 128                                  # cells per tube diameter
H = 1.0 / N
R_MAX, Z0, Z1 = 2.5, -4.0, 14.0
NR, NZ = int(R_MAX * N), int((Z1 - Z0) * N)
RE = 2600.0                              # U D / nu
NU = 1.0 / RE
T_P, T_R = 2.15, 0.25                    # length of the pulse, and how softly it starts and stops
WALL = 0.045                             # thickness of the tube's wall at the lip (it is tapered outside)
DT, DT_S, T_END = 1 / 320, 1 / 40, 28.0
KEEP_R = 1.75                            # what is stored: r < KEEP_R


def u_piston(t: float) -> float:
    """the push: a soft start, a steady stroke, a soft stop"""
    s = lambda x: 0.5 - 0.5 * np.cos(np.pi * min(1.0, max(0.0, x)))
    return float(s(t / T_R) * (1 - s((t - T_P) / T_R)))


def solid(r, z):
    """1 inside the tube's wall: a sharp lip, the outside tapers back from it"""
    out = 0.5 + 0.012 + np.minimum(WALL, 0.012 + np.maximum(-z, 0) * 0.16)
    return ((z < 0) & (r > 0.5) & (r < out)).astype(np.float64)


@njit(parallel=True, fastmath=True, cache=True)
def rhs(ur, uz, fr, fz, h, nu):
    nz, nr1 = ur.shape
    nr = nr1 - 1
    ih = 1.0 / h
    # radial momentum at (i h, (j + .5) h)
    for j in prange(nz):
        for i in range(1, nr):
            r = i * h
            u = ur[j, i]
            w = 0.25 * (uz[j, i - 1] + uz[j, i] + uz[j + 1, i - 1] + uz[j + 1, i])
            a, b = ur[j, i - 1], ur[j, i + 1]
            jm, jp = max(j - 1, 0), min(j + 1, nz - 1)
            c, d = ur[jm, i], ur[jp, i]
            # advection: third-order upwind-biased where it fits
            if 2 <= i <= nr - 2:
                if u > 0:
                    dr = (2 * b + 3 * u - 6 * a + ur[j, i - 2]) / 6 * ih
                else:
                    dr = (-ur[j, i + 2] + 6 * b - 3 * u - 2 * a) / 6 * ih
            else:
                dr = 0.5 * (b - a) * ih
            if 2 <= j < nz - 2:
                if w > 0:
                    dz = (2 * d + 3 * u - 6 * c + ur[j - 2, i]) / 6 * ih
                else:
                    dz = (-ur[j + 2, i] + 6 * d - 3 * u - 2 * c) / 6 * ih
            else:
                dz = 0.5 * (d - c) * ih
            lap = (a - 2 * u + b) * ih * ih + (b - a) * 0.5 * ih / r - u / (r * r) + (c - 2 * u + d) * ih * ih
            fr[j, i] = -u * dr - w * dz + nu * lap
    # axial momentum at ((i + .5) h, j h)
    for j in prange(1, nz):
        for i in range(nr):
            r = (i + 0.5) * h
            w = uz[j, i]
            u = 0.25 * (ur[j - 1, i] + ur[j, i] + ur[j - 1, i + 1] + ur[j, i + 1])
            a = uz[j, i - 1] if i > 0 else w                 # symmetric on the axis
            b = uz[j, i + 1] if i < nr - 1 else w            # free slip far away
            c, d = uz[j - 1, i], uz[j + 1, i]
            if i <= nr - 3:
                a2 = uz[j, i - 2] if i >= 2 else (uz[j, 1 - i])
                if u > 0:
                    dr = (2 * b + 3 * w - 6 * a + a2) / 6 * ih
                else:
                    dr = (-uz[j, i + 2] + 6 * b - 3 * w - 2 * a) / 6 * ih
            else:
                dr = 0.5 * (b - a) * ih
            if 2 <= j <= nz - 2:
                if w > 0:
                    dz = (2 * d + 3 * w - 6 * c + uz[j - 2, i]) / 6 * ih
                else:
                    dz = (-uz[j + 2, i] + 6 * d - 3 * w - 2 * c) / 6 * ih
            else:
                dz = 0.5 * (d - c) * ih
            lap = (a - 2 * w + b) * ih * ih + (b - a) * 0.5 * ih / r + (c - 2 * w + d) * ih * ih
            fz[j, i] = -u * dr - w * dz + nu * lap


@njit(parallel=True, fastmath=True, cache=True)
def divergence(ur, uz, h):
    nz, nr1 = ur.shape
    nr = nr1 - 1
    out = np.empty((nz, nr))
    for j in prange(nz):
        for i in range(nr):
            out[j, i] = (ur[j, i + 1] * (i + 1) - ur[j, i] * i) / ((i + 0.5) * h) + (uz[j + 1, i] - uz[j, i]) / h
    return out


@njit(parallel=True, fastmath=True, cache=True)
def thomas(d, lam, h):
    """(1/r) d/dr (r dp/dr) + lam p = d for every wavenumber (rows), Neumann at both ends"""
    nk, nr = d.shape
    p = np.empty((nk, nr))
    ih2 = 1.0 / (h * h)
    for k in prange(nk):
        cp, dp = np.empty(nr), np.empty(nr)
        for i in range(nr):
            r = i + 0.5
            a = i / r * ih2 if i > 0 else 0.0
            c = (i + 1) / r * ih2 if i < nr - 1 else 0.0
            b = -(a + c) + lam[k]
            if k == 0 and i == 0:
                b -= ih2                                   # pins the free constant
            if i == 0:
                cp[0], dp[0] = c / b, d[k, 0] / b
            else:
                m = 1.0 / (b - a * cp[i - 1])
                cp[i], dp[i] = c * m, (d[k, i] - a * dp[i - 1]) * m
        p[k, nr - 1] = dp[nr - 1]
        for i in range(nr - 2, -1, -1):
            p[k, i] = dp[i] - cp[i] * p[k, i + 1]
    return p


@njit(parallel=True, fastmath=True, cache=True)
def subtract(ur, uz, p, h):
    nz, nr = p.shape
    ih = 1.0 / h
    for j in prange(nz):
        for i in range(1, nr):
            ur[j, i] -= (p[j, i] - p[j, i - 1]) * ih
    for j in prange(1, nz):
        for i in range(nr):
            uz[j, i] -= (p[j, i] - p[j - 1, i]) * ih


def run() -> None:
    set_num_threads(4)
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("vel_*.npy"):
        f.unlink()
    rc, rf = (np.arange(NR) + 0.5) * H, np.arange(NR + 1) * H
    zc, zf = Z0 + (np.arange(NZ) + 0.5) * H, Z0 + np.arange(NZ + 1) * H
    free_r = 1 - solid(rf[None, :], zc[:, None])
    free_z = 1 - solid(rc[None, :], zf[:, None])
    lam = -(2 - 2 * np.cos(np.pi * np.arange(NZ) / NZ)) / H ** 2
    ur, uz = np.zeros((NZ, NR + 1)), np.zeros((NZ + 1, NR))
    fr, fz = np.zeros_like(ur), np.zeros_like(uz)
    T0 = time.time()
    inside = rc < 0.5
    area_in, area = float((rc[inside] * H).sum()), float((rc * H).sum())

    def bounds(ur, uz, t):
        ur *= free_r
        uz *= free_z
        u = u_piston(t)
        uz[0] = np.where(inside, u, 0.0)
        uz[-1] = u * area_in / area                       # the water pushed in leaves evenly far away
        ur[:, 0] = 0
        ur[:, -1] = 0

    def solve(ur, uz):
        p = idct(thomas(dct(divergence(ur, uz, H), type=2, axis=0, workers=4), lam, H), type=2, axis=0, workers=4)
        subtract(ur, uz, p, H)

    # a watertight wall: the faces between wall and water are found, and the push each of them needs so that nothing crosses any of
    # them after the projection comes from one small matrix, made once (without it a fifth of the water left through the glass)
    cell = solid(rc[None, :], zc[:, None]) > 0.5
    jr, ir = np.nonzero(cell[:, 1:] != cell[:, :-1])
    jz, iz = np.nonzero(cell[1:] != cell[:-1])
    ir, jz, nr_ = ir + 1, jz + 1, len(jr)
    M = np.empty((nr_ + len(jz),) * 2)
    for k in range(len(M)):
        a, b = np.zeros_like(ur), np.zeros_like(uz)
        if k < nr_:
            a[jr[k], ir[k]] = 1
        else:
            b[jz[k - nr_], iz[k - nr_]] = 1
        solve(a, b)
        M[:, k] = np.concatenate([a[jr, ir], b[jz, iz]])
    Mi = np.linalg.pinv(M, rcond=1e-9)
    print(f"  wall: {len(M)} faces ({time.time() - T0:.0f} s)", flush=True)

    def project(ur, uz, t):
        bounds(ur, uz, t)
        a, b = ur.copy(), uz.copy()
        solve(a, b)
        g = -Mi @ np.concatenate([a[jr, ir], b[jz, iz]])
        ur[jr, ir] += g[:nr_]
        uz[jz, iz] += g[nr_:]
        solve(ur, uz)

    n, keep = int(round(T_END / DT)), int(round(DT_S / DT))
    ki = int(KEEP_R * N)
    t0, info, buf, block = time.time(), [], [], 0
    for s in range(n + 1):
        t = s * DT
        if s % keep == 0:
            # stored at the cells' corners (r = i h, z = Z0 + j h), so plain bilinear reading is exact at the nodes
            a = np.zeros((NZ + 1, ki + 1, 2), np.float32)
            a[1:-1, :, 0] = 0.5 * (ur[1:, :ki + 1] + ur[:-1, :ki + 1])
            a[:, 1:, 1] = 0.5 * (uz[:, :ki] + uz[:, 1:ki + 1])
            a[:, 0, 1] = 1.125 * uz[:, 0] - 0.125 * uz[:, 1]
            buf.append(a)
            if len(buf) == 40 or s == n:
                np.save(OUT / f"vel_{block:03d}.npy", np.stack(buf))
                block, buf = block + 1, []
            w = (ur[1:, 1:-1] - ur[:-1, 1:-1]) / H - (uz[1:-1, 1:] - uz[1:-1, :-1]) / H     # azimuthal vorticity at the corners
            zz, rr = zf[1:-1, None], rf[None, 1:-1]
            m = np.where((w > 0) & (zz > 0.02), w, 0) * H * H
            g = m.sum()
            row = [t, float(g)] + ([float((m * zz).sum() / g), float((m * rr).sum() / g)] if g > 1e-6 else [0.0, 0.5])
            row.append(float(np.sqrt((m * ((zz - row[2]) ** 2 + (rr - row[3]) ** 2)).sum() / max(g, 1e-9))))
            info.append(row)
            if s % (keep * 40) == 0:
                print(f"  t={t:5.2f}  circulation {g:.3f}  ring at z={row[2]:.2f} r={row[3]:.3f} core {row[4]:.3f}  umax {np.abs(uz).max():.2f}  ({time.time() - t0:.0f} s)", flush=True)
        # RK2 (midpoint)
        rhs(ur, uz, fr, fz, H, NU)
        u1, w1 = ur + 0.5 * DT * fr, uz + 0.5 * DT * fz
        project(u1, w1, t + 0.5 * DT)
        rhs(u1, w1, fr, fz, H, NU)
        ur, uz = ur + DT * fr, uz + DT * fz
        project(ur, uz, t + DT)
        assert np.isfinite(uz[NZ // 4, 0]), "blew up"
    (OUT / "info.json").write_text(json.dumps({"dt": DT_S, "h": H, "z0": Z0, "nr": ki + 1, "nz": NZ + 1, "re": RE, "tp": T_P, "tr": T_R, "rows": info}))


if __name__ == "__main__":
    {"run": run}[sys.argv[1]]()
