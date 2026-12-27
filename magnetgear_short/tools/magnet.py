"""
tools/magnet.py -- the magnetic fields of every gear in the film, computed (2D magnetostatics, finite volumes, linear iron).

    python3 -m tools.magnet            # solves all four gears in parallel -> renders/cache/field/*.bin + field.json (ten seconds)

The iron never moves (cores and rings are round, the steel pieces stand still), so the field of a turned rotor is an exact sum of
a few fixed solutions:   A(x; turn) = sum_j  C_j(x) cos(j p turn) + S_j(x) sin(j p turn),   j = 1, 3, 5, 7.
Each solution is stored twice: A (the vector potential: its contour lines ARE the field lines) and W (the scalar potential: it
falls steadily along a line from the north pole to the south pole, which colours the lines and moves the pulses along them).

  pair    two wheels side by side, 16 magnets each (Cartesian grid; the second wheel is the first one's mirror image)
  lock    a wheel inside a ring, 16 and 16 magnets
  cancel  8 big magnets inside, 44 small ones outside, nothing between them
  gear    the same with 26 steel pieces standing in the gap
"""

from __future__ import annotations

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import splu

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "renders" / "cache" / "field"          # 87 MB, made in ten seconds: not in Git
J = (1, 3, 5, 7)
MU = 1500.0                       # steel against air
ARC = 0.94                        # how much of its pitch a magnet fills

# radii (film units: one unit is the radius of a wheel of the pair)
IN = dict(core=0.30, m0=0.62, m1=0.80)
GEARS = {
    "lock":   dict(p1=8, p2=8,  n=0,  o0=0.832, o1=0.965, back=1.130, sym=8),
    "cancel": dict(p1=4, p2=22, n=0,  o0=0.832, o1=0.950, back=1.115, sym=2),
    "gear":   dict(p1=4, p2=22, n=26, o0=0.990, o1=1.108, back=1.270, sym=2, s0=0.832, s1=0.958, sw=0.50),
    "open":   dict(p1=4, p2=22, n=0,  o0=0.990, o1=1.108, back=1.270, sym=2),          # the last gear before its steel pieces slide in
}
R_TEX = (0.50, 1.36)              # what the textures cover
PAIR = dict(p=8, m0=0.79, m1=1.0, core=0.30, gap=0.075)


def m_j(j: int) -> float:
    """square-wave magnets as harmonics, softened a little so the sum doesn't ring"""
    s = np.sinc(j / 11.0)
    return 4 / (np.pi * j) * np.sin(j * ARC * np.pi / 2) * s


# ------------------------------------------------------------------ polar solver (a sector of 360 / sym degrees, periodic)
def polar(name: str) -> dict:
    g = GEARS[name]
    sect = 2 * np.pi / g["sym"]
    nth = 13 * 108 if name != "lock" else 256
    dth = sect / nth
    th = (np.arange(nth) + 0.5) * dth
    # radial faces: fine at the magnets and in the gaps
    marks = [0.30, IN["m0"], IN["m1"]] + ([g["s0"], g["s1"]] if g["n"] else []) + [g["o0"], g["o1"], g["back"], 1.75]
    fine = [0.0085, 0.0040] + ([0.0022, 0.0030, 0.0022] if g["n"] else [0.0022]) + [0.0030, 0.0060, 0.0220]
    rf = [marks[0]]
    for a, b, h in zip(marks, marks[1:], fine):
        k = max(2, int(round((b - a) / h)))
        rf += list(a + (b - a) * np.arange(1, k + 1) / k)
    rf = np.array(rf)
    rc, dr, nr = (rf[1:] + rf[:-1]) / 2, np.diff(rf), len(rf) - 1
    mu = np.ones((nr, nth))
    mu[rc < IN["m0"]] = MU
    mu[(rc > g["o1"]) & (rc < g["back"])] = MU
    if g["n"]:
        pitch = 2 * np.pi / g["n"]
        d = np.abs((th + pitch / 2) % pitch - pitch / 2)                       # a piece is centred on angle 0
        mu[np.ix_((rc > g["s0"]) & (rc < g["s1"]), d < pitch * g["sw"] / 2)] = MU
    idx = np.arange(nr * nth).reshape(nr, nth)
    R = rc[:, None]

    def matrix(kr, kt):
        """conductances of radial faces kr (nr - 1, nth), of theta faces kt (nr, nth: between i and i + 1); zero on both rims"""
        I, K, V = [], [], []
        def link(a, b, k):
            I.extend([a, a, b, b]); K.extend([a, b, b, a]); V.extend([k, -k, k, -k])
        link(idx[:-1].ravel(), idx[1:].ravel(), kr.ravel())
        link(idx.ravel(), np.roll(idx, -1, 1).ravel(), kt.ravel())
        rim = np.zeros((nr, nth)); rim[0] = 1e3; rim[-1] = 1e3 / MU
        I.append(idx.ravel()); K.append(idx.ravel()); V.append(rim.ravel())
        return splu(sp.csc_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(K))), shape=(nr * nth,) * 2))

    # A: H is continuous along a face, so the permeabilities of the two half cells add up
    muR = mu * dr[:, None] / 2
    krA = rf[1:-1, None] * dth / (muR[:-1] + muR[1:])
    muT = (mu + np.roll(mu, -1, 1)) / 2
    ktA = dr[:, None] / (R * dth * muT)
    # W: B is continuous through a face, so the reluctances add up
    reR = dr[:, None] / 2 / mu
    krW = rf[1:-1, None] * dth / (reR[:-1] + reR[1:])
    reT = (1 / mu + 1 / np.roll(mu, -1, 1)) / 2
    ktW = dr[:, None] / (R * dth * reT)
    LA, LW = matrix(krA, ktA), matrix(krW, ktW)

    rt = np.linspace(*R_TEX, 400)
    res = {}
    for rot, p, a, b, sgn in ((1, g["p1"], IN["m0"], IN["m1"], 1), (2, g["p2"], g["o0"], g["o1"], 1)):
        inside = ((rc > a) & (rc < b)).astype(float)[:, None]
        A, W = [], []
        for j in J:
            for f in (np.cos, np.sin):                                       # cos(jp(th - turn)) = cos cos + sin sin
                rem = inside * m_j(j) * f(j * p * th)[None]
                meanT = (rem + np.roll(rem, -1, 1)) / 2
                q = dr[:, None] * meanT / muT                                # the magnets' side currents
                rhsA = -(q - np.roll(q, 1, 1))
                emf = reR * rem
                fl = rf[1:-1, None] * dth * (emf[:-1] + emf[1:]) / (reR[:-1] + reR[1:])
                rhsW = np.zeros((nr, nth)); rhsW[:-1] -= fl; rhsW[1:] += fl
                A.append(LA.solve(rhsA.ravel()).reshape(nr, nth)); W.append(LW.solve(rhsW.ravel()).reshape(nr, nth))
        res[rot] = (np.array(A), np.array(W))
    # textures: (theta, r), 8 channels as two RGBA images
    lay = lambda F: np.array([[np.interp(rt, rc, F[c, :, i]) for i in range(nth)] for c in range(8)]).transpose(2, 1, 0)      # (r, th, 8)
    for rot in (1, 2):
        for nm, F in zip("AW", res[rot]):
            T = lay(F).astype(np.float32)
            T[..., :4].tofile(OUT / f"{name}_{nm}{rot}a.bin"); T[..., 4:].tofile(OUT / f"{name}_{nm}{rot}b.bin")

    # ---- numbers: torque by the Maxwell stress in the gaps, the force on every small magnet, the flux of every steel piece
    coef = lambda p, turn: np.array([f(j * p * turn) for j in J for f in (np.cos, np.sin)])
    tot = lambda t1, t2: np.tensordot(coef(g["p1"], t1), res[1][0], 1) + np.tensordot(coef(g["p2"], t2), res[2][0], 1)

    def torque(A, r):
        i = int(np.argmin(abs(rf[1:-1] - r)))
        Br = (np.roll(A, -1, 1) - np.roll(A, 1, 1)) / (2 * dth) / R
        Bth = -(A[i + 1] - A[i]) / (rc[i + 1] - rc[i])
        return g["sym"] * rf[i + 1] ** 2 * np.sum((Br[i] + Br[i + 1]) / 2 * Bth) * dth

    gi, go = (IN["m1"] + (g["s0"] if g["n"] else g["o0"])) / 2, ((g["s1"] if g["n"] else IN["m1"]) + g["o0"]) / 2
    # A turn of the outer rotor by half a pole pair, with the inner one still
    sw = [(torque(tot(0, t2), gi), torque(tot(0, t2), go)) for t2 in np.linspace(0, 2 * np.pi / g["p2"], 25)]
    ti, to = np.array(sw).T
    info = dict(nth=nth, nr=len(rt), sect=sect, r0=R_TEX[0], r1=R_TEX[1], **{k: v for k, v in g.items()},
                Tin=float(np.max(np.abs(ti))), Tout=float(np.max(np.abs(to))), Tin_sweep=ti.tolist(), Tout_sweep=to.tolist(),
                Amax=float(np.max(np.abs(tot(0, 0)))))
    # B_r of the inner rotor's field through the middle of the outer magnets (harmonics x angle): the push on each side of a magnet
    k = (rc > g["o0"]) & (rc < g["o1"])
    B1 = np.array([((np.roll(F, -1, 1) - np.roll(F, 1, 1)) / (2 * dth) * dr[:, None])[k].sum(0) for F in res[1][0]])            # integral of r B_r dr
    st = max(1, nth // 702)
    info["push"] = np.round(B1[:, ::st], 5).tolist()
    if g["n"]:
        pitch, i = 2 * np.pi / g["n"], int(np.argmin(abs(rc - (g["s0"] + g["s1"]) / 2)))
        ed = lambda F, a: np.interp(a % sect, np.r_[th, th[0] + sect], np.r_[F[i], F[i, 0]])
        info["flux"] = {str(rot): [[float(ed(F, c * pitch + pitch * .25) - ed(F, c * pitch - pitch * .25)) for F in res[rot][0]] for c in range(g["n"] // g["sym"])] for rot in (1, 2)}
    # how much of the push goes the same way at full load (every small magnet by itself)
    P2 = 2 * g["p2"]; tq = np.array(sw)[:, 1]; t2 = np.linspace(0, 2 * np.pi / g["p2"], 25)[int(np.argmax(np.abs(tq)))]
    f = np.tensordot(coef(g["p1"], 0.0), B1, 1); at = lambda a: np.interp(a % sect, np.r_[th, th[0] + sect], np.r_[f, f[0]])
    each = np.array([(-1) ** i * (at(t2 + (i + ARC / 2) * 2 * np.pi / P2) - at(t2 + (i - ARC / 2) * 2 * np.pi / P2)) for i in range(P2)])
    info["each"] = np.round(each, 5).tolist(); info["same_way"] = float(max(each[each > 0].sum(), -each[each < 0].sum()) / np.abs(each).sum())
    return {name: info}


# ------------------------------------------------------------------ the pair, on a square grid (field of the lower wheel; the upper one is its mirror)
def pair(_: str) -> dict:
    g, h = PAIR, 0.0075
    X, Y = 1.70, 2.75
    nx, ny = int(2 * X / h), int(2 * Y / h)
    x, y = (np.arange(nx) + 0.5) * h - X, (np.arange(ny) + 0.5) * h - Y
    XX, YY = np.meshgrid(x, y)
    c = 1 + g["gap"] / 2
    disc = lambda cy, r: np.clip(0.5 + (r - np.hypot(XX, YY - cy)) / h, 0, 1)     # the share of the cell inside
    mu = 1 + (MU - 1) * (disc(-c, g["m0"]) + disc(c, g["m0"]))
    ring = disc(-c, g["m1"]) - disc(-c, g["m0"])
    th = np.arctan2(YY + c, XX)
    idx = np.arange(nx * ny).reshape(ny, nx)

    def solver(kx, ky):
        I, K, V = [], [], []
        def link(a, b, k):
            I.extend([a, a, b, b]); K.extend([a, b, b, a]); V.extend([k, -k, k, -k])
        link(idx[:, :-1].ravel(), idx[:, 1:].ravel(), kx.ravel()); link(idx[:-1].ravel(), idx[1:].ravel(), ky.ravel())
        rim = np.zeros((ny, nx)); rim[0] = rim[-1] = 1; rim[:, 0] = rim[:, -1] = 1
        I.append(idx.ravel()); K.append(idx.ravel()); V.append(rim.ravel())
        return splu(sp.csc_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(K))), shape=(nx * ny,) * 2))

    ax = lambda F: (F[:, :-1] + F[:, 1:]) / 2
    ay = lambda F: (F[:-1] + F[1:]) / 2
    LA, LW = solver(1 / ax(mu), 1 / ay(mu)), solver(1 / ax(1 / mu), 1 / ay(1 / mu))
    A, W = [], []
    for j in J:
        for f in (np.cos, np.sin):
            m = ring * m_j(j) * f(j * g["p"] * th); mx, my = m * np.cos(th), m * np.sin(th)
            # A: B = (dA/dy, -dA/dx); H = (B - rem) / mu; the circulation of H round every cell is zero
            hy = -h * ax(my) / ax(mu); hx = h * ay(mx) / ay(mu)                # across x faces (Hy) and y faces (Hx)
            r = np.zeros((ny, nx)); r[:, :-1] += hy; r[:, 1:] -= hy; r[:-1] += hx; r[1:] -= hx
            A.append(LA.solve(-r.ravel()).reshape(ny, nx))
            fx = h * ax(mx / mu) / ax(1 / mu); fy = h * ay(my / mu) / ay(1 / mu)
            r = np.zeros((ny, nx)); r[:, :-1] -= fx; r[:, 1:] += fx; r[:-1] -= fy; r[1:] += fy
            W.append(LW.solve(r.ravel()).reshape(ny, nx))
    A, W = np.array(A), np.array(W)
    for nm, F in (("A", A), ("W", W)):
        T = F.transpose(1, 2, 0).astype(np.float32); T[..., :4].tofile(OUT / f"pair_{nm}1a.bin"); T[..., 4:].tofile(OUT / f"pair_{nm}1b.bin")
    # torque on the upper wheel for every phase: Maxwell stress on a circle round it, through the middle of the gap
    coef = lambda a: np.array([f(j * g["p"] * a) for j in J for f in (np.cos, np.sin)])
    from scipy.ndimage import map_coordinates
    ph = np.linspace(0, 2 * np.pi, 1441)[:-1]; rr = 1 + g["gap"] * 0.40

    def torque(a, d):
        # lower wheel turned by a from "north straight up", the upper one by the mirrored angle plus d
        F = np.tensordot(coef(a + np.pi / 2), A, 1) - np.tensordot(coef(a + d + np.pi / 2 + np.pi / g["p"]), A[:, ::-1], 1)
        s = lambda r: map_coordinates(F, [(c + r * np.sin(ph) + Y) / h - 0.5, (r * np.cos(ph) + X) / h - 0.5], order=1)
        e = 1.5 * h; Bt = -(s(rr + e) - s(rr - e)) / (2 * e); q = s(rr); Br = (np.roll(q, -1) - np.roll(q, 1)) / (2 * (ph[1] - ph[0]) * rr)
        return rr ** 2 * np.sum(Br * Bt) * (ph[1] - ph[0])
    T = np.array([[torque(a, d) for a in np.linspace(0, 2 * np.pi / g["p"], 9)[:-1]] for d in np.linspace(0, 2 * np.pi / g["p"], 13)])
    return {"pair": dict(nx=nx, ny=ny, X=X, Y=Y, c=c, **g, Tmax=float(np.max(np.abs(T.mean(1)))), T=np.round(T, 5).tolist())}


def one(n: str) -> dict:
    return pair(n) if n == "pair" else polar(n)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or ["gear", "pair", "cancel", "open", "lock"]
    f = OUT / "field.json"
    d = json.loads(f.read_text()) if f.exists() else {}
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(one, names):
            d.update(r)
            for k, v in r.items():
                print(k, {a: (round(b, 4) if isinstance(b, float) else b) for a, b in v.items() if not isinstance(b, (list, dict))}, flush=True)
    f.write_text(json.dumps(d))


if __name__ == "__main__":
    main()
