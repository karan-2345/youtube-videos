"""
tools/music.py -- a generated music bed (no samples, no licences): a curious, clockwork feel for the inside of a cell.
4/4 at the kinesin's own pace (one beat = one step of the hero at its base rate: 140 beats = 35 bars over the film),
D major, Dmaj7 - Bm7 - Gmaj7 - A; a marimba arpeggio in eighths, a plucked bass, a soft string pad, a glockenspiel
motif, and a light beat (soft kick, ticking hats, a finger snap) in the middle of the film only. Where the story turns
(the faulty gene) the harmony goes minor and the beat drops out; the last bars are pad and marimba, so the end flows
back into the start.

    bed(total_s, drums_on, hush, minor) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000

NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


MAJOR = [["D2", "A3", "C#4", "F#4", "A4", "D5"], ["B1", "F#3", "A3", "D4", "F#4", "B4"],
         ["G1", "D3", "F#3", "B3", "D4", "G4"], ["A1", "E3", "G3", "C#4", "E4", "A4"]]
MINOR = [["B1", "F#3", "B3", "D4", "F#4", "B4"], ["G1", "D3", "G3", "B3", "D4", "G4"],
         ["E2", "B2", "E3", "G3", "B3", "E4"], ["F#1", "C#3", "F#3", "A#3", "C#4", "F#4"]]
ARP = [1, 2, 3, 4, 5, 4, 3, 2]                # eighths, up and down
# the glockenspiel motif (beats, note) over two bars, answered with a variation
MOTIF = [[(0, "A5"), (1, "F#5"), (1.5, "E5"), (2, "D5"), (3, "E5")], [(0, "F#5"), (2, "A5"), (2.5, "B5"), (3, "A5")],
         [(0, "B5"), (1, "A5"), (1.5, "F#5"), (2, "E5"), (3, "D5")], [(0, "E5"), (1, "F#5"), (2, "D5")]]


def _ks(f: float, dur: float, seed: int, bright: float = 0.5, decay: float = 0.996) -> np.ndarray:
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
    x = sosfilt(butter(2, 1800, btype="low", fs=SR, output="sos"), out) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _marimba(f: float, dur: float = 1.2) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.42) + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.07)
         + 0.12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.02))
    x += np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t / 0.2) * 0.12                # resonator thump
    x *= np.minimum(1, t / 0.002)
    return x / (np.abs(x).max() + 1e-9)


def _glock(f: float, dur: float = 2.2) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) * g for r, d, g in [(1, 1.2, 1), (2.76, 0.4, 0.4), (5.4, 0.15, 0.2), (8.9, 0.06, 0.1)])
    x *= np.minimum(1, t / 0.001)
    return x / (np.abs(x).max() + 1e-9)


def _pad(freqs, dur: float, seed: int) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for d in (-0.004, 0.0, 0.0045):                                          # three detuned saws per note
            ph = np.cumsum(np.full(n, f * (1 + d))) / SR + r.uniform()
            x += 2 * (ph % 1) - 1
    x = sosfilt(butter(2, 1400, btype="low", fs=SR, output="sos"), x)
    x *= 0.9 + 0.1 * np.sin(2 * np.pi * 0.25 * t + r.uniform(0, 6))
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.5)
    return x * env / (np.abs(x).max() + 1e-9)


def _kick(rng):
    m = int(0.4 * SR); tt = np.arange(m) / SR
    f = 48 + 90 * np.exp(-tt / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.18) + rng.normal(0, 1, m) * np.exp(-tt / 0.003) * 0.1


def _hat(rng, open_=False):
    m = int(0.25 * SR); tt = np.arange(m) / SR
    x = sosfilt(butter(2, 7000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m))
    return x * np.exp(-tt / (0.06 if open_ else 0.015))


def _snap(rng):
    m = int(0.3 * SR); tt = np.arange(m) / SR
    x = sosfilt(butter(2, [900, 4000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m))
    return x * np.exp(-tt / 0.05) + np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt / 0.01) * 0.3


def bed(total_s: float, drums_on: list = (), hush: list = (), minor: list = (), seed: int = 23, beats: int = 140, **_) -> np.ndarray:
    bars = beats // 4
    beat = total_s / beats
    bar = 4 * beat
    e = beat / 2
    n = int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}

    def get(key, fn):
        if key not in cache:
            cache[key] = fn()
        return cache[key]

    for b in range(bars):
        t0 = b * bar
        mid = t0 + bar / 2
        sad = inside(mid, minor)
        ch = (MINOR if sad else MAJOR)[b % 4]
        quiet = inside(mid, hush)
        drums = inside(mid, drums_on) and not quiet
        # pad
        pad = get(("pad", tuple(ch)), lambda: _pad([hz(x) for x in ch[1:5]], bar + 0.6, b % 4))
        put(pad * (0.07 if quiet else 0.1), int(t0 * SR), 0.95, 1.0)
        # bass: beat 1, the "and" of 2, beat 3
        for k, nm in ((0, ch[0]), (3, ch[0]), (4, ch[1][:-1] + str(int(ch[1][-1]) - 1))):
            x = get(("bass", nm), lambda nm=nm: _ks(hz(nm), 1.2, 7, bright=0.3, decay=0.997))
            put(x * (0.08 if quiet else 0.16), int((t0 + k * e) * SR), 1, 1)
        # marimba arpeggio (sparser in a hush)
        for k in range(8):
            if quiet and k % 2:
                continue
            if rng.random() < 0.04:
                continue
            nm = ch[ARP[k]]
            x = get(("m", nm), lambda nm=nm: _marimba(hz(nm)))
            pan = 0.5 + 0.25 * np.sin(k * 0.9 + b * 0.5)
            put(x * (0.1 if k % 2 == 0 else 0.07) * (0.7 if quiet else 1), int((t0 + k * e) * SR), 1 - pan, pan)
        # glockenspiel motif: the middle phrases, not in the minor stretch, not at the loop seam
        if 4 <= b < bars - 4 and not sad and not quiet and (b // 2) % 2 == 1:
            for bt, nm in MOTIF[b % 4]:
                x = get(("gl", nm), lambda nm=nm: _glock(hz(nm)))
                put(x * 0.05, int((t0 + bt * beat) * SR), 0.6, 0.8)
        if drums:
            for k in range(8):
                if k in (0, 4):
                    put(_kick(rng) * 0.22, int((t0 + k * e) * SR), 1, 1)
                if k in (2, 6):
                    put(_snap(rng) * 0.06, int((t0 + k * e + 0.004) * SR), 0.8, 1)
                put(_hat(rng, k == 7) * (0.03 if k % 2 else 0.02), int((t0 + k * e + (0.01 if k % 2 else 0)) * SR), 0.7, 1)
    out = np.stack([L, R], 1)
    ir_n = int(2.2 * SR)
    for c in range(2):                                           # a soft, wide hall
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.5 * SR))
        ir = sosfilt(butter(2, 4000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.78 * out[:, c] + 0.22 * oaconvolve(out[:, c], ir)[:n]
    out = sosfilt(butter(2, 9000, btype="low", fs=SR, output="sos"), out, axis=0)
    m = int(total_s * SR)
    tail = out[m:m + 3 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail                                    # the tail wraps onto the start (the video loops)
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
