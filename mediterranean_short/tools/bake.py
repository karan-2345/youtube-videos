"""
tools/bake.py -- textures for the big relief (Mediterranean, 13 W to 39 E, 27 N to 49 N) and the globe around it.
    python3 -m tools.bake   -> assets/relief/med.png (height hi, height lo, baked sun shadow x sky light),
                               mask.png (R sea basin, G other water, B smoothed land), land.jpg (colours), globe.png
Colours: NASA Blue Marble; fine detail: Natural Earth I (both public domain). Heights: AWS Terrain Tiles.
"""
import numpy as np, sys
from pathlib import Path
from PIL import Image
from scipy import ndimage as ni
from tools.relief import sample, ROOT
OUT = ROOT / "assets" / "relief"
LON, LAT = (-13., 39.), (49., 27.)
W, H = 3328, 1408
VE = 12.
SUN = np.array([-0.62, 0.52, 0.58])     # x east, y up, z south: afternoon light from the south-west

def shadow(h, dx, dz):
    """soft sun shadow of the exaggerated relief, by marching toward the sun"""
    d = SUN / np.linalg.norm(SUN); hz = np.hypot(d[0], d[2]); up = d[1] / hz; ux, uz = d[0] / hz, d[2] / hz
    s = np.ones_like(h); step = 1.5
    for k in range(1, 60):
        r = step * k * (1 + k * 0.03)
        hh = ni.shift(h, (-uz * r * dx / dz, -ux * r), order=1, mode="nearest")
        s = np.minimum(s, np.clip(1 - (hh - h - r * dx * up) / (0.004 * r * dx + 250), 0, 1))
    return s

def main():
    lons, lats = np.linspace(*LON, W), np.linspace(*LAT, H)
    h = sample(7, lons, lats)
    dx = 52 / W * 111320 * np.cos(np.radians(38)); dz = 22 / H * 111320
    he = h * VE * 0.55
    sh = shadow(he[::2, ::2], dx * 2, dz * 2)
    ao = np.zeros_like(h)
    for s in (4, 12, 36): ao += np.clip((ni.gaussian_filter(he, s) - he) / (s * dx * 0.55), -0.6, 1) / 3
    ao = np.clip(1 - 0.75 * ao, 0.25, 1.15) / 1.15
    sh = np.asarray(Image.fromarray(sh.astype(np.float32)).resize((W, H), Image.BILINEAR))
    lit = np.clip((0.0 + sh) * 0.75 + 0.25, 0, 1) * 1.0
    b = np.clip(np.round(sh * 15), 0, 15) * 16 + np.clip(np.round(ao * 15), 0, 15)       # two nibbles
    H16 = np.clip(np.round((h + 6000) * 6), 0, 65535).astype(np.uint16)
    Image.fromarray(np.stack([H16 >> 8, H16 & 255, b.astype(np.uint16)], -1).astype(np.uint8)).save(OUT / "med.png", optimize=True)
    # which water is which: the Mediterranean basin, the Atlantic, the Black Sea and Red Sea; the rest is land
    ix = lambda lo, la: (int((la - LAT[0]) / (LAT[1] - LAT[0]) * (H - 1)), int((lo - LON[0]) / (LON[1] - LON[0]) * (W - 1)))
    wet = h < -1
    r, c = ix(-5.55, 36.6); r2, _ = ix(-5.55, 35.3); wet[r:r2, c - 1:c + 2] = False        # the closed door
    r, _ = ix(26.7, 41.3); r2, _ = ix(26.7, 39.7); _, c = ix(26.6, 40); wet[r:r2, c - 1:c + 2] = False    # the Dardanelles
    lab, _ = ni.label(wet, np.ones((3, 3)))
    med = lab == lab[ix(5, 39)]
    oth = np.zeros_like(med)
    for p in [(-11, 40), (34, 43), (38, 27.3), (33.2, 28.6), (28, 40.7), (37, 46.3), (-5, 48.9)]:
        if lab[ix(*p)] > 0: oth |= lab == lab[ix(*p)]
    oth &= ~med
    print("med %.3f other %.3f; med share deeper than 2 km %.2f, 2.5 km %.2f" % (med.mean(), oth.mean(), (h[med] < -2000).mean(), (h[med] < -2500).mean()))
    m = ni.maximum_filter(med, 5); o = ni.maximum_filter(oth, 5) & ~m
    g = lambda a: (ni.gaussian_filter(a.astype(np.float32), 0.8) * 255).astype(np.uint8)
    Image.fromarray(np.stack([g(m), g(o), g(med | oth)], -1)).save(OUT / "mask.png", optimize=True)
    # colours
    S = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if S:
        bm = Image.open(OUT / "earth.jpg").convert("RGB"); s = 4096 / 360
        bmc = np.asarray(bm.resize((W, H), Image.BICUBIC, box=((180 - 13) * s, 41 * s, (180 + 39) * s, 63 * s))).astype(np.float32) / 255
        ne = np.asarray(Image.open(S / "ne_med.png").convert("RGB").resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
        land = ~(ni.binary_dilation(med | oth, iterations=5))
        # colour of the land only, spread over the water, so no blue leaks across a coast
        idx = ni.distance_transform_edt(~land, return_distances=False, return_indices=True)
        col = bmc[idx[0], idx[1]]
        col = np.stack([ni.gaussian_filter(col[..., i], 1.2) for i in range(3)], -1)
        nl = ne.mean(-1); nl = nl[idx[0], idx[1]]; det = nl / ni.gaussian_filter(nl, 14)
        sat = ne.max(-1) - ne.min(-1); river = np.clip((ne[..., 2] - ne[..., 0] - 0.08) * 5, 0, 1) * land
        col = np.clip(col * np.clip(det, 0.6, 1.3)[..., None] ** 0.8, 0, 1)
        col = col * (1 - river[..., None] * 0.55) + np.array([0.10, 0.17, 0.17]) * river[..., None] * 0.55
        Image.fromarray((col * 255).astype(np.uint8)).save(OUT / "land.jpg", quality=92)
    # the globe around it: 4096 x 2048 water mask
    gl = sample(4, np.linspace(-179.9, 179.9, 2048), np.linspace(84.9, -84.9, 965))
    G = np.zeros((1024, 2048)); G[30:995] = gl
    G16 = np.clip((G + 6000) * 6, 0, 65535).astype(np.uint16)
    Image.fromarray(np.stack([G16 >> 8, G16 & 255, (G < 0) * 255], -1).astype(np.uint8)).save(OUT / "globe.png", optimize=True)
main()
