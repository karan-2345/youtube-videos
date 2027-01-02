"""
tools/field.py -- the electric field between a thin wire (+) and the strip behind it (-), solved in 2D (boundary charges; the rows repeat every P, as on the aeroplane).
    python3 tools/field.py     -> assets/phys/field.json   (a second)
Units: cm; x runs aft (the way the wind blows), y up; the wire is at (0, 0), the strip's nose at x = GAP. Used by scenes/3d/lib/macro.js.
"""
import json
from pathlib import Path

import numpy as np

GAP, CH, TH, P, RW = 7.0, 5.0, .17, 11.0, .10                      # gap, chord, thickness of the strip, distance of the rows, radius of the wire as it is drawn
OUT = Path(__file__).resolve().parents[1] / "assets/phys/field.json"


def foil(n: int = 130) -> np.ndarray:
    """the strip's outline: a small symmetric aerofoil (NACA 00xx), nose at GAP, points run round it"""
    b = np.linspace(0, 2 * np.pi, n, endpoint=False); x = (1 - np.cos(b)) / 2
    y = 5 * TH * (.2969 * np.sqrt(np.maximum(x, 0)) - .1260 * x - .3516 * x ** 2 + .2843 * x ** 3 - .1036 * x ** 4)
    return np.stack([GAP + CH * x, CH * y * np.where(b < np.pi, 1, -1)], 1)


def solve():
    F = foil(); d = np.roll(F, -1, 0) - np.roll(F, 1, 0); nrm = np.stack([-d[:, 1], d[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1)[:, None]
    c = np.array([GAP + CH / 2, 0]); nrm *= np.sign((nrm * (F - c)).sum(1))[:, None]
    seg = np.linalg.norm(np.roll(F, -1, 0) - F, axis=1); S = F - nrm * np.minimum(.9 * seg, .25 * np.abs(F[:, 1]) + .02)[:, None]      # the charges sit a little inside the surface
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False); W = RW * np.stack([np.cos(a), np.sin(a)], 1); WS = W * .5
    src, pts = np.vstack([S, WS]), np.vstack([F, W]); z = (pts[:, 0, None] - src[:, 0]) + 1j * (pts[:, 1, None] - src[:, 1])
    G = -np.log(np.abs(2 * np.sinh(np.pi * z / P))); n, m = len(F), len(W)
    A = np.zeros((n + m + 1, n + m + 1)); A[:-1, :-1] = G; A[:-1, -1] = 1; A[-1, :-1] = 1; b = np.r_[-np.ones(n), np.ones(m), 0]
    q = np.linalg.solve(A, b)[:-1]
    return F, src, q


F, SRC, Q = solve()


def E(p):
    z = (p[..., 0, None] - SRC[:, 0]) + 1j * (p[..., 1, None] - SRC[:, 1]); w = (Q * (np.pi / P) / np.tanh(np.pi * z / P)).sum(-1)
    return np.stack([w.real, -w.imag], -1)


def inside(p):
    x = (p[0] - GAP) / CH
    if not 0 < x < 1: return False
    return abs(p[1]) < CH * 5 * TH * (.2969 * x ** .5 - .1260 * x - .3516 * x ** 2 + .2843 * x ** 3 - .1036 * x ** 4)


def line(a, h=.03):
    """from the wire's surface to the strip: [x, y, strength], evenly spaced points"""
    p = np.array([RW * 1.02 * np.cos(a), RW * 1.02 * np.sin(a)]); L = [[*p, np.linalg.norm(E(p))]]
    for _ in range(4000):
        f = lambda q: (lambda e: e / np.linalg.norm(e))(E(q)); k1 = f(p); k2 = f(p + h / 2 * k1); k3 = f(p + h / 2 * k2); k4 = f(p + h * k3); p = p + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        L.append([*p, np.linalg.norm(E(p))])
        if inside(p): break
        if abs(p[1]) > P / 2 + .5 or p[0] < -9 or p[0] > 16: return None
    L = np.array(L); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L[:, :2], axis=0), axis=1))]; t = np.linspace(0, s[-1], 72)
    return np.stack([np.interp(t, s, L[:, k]) for k in range(3)], 1)


if __name__ == "__main__":
    L = [line(a) for a in (np.arange(30) + .5) / 30 * 2 * np.pi]; L = [l for l in L if l is not None]
    w, mid = np.linalg.norm(E(np.array([RW * 1.02, 0]))), np.linalg.norm(E(np.array([GAP / 2, 0])))
    # volts: 2 units of potential are 40 kV. With the wire as thin as it is on the aeroplane (about 0.1 mm radius) its surface field is higher still
    kv = 20.0; print(f"lines {len(L)}; at the drawn wire {w * kv:.0f} kV/cm, in the middle {mid * kv:.1f} kV/cm; longest line {max(len(l) for l in L)} points")
    near = np.linalg.norm(E(np.stack([np.linspace(.12, 6.5, 8), np.zeros(8)], 1)), axis=1) * kv; print("along the axis, kV/cm:", near.round(1))
    OUT.write_text(json.dumps({"gap": GAP, "chord": CH, "period": P, "rw": RW, "foil": F.round(4).tolist(), "lines": [l.round(4).tolist() for l in L], "mid": float(mid)}))
    print(OUT.name, OUT.stat().st_size // 1024, "KB")
