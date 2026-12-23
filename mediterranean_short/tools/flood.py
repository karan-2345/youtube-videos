"""
tools/flood.py -- the Gibraltar breach as a real shallow-water simulation on the real relief of the strait.
    python3 -m tools.flood  -> assets/flood/fNNN.png (R sqrt depth, G/B velocity), terrain.png (height hi/lo, notch), meta.json
The strait is closed by a low land bridge; the Atlantic spills over a notch that the water itself deepens, as in
Garcia-Castellanos et al. 2009. Local-inertia scheme (de Almeida 2012), 300 m cells, tens of thousands of steps in numba.
"""
import json, sys, time
import numpy as np
from numba import njit, prange
from PIL import Image
from scipy import ndimage as ni
from tools.relief import ROOT
OUT = ROOT / "assets" / "flood"
LON, LAT = (-6.3, -4.5), (36.45, 35.55)
KM = (161.7, 100.1); NX, NY = 540, 334
DX = KM[0] * 1000 / NX

@njit(parallel=True, fastmath=True)
def step(z, d, qx, qy, dt, dx, n):
    g = 9.81; NY, NX = z.shape
    nqx = qx.copy(); nqy = qy.copy()
    for j in prange(NY):
        for i in range(1, NX):
            e0 = z[j, i-1] + d[j, i-1]; e1 = z[j, i] + d[j, i]
            hf = max(e0, e1) - max(z[j, i-1], z[j, i])
            if hf > 0.05:
                q = 0.8 * qx[j, i] + 0.1 * ((qx[j, i-1] if i > 1 else qx[j, i]) + (qx[j, i+1] if i < NX-1 else qx[j, i]))
                v = (q - g * hf * dt * (e1 - e0) / dx) / (1 + g * dt * n * n * abs(qx[j, i]) / hf ** (7/3))
                m = hf * min(70., 1.6 * (g * hf) ** 0.5 + 12.); nqx[j, i] = min(max(v, -m), m)
            else: nqx[j, i] = 0.
    for j in prange(1, NY):
        for i in range(NX):
            e0 = z[j-1, i] + d[j-1, i]; e1 = z[j, i] + d[j, i]
            hf = max(e0, e1) - max(z[j-1, i], z[j, i])
            if hf > 0.05:
                q = 0.8 * qy[j, i] + 0.1 * ((qy[j-1, i] if j > 1 else qy[j, i]) + (qy[j+1, i] if j < NY-1 else qy[j, i]))
                v = (q - g * hf * dt * (e1 - e0) / dx) / (1 + g * dt * n * n * abs(qy[j, i]) / hf ** (7/3))
                m = hf * min(70., 1.6 * (g * hf) ** 0.5 + 12.); nqy[j, i] = min(max(v, -m), m)
            else: nqy[j, i] = 0.
    # never take more water out of a cell than it holds
    k = np.ones_like(d)
    for j in prange(NY):
        for i in range(NX):
            o = 0.
            if i < NX-1: o += max(nqx[j, i+1], 0.)
            if i > 0: o += max(-nqx[j, i], 0.)
            if j < NY-1: o += max(nqy[j+1, i], 0.)
            if j > 0: o += max(-nqy[j, i], 0.)
            o *= dt / dx
            if o > d[j, i]: k[j, i] = d[j, i] / o
    for j in prange(NY):
        for i in range(1, NX): nqx[j, i] *= k[j, i-1] if nqx[j, i] > 0 else k[j, i]
    for j in prange(1, NY):
        for i in range(NX): nqy[j, i] *= k[j-1, i] if nqy[j, i] > 0 else k[j, i]
    for j in prange(NY):
        for i in range(NX):
            s = nqx[j, i] - (nqx[j, i+1] if i < NX-1 else nqx[j, i]) + nqy[j, i] - (nqy[j+1, i] if j < NY-1 else nqy[j, i])
            d[j, i] = max(d[j, i] + dt * s / dx, 0.)
    return nqx, nqy

def build():
    h = np.load(ROOT / "renders/cache/gib.npy").astype(np.float64)
    h = ni.zoom(h, (NY / h.shape[0], NX / h.shape[1]), order=1)
    lon = np.linspace(*LON, NX); lat = np.linspace(*LAT, NY); LO, LA = np.meshgrid(lon, lat)
    X = (LO - LON[0]) / (LON[1] - LON[0]) * KM[0]; Y = (LAT[0] - LA) / (LAT[0] - LAT[1]) * KM[1]          # km, y south
    ax = (-5.60 - LON[0]) / 1.8 * KM[0]; ay = (LAT[0] - 35.93) / 0.9 * KM[1]                                # the sill, off Tarifa
    rng = np.random.default_rng(4)
    nz = sum(ni.gaussian_filter(rng.standard_normal(h.shape), s) * s * a for s, a in ((14, 1.0), (6, 0.9), (2.5, 0.8)))
    nz /= nz.std()
    e = (X - ax - 1.5 * np.sin(Y / 6)) 
    near = np.exp(-((Y - ay) / 26) ** 4)
    ridge = 75 * np.exp(-(e / 6.5) ** 2) - 0.0
    east = np.clip((X - ax) / 60, 0, 1)
    # rough, gullied slopes east of the sill (the sea floor data is smooth at this scale)
    under = h < 5
    hh = np.where(under, h + nz * (22 + 55 * east) , h)
    hh = np.where(under & (X > ax), hh - 260 * np.clip((X - ax - 4) / 45, 0, 1) , hh)                       # deeper, as before the later sediments
    closed = np.where(under, np.maximum(hh, ridge * near + (1 - np.exp(-(e / 6.5) ** 2)) * -4000 + nz * 7), hh)
    # the Atlantic side: no land in the way of the water
    closed = np.where(under & (X < ax - 3), np.minimum(closed, hh * 1.0 + 60 * np.exp(-(e / 5) ** 2)), closed)
    cy = ay + 1.2 * np.sin(X / 5.5) + 0.05 * (X - ax)                                                       # the channel the flood cuts
    wd = 2.6 + 0.075 * np.clip(X - ax, 0, 60)
    notch = np.exp(-(np.abs(Y - cy) / wd) ** 2.6) * np.clip((X - ax + 13) / 6, 0, 1) * np.clip(1 - (X - ax - 22) / 30, 0, 1)
    return closed, notch, X, Y, ax, ay

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    base, notch, X, Y, ax, ay = build()
    T = 5.2 * 3600; NF = 96; CUT0, CUT1 = 77., 330.
    cut = lambda t: CUT0 + (CUT1 - CUT0) * np.clip(t / (0.62 * T), 0, 1) ** 1.8
    z = base - notch * cut(0)
    d = np.where((X < ax) & (z < 0), -z, 0.); 
    lab, _ = ni.label(d > 0); d = np.where(lab == lab[NY // 2, 3], d, 0.)
    qx = np.zeros_like(z); qy = np.zeros_like(z); t = 0.; k = 0; t0 = time.time(); peak = 0
    while k < NF:
        if t >= k * T / (NF - 1) - 1e-6:
            u = np.where(d > 0.3, 0.5 * (qx + np.roll(qx, -1, 1)) / np.maximum(d, 0.8), 0); v = np.where(d > 0.3, 0.5 * (qy + np.roll(qy, -1, 0)) / np.maximum(d, 0.8), 0)
            R = np.clip(np.sqrt(d / 1600) * 255, 0, 255); G = np.clip(128 + u * 1.7, 0, 255); B = np.clip(128 + v * 1.7, 0, 255)
            Image.fromarray(np.stack([R, G, B], -1).round().astype(np.uint8)).save(OUT / f"f{k:03d}.png")
            i = int((ax + 6) / KM[0] * NX); q = qx[:, i].sum() * DX; peak = max(peak, q)
            if k % 12 == 0: print(f"frame {k} t {t/3600:.2f} h flow {q:.2e} m3/s  front {X[(d > 1) & (X > ax)].max() if ((d>1)&(X>ax)).any() else 0:.0f} km  {time.time()-t0:.0f} s", flush=True)
            k += 1
        dmax = 700.; dt = 0.45 * DX / np.sqrt(9.81 * dmax)
        z = base - notch * cut(t)
        qx, qy = step(z, d, qx, qy, dt, DX, 0.032)
        sea = X < 4; d[sea] = np.maximum(-z[sea], 0)                                     # the ocean never runs out
        out = X > KM[0] - 1; d[out] = np.minimum(d[out], 2); 
        t += dt
    b16 = np.clip((base + 3000) * 12, 0, 65535).astype(np.uint16)
    Image.fromarray(np.stack([b16 >> 8, b16 & 255, (notch * 255).astype(np.uint16)], -1).astype(np.uint8)).save(OUT / "terrain.png")
    json.dump({"nx": NX, "ny": NY, "km": KM, "frames": NF, "hours": T / 3600, "sill": [ax, ay], "cut": [float(cut(i * T / (NF - 1))) for i in range(NF)], "peak": float(peak)}, open(OUT / "meta.json", "w"))
    print("peak flow %.2e m3/s" % peak)
main()
