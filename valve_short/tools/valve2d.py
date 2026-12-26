"""
tools/valve2d.py -- the plan of the valve's channel, as signed distance fields (one unit = the width of the channel).

The scene, the milling cutter and the fluid simulation all read this one plan, so the water always fits the metal.
y runs along the valve; +y is the easy way (forward).  Distances are negative inside the water.
"""

from __future__ import annotations

import numpy as np

# the shape of one loop, on the right side (sx = +1); every second one is mirrored.
P = dict(pitch=4.5, amp=1.2, w=1.0, wl=0.95, lead=2.5, R=0.95, turn=172.0, n=11, fil=0.22)


def seg(px, py, a, b):
    ax, ay, bx, by = *a, *b
    dx, dy = bx - ax, by - ay
    u = np.clip(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
    return np.hypot(px - ax - u * dx, py - ay - u * dy), u


def poly(px, py, pts):
    """distance to a polyline and the arc length of the nearest point"""
    d, s, l0 = np.full(px.shape, 1e9, np.float32), np.zeros(px.shape, np.float32), 0.0
    for a, b in zip(pts, pts[1:]):
        L = float(np.hypot(b[0] - a[0], b[1] - a[1]))
        q, u = seg(px, py, a, b)
        m = q < d
        d[m], s[m] = q[m], (l0 + u * L)[m]
        l0 += L
    return d, s


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def mainline(p, y0, y1, n):
    """the open middle: a gentle zigzag. Corner i is at y = i * pitch, on the side of loop i"""
    pts = [(0.0, y0)]
    for i in range(n):
        pts.append((p["amp"] * side(i), i * p["pitch"]))
    pts.append((0.0, y1))
    # round the corners (Chaikin, 3 times)
    for _ in range(3):
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            out += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        out.append(pts[-1])
        pts = out
    return pts


def side(i):
    return 1 if i % 2 == 0 else -1


_ML = {}


def _near(p, i, y):
    """the piece of the main centre line at height y, seen from loop i (mirrored so that the loop is on the right)"""
    key = (p["amp"], p["pitch"])
    if key not in _ML:
        _ML[key] = mainline({**p, "n": 40}, -30 * p["pitch"], 60 * p["pitch"], 40)
    ml, off = _ML[key], (20 + (i % 2)) * p["pitch"]                      # the same phase, far from the ends
    yy = y - i * p["pitch"] + off
    for a, b in zip(ml, ml[1:]):
        if a[1] <= yy <= b[1]:
            k = i * p["pitch"] - off
            return (side(i) * a[0], a[1] + k), (side(i) * b[0], b[1] + k)
    raise ValueError(y)


def s_out(p):
    return p["amp"] + p["w"]


def loopline(p, i):
    """the loop's centre line, in the order the returning water runs through it (it comes from +y)"""
    s, P_ = side(i), p["pitch"]
    # the direction of the leg that arrives at corner i from above (from the other side)
    dx, dy = 2 * p["amp"], -P_
    L = np.hypot(dx, dy)
    dx, dy = dx / L, dy / L
    x, y = p["amp"] - dx * 0.9, i * P_ - dy * 0.9
    pts = [(x, y)]
    x, y = p["amp"] + dx * p["lead"], i * P_ + dy * p["lead"]
    pts.append((x, y))
    a = np.arctan2(dy, dx)
    # turn towards the middle (clockwise on the right side)
    cx, cy = x + p["R"] * np.sin(a), y - p["R"] * np.cos(a)
    n = 40
    for k in range(1, n + 1):
        b = a - np.radians(p["turn"]) * k / n
        q = (cx - p["R"] * np.sin(b), cy + p["R"] * np.cos(b))
        pts.append(q)
        if k > n // 2 and seg(q[0], q[1], *_near(p, i, q[1]))[0] < 0.10:         # the bend already ends in the main stream
            return [(s * v[0], v[1]) for v in pts]
    # then straight on until it meets the middle of the main channel, where it hits the stream that is still coming down
    b = a - np.radians(p["turn"])
    for k in range(400):
        q = (pts[-1][0] + np.cos(b) * 0.02, pts[-1][1] + np.sin(b) * 0.02)
        pts.append(q)
        d, _ = seg(q[0], q[1], *_near(p, i, q[1]))
        if d < 0.10 or q[0] < -s_out(p):
            break
    return [(s * q[0], q[1]) for q in pts]


def fields(p, x, y, loops=None):
    """-> dict(main, loop, arc, all): the open middle, the loops, how far along its loop each point lies (0..1), their union"""
    X, Y = np.meshgrid(x, y)
    X, Y = X.astype(np.float32), Y.astype(np.float32)
    n = p["n"]
    main, _ = poly(X, Y, mainline(p, y[0] - 9, y[-1] + 9, n))
    main = main - p["w"] / 2
    loop, arc = np.full(X.shape, 9.0, np.float32), np.zeros(X.shape, np.float32)
    for i in range(n) if loops is None else loops:
        pts = loopline(p, i)
        m = np.abs(Y - i * p["pitch"]) < 2.2 * p["pitch"]
        d, s = poly(X[m], Y[m], pts)
        d -= p["wl"] / 2
        q = loop[m]
        k = d < q
        q[k] = d[k]
        loop[m] = q
        r = arc[m]
        r[k] = s[k]
        arc[m] = r
    return dict(main=main, loop=loop, arc=arc, all=smin(main, loop, p["fil"]))


# ---------------------------------------------------------------- the ordinary one-way valve of problem 1 (cut open)
FLAP = dict(bore=1.45, seat=0.22, hinge=(-2.35, 0.22), arm=2.35, r=1.95, th=0.30,
            outer=[(-16, 2.05), (-5.3, 2.05), (-5.3, 3.45), (-4.35, 3.45), (-4.35, 2.05), (-2.2, 2.05), (-1.1, 2.5), (-0.2, 3.7), (0.9, 4.05), (4.9, 4.05), (6.0, 3.6), (7.0, 2.4), (7.8, 2.05), (9.0, 2.05), (9.0, 3.45), (9.95, 3.45), (9.95, 2.05), (20, 2.05)])


def rbox(X, Y, cx, cy, hx, hy, r):
    qx, qy = np.abs(X - cx) - hx + r, np.abs(Y - cy) - hy + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def flap_cavity(X, Y):
    """a round bore, a seat, and a chamber in which the flap can swing"""
    pipe = np.abs(X) - FLAP["bore"]
    ch = rbox(X, Y, 0, 0.22 + 2.85, 3.0, 2.85, 0.9)
    return np.where(Y > 1.5, smin(ch, pipe, 0.9), np.minimum(ch, pipe)).astype(np.float32)


def flap_disc(X, Y, a, worn=0.0):
    """the flap at angle a (radians, 0 = shut); worn shortens its far edge"""
    hx, hy = FLAP["hinge"]
    u, v = (X - hx) * np.cos(a) + (Y - hy) * np.sin(a), -(X - hx) * np.sin(a) + (Y - hy) * np.cos(a)
    L = FLAP["arm"] + FLAP["r"] - worn
    return rbox(u, v, L / 2 + 0.02, FLAP["th"] / 2, L / 2, FLAP["th"] / 2 + 0.02, 0.05).astype(np.float32)
