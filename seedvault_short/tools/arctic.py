"""
tools/arctic.py -- the top of the world as two maps, from AWS Terrain Tiles (real heights, relief shaded here).

    python3 -m tools.arctic      -> assets/arctic/{polar,svalbard}.jpg, meta.json

Azimuthal equidistant maps: `polar` is centred on the North Pole down to 46 N, `svalbard` on 78.2 N 16 E, 700 km out.
Colours are natural and quiet: brown tundra, ivory ice, deep sea. The sea ice is drawn (its real edge moves every week).
"""

from __future__ import annotations

import json
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing, binary_erosion, binary_fill_holes, gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parents[1]
TILES, OUT = ROOT / "renders" / "cache" / "tiles", ROOT / "assets" / "arctic"
D2R = np.pi / 180


def tile(a):
    z, x, y = a; p = TILES / f"{z}_{x}_{y}.png"
    if not p.exists():
        TILES.mkdir(parents=True, exist_ok=True); p.write_bytes(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=60).read())
    h = np.asarray(Image.open(p).convert("RGB")).astype(np.float32); return h[..., 0] * 256 + h[..., 1] + h[..., 2] / 256 - 32768


def heights(lon, lat, z, x0, x1, y0, y1):
    """sample tiles [x0, x1) x [y0, y1) of zoom z at lon, lat (degrees)"""
    q = [(z, x % 2 ** z, y) for y in range(y0, y1) for x in range(x0, x1)]
    with ThreadPoolExecutor(24) as ex: T = list(ex.map(tile, q))
    w = x1 - x0; H = np.block([[T[j * w + i] for i in range(w)] for j in range(y1 - y0)]); n = 2 ** z * 256
    px = ((lon + 180) / 360 * n - x0 * 256) - .5; la = np.minimum(lat, 85.0) * D2R; py = (1 - np.arcsinh(np.tan(la)) / np.pi) / 2 * n - y0 * 256 - .5
    return map_coordinates(H, [py, px], order=1, mode="nearest")


def fbm(X, Y, s, o, seed):
    r = np.random.default_rng(seed); out = 0
    for i in range(o): g = r.random((256, 256)); out = out + map_coordinates(g, [(Y / s * 2 ** i) % 256, (X / s * 2 ** i) % 256], order=3, mode="grid-wrap", prefilter=False) * .5 ** i
    return out / sum(.5 ** i for i in range(o)) - .5


def paint(name, km, n, lon, lat, H, X, Y, ex):
    """km: half width; H heights; X east, Y south in km on the map"""
    st = 2 * km / n
    g = (lon > -74) & (lon < -11) & (lat > 59) & (lat < 83.7) & ~((lon < -57) & (lat < 75.5)) & ~((lon < -66) & (lat < 78.5)) & ~((lon < -61) & (lat > 79.9 + (lon + 61) * -.12)) & (H > 4)          # Greenland: the tiles hold the rock under the ice
    sheet = binary_fill_holes(binary_closing(np.pad(g, 60), iterations=int(60 / st)))[60:-60, 60:-60]; core = gaussian_filter(binary_erosion(sheet, iterations=max(1, int(45 / st))).astype(np.float32), 22 / st); H = np.where(sheet, H * (1 - core) + core * (1700 + 900 * core), H)
    land = 1 / (1 + np.exp(-(H - 4) / 5)); h = np.maximum(H, 0)
    gy, gx = np.gradient(gaussian_filter(h, .7) * ex / 1000, st); nn = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); L = np.array([-.62, -.42, .66]); L = L / np.linalg.norm(L)
    sh = np.clip((-gx * L[0] - gy * L[1] + L[2]) * nn, 0, 1) / L[2]; low = gaussian_filter(h, 9); occ = np.clip(1 - (low - h) * ex / 1000 / (st * 14), .45, 1.12)
    n1, n2 = fbm(X, Y, 260, 5, 3), fbm(X, Y, 42, 4, 7)
    c = lambda *v: np.array(v, np.float32)
    mixc = lambda a, b, k: a + (b - a) * k[..., None]
    tun = mixc(c(.112, .088, .060), c(.225, .170, .118), np.clip(.5 + 1.3 * n1 + .8 * n2, 0, 1)); tun = mixc(tun, c(.060, .068, .040), np.clip((66 - lat) / 7, 0, 1) * np.clip(1 - h / 700, 0, 1) * .8)
    tun = mixc(tun, c(.30, .24, .18), np.clip(h / 1400 - .25, 0, 1))
    line = np.interp(lat, [45, 60, 68, 75, 80], [2700, 1500, 1100, 260, 60]); green = ((lon > -58) & (lon < -18) & (lat > 60) & (h > 450)) | ((lon > -58) & (lon < -22) & (lat > 77) & (h > 300))
    snow = np.clip((h - line + 500 * (n1 + n2)) / 320, 0, 1); snow = np.maximum(snow, gaussian_filter(green.astype(np.float32), 3)); snow = np.maximum(snow, np.clip(core * 2.2, 0, 1)); snow = np.maximum(snow, np.clip((lat - 76) / 3, 0, 1) * .55 * np.clip(.7 + 1.5 * n2, 0, 1))
    alb = mixc(tun, c(.80, .79, .775), snow); alb = alb * (sh * (.35 + .65 * occ))[..., None]
    dep = np.clip(-H, 0, 5000); sea = mixc(c(.030, .058, .076), c(.010, .023, .034), 1 - np.exp(-dep / 700)); sea = sea * (1 + .25 * n1 + .25 * np.clip(gaussian_filter(np.gradient(H, axis=1), 1) / 160, -1, 1))[..., None]
    # sea ice: solid near the Pole, broken into floes at its edge (further north where the warm current runs, 0..40 E)
    warm = np.exp(-((lon - 18 + 0) / 38) ** 2); edge = 73.5 + 8.2 * warm + 4 * (1 - warm) * np.cos((lon + 40) * D2R) * .5; ice = np.clip((lat - edge + 5 * n1) / 1.6 + 2.0 * n2 + .3, 0, 1); lead = np.exp(-(fbm(X, Y, 95, 5, 21) / .016) ** 2) * .34 * np.clip(.5 + 3 * fbm(X, Y, 180, 2, 29), 0, 1) + np.exp(-(fbm(X, Y, 34, 4, 25) / .016) ** 2) * .22 * np.clip(.5 + 3 * fbm(X, Y, 120, 2, 33), 0, 1); ice = ice * (1 - lead * np.clip((92 - lat) / 14, .25, 1))
    sea = mixc(sea, c(.74, .735, .72) * (1 + .22 * n2 + .16 * fbm(X, Y, 11, 3, 41))[..., None], np.clip(ice, 0, 1))
    col = mixc(sea, alb, land); col = np.clip(col, 0, 1); s = np.where(col < .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-9) ** (1 / 2.4) - .055)
    OUT.mkdir(parents=True, exist_ok=True); Image.fromarray((s * 255 + .5).astype(np.uint8)).save(OUT / f"{name}.jpg", quality=93); print(f"  {name}: {n} px, {st:.2f} km/px, land {land.mean():.2f}")


def main():
    n = 4096; KM = 44 * 111.195; v = (np.arange(n) + .5) / n * 2 * KM - KM; X, Y = np.meshgrid(v, v); r = np.hypot(X, Y); lat = 90 - r / 111.195; lon = np.degrees(np.arctan2(X, Y))      # 0 E points down
    H = heights(lon, np.maximum(lat, 40), 5, 0, 32, 0, 13); H = np.where(lat > 84.6, -3500, H); paint("polar", KM, n, lon, lat, H, X, Y, 14)
    n, km, lo0, la0 = 2048, 700., 16., 78.2; v = (np.arange(n) + .5) / n * 2 * km - km; X, Y = np.meshgrid(v, v); c = np.hypot(X, Y) / 6371; az = np.arctan2(X, -Y); a0 = la0 * D2R
    la = np.arcsin(np.sin(a0) * np.cos(c) + np.cos(a0) * np.sin(c) * np.cos(az)); lo = lo0 * D2R + np.arctan2(np.sin(az) * np.sin(c) * np.cos(a0), np.cos(c) - np.sin(a0) * np.sin(la))
    lat, lon = la / D2R, lo / D2R; lon = (lon + 180) % 360 - 180; z = 7; tx = lambda L: int((L + 180) / 360 * 2 ** z); y0 = 0; y1 = int((1 - math.asinh(math.tan(71.5 * math.pi / 180)) / math.pi) / 2 * 2 ** z) + 1
    H = heights(lon, lat, z, max(0, tx(lon.min())), min(2 ** z, tx(lon.max()) + 2), y0, y1); H = np.where(lat > 84.6, -3500, H); paint("svalbard", km, n, lon, lat, H, X, Y, 7)
    (OUT / "meta.json").write_text(json.dumps({"polarDeg": 44, "svKm": km, "lon0": lo0, "lat0": la0}))


if __name__ == "__main__":
    main()
