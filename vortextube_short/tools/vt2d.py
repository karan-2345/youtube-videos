"""
tools/vt2d.py -- the air inside the vortex tube, solved: compressible, swirling, axisymmetric flow with a turbulent (eddy) viscosity.

    python3 -m tools.vt2d run <name>          one steady solution -> renders/cache/flow/<name>.npz   (names in CASES, about 3 min each; far below "less" the scheme no longer balances its energy, so don't cite it)
    python3 -m tools.vt2d report <name> ...   what comes out: temperatures of both streams, energy balance, swirl

Units: bore radius = 1, speed of sound at the inlet's total temperature = 1, total temperature at the inlet = 1. z = 0 is the cold end (a round hole in the
end wall), z = L the hot end (a ring-shaped slot round the cone). Air comes in through the wall just above the cold end, almost sideways, near the speed of sound.
Finite volumes, HLLC fluxes, second order (van Leer), angular momentum and total energy conserved exactly; the walls are adiabatic.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from numba import njit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "renders" / "cache" / "flow"
G = 1.4
L, NR, NZ = 10.0, 48, 320
ZI = (0.30, 0.80)                 # where the slots let the air in
RC, RH = 0.46, 0.80               # radius of the cold hole; inner radius of the hot slot
VT, MIN = 0.92, 0.20              # inlet: speed round the tube, mass let in per area of slot (fixed; the pressure finds its own level)
CP = 1 / (G - 1)                  # cp when c0 = 1 and T0 = 1:  c^2 = T,  cp T = T / (g - 1)

#          nu (eddy viscosity / (R c0)),  hot-end pressure over cold-end pressure
CASES = {"real": (0.0060, 1.6), "less": (0.0030, 1.7), "more": (0.0100, 1.5)}


@njit(cache=True, fastmath=True)
def lim(a, b):
    return 2 * a * b / (a + b) if a * b > 0 else 0.0


@njit(cache=True, fastmath=True)
def hllc(l, r, out):
    """l, r: rho, un (normal), ut (other plane velocity), w (swirl), p -> fluxes of rho, rho un, rho ut, rho w, E"""
    rl, ul, vl, wl, pl = l
    rr, ur, vr, wr, pr = r
    cl, cr = np.sqrt(G * pl / rl), np.sqrt(G * pr / rr)
    El = pl / (G - 1) + .5 * rl * (ul * ul + vl * vl + wl * wl)
    Er = pr / (G - 1) + .5 * rr * (ur * ur + vr * vr + wr * wr)
    sl, sr = min(ul - cl, ur - cr), max(ul + cl, ur + cr)
    sm = (pr - pl + rl * ul * (sl - ul) - rr * ur * (sr - ur)) / (rl * (sl - ul) - rr * (sr - ur))
    if sm >= 0:
        f0, f1, f2, f3, f4 = rl * ul, rl * ul * ul + pl, rl * ul * vl, rl * ul * wl, (El + pl) * ul
        if sl < 0:
            k = rl * (sl - ul) / (sl - sm)
            f0 += sl * (k - rl); f1 += sl * (k * sm - rl * ul); f2 += sl * (k * vl - rl * vl); f3 += sl * (k * wl - rl * wl)
            f4 += sl * (k * (El / rl + (sm - ul) * (sm + pl / (rl * (sl - ul)))) - El)
    else:
        f0, f1, f2, f3, f4 = rr * ur, rr * ur * ur + pr, rr * ur * vr, rr * ur * wr, (Er + pr) * ur
        if sr > 0:
            k = rr * (sr - ur) / (sr - sm)
            f0 += sr * (k - rr); f1 += sr * (k * sm - rr * ur); f2 += sr * (k * vr - rr * vr); f3 += sr * (k * wr - rr * wr)
            f4 += sr * (k * (Er / rr + (sm - ur) * (sm + pr / (rr * (sr - ur)))) - Er)
    out[0] = f0; out[1] = f1; out[2] = f2; out[3] = f3; out[4] = f4


@njit(cache=True, fastmath=True)
def run(Q, steps, nu, phot, pcold, cfl, cf, heat):
    """Q[5, NR, NZ] = rho, rho ur, rho uz, rho r w (angular momentum), E; explicit steps towards the steady state"""
    dr, dz = 1.0 / NR, L / NZ
    W = np.zeros((5, NR + 4, NZ + 4))
    Fr = np.zeros((5, NR + 1, NZ)); Fz = np.zeros((5, NR, NZ + 1))
    l = np.zeros(5); r = np.zeros(5); f = np.zeros(5)
    flux = np.zeros(4); T = 0.0; acc = np.zeros((5, NR, NZ)); nacc = 0
    for n in range(steps):
        # ---- primitive variables, and the largest signal speed
        smax = 0.0
        for i in range(NR):
            ri = (i + .5) * dr
            for j in range(NZ):
                rho = max(Q[0, i, j], .02); u = Q[1, i, j] / rho; v = Q[2, i, j] / rho; w = Q[3, i, j] / rho / ri
                p = max((G - 1) * (Q[4, i, j] - .5 * rho * (u * u + v * v + w * w)), .01)
                W[0, i + 2, j + 2] = rho; W[1, i + 2, j + 2] = u; W[2, i + 2, j + 2] = v; W[3, i + 2, j + 2] = w; W[4, i + 2, j + 2] = p
                c = np.sqrt(G * p / rho); s = max((abs(u) + c) / dr, (abs(v) + c) / dz)
                if s > smax: smax = s
        dt = min(cfl / smax, .2 * dr * dr / max(nu * 1.6, 1e-9)); T += dt
        # ---- ghost cells
        for j in range(2, NZ + 2):
            for g in range(2):
                for q in range(5):
                    W[q, 1 - g, j] = W[q, 2 + g, j]; W[q, NR + 2 + g, j] = W[q, NR + 1 - g, j]
                W[1, 1 - g, j] *= -1; W[3, 1 - g, j] *= -1; W[1, NR + 2 + g, j] *= -1
        for i in range(2, NR + 2):
            rr = (i - 1.5) * dr
            for g in range(2):
                for q in range(5):
                    W[q, i, 1 - g] = W[q, i, 2 + g]; W[q, i, NZ + 2 + g] = W[q, i, NZ + 1 - g]
                if rr < RC: W[4, i, 1 - g] = pcold
                else: W[2, i, 1 - g] *= -1
                if rr > RH: W[4, i, NZ + 2 + g] = phot
                else: W[2, i, NZ + 2 + g] *= -1
        # ---- fluxes across the cylinders r = const
        for i in range(NR + 1):
            rf = i * dr
            for j in range(NZ):
                a = j + 2
                if i == 0:
                    for q in range(5): Fr[q, 0, j] = 0
                    continue
                zc = (j + .5) * dz
                if i == NR:
                    rho = W[0, NR + 1, a]; p = W[4, NR + 1, a]; v = W[2, NR + 1, a]; w = W[3, NR + 1, a]
                    if ZI[0] < zc < ZI[1]:                  # air is blown in: total temperature 1, nearly the speed of sound round the wall
                        x = (zc - ZI[0]) / (ZI[1] - ZI[0]); sh = 1.5 * (1 - (2 * x - 1) ** 2); Ti = 1 - .5 * VT * VT / CP; m = -MIN * sh; ui = m / (G * p / Ti)
                        Fr[0, i, j] = m; Fr[1, i, j] = m * ui + p; Fr[2, i, j] = 0; Fr[3, i, j] = m * VT; Fr[4, i, j] = m * (CP + .5 * ui * ui)
                    else:                                   # the wall: rough friction, no heat through it
                        V = np.sqrt(v * v + w * w); k = cf * .5 * rho * V
                        Fr[0, i, j] = 0; Fr[1, i, j] = p; Fr[2, i, j] = k * v; Fr[3, i, j] = k * w; Fr[4, i, j] = 0
                    continue
                for q in range(5):
                    A, B, C, D = W[q, i, a], W[q, i + 1, a], W[q, i + 2, a], W[q, i + 3, a]
                    l[q] = B + .5 * lim(B - A, C - B); r[q] = C - .5 * lim(C - B, D - C)
                hllc(l, r, f)
                # viscous part: every layer drags on its neighbour
                rb, tb = W[0, i + 1, a], W[0, i + 2, a]; mu = nu * .5 * (rb + tb); u1, u2 = W[1, i + 1, a], W[1, i + 2, a]; v1, v2 = W[2, i + 1, a], W[2, i + 2, a]; w1, w2 = W[3, i + 1, a], W[3, i + 2, a]
                r1, r2 = rf - .5 * dr, rf + .5 * dr
                trt = mu * rf * (w2 / r2 - w1 / r1) / dr
                trz = mu * ((v2 - v1) / dr + .25 * (W[1, i + 1, a + 1] - W[1, i + 1, a - 1] + W[1, i + 2, a + 1] - W[1, i + 2, a - 1]) / dz)
                trr = 2 * mu * (u2 - u1) / dr
                T1, T2 = G * W[4, i + 1, a] / rb, G * W[4, i + 2, a] / tb
                qr = -mu * CP / .9 * heat * (T2 - T1) / dr
                Fr[0, i, j] = f[0]; Fr[1, i, j] = f[1] - trr; Fr[2, i, j] = f[2] - trz; Fr[3, i, j] = f[3] - trt
                Fr[4, i, j] = f[4] - (.5 * (u1 + u2) * trr + .5 * (v1 + v2) * trz + .5 * (w1 + w2) * trt) + qr
        # ---- fluxes across the discs z = const
        for i in range(NR):
            b = i + 2; rr = (i + .5) * dr
            for j in range(NZ + 1):
                if (j == 0 and rr >= RC) or (j == NZ and rr <= RH):
                    k = 2 if j == 0 else NZ + 1; u, w = W[1, b, k], W[3, b, k]; V = np.sqrt(u * u + w * w); q_ = cf * .5 * W[0, b, k] * V * (-1 if j == 0 else 1)
                    Fz[0, i, j] = 0; Fz[1, i, j] = q_ * u; Fz[2, i, j] = W[4, b, k]; Fz[3, i, j] = q_ * w; Fz[4, i, j] = 0; continue
                for q0 in range(5):
                    q = 2 if q0 == 1 else 1 if q0 == 2 else q0
                    A, B, C, D = W[q, b, j], W[q, b, j + 1], W[q, b, j + 2], W[q, b, j + 3]
                    if j == 0: l[q0] = B; r[q0] = C
                    elif j == NZ: l[q0] = B; r[q0] = C
                    else: l[q0] = B + .5 * lim(B - A, C - B); r[q0] = C - .5 * lim(C - B, D - C)
                if j == 0 and l[1] > 0: l[1] = 0; r[1] = min(r[1], 0)
                if j == NZ and r[1] < 0: r[1] = 0; l[1] = max(l[1], 0)
                hllc(l, r, f)
                if j == 0 or j == NZ:
                    Fz[0, i, j] = f[0]; Fz[2, i, j] = f[1]; Fz[1, i, j] = f[2]; Fz[3, i, j] = f[3]; Fz[4, i, j] = f[4]; continue
                rb, tb = W[0, b, j + 1], W[0, b, j + 2]; mu = nu * .5 * (rb + tb); u1, u2 = W[1, b, j + 1], W[1, b, j + 2]; v1, v2 = W[2, b, j + 1], W[2, b, j + 2]; w1, w2 = W[3, b, j + 1], W[3, b, j + 2]
                tzt = mu * (w2 - w1) / dz; tzz = 2 * mu * (v2 - v1) / dz
                tzr = mu * ((u2 - u1) / dz + .25 * (W[2, b + 1, j + 1] - W[2, b - 1, j + 1] + W[2, b + 1, j + 2] - W[2, b - 1, j + 2]) / dr)
                T1, T2 = G * W[4, b, j + 1] / rb, G * W[4, b, j + 2] / tb
                Fz[0, i, j] = f[0]; Fz[2, i, j] = f[1] - tzz; Fz[1, i, j] = f[2] - tzr; Fz[3, i, j] = f[3] - tzt
                Fz[4, i, j] = f[4] - (.5 * (u1 + u2) * tzr + .5 * (v1 + v2) * tzz + .5 * (w1 + w2) * tzt) - mu * CP / .9 * heat * (T2 - T1) / dz
        # ---- update
        for i in range(NR):
            rc = (i + .5) * dr; ra, rb_ = i * dr, (i + 1) * dr; b = i + 2
            for j in range(NZ):
                a = j + 2; rho, u, w, p = W[0, b, a], W[1, b, a], W[3, b, a], W[4, b, a]
                Q[0, i, j] -= dt * ((rb_ * Fr[0, i + 1, j] - ra * Fr[0, i, j]) / (rc * dr) + (Fz[0, i, j + 1] - Fz[0, i, j]) / dz)
                Q[1, i, j] -= dt * ((rb_ * Fr[1, i + 1, j] - ra * Fr[1, i, j]) / (rc * dr) + (Fz[1, i, j + 1] - Fz[1, i, j]) / dz - (p + rho * w * w - 2 * nu * rho * u / rc) / rc)
                Q[2, i, j] -= dt * ((rb_ * Fr[2, i + 1, j] - ra * Fr[2, i, j]) / (rc * dr) + (Fz[2, i, j + 1] - Fz[2, i, j]) / dz)
                Q[3, i, j] -= dt * ((rb_ * rb_ * Fr[3, i + 1, j] - ra * ra * Fr[3, i, j]) / (rc * dr) + rc * (Fz[3, i, j + 1] - Fz[3, i, j]) / dz)
                Q[4, i, j] -= dt * ((rb_ * Fr[4, i + 1, j] - ra * Fr[4, i, j]) / (rc * dr) + (Fz[4, i, j + 1] - Fz[4, i, j]) / dz)
        if n >= steps // 2:
            for q in range(5):
                for i in range(NR):
                    for j in range(NZ): acc[q, i, j] += W[q, i + 2, j + 2]
            nacc += 1
            for i in range(NR):
                rc = (i + .5) * dr
                flux[0] -= Fz[0, i, 0] * rc; flux[1] -= Fz[4, i, 0] * rc; flux[2] += Fz[0, i, NZ] * rc; flux[3] += Fz[4, i, NZ] * rc
    return acc / max(nacc, 1), flux / max(nacc, 1) * dr * 2 * np.pi, T


def start():
    r = (np.arange(NR) + .5) / NR; Q = np.zeros((5, NR, NZ)); p = 1 / G * 1.1; Q[0] = 1.1; w = .5 * r[:, None]; Q[3] = 1.1 * r[:, None] * w; Q[4] = p / (G - 1) + .55 * w * w
    return Q


def solve(name, blocks=7, steps=14000):
    nu, ph = CASES[name]; Q = start(); pc = 1 / G; phot = ph * pc; OUT.mkdir(parents=True, exist_ok=True)
    for b in range(blocks):
        W, fl, T = run(Q, steps, nu, phot, pc, .42, .006, 1.0); mc, ec, mh, eh = fl; m_in = mc + mh
        Tc, Th = ec / mc / CP if mc > 1e-6 else 0, eh / mh / CP if mh > 1e-6 else 0
        print(f"{name} block {b}: T {T:.0f}  cold share {mc / m_in:.3f}  cold {294 * (Tc - 1):+.1f} K  hot {294 * (Th - 1):+.1f} K  balance {(ec + eh) / CP / m_in:.4f}", flush=True)
        np.savez(OUT / f"{name}.npz", W=W.astype(np.float32), Q=Q, flux=fl, L=L)
        if b < blocks - 2: phot *= 1 + .5 * (.78 - mc / m_in)      # steer the hot valve towards four parts cold, one part hot
    return


def report(name):
    d = np.load(OUT / f"{name}.npz"); W = d["W"]; mc, ec, mh, eh = d["flux"]; m = mc + mh
    r = (np.arange(NR) + .5) / NR; T0 = G * W[4] / W[0] + .5 * (W[1] ** 2 + W[2] ** 2 + W[3] ** 2) / CP
    print(name, f"cold share {mc / m:.3f}, cold stream {294 * (ec / mc / CP - 1):+.1f} K, hot stream {294 * (eh / mh / CP - 1):+.1f} K, mixed again {294 * ((ec + eh) / m / CP - 1):+.2f} K")
    for z in (1, 3, 5, 8):
        j = int(z / L * NZ); pick = [1, 6, 12, 18, 24, 30, 36, 42, 46]
        print(f"  z={z}: r   ", " ".join(f"{r[i]:6.2f}" for i in pick)); print("       swirl", " ".join(f"{W[3, i, j]:6.2f}" for i in pick)); print("       axial", " ".join(f"{W[2, i, j]:6.2f}" for i in pick))
        print("       T0-1 K", " ".join(f"{294 * (T0[i, j] - 1):5.0f} " for i in pick)); print("       T  K ", " ".join(f"{294 * (G * W[4, i, j] / W[0, i, j] - 1):5.0f} " for i in pick)); print("       p    ", " ".join(f"{G * W[4, i, j]:6.2f}" for i in pick))


if __name__ == "__main__":
    for n in sys.argv[2:]:
        solve(n) if sys.argv[1] == "run" else report(n)
