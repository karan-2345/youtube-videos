"""
tools/music.py -- a generated music bed for the Pompeii Short (no samples, no licences): slow, dark and quiet.
A low drone on D with a breathing fifth, sparse plucked-lyre notes (Karplus-Strong) in D minor with a flat second
(Dm - Bb - Gm - A), a soft felt-piano-like high note now and then, and a low frame-drum pulse only in the middle so the
end flows back into the start. 66 bpm, 4/4: 72 s is about 20 bars.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BPM = 66.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT

D2 = 73.42
CHORDS = [(73.42, [146.83, 174.61, 220.00, 293.66, 349.23]),      # D minor
          (58.27, [116.54, 174.61, 233.08, 293.66, 349.23]),      # Bb
          (49.00, [98.00, 146.83, 196.00, 233.08, 293.66]),       # G minor
          (55.00, [110.00, 164.81, 220.00, 277.18, 329.63])]      # A (major: the pull back to D)
PATTERN = [0, 2, 3, 1, 4, 2]                                       # lyre notes per bar, on eighths 0,3,4,6,7(,...)
SLOTS = [0, 3, 4, 6]


def _lp(x, hi, order=2):
    return sosfilt(butter(order, hi, btype="low", fs=SR, output="sos"), x, axis=0)


def _hp(x, lo, order=2):
    return sosfilt(butter(order, lo, btype="high", fs=SR, output="sos"), x, axis=0)


def lyre(f, rng, dur=2.6):
    """Karplus-Strong plucked string, a little damped."""
    n = int(dur * SR); p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p); buf = np.convolve(buf, np.ones(3) / 3, mode="same")
    out = np.empty(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.4985 * (buf[i % p] + buf[(i + 1) % p])
    t = np.arange(n) / SR
    return _lp(out, 3500) * np.minimum(1, (dur - t) / 0.2)


def drone(dur, rng):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f, a in ((D2, 1.0), (D2 * 1.5, 0.45), (D2 * 2, 0.35), (D2 * 0.5, 0.6)):
        for det in (-0.15, 0.15):
            ph = 2 * np.pi * f * (1 + det / 100) * t + rng.uniform(0, 6)
            x += a * (2 * ((ph / (2 * np.pi)) % 1) - 1) * 0.5
    x = _lp(x, 500, 2)
    breathe = 0.75 + 0.25 * np.sin(2 * np.pi * t / (2 * BAR) - np.pi / 2)      # swells every two bars
    return x * breathe


def frame_drum(rng, dur=0.7):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 62 + 40 * np.exp(-t / 0.04)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    x += sosfilt(butter(2, [200, 1200], btype="band", fs=SR, output="sos"), rng.normal(0, 1, n)) * np.exp(-t / 0.03) * 0.3
    return x


def bell(f, dur=3.5):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.4) + 0.15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.15)
    return x * np.minimum(1, t / 0.005) * np.exp(-t / 1.4)


def bed(total_s: float, drums_on: list[tuple[float, float]] = (), hush: list[tuple[float, float]] = (),
        seed: int = 11) -> np.ndarray:
    n = int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        j = min(n, i + len(x))
        if j > i:
            L[i:j] += x[: j - i] * gl; R[i:j] += x[: j - i] * gr

    dr = drone(n / SR, rng) * 0.11
    L += dr; R += dr * 0.95
    cache: dict = {}
    bar = 0
    while bar * BAR < total_s:
        root, tones = CHORDS[bar % 4]
        t0 = bar * BAR
        # low root under the drone
        m = int(BAR * SR); tt = np.arange(m) / SR
        sub = np.sin(2 * np.pi * root * tt) * np.minimum(1, tt / 0.3) * np.minimum(1, (BAR - tt) / 0.5) * 0.05
        put(sub, int(t0 * SR), 1, 1)
        for s, slot in enumerate(SLOTS):
            ts = t0 + slot * BEAT / 2
            if ts >= total_s or inside(ts, hush):
                continue
            f = tones[PATTERN[(bar + s) % len(PATTERN)]]
            key = (round(f, 2), s % 2)
            if key not in cache:
                cache[key] = lyre(f, np.random.default_rng(int(f * 10) + s))
            pan = 0.5 + 0.35 * np.sin(bar * 1.3 + s)
            put(cache[key] * (0.10 if s == 0 else 0.07), int(ts * SR), 1 - pan, pan)
        if bar % 2 == 1 and not inside(t0, hush):
            put(bell(tones[-1] * 2) * 0.03, int((t0 + 2 * BEAT) * SR), 0.6, 0.9)
        for b in range(4):
            tb = t0 + b * BEAT
            if inside(tb, drums_on) and tb < total_s:
                put(frame_drum(rng) * (0.22 if b in (0, 2) else 0.1), int(tb * SR), 1, 1)
        bar += 1
    out = np.stack([L, R], 1)
    # a large dark hall; the tail past the end wraps round onto the start (seamless loop)
    ir_n = int(3.0 * SR)
    for ch in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.75 * SR))
        ir = sosfilt(butter(2, 2800, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, ch] = 0.72 * out[:, ch] + 0.28 * oaconvolve(out[:, ch], ir)[:len(out)]
    m = int(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: len(tail)] += tail[: m]
    out = _hp(out, 35)
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
