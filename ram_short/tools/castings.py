"""
tools/castings.py -- the ram's castings as solids, and the water's way through them.

    python3 -m tools.castings          -> assets/ram/{parts.json, parts.bin, flow.json, flow.bin}

Every casting is a signed-distance solid (metres, x along the pipe, y up, z toward the viewer), symmetric about z = 0.
Only the back half is meshed: the front half is its mirror image, which the film takes off to show the inside. The cut
face itself is a map of the distance to the metal's edge on z = 0, so the shader draws it sharp at any size. The water's
way is found by solving potential flow (Laplace) in the cavity, once for each path the water can take.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "ram"

# ---------------------------------------------------------------- the plan (metres); scenes/3d/lib/ram.js reads it
P = dict(
    bore=0.080, wall=0.024, neckX=-0.13, neckTop=0.21, bodyL=-0.46, bodyR=0.20,
    seatLo=0.21, seatHi=0.25, seatR=0.060, discR=0.078,
    boxTop=0.44, boxR=0.108, outY=0.345, outR=0.045, outX=-0.37,
    domeR=0.169, domeWall=0.017, domeCyl=1.02,
    bowlX=0.47, bowlR=0.145, bowlLo=-0.10, bowlTop=0.262, wSeatLo=0.285, wSeatHi=0.307, wSeatR=0.072, wDiscR=0.092, wDrop=0.052,
    gateX=0.34, spoutX=0.62, ground=-0.27, branchR=0.078, checkLift=0.036,
)


def length(*a): return np.sqrt(sum(v * v for v in a))
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)


def capcyl(r, t, R, lo, hi, e=0.0):
    """a cylinder of radius R from t = lo to hi; r = distance to its axis; e = rounding of the rims"""
    dr, dt = r - R + e, np.abs(t - (lo + hi) / 2) - (hi - lo) / 2 + e
    return np.minimum(np.maximum(dr, dt), 0) + length(np.maximum(dr, 0), np.maximum(dt, 0)) - e


def box(x, y, z, c, h, e=0.0):
    q = [np.abs(v - c0) - h0 + e for v, c0, h0 in zip((x, y, z), c, h)]
    return length(*[np.maximum(v, 0) for v in q]) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - e


def tee(x, y, z, cav=False):
    rx, ry = length(y, z), length(x - P["neckX"], z)
    b = smin(capcyl(rx, x, .104, -.455, .195, .004), capcyl(ry, y, .112, 0, .205, .004), .045)
    for lo, hi in ((-.46, -.431), (.171, .20)): b = smin(b, capcyl(rx, x, .165, lo, hi, .0045), .014)
    b = smin(b, capcyl(ry, y, .165, .181, .21, .0045), .014)
    foot = smin(box(x, y, z, (-.13, -.17, 0), (.020, .10, .10), .006), box(x, y, z, (-.13, -.17, 0), (.085, .10, .016), .006), .02)
    foot = smin(foot, box(x, y, z, (-.13, -.257, 0), (.135, .013, .15), .006), .02)
    b = smin(b, foot, .03)
    bore = smin(capcyl(rx, x, .080, -1, 1), capcyl(ry, y, .085, 0, 1), .018)
    return bore if cav else smax(b, -bore, .003)


def valvebox(x, y, z, cav=False):
    ry, rs = length(x - P["neckX"], z), length(y - P["outY"], z)
    b = capcyl(ry, y, .134, .25, .44, .004)
    b = smin(b, capcyl(ry, y, .165, .25, .278, .0045), .014)
    b = smin(b, capcyl(ry, y, .205, .412, .44, .0045), .018)
    b = smin(b, capcyl(rs, x, .063, -.365, -.13, .004), .030)
    b = smin(b, capcyl(rs, x, .100, -.37, -.346, .004), .010)
    bore = smin(capcyl(ry, y, .108, .0, 1.), capcyl(rs, x, .045, -1, -.13), .012)
    return bore if cav else smax(b, -bore, .003)


def seat(x, y, z, cav=False):
    if cav: return 0 * x + 1
    ry = length(x - P["neckX"], z)
    ring = capcyl(ry, y, .170, .21, .25, .005)
    hole = np.maximum(ry - (.060 + .010 * np.clip((.226 - y) / .016, 0, 1)), 0 * y - 1)
    hole = ry - (.060 + .012 * np.clip((.228 - y) / .018, 0, 1))
    ring = np.maximum(ring, -hole)
    groove = length(ry - .172, y - .23) - .006
    ring = smax(ring, -groove, .003)
    hub = capcyl(ry, y, .017, .205, .242, .003)
    arm = box(x, y, z, (-.13, .222, 0), (.008, .013, .066), .003)          # the guide's arms run away from the viewer
    return np.minimum(ring, smin(hub, arm, .008))


def dome(x, y, z, cav=False):
    ry = length(x - P["neckX"], z)
    def bullet(R, lo):
        yc = P["domeCyl"]; d_c = capcyl(ry, y, R, lo, yc)
        return np.minimum(d_c, length(ry, np.maximum(y - yc, 0) * 1.0, 0) - R + 0 * y) if False else np.where(y > yc, length(ry, y - yc) - R, np.maximum(ry - R, lo - y))
    b = np.maximum(bullet(.186, .44), .44 - y)
    b = smin(b, capcyl(ry, y, .205, .44, .468, .0045), .014)
    b = smin(b, capcyl(ry, y, .196, .500, .530, .004), .006)                # the riveted band
    inner = bullet(.169, .30)
    flare = np.maximum(ry - .108 - np.clip((y - .468) / .05, 0, 1) * .061, 0 * y - 1)
    inner = np.where(y < .52, np.maximum(inner, flare), inner)
    return inner if cav else smax(b, -inner, .003)


def bowl(x, y, z, _c=False, cav=False):
    want = cav
    rx, ry = length(y, z), length(x - P["bowlX"], z)
    b = capcyl(ry, y, .168, -.128, .285, .020)
    b = smin(b, capcyl(rx, x, .104, .205, .40, .004), .035)
    b = smin(b, capcyl(rx, x, .165, .20, .229, .0045), .014)
    b = smin(b, capcyl(ry, y, .188, .258, .285, .0045), .012)
    b = smin(b, capcyl(ry, y, .100, -.255, -.10, .004), .030)              # the pedestal runs down into its foot plate
    b = smin(b, capcyl(ry, y, .165, -.27, -.244, .005), .030)
    cav = smin(capcyl(ry, y, .145, -.10, .262, .030), capcyl(rx, x, .080, -1, .47), .020)
    cav = np.minimum(cav, capcyl(ry, y, .098, .2, 1.))
    return cav if want else smax(b, -cav, .003)


def wseat(x, y, z, cav=False):
    if cav: return 0 * x + 1
    ry = length(x - P["bowlX"], z)
    ring = capcyl(ry, y, .150, .285, .307, .004)
    hole = ry - (.072 + .012 * np.clip((.297 - y) / .012, 0, 1))
    return np.maximum(ring, -hole)


def gate(x, y, z, cav=False):
    rx = length(y, z); gx = P["gateX"]
    b = capcyl(rx, x, .104, .205, .60, .004)
    b = smin(b, capcyl(rx, x, .165, .20, .229, .0045), .014)
    b = smin(b, capcyl(rx, x, .118, .590, .62, .006), .012)
    slab = np.maximum(length(np.maximum(np.abs(z) - .02, 0), np.where(y > .0, 0 * y, y)) - .108, np.abs(x - gx) - .040)
    slab = np.maximum(slab, y - .345)
    b = smin(b, slab, .022)
    b = smin(b, box(x, y, z, (gx, .335, 0), (.062, .014, .150), .005), .012)
    b = smin(b, box(x, y, z, (gx, .361, 0), (.062, .011, .150), .005), .004)
    b = smin(b, capcyl(length(x - gx, z), y, .030, .36, .408, .004), .012)
    bore = capcyl(rx, x, .080, -1, 1)
    slot = np.maximum(np.maximum(length(np.maximum(np.abs(z) - .0, 0), np.where(y > .0, 0 * y, y)) - .092, np.abs(x - gx) - .0135), y - .315)
    stem = length(x - gx, z) - .0125
    hollow = np.minimum(np.minimum(bore, slot), np.maximum(stem, .3 - y))
    return hollow if cav else smax(b, -hollow, .003)


def blade(x, y, z, cav=False):
    if cav: return 0 * x + 1
                                                        # the gate itself, shut (y = 0 on the bore's axis)
    gx = P["gateX"]
    d = np.maximum(length(z, np.where(y > 0, 0 * y, y)) - .0895, np.maximum(np.abs(x - gx) - .011, y - .098))
    return smin(d, capcyl(length(x - gx, z), y, .020, .09, .125, .003), .01)


def lid(x, y, z, cav=False):
    if cav: return 0 * x + 1
    ry = length(x - P["neckX"], z)
    return smin(capcyl(ry, y, .165, .21, .236, .0045), capcyl(ry, y, .085, .21, .250, .006), .012)


def branch(x, y, z):                                                      # drawn as a lathe in the scene; here only for the water
    ry = length(x - P["neckX"], z)
    return np.maximum(ry - .092, .21 - y)


PARTS = {   # name: (function, bounds x0 x1 y0 y1 z, step)
    "tee": (tee, (-.48, .22, -.29, .23, .18), .0044), "box": (valvebox, (-.39, .10, .235, .455, .22), .0042),
    "seat": (seat, (-.32, .06, .195, .262, .19), .0034), "dome": (dome, (-.35, .09, .425, 1.225, .22), .0056),
    "bowl": (bowl, (.185, .68, -.29, .30, .205), .0044), "wseat": (wseat, (.305, .635, .275, .318, .165), .0032),
    "gate": (gate, (.185, .64, -.13, .42, .18), .0044), "blade": (blade, (.315, .365, -.105, .14, .105), .0026),
    "lid": (lid, (-.31, .05, .20, .262, .18), .0030),
}
SDF_STEP, SDF_RANGE = .0012, .016                                         # the cut face's map: 1.2 mm a texel, +-16 mm


def mesh(fn, b, h):
    x = np.arange(b[0], b[1] + h, h); y = np.arange(b[2], b[3] + h, h); nz = int(np.ceil(b[4] / h)) + 1
    z = np.linspace(-(nz - 1) * h, 0, nz)
    X, Y, Z = np.meshgrid(x, y, z, indexing="ij")
    D = fn(X, Y, Z).astype(np.float32)
    v, f, _, _ = marching_cubes(D, 0.0)
    v = np.stack([x[0] + v[:, 0] * h, y[0] + v[:, 1] * h, z[0] + v[:, 2] * h], 1)
    # settle the vertices on the true surface (not off the cutting plane), then take the normal from the solid itself
    def grad(p, e=5e-4):
        g = np.stack([fn(*(p + d * e).T) - fn(*(p - d * e).T) for d in np.eye(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    for _ in range(2):
        n = grad(v); s = np.clip(fn(*v.T), -h, h)[:, None] * n * .9; s[v[:, 2] > -1e-6, 2] = 0; v = v - s; v[:, 2] = np.minimum(v[:, 2], 0)
    n = grad(v)
    # winding outward
    a, b_, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; fn_ = np.cross(b_ - a, c - a)
    if (np.einsum("ij,ij->i", fn_, n[f[:, 0]])).sum() < 0: f = f[:, ::-1]
    # thin triangles out
    area = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); f = f[area > 1e-10]
    # creases darken (occlusion from the solid's own distance field)
    ao = np.zeros(len(v))
    for i, d in enumerate((.006, .014, .03, .055)): ao += np.clip(1 - fn(*(v + n * d).T) / d, 0, 1) * .5 ** i
    ao = np.clip(1 - ao * .62, .12, 1)
    wear = np.clip(1 + fn(*(v - n * .007).T) / .007, 0, 1)                 # outer edges, where paint rubs off
    wear[v[:, 2] > -1e-5] = 0; wet = (np.abs(fn(*v.T, cav=True)) < .0035).astype(float)
    return v, n, np.stack([ao, wear, wet, np.ones(len(v))], 1), f


def section(fn, b):
    x = np.arange(b[0], b[1] + SDF_STEP, SDF_STEP); y = np.arange(b[2], b[3] + SDF_STEP, SDF_STEP)
    X, Y = np.meshgrid(x, y)
    d = fn(X, Y, 0 * X)
    return np.clip(np.round((d / SDF_RANGE * .5 + .5) * 255), 0, 255).astype(np.uint8), [float(x[0]), float(y[0]), float(x[-1]), float(y[-1])]


# ---------------------------------------------------------------- the water
FX = (-1.40, 0.66, -0.16, 1.24)                                           # the flow maps' window
FH = .004


def cavity(stage, check_open, waste_open, gate_open=True, valves=True):
    x = np.arange(FX[0], FX[1], FH); y = np.arange(FX[2], FX[3], FH); X, Y = np.meshgrid(x, y); Z = 0 * X
    wet = (np.abs(Y) < .080) & (X < .47 if stage == "ram" else X < 1)
    wet |= (np.abs(X - P["neckX"]) < .085) & (Y > 0) & (Y < .21)
    if stage in ("check", "ram", "tapdome"):
        wet |= (seat(X, Y, Z) > 0) & (np.abs(X - P["neckX"]) < .0715) & (Y >= .205) & (Y <= .252)
    if stage in ("branch", "check"):                                      # the riser: a wide foot that narrows to the pipe
        y0 = .21 if stage == "branch" else .25; R = np.interp(Y - y0, [0, .13, .20], [.108, .108, .078]); wet |= (np.abs(X - P["neckX"]) < R) & (Y >= y0)
    if stage in ("ram", "tapdome"):
        wet |= (valvebox(X, Y, Z, cav=True) < 0) & (Y > .25) & (Y < .445) & (X > -.40)
        wet |= (dome(X, Y, Z, cav=True) < 0) & (Y >= .44)
    if stage == "ram": wet |= (bowl(X, Y, Z, cav=True) < 0) & (X > .20) & (Y < .285); wet |= (wseat(X, Y, Z) > 0) & (np.abs(X - P["bowlX"]) < .0845) & (Y >= .28) & (Y < .310)
    if not valves:                                                        # the bare cavity: no discs, stems or guides
        if stage in ("check", "ram"): wet |= (np.abs(X - P["neckX"]) < .060 + .012 * np.clip((.228 - Y) / .018, 0, 1)) & (Y >= .20) & (Y <= .256)
        return X, Y, wet
    # the valves are in the way
    if stage in ("check", "ram", "tapdome"):
        lift = P["checkLift"] if check_open else 0
        wet &= ~((np.abs(X - P["neckX"]) < P["discR"]) & (Y > .250 + lift) & (Y < .268 + lift)); wet &= ~((np.abs(X - P["neckX"]) < .010) & (Y > .12 + lift) & (Y < .30 + lift))
    if stage == "ram":
        drop = P["wDrop"] if waste_open else 0
        wet &= ~((np.abs(X - P["bowlX"]) < P["wDiscR"]) & (Y > .266 - drop) & (Y < .285 - drop)); wet &= ~((np.abs(X - P["bowlX"]) < .012) & (Y > .2))
    return X, Y, wet


def potential(wet, src, dst):
    """unit flow from the cells `src` to the cells `dst` with solid walls; returns the velocity (1 = the drive pipe's mean)"""
    idx = -np.ones(wet.shape, int); k = np.flatnonzero(wet.ravel()); idx.ravel()[k] = np.arange(len(k)); n = len(k)
    I, J, V = [], [], []; diag = np.zeros(n); rhs = np.zeros(n)
    for ax, sh in ((0, 1), (1, 1)):
        a = idx[:-1, :] if ax == 0 else idx[:, :-1]; b = idx[1:, :] if ax == 0 else idx[:, 1:]
        m = (a >= 0) & (b >= 0); p, q = a[m], b[m]
        I += [p, q]; J += [q, p]; V += [-np.ones(len(p)), -np.ones(len(p))]; np.add.at(diag, p, 1); np.add.at(diag, q, 1)
    s, d = idx[src & wet], idx[dst & wet]
    diag[s] += 1e4; rhs[s] += 1e4; diag[d] += 1e4; diag += 1e-9
    A = coo_matrix((np.concatenate(V + [diag]), (np.concatenate(I + [np.arange(n)]), np.concatenate(J + [np.arange(n)]))), shape=(n, n)).tocsc()
    phi = np.zeros(wet.size); phi[k] = splu(A).solve(rhs); phi = phi.reshape(wet.shape)
    vx = np.zeros(wet.shape); vy = np.zeros(wet.shape)
    m = wet[:, 1:] & wet[:, :-1]; fx = np.where(m, phi[:, :-1] - phi[:, 1:], 0); vx[:, 1:] += fx / 2; vx[:, :-1] += fx / 2
    m = wet[1:] & wet[:-1]; fy = np.where(m, phi[:-1] - phi[1:], 0); vy[1:] += fy / 2; vy[:-1] += fy / 2
    return vx, vy


def spread(vx, vy, wet, n=6):
    """carry the velocity a few cells into the walls, so linear filtering stays clean at the edges"""
    w = wet.astype(float)
    for _ in range(n):
        s = np.zeros_like(w); sx = np.zeros_like(w); sy = np.zeros_like(w)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            r = np.roll(w, (dy, dx), (0, 1)); s += r; sx += np.roll(vx * w, (dy, dx), (0, 1)); sy += np.roll(vy * w, (dy, dx), (0, 1))
        new = (w == 0) & (s > 0); vx = np.where(new, sx / np.maximum(s, 1), vx); vy = np.where(new, sy / np.maximum(s, 1), vy); w = np.where(new, 1, w)
    return vx, vy


def flows():
    out = {}
    def add(name, stage, src, dst, ref, **kw):
        X, Y, wet = cavity(stage, **kw); vx, vy = potential(wet, src(X, Y), dst(X, Y)); m = wet & ref(X, Y)
        sp = np.sqrt(vx ** 2 + vy ** 2)[m].mean(); vx, vy = vx / sp, vy / sp; vx, vy = spread(vx, vy, wet)
        lim = 4.0; k = np.maximum(np.sqrt(vx ** 2 + vy ** 2) / lim, 1); out[name] = (np.clip(vx / k, -lim, lim), np.clip(vy / k, -lim, lim), wet); print(f"  flow {name}: {wet.sum()} cells, fastest {np.sqrt(vx**2+vy**2).max():.1f}")
    inlet = lambda X, Y: (X < FX[0] + .01) & (np.abs(Y) < .08); drive = lambda X, Y: (X > -1.2) & (X < -.6) & (np.abs(Y) < .08)
    add("tap", "branch", inlet, lambda X, Y: X > FX[1] - .01, drive, check_open=False, waste_open=False)
    add("branch", "branch", inlet, lambda X, Y: Y > FX[3] - .01, drive, check_open=False, waste_open=False)
    add("check", "check", inlet, lambda X, Y: Y > FX[3] - .01, drive, check_open=True, waste_open=False)
    add("waste", "ram", inlet, lambda X, Y: (Y > .306) & (np.abs(X - .47) < .08), drive, check_open=False, waste_open=True)
    add("fill", "ram", inlet, lambda X, Y: (Y > .86) & (np.abs(X + .13) < .17), drive, check_open=True, waste_open=False)
    add("out", "ram", lambda X, Y: (Y > .86) & (np.abs(X + .13) < .17), lambda X, Y: (X < -.39) & (np.abs(Y - .345) < .046), lambda X, Y: (X < -.30) & (X > -.38) & (np.abs(Y - .345) < .045), check_open=False, waste_open=False)
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    blob, head = bytearray(), {"plan": P, "sdfRange": SDF_RANGE, "parts": {}}
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
    for name, (fn, b, h) in PARTS.items():
        v, n, ao, f = mesh(fn, b, h); s, r = section(fn, b)
        head["parts"][name] = dict(pos=put(v.astype(np.float32).ravel()), nor=put(np.round(np.c_[n, np.zeros(len(n))] * 127).astype(np.int8).ravel()), ao=put(np.round(ao * 255).astype(np.uint8).ravel()), idx=put(f.astype(np.uint32).ravel()),
                                   sdf=put(s.ravel()), sw=s.shape[1], sh=s.shape[0], rect=r)
        loose = connected_components(coo_matrix((np.ones(len(f) * 2), (f[:, :2].ravel(), f[:, 1:].ravel())), shape=(len(v),) * 2), directed=False)[1][np.unique(f)]
        print(f"  {name}: {len(v)} vertices, {len(f)} triangles, cut face {s.shape[1]} x {s.shape[0]}, separate pieces {np.unique(loose, return_counts=True)[1].tolist()}")
    (OUT / "parts.bin").write_bytes(bytes(blob)); (OUT / "parts.json").write_text(json.dumps(head))
    print(f"  parts.bin {len(blob) / 1e6:.1f} MB")
    if sys.argv[1:] == ["parts"]: return                                  # python3 -m tools.castings parts: the castings only, the water as it was
    blob.clear(); fh = {"x0": FX[0], "y0": FX[2], "h": FH, "maps": {}}
    for name, (vx, vy, wet) in flows().items():
        a = np.stack([np.round((vx / 8 + .5) * 65535), np.round((vy / 8 + .5) * 65535)], -1).astype(np.uint16)
        fh["maps"][name] = dict(v=put(a.ravel()), wet=put(wet.astype(np.uint8).ravel()), w=wet.shape[1], hh=wet.shape[0])
    for stage in ("branch", "check", "ram"):
        d, wet = dist(stage); fh["maps"]["dist_" + stage] = dict(v=put(d.ravel()), wet=put(wet.ravel()), w=wet.shape[1], hh=wet.shape[0])
    (OUT / "flow.bin").write_bytes(bytes(blob)); (OUT / "flow.json").write_text(json.dumps(fh)); print(f"  flow.bin {len(blob) / 1e6:.1f} MB")


def dist(stage):
    """how far each point of the water is from the wall (the valves don't count), and where there is water at all"""
    from scipy.ndimage import distance_transform_edt as edt, binary_dilation
    _, _, wet = cavity(stage, False, False, valves=False)
    return np.clip(np.round(edt(wet) * FH / .2 * 255), 0, 255).astype(np.uint8), binary_dilation(wet, iterations=2).astype(np.uint8) * 255


def redist():
    """python3 -m tools.castings dist: only the distance maps again, written over the old ones in flow.bin"""
    fh, raw = json.loads((OUT / "flow.json").read_text()), bytearray((OUT / "flow.bin").read_bytes())
    for stage in ("branch", "check", "ram"):
        m = fh["maps"]["dist_" + stage]
        for k, a in zip(("v", "wet"), dist(stage)):
            o, n = m[k]; assert a.size == n; raw[o:o + n] = a.tobytes()
    (OUT / "flow.bin").write_bytes(bytes(raw)); print("  distance maps written")


if __name__ == "__main__":
    redist() if sys.argv[1:] == ["dist"] else main()
