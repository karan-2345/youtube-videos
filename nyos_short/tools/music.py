"""
tools/music.py -- a generated music bed (no samples, no licences) for a night story: slow 4/4 in C minor,
Cm - Ab - Eb - Bb, one chord a bar. A low drone, a warm detuned pad that breathes, a sparse music-box motif in the
high register (the lake's "fizz"), a plucked low string on the downbeats, and soft deep drums (a heartbeat-like
pulse) in the middle of the film only, so the end flows back into the start. A hush drops it to the pad alone.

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


CHORDS = [["C2", "G3", "C4", "D#4", "G4"], ["G#1", "G#3", "C4", "D#4", "G4"], ["D#2", "G3", "A#3", "D#4", "G4"], ["A#1", "F3", "A#3", "D4", "F4"]]
# the music-box motif: (beat, note) per bar, two bars that answer each other
MOTIF = [[(0, "G5"), (1.5, "D#5"), (2, "C5"), (3, "D#5")], [(0, "G5"), (1.5, "G#5"), (2, "G5"), (3, "D#5")],
         [(0, "A#5"), (1.5, "G5"), (2, "D#5"), (3, "G5")], [(0, "F5"), (1.5, "D5"), (2, "A#4"), (3.5, "D5")]]


def _lp(x, f, o=2):
    return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _pad(freqs, dur, seed):
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.004, 0.0, 0.0045):
            ph = r.uniform(0, 1)
            x += (2 * ((f * (1 + det) * t + ph) % 1) - 1) * 0.5
    x = _lp(x, 900 + 500 * 0.5)
    env = np.minimum(1, t / (dur * 0.35)) * np.minimum(1, (dur - t) / (dur * 0.35))
    return x * env / (np.abs(x).max() + 1e-9)


def _box(f, seed):
    """A music-box / celesta note: a few inharmonic partials with fast decays."""
    n = int(2.2 * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for k, (m, g, d) in enumerate(((1, 1.0, 0.9), (2.0, 0.35, 0.5), (3.01, 0.2, 0.25), (5.4, 0.1, 0.12))):
        x += np.sin(2 * np.pi * f * m * t) * g * np.exp(-t / d)
    x *= np.minimum(1, t / 0.003)
    return x / (np.abs(x).max() + 1e-9)


def _pluck(f, dur, seed):
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.3) + 0.2 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.15)
    x *= np.exp(-t / 1.1) * np.minimum(1, t / 0.004)
    x += sosfilt(butter(2, [100, 900], btype="band", fs=SR, output="sos"), r.normal(0, 1, n)) * np.exp(-t / 0.02) * 0.3
    return x / (np.abs(x).max() + 1e-9)


def _drum(rng, low=True):
    m = int(0.9 * SR); tt = np.arange(m) / SR
    if low:
        f = 48 + 40 * np.exp(-tt / 0.03)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.35) + _lp(rng.normal(0, 1, m), 600) * np.exp(-tt / 0.02) * 0.4
    f = 90 + 50 * np.exp(-tt / 0.02)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.16) * 0.6


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 23, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 3.48 / 4)) * 4)        # whole 4-bar phrases (~69 bpm)
    bar = total_s / bars
    beat = bar / 4
    n = int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    # the drone: C1 + C2, the whole film (seamless: a whole number of cycles is not needed, it is a steady tone)
    tt = np.arange(n) / SR
    drone = (np.sin(2 * np.pi * hz("C2") * tt) * 0.6 + np.sin(2 * np.pi * hz("C2") / 2 * tt) * 0.5 + np.sin(2 * np.pi * hz("G2") * tt) * 0.12)
    drone *= 0.8 + 0.2 * np.sin(2 * np.pi * tt / bar)
    L += drone * 0.05; R += drone * 0.05
    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in ch[1:]], bar * 1.5, b % 4)
        put(cache[key] * (0.06 if quiet else 0.085), int((t0 - bar * 0.25) * SR), 0.95, 1.0)
        # a low pluck on the downbeat (and beat 3 in the second half of each phrase)
        for k in ((0, 2.5) if b % 4 >= 2 else (0,)):
            key = ("pl", ch[0])
            if key not in cache:
                cache[key] = _pluck(hz(ch[0]) * 2, 2.5, 3)
            put(cache[key] * (0.05 if quiet else 0.11), int((t0 + k * beat) * SR), 1, 0.95)
        # the music box: not in the first bar, not in the last phrase, not in a hush
        if not quiet and 1 <= b < bars - 3:
            for bt, nm in MOTIF[b % 4]:
                key = ("box", nm)
                if key not in cache:
                    cache[key] = _box(hz(nm), 1)
                pan = 0.5 + 0.3 * np.sin(bt * 1.7 + b)
                put(cache[key] * 0.05, int((t0 + bt * beat) * SR), 1 - pan, pan)
        # deep drums: the middle of the film only
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k, lo, g in ((0, True, 0.22), (0.75, True, 0.12), (2, True, 0.18), (3, False, 0.08), (3.5, False, 0.06)):
                put(_drum(rng, lo) * g, int((t0 + k * beat) * SR), 1, 0.92)
    out = np.stack([L, R], 1)
    out = _lp(out, 7000)
    ir_n = int(3.2 * SR)
    for c in range(2):                                         # a big dark hall
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.9 * SR))
        ir = sosfilt(butter(2, 2800, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.7 * out[:, c] + 0.3 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: len(tail)] += tail[:m]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
