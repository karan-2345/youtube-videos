"""
tools/music.py -- a generated music bed (no samples, no licences) for the Opera House: a concert-hall feel in D major,
D - A/C# - Bm - G, a felt piano arpeggio in eighths, a string ensemble pad (detuned saws), a soft "aah" choir that
only sings while the sphere is revealed, a low timpani pulse while the roof is being worked out and built, and a
long hall reverb.

The tempo is set so a whole number of 4-bar phrases fills the video, and whatever rings past the end wraps round
onto the start: the bed loops seamlessly with the picture.

    bed(total_s, drums_on, hush, choir_on, pulse_on) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000

NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# bass, then the chord tones (pad / arpeggio), per bar
CHORDS = [["D2", "D3", "F#3", "A3", "D4", "F#4", "A4"],
          ["C#2", "C#3", "E3", "A3", "C#4", "E4", "A4"],
          ["B1", "B2", "D3", "F#3", "B3", "D4", "F#4"],
          ["G1", "G2", "B2", "D3", "G3", "B3", "D4"]]
ARP = [1, 3, 4, 5, 6, 5, 4, 3]               # eighths over the chord tones


def _sos(kind, f, order=2):
    return butter(order, f, btype=kind, fs=SR, output="sos")


def _piano(f: float, dur: float, seed: int) -> np.ndarray:
    """A soft felt piano: inharmonic partials, each decaying faster the higher it is, a felt hammer thump."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    B = 0.00035
    x = np.zeros(n)
    for k in range(1, 10):
        fk = k * f * np.sqrt(1 + B * k * k)
        if fk > 9000:
            break
        a = (1 / k ** 1.3) * np.exp(-t * (0.55 + 0.45 * k)) * (1 + 0.002 * r.normal())
        x += a * np.sin(2 * np.pi * fk * t + r.uniform(0, 6.28))
    thump = sosfilt(_sos("low", 900), r.normal(0, 1, n)) * np.exp(-t / 0.012) * 0.25
    env = np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.08)
    return (x + thump) * env / (np.abs(x).max() + 1e-9)


def _strings(freqs, dur: float, seed: int) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for c in (-7, 0, 6):
            ff = f * 2 ** (c / 1200) * (1 + 0.003 * np.sin(2 * np.pi * r.uniform(4.5, 5.5) * t + r.uniform(0, 6)))
            ph = np.cumsum(ff) / SR + r.uniform(0, 1)
            x += 2 * (ph % 1) - 1
    x = sosfilt(_sos("low", 1900), x)
    x = sosfilt(_sos("high", 110), x)
    env = np.minimum(1, t / 0.7) * np.minimum(1, (dur - t) / 0.6)
    return x * env / (np.abs(x).max() + 1e-9)


def _choir(freqs, dur: float, seed: int) -> np.ndarray:
    """'Aah': sawtooth voices through three vowel formants, with vibrato and breath."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    src = np.zeros(n)
    for f in freqs:
        for v in range(3):
            ff = f * 2 ** (r.uniform(-9, 9) / 1200) * (1 + 0.006 * np.sin(2 * np.pi * r.uniform(4.6, 5.8) * t + r.uniform(0, 6)))
            ph = np.cumsum(ff) / SR + r.uniform(0, 1)
            src += 2 * (ph % 1) - 1
    src += r.normal(0, 1, n) * 0.15
    x = np.zeros(n)
    for fc, bw, g in ((800, 160, 1.0), (1150, 200, 0.55), (2900, 400, 0.18)):
        x += sosfilt(butter(2, [fc - bw / 2, fc + bw / 2], btype="band", fs=SR, output="sos"), src) * g
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.8)
    return x * env / (np.abs(x).max() + 1e-9)


def _timp(rng) -> np.ndarray:
    m = int(1.2 * SR); tt = np.arange(m) / SR
    f = 62 + 26 * np.exp(-tt / 0.03)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.45)
    skin = sosfilt(_sos("low", 400), rng.normal(0, 1, m)) * np.exp(-tt / 0.03) * 0.5
    return body + skin


def _tick(rng) -> np.ndarray:
    m = int(0.12 * SR); tt = np.arange(m) / SR
    return sosfilt(butter(2, [5000, 11000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.018)


def bed(total_s: float, drums_on: list = (), hush: list = (), choir_on: list = (), pulse_on: list = (), seed: int = 43, **_) -> np.ndarray:
    bars = max(8, int(round(total_s / 2.9 / 4)) * 4)          # whole 4-bar phrases (~82 bpm)
    bar = total_s / bars
    e = bar / 8
    n = int(total_s * SR) + 4 * SR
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
        mid = t0 + bar / 2
        quiet = inside(mid, hush)
        # strings: always (softer in a hush), the chord's middle tones
        key = ("str", b % 4)
        if key not in cache:
            cache[key] = _strings([hz(x) for x in ch[1:5]], bar + 0.9, b % 4)
        put(cache[key] * (0.10 if quiet else 0.075), int((t0 - 0.3) * SR), 0.85, 1.0)
        # bass: a low piano note on the bar
        key = ("pb", ch[0])
        if key not in cache:
            cache[key] = _piano(hz(ch[0]), 3.2, 3)
        put(cache[key] * (0.14 if quiet else 0.2), int(t0 * SR), 1, 1)
        # the arpeggio (sparser in a hush: quarter notes)
        for k in range(8):
            if quiet and k % 2:
                continue
            nm = ch[ARP[k]]
            key = ("p", nm)
            if key not in cache:
                cache[key] = _piano(hz(nm), 2.2, int(hz(nm)))
            pan = 0.5 + 0.25 * np.sin(k * 0.8 + b * 0.3)
            vel = (0.11 if k in (0, 4) else 0.075) * (0.8 if quiet else 1.0)
            put(cache[key] * vel, int((t0 + k * e + rng.normal(0, 0.004)) * SR), 1 - pan, pan)
        # the choir: only while the sphere is revealed
        if inside(mid, choir_on):
            key = ("ch", b % 4)
            if key not in cache:
                cache[key] = _choir([hz(x) for x in ch[3:6]], bar + 1.2, 10 + b % 4)
            put(cache[key] * 0.11, int((t0 - 0.4) * SR), 0.95, 0.9)
        # timpani on beats 1 and 3, ticks on the eighths: while the roof is being worked out and built
        if inside(mid, drums_on) and not quiet:
            for k in (0, 4):
                put(_timp(rng) * (0.2 if k == 0 else 0.13), int((t0 + k * e) * SR), 1, 1)
            for k in range(8):
                put(_tick(rng) * (0.03 if k % 2 else 0.05), int((t0 + k * e) * SR), 0.8, 1.0)
        elif inside(mid, pulse_on):
            put(_timp(rng) * 0.11, int(t0 * SR), 1, 1)                # a heartbeat on the bar: the hook, the end
    out = np.stack([L, R], 1)
    out = sosfilt(_sos("low", 7000), out, axis=0)
    ir_n = int(2.6 * SR)
    for c in range(2):                                             # a concert hall
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.62 * SR))
        ir = sosfilt(_sos("low", 4200), ir)
        ir[: int(0.02 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.74 * out[:, c] + 0.26 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 4 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail[: m]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
