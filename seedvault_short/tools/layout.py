"""
tools/layout.py -- the one plan of the interiors, used by the light baker (tools/gi.py) and the scene (assets/layout.json).

Metres. The vault: the front door at z = 0 looks along +z (north, over the fjord); the tunnel runs into the mountain along
-z; x is west. The real tunnel is about 100 m long and is shortened here to 58 m, which the film says on screen.

    python3 -m tools.layout      -> assets/layout.json
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]

PORTAL = {"z0": -8.0, "z1": 5.6, "hw": 1.5, "h": 3.0}
TUN = {"z0": -58.0, "z1": -8.0, "r": 2.55, "cy": 1.95}
DOOR = {"z": -58.0, "hw": 1.25, "h": 2.5}
HALL = {"z0": -86.0, "z1": -58.8, "hw": 4.75, "wall": 3.4, "crown": 2.6}
RACKS = [[-4.6, -3.65], [-2.45, -1.25], [1.25, 2.45], [3.65, 4.6]]
RZ, BAYS, BAY = -61.6, 8, 2.8
LEVELS = [0.12 + 0.72 * k for k in range(6)]
TUN_LAMPS = [round(-11 - 5 * k, 2) for k in range(10)]
HALL_LAMPS = [round(-62.2 - 3.05 * k, 2) for k in range(8)]
COUNTRIES = ["PERU", "KENYA", "INDIA", "MEXICO", "NIGER", "JAPAN", "BRAZIL", "TURKIYE", "SUDAN", "NORWAY", "PHILIPPINES", "ETHIOPIA",
             "MOROCCO", "LEBANON", "COLOMBIA", "GERMANY", "NIGERIA", "TAIWAN", "CANADA", "UKRAINE", "PAKISTAN", "GEORGIA", "ZAMBIA", "THAILAND"]
ROOM = {"x": 2.8, "h": 3.3, "z0": -2.0, "z1": 3.6, "shelfz": -1.60, "levels": [0.30, 0.80, 1.30, 1.80, 2.30, 2.80],
        "win": [-1.25, 0.65, 0.95, 2.55], "table": [-1.7, 0.9, 0.45, 1.25, 0.78], "sun": [-0.80, 0.52, 0.30], "jarR": 0.083, "jarH": 0.30, "pitch": 0.205}


def hall_top(x):
    return HALL["wall"] + HALL["crown"] * np.sqrt(np.maximum(0, 1 - (np.asarray(x) / HALL["hw"]) ** 2))


def boxes():
    """every seed box: x, y (centre), z, facing (+1 / -1 along x), style, country, small random turn"""
    r = np.random.default_rng(2008)
    out = []
    for ri, (xa, xb) in enumerate(RACKS):
        rows = [(xb - 0.31, 1)] if ri == 0 else [(xa + 0.31, -1)] if ri == 3 else [(xa + 0.31, -1), (xb - 0.31, 1)]
        for x, f in rows:
            for b in range(BAYS):
                for lv, y0 in enumerate(LEVELS):
                    if hall_top(max(abs(xa), abs(xb))) < y0 + 0.62: continue
                    # one depositor fills a run of boxes, so neighbours share a style and a label
                    style, land = int(r.choice(7, p=[.27, .15, .13, .19, .12, .08, .06])), int(r.integers(len(COUNTRIES)))
                    cut = r.integers(2, 7)
                    st2, l2 = int(r.choice(7, p=[.27, .15, .13, .19, .12, .08, .06])), int(r.integers(len(COUNTRIES)))
                    for i in range(6):
                        s, l = (style, land) if i < cut else (st2, l2)
                        for k in range(2):
                            if r.random() < (0.02 if k == 0 else 0.07): continue
                            z = RZ - b * BAY - 0.05 - 0.225 - i * 0.45
                            out.append([round(x + r.normal(0, .008), 3), round(y0 + 0.02 + 0.14 + k * 0.287, 3), round(z + r.normal(0, .008), 3), f, s, l, round(r.normal(0, .012), 3)])
    return out


def jars():
    r = np.random.default_rng(7); out = []
    for lv, y in enumerate(ROOM["levels"]):
        n = 26
        for i in range(n):
            if r.random() < 0.03: continue
            out.append([round(-2.56 + i * ROOM["pitch"] + r.normal(0, .006), 3), y, round(-1.80 + r.normal(0, .012), 3), int(r.integers(10)), round(float(r.uniform(.62, .95)), 3), round(float(r.uniform(-.5, .5)), 3), lv])
    return out


def export():
    p = ROOT / "assets"; p.mkdir(exist_ok=True)
    d = {"portal": PORTAL, "tun": TUN, "door": DOOR, "hall": HALL, "racks": RACKS, "rz": RZ, "bays": BAYS, "bay": BAY, "levels": LEVELS, "tunLamps": TUN_LAMPS,
         "hallLamps": HALL_LAMPS, "countries": COUNTRIES, "boxes": boxes(), "room": ROOM, "jars": jars()}
    (p / "layout.json").write_text(json.dumps(d, separators=(",", ":")))
    print(f"  layout: {len(d['boxes'])} boxes, {len(d['jars'])} jars")


# ---------------------------------------------------------------- voxels for the baker
def _grid(o, size, vox):
    n = [int(np.ceil(s / vox)) for s in size]
    c = [o[k] + (np.arange(n[k]) + 0.5) * vox for k in range(3)]
    return np.meshgrid(*c, indexing="ij"), n


def _box(occ, o, vox, a, b, m):
    i0 = [max(0, int(round((a[k] - o[k]) / vox))) for k in range(3)]; i1 = [max(i0[k] + 1, int(round((b[k] - o[k]) / vox))) for k in range(3)]
    occ[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]] = m


def voxels(name):
    alb = np.zeros((256, 3)); alb[1] = (.60, .57, .53); alb[2] = (.36, .33, .30); alb[3] = (.45, .45, .44); alb[4] = (.70, .69, .67)
    st = {10: (.05, .05, .05), 11: (.30, .30, .29), 12: (.68, .66, .62), 13: (.44, .29, .17), 14: (.42, .27, .15), 15: (.28, .10, .06), 16: (.17, .20, .12)}
    for k, v in st.items(): alb[k] = v
    alb[20] = (.33, .19, .10); alb[21] = (.62, .54, .44); alb[22] = (.30, .20, .12); alb[23] = (.42, .30, .17)
    if name == "tunnel":
        vox, o, size = 0.09, (-3.0, -0.27, -58.6), (6.0, 5.4, 64.6)
        (X, Y, Z), n = _grid(o, size, vox)
        P, T = PORTAL, TUN
        inside = ((Z < P["z1"] + 0.4) & (Z > P["z0"]) & (abs(X) < P["hw"]) & (Y > 0) & (Y < P["h"])) | ((Z <= P["z0"]) & (Z > T["z0"]) & (Y > 0) & (X * X + (Y - T["cy"]) ** 2 < T["r"] ** 2))
        occ = np.where(inside, 0, np.where(Y < 0.02, 2, np.where(Z > T["z1"] - 0.1, 1, np.where(Z > -34, 3, 1)))).astype(np.uint8)
        lamps = [[0, 4.22, z, .05, .03, .68, 5.4, 5.1, 4.6, 0, 26] for z in TUN_LAMPS] + [[0, 2.9, -1.5, .05, .03, .68, 3.2, 3.0, 2.7, 0, 20]]
        return {"occ": occ, "alb": alb, "lamps": np.array(lamps, float), "vox": vox, "origin": o, "step": 0.24, "sky": [.10, .085, .08]}
    if name == "hall":
        vox, o, size = 0.07, (-4.95, -0.21, -86.3), (9.9, 6.6, 27.9)
        (X, Y, Z), n = _grid(o, size, vox)
        inside = (abs(X) < HALL["hw"]) & (Y > 0) & (Y < hall_top(X)) & (Z > HALL["z0"]) & (Z < HALL["z1"])
        occ = np.where(inside, 0, np.where(Y < 0.02, 2, 4)).astype(np.uint8)
        z1 = RZ - BAYS * BAY
        for xa, xb in RACKS:
            for y in LEVELS: _box(occ, o, vox, (xa, y - .04, z1), (xb, y + .01, RZ), 3)
        for b in boxes(): _box(occ, o, vox, (b[0] - .3, b[1] - .14, b[2] - .195), (b[0] + .3, b[1] + .14, b[2] + .195), 10 + b[4])
        occ[~inside & (Y >= 0.02)] = 4
        lamps = [[0, 5.62, z, .06, .03, .75, 6.6, 6.2, 5.6, 0, 30] for z in HALL_LAMPS] + [[s * 3.05, 4.72, z, .05, .03, .75, 2.7, 2.5, 2.25, 0, 14] for z in HALL_LAMPS for s in (-1, 1)]
        return {"occ": occ, "alb": alb, "lamps": np.array(lamps, float), "vox": vox, "origin": o, "step": 0.21}
    if name == "room":
        R = ROOM; vox, o, size = 0.04, (-3.0, -0.12, -2.2), (6.0, 3.6, 6.0)
        (X, Y, Z), n = _grid(o, size, vox)
        inside = (abs(X) < R["x"]) & (Y > 0) & (Y < R["h"]) & (Z > R["z0"]) & (Z < R["z1"])
        w = R["win"]; win = (X < 0) & (Z > w[0]) & (Z < w[1]) & (Y > w[2]) & (Y < w[3]) & (abs((Z - w[0]) / (w[1] - w[0]) * 3 % 1 - .5) < .455) & (abs((Y - w[2]) / (w[3] - w[2]) * 2 % 1 - .5) < .465)
        occ = np.where(inside | win, 0, np.where(Y < 0.02, 20, 21)).astype(np.uint8)
        for y in R["levels"]: _box(occ, o, vox, (-2.8, y - .04, -2.0), (2.8, y, R["shelfz"]), 20)
        _box(occ, o, vox, (-2.8, 3.24, -2.0), (2.8, 3.3, R["shelfz"]), 20)
        for x in (-2.76, -0.92, 0.92, 2.76): _box(occ, o, vox, (x - .025, 0, -2.0), (x + .025, 3.24, R["shelfz"]), 20)
        for j in jars():
            m = (X - j[0]) ** 2 + (Z - j[2]) ** 2 < R["jarR"] ** 2; i0, i1 = int((j[1] - o[1]) / vox), int((j[1] + R["jarH"] * j[4] - o[1]) / vox)
            sub = occ[:, i0:i1 + 1, :]; sub[m[:, i0:i1 + 1, :]] = 23
        t = R["table"]; _box(occ, o, vox, (t[0], t[4] - .05, t[2]), (t[1], t[4], t[3]), 20)
        for x in (t[0] + .06, t[1] - .06):
            for z in (t[2] + .06, t[3] - .06): _box(occ, o, vox, (x - .04, 0, z - .04), (x + .04, t[4], z + .04), 20)
        s = np.array(R["sun"]); s = s / np.linalg.norm(s)
        lamps = [[-2.86, (w[2] + w[3]) / 2, (w[0] + w[1]) / 2, .01, (w[3] - w[2]) / 2, (w[1] - w[0]) / 2, 1.5, 1.35, 1.15, 1, 20]]
        return {"occ": occ, "alb": alb, "lamps": np.array(lamps, float), "vox": vox, "origin": o, "step": 0.10, "sun": [*s, 3.4, 2.7, 1.9], "sky": [.5, .45, .4]}
    raise KeyError(name)


if __name__ == "__main__":
    export()
