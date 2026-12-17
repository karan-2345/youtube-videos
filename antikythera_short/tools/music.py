"""
tools/music.py -- a generated music bed (no samples, no licences) for the Antikythera Short: ancient, mysterious,
a little cosmic. D minor (Dm(add9) - Bbmaj7 - Gm9 - A7sus/A), 4/4: a warm detuned pad, a plucked lyre (Karplus-Strong)
playing arpeggios, a soft sub bass, a felt-piano motif in the hush, and a frame-drum beat in the middle of the film
only, so the end flows back into the start.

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


# root (bass), pad voicing, arpeggio notes
CHORDS = [
    ("D2", ["A3", "D4", "E4", "F4"], ["D4", "A4", "D5", "E5", "F5", "E5", "D5", "A4"]),
    ("A#1", ["A#3", "D4", "F4", "A4"], ["A#3", "F4", "A#4", "D5", "F5", "D5", "A#4", "F4"]),
    ("G1", ["G3", "A#3", "D4", "F4"], ["G4", "A#4", "D5", "F5", "A5", "F5", "D5", "A#4"]),
    ("A1", ["G3", "A3", "C#4", "E4"], ["A3", "E4", "A4", "C#5", "E5", "C#5", "A4", "E4"]),
]
MOTIF = [("F5", 0, 3), ("E5", 3, 1), ("D5", 4, 2), ("A4", 6, 2)]       # (note, start eighth, length in eighths)


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _pad(freqs, dur, rng):
    n = int(dur * SR); t = np.arange(n) / SR
    L, R = np.zeros(n), np.zeros(n)
    for f in freqs:
        for det, pan in ((-0.07, 0.25), (0.0, 0.5), (0.08, 0.75)):
            ff = f * 2 ** (det / 12)
            ph = rng.uniform(0, 1)
            saw = 2 * ((ff * t + ph) % 1) - 1
            L += saw * (1 - pan); R += saw * pan
    x = np.stack([L, R], 1)
    x = _lp(x, 1400, 2)
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9)
    return x * env[:, None] / (np.abs(x).max() + 1e-9)


def _bell(f, dur, bright=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 2.2 * bright * np.exp(-t / 0.25)
    x = np.sin(2 * np.pi * f * t + mod) * np.exp(-t / 0.9) + 0.25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.35)
    x *= np.minimum(1, t / 0.003)
    return x / (np.abs(x).max() + 1e-9)


def _lyre(f, dur, bright=1.0, seed=0):
    """A plucked gut string (Karplus-Strong, computed one period at a time)."""
    n = int(dur * SR); N = max(2, int(round(SR / f)))
    rng = np.random.default_rng(int(f * 10) + seed)
    y = np.zeros(n + N + 1)
    exc = rng.uniform(-1, 1, N)
    exc = sosfilt(butter(1, min(0.45 * SR, 2500 + 4000 * bright), btype="low", fs=SR, output="sos"), exc)
    y[1:N + 1] = exc
    g = 0.5 * (0.9985 - 0.0006 * f / 440)
    for i in range(N + 1, n + N + 1, N):
        m = min(N, n + N + 1 - i)
        y[i:i + m] = g * (y[i - N:i - N + m] + y[i - N - 1:i - N - 1 + m])
    x = y[1:n + 1]
    x = x * np.minimum(1, (dur - np.arange(n) / SR) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _piano(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) * g * np.exp(-t / (1.4 / k)) for k, g in ((1, 1.0), (2, 0.45), (3, 0.2), (4, 0.1)))
    x = _lp(x * np.minimum(1, t / 0.004), 2600)
    return x / (np.abs(x).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2 * t)
    env = np.minimum(1, t / 0.05) * np.exp(-t / 1.6) * np.minimum(1, (dur - t) / 0.1)
    return x * env


def _kick(rng):
    m = int(0.5 * SR); tt = np.arange(m) / SR
    return np.sin(2 * np.pi * np.cumsum(62 + 50 * np.exp(-tt / 0.04)) / SR) * np.exp(-tt / 0.3) + sosfilt(butter(2, 900, btype='low', fs=SR, output='sos'), rng.normal(0, 1, m)) * np.exp(-tt / 0.02) * 0.5


def _rim(rng):
    m = int(0.15 * SR); tt = np.arange(m) / SR
    x = sosfilt(butter(2, [1500, 6000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.02)
    return x + np.sin(2 * np.pi * 820 * tt) * np.exp(-tt / 0.015) * 0.4


def _shaker(rng):
    m = int(0.08 * SR); tt = np.arange(m) / SR
    return sosfilt(butter(2, 7000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.minimum(1, tt / 0.01) * np.exp(-tt / 0.025)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 7, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.6 / 4)) * 4)             # whole 4-bar phrases (~92 bpm)
    bar = total_s / bars
    e = bar / 8                                                    # an eighth note
    n = int(total_s * SR) + 4 * SR
    out = np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, t0, g, pan=0.5):
        i = max(0, int(t0 * SR)); end = min(n, i + len(x))
        if end <= i:
            return
        seg = x[: end - i]
        if seg.ndim == 1:
            out[i:end, 0] += seg * g * (1 - pan) * 2 ** 0.5; out[i:end, 1] += seg * g * pan * 2 ** 0.5
        else:
            out[i:end] += seg * g

    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        root, pad, arp = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in pad], bar + 1.0, np.random.default_rng(b % 4))
        put(cache[key], t0, 0.12 if quiet else 0.16)
        key = ("sub", root)
        if key not in cache:
            cache[key] = _sub(hz(root), bar * 0.5 + 0.2)
        for k in (0, 4):
            put(cache[key], t0 + k * e, 0.1 if quiet else 0.2)
        # the arpeggio (sparser in the hush)
        for k in range(8):
            if quiet and k % 2:
                continue
            nm = arp[k]
            key = ("lyre", nm)
            if key not in cache:
                cache[key] = _lyre(hz(nm), 2.2)
            put(cache[key], t0 + k * e, (0.05 if k % 4 else 0.07) * (0.7 if quiet else 1), 0.3 + 0.4 * (k % 3) / 2)
        # the felt piano motif: in the hush, and on the last phrase before the loop seam it stays out
        if quiet or (4 <= b < bars - 4 and b % 4 == 2):
            for nm, st, ln in MOTIF:
                key = ("pno", nm)
                if key not in cache:
                    cache[key] = _piano(hz(nm), 2.5)
                put(cache[key], t0 + st * e, 0.07, 0.55)
        # the beat: the middle of the film only
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k in range(8):
                if k in (0, 3, 4) or (k == 7 and b % 2):
                    put(_kick(rng), t0 + k * e, 0.22 if k in (0, 4) else 0.12)
                if k in (2, 6):
                    put(_rim(rng), t0 + k * e, 0.06, 0.6)
                put(_shaker(rng), t0 + k * e + (0.012 if k % 2 else 0), 0.025 + 0.015 * (k % 2), 0.35)
    out = _lp(out, 9000, 2)
    # a big soft hall
    ir_n = int(2.6 * SR)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.75 * SR))
        ir = sosfilt(butter(2, 4500, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.72 * out[:, c] + 0.28 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: min(m, len(tail))] += tail[:m]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
