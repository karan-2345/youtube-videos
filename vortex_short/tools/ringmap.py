"""
tools/ringmap.py -- from the solved flow (tools/ring2d.py) to what the scene reads.

    python3 -m tools.ringmap track         # where the core is at every stored moment -> renders/cache/ring/track.json
    python3 -m tools.ringmap maps [k0 k1]  # one flow map a stored moment -> renders/cache/ring/map/<k>.bin (about 10 min)
    python3 -m tools.ringmap tracers       # motes that drift with the water -> tracers.bin
    python3 -m tools.ringmap drops         # a few marked drops -> drops.json
    python3 -m tools.ringmap look 2 4 8    # the dye in the cross-section at these times -> renders/stills/ringmap.png

A flow map says where the water at each point was when the push began. Dye is painted once, on that starting picture (in the tube,
round the lip), and the map carries it, so its threads stay sharp however often the ring has turned: no dye is ever smeared by a grid.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
from numba import njit, prange
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d

ROOT = Path(__file__).resolve().parents[1]
CA = ROOT / "renders" / "cache" / "ring"
TEX = 256                                # texels per tube diameter
WR, WZ = 308, 820                        # texture size: r = 0 .. 1.2, z = w0 .. w0 + 3.2
BEHIND, LOW = 2.25, -0.6                 # the window ends this far behind the core, and never starts lower than LOW


def load(k1: int | None = None):
    """all stored velocities (memory-mapped blocks stacked into one array)"""
    fs = sorted(CA.glob("vel_*.npy"))
    n = 0
    shp = np.load(fs[0], mmap_mode="r").shape
    ks = [np.load(f, mmap_mode="r").shape[0] for f in fs]
    tot = sum(ks) if k1 is None else min(sum(ks), k1)
    V = np.empty((tot, *shp[1:]), np.float32)
    for f, m in zip(fs, ks):
        if n >= tot:
            break
        V[n:n + m] = np.load(f, mmap_mode="r")[: tot - n]
        n += m
    return V


def track() -> None:
    info = json.loads((CA / "info.json").read_text())
    h, z0, rows = info["h"], info["z0"], []
    V = load()
    for k in range(len(V)):
        j0 = int((0.0 - z0) / h)
        a = V[k, j0:]
        w = np.gradient(a[..., 0], h, axis=0) - np.gradient(a[..., 1], h, axis=1)
        w = gaussian_filter(w, 2)
        jm, im = np.unravel_index(np.argmax(w[2:]), w[2:].shape)
        jm += 2
        ys, xs = np.mgrid[max(jm - 40, 0):jm + 41, max(im - 40, 0):im + 41]
        ok = (ys < w.shape[0]) & (xs < w.shape[1])
        ys, xs = ys[ok], xs[ok]
        q = w[ys, xs]
        q = np.where(q > 0.35 * q.max(), q, 0) + 1e-9
        rows.append([k * info["dt"], float((q * ys).sum() / q.sum() * h), float((q * xs).sum() / q.sum() * h), float(q.max())])
    R = np.array(rows)
    R[:8, 1], R[:8, 2] = 0.0, 0.5
    for c in (1, 2):
        R[:, c] = gaussian_filter1d(R[:, c], 3)
    v = np.gradient(R[:, 1], info["dt"])
    # circulation of the ring alone: the flux of vorticity through a half disc round the core
    out = {"dt": info["dt"], "z": R[:, 1].round(5).tolist(), "r": R[:, 2].round(5).tolist(), "w": R[:, 3].round(3).tolist(), "v": gaussian_filter1d(v, 6).round(5).tolist(),
           "w0": [round(max(LOW, z - BEHIND), 5) for z in R[:, 1]], "n": len(V), "tex": TEX, "wr": WR, "wz": WZ}
    (CA / "track.json").write_text(json.dumps(out))
    for k in range(0, len(V), 80):
        print(f"  t={R[k, 0]:5.1f}  core z={R[k, 1]:.3f} r={R[k, 2]:.3f}  speed {v[k]:.3f}  peak vorticity {R[k, 3]:.1f}")


@njit(fastmath=True, inline="always")
def vel(V, k, r, z, ih, z0):
    """bilinear velocity at (r, z), odd in r for u_r"""
    s = 1.0
    if r < 0:
        r, s = -r, -1.0
    x, y = r * ih, (z - z0) * ih
    nr, nz = V.shape[2], V.shape[1]
    if x > nr - 1.001:
        x = nr - 1.001
    if y < 0:
        y = 0.0
    if y > nz - 1.001:
        y = nz - 1.001
    i, j = int(x), int(y)
    a, b = x - i, y - j
    p, q, m, n = (1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b
    return s * (p * V[k, j, i, 0] + q * V[k, j, i + 1, 0] + m * V[k, j + 1, i, 0] + n * V[k, j + 1, i + 1, 0]), \
        p * V[k, j, i, 1] + q * V[k, j, i + 1, 1] + m * V[k, j + 1, i, 1] + n * V[k, j + 1, i + 1, 1]


@njit(parallel=True, fastmath=True, cache=True)
def back_step(Va, Vb, Vc, P, ih, z0, h):
    """every point of P one step back in time (RK4 over three stored moments); one moment at a time keeps the velocities in the cache"""
    for j in prange(P.shape[0]):
        for i in range(P.shape[1]):
            r, z = P[j, i]
            u1, w1 = vel(Va, 0, r, z, ih, z0)
            u2, w2 = vel(Vb, 0, r - 0.5 * h * u1, z - 0.5 * h * w1, ih, z0)
            u3, w3 = vel(Vb, 0, r - 0.5 * h * u2, z - 0.5 * h * w2, ih, z0)
            u4, w4 = vel(Vc, 0, r - h * u3, z - h * w3, ih, z0)
            P[j, i, 0] = abs(r - h / 6 * (u1 + 2 * u2 + 2 * u3 + u4))
            P[j, i, 1] = z - h / 6 * (w1 + 2 * w2 + 2 * w3 + w4)


def back(V, k, w0, tex, wr, wz, ih, z0, dt, to=0):
    """trace every texel of the window back from moment k to moment `to`"""
    P = np.empty((wz, wr, 2))
    P[..., 0], P[..., 1] = np.arange(wr)[None] / tex, w0 + np.arange(wz)[:, None] / tex
    m = k
    while m > to:
        q = 2 if m >= to + 2 else 1
        back_step(V[m:m + 1], V[m - 1:m] if q == 2 else V[m:m + 1], V[m - q:m - q + 1], P, ih, z0, q * dt)
        m -= q
    return P.astype(np.float32)


@njit(parallel=True, fastmath=True, cache=True)
def window_vel(V, k, w0, tex, wr, wz, ih, z0):
    out = np.empty((wz, wr, 2), np.float32)
    for j in prange(wz):
        for i in range(wr):
            out[j, i] = vel(V, k, i / tex, w0 + j / tex, ih, z0)
    return out


TH = 96                                  # the threads' dye is renewed every TH stored moments, in two overlapping turns


def threads(k0=112, k1=1000) -> None:
    """For the threads on the ring's skin: where each point was when the last two sets of dashes were let in (relative to the core at that
    moment). The two sets take turns: one fades out, wound up, while the next, fresh one fades in."""
    info, tr = json.loads((CA / "info.json").read_text()), json.loads((CA / "track.json").read_text())
    V, D, t0 = load(k1 + 1), CA / "thr", time.time()
    D.mkdir(exist_ok=True)
    for k in range(k0, k1 + 1):
        f = D / f"{k:04d}.bin"
        if f.exists():
            continue
        out = []
        for sh in (0, TH // 2):
            age = min((k + sh) % TH, k)
            X = back(V, k, tr["w0"][k], TEX, WR, WZ, 1 / info["h"], info["z0"], info["dt"], k - age)
            out += [X[..., 0], X[..., 1] - tr["z"][k - age]]
        tmp = f.with_suffix(".tmp")
        np.stack(out, -1).astype(np.float16).tofile(tmp)
        tmp.rename(f)
        if k % 80 == 0:
            print(f"  threads {k}  ({time.time() - t0:.0f} s)", flush=True)
    print("  threads: done", flush=True)


def from_tube(X):
    """how much of the water here came out of the tube"""
    s = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    return s((0.505 - X[..., 0]) / 0.02 + 0.5) * s(-X[..., 1] / 0.03 + 0.5)


FINE = 110                               # up to this moment the lip is seen very close: sharper maps
FT, FR, FZ = 640, 770, 1560


def maps(k0=0, k1=None) -> None:
    info, tr = json.loads((CA / "info.json").read_text()), json.loads((CA / "track.json").read_text())
    V, D = load(k1), CA / "map"
    D.mkdir(exist_ok=True)
    t0 = time.time()
    for k in range(k0, len(V)):
        TEX, WR, WZ = (FT, FR, FZ) if k <= FINE else (globals()[q] for q in ("TEX", "WR", "WZ"))
        f = D / f"{k:04d}.bin"
        if f.exists() and f.stat().st_size == WR * WZ * 24:
            continue
        w0 = tr["w0"][k]
        X = back(V, k, w0, TEX, WR, WZ, 1 / info["h"], info["z0"], info["dt"])
        g = [np.gradient(X[..., c], axis=a) * TEX for c in (0, 1) for a in (0, 1)]
        s = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 + g[3] ** 2
        det = np.abs(g[0] * g[3] - g[1] * g[2])
        G = np.sqrt(0.5 * (s + np.sqrt(np.maximum(s * s - 4 * det * det, 0))))            # the largest stretch
        c = from_tube(X)
        cm = gaussian_filter(np.concatenate([c[:, 8:0:-1], c], 1), 3.0 * TEX / 256)[:, 8:]            # what the eye sees once the threads are too fine
        U = window_vel(V, k, w0, TEX, WR, WZ, 1 / info["h"], info["z0"])
        # distance (in tube diameters) to the nearest water that can carry dye: from the tube, or the white layer round the lip
        near = (X[..., 0] < 0.72) & (X[..., 1] < 0.20)
        dist = distance_transform_edt(~near) / TEX
        A = np.stack([X[..., 0], X[..., 1], G, cm], -1).astype(np.float32)
        B = np.stack([U[..., 0], U[..., 1], dist, np.zeros_like(dist)], -1).astype(np.float16)
        tmp = f.with_suffix(".tmp")
        with open(tmp, "wb") as fh:
            fh.write(A.tobytes())
            fh.write(B.tobytes())
        tmp.rename(f)
        if k % 80 == 0:
            print(f"  map {k}/{len(V)}  stretch up to {np.percentile(G, 99.5):.0f}  ({time.time() - t0:.0f} s)", flush=True)
    print("  maps: done", flush=True)


@njit(parallel=True, fastmath=True, cache=True)
def forward(V, P, ih, z0, dt, n):
    out = np.empty((n, P.shape[0], 2), np.float32)
    for p in prange(P.shape[0]):
        r, z = P[p]
        for k in range(n):
            out[k, p, 0], out[k, p, 1] = r, z
            if k + 1 < n:
                u1, w1 = vel(V, k, r, z, ih, z0)
                u2, w2 = vel(V, k + 1, r + dt * u1, z + dt * w1, ih, z0)
                # Heun, then one midpoint correction
                rm, zm = r + 0.25 * dt * (u1 + u2), z + 0.25 * dt * (w1 + w2)
                a, b = vel(V, k, rm, zm, ih, z0)
                c, d = vel(V, k + 1, rm, zm, ih, z0)
                r, z = abs(r + 0.5 * dt * (a + c)), z + 0.5 * dt * (b + d)
                if z < 0 and abs(r - 0.525) < 0.035:                       # never through the glass
                    r = 0.49 if r < 0.5 else 0.562
    return out


def tracers(n=9000) -> None:
    info, tr = json.loads((CA / "info.json").read_text()), json.loads((CA / "track.json").read_text())
    V = load()
    g = np.random.default_rng(11)
    r, z = 1.7 * np.sqrt(g.random(n)), g.uniform(-3.9, 13.5, n)
    bad = (z < 0) & (np.abs(r - 0.53) < 0.045)
    r[bad] += 0.12
    T = forward(V, np.stack([r, z], 1), 1 / info["h"], info["z0"], info["dt"], len(V))
    T.astype(np.float32).tofile(CA / "tracers.bin")
    (CA / "tracers.json").write_text(json.dumps({"n": n, "k": len(V), "phi": (g.random(n) * 2 * np.pi).round(5).tolist(), "s": g.random(n).round(4).tolist()}))
    print(f"  tracers: {n} motes, {T.nbytes >> 20} MB")


def drops() -> None:
    """marked drops: one that is followed through the hole and round the ring, and a circle of ten that turns like a wheel -> drops.json"""
    info, tr = json.loads((CA / "info.json").read_text()), json.loads((CA / "track.json").read_text())
    V, out = load(760), {"dt": info["dt"]}
    Rc, Zc = np.array(tr["r"]), np.array(tr["z"])
    run = lambda X, k0, k1: forward(V[k0:k1], np.array(X, float), 1 / info["h"], info["z0"], info["dt"], k1 - k0).transpose(1, 0, 2)
    out["one"] = {"k0": 280, "p": run([(Rc[280] - rho, Zc[280]) for rho in (.14, .17, .20, .23, .26)], 280, 640).round(5).tolist()}
    # ten drops let in one after the other at the same place in the ring's own frame, so they sit evenly along one turn
    p, k = np.array(out["one"]["p"][3]), np.arange(280, 640)
    a = np.unwrap(np.arctan2(p[:, 1] - Zc[k], Rc[k] - p[:, 0]))
    m = [int(np.searchsorted(a, a[160] - 2 * np.pi * i / 10)) for i in range(10)]
    m = [round(160 - (160 - int(np.searchsorted(a, a[160] - 2 * np.pi))) * i / 10) for i in range(10)]
    out["wheel"] = {"k0": 440, "p": run([(p[i, 0], p[i, 1] - Zc[k[i]] + Zc[440]) for i in m], 440, 660).round(5).tolist()}
    # how fast the water leaves the tube, across the lip: the arrows of the "race" and "scrape" shots
    out["lip"] = [[round(vel(V, q, r, 0.05, 1 / info["h"], info["z0"])[1], 4) for r in np.arange(0, 1.0001, .05)] for q in range(0, 121)]
    (CA / "drops.json").write_text(json.dumps(out))
    for q, p in enumerate(np.array(out["one"]["p"])):
        k = np.arange(280, 640)
        a = np.unwrap(np.arctan2(p[:, 1] - np.array(tr["z"])[k], np.array(tr["r"])[k] - p[:, 0]))
        print("  drop", q, "turns per unit of time", round(float((a[-1] - a[0]) / 2 / np.pi / (len(k) * info["dt"])), 3))


def section(k, w=300):
    """a quick picture of the dye in the cross-section"""
    TEX, WR, WZ = (FT, FR, FZ) if k <= FINE else (globals()[q] for q in ("TEX", "WR", "WZ"))
    a = np.fromfile(CA / "map" / f"{k:04d}.bin", np.float32, WR * WZ * 4).reshape(WZ, WR, 4)
    r, z, G, cm = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    s = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    tube = s((0.505 - r) / 0.02 + .5) * s(-z / 0.03 + .5)
    wall = tube * s((r - 0.36) / 0.08)
    white = (1 - tube) * s((0.70 - r) / 0.05) * s((0.16 - z) / 0.04) * s((r - 0.2) / .1)
    c = np.stack([0.05 + .75 * wall + .35 * tube + .85 * white, 0.09 + .02 * tube + .85 * white, 0.14 + .03 * tube + .85 * white], -1)
    return (np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[::-1]


def look(*ts) -> None:
    from PIL import Image
    ims = [section(int(round(float(t) * 40))) for t in ts]
    (ROOT / "renders/stills").mkdir(exist_ok=True, parents=True)
    Image.fromarray(np.concatenate(ims, 1)).save(ROOT / "renders/stills/ringmap.png")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "track":
        track()
    elif a[0] == "maps":
        maps(*[int(x) for x in a[1:]])
    elif a[0] == "threads":
        threads(*[int(x) for x in a[1:]])
    elif a[0] == "tracers":
        tracers()
    elif a[0] == "drops":
        drops()
    else:
        look(*a[1:])
