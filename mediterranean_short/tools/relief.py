"""
tools/relief.py -- real relief for the scene, from the public AWS Terrain Tiles (land and sea floor).
    python3 -m tools.relief fetch     tiles -> renders/cache/tiles/ (about 200 small PNGs, 8 at a time)
"""
import io, math, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]
TILES = ROOT / "renders" / "cache" / "tiles"
URL = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png"

def tx(lon, z): return (lon + 180) / 360 * 2 ** z
def ty(lat, z): return (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** z

def tile(z, x, y):
    p = TILES / f"{z}_{x}_{y}.png"
    if not p.exists():
        TILES.mkdir(parents=True, exist_ok=True)
        p.write_bytes(urllib.request.urlopen(URL.format(z=z, x=x, y=y), timeout=60).read())
    a = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def mosaic(z, lon0, lon1, lat0, lat1):
    x0, x1, y0, y1 = int(tx(lon0, z)), int(tx(lon1, z)), int(ty(lat1, z)), int(ty(lat0, z))
    todo = [(z, x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    with ThreadPoolExecutor(8) as ex: got = list(ex.map(lambda a: tile(*a), todo))
    n = x1 - x0 + 1
    return np.vstack([np.hstack(got[r * n:(r + 1) * n]) for r in range(y1 - y0 + 1)]), x0, y0

def sample(z, lons, lats):
    """bilinear height on a lon x lat grid (rows follow lats)"""
    from scipy.ndimage import map_coordinates
    m, x0, y0 = mosaic(z, lons.min(), lons.max(), lats.min(), lats.max())
    px = np.array([(tx(l, z) - x0) * 256 - 0.5 for l in lons]); py = np.array([(ty(l, z) - y0) * 256 - 0.5 for l in lats])
    Y, X = np.meshgrid(py, px, indexing="ij")
    return map_coordinates(m, [Y, X], order=1, mode="nearest")

if __name__ == "__main__":
    h = sample(7, np.linspace(-13, 39, 4096), np.linspace(49, 27, 2160)); np.save(ROOT / "renders/cache/med.npy", h); print(h.shape, h.min(), h.max())
    g = sample(10, np.linspace(-6.3, -4.5, 1200), np.linspace(36.45, 35.55, 744)); np.save(ROOT / "renders/cache/gib.npy", g); print(g.shape, g.min(), g.max())
