"""
tools/relief.py -- the real mountain (Platafjellet, Svalbard) and the fjord in front of it, from AWS Terrain Tiles.

    python3 -m tools.relief            -> assets/relief/{near,far}_{a,b,c,d}.png, mesh.bin, profile.bin, meta.json
    python3 -m tools.relief mesh       (the mesh and the profile only)

World frame of the scene: the vault's door is the origin, x = west, z = north, y = up (metres). Heights are stretched
VE times, holes in the data are filled, and the slope right over the vault is built up so the shortened tunnel lies
under about 40 m of rock, as the real halls do. Per map: a = normal x, normal z, snow; b, c, d = the height of the horizon
in eight directions (so the shader can cast the mountain's shadow for any sun) and the open sky.
"""

from __future__ import annotations

import io
import json
import math
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, median_filter, binary_dilation, binary_fill_holes, distance_transform_edt, label

ROOT = Path(__file__).resolve().parents[1]
TILES, OUT = ROOT / "renders" / "cache" / "tiles", ROOT / "assets" / "relief"
LON, LAT, VE, FLOOR = 15.4914, 78.2381, 1.35, 113.0


def txy(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tile(a):
    z, x, y = a; p = TILES / f"{z}_{x}_{y}.png"
    if not p.exists():
        TILES.mkdir(parents=True, exist_ok=True)
        p.write_bytes(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=60).read())
    h = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
    return h[..., 0] * 256 + h[..., 1] + h[..., 2] / 256 - 32768


def mosaic(z, r):
    cx, cy = txy(LON, LAT, z); x0, y0, k = int(cx) - r, int(cy) - r, 2 * r + 1
    with ThreadPoolExecutor(16) as ex: T = list(ex.map(tile, [(z, x0 + i % k, y0 + i // k) for i in range(k * k)]))
    H = np.block([[T[j * k + i] for i in range(k)] for j in range(k)])
    return H, (cx - x0) * 256, (cy - y0) * 256, 40075016.686 * math.cos(math.radians(LAT)) / 2 ** z / 256


def repair(H, mpp):
    """the tiles hold a few plugs (a different survey, 100 m off): find them against a wide median, then fill from the rim"""
    H = np.maximum(H, -5); q = max(1, int(round(24 / mpp))); small = H[::q, ::q]
    med = median_filter(small, max(3, int(900 / (mpp * q)) | 1)); dif = abs(small - gaussian_filter(med, 1.0))
    gy, gx = np.gradient(gaussian_filter(H, 1.0), mpp); cliff = (np.hypot(gx, gy) > 2.6)[::q, ::q]          # no slope here is steeper than 69 degrees
    lab, n = label(binary_dilation(cliff, iterations=2)); keep = np.zeros(n + 1, bool); cnt = np.bincount(lab.ravel(), minlength=n + 1)
    seed = binary_dilation(cliff, iterations=2); inside = binary_fill_holes(binary_dilation(seed, iterations=3)); bad = binary_dilation(inside & (binary_dilation(cliff, iterations=14)), iterations=2)
    print(f"  repair at {mpp:.1f} m/px: {bad.mean() * 100:.2f}% of the tiles filled")
    F = small.copy(); W = ~bad; idx = distance_transform_edt(bad, return_distances=False, return_indices=True); F = F[tuple(idx)]          # nearest good value, then relax to a smooth sheet
    for s_ in (24, 12, 6, 3, 2, 1): 
        for _ in range(60): G = gaussian_filter(F, s_); F = np.where(bad, G, small)
    big = np.stack(np.meshgrid(np.arange(H.shape[0]) / q, np.arange(H.shape[1]) / q, indexing="ij")); up = map_coordinates(F, big, order=1, mode="nearest"); m = np.clip(gaussian_filter(map_coordinates(bad.astype(np.float32), big, order=1, mode="nearest"), 1.5) * 1.6, 0, 1)
    F = H * (1 - m) + up * m
    low = gaussian_filter(F, 60 / mpp); k = np.clip((F - 25) / 50, 0, 1)
    F = F * k + low * (1 - k)
    return gaussian_filter(F, max(0.6, 7 / mpp))


def noise(x, z, s, seed):
    r = np.random.default_rng(seed); g = r.random((256, 256)); return map_coordinates(g, [(z / s) % 256, (x / s) % 256], order=3, mode="grid-wrap", prefilter=False)


def fbm(x, z, s, o, seed): return sum(noise(x, z, s / 2 ** i, seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o)) - .5


SRC = {}
def height(x, z):
    """metres above the vault's floor at world x (west), z (north)"""
    if not SRC:
        for zz, r in ((13, 3), (10, 3)):
            f = TILES.parent / f"dem{zz}.npz"
            if not f.exists(): H, px, py, mpp = mosaic(zz, r); np.savez(f, H=repair(H, mpp).astype(np.float32), p=np.array([px, py, mpp]))
            q = np.load(f); SRC[zz] = (q["H"], *map(float, q["p"]))
    def smp(zz):
        H, px, py, mpp = SRC[zz]; X, Y = px - x / mpp, py - z / mpp; return map_coordinates(H, [Y, X], order=1, mode="nearest"), np.minimum(np.minimum(X, H.shape[1] - X), np.minimum(Y, H.shape[0] - Y)) * mpp
    a, ea = smp(13); b, _ = smp(10); k = np.clip(ea / 500, 0, 1); k = k * k * (3 - 2 * k); h = np.maximum(a * k + b * (1 - k), 0.0)
    y = (h - FLOOR) * VE
    d = -z; sm = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
    # the built-up slope over the vault, and a level apron in front of the door
    side = np.exp(-(x / 330.) ** 2)
    y = y + 27 * sm((d + 4) / 96) * (1 - sm((d - 160) / 620)) * side
    r = np.hypot(x, z)
    # weathering: gullies down the slope, ledges of harder rock, small drifts
    gz, gx = (map_coordinates(np.gradient(SRC[13][0], SRC[13][3])[i], [SRC[13][2] - z / SRC[13][3], SRC[13][1] - x / SRC[13][3]], order=1, mode="nearest") for i in (0, 1))
    steep = sm((np.hypot(gx, gz) - .22) / .5) * sm((r - 90) / 250) * k
    g1 = noise(x + 40 * fbm(x, z, 160, 2, 5), z * .22, 52, 11) * .6 + noise(x, z * .3, 21, 12) * .4
    y = y - steep * 26 * np.maximum(0, g1 - .42)
    for st, am, sd in ((31.0, .34, 21), (12.5, .30, 81)):                          # ledges: uneven beds that come and go along the slope
        q = y / st + 1.1 * fbm(x, z, 420, 4, sd) + .8 * noise(y, y * 0, 90, sd + 7); f = q - np.floor(q); y = y + steep * st * am * (sm(f / .7) - f) * np.clip(2.4 * noise(x, z, 170, sd + 9) - .55, 0, 1)
    y = y + steep * 9 * fbm(x, z, 70, 4, 91)
    y = y + fbm(x, z, 46, 4, 31) * (1.6 + 5 * sm((r - 60) / 500)) * sm((r - 9) / 40) * (y > -146)
    ap = 1 - sm((np.hypot(x / 9., (z - 6) / 13.) - .55) / 1.3)
    y = y * (1 - ap) + ap * np.where(z > 5, -.55 - .08 * np.maximum(0, z - 9), -.55 + np.maximum(0, -z - 1) * .42)
    sea = -FLOOR * VE
    return np.maximum(y, sea), steep


@njit(parallel=True, fastmath=True, cache=True)
def horizon(H, step, nd, maxd):
    h, w = H.shape; out = np.zeros((nd, h, w), np.float32)
    for k in prange(nd):
        a = 2 * np.pi * k / nd; dx, dz = np.cos(a), np.sin(a)
        for j in range(h):
            for i in range(w):
                best = 0.0; d = 1.5; y0 = H[j, i] + .4
                while d < maxd:
                    x, z = i + dx * d, j + dz * d
                    if x < 0 or z < 0 or x >= w - 1 or z >= h - 1: break
                    ix, iz = int(x), int(z); fx, fz = x - ix, z - iz
                    y = (H[iz, ix] * (1 - fx) + H[iz, ix + 1] * fx) * (1 - fz) + (H[iz + 1, ix] * (1 - fx) + H[iz + 1, ix + 1] * fx) * fz
                    t = (y - y0) / (d * step)
                    if t > best: best = t
                    d *= 1.07; d += .35
                out[k, j, i] = np.arctan(best)
    return out


def maps(name, x0, x1, z0, z1, n):
    """rows follow +z, columns +x"""
    xs = x0 + (np.arange(n) + .5) * (x1 - x0) / n; zs = z0 + (np.arange(n) + .5) * (z1 - z0) / n; X, Z = np.meshgrid(xs, zs)
    H, steep = height(X, Z); st = (x1 - x0) / n
    gz, gx = np.gradient(H, st); nn = np.sqrt(1 + gx ** 2 + gz ** 2)
    lap = gaussian_filter(H, 14 / st + 1) - H                                    # hollows keep their snow, edges lose it
    slope = np.degrees(np.arctan(np.hypot(gx, gz))); snow = 1 / (1 + np.exp((slope - 29 - 2.2 * np.clip(lap, -4, 4) - 16 * fbm(X, Z, 34 * max(1, st / 3), 4, 61)) / 3.2))
    hz = horizon(H.astype(np.float32), st, 8, 900)
    sky = 1 - np.mean(np.sin(hz) ** 1.0, 0)
    U = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8); e = lambda a: np.clip(a / (np.pi / 3), 0, 1)
    OUT.mkdir(parents=True, exist_ok=True); sv = lambda k, *c: Image.fromarray(np.stack([U(v) for v in c], -1)).save(OUT / f"{name}_{k}.png", optimize=True)
    sv("a", -gx / nn * .5 + .5, -gz / nn * .5 + .5, snow); sv("b", *(e(hz[i]) for i in range(3))); sv("c", *(e(hz[i]) for i in range(3, 6))); sv("d", e(hz[6]), e(hz[7]), sky)
    print(f"  {name}: {n} px, {st:.1f} m/px, heights {H.min():.0f}..{H.max():.0f} m")
    return {"x0": x0, "x1": x1, "z0": z0, "z1": z1}


def main():
    height(np.zeros(1), np.zeros(1))
    boxes = {"near": (-1900, 1900, -2900, 900), "far": (-21000, 21000, -21000, 21000)}
    m = {k: (maps(k, *b, 1536) if "mesh" not in sys.argv else dict(zip(("x0", "x1", "z0", "z1"), b))) for k, b in boxes.items()}
    # the mesh: rings round the door, closer together near it
    na, rs = 840, [0.0]; r = 1.2
    while r < 29000: rs.append(r); r *= 1.0235 if r < 2500 else 1.05
    rs = np.array(rs); a = np.arange(na) / na * 2 * np.pi; R, A = np.meshgrid(rs, a, indexing="ij"); X, Z = np.cos(A) * R, np.sin(A) * R
    H, _ = height(X, Z); m |= {"na": na, "rs": [round(float(v), 3) for v in rs], "sea": -FLOOR * VE, "ve": VE}
    zz = np.arange(-260, 40, .25); prof, _ = height(np.zeros_like(zz), zz); m |= {"pz0": -260, "pstep": .25, "pn": len(zz)}; (OUT / "profile.bin").write_bytes(prof.astype(np.float32).tobytes())   # the ground line over the tunnel
    (OUT / "mesh.bin").write_bytes(H.astype(np.float32).tobytes()); (OUT / "meta.json").write_text(json.dumps(m)); print(f"  mesh: {len(rs)} rings x {na}")


if __name__ == "__main__":
    main()
