"""
tools/flow.py -- the water of every shot: a 2D fluid simulation of the real channel, recorded once per film frame.

    python3 -m tools.flow plan               -> assets/valve/plan.{bin,json}: the channel's distance fields (scene, cutter, water)
    python3 -m tools.flow run fwd rev ...    -> renders/cache/flow/<name>/{f00000.bin ..., p.bin, seq.json}
    python3 -m tools.flow sheet fwd 0 30 60  -> a quick look at some frames (renders/cache/flow/<name>.png)

A frame holds 4 bytes a point: white dye, crimson (water that a loop has turned back), speed, and swirl. p.bin holds the
tracer particles. Time in a sequence is film time; `rate(t)` says how many solver steps a film second takes, so slow
motion is really simulated slowly. One unit is the width of the channel.
"""

from __future__ import annotations

import json
import shutil
import sys
import time
from pathlib import Path

import numpy as np
from numba import njit, prange

from tools import lbm, valve2d

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "renders" / "cache" / "flow"
AST = ROOT / "assets" / "valve"
FPS = 60
P = valve2d.P
Y0, Y1, XW = -6.0, 51.0, 3.7                                  # the block along y, half the stored width


@njit(parallel=True, fastmath=True, cache=True)
def advect(D, E, wet, ux, uy, r, k, x0):
    """move the dye D along (ux, uy) (solver grid) for a displacement factor k (dye cells per velocity unit); r = solver cells per dye cell, x0 = where the dye grid starts, in solver cells"""
    ny, nx, nc = D.shape
    my, mx = ux.shape
    for j in prange(ny):
        for i in range(nx):
            if not wet[j, i]:
                for c in range(nc):
                    E[j, i, c] = 0
                continue

            def vel(y, x):
                fy, fx = (y + 0.5) * r - 0.5, (x + 0.5) * r - 0.5 + x0
                a, b = int(np.floor(fy)), int(np.floor(fx))
                v, u = fy - a, fx - b
                a0, a1 = min(max(a, 0), my - 1), min(max(a + 1, 0), my - 1)
                b0, b1 = min(max(b, 0), mx - 1), min(max(b + 1, 0), mx - 1)
                w00, w01, w10, w11 = (1 - v) * (1 - u), (1 - v) * u, v * (1 - u), v * u
                return (ux[a0, b0] * w00 + ux[a0, b1] * w01 + ux[a1, b0] * w10 + ux[a1, b1] * w11,
                        uy[a0, b0] * w00 + uy[a0, b1] * w01 + uy[a1, b0] * w10 + uy[a1, b1] * w11)
            u, v = vel(j, i)
            u, v = vel(j - 0.5 * k * v, i - 0.5 * k * u)
            x, y = i - k * u, j - k * v
            a, b = int(np.floor(y)), int(np.floor(x))
            fy, fx = y - a, x - b
            ok = 1 <= a < ny - 2 and 1 <= b < nx - 2
            if ok:
                for q in range(-1, 3):
                    for s in range(-1, 3):
                        if not wet[a + q, b + s]:
                            ok = False
            if ok:
                wx = (-0.5 * fx + fx * fx - 0.5 * fx ** 3, 1 - 2.5 * fx * fx + 1.5 * fx ** 3, 0.5 * fx + 2 * fx * fx - 1.5 * fx ** 3, -0.5 * fx * fx + 0.5 * fx ** 3)
                wy = (-0.5 * fy + fy * fy - 0.5 * fy ** 3, 1 - 2.5 * fy * fy + 1.5 * fy ** 3, 0.5 * fy + 2 * fy * fy - 1.5 * fy ** 3, -0.5 * fy * fy + 0.5 * fy ** 3)
                for c in range(nc):
                    t, lo, hi = 0.0, 1e9, -1e9
                    for q in range(4):
                        for s in range(4):
                            z = D[a + q - 1, b + s - 1, c]
                            t += z * wy[q] * wx[s]
                            if 1 <= q <= 2 and 1 <= s <= 2:
                                lo, hi = min(lo, z), max(hi, z)
                    E[j, i, c] = min(max(t, lo), hi)
            else:
                ws = 0.0
                acc = np.zeros(nc, np.float32)
                for q in range(2):
                    for s in range(2):
                        aa, bb = min(max(a + q, 0), ny - 1), min(max(b + s, 0), nx - 1)
                        if wet[aa, bb]:
                            w = (fy if q else 1 - fy) * (fx if s else 1 - fx)
                            ws += w
                            for c in range(nc):
                                acc[c] += w * D[aa, bb, c]
                for c in range(nc):
                    E[j, i, c] = acc[c] / ws if ws > 1e-4 else D[j, i, c]


@njit(parallel=True, fastmath=True, cache=True)
def particles(px, py, st, ux, uy, sdf, c, x0, y0, k, n):
    """n small steps of the tracer particles (units); st: 1 alive"""
    my, mx = ux.shape
    for i in prange(px.size):
        if st[i] == 0:
            continue
        for _ in range(n):
            fx, fy = (px[i] - x0) * c - 0.5, (py[i] - y0) * c - 0.5
            a, b = int(np.floor(fy)), int(np.floor(fx))
            if a < 0 or b < 0 or a >= my - 1 or b >= mx - 1:
                st[i] = 0
                break
            v, u = fy - a, fx - b
            w00, w01, w10, w11 = (1 - v) * (1 - u), (1 - v) * u, v * (1 - u), v * u
            px[i] += k * (ux[a, b] * w00 + ux[a, b + 1] * w01 + ux[a + 1, b] * w10 + ux[a + 1, b + 1] * w11)
            py[i] += k * (uy[a, b] * w00 + uy[a, b + 1] * w01 + uy[a + 1, b] * w10 + uy[a + 1, b + 1] * w11)
            s = sdf[a, b] * w00 + sdf[a, b + 1] * w01 + sdf[a + 1, b] * w10 + sdf[a + 1, b + 1] * w11
            if s > -0.045:                                                   # keep them off the wall
                gx, gy = (sdf[a, b + 1] - sdf[a, b]) * c, (sdf[a + 1, b] - sdf[a, b]) * c
                px[i] -= gx * (s + 0.045)
                py[i] -= gy * (s + 0.045)


def grid(c, x, y):
    return (np.arange(int(round((x[1] - x[0]) * c))) + 0.5) / c + x[0], (np.arange(int(round((y[1] - y[0]) * c))) + 0.5) / c + y[0]


# ---------------------------------------------------------------- the channels
def straight(x, y):
    X, _ = np.meshgrid(x, y)
    return (np.abs(X) - 0.5).astype(np.float32)


FIN = dict(pitch=1.5, half=0.11, tip=0.10)                                    # the walls of problem 3: from alternate sides


def fins(x, y, out):
    """out 0..1: how far the walls have slid in"""
    X, Y = np.meshgrid(x, y)
    d = np.abs(X) - 0.5
    k = np.floor(Y / FIN["pitch"])
    s = np.where(k % 2 == 0, 1.0, -1.0)
    yc = (k + 0.5) * FIN["pitch"]
    edge = 0.52 - out * (0.52 + FIN["tip"])                                   # x of the wall's end, on its own side
    wall = np.maximum(np.abs(Y - yc) - FIN["half"], edge - s * X)
    return np.maximum(d, -wall).astype(np.float32)


def valve(x, y, loops=None):
    return valve2d.fields(P, x, y, loops)


sm = lambda t, a, b: (lambda u: u * u * (3 - 2 * u))(min(1.0, max(0.0, (t - a) / (b - a))))

A = json.loads((ROOT / "renders/cache/scene.json").read_text())["anchors"]
CUT = dict(json.loads((ROOT / "renders/cache/scene.json").read_text())["shots"]["cuts"])
D_ = A["duration"]
G = lambda c: 5.6e-4 / c                                                       # the push that gives about 0.08 cells a step forwards
K_ = 0.62                                                                       # both ways the same push, and gentle enough for the solver
MID = 5 * P["pitch"]                                                            # the loop that is built first, in the middle of the block
TS = 4160                                                                       # solver steps in one shake (c = 32)

# name: geometry, solver cells a unit, dye points a unit, y range, film seconds, spin-up seconds, push(t), steps a film second(t)
SEQ = {
    # through all eleven loops, the easy way: the hook (u = t) and the last shot (u = t - D) are one piece of it
    "fwd": dict(geo="valve", c=32, d=40, y=(Y0, Y1), T=(CUT["last"] - D_ - 0.1, CUT["flapin"] + 0.1), spin=5.0, push=lambda t: K_ * G(32), rate=lambda t: 3700, white="up", needles=1, reach=0.60),
    # and the hard way
    "rev": dict(geo="valve", c=32, d=40, y=(Y0, Y1), T=(0.0, 7.2), spin=5.0, push=lambda t: -K_ * G(32), rate=lambda t: 3700, white="down", red=1, needles=2, reach=0.60),
    # the empty pipe: up, and then straight back down
    "pipe": dict(geo="pipe", c=40, d=48, y=(0.0, 24.0), T=(CUT["empty"] - 0.1, CUT["fins"] + 0.1), spin=2.0, push=lambda t: G(40) * (0.35 if t < A["backw"] - 0.75 else -9.0 if t < A["backw"] + 0.05 else -0.5), rate=lambda t: 3600, white="both", nu=0.0010, tred=9),
    # walls slide in while the water is on its way back
    "finsdown": dict(geo="fins", c=40, d=48, y=(0.0, 24.0), T=(CUT["fins"] - 0.1, CUT["both"] + 0.1), spin=2.0, push=lambda t: -G(40) * (0.4 if t < A["putwalls"] else 1.6), rate=lambda t: 3600, white="both", needles=1, reach=0.50, twhite=2.4, nu=0.0012, fins=lambda t: sm(t, A["putwalls"] - 0.10, A["putwalls"] + 0.55)),
    # the same walls, the good direction; then they are pulled out again
    "finsup": dict(geo="fins", c=40, d=48, y=(0.0, 24.0), T=(CUT["both"] - 0.1, CUT["carve"] + 0.1), spin=2.0, push=lambda t: G(40) * (1.6 if t < A["open"] - 0.1 else 2.2 if t < A["open"] + 0.6 else 0.5), rate=lambda t: 3600, white="both", needles=1, reach=0.50, twhite=2.4, nu=0.0012, fins=lambda t: 1 - sm(t, A["keep"] - 0.05, A["open"] + 0.10)),
    # one loop: forwards it is passed by, backwards (slow motion) it is entered
    "onefwd": dict(geo="valve", loops=[5], c=48, d=72, y=(MID - 15.0, MID + 11.0), T=(CUT["past"] - 0.1, CUT["return"] + 0.1), spin=4.0, push=lambda t: 0.45 * G(48), rate=lambda t: 3900, white="up", np=2600, needles=1, reach=0.60),
    "onerev": dict(geo="valve", loops=[5], c=48, d=72, y=(MID - 15.0, MID + 11.0), T=(CUT["return"] - 0.1, CUT["add"] + 0.1), spin=0, seed=1, push=lambda t: 0 if t < A["tries"] - 0.25 else -G(48) * (2.6 if t < A["tries"] + 0.95 else 0.75), rate=lambda t: 3000, white="down", red=1, redon=lambda t: t > A["comeback"], tred=2.6, np=2600, nu=0.0026, cs=0.16),
    # the ordinary valve: up through the open flap, then back against it, again and again (the flap's angle comes from tools/export.py)
    "flap": dict(geo="flap", c=26, d=36, y=(-13.0, 16.5), T=(CUT["flapin"] - 0.1, CUT["empty"] + 0.1), spin=2.0, push=lambda t: 5.2e-5 * flap_push(t), rate=lambda t: 4800, white="both", nu=0.0040, cs=0.16, hold=lambda t: 0.075 if t < slam1() - 0.20 else None, np=4200, wide=1.45),
    # shaken: quick pulses, one push and one pull in slow motion, quick pulses
    "pulse": dict(geo="valve", c=32, d=40, y=(Y0, Y1), T=(CUT["pulses"] - 0.1, CUT["patent"] + 0.1), spin=1.6, push=lambda t: 1.18e-4 * 20 / 32 * 2.6 * np.sin(2 * np.pi * PH(t)), rate=lambda t: TS * shake_rate(t), white="both", needles=1, soft=1, dyepre=2.5, twhite=2.2, red=1, redon=lambda t: 0.68 < (PH(t) % 1) or (PH(t) % 1) < 0.2, tred=0.9),
}


def slam1():
    from tools.export import slams
    return slams(A)[0]


def flap_push(t):
    """up while the flap stands open, back down as it shuts; once it is worn, always back down: it leaks"""
    from tools.export import slams
    S = slams(A)
    for i, s in enumerate(S):
        if t < s + 0.10:
            return -1.7 if t > s - (0.20 if i < 3 else 0.12) else (0.15 if i == 0 else 1.2)
    return -1.0 if t < A["throwit"] + 0.05 else 0.6


def PH(t):
    from tools.export import phase
    if t < (t0 := A["pulse"] - 0.95):                                             # before the shot the shaker runs on evenly
        return PH(t0) - 2.3 * (t0 - t)
    return _PH[int(round(t * 1000))] if (k := int(round(t * 1000))) in _PH else _PH.setdefault(k, phase(A, t))


_PH: dict = {}


def shake_rate(t):
    """shakes a second, straight from the clock's own speed (its phase is stepped, so a small difference of it is often zero)"""
    from tools.export import _rate
    return 2.3 if t < A["pulse"] - 0.95 else _rate(A, t)


def calm(u):
    """the solver's speeds without its two-cell checkerboard (a 1-2-1 filter both ways takes out exactly that)"""
    v = u.copy()
    v[1:-1] = 0.25 * (u[:-2] + u[2:]) + 0.5 * u[1:-1]
    w = v.copy()
    w[:, 1:-1] = 0.25 * (v[:, :-2] + v[:, 2:]) + 0.5 * v[:, 1:-1]
    return w


def run(name, preview=False):
    q = SEQ[name]
    c, d = q["c"], q["d"]
    x, y = grid(c, (-4.3, 4.3), q["y"])
    xd, yd = grid(d, (-XW, XW), q["y"])
    arcs = None
    if q["geo"] == "valve":
        f, g = valve(x, y, q.get("loops")), valve(xd, yd, q.get("loops"))
        sdf, sd = f["all"], g["all"]
        arcs = np.where((g["loop"] < 0.02) & (g["main"] > 0.0), np.clip((g["arc"] - 1.0) / 1.6, 0, 1), 0).astype(np.float32)      # the way into a loop: the water reddens as it goes round
    elif q["geo"] == "flap":
        from tools.export import flap_angle
        cav = [valve2d.flap_cavity(*np.meshgrid(x, y)), valve2d.flap_cavity(*np.meshgrid(xd, yd))]
        mv = lambda t: cav if t > A["throwit"] else [np.maximum(cav[k], -valve2d.flap_disc(*np.meshgrid(*g_), flap_angle(A, t), 0.0 if t < A["wears"] - 0.4 else 0.22)) for k, g_ in enumerate(((x, y), (xd, yd)))]
        sdf, sd = mv(q["T"][0])
    elif q["geo"] == "pipe":
        sdf, sd = straight(x, y), straight(xd, yd)
    else:
        sdf, sd = fins(x, y, q["fins"](q["T"][0])), fins(xd, yd, q["fins"](q["T"][0]))
    nu = q.get("nu", 0.0018)
    S = lbm.Sim(sdf > 0, nu, q.get("cs", 0.12))
    t0, t1 = q["T"]
    nf = int(round((t1 - t0) * FPS))
    mid_ = sdf < -0.3 * q.get("wide", 0.5) / 0.5

    def push(t):
        """the push at t; where a sequence says hold, just enough to keep the stream at that mean speed (a wide pipe runs away otherwise)"""
        v = q["hold"](t) if q.get("hold") else None
        return q["push"](t) if v is None else 2.0e-5 * float(np.clip((v - S.uy[mid_].mean()) / 0.02, -1, 1))

    if q["spin"]:
        for k in range(int(q["spin"] * 60)):
            S.run(int(round(q["rate"](t0 - q["spin"] + k / 60) / 60)), push(t0 - q["spin"] + k / 60) if name in ("pulse", "flap") else q["push"](t0))
    D, E = np.zeros((*sd.shape, 2), np.float32), np.zeros((*sd.shape, 2), np.float32)
    wet = sd < 0
    rng = np.random.default_rng(5)
    XD, YD = np.meshgrid(xd, yd)
    lane = 0.0                                                                  # dye lanes: thin white threads let in at the inlet
    wide = q.get("wide", 0.5) / 0.5
    for a, w in ((-0.27, 0.050), (0.0, 0.062), (0.27, 0.050)) if wide == 1 else [(k * 0.135, 0.030) for k in range(-3, 4)]:
        lane = np.maximum(lane, np.clip(1.5 - np.abs(XD - a * wide) / (w * wide), 0, 1))
    lo, hi = YD < q["y"][0] + 0.8, YD > q["y"][1] - 0.8
    inlet = lo if q["white"] == "up" else hi if q["white"] == "down" else lo | hi
    if q["geo"] == "valve":                                                       # the lanes follow the zigzag
        mid = np.abs(g["main"] + 0.5)
        lane = np.maximum(np.clip(1.5 - mid / 0.062, 0, 1), np.clip(1.5 - np.abs(mid - 0.27) / 0.050, 0, 1))
    fade = 1.0
    if q.get("needles"):                                                            # more dye needles along the way, or the threads are gone after a few loops (or gaps
        zig = q["geo"] == "valve"                                               # between the walls). Each one takes hold gradually, over its whole reach:
        at = [(i + 0.40) * P["pitch"] for i in range(-1, P["n"] + 1, q["needles"])] if zig else np.arange(0, 25, 3.0)
        fade = np.clip(1.6 - 1.6 * np.min([np.abs(YD - v) for v in at], 0) / q.get("reach", 0.30), 0, 1 if q.get("soft") else 1.6)        # a needle with a hard end draws a straight line across the water
        inlet = (fade > 0) & (g["main"] < 0 if zig else True)
        hold = (0.30 * np.clip(fade / 1.6, 0, 1) ** 1.5)[inlet]                       # the share of the passing dye that is replaced in one small step
    run_, core = 0.0, (np.abs(sdf + 0.5) < 0.2) if q["geo"] == "valve" else (sdf < -0.3 * wide)
    dash = lambda s: 0.12 + 0.88 * np.clip(0.5 + 1.6 * np.sin((yd - s) * 2 * np.pi / (2.6 * wide ** 0.5)), 0, 1)[:, None]          # the threads are let in in dashes, so that their motion shows
    if q.get("seed") or q["geo"] != "valve":
        D[..., 0] = lane * dash(0.0) * wet
    npt = q.get("np", 4200)
    area = np.argwhere(wet)
    pick = area[rng.integers(0, len(area), npt)]
    px, py = (xd[pick[:, 1]] + rng.uniform(-.5, .5, npt) / d).astype(np.float32), (yd[pick[:, 0]] + rng.uniform(-.5, .5, npt) / d).astype(np.float32)
    st, gen = np.ones(npt, np.uint8), np.zeros(npt, np.uint8)
    pre = 0 if not q["spin"] else int(q.get("dyepre", 5.0) * FPS)                # let the dye fill the channel before the first frame
    dst = OUT / name
    shutil.rmtree(dst, ignore_errors=True)
    dst.mkdir(parents=True)
    rec, tw, acc, umax = [], time.time(), 0.0, 0.0
    sub = q.get("sub", 4)
    for fr in range(-pre, nf):
        t = t0 + fr / FPS
        if q["geo"] in ("fins", "flap"):
            both = (fins(x, y, q["fins"](t)), fins(xd, yd, q["fins"](t))) if q["geo"] == "fins" else mv(max(t, q["T"][0]))
            s2 = both[0]
            ns = (s2 > 0).astype(np.uint8)
            ns[:, 0] = ns[:, -1] = 1
            fresh = (S.solid == 1) & (ns == 0)
            if (ns != S.solid).any():
                S.f[:, fresh] = lbm.W[:, None]
                S.ux[ns == 1] = 0
                S.uy[ns == 1] = 0
                S.solid[:] = ns
                sdf, sd = both
                wet = sd < 0
                if q["geo"] == "flap" and t < A["throwit"]:                             # the fast flap sweeps its whole path clean, or it leaves a comb of dye
                    a0, a1 = flap_angle(A, t - 1 / FPS), flap_angle(A, t)
                    if abs(a1 - a0) > 0.02:
                        for k in range(10):
                            D[valve2d.flap_disc(XD, YD, a0 + (a1 - a0) * k / 9, 0.0 if t < A["wears"] - 0.4 else 0.22) < 0.05, 0] = 0
        if fr >= 0:                                                               # record, then move on
            ux, uy = (calm(S.ux), calm(S.uy)) if q["geo"] == "flap" else (S.ux, S.uy)
            sp = np.hypot(ux, uy) * c                                           # cells/step -> per step in 1/c... kept relative below
            vor = np.zeros_like(sp)
            vor[1:-1, 1:-1] = (uy[1:-1, 2:] - uy[1:-1, :-2]) - (ux[2:, 1:-1] - ux[:-2, 1:-1])
            iy, ix = np.clip(((yd - q["y"][0]) * c).astype(int), 0, len(y) - 1), np.clip(((xd + 4.3) * c).astype(int), 0, len(x) - 1)
            o = np.empty((*sd.shape, 4), np.uint8)
            o[..., 0], o[..., 1] = np.clip(D[..., 0] * 255, 0, 255), np.clip(D[..., 1] * 255, 0, 255)
            o[..., 2] = np.clip(sp[np.ix_(iy, ix)] / c / 0.25 * 255, 0, 255)
            o[..., 3] = np.clip(128 + vor[np.ix_(iy, ix)] * c / 32 * 1600, 0, 255)
            if q["geo"] != "flap":                                                  # no checkerboard in the swirl either
                o[..., 3] = np.rint(calm(o[..., 3].astype(np.float32)))
            o.tofile(dst / f"f{fr:05d}.bin")
            rec.append(np.stack([np.clip((px + 4.3) / 8.6 * 65535, 0, 65535).astype(np.uint16), np.clip((py - q["y"][0]) / (q["y"][1] - q["y"][0]) * 65535, 0, 65535).astype(np.uint16), gen.astype(np.uint16)], 1))
        steps = q["rate"](t) / FPS
        for k in range(sub):
            acc += steps / sub
            n = int(acc)
            acc -= n
            if n:
                S.run(n, push(t + (k + 0.5) / sub / FPS))
            ux, uy = (calm(S.ux), calm(S.uy)) if q["geo"] == "flap" else (S.ux, S.uy)
            advect(D, E, wet, ux, uy, c / d, steps / sub * d / c, (4.3 - XW) * c)
            D, E = E, D
            if q["geo"] == "flap" and A["wears"] < t < A["throwit"]:                     # the leak shows: white where it forces its way past the worn edge
                D[(XD > 1.7) & (XD < 2.9) & (YD > 0.5) & (YD < 0.9) & wet, 0] = 0.95
            if q["white"]:
                run_ += steps / sub / c * float(S.uy[core].mean())
                new = (lane * dash(run_) * wet)[inlet]
                if q.get("soft"):                                                       # shaken water: dye is only added, never wiped
                    new = np.maximum(D[inlet, 0], new * fade[inlet])
                elif q.get("needles"):
                    new = D[inlet, 0] + (new - D[inlet, 0]) * hold
                D[inlet, 0] = new
            if q.get("red"):
                m = arcs if not callable(q.get("redon")) or q["redon"](t) else None
                if m is not None:
                    D[..., 1] += (1 - D[..., 1]) * (1 - np.exp(-m * q.get("kred", 7.0) / FPS / sub))
            particles(px, py, st, ux, uy, sdf, c, -4.3, q["y"][0], steps / sub / c / 3, 3)
        # crimson fades back into the stream; the white threads thin out slowly; foam is born where the water is torn
        D[..., 1] *= np.exp(-1 / FPS / q.get("tred", 1.1))
        D[..., 0] *= np.exp(-1 / FPS / q.get("twhite", 6.0))
        dead = np.flatnonzero((st == 0) | (py < q["y"][0] + 0.15) & (S.uy.mean() < 0) | (py > q["y"][1] - 0.15) & (S.uy.mean() > 0))
        if dead.size:                                                             # new particles come in with the water
            up = S.uy.mean() > 0
            px[dead] = rng.uniform(-0.42, 0.42, dead.size)
            py[dead] = (q["y"][0] + rng.uniform(0.16, 0.5, dead.size)) if up else (q["y"][1] - rng.uniform(0.16, 0.5, dead.size))
            st[dead] = 1
            gen[dead] = (gen[dead] + 1) % 250
        umax = max(umax, float(np.abs(S.uy).max()))
    np.stack(rec).tofile(dst / "p.bin")
    meta = dict(name=name, w=len(xd), h=len(yd), frames=nf, t0=t0, t1=t1, fps=FPS, x=[-XW, XW], y=list(q["y"]), np=npt, d=d, geo=q["geo"])
    (dst / "seq.json").write_text(json.dumps(meta))
    print(f"  {name}: {nf} frames, {len(xd)} x {len(yd)}, fastest {umax:.3f}, mean flow {S.flux() / c:.4f}, {time.time() - tw:.0f} s", flush=True)


def look(o):
    """a quick picture of a recorded frame, close to the scene's own colours"""
    w, r, s, v = [o[..., k].astype(np.float32) / 255 for k in range(4)]
    c = np.stack([0.02 + 0.05 * s, 0.10 + 0.22 * s, 0.34 + 0.35 * s], -1) * (1 + 1.2 * (v - 0.5))[..., None]
    c = c + (np.array([0.9, 0.95, 1.0]) - c) * (w ** 0.8)[..., None] * 0.9
    k = np.clip((r - 0.15) / 0.5, 0, 1)[..., None]
    return np.clip(c + (np.array([0.80, 0.05, 0.08]) - c) * k * 0.85, 0, 1)


def sheet(name, frames, y=None):
    from PIL import Image
    m = json.loads((OUT / name / "seq.json").read_text())
    ims = []
    for f in frames:
        o = np.fromfile(OUT / name / f"f{int(f):05d}.bin", np.uint8).reshape(m["h"], m["w"], 4)
        if y:
            a, b = [int((v - m["y"][0]) * m["d"]) for v in y]
            o = o[a:b]
        im = look(o)
        im[(o[..., 2] == 0) & (o[..., 0] == 0) & (o[..., 1] == 0)] = 0.72
        ims.append((im[::-1] ** 0.8 * 255).astype(np.uint8))
    Image.fromarray(np.hstack(ims)).save(OUT / f"{name}.png")
    print(OUT / f"{name}.png", ims[0].shape)


def plan():
    """assets/valve/plan.bin: float16 RGBA maps of (open middle, loops, distance along the loop, both joined), and the straight channel is known"""
    AST.mkdir(parents=True, exist_ok=True)
    d = 24
    x, y = grid(d, (-XW, XW), (Y0, Y1))
    f = valve(x, y)
    a = np.stack([f["main"], f["loop"], f["arc"], f["all"]], -1).astype(np.float16)
    a.tofile(AST / "plan.bin")
    lines = [[[round(float(v), 4) for v in q] for q in valve2d.loopline(P, i)] for i in range(P["n"])]
    ml = [[round(float(v), 4) for v in q] for q in valve2d.mainline(P, Y0, Y1, P["n"])]
    d, xs, ys = 28, (-4.9, 4.9), (-13.0, 17.0)
    x2, y2 = grid(d, xs, ys)
    X, Y = np.meshgrid(x2, y2)
    F = valve2d.FLAP
    oy, r = np.array([v[0] for v in F["outer"]], float), np.array([v[1] for v in F["outer"]], float)
    oy += np.arange(len(oy)) * 1e-6
    b = np.stack([valve2d.flap_cavity(X, Y), np.abs(X) - np.interp(Y, oy, r), 0 * X, 0 * X], -1).astype(np.float16)
    b.tofile(AST / "flap.bin")
    (AST / "flap.json").write_text(json.dumps(dict(w=len(x2), h=len(y2), d=d, x=xs, y=ys, outer=F["outer"], hinge=F["hinge"], flap=dict(arm=F["arm"], r=F["r"], th=F["th"]), flanges=[[-5.3, -1], [-4.35, 1], [9.0, -1], [9.95, 1]], boltR=2.75)))
    (AST / "plan.json").write_text(json.dumps(dict(w=len(x), h=len(y), d=d, x=[-XW, XW], y=[Y0, Y1], P=P, fin=FIN, loops=lines, main=ml)))
    print(f"  plan: {len(x)} x {len(y)}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "plan":
        plan()
    elif a[0] == "run":
        for n in a[1:]:
            run(n)
    else:
        ys = [float(v) for v in a[a.index("y") + 1:]] if "y" in a else None
        sheet(a[1], [int(v) for v in (a[2:a.index("y")] if "y" in a else a[2:])], ys)
