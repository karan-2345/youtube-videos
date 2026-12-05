"""
tools/music.py -- a generated music bed (no samples, no licences): a cinematic space synth in A minor.
Am(add9) - Fmaj7 - C - G6, a wide detuned-saw pad whose filter breathes over eight bars, a 16th-note pluck arpeggio
with a ping-pong echo, a sub bass, and soft electronic drums in the middle of the film only, so the end flows back
into the start. In a "hush" (the freeze-frame) only the pad and a high glassy drone remain.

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


# (bass, pad notes, arpeggio notes)
CHORDS = [
    ("A1", ["A3", "C4", "E4", "B4"], ["A4", "C5", "E5", "B5", "E6"]),
    ("F1", ["F3", "A3", "C4", "E4"], ["F4", "A4", "C5", "E5", "A5"]),
    ("C2", ["G3", "C4", "E4", "G4"], ["C5", "E5", "G5", "C6", "G5"]),
    ("G1", ["G3", "B3", "D4", "E4"], ["G4", "B4", "D5", "E5", "B5"]),
]
ARP = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1]


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def _saw(f, t, ph0=0.0):
    return 2 * ((f * t + ph0) % 1) - 1


def _pad(freqs, dur, seed):
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    L, R = np.zeros(n), np.zeros(n)
    for f in freqs:
        for k, det in enumerate((-0.011, -0.004, 0.0, 0.005, 0.012)):
            s = _saw(f * (1 + det), t, r.random())
            pan = k / 4
            L += s * (1 - pan); R += s * pan
    env = np.minimum(1, t / 0.7) * np.minimum(1, (dur - t) / 0.9)
    return np.stack([_lp(L, 1500) * env, _lp(R, 1500) * env], 1) / (len(freqs) * 5)


def _pluck(f, dur=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    x = 0.6 * np.sign(np.sin(2 * np.pi * f * t)) + 0.6 * _saw(f, t) + 0.4 * np.sin(2 * np.pi * f * 2 * t)
    # a filter that closes fast: brighter attack, round tail
    bright = _lp(x, 5200); dark = _lp(x, 900)
    k = np.exp(-t / 0.05)
    y = (bright * k + dark * (1 - k)) * np.exp(-t / 0.16) * np.minimum(1, t / 0.002)
    return y / (np.abs(y).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * _lp(_saw(f, t), 400)
    return x * np.minimum(1, t / 0.01) * np.minimum(1, (dur - t) / 0.05) * np.exp(-t / 1.2)


def _kick(rng):
    m = int(0.45 * SR); tt = np.arange(m) / SR
    f = 46 + 90 * np.exp(-tt / 0.035)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.22) + _lp(rng.normal(0, 1, m), 3000) * np.exp(-tt / 0.004) * 0.3


def _snare(rng):
    m = int(0.4 * SR); tt = np.arange(m) / SR
    nz = sosfilt(butter(2, [1200, 7000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.09)
    return nz + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.05) * 0.6


def _hat(rng, open_=False):
    m = int(0.25 * SR); tt = np.arange(m) / SR
    return sosfilt(butter(2, 7000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / (0.09 if open_ else 0.022))


def _glassdrone(dur, seed):
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t + r.random() * 6) * (0.6 + 0.4 * np.sin(2 * np.pi * (0.13 + 0.05 * k) * t + k))
            for k, f in enumerate((hz("E6"), hz("A6"), hz("B6") * 1.003)))
    env = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 1.0)
    return x * env / 3


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 23, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.0 / 4)) * 4)          # whole 4-bar phrases (~124 bpm)
    bar = total_s / bars
    beat, s16 = bar / 4, bar / 16
    n = int(total_s * SR) + 5 * SR
    L, R = np.zeros(n), np.zeros(n)
    dL, dR = np.zeros(n), np.zeros(n)                          # the echo send
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr, send=0.0):
        i = max(0, i); end = min(n, i + len(x))
        if end <= i:
            return
        y = x[: end - i]
        if y.ndim == 2:
            L[i:end] += y[:, 0] * gl; R[i:end] += y[:, 1] * gr
        else:
            L[i:end] += y * gl; R[i:end] += y * gr
            if send:
                dL[i:end] += y * gl * send; dR[i:end] += y * gr * send

    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        bass, padn, arpn = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        drums = inside(t0 + bar / 2, drums_on) and not quiet
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in padn], bar + 1.0, b % 4)
        swell = 0.75 + 0.25 * np.sin(2 * np.pi * b / 8)          # the pad breathes over eight bars
        put(cache[key] * (0.5 if quiet else 0.8) * swell, int((t0 - 0.25) * SR), 1, 1)
        if quiet:
            key = ("glass", b)
            put(_glassdrone(bar + 1.0, b) * 0.05, int((t0 - 0.3) * SR), 1, 1)
            continue
        # sub bass: whole notes, pulsing eighths where the drums play
        if drums:
            for k in range(8):
                key = ("sub8", bass)
                if key not in cache:
                    cache[key] = _sub(hz(bass), beat / 2 * 0.9)
                put(cache[key] * (0.32 if k % 2 == 0 else 0.22), int((t0 + k * beat / 2) * SR), 1, 1)
        else:
            key = ("sub", bass)
            if key not in cache:
                cache[key] = _sub(hz(bass), bar * 0.98)
            put(cache[key] * 0.3, int(t0 * SR), 1, 1)
        # the arpeggio, with a ping-pong echo
        for k in range(16):
            nm = arpn[ARP[k] % len(arpn)]
            key = ("pl", nm)
            if key not in cache:
                cache[key] = _pluck(hz(nm))
            acc = 1.0 if k % 4 == 0 else 0.72
            pan = 0.5 + 0.22 * np.sin(k * 0.9 + b * 0.5)
            put(cache[key] * 0.07 * acc, int((t0 + k * s16) * SR), 1 - pan, pan, send=0.6)
        if drums:
            for k in range(4):
                if k in (0, 2):
                    put(_kick(rng) * 0.5, int((t0 + k * beat) * SR), 1, 1)
                else:
                    put(_snare(rng) * 0.16, int((t0 + k * beat) * SR), 0.95, 1)
            if b % 4 == 3:
                put(_kick(rng) * 0.35, int((t0 + 3.5 * beat) * SR), 1, 1)
            for k in range(8):
                put(_hat(rng, k == 7 and b % 2 == 1) * (0.05 if k % 2 else 0.03), int((t0 + k * beat / 2) * SR), 0.8, 1)
    # ping-pong echo of the arpeggio: dotted eighths, alternating sides
    dly = int(0.75 * beat * SR)
    eL, eR = np.zeros(n), np.zeros(n)
    srcL, srcR = dL.copy(), dR.copy()
    g = 0.5
    for k in range(1, 6):
        sh = dly * k
        if sh >= n:
            break
        src = (srcR if k % 2 else srcL)
        tgt = eL if k % 2 else eR
        tgt[sh:] += src[: n - sh] * g ** k
    L += _lp(eL, 3500); R += _lp(eR, 3500)
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 30, btype="high", fs=SR, output="sos"), out, axis=0)
    # a big space: long decorrelated reverb tails
    ir_n = int(3.2 * SR)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.75 * SR))
        ir = _lp(ir, 5000)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.78 * out[:, c] + 0.3 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 5 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail[: m]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
