"""
tools/etna.py -- the real summit of Mount Etna (AWS Terrain Tiles, no key needed), for the shot with the volcanic ring.

    python3 -m tools.etna     -> assets/etna/height.bin (float32, N x N, metres above the summit's lowest rim), etna.json, etna.png (a look)
"""
from __future__ import annotations

import json
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parents[1]
TILES, OUT = ROOT / "renders" / "cache" / "tiles", ROOT / "assets" / "etna"
LAT, LON, Z = 37.7510, 14.9950, 13              # the summit craters
SIDE, N = 9000.0, 768                           # metres, samples


def txy(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tile(a):
    z, x, y = a
    p = TILES / f"{z}_{x}_{y}.png"
    if not p.exists():
        TILES.mkdir(parents=True, exist_ok=True)
        p.write_bytes(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=60).read())
    h = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
    return h[..., 0] * 256 + h[..., 1] + h[..., 2] / 256 - 32768


def main():
    cx, cy = txy(LON, LAT, Z)
    r = 2
    x0, y0, k = int(cx) - r, int(cy) - r, 2 * r + 1
    with ThreadPoolExecutor(12) as ex:
        T = list(ex.map(tile, [(Z, x0 + i % k, y0 + i // k) for i in range(k * k)]))
    H = np.block([[T[j * k + i] for i in range(k)] for j in range(k)])
    mpp = 40075016.686 * math.cos(math.radians(LAT)) / 2 ** Z / 256
    H = gaussian_filter(H, 1.0)
    g = (np.arange(N) / (N - 1) - 0.5) * SIDE / mpp
    Y, X = np.meshgrid(g + (cy - y0) * 256, g + (cx - x0) * 256, indexing="ij")
    h = map_coordinates(H, [Y, X], order=3, mode="nearest").astype(np.float32)
    print(f"  {mpp:.1f} m a pixel, heights {h.min():.0f} to {h.max():.0f} m")
    OUT.mkdir(parents=True, exist_ok=True)
    h.astype(np.float32).tofile(OUT / "height.bin")
    (OUT / "etna.json").write_text(json.dumps({"n": N, "side": SIDE, "top": float(h.max()), "source": "AWS Terrain Tiles (terrarium), z14, 37.751 N 14.995 E"}))
    gy, gx = np.gradient(h, SIDE / (N - 1))
    s = np.clip(0.5 + 0.7 * (gx - gy) / np.sqrt(1 + gx * gx + gy * gy), 0, 1)
    Image.fromarray((s * 255).astype(np.uint8)).save(ROOT / "renders" / "stills" / "etna.png")
    c = h[N // 2 - 90:N // 2 + 90, N // 2 - 90:N // 2 + 90]
    j, i = np.unravel_index(np.argmax(c), c.shape)
    print("  highest point at", (i - 90) * SIDE / (N - 1), (j - 90) * SIDE / (N - 1))


if __name__ == "__main__":
    main()
