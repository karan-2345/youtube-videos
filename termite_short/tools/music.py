"""
tools/music.py -- a generated music bed (no samples, no licences): warm, curious, a little African savanna.
A minor pentatonic, Am - F - C - G in 4/4: a kalimba (thumb piano) ostinato, a marimba bass, a soft pad, a kalimba
tune over the middle, and a shaker + hand drum only in the middle of the film, so the end flows back into the start.

The tempo is set so a whole number of 4-bar phrases fills the video: the bed loops seamlessly with the picture.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


CHORDS = [["A2", "E3", "A3", "C4", "E4"], ["F2", "C3", "F3", "A3", "C4"], ["C3", "G3", "C4", "E4", "G4"], ["G2", "D3", "G3", "B3", "D4"]]
# kalimba ostinato: 8 eighths per bar, indices into the chord (interlocking up/down)
OST = [2, 4, 3, 4, 2, 3, 4, 3]
# the tune: two 4-bar phrases of (note, eighths)
TUNE = [
    [("E5", 3), ("D5", 1), ("C5", 2), ("A4", 2)], [("C5", 3), ("A4", 1), ("G4", 4)], [("E5", 2), ("G5", 2), ("E5", 2), ("D5", 2)], [("D5", 4), ("B4", 4)],
    [("A4", 2), ("C5", 2), ("E5", 3), ("G5", 1)], [("A5", 3), ("G5", 1), ("E5", 4)], [("G5", 2), ("E5", 2), ("D5", 2), ("C5", 2)], [("B4", 4), ("D5", 4)],
]


def _band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _kalimba(f: float, dur: float = 1.6) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.7)
    x += 0.35 * np.sin(2 * np.pi * f * 5.93 * t) * np.exp(-t / 0.07)           # the tine's metallic overtone
    x += 0.12 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / 0.3)
    x += 0.25 * np.random.default_rng(int(f)).normal(0, 1, n) * np.exp(-t / 0.002)   # the thumb's click
    x *= 1 + 0.08 * np.sin(2 * np.pi * 5 * t) * np.exp(-t / 0.5)                # a little buzz
    return x * np.minimum(1, t / 0.0015) / (np.abs(x).max() + 1e-9)


def _marimba(f: float, dur: float = 1.2) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.45) + 0.25 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.08)
    x *= np.minimum(1, t / 0.003)
    return x / (np.abs(x).max() + 1e-9)


def _pad(freqs, dur: float) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for d in (-0.15, 0.0, 0.17):                   # three detuned voices: a soft chorus
            x += np.sin(2 * np.pi * (f + d) * t) + 0.2 * np.sin(2 * np.pi * 2 * (f + d) * t)
    x *= 0.8 + 0.2 * np.sin(2 * np.pi * 0.4 * t)
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return x * env / (np.abs(x).max() + 1e-9)


def _drum(rng, kind):
    m = int(0.45 * SR); tt = np.arange(m) / SR
    if kind == "bass":        # a hand drum's open bass
        f = 75 + 45 * np.exp(-tt / 0.02)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.18) + rng.normal(0, 1, m) * np.exp(-tt / 0.004) * 0.15
    if kind == "tone":
        f = 210 + 40 * np.exp(-tt / 0.01)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.07) + _band(rng.normal(0, 1, m), 600, 3000) * np.exp(-tt / 0.01) * 0.3
    # shaker
    x = _band(rng.normal(0, 1, m), 5000, 11000) * np.exp(-tt / 0.025) * np.minimum(1, tt / 0.006)
    return x


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.5 / 4)) * 4)         # whole 4-bar phrases (~96 bpm)
    bar = total_s / bars
    e = bar / 8
    n = int(total_s * SR) + 3 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}
    def get(key, fn):
        if key not in cache:
            cache[key] = fn()
        return cache[key]

    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        put(get(("pad", b % 4), lambda: _pad([hz(x) for x in ch[1:4]], bar + 0.7)) * (0.05 if quiet else 0.075), int(t0 * SR), 1.0, 0.9)
        # marimba bass: root on 1, fifth on the "and" of 2, root on 4
        for k, nm in ((0, ch[0]), (3, ch[1]), (6, ch[0])):
            put(get(("bass", nm), lambda nm=nm: _marimba(hz(nm))) * (0.05 if quiet else 0.12), int((t0 + k * e) * SR), 1, 1)
        if quiet:
            continue
        # kalimba ostinato
        for k in range(8):
            nm = ch[OST[k]]
            f = hz(nm) * 2
            pan = 0.5 + 0.25 * np.sin(k * 1.3 + b)
            put(get(("k", nm), lambda f=f: _kalimba(f)) * (0.075 if k % 2 == 0 else 0.05), int((t0 + k * e + (0.008 if k % 2 else 0)) * SR), 1 - pan, pan)
        # the tune from the second phrase until the last one (the loop seam is just kalimba and pad)
        if 4 <= b < bars - 4:
            pos = 0
            for nm, d in TUNE[b % 8]:
                put(get(("t", nm), lambda nm=nm: _kalimba(hz(nm), 2.0)) * 0.085, int((t0 + pos * e) * SR), 0.6, 0.75)
                pos += d
        # drums: the middle of the film only
        if inside(t0 + bar / 2, drums_on):
            for k in range(16):
                s = _drum(rng, "shaker")
                put(s * (0.03 if k % 2 else 0.05), int((t0 + k * e / 2) * SR), 0.8, 1)
            for k, kind, g in ((0, "bass", 0.13), (3, "tone", 0.05), (4, "bass", 0.09), (6, "tone", 0.06), (7, "tone", 0.035)):
                put(_drum(rng, kind) * g, int((t0 + k * e) * SR), 1, 0.85)
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 7000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(1.6 * SR)
    for c in range(2):                                         # an open, warm space
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.38 * SR))
        ir = sosfilt(butter(2, 4000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.8 * out[:, c] + 0.2 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 2 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
