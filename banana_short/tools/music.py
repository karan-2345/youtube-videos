"""
tools/music.py -- a generated music bed (no samples, no licences): a warm, slightly mysterious tropical groove in
A minor, Am - F - C - G, 4/4. A marimba ostinato (bar tones with the marimba's own overtones, 1 : 3.93 : 9.2), a
plucked bass (Karplus-Strong), a soft string pad, a kalimba motif in the middle, and a shaker + soft kick only in the
middle of the film, so the end flows back into the start.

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
# the marimba ostinato: 16th-note steps of a bar, which chord tone (index into the chord), or None
OST = [2, None, 4, 3, None, 4, 2, None, 3, None, 4, 2, None, 3, 4, None]
# the kalimba motif (two bars, 8ths): note names or None
MOTIF = [["E5", None, "C5", None, "A4", "C5", None, "E5"], ["D5", None, "C5", None, "B4", None, "G4", None]]


def _ks(f: float, dur: float, seed: int, bright: float = 0.6, decay: float = 0.995) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    p = max(2, int(round(SR / f)))
    buf = r.uniform(-1, 1, p)
    for _ in range(3 - int(2 * bright)):
        buf = np.convolve(buf, np.ones(5) / 5, mode="same")
    buf -= buf.mean()
    out = np.empty(n)
    for i in range(n):
        j = i % p
        out[i] = buf[j]
        buf[j] = decay * (0.5 * buf[j] + 0.5 * buf[(j + 1) % p])
    t = np.arange(n) / SR
    body = sosfilt(butter(2, [60, 1800], btype="band", fs=SR, output="sos"), out)
    x = (0.4 * out + 0.8 * body) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _marimba(f: float, dur: float = 0.9) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.42)
         + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.09)
         + 0.12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.03))
    x *= np.minimum(1, t / 0.0015)
    mallet = np.random.default_rng(int(f)).normal(0, 1, n) * np.exp(-t / 0.003) * 0.08
    return (x + mallet) / (np.abs(x).max() + 1e-9)


def _kalimba(f: float, dur: float = 1.2) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.5) + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.06)
    x += 0.15 * np.sin(2 * np.pi * f * 2 * t + 0.4) * np.exp(-t / 0.2)
    return x * np.minimum(1, t / 0.002) / (np.abs(x).max() + 1e-9)


def _pad(freqs, dur: float) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for k, f in enumerate(freqs):
        for det in (-0.004, 0.0, 0.004):
            ph = np.cumsum(np.full(n, f * (1 + det))) / SR
            x += (2 * (ph % 1) - 1) * 0.33
    x = sosfilt(butter(2, 1100, btype="low", fs=SR, output="sos"), x)
    x *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * t)
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return x * env / (np.abs(x).max() + 1e-9)


def _shaker(rng, accent=False):
    m = int(0.09 * SR); tt = np.arange(m) / SR
    x = sosfilt(butter(2, [5000, 12000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m))
    return x * np.minimum(1, tt / 0.008) * np.exp(-tt / (0.03 if accent else 0.018))


def _kick(rng):
    m = int(0.5 * SR); tt = np.arange(m) / SR
    f = 48 + 70 * np.exp(-tt / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.22) + rng.normal(0, 1, m) * np.exp(-tt / 0.002) * 0.1


def _snap(rng):
    m = int(0.25 * SR); tt = np.arange(m) / SR
    x = sosfilt(butter(2, [900, 5000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.05)
    return x + np.sin(2 * np.pi * 210 * tt) * np.exp(-tt / 0.05) * 0.4


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.4 / 4)) * 4)          # whole 4-bar phrases (~100 bpm)
    bar = total_s / bars
    s16 = bar / 16
    n = int(total_s * SR) + 3 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in ch[1:4]], bar + 0.7)
        put(cache[key] * (0.05 if quiet else 0.075), int((t0 - 0.2) * SR), 0.85, 1.0)
        # bass: root on 1, fifth on the "and" of 2, root on 3 (quieter in a hush)
        for k, nm in ((0, ch[0]), (6, ch[1]), (8, ch[0]), (14, ch[1] if b % 2 else ch[0])):
            key = ("bass", nm)
            if key not in cache:
                cache[key] = _ks(hz(nm), 1.2, 7, bright=0.3, decay=0.996)
            put(cache[key] * (0.07 if quiet else 0.15) * (1 if k in (0, 8) else 0.7), int((t0 + k * s16) * SR), 1, 1)
        # marimba ostinato
        for k, ix in enumerate(OST):
            if ix is None or (quiet and k % 4):
                continue
            nm = ch[ix]
            f = hz(nm) * 2
            key = ("m", nm)
            if key not in cache:
                cache[key] = _marimba(f)
            pan = 0.5 + 0.25 * np.sin(k * 0.9 + b)
            g = (0.11 if k % 4 == 0 else 0.075) * (0.6 if quiet else 1)
            put(cache[key] * g, int((t0 + k * s16 + (0.008 if k % 2 else 0)) * SR), 1 - pan, pan)
        # the kalimba motif: from the second phrase until the last one (the loop seam is marimba and pad only)
        if 4 <= b < bars - 4 and not quiet:
            for k, nm in enumerate(MOTIF[b % 2]):
                if nm is None:
                    continue
                key = ("k", nm)
                if key not in cache:
                    cache[key] = _kalimba(hz(nm))
                put(cache[key] * 0.06, int((t0 + k * 2 * s16) * SR), 0.45, 0.75)
        # percussion: the middle of the film only
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k in range(16):
                put(_shaker(rng, k % 4 == 2) * (0.03 if k % 2 == 0 else 0.018), int((t0 + k * s16 + (0.01 if k % 2 else 0)) * SR), 0.7, 1)
            for k in (0, 7, 8):
                put(_kick(rng) * (0.16 if k != 7 else 0.09), int((t0 + k * s16) * SR), 1, 1)
            for k in (4, 12):
                put(_snap(rng) * 0.05, int((t0 + k * s16) * SR), 0.9, 0.8)
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 7000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(1.8 * SR)
    for c in range(2):                                         # a warm room
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.42 * SR))
        ir = sosfilt(butter(2, 3000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.8 * out[:, c] + 0.2 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 2 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
