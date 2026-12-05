"""
tools/music.py -- a generated music bed (no samples, no licences) for a dark true story: slow and tense. A low string
pad (D minor - B flat - G minor - A) under a music-box melody that sounds a little too sweet, a pulsing low ostinato
in the hook and the disaster, and heavy toms with a metal anvil hit only in the middle (from the rivets to the toll),
so the end flows back into the start. The tempo is set so the film is a whole number of bars (BARS) and the bed is
periodic: the reverb tail wraps round onto the start.

    bed(total_s, drums_on, hush, pulse_on) -> stereo (n, 2) float32
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48_000
BARS = 24

#          bass root  pad tones (Hz)                     music-box notes for the bar
CHORDS = [(73.42, [146.83, 174.61, 220.00, 293.66], [587.33, 698.46, 880.00, 698.46]),   # D minor
          (58.27, [116.54, 146.83, 174.61, 233.08], [587.33, 698.46, 932.33, 880.00]),   # B flat
          (49.00, [98.00, 146.83, 196.00, 233.08], [783.99, 698.46, 587.33, 466.16]),    # G minor
          (55.00, [110.00, 138.59, 164.81, 220.00], [554.37, 659.25, 880.00, 659.25])]   # A (major: the pull home)


def _f(x, kind, f, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=0)


def strings(freqs, dur, rng):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for k, f in enumerate(freqs):
        for det in (-0.15, 0.0, 0.17):
            vib = 1 + 0.002 * np.sin(2 * np.pi * (4.8 + k * 0.3) * t + rng.uniform(0, 6))
            ph = np.cumsum(f * (1 + det / 100) * vib) / SR + rng.uniform(0, 1)
            x += (2 * (ph % 1) - 1) * 0.3
    x = _f(x, "lowpass", 900)
    env = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.0)
    return x * env


def musicbox(f, dur=2.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.3) + 0.18 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.08)
    return x * np.minimum(1, t / 0.002) * np.exp(-t / 0.7)


def low_pluck(f, dur=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t + 1.5 * np.exp(-t / 0.05) * np.sin(2 * np.pi * f * 2 * t))
    return _f(x, "lowpass", 600) * np.minimum(1, t / 0.004) * np.exp(-t / 0.22)


def tom(dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 55 + 70 * np.exp(-t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3)


def anvil(rng, dur=1.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / d) for f, a, d in
            ((1180, 0.5, 0.35), (1730, 0.4, 0.25), (2570, 0.3, 0.18), (3810, 0.2, 0.1)))
    return x + _f(rng.normal(0, 1, n), "highpass", 2000) * np.exp(-t / 0.01) * 0.5


def bed(total_s: float, drums_on=(), hush=(), pulse_on=(), seed: int = 11) -> np.ndarray:
    """drums_on: spans with toms; pulse_on: spans with the low ostinato; hush: spans with only the pad."""
    n = int(round(total_s * SR))
    BAR = total_s / BARS
    BEAT = BAR / 4
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, t0, gl, gr):                     # add with wrap-round (the bed is periodic)
        i = int(round(t0 * SR)) % n
        while len(x):
            j = min(n, i + len(x))
            L[i:j] += x[: j - i] * gl; R[i:j] += x[: j - i] * gr
            x, i = x[j - i:], 0

    mb = {}
    for bar in range(BARS):
        root, tones, mel = CHORDS[bar % 4]
        t0 = bar * BAR
        put(strings(tones, BAR + 1.0, rng) * 0.05, t0 - 0.5, 1.0, 0.92)
        put(strings([root * 2], BAR + 1.0, rng) * 0.04, t0 - 0.5, 0.95, 1.0)
        for b in range(4):
            tb = t0 + b * BEAT
            if not inside(tb, hush) and (bar % 2 == 0 or b in (0, 2)):     # the music box: a falling, slightly sad figure
                f = mel[b] * (0.5 if bar % 8 >= 4 and b == 3 else 1.0)
                if f not in mb:
                    mb[f] = musicbox(f)
                pan = 0.5 + 0.35 * np.sin(bar * 1.3 + b)
                put(mb[f] * 0.05, tb, 1 - pan, pan)
            for e in range(2):                                              # the ostinato, in eighths
                te = tb + e * BEAT / 2
                if inside(te, pulse_on) and not inside(te, hush):
                    put(low_pluck(root * (2 if (b + e) % 3 == 2 else 1)) * 0.11, te, 1, 1)
            if inside(tb, drums_on):
                if b in (0, 2) or (b == 3 and bar % 2):
                    put(tom() * (0.3 if b == 0 else 0.22), tb, 1, 0.95)
                if b == 3 and bar % 2 == 0:
                    put(anvil(rng) * 0.035, tb + BEAT / 2, 0.75, 1)
    out = np.stack([L, R], 1)
    # a dark hall, periodic: convolve circularly
    ir_n = int(2.4 * SR)
    for ch in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.6 * SR))
        ir = sosfilt(butter(2, 3500, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        wet = np.real(np.fft.ifft(np.fft.fft(out[:, ch]) * np.fft.fft(ir, n)))
        out[:, ch] = 0.75 * out[:, ch] + 0.25 * wet
    out = _f(out, "highpass", 30)
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
