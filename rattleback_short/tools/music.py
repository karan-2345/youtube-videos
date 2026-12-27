"""
tools/music.py -- the music bed, generated (no samples): a quiet figure that behaves like the stone. A soft marimba and harp turn round the same eight
notes; when the stone reverses, the figure runs backwards. While the spin drains away the figure thins out, note by note, until only a low pulse (the
rocking) is left; then it comes back the other way round. D dorian, warm string pad, a felt bass, no drums. The bars are a whole number to the
film and every tail wraps round onto the start, so it loops.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
ROOT = Path(__file__).resolve().parents[1]
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}
hz = lambda s: NOTE[s[:-1]] * 2 ** (int(s[-1]) - 4)
# bass, pad, the figure (eighths): it climbs and turns; backwards it is its own mirror
CH = [("D2", ["A3", "D4", "E4", "F4"], ["D4", "A4", "E5", "F5", "D5", "A4", "F4", "E4"]), ("G2", ["G3", "B3", "D4", "F4"], ["D4", "G4", "B4", "D5", "F5", "D5", "B4", "G4"]),
      ("A2", ["A3", "C4", "E4", "G4"], ["C4", "E4", "A4", "C5", "G5", "E5", "C5", "A4"]), ("F2", ["A3", "C4", "E4", "F4"], ["C4", "F4", "A4", "E5", "C5", "A4", "F4", "A4"])]
_f = lambda x, f, kind="low", o=2: sosfilt(butter(o, f, btype=kind, fs=SR, output="sos"), x, axis=0)


def _mallet(f, d=1.3):
    t = np.arange(int(d * SR)) / SR; return (np.sin(2 * np.pi * f * t) * np.exp(-t / .42) + .32 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t / .07) + .10 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t / .02)) * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .05)


def _harp(f, d=1.8):
    rng = np.random.default_rng(int(f * 10)); n = int(d * SR); N = int(round(SR / f)); b = _f(rng.uniform(-1, 1, 3 * N), min(3200, 7 * f))[N:2 * N]; o = np.zeros(n)
    for k in range(0, n, N): m = min(N, n - k); o[k:k + m] = b[:m]; b = .4975 * (b + np.roll(b, -1))
    t = np.arange(n) / SR; return o / (np.abs(o).max() + 1e-9) * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .1)


def _pad(fs, d, seed):
    rng = np.random.default_rng(seed); t = np.arange(int(d * SR)) / SR; o = np.zeros((len(t), 2))
    for f in fs:
        for det, p in ((-.06, .2), (.0, .5), (.07, .8)):
            q = 2 * ((f * 2 ** (det / 12) * t * (1 + 0) + .0012 * np.sin(2 * np.pi * 4.6 * t + rng.uniform(0, 6)) + rng.uniform()) % 1) - 1; o[:, 0] += q * (1 - p); o[:, 1] += q * p
    return _f(o, 1050) * (np.minimum(1, t / 1.1) * np.minimum(1, (d - t) / 1.3))[:, None] / (len(fs) * 2.2)


def _bass(f, d):
    t = np.arange(int(d * SR)) / SR; return (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t / .5)) * np.minimum(1, t / .03) * np.exp(-t / 1.5) * np.minimum(1, (d - t) / .15)


def bed(total_s: float, *_, **__) -> np.ndarray:
    d = json.loads((ROOT / "renders/cache/scene.json").read_text()); S = dict(d["shots"]["cuts"]); stop = S["hook"] + d["shots"]["stop"]; out0 = d["anchors"]["out"]; tap = d["shots"]["tap"]
    bars = 16; bar = total_s / bars; e = bar / 8; n = int(round(total_s * SR)); o = np.zeros((n + 6 * SR, 2)); C = {}
    def put(k, mk, t0, g, p=.5):
        x = C.setdefault(k, None) if C.get(k) is not None else C.__setitem__(k, mk()) or C[k]; i = max(0, int(t0 * SR)); m = min(len(x), len(o) - i)
        if x.ndim == 1: o[i:i + m, 0] += x[:m] * g * np.sqrt(2 * (1 - p)); o[i:i + m, 1] += x[:m] * g * np.sqrt(2 * p)
        else: o[i:i + m] += x[:m] * g
    for b in range(bars):
        root, pad, fig = CH[b % 4]; t0 = b * bar; mid = t0 + bar / 2; still = S["still"] - .4 < mid < S["back"] + .4
        put(("p", b % 4), lambda: _pad([hz(x) for x in pad], bar + 1.6, b % 4), t0, .20 if still else .30)
        put(("b", root), lambda: _bass(hz(root), bar), t0, .34); put(("b", root), None, t0 + 5 * e, .17)
        for k in range(8):
            t = t0 + k * e; back = (stop < t < S["both"]) or t > S["back"]; nm = fig[(8 - k) % 8] if back else fig[k]; g = 1.0
            if S["under"] < t < S["wrong"]: g = .62 if k % 2 == 0 else .30                                   # looking closely: thinner
            if S["drain"] < t < S["back"]:                                                                   # the spin drains: fewer and fewer notes
                u = (t - S["drain"]) / (out0 + .2 - S["drain"]); g = max(0., 1 - u) if (k % 2 == 0 or u < .35) and (k % 4 == 0 or u < .7) else 0.
            if S["name"] < t < tap + .3: g = .45 if k % 4 == 0 else 0.                                       # the name: room for it
            if g > .02: put(("m", nm), lambda: _mallet(hz(nm)), t, .15 * g * (1.15 if k % 4 == 0 else .85), .34 + .04 * k); put(("h", nm), lambda: _harp(hz(nm)), t + .004, .055 * g, .70 - .05 * k)
        if S["drain"] < mid < S["name"]:                                                                    # the rocking: a low pulse in pairs
            for k in range(0, 8, 2): put(("u", 0), lambda: _bass(hz("D2"), .5), t0 + k * e, .11); put(("u", 0), None, t0 + k * e + .55 * e, .06)
    o = _f(o, 7500); rng = np.random.default_rng(5); w = np.zeros_like(o)
    for c in range(2): ir = _f(rng.normal(0, 1, int(2.4 * SR)) * np.exp(-np.arange(int(2.4 * SR)) / (.6 * SR)), 3800); w[:, c] = oaconvolve(o[:, c], ir / np.sqrt((ir ** 2).sum()))[:len(o)]
    o = .78 * o + .26 * w; tail = o[n:].copy(); o = o[:n]; o[:len(tail)] += tail
    return (o / np.abs(o).max() * .5).astype(np.float32)
