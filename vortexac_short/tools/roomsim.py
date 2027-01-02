"""
tools/roomsim.py -- the same warm room twice: once under a vortex tube, once under an air conditioner.   python3 -m tools.roomsim   (about 40 s, both in parallel)

A vertical slice of a room, 1.9 x 2.5 m: incompressible flow with buoyancy (cold air is heavy), advected with a MacCormack step, pressure by cosine transform.
Both rooms start at 32 C and take in heat all the time (a hot day outside). What differs is only what the two machines really differ in:
    the tube                 air at  -9 C, one part
    the air conditioner      air at  13 C, twelve parts        (32 against 385 cubic feet a minute, config/facts.py)
The leak of heat is set so that the air conditioner just holds 24 C. One second of film is about a minute and a half in the room.
-> assets/rooms/rooms.json, rooms.bin (temperature, bytes, x then y then t, first the tube's room, then the other)
"""
from __future__ import annotations
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from numba import njit
from scipy.fft import dctn, idctn

ROOT = Path(__file__).resolve().parents[1]
NX, NY, W, H = 96, 128, 1.9, 2.5
DX, DY = W / NX, H / NY
T0, RATE, RATIO = 32.0, 0.28, 385 / 32            # start; the air conditioner changes the room's air so many times a second of film; its share
LEAK = RATE * (24 - 13) / (32 - 24) * 1.45         # heat from outside: with it, 13 C air holds the air conditioner's room at 24 C (found by trying)
G = 0.34                                          # film metres a second squared, per degree
FPS, SECS, SUB = 30, 10.0, 4


@njit(cache=True)
def samp(a, x, y):
    nx, ny = a.shape
    x = min(max(x, 0.0), nx - 1.001); y = min(max(y, 0.0), ny - 1.001)
    i, j = int(x), int(y); u, v = x - i, y - j
    return (a[i, j] * (1 - u) + a[i + 1, j] * u) * (1 - v) + (a[i, j + 1] * (1 - u) + a[i + 1, j + 1] * u) * v


@njit(cache=True)
def advect(a, u, v, dt, mode, limit):
    """mode 0: cell centres, 1: u faces, 2: v faces. MacCormack with a limiter"""
    nx, ny = a.shape
    f = np.empty_like(a); b = np.empty_like(a)
    ox, oy = (0.5, 0.5) if mode == 0 else ((0.0, 0.5) if mode == 1 else (0.5, 0.0))
    for s, src, dst in ((-1.0, a, f), (1.0, f, b)):
        for i in range(nx):
            for j in range(ny):
                px, py = i + ox, j + oy
                uu = samp(u, px, py - 0.5) * dt / DX; vv = samp(v, px - 0.5, py) * dt / DY
                mx, my = px + s * 0.5 * uu, py + s * 0.5 * vv
                uu = samp(u, mx, my - 0.5) * dt / DX; vv = samp(v, mx - 0.5, my) * dt / DY
                dst[i, j] = samp(src, px + s * uu - ox, py + s * vv - oy)
    if not limit: return f
    o = np.empty_like(a)
    for i in range(nx):
        for j in range(ny):
            px, py = i + ox, j + oy
            uu = samp(u, px, py - 0.5) * dt / DX; vv = samp(v, px - 0.5, py) * dt / DY
            x, y = min(max(px - uu - ox, 0.0), nx - 1.001), min(max(py - vv - oy, 0.0), ny - 1.001)
            k, l = int(x), int(y)
            lo = min(a[k, l], a[k + 1, l], a[k, l + 1], a[k + 1, l + 1]); hi = max(a[k, l], a[k + 1, l], a[k, l + 1], a[k + 1, l + 1])
            o[i, j] = min(max(f[i, j] + 0.5 * (a[i, j] - b[i, j]), lo), hi)
    return o


def run(which: int):
    xs, ys = (np.arange(NX) + .5) * DX, (np.arange(NY) + .5) * DY
    T = np.full((NX, NY), T0); u = np.zeros((NX + 1, NY)); v = np.zeros((NX, NY + 1))
    q = RATE * W * H / (1 if which else RATIO)                                     # area of air a second
    wid, tin, y_out = (0.80, 13.0, 1.84) if which else (0.06, -9.0, 1.72)
    m = np.abs(xs - W / 2) <= wid / 2; wid = m.sum() * DX; jo = int(y_out / DY); vin = q / wid
    src = np.zeros((NX, NY)); src[m, jo] = q / (wid * DY)
    if which: k = (np.abs(xs - W / 2) <= .40); sink = np.zeros((NX, NY)); sink[k, int(2.20 / DY)] = 1
    else: sink = np.zeros((NX, NY)); sink[:3, :4] = 1; sink[-3:, :4] = 1            # air leaves under the door
    sink *= q / (sink.sum() * DX * DY)
    lam = (2 * np.cos(np.pi * np.arange(NX) / NX) - 2)[:, None] / DX ** 2 + (2 * np.cos(np.pi * np.arange(NY) / NY) - 2)[None] / DY ** 2; lam[0, 0] = 1
    dt = 1 / (FPS * SUB); out, mean = [], []; rng = np.random.default_rng(3 + which)
    for f in range(int(FPS * SECS)):
        out.append(T.copy()); mean.append(float(T.mean()))
        for s in range(SUB):
            t = (f + s / SUB) / FPS; on = min(1.0, t / .5)
            T2 = advect(T, u, v, dt, 0, True); u2 = advect(u, u, v, dt, 1, True); v2 = advect(v, u, v, dt, 2, True); T, u, v = T2, u2, v2
            lap = np.zeros_like(T); P = np.pad(T, 1, mode="edge"); lap = (P[2:, 1:-1] + P[:-2, 1:-1] - 2 * T) / DX ** 2 + (P[1:-1, 2:] + P[1:-1, :-2] - 2 * T) / DY ** 2
            T += dt * (.0009 * lap + LEAK * (T0 - T))
            T[m, jo] = T0 + (tin - T0) * on; T[m, jo - 1] = T[m, jo]
            b = G * (T - T.mean()); v[:, 1:-1] += dt * .5 * (b[:, 1:] + b[:, :-1])
            v[:, :] *= 1 - .35 * dt; u *= 1 - .35 * dt
            wob = 1 + .10 * np.sin(5.1 * t) ; v[m, jo] = -vin * on * wob; u[1:-1][(m[1:] & m[:-1]), jo] = .10 * vin * np.sin(3.3 * t) * on
            u += rng.normal(0, .006, u.shape) * on
            u[0] = u[-1] = 0; v[:, 0] = v[:, -1] = 0
            div = (u[1:] - u[:-1]) / DX + (v[:, 1:] - v[:, :-1]) / DY - on * (src - sink); div -= div.mean()
            p = dctn(div, type=2) / lam; p[0, 0] = 0; p = idctn(p, type=2)
            u[1:-1] -= (p[1:] - p[:-1]) / DX; v[:, 1:-1] -= (p[:, 1:] - p[:, :-1]) / DY
    return np.array(out), mean


def main():
    with ProcessPoolExecutor(2) as ex: (a, ma), (b, mb) = ex.map(run, (0, 1))
    d = ROOT / "assets" / "rooms"; d.mkdir(parents=True, exist_ok=True)
    lo, hi = -10.0, 34.0; enc = lambda x: np.clip((x - lo) / (hi - lo) * 255 + .5, 0, 255).astype(np.uint8).transpose(0, 2, 1)
    (d / "rooms.bin").write_bytes(enc(a).tobytes() + enc(b).tobytes())
    (d / "rooms.json").write_text(json.dumps(dict(NX=NX, NY=NY, NT=len(a), fps=FPS, W=W, H=H, lo=lo, hi=hi, mean=[[round(x, 2) for x in ma], [round(x, 2) for x in mb]])))
    print("mean of the tube's room", [round(ma[int(s * FPS)], 1) for s in (1, 2, 4, 6, 8, 9.9)], " air conditioner's", [round(mb[int(s * FPS)], 1) for s in (1, 2, 4, 6, 8, 9.9)])
    if "sheet" in sys.argv:
        from PIL import Image
        rows = []
        for q in (a, b):
            rows.append(np.concatenate([np.pad(q[min(len(q) - 1, int(s * FPS))].T[::-1], 2, constant_values=34) for s in (.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 9.9)], 1))
        im = np.concatenate(rows, 0); x = np.clip((im - 27) / 10, -1, 1)[..., None]
        c = np.where(x < 0, np.array([230, 235, 240]) * (1 + x) - x * np.array([20, 70, 190]), np.array([230, 235, 240]) * (1 - x) + x * np.array([190, 20, 20]))
        Image.fromarray(c.astype(np.uint8)).resize((im.shape[1] * 2, im.shape[0] * 2)).save(sys.argv[sys.argv.index("sheet") + 1])


if __name__ == "__main__": main()
