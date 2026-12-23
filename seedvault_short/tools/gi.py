"""
tools/gi.py -- baked bounced light for the interiors (tunnel, storage hall, genebank room).

Each set is a grid of solid voxels with an albedo; a path tracer (numba, 4 cores, a minute or so) measures the light that
reaches a grid of probes: the mean radiance (RGB) and its direction (L1), which the shaders read as two 3D textures
(scenes/3d/lib/gi.js). Lamps are sampled directly at every bounce, so the result is smooth.

    python3 -m tools.gi tunnel hall room      -> assets/gi/<name>.bin + .json
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
from numba import njit, prange

from tools import layout

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "gi"


@njit(cache=True, fastmath=True)
def _rng(s):
    s ^= (s << np.uint64(13)) & np.uint64(0xFFFFFFFFFFFFFFFF); s ^= s >> np.uint64(7); s ^= (s << np.uint64(17)) & np.uint64(0xFFFFFFFFFFFFFFFF)
    return s, (s >> np.uint64(11)) * (1.0 / 9007199254740992.0)


@njit(cache=True, fastmath=True)
def _trace(occ, ox, oy, oz, dx, dy, dz, tmax):
    """DDA through the voxels (unit = one voxel). -> (material, t, axis, sign); material 0 = nothing hit"""
    nx, ny, nz = occ.shape
    ix, iy, iz = int(np.floor(ox)), int(np.floor(oy)), int(np.floor(oz))
    sx, sy, sz = (1 if dx > 0 else -1), (1 if dy > 0 else -1), (1 if dz > 0 else -1)
    big = 1e9
    tdx = abs(1 / dx) if abs(dx) > 1e-9 else big; tdy = abs(1 / dy) if abs(dy) > 1e-9 else big; tdz = abs(1 / dz) if abs(dz) > 1e-9 else big
    tx = ((ix + (sx > 0)) - ox) / dx if abs(dx) > 1e-9 else big
    ty = ((iy + (sy > 0)) - oy) / dy if abs(dy) > 1e-9 else big
    tz = ((iz + (sz > 0)) - oz) / dz if abs(dz) > 1e-9 else big
    t = 0.0; ax = 0; sg = 0
    while True:
        if tx <= ty and tx <= tz: t = tx; tx += tdx; ix += sx; ax = 0; sg = -sx
        elif ty <= tz: t = ty; ty += tdy; iy += sy; ax = 1; sg = -sy
        else: t = tz; tz += tdz; iz += sz; ax = 2; sg = -sz
        if t > tmax: return 0, tmax, ax, sg
        if ix < 0 or iy < 0 or iz < 0 or ix >= nx or iy >= ny or iz >= nz: return 255, t, ax, sg
        m = occ[ix, iy, iz]
        if m: return m, t, ax, sg


@njit(cache=True, fastmath=True)
def _direct(occ, L, sun, px, py, pz, nx, ny, nz, s, vox, use_n):
    """light arriving at a point from every lamp (one random point each): irradiance / pi, or (use_n = 0) the raw vector"""
    r = np.zeros(3); v = np.zeros(3)
    for k in range(L.shape[0]):
        # lamp: centre, half extents (a box), rgb power density, facing (0 = all round, else the axis+1 it faces along, signed)
        s, a = _rng(s); s, b = _rng(s); s, c = _rng(s)
        qx = L[k, 0] + (2 * a - 1) * L[k, 3]; qy = L[k, 1] + (2 * b - 1) * L[k, 4]; qz = L[k, 2] + (2 * c - 1) * L[k, 5]
        dx, dy, dz = qx - px, qy - py, qz - pz; d2 = dx * dx + dy * dy + dz * dz + 0.02; d = np.sqrt(d2); dx /= d; dy /= d; dz /= d
        if d > L[k, 10]: continue
        cl = 1.0
        f = L[k, 9]
        if f != 0:
            w = (dx, dy, dz)[int(abs(f)) - 1] * (1 if f > 0 else -1); cl = max(0.0, -w)
        cn = dx * nx + dy * ny + dz * nz if use_n else 1.0
        if cn <= 0 or cl <= 0: continue
        m, t, _, _ = _trace(occ, px / vox, py / vox, pz / vox, dx, dy, dz, (d - 0.14) / vox)
        if m: continue
        g = cl * cn / d2
        for j in range(3):
            r[j] += L[k, 6 + j] * g
        v[0] += dx * g * L[k, 7]; v[1] += dy * g * L[k, 7]; v[2] += dz * g * L[k, 7]
    if sun[3] > 0:
        cn = sun[0] * nx + sun[1] * ny + sun[2] * nz if use_n else 1.0
        if cn > 0:
            m, t, _, _ = _trace(occ, px / vox, py / vox, pz / vox, sun[0], sun[1], sun[2], 1e6)
            if m == 255:
                for j in range(3): r[j] += sun[3 + j] * cn
                v[0] += sun[0] * sun[4]; v[1] += sun[1] * sun[4]; v[2] += sun[2] * sun[4]
    return r, v, s


@njit(cache=True, parallel=True, fastmath=True)
def _bake(occ, alb, L, sun, sky, org, step, dims, vox, nray, ndir, bounces):
    gx, gy, gz = dims
    out = np.zeros((gz, gy, gx, 6), np.float32); ok = np.zeros((gz, gy, gx), np.uint8)
    for iz in prange(gz):
        for iy in range(gy):
            for ix in range(gx):
                px, py, pz = org[0] + ix * step, org[1] + iy * step, org[2] + iz * step
                vx, vy, vz = int(px / vox), int(py / vox), int(pz / vox)
                if vx < 0 or vy < 0 or vz < 0 or vx >= occ.shape[0] or vy >= occ.shape[1] or vz >= occ.shape[2] or occ[vx, vy, vz]: continue
                ok[iz, iy, ix] = 1
                s = np.uint64((iz * 73856093) ^ (iy * 19349663) ^ (ix * 83492791) ^ 88172645463325252)
                for _ in range(4): s, u = _rng(s)
                A = np.zeros(3); B = np.zeros(3)
                for k in range(ndir):
                    r, v, s = _direct(occ, L, sun, px, py, pz, 0., 0., 0., s, vox, 0)
                    for j in range(3): A[j] += r[j] / (4 * ndir); B[j] += 3 * v[j] / (4 * ndir)
                for k in range(nray):
                    s, u = _rng(s); s, w = _rng(s)
                    c = 1 - 2 * (k + u) / nray; q = np.sqrt(max(0., 1 - c * c)); ph = 2.39996323 * k + 0.9 * w
                    d0, d1, d2 = q * np.cos(ph), c, q * np.sin(ph)
                    dx, dy, dz = d0, d1, d2; ox, oy, oz = px, py, pz
                    T0 = T1 = T2 = 1.0; R0 = R1 = R2 = 0.0
                    for b in range(bounces):
                        m, t, ax, sg = _trace(occ, ox / vox, oy / vox, oz / vox, dx, dy, dz, 1e6)
                        if m == 255 or m == 0:
                            up = max(0., dy) ** .5
                            R0 += T0 * sky[0] * (0.5 + 0.5 * up); R1 += T1 * sky[1] * (0.5 + 0.5 * up); R2 += T2 * sky[2] * (0.5 + 0.5 * up); break
                        t *= vox; ox += dx * t; oy += dy * t; oz += dz * t
                        n0, n1, n2 = (float(sg) if ax == 0 else 0.), (float(sg) if ax == 1 else 0.), (float(sg) if ax == 2 else 0.)
                        ox += n0 * vox * .02; oy += n1 * vox * .02; oz += n2 * vox * .02
                        T0 *= alb[m, 0]; T1 *= alb[m, 1]; T2 *= alb[m, 2]
                        r, v, s = _direct(occ, L, sun, ox, oy, oz, n0, n1, n2, s, vox, 1)
                        R0 += T0 * r[0]; R1 += T1 * r[1]; R2 += T2 * r[2]
                        s, e1 = _rng(s); s, e2 = _rng(s)
                        rr = np.sqrt(e1); a = 6.2831853 * e2; z = np.sqrt(1 - e1); x = rr * np.cos(a); y = rr * np.sin(a)
                        if ax == 0: dx, dy, dz = z * n0, x, y
                        elif ax == 1: dx, dy, dz = x, z * n1, y
                        else: dx, dy, dz = x, y, z * n2
                    A[0] += R0 / nray; A[1] += R1 / nray; A[2] += R2 / nray
                    lum = R1; B[0] += 3 * lum * d0 / nray; B[1] += 3 * lum * d1 / nray; B[2] += 3 * lum * d2 / nray
                out[iz, iy, ix, 0] = A[0]; out[iz, iy, ix, 1] = A[1]; out[iz, iy, ix, 2] = A[2]
                out[iz, iy, ix, 3] = B[0]; out[iz, iy, ix, 4] = B[1]; out[iz, iy, ix, 5] = B[2]
    return out, ok


def bake(name: str, nray=96, bounces=4):
    t0 = time.time()
    S = layout.voxels(name)
    occ, alb, L, vox, o = S["occ"], S["alb"], S["lamps"].copy(), S["vox"], np.array(S["origin"], float)
    step = S["step"]; size = np.array(occ.shape) * vox
    dims = tuple(int(np.ceil(s / step)) + 1 for s in size)
    L[:, :3] -= o
    out, ok = _bake(occ, alb, L, np.array(S.get("sun", [0, 1, 0, 0, 0, 0]), float), np.array(S.get("sky", [0, 0, 0]), float), np.zeros(3) + step * 0.0 + 1e-4, step, dims, vox, nray, 6, bounces)
    # spread light into the probes inside solids, so surfaces never read black
    from scipy.ndimage import uniform_filter, gaussian_filter
    w = ok.astype(np.float32); acc = out * w[..., None]
    fill, fw = acc.copy(), w.copy()
    for _ in range(3):
        a = np.stack([uniform_filter(fill[..., c], 3) for c in range(6)], -1); b = uniform_filter(fw, 3)
        new = a / np.maximum(b[..., None], 1e-6); hole = (fw == 0) & (b > 1e-6); fill[hole] = new[hole]; fw[hole] = 1
    # a light blur along the valid probes only removes the last of the noise
    num = np.stack([gaussian_filter(acc[..., c], 0.7) for c in range(6)], -1); den = gaussian_filter(w, 0.7)
    sm = num / np.maximum(den[..., None], 1e-6); fill[ok == 1] = sm[ok == 1]
    OUT.mkdir(parents=True, exist_ok=True)
    gz, gy, gx, _ = fill.shape
    a = np.zeros((2, gz, gy, gx, 4), np.float16); a[0, ..., :3] = fill[..., :3]; a[1, ..., :3] = fill[..., 3:]
    (OUT / f"{name}.bin").write_bytes(a.tobytes())
    (OUT / f"{name}.json").write_text(json.dumps({"dims": [gx, gy, gz], "origin": o.tolist(), "step": step}))
    print(f"  gi {name}: {gx}x{gy}x{gz} probes, mean {fill[ok == 1][:, 1].mean():.3f}, max {fill[..., 1].max():.2f}, {a.nbytes / 1e6:.1f} MB, {time.time() - t0:.0f} s")
    return fill, ok


if __name__ == "__main__":
    for n in sys.argv[1:] or ["tunnel", "hall", "room"]:
        bake(n)
