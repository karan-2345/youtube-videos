"""
tools/antmap.py -- Antarctica for the map shot: world-atlas land-50m (Natural Earth, ISC licence) south of 55°S in a
south-polar stereographic projection (0° longitude at the top of the image). R = land mask (antialiased),
G = an ice-sheet height proxy (0..1 = 0..4 km: distance from the coast, lower in West Antarctica and the peninsula,
a little noise; a picture, not survey data, labelled "height exaggerated" on screen), B = coast glow.
Writes assets/antarctica.png (2048 x 2048).   python3 -m tools.antmap
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
N, SS = 2048, 2
RMAX = 2 * math.tan(math.radians(35) / 2)      # 55°S at the image edge


def proj(lon, lat):
    r = 2 * math.tan(math.radians(90 + lat) / 2) / RMAX
    a = math.radians(lon)
    return (0.5 + 0.5 * r * math.sin(a), 0.5 - 0.5 * r * math.cos(a))   # 0E up, 90E right


def arcs_of(topo):
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    out = []
    for arc in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in arc:
            x += dx; y += dy
            pts.append((x * sx + tx, y * sy + ty))
        out.append(pts)
    return out


def ring(arcs, idx):
    pts = []
    for i in idx:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        pts.extend(a if not pts else a[1:])
    return pts


def main():
    topo = json.loads((ROOT / "assets" / "land-50m.json").read_text())
    arcs = arcs_of(topo)
    img = Image.new("L", (N * SS, N * SS), 0)
    d = ImageDraw.Draw(img)
    for g in topo["objects"]["land"]["geometries"]:
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        for poly in polys:
            for k, r in enumerate(poly):
                pts = ring(arcs, r)
                if not pts or max(la for _, la in pts) > -55:
                    continue
                xy = [(u * N * SS, v * N * SS) for u, v in (proj(lo, max(la, -89.999)) for lo, la in pts)]
                d.polygon(xy, fill=255 if k == 0 else 0)
    land = img.resize((N, N), Image.LANCZOS)
    m = np.asarray(land, dtype=np.float32) / 255
    km_per_px = 2 * RMAX * 6371 / N                 # roughly (stereographic, near the pole)
    dist = ndimage.distance_transform_edt(m > 0.5) * km_per_px
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    u, v = (xx + 0.5) / N - 0.5, (yy + 0.5) / N - 0.5
    lon = np.degrees(np.arctan2(u, -v))                # 0 up, +90 right
    h = 1 - np.exp(-dist / 700.0)
    h = h ** 0.75
    west = np.clip(1 - np.abs(((lon + 360) % 360) - 260) / 85, 0, 1)   # West Antarctica (~175..345E) lower
    h *= 1 - 0.42 * west ** 0.7
    rng = np.random.default_rng(7)
    n = ndimage.gaussian_filter(rng.standard_normal((N, N)).astype(np.float32), 18)
    n /= np.abs(n).max()
    h = np.clip(h * (1 + 0.06 * n), 0, 1) * (m > 0.02)
    h = ndimage.gaussian_filter(h, 2.0) * m
    # Vostok should read about 3.5 km: scale so the pixel there is 3.49/4
    vx, vy = proj(106.84, -78.46)
    hv = h[int(vy * N), int(vx * N)]
    h = np.clip(h * (3.49 / 4) / max(hv, 1e-3), 0, 1)
    glow = np.asarray(land.filter(ImageFilter.GaussianBlur(12)), dtype=np.float32) / 255
    rgb = np.stack([m, h, glow], -1)
    Image.fromarray((rgb * 255 + 0.5).astype(np.uint8)).save(ROOT / "assets" / "antarctica.png", optimize=True)
    print(f"  assets/antarctica.png  land {m.mean():.3f}; Vostok at ({vx:.3f}, {vy:.3f}); max height {h.max()*4:.2f} km;"
          f" coast distance at Vostok {dist[int(vy*N), int(vx*N)]:.0f} km (proxy)")


if __name__ == "__main__":
    main()
