"""
tools/range.py -- the snow peaks behind the hill: the real Jungfrau range seen from the Lauterbrunnen valley (AWS Terrain Tiles).

    python3 -m tools.range      -> assets/range/range.bin (heights), range_n.webp (normal x, normal z, sun shadow), range.json

Scene frame: the pump is the origin, -z looks at bearing 147 degrees, 1 scene metre = 3 real ones, heights stretched 1.35 times.
"""

from __future__ import annotations

import json
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parents[1]
OUT, TILES = ROOT / "assets" / "range", ROOT / "renders" / "cache" / "tiles"
LAT, LON, BEAR, Z, SCALE, VE, BASE = 46.600, 7.905, 147.0, 12, 3.0, 1.35, 800.0
SUN = np.array([.72, .50, .42]); SUN = SUN / np.linalg.norm(SUN)


def txy(lon, lat): n = 2 ** Z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tile(a):
    x, y = a; p = TILES / f"{Z}_{x}_{y}.png"
    if not p.exists(): TILES.mkdir(parents=True, exist_ok=True); p.write_bytes(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png", timeout=60).read())
    h = np.asarray(Image.open(p).convert("RGB")).astype(np.float32); return h[..., 0] * 256 + h[..., 1] + h[..., 2] / 256 - 32768


@njit(parallel=True, fastmath=True)
def shade(H, cell, sx, sy, sz):
    h, w = H.shape; o = np.ones((h, w), np.float32)
    for j in prange(h):
        for i in range(w):
            m = 1.0
            for k in range(1, 260):
                d = k * 1.5; x = i + sx * d; y = j + sz * d
                if x < 0 or y < 0 or x >= w - 1 or y >= h - 1: break
                a = int(x); b = int(y); u = x - a; v = y - b
                t = (H[b, a] * (1 - u) + H[b, a + 1] * u) * (1 - v) + (H[b + 1, a] * (1 - u) + H[b + 1, a + 1] * u) * v
                m = min(m, (H[j, i] + sy * d * cell + 3 - t) / (d * cell * .05) * .5 + .5)
                if m <= 0: m = 0.0; break
            o[j, i] = max(m, 0)
    return o


def main():
    cx, cy = txy(LON, LAT); r = 2; x0, y0, k = int(cx) - r, int(cy) - r, 2 * r + 1
    with ThreadPoolExecutor(12) as ex: T = list(ex.map(tile, [(x0 + i % k, y0 + i // k) for i in range(k * k)]))
    M = np.block([[T[j * k + i] for i in range(k)] for j in range(k)]); px, py = (cx - x0) * 256, (cy - y0) * 256; mpp = 40075016.686 * math.cos(math.radians(LAT)) / 2 ** Z / 256
    b = math.radians(BEAR); fwd, rgt = np.array([math.sin(b), -math.cos(b)]), np.array([-math.sin(b - math.pi / 2), math.cos(b - math.pi / 2)])       # tile frame: x east, y south
    rgt = np.array([math.sin(b + math.pi / 2), -math.cos(b + math.pi / 2)])
    X0, X1, Z0, Z1 = -2300., 2300., -4100., -420.                                      # scene metres
    def grid(nx, nz):
        x = np.linspace(X0, X1, nx); z = np.linspace(Z0, Z1, nz); X, Zz = np.meshgrid(x, z); E = (X * rgt[0] - Zz * fwd[0]) * SCALE / mpp + px; S = (X * rgt[1] - Zz * fwd[1]) * SCALE / mpp + py
        return X, Zz, map_coordinates(gaussian_filter(M, .6), [S, E], order=3, mode="nearest")
    X, Zz, H = grid(1536, 1024); Y = (H - BASE) / SCALE * VE; cell = (X1 - X0) / 1535; cz = (Z1 - Z0) / 1023
    # rock detail the tiles are too coarse for: ridged noise that grows with slope
    rng = np.random.default_rng(4); det = 0
    for s, a in ((26, 16), (12, 8), (5, 4)): n = gaussian_filter(rng.standard_normal(Y.shape), s / 4); n /= n.std(); det = det + a * (1 - np.abs(n))
    gy, gx = np.gradient(gaussian_filter(Y, 2), cz, cell); sl = np.hypot(gx, gy); Y = Y + det * np.clip(sl - .45, 0, 1) * .8
    near = np.clip((Zz - Z1 + 260) / 260, 0, 1); Y = Y * (1 - near) + (-60) * near
    gy, gx = np.gradient(Y, cz, cell); q = np.sqrt(gx ** 2 + gy ** 2 + 1); sh = shade(Y.astype(np.float32), cell, float(SUN[0]), float(SUN[1]), float(SUN[2]))
    OUT.mkdir(parents=True, exist_ok=True); Image.fromarray(np.stack([(-gx / q * .5 + .5) * 255, (-gy / q * .5 + .5) * 255, gaussian_filter(sh, .7) * 255], 2).astype(np.uint8)).save(OUT / "range_n.webp", quality=95)
    nx, nz = 384, 256; g = map_coordinates(gaussian_filter(Y, 1.4), np.meshgrid(np.linspace(0, 1023, nz), np.linspace(0, 1535, nx), indexing="ij"), order=1); (OUT / "range.bin").write_bytes(g.astype(np.float32).tobytes())
    (OUT / "range.json").write_text(json.dumps(dict(nx=nx, nz=nz, x0=X0, x1=X1, z0=Z0, z1=Z1))); print(f"  range: heights {g.min():.0f} .. {g.max():.0f} m, steepest view {math.degrees(np.max(np.arctan2(Y, np.hypot(X, Zz)))):.0f} degrees up")


if __name__ == "__main__":
    main()
