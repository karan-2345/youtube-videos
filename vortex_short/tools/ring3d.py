"""
tools/ring3d.py -- how the ring comes apart: the same water in full 3D (nothing symmetric any more). It starts from the solved ring at
moment T_H with the faint unevenness every real ring has; waves grow round it by themselves (the instability Widnall described) until it
breaks up. Fourier pseudo-spectral Navier-Stokes in a box that travels with the ring, second-order in time.

    python3 -m tools.ring3d run            # solve (about 70 min; `run 200 16 3400` goes on from stored moment 200) -> renders/cache/break/u_*.npy
    python3 -m tools.ring3d dye N t0 t1    # the dyed body, carried from moment t0 to t1, in N pictures -> renders/cache/break/map/<i>.bin
    python3 -m tools.ring3d look           # slices of vorticity at a few moments
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np
from numba import njit, prange
from scipy.fft import irfftn, rfftn

ROOT = Path(__file__).resolve().parents[1]
RI, CA = ROOT / "renders" / "cache" / "ring", ROOT / "renders" / "cache" / "break"

M, L = 192, 3.4                          # grid and box (tube diameters)
K_H = 440                                # the stored moment of tools/ring2d it starts from
RE = 4200.0                              # a little livelier than the 2D run, so that it breaks up within the shot
DT, DT_S, T_END = 1 / 320, 1 / 20, 16.0     # 1/160 is stable only until the ring breaks up
MS = 128                                 # stored resolution of the velocity
KW = dict(workers=4, overwrite_x=True)


def start():
    """the axisymmetric ring on the 3D grid, its core bent by a few per cent"""
    info, tr = json.loads((RI / "info.json").read_text()), json.loads((RI / "track.json").read_text())
    a = np.load(RI / f"vel_{K_H // 40:03d}.npy", mmap_mode="r")[K_H % 40].astype(np.float64)
    h, z0, zc, rc = info["h"], info["z0"], tr["z"][K_H], tr["r"][K_H]
    x = (np.arange(M) + 0.5) / M * L - L / 2
    X, Y, Z = np.meshgrid(x, x, x, indexing="ij")
    R, ph = np.sqrt(X * X + Y * Y) + 1e-9, np.arctan2(Y, X)
    g = np.random.default_rng(5)
    bend, lift = np.zeros_like(R), np.zeros_like(R)
    for n, amp in ((1, .010), (2, .012), (3, .008), (5, .010), (6, .016), (7, .022), (8, .020), (9, .012), (11, .006)):
        p, q = g.uniform(0, 2 * np.pi, 2)
        bend += amp * np.cos(n * ph + p)
        lift += amp * np.cos(n * ph + q)
    near = np.exp(-(((R - rc) ** 2 + Z ** 2) / 0.35 ** 2))
    r, z = np.clip(R - bend * near, 0, 1.74), Z - lift * near + zc
    from scipy.ndimage import map_coordinates
    c = [(z - z0) / h, r / h]
    fade = 0.5 - 0.5 * np.cos(np.pi * np.clip((L / 2 - np.abs(Z)) / 0.35, 0, 1))          # calm water at the two ends of the box
    ur, uz = map_coordinates(a[..., 0], c, order=1) * fade, map_coordinates(a[..., 1], c, order=1) * fade
    s = np.clip((L / 2 - np.maximum(np.abs(X), np.abs(Y))) / 0.25, 0, 1)
    return [(ur * X / R * s).astype(np.float32), (ur * Y / R * s).astype(np.float32), (uz * s).astype(np.float32)]


def resume(s0: int):
    """the last stored moment, back on the fine grid"""
    w = json.loads((CA / "info.json").read_text())["rows"][s0][1]
    v = np.load(CA / f"u_{s0:04d}.npy").astype(np.float32) * 1e-4
    v[..., 2] += w
    out, m = [], MS // 2
    for c in range(3):
        f, g = rfftn(v[..., c], workers=4), np.zeros((M, M, M // 2 + 1), np.complex64)
        a = slice(0, m), slice(-m + 1, None)
        for p in a:
            for q in a:
                g[p, q, :m] = f[p, q, :m]
        # the stored grid's cells are centred half a coarse cell in, the fine grid's half a fine cell in: shift by the difference
        out.append(g * (M / MS) ** 3)
    return out, w


def run(s0: int = 0, t_end: float = T_END, re: float = RE) -> None:
    """s0 > 0: go on from that stored moment"""
    CA.mkdir(parents=True, exist_ok=True)
    k1 = np.fft.fftfreq(M, 1 / M) * 2 * np.pi / L
    kz = np.fft.rfftfreq(M, 1 / M) * 2 * np.pi / L
    kx, ky, kz = [q.astype(np.float32) for q in np.meshgrid(k1, k1, kz, indexing="ij", sparse=True)]
    k2 = kx * kx + ky * ky + kz * kz
    ik2 = 1 / np.where(k2 == 0, 1, k2)
    cut = 2 * np.pi / L * M / 3
    keep = (np.abs(kx) < cut) & (np.abs(ky) < cut) & (np.abs(kz) < cut)
    # the smallest eddies, finer than this grid, are drained at its edge (as in a large-eddy simulation)
    E = np.exp(-(k2 / re + 60.0 * (k2 / cut ** 2) ** 4) * DT).astype(np.float32)
    zz = ((np.arange(M) + 0.5) / M * L - L / 2).astype(np.float32)
    sponge = (3.0 * np.clip((np.abs(zz) - (L / 2 - 0.30)) / 0.30, 0, 1) ** 2)[None, None, :].astype(np.float32)

    def project(f):
        d = (kx * f[0] + ky * f[1] + kz * f[2]) * ik2
        return [f[0] - kx * d, f[1] - ky * d, f[2] - kz * d]

    N0, t0, W, log = None, time.time(), 0.40, []
    n, every = int(round(t_end / DT)), int(round(DT_S / DT))
    if s0:
        U, W = resume(s0)
        U, log = project([u * keep for u in U]), json.loads((CA / "info.json").read_text())["rows"][: s0 + 1]
    else:
        U = project([rfftn(u, workers=4) * keep for u in start()])
    first = s0 * every
    m = MS // 2
    for s in range(first, n + 1):
        u = [irfftn(f, s=(M, M, M), **KW) for f in [q.copy() for q in U]]
        wx = irfftn(1j * (ky * U[2] - kz * U[1]), s=(M, M, M), **KW)
        wy = irfftn(1j * (kz * U[0] - kx * U[2]), s=(M, M, M), **KW)
        wz = irfftn(1j * (kx * U[1] - ky * U[0]), s=(M, M, M), **KW)
        en = wx * wx + wy * wy + wz * wz
        if s % 16 == 0 or s < first + 2:
            q = en.sum((0, 1)) * (np.abs(zz) < 1.2)
            zc = float((q * zz).sum() / q.sum())
            # the box travels with the ring: its speed follows where the spin sits
            ens = float(en.mean())
            if s == first:
                zc0 = log[0][2] if log else zc
            W += 0.075 * (zc - zc0)
            zc_err = zc - zc0
        w_box = W + 1.2 * zc_err
        if s % every == 0 and (s > first or not s0):
            # stored coarser, as whole numbers (int16), in the travelling box's own frame
            v = []
            for f in U:
                g = np.zeros((MS, MS, m + 1), np.complex64)
                a = slice(0, m), slice(-m + 1, None)
                for p in a:
                    for q in a:
                        g[p, q, :m] = f[p, q, :m]
                v.append(irfftn(g, s=(MS, MS, MS), workers=4) * (MS / M) ** 3)
            v = np.stack(v, -1)
            v[..., 2] -= w_box
            np.save(CA / f"u_{s // every:04d}.npy", np.clip(v * 10000, -32000, 32000).astype(np.int16))
            log.append([s * DT, w_box, zc, ens, float(np.sqrt(en.max()))])
            (CA / "info.json").write_text(json.dumps({"rows": log, "dt": DT_S, "L": L, "ms": MS, "k_h": K_H}))
            if s % (every * 10) == 0:
                print(f"  t={s * DT:5.2f}  box speed {w_box:.3f}  drift {zc:+.3f}  enstrophy {ens:.3f}  peak vorticity {np.sqrt(en.max()):.1f}  ({time.time() - t0:.0f} s)", flush=True)
        vz = u[2] - w_box
        F = [u[1] * wz - vz * wy - sponge * u[0], vz * wx - u[0] * wz - sponge * u[1], u[0] * wy - u[1] * wx - sponge * u[2]]
        N = project([rfftn(f, **KW) * keep for f in F])
        if N0 is None:
            U = [(a + DT * b) * E for a, b in zip(U, N)]
        else:
            U = [(a + DT * (1.5 * b - 0.5 * c * E)) * E for a, b, c in zip(U, N, N0)]
        N0 = N
        assert np.isfinite(U[0].flat[1]), "blew up"


@njit(fastmath=True, inline="always")
def tri(V, k, x, y, z, s):
    """trilinear velocity, periodic; s = cells per unit; the box is centred on 0; cell centres at (i + .5)"""
    n = V.shape[1]
    a, b, c = (x * s + n / 2 - 0.5), (y * s + n / 2 - 0.5), (z * s + n / 2 - 0.5)
    i, j, l = int(np.floor(a)), int(np.floor(b)), int(np.floor(c))
    a, b, c = a - i, b - j, c - l
    i0, j0, l0 = i % n, j % n, l % n
    i1, j1, l1 = (i0 + 1) % n, (j0 + 1) % n, (l0 + 1) % n
    w000, w001, w010, w011 = (1 - a) * (1 - b) * (1 - c), (1 - a) * (1 - b) * c, (1 - a) * b * (1 - c), (1 - a) * b * c
    w100, w101, w110, w111 = a * (1 - b) * (1 - c), a * (1 - b) * c, a * b * (1 - c), a * b * c
    o0 = o1 = o2 = 0.0
    p, q, r, t = V[k, i0, j0, l0], V[k, i0, j0, l1], V[k, i0, j1, l0], V[k, i0, j1, l1]
    e, f, g, h = V[k, i1, j0, l0], V[k, i1, j0, l1], V[k, i1, j1, l0], V[k, i1, j1, l1]
    o0 = w000 * p[0] + w001 * q[0] + w010 * r[0] + w011 * t[0] + w100 * e[0] + w101 * f[0] + w110 * g[0] + w111 * h[0]
    o1 = w000 * p[1] + w001 * q[1] + w010 * r[1] + w011 * t[1] + w100 * e[1] + w101 * f[1] + w110 * g[1] + w111 * h[1]
    o2 = w000 * p[2] + w001 * q[2] + w010 * r[2] + w011 * t[2] + w100 * e[2] + w101 * f[2] + w110 * g[2] + w111 * h[2]
    return o0 * 1e-4, o1 * 1e-4, o2 * 1e-4


BOX = 3.0


ND = 256                                 # resolution of the dye


@njit(parallel=True, fastmath=True, cache=True)
def carry3(V, k, f, D, reach, box, L, dt):
    """the dye D of moment 0 (an n^3 grid, two colours), carried by the flow to moment k + f: every cell is traced back and reads D through a
    cubic. reach = where any dye can be by now (coarse cells that can't are skipped)."""
    n = D.shape[0]
    out = np.zeros_like(D)
    s, m8 = V.shape[1] / L, n // 8
    for i in prange(n):
        for j in range(n):
            for l in range(n):
                if not reach[i // 8, j // 8, l // 8]:
                    continue
                x, y, z = (l + 0.5) / n * box - box / 2, (j + 0.5) / n * box - box / 2, (i + 0.5) / n * box - box / 2       # i = the axis
                m, h = k, f * dt
                for step in range(k + 1):
                    if h > 0:
                        a = min(m + 1, V.shape[0] - 1)
                        u, v, w = tri(V, a, x, y, z, s)
                        u, v, w = tri(V, a, x - 0.5 * h * u, y - 0.5 * h * v, z - 0.5 * h * w, s)
                        u2, v2, w2 = tri(V, m, x - 0.5 * h * u, y - 0.5 * h * v, z - 0.5 * h * w, s)
                        q = 1 - 0.5 * h / dt if step == 0 else 0.5
                        u, v, w = u * (1 - q) + u2 * q, v * (1 - q) + v2 * q, w * (1 - q) + w2 * q
                        x, y, z = x - h * u, y - h * v, z - h * w
                    m, h = m - 1, dt
                a, b, c = (x / box + 0.5) * n - 0.5, (y / box + 0.5) * n - 0.5, (z / box + 0.5) * n - 0.5
                a0, b0, c0 = int(np.floor(a)), int(np.floor(b)), int(np.floor(c))
                if a0 < 1 or b0 < 1 or c0 < 1 or a0 > n - 3 or b0 > n - 3 or c0 > n - 3:
                    continue
                a, b, c = a - a0, b - b0, c - c0
                wa = (((-.5 * a + 1) * a - .5) * a, (1.5 * a - 2.5) * a * a + 1, ((-1.5 * a + 2) * a + .5) * a, (.5 * a - .5) * a * a)
                wb = (((-.5 * b + 1) * b - .5) * b, (1.5 * b - 2.5) * b * b + 1, ((-1.5 * b + 2) * b + .5) * b, (.5 * b - .5) * b * b)
                wc = (((-.5 * c + 1) * c - .5) * c, (1.5 * c - 2.5) * c * c + 1, ((-1.5 * c + 2) * c + .5) * c, (.5 * c - .5) * c * c)
                p0 = p1 = 0.0
                lo0 = lo1 = 9.0
                hi0 = hi1 = 0.0
                for q in range(4):
                    for r in range(4):
                        e0 = e1 = 0.0
                        for t in range(4):
                            d0, d1 = D[c0 - 1 + q, b0 - 1 + r, a0 - 1 + t, 0], D[c0 - 1 + q, b0 - 1 + r, a0 - 1 + t, 1]
                            e0 += d0 * wa[t]
                            e1 += d1 * wa[t]
                            if 0 < q < 3 and 0 < r < 3 and 0 < t < 3:
                                lo0, hi0, lo1, hi1 = min(lo0, d0), max(hi0, d0), min(lo1, d1), max(hi1, d1)
                        p0 += e0 * wb[r] * wc[q]
                        p1 += e1 * wb[r] * wc[q]
                out[i, j, l, 0], out[i, j, l, 1] = min(max(p0, lo0), hi0), min(max(p1, lo1), hi1)          # no over- or undershoot
    return out


def dye(n: int, t0: float, t1: float, inner: float = .35) -> None:
    """The breakup as the camera sees it: at moment t0 the body of water that travels along is dyed (crimson, with white bands across it), and
    the flow carries that dye to moment t1. The grid is only read anew once per unit of time, so the dye hardly smears. n pictures."""
    from scipy.ndimage import binary_dilation
    info = json.loads((CA / "info.json").read_text())
    dt, L = info["dt"], info["L"]
    k0, k1 = int(round(t0 / dt)), int(np.ceil(t1 / dt)) + 1
    V = np.stack([np.load(CA / f"u_{k:04d}.npy") for k in range(k0, k1 + 1)])
    v = V[0].astype(np.float32) * 1e-4
    h = L / v.shape[0]
    d = lambda c, a: (np.roll(v[..., c], -1, a) - np.roll(v[..., c], 1, a)) / 2 / h
    w = (d(2, 1) - d(1, 2)) ** 2 + (d(0, 2) - d(2, 0)) ** 2 + (d(1, 0) - d(0, 1)) ** 2
    x = (np.arange(len(v)) + .5) * h - L / 2
    w = w ** 1.5 * (np.abs(x)[None, None] < .45) * (np.abs(np.hypot(x[:, None], x[None]) - .7) < .35)[..., None]
    # the core at every bearing (it already waves a little): the dyed body follows it
    ph, R = np.arctan2(x[None], x[:, None]), np.hypot(x[:, None], x[None])
    nb = 48
    b = np.floor((ph / (2 * np.pi) + .5) * nb).astype(int) % nb
    ww = np.stack([w[b == q].sum() for q in range(nb)])
    rc = np.stack([(w[b == q] * R[b == q][:, None]).sum() for q in range(nb)]) / ww
    zc = np.stack([(w[b == q] * x[None]).sum() for q in range(nb)]) / ww
    from scipy.ndimage import gaussian_filter1d
    rc, zc = (gaussian_filter1d(q, 1.0, mode="wrap") for q in (rc, zc))
    print(f"  the ring at {t0}: core radius {rc.mean():.3f} +- {rc.std():.3f}, height {zc.mean():+.3f} +- {zc.std():.3f}", flush=True)
    g = (np.arange(ND) + .5) / ND * BOX - BOX / 2
    Z, Y, X = np.meshgrid(g, g, g, indexing="ij", sparse=True)
    P, Rr = np.arctan2(Y, X), np.hypot(X, Y)
    u = ((P / (2 * np.pi) + .5) * nb - .5) % nb
    lerp = lambda q: q[np.floor(u).astype(int)] * (1 - u % 1) + q[(np.floor(u).astype(int) + 1) % nb] * (u % 1)
    # the body lies along the ring's own streamlines (the mean flow round the core, seen from the moving ring), so it keeps its shape until
    # the waves bend it: a plain round tube would spread into the hole within one turn
    nr = 150
    ri = np.minimum((R / h - .5).astype(int), nr - 1)
    cnt = np.bincount(ri.ravel(), minlength=nr)[:, None]
    uz = np.stack([np.bincount(ri.ravel(), v[:, :, k, 2].ravel(), nr) for k in range(v.shape[2])], 1) / np.maximum(cnt, 1)
    rr = (np.arange(nr) + 1.0) * h
    psi = np.cumsum(uz * rr[:, None] * h, 0)
    kr, kz = np.unravel_index(np.argmax(np.where((np.abs(x) < .4)[None] & (rr < 1.1)[:, None], psi, -9)), psi.shape)
    psi = psi / psi[kr, kz]
    from scipy.ndimage import map_coordinates
    at = lambda r, z: map_coordinates(psi, [r / h - 1.0, (z + L / 2) / h - .5], order=1, mode="nearest")
    lev = float(at(np.array([inner]), np.array([x[kz]]))[0])
    sl = at(np.linspace(.05, 1.4, 271), np.full(271, x[kz]))
    print(f"  dyed body: streamline {lev:.2f} of the peak, from r = {inner} to {np.linspace(.05, 1.4, 271)[sl > lev].max():.2f}, core at {rr[kr]:.2f}", flush=True)
    dr, dz = Rr - lerp(rc), Z - lerp(zc)
    sh = np.broadcast_shapes(dr.shape, dz.shape)
    q = at((dr + rc.mean()).clip(0) + np.zeros(sh), dz + zc.mean() + np.zeros(sh)).astype(np.float32)
    q = np.where(Rr > 1.5, -1, (q - lev) / (1 - lev))                      # 0 at the body's skin, 1 at its core
    ss = lambda a, b, q: (lambda y: y * y * (3 - 2 * y))(np.clip((q - a) / (b - a), 0, 1))
    dc, th = np.hypot(dr, dz), np.arctan2(dz, dr)
    rg = np.random.default_rng(4)

    def threads(m, sth, seed):                                    # soft streaks: fine round the ring, long along the turning
        f = np.random.default_rng(seed).standard_normal((m, 64, 24))
        f = gaussian_filter1d(gaussian_filter1d(gaussian_filter1d(f, 1.1, 0, mode="wrap"), sth, 1, mode="wrap"), 1.6, 2)
        f = (f - f.mean()) / f.std()
        return map_coordinates(f, [(P / (2 * np.pi) % 1) * m + np.zeros(sh), (th / (2 * np.pi) % 1) * 64 + np.zeros(sh), np.clip(dc * 46, 0, 23)], order=1, mode="grid-wrap").astype(np.float32)
    n1, n2 = threads(170, 9, 1), threads(340, 8, 2)
    skin = ss(-.16, .55, q + .06 * n1)
    body = skin * (.55 + .7 * ss(.1, .9, q)) * (.42 + 1.25 * ss(-1.0, 1.0, n1)) / 1.7
    wt = ss(.75, 1.9, .55 * n1 + .85 * n2) * ss(.12, .40, q)                # pale threads, just under the skin
    D = np.stack([body * (1 - .8 * wt), skin * wt], -1).astype(np.float32)
    out = CA / "map"
    out.mkdir(exist_ok=True)
    ts, stage, s0, tic = [t0 + (t1 - t0) * i / (n - 1) for i in range(n)], D, 0, time.time()
    every = int(round(1.0 / dt))
    for i, t in enumerate(ts):
        q = (t - t0) / dt
        while q - s0 > every:                                      # read the grid anew
            stage = carry3(V[s0:], every, 0.0, stage, reach(stage, 5), BOX, L, dt)
            s0 += every
        k = int(q - s0)
        A = carry3(V[s0:], k, q - s0 - k, stage, reach(stage, 5), BOX, L, dt) if q > s0 else stage
        f = out / f"{i:04d}.bin"
        (np.clip(A, 0, 1) * 255).round().astype(np.uint8).tofile(f.with_suffix(".tmp"))
        f.with_suffix(".tmp").rename(f)
        if i % 20 == 0:
            print(f"  breakup {i}/{n}  dye left {A[..., 0].sum() / D[..., 0].sum():.3f}  ({time.time() - tic:.0f} s)", flush=True)
    (CA / "maps.json").write_text(json.dumps({"n": n, "mx": ND, "box": BOX, "t0": t0, "t1": t1, "k_h": K_H, "rc": round(float(rc.mean()), 4), "zc": round(float(zc.mean()), 4)}))
    print("  breakup: done", flush=True)


def reach(D, grow):
    from scipy.ndimage import binary_dilation
    n = D.shape[0] // 8
    m = D.max(-1).reshape(n, 8, n, 8, n, 8).max((1, 3, 5)) > .002
    return binary_dilation(m, iterations=grow)


def look(*ts) -> None:
    """the strength of the spin, seen from the front (brightest along each line of sight) and from the side"""
    from PIL import Image
    info, ims = json.loads((CA / "info.json").read_text()), []
    for t in ts:
        v = np.load(CA / f"u_{int(round(float(t) / info['dt'])):04d}.npy").astype(np.float32) * 1e-4
        h = info["L"] / v.shape[0]
        d = lambda c, a: (np.roll(v[..., c], -1, a) - np.roll(v[..., c], 1, a)) / 2 / h
        w = np.sqrt((d(2, 1) - d(1, 2)) ** 2 + (d(0, 2) - d(2, 0)) ** 2 + (d(1, 0) - d(0, 1)) ** 2)
        ims.append(np.concatenate([w.max(2), w.max(1).T[::-1]], 0))
    x = np.clip(np.concatenate(ims, 1) / 14, 0, 1) ** 0.7
    Image.fromarray((x * 255).astype(np.uint8)).resize((x.shape[1] * 2, x.shape[0] * 2)).save(ROOT / "renders/stills/break.png")


if __name__ == "__main__":
    a = sys.argv[1:]
    look(*a[1:]) if a[0] == "look" else run(*[int(a[1]), float(a[2]), float(a[3])] if len(a) > 3 else []) if a[0] == "run" else dye(int(a[1]), float(a[2]), float(a[3]))
