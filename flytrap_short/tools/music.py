"""
tools/music.py -- a generated music bed (no samples, no licences) for the flytrap Short: a curious, ticking
nature-documentary feel in 4/4, A minor, Am - F - Dm - E. Pizzicato strings (Karplus-Strong) on an eighth-note
ostinato, a soft marimba arpeggio, a reed pad, a celesta tune in the middle phrases, a woodblock tick on every beat
(the plant "counting"), and soft drums (kick, rim, shaker) in the middle of the film only, so the end flows back
into the start.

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


# chord tones: bass, then the arpeggio's notes
CHORDS = [["A2", "A3", "C4", "E4", "A4"], ["F2", "F3", "A3", "C4", "F4"], ["D2", "D3", "F3", "A3", "D4"], ["E2", "E3", "G#3", "B3", "E4"]]
OSTI = [0, 2, 1, 3, 2, 4, 3, 2]                # pizzicato eighths (indices into the chord's upper notes)
# the celesta tune over two 4-bar phrases: (note or None, eighths); a bar is 8 eighths
TUNE = [
    [("E5", 3), ("A5", 1), ("C6", 2), ("B5", 2)], [("A5", 3), ("C6", 1), ("F5", 4)], [("D5", 2), ("F5", 2), ("A5", 3), ("G5", 1)], [("G#5", 4), (None, 2), ("B5", 2)],
    [("C6", 3), ("B5", 1), ("A5", 2), ("E5", 2)], [("F5", 3), ("A5", 1), ("C6", 4)], [("D6", 2), ("C6", 2), ("A5", 2), ("F5", 2)], [("E5", 6), (None, 2)],
]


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
    body = sosfilt(butter(2, [120, 2600], btype="band", fs=SR, output="sos"), out)
    x = (0.5 * out + 0.7 * body) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)



def _reed(freqs, dur: float) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for k, g in ((1, 1.0), (3, 0.3), (5, 0.12)):
            x += np.sin(2 * np.pi * f * k * t) * g * (1 + 0.002 * k)
    x *= 0.93 + 0.07 * np.sin(2 * np.pi * 3.1 * t)           # a slow swell
    x = sosfilt(butter(2, 1800, btype="low", fs=SR, output="sos"), x)
    env = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.3)
    return x * env / (np.abs(x).max() + 1e-9)


def _marimba(f: float, dur: float = 0.9) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.32) + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.05)
    x += 0.15 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.012)
    x *= np.minimum(1, t / 0.002)
    return x / (np.abs(x).max() + 1e-9)


def _celesta(f: float, dur: float) -> np.ndarray:
    n = int((dur + 1.2) * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.4)
         + 0.18 * np.sin(2 * np.pi * f * 4.01 * t) * np.exp(-t / 0.12)) * np.exp(-t / 0.9)
    x *= np.minimum(1, t / 0.003)
    return x / (np.abs(x).max() + 1e-9)


def _block(rng, hi=False) -> np.ndarray:
    """a woodblock tick"""
    m = int(0.12 * SR); t = np.arange(m) / SR
    f = 1250.0 if hi else 880.0
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.018) + 0.4 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t / 0.006)
    x += sosfilt(butter(2, [1500, 5000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-t / 0.002) * 0.3
    return x / (np.abs(x).max() + 1e-9)


def _kick(rng) -> np.ndarray:
    m = int(0.45 * SR); t = np.arange(m) / SR
    f = 52 + 70 * np.exp(-t / 0.03)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22) + rng.normal(0, 1, m) * np.exp(-t / 0.003) * 0.15
    return x / (np.abs(x).max() + 1e-9)


def _rim(rng) -> np.ndarray:
    m = int(0.2 * SR); t = np.arange(m) / SR
    x = sosfilt(butter(2, [700, 4500], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-t / 0.025)
    x += np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.03) * 0.6
    return x / (np.abs(x).max() + 1e-9)


def _shaker(rng) -> np.ndarray:
    m = int(0.09 * SR); t = np.arange(m) / SR
    x = sosfilt(butter(2, [5000, 11000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m))
    x *= np.minimum(1, t / 0.012) * np.exp(-t / 0.025)
    return x / (np.abs(x).max() + 1e-9)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.32 / 4)) * 4)        # whole 4-bar phrases (~103 bpm)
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
    def get(key, make):
        if key not in cache:
            cache[key] = make()
        return cache[key]

    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        drums = inside(t0 + bar / 2, drums_on) and not quiet
        # pad: always (softer in a hush)
        pad = get(("pad", b % 4), lambda: _reed([hz(x) for x in ch[1:4]], bar + 0.35))
        put(pad * (0.045 if quiet else 0.07), int(t0 * SR), 0.9, 1.0)
        # pizzicato bass on beats 1 and 3
        for k in (0, 4):
            x = get(("bass", ch[0]), lambda: _ks(hz(ch[0]), 1.0, 7, bright=0.4, decay=0.994))
            put(x * (0.07 if quiet else 0.14), int((t0 + k * e) * SR), 1, 1)
        # woodblock: every beat, the "counting" (accent on the bar's first beat)
        for k in (0, 2, 4, 6):
            put(get(("blk", k == 0), lambda: _block(rng, k == 0)) * (0.035 if quiet else (0.07 if k == 0 else 0.05)), int((t0 + k * e) * SR), 0.8, 1.0)
        if quiet:
            continue
        # pizzicato ostinato in eighths
        for k in range(8):
            nm = ch[1 + OSTI[k] % 4]
            x = get(("pz", nm), lambda: _ks(hz(nm) * 2, 0.5, int(hz(nm)), bright=0.7, decay=0.985))
            pan = 0.5 + 0.25 * np.sin(k * 0.9 + b)
            put(x * (0.07 if k % 2 == 0 else 0.05), int((t0 + k * e) * SR), 1 - pan, pan)
        # marimba: off-beat chord tones, every other bar
        if b % 2 == 1:
            for k, j in ((1, 2), (3, 3), (5, 4)):
                nm = ch[j]
                put(get(("mar", nm), lambda: _marimba(hz(nm) * 2)) * 0.05, int((t0 + k * e) * SR), 0.35, 0.65)
        # celesta tune: from the second phrase until the last one (the loop seam is just pizzicato, ticks and pad)
        if 4 <= b < bars - 4:
            pos = 0
            for nm, d in TUNE[b % 8]:
                if nm:
                    put(get(("cel", nm, d), lambda: _celesta(hz(nm), d * e)) * 0.06, int((t0 + pos * e) * SR), 0.6, 0.5)
                pos += d
        # drums: the middle of the film only
        if drums:
            for k in range(8):
                if k in (0, 5):
                    put(get(("kick",), lambda: _kick(rng)) * 0.16, int((t0 + k * e) * SR), 1, 1)
                if k in (2, 6):
                    put(get(("rim",), lambda: _rim(rng)) * 0.06, int((t0 + k * e) * SR), 0.9, 1)
            for k in range(16):
                put(get(("sh",), lambda: _shaker(rng)) * (0.025 if k % 2 else 0.035), int((t0 + k * e / 2 + (0.01 if k % 2 else 0)) * SR), 0.6, 1)
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 9000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(1.6 * SR)
    for c in range(2):                                         # a soft hall
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.4 * SR))
        ir = sosfilt(butter(2, 4000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.78 * out[:, c] + 0.22 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 2 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
