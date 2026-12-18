"""
tools/music.py -- a generated music bed (no samples, no licences) for the Damascus steel Short: old, mysterious, warm,
from the Persian and Syrian world the swords came from. D Hijaz (D Eb F# G A Bb C), a four-bar cadence that keeps
falling home (D - Eb - Gm - D): a dark bowed drone, a soft sub, a plucked string (Karplus-Strong, oud-like) playing
the mode, and a frame drum (doum and tek) in the middle of the film only, so the end flows back into the start.

The tempo is set so a whole number of 4-bar phrases fills the video: the bed loops seamlessly with the picture.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import zlib

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# root (sub), drone voicing, plucked line (eighths; None = rest)
CHORDS = [
    ("D2", ["D3", "A3", "D4", "F#4"], ["D4", "D#4", "F#4", "G4", "A4", "G4", "F#4", "D#4"]),
    ("D#2", ["D#3", "G3", "A#3", "D#4"], ["G4", None, "F#4", "D#4", "D4", "D#4", "G4", None]),
    ("G1", ["D3", "G3", "A#3", "D4"], ["A#4", "A4", "G4", "F#4", "G4", "A4", "A#4", "C5"]),
    ("D2", ["D3", "A3", "C4", "F#4"], ["A4", "G4", "F#4", "D#4", "D4", None, "D4", None]),
]


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _drone(freqs, dur, rng):
    """A bowed, breathing drone: detuned saws through a soft low-pass, slow swells."""
    n = int(dur * SR); t = np.arange(n) / SR
    L, R = np.zeros(n), np.zeros(n)
    for f in freqs:
        for det, pan in ((-0.06, 0.2), (0.0, 0.5), (0.07, 0.8)):
            ff = f * 2 ** (det / 12)
            saw = 2 * ((ff * t + rng.uniform(0, 1)) % 1) - 1
            L += saw * (1 - pan); R += saw * pan
    x = np.stack([L, R], 1)
    x = _lp(x, 1100, 2)
    bow = 0.8 + 0.2 * np.sin(2 * np.pi * 0.35 * t + rng.uniform(0, 6))
    env = np.minimum(1, t / 1.0) * np.minimum(1, (dur - t) / 1.0) * bow
    return x * env[:, None] / (np.abs(x).max() + 1e-9)


def _pluck(f, dur, rng, bright=0.55):
    """Karplus-Strong: a plucked gut string, a little nasal (oud-like)."""
    N = max(2, int(round(SR / f))); n = int(dur * SR)
    y = np.zeros(n + N + 1)
    burst = rng.uniform(-1, 1, N)
    burst = bright * burst + (1 - bright) * 0.5 * (burst + np.roll(burst, 1))
    y[1:N + 1] = burst
    d = 0.996
    for s in range(N + 1, n + N + 1, N):
        e = min(s + N, n + N + 1)
        y[s:e] = d * 0.5 * (y[s - N:e - N] + y[s - N - 1:e - N - 1])
    x = y[1:n + 1]
    x = x + 0.4 * sosfilt(butter(2, [f * 1.9, f * 2.1], btype="band", fs=SR, output="sos"), x)     # body, nasal
    x *= np.minimum(1, (dur - np.arange(n) / SR) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * f * 2 * t)
    env = np.minimum(1, t / 0.08) * np.exp(-t / 2.0) * np.minimum(1, (dur - t) / 0.15)
    return x * env


def _doum(rng):
    m = int(0.6 * SR); tt = np.arange(m) / SR
    body = np.sin(2 * np.pi * np.cumsum(62 + 55 * np.exp(-tt / 0.04)) / SR) * np.exp(-tt / 0.28)
    skin = sosfilt(butter(2, 900, btype="low", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.03) * 0.5
    return body + skin


def _tek(rng):
    m = int(0.15 * SR); tt = np.arange(m) / SR
    x = sosfilt(butter(2, [1800, 7000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.025)
    return x + np.sin(2 * np.pi * 640 * tt) * np.exp(-tt / 0.02) * 0.3


def _jingle(rng):
    m = int(0.12 * SR); tt = np.arange(m) / SR
    x = sum(np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) for f in (5200, 6900, 8300)) * np.exp(-tt / 0.04)
    return x * np.minimum(1, tt / 0.004) / 3


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 11, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.55 / 4)) * 4)            # whole 4-bar phrases (~94 bpm)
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
        root, drone, line = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        drums = inside(t0 + bar / 2, drums_on) and not quiet
        key = ("drone", b % 4)
        if key not in cache:
            cache[key] = _drone([hz(x) for x in drone], bar + 1.2, np.random.default_rng(b % 4))
        put(cache[key], t0 - 0.3, 0.13 if quiet else 0.16)
        key = ("sub", root)
        if key not in cache:
            cache[key] = _sub(hz(root), bar * 0.5 + 0.3)
        for k in (0, 4):
            put(cache[key], t0 + k * e, 0.1 if quiet else 0.18)
        # the plucked line: full in the middle, sparse at the ends (and in the hush)
        sparse = quiet or not drums
        for k, nm in enumerate(line):
            if nm is None or (sparse and k % 2):
                continue
            key = ("pl", nm, k % 3)
            if key not in cache:
                cache[key] = _pluck(hz(nm), 1.8, np.random.default_rng(zlib.crc32(f"{nm}/{k % 3}".encode())))
            put(cache[key], t0 + k * e + rng.uniform(0, 0.012), (0.06 if k % 4 else 0.08) * (0.75 if sparse else 1), 0.35 + 0.3 * (k % 3) / 2)
        # the frame drum: the middle of the film only
        if drums:
            for k in range(8):
                if k in (0, 3) or (k == 6 and b % 2 == 0):
                    put(_doum(rng), t0 + k * e, 0.26 if k == 0 else 0.18)
                if k in (2, 5, 7):
                    put(_tek(rng), t0 + k * e, 0.07 if k != 7 else 0.05, 0.62)
                put(_jingle(rng), t0 + k * e + (0.01 if k % 2 else 0), 0.012 + 0.008 * (k % 2), 0.4)
    out = _lp(out, 9000, 2)
    # a stone hall
    ir_n = int(2.8 * SR)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.8 * SR))
        ir = sosfilt(butter(2, 4000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.7 * out[:, c] + 0.3 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: min(m, len(tail))] += tail[:m]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
