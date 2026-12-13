"""
tools/music.py -- a generated music bed (no samples, no licences) for the hidden-void Short: a slow, mysterious piece
in D harmonic minor (the B-flat to C-sharp step gives it its Middle-Eastern colour), Dm - Bb - Gm - A:
a low drone, a soft string pad, glassy plucked arpeggios with an echo (the muons), a breathy ney-like flute in the
middle phrases, and a frame-drum pulse (dum ... tek) under the investigation only, so the end flows back into the start.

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


CHORDS = [["D2", "A2", "D3", "F3", "A3", "D4", "F4", "A4", "D5"],
          ["A#1", "F2", "A#2", "D3", "F3", "A#3", "D4", "F4", "A#4"],
          ["G2", "D3", "G3", "A#3", "D4", "G4", "A#4", "D5", "G5"],
          ["A2", "E3", "A3", "C#4", "E4", "A4", "C#5", "E5", "A5"]]
ARP = [5, 6, 7, 8, 7, 6, 7, 5]                 # eighths over the upper voicing
# the flute: two 4-bar phrases (note, eighths); a bar = 8 eighths
TUNE = [
    [("A4", 3), ("A#4", 1), ("C#5", 2), ("D5", 2)], [("F5", 4), ("E5", 2), ("D5", 2)],
    [("D5", 2), ("A#4", 2), ("G4", 2), ("A#4", 2)], [("C#5", 3), ("A#4", 1), ("A4", 4)],
    [("D5", 2), ("E5", 1), ("F5", 1), ("A5", 4)], [("G5", 2), ("F5", 2), ("D5", 4)],
    [("A#4", 2), ("C#5", 2), ("D5", 2), ("E5", 2)], [("C#5", 4), ("A4", 4)],
]


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def _bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _pad(freqs, dur: float, seed: int) -> np.ndarray:
    """Soft strings: detuned saws, low-passed, slow swell."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.004, 0.0, 0.0045):
            ph = r.uniform(0, 1) + f * (1 + det) * t
            x += (2 * (ph % 1) - 1) * 0.33
    x = _lp(x, 1400)
    x *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.37 * t + r.uniform(0, 6))
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9)
    return x * env / (np.abs(x).max() + 1e-9)


def _drone(f: float, dur: float) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * 1.001 * t) + 0.18 * np.sin(2 * np.pi * 3 * f * t)
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return x * env / 1.5


def _glass(f: float, dur: float = 1.6) -> np.ndarray:
    """A glassy pluck: two-operator FM with a fast decay."""
    n = int(dur * SR); t = np.arange(n) / SR
    idx = 2.2 * np.exp(-t / 0.08)
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / 0.42)
    x += 0.25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.18)
    return x * np.minimum(1, t / 0.002)


def _ney(f: float, dur: float, seed: int) -> np.ndarray:
    """A breathy end-blown flute: sine + a little 2nd/3rd harmonic, vibrato, breath noise."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.007 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.35)
    ph = np.cumsum(f * vib) / SR
    x = np.sin(2 * np.pi * ph) + 0.18 * np.sin(4 * np.pi * ph) + 0.06 * np.sin(6 * np.pi * ph)
    breath = _bp(r.normal(0, 1, n), f * 0.8, min(f * 4, 9000)) * 0.22
    env = np.minimum(1, t / 0.09) * np.minimum(1, (dur - t) / 0.12) * (0.8 + 0.2 * np.minimum(1, t / 0.5))
    return (x + breath) * env / 1.3


def _dum(rng) -> np.ndarray:
    m = int(0.6 * SR); tt = np.arange(m) / SR
    f = 62 + 46 * np.exp(-tt / 0.025)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.2) + rng.normal(0, 1, m) * np.exp(-tt / 0.004) * 0.12


def _tek(rng) -> np.ndarray:
    m = int(0.25 * SR); tt = np.arange(m) / SR
    x = _bp(rng.normal(0, 1, m), 1800, 7000) * np.exp(-tt / 0.018)
    return x + np.sin(2 * np.pi * 420 * tt) * np.exp(-tt / 0.03) * 0.3


def _shaker(rng) -> np.ndarray:
    m = int(0.08 * SR); tt = np.arange(m) / SR
    return _bp(rng.normal(0, 1, m), 5000, 12000) * np.sin(np.pi * tt / 0.08) ** 2


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 43, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.9 / 4)) * 4)          # whole 4-bar phrases (~82 bpm)
    bar = total_s / bars
    e = bar / 8
    PRE = SR                                                    # 1 s before t = 0 (it wraps onto the end)
    n = PRE + int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i += PRE
        if i < 0:
            x, i = x[-i:], 0
        end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        # drone on the root, the pad on the middle voicing (overlapping into the next bar for a smooth crossfade)
        key = ("drone", b % 4)
        if key not in cache:
            cache[key] = _drone(hz(ch[0]), bar + 1.2)
        put(cache[key] * 0.11, int((t0 - 0.6) * SR), 1, 1)
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in ch[2:6]], bar + 1.8, b % 4)
        put(cache[key] * (0.05 if quiet else 0.085), int((t0 - 0.9) * SR), 0.95, 1.0)
        # glassy arpeggio with a dotted-eighth echo (the echo is added at the end)
        if not quiet:
            for k in range(8):
                if rng.random() < 0.12:
                    continue
                nm = ch[ARP[k]]
                f = hz(nm) * 2
                key = ("g", nm)
                if key not in cache:
                    cache[key] = _glass(f)
                pan = 0.5 + 0.35 * np.sin(k * 0.9 + b * 0.7)
                put(cache[key] * (0.05 if k in (0, 4) else 0.032), int((t0 + k * e) * SR), 1 - pan, pan)
        # the flute: from the second phrase until the last one (the loop seam is drone, pad and glass only)
        if 4 <= b < bars - 4 and not quiet:
            pos = 0
            for nm, d in TUNE[b % 8]:
                key = ("ney", nm, d)
                if key not in cache:
                    cache[key] = _ney(hz(nm), d * e + 0.12, d + len(nm))
                put(cache[key] * 0.06, int((t0 + pos * e) * SR), 0.6, 0.5)
                pos += d
        # frame drum: dum . . tek | dum . tek . (the investigation only)
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k in range(8):
                g = {0: 0.16, 3: 0.07, 4: 0.12}.get(k)
                if g:
                    put(_dum(rng) * g, int((t0 + k * e) * SR), 1, 1)
                if k in (2, 6):
                    put(_tek(rng) * 0.05, int((t0 + k * e + 0.008) * SR), 0.8, 1)
                put(_shaker(rng) * (0.012 if k % 2 else 0.02), int((t0 + k * e + (0.01 if k % 2 else 0)) * SR), 0.7, 1)
    out = np.stack([L, R], 1)
    # echo on everything (it is mostly the glass that rings): dotted eighth, ping-pong
    d = int(e * 1.5 * SR)
    echo = np.zeros_like(out)
    for k, g in enumerate((0.3, 0.18, 0.1)):
        s = d * (k + 1)
        src = out[:-s] if s < len(out) else out[:0]
        echo[s:, (k + 1) % 2] += src[:, 0] * g
        echo[s:, k % 2] += src[:, 1] * g * 0.6
    out = out + _lp(echo, 5000)
    out = sosfilt(butter(2, 9000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(2.6 * SR)
    for c in range(2):                                         # a large dark hall
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.6 * SR))
        ir = sosfilt(butter(2, 3000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.75 * out[:, c] + 0.3 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    head, tail = out[:PRE].copy(), out[PRE + m:].copy()
    out = out[PRE:PRE + m]
    out[m - PRE:] += head                                      # bar 0's lead-in belongs to the end of the loop
    out[: len(tail)] += tail[: m]                              # the reverb and the echo ring on into the start
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
