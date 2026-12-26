"""
tools/lbm.py -- a small 2D fluid solver (lattice Boltzmann, D2Q9, regularised collision with a Smagorinsky eddy viscosity),
written for the valve: walls from a mask, periodic along y, driven by a body force (the pressure drop per length).
"""

from __future__ import annotations

import numpy as np
from numba import njit, prange

CX = np.array([0, 1, 0, -1, 0, 1, -1, -1, 1])
CY = np.array([0, 0, 1, 0, -1, 1, 1, -1, -1])
W = np.array([4 / 9] + [1 / 9] * 4 + [1 / 36] * 4, np.float32)
OPP = np.array([0, 3, 4, 1, 2, 7, 8, 5, 6])


@njit(parallel=True, fastmath=True, cache=True)
def step(f, g, solid, rho, ux, uy, fy, tau0, cs):
    """one stream (pull) and collide step: f -> g. fy: force per row (y)"""
    ny, nx = solid.shape
    for j in prange(ny):
        jm, jp = (j - 1) % ny, (j + 1) % ny
        F = fy[j]
        for i in range(1, nx - 1):
            if solid[j, i]:
                continue
            im, ip = i - 1, i + 1
            f0 = f[0, j, i]
            f1 = f[1, j, im] if not solid[j, im] else f[3, j, i]
            f2 = f[2, jm, i] if not solid[jm, i] else f[4, j, i]
            f3 = f[3, j, ip] if not solid[j, ip] else f[1, j, i]
            f4 = f[4, jp, i] if not solid[jp, i] else f[2, j, i]
            f5 = f[5, jm, im] if not solid[jm, im] else f[7, j, i]
            f6 = f[6, jm, ip] if not solid[jm, ip] else f[8, j, i]
            f7 = f[7, jp, ip] if not solid[jp, ip] else f[5, j, i]
            f8 = f[8, jp, im] if not solid[jp, im] else f[6, j, i]
            r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8
            u = (f1 + f5 + f8 - f3 - f6 - f7) / r
            v = (f2 + f5 + f6 - f4 - f7 - f8 + 0.5 * F) / r
            q = u * u + v * v
            if q > 0.09:                                     # a speed limit: keeps the solver sound in the rare spike
                k = 0.3 / np.sqrt(q)
                u *= k
                v *= k
            usq = 1.5 * (u * u + v * v)
            # the off-equilibrium stress
            c3, c9 = np.float32(1 / 3), np.float32(1 / 9)
            pxx = (f1 + f3 + f5 + f6 + f7 + f8) - r * (c3 + u * u)
            pyy = (f2 + f4 + f5 + f6 + f7 + f8) - r * (c3 + v * v)
            pxy = (f5 + f7 - f6 - f8) - r * u * v
            s = np.sqrt(2 * (pxx * pxx + pyy * pyy + 2 * pxy * pxy))
            tau = 0.5 * (tau0 + np.sqrt(tau0 * tau0 + 18 * 1.4142 * cs * cs * s / r))
            om = 1 - 1 / tau
            ff = (1 - 0.5 / tau) * F * 3
            # regularised: rebuild every population from density, velocity and stress
            a1, a2 = r * np.float32(1 / 9), r * np.float32(1 / 36)
            px, py_ = pxx * om * 4.5, pyy * om * 4.5
            pq = pxy * om * 9.0
            t0, t1, t2 = np.float32(4 / 9), c9, np.float32(1 / 36)
            iso = c3 * (px + py_)
            g[0, j, i] = r * t0 * (1 - usq) + t0 * (-iso) + t0 * ff * (-v)
            g[1, j, i] = a1 * (1 + 3 * u + 4.5 * u * u - usq) + t1 * (px - iso) + t1 * ff * (-v)
            g[3, j, i] = a1 * (1 - 3 * u + 4.5 * u * u - usq) + t1 * (px - iso) + t1 * ff * (-v)
            g[2, j, i] = a1 * (1 + 3 * v + 4.5 * v * v - usq) + t1 * (py_ - iso) + t1 * ff * (1 - v + 3 * v)
            g[4, j, i] = a1 * (1 - 3 * v + 4.5 * v * v - usq) + t1 * (py_ - iso) + t1 * ff * (-1 - v + 3 * v)
            w = u + v
            g[5, j, i] = a2 * (1 + 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso + pq) + t2 * ff * (1 - v + 3 * w)
            g[7, j, i] = a2 * (1 - 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso + pq) + t2 * ff * (-1 - v + 3 * w)
            w = v - u
            g[6, j, i] = a2 * (1 + 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso - pq) + t2 * ff * (1 - v + 3 * w)
            g[8, j, i] = a2 * (1 - 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso - pq) + t2 * ff * (-1 - v + 3 * w)
            rho[j, i], ux[j, i], uy[j, i] = r, u, v


class Sim:
    def __init__(self, solid, nu, cs=0.12):
        self.solid = solid.astype(np.uint8)
        self.solid[:, 0] = self.solid[:, -1] = 1
        ny, nx = solid.shape
        self.f = np.empty((9, ny, nx), np.float32)
        self.f[:] = W[:, None, None]
        self.g = self.f.copy()
        self.rho, self.ux, self.uy = np.ones((ny, nx), np.float32), np.zeros((ny, nx), np.float32), np.zeros((ny, nx), np.float32)
        self.tau, self.cs = np.float32(3 * nu + 0.5), np.float32(cs)

    def run(self, n, fy):
        fy = np.full(self.solid.shape[0], fy, np.float32) if np.isscalar(fy) else fy.astype(np.float32)
        for _ in range(n):
            step(self.f, self.g, self.solid, self.rho, self.ux, self.uy, fy, self.tau, self.cs)
            self.f, self.g = self.g, self.f

    def flux(self):
        """water through a cross-section per step, averaged over all rows"""
        return float(np.where(self.solid, 0, self.uy).sum() / self.solid.shape[0])
