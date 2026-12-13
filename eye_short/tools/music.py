"""
tools/music.py -- a generated music bed (no samples, no licences): curious, bright, a little "tech" -- 4/4 in A minor
around 100 bpm, Am(add9) - Fmaj7 - C - G6. Warm detuned pads, a plucked 16th-note arpeggio that pumps with the beat,
a sub bass, an FM bell motif, and a soft electronic kit (kick, clap, hats and a camera-shutter click on the off-beat)
in the middle of the film only, so the end flows back into the start.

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


# chord: [bass, pad voicing..., arp notes]
CHORDS = [
    ("A1", ["A3", "C4", "E4", "B4"], ["A4", "C5", "E5", "B5"]),
    ("F1", ["F3", "A3", "C4", "E4"], ["F4", "A4", "C5", "E5"]),
    ("C2", ["G3", "C4", "E4", "G4"], ["C5", "E5", "G5", "E5"]),
    ("G1", ["G3", "B3", "D4", "E4"], ["G4", "B4", "D5", "E5"]),
]
ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 1, 2]        # sixteenths over one bar
# the bell motif, two 4-bar phrases: (note or None, sixteenths)
MOTIF = [
    [("E5", 6), ("C5", 2), ("B4", 4), ("A4", 4)], [("C5", 6), ("A4", 2), ("E5", 8)],
    [("G5", 4), ("E5", 4), ("D5", 4), ("C5", 4)], [("B4", 6), ("D5", 2), ("E5", 8)],
    [("E5", 6), ("C5", 2), ("B4", 4), ("A4", 4)], [("C5", 4), ("E5", 4), ("A5", 8)],
    [("G5", 6), ("E5", 2), ("D5", 4), ("E5", 4)], [("D5", 4), ("B4", 4), ("A4", 8)],
]


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _pad(freqs, dur, seed):
    """detuned saws through a soft low-pass that opens slowly; long attack and release"""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for d in (-0.11, 0.0, 0.12):
            ph = (f * 2 ** (d / 12)) * t + r.uniform()
            x += 2 * (ph % 1) - 1
    x = _lp(x, 1300) * 0.6 + _lp(x, 420) * 0.6
    env = np.minimum(1, t / 0.6) * np.minimum(1, np.maximum(0, (dur - t)) / 0.5)
    return x * env / (np.abs(x).max() + 1e-9)


def _pluck(f, dur, seed, bright=1.0):
    """a soft synth pluck: two detuned pulses through a closing filter"""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + np.sin(2 * np.pi * f * 1.003 * t) + 0.4 * np.sin(4 * np.pi * f * t)
    cut = 600 + 4200 * bright * np.exp(-t / 0.06)
    # time-varying one-pole low-pass
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.empty(n); s = 0.0
    for i in range(n):
        s = (1 - a[i]) * x[i] + a[i] * s
        y[i] = s
    env = np.minimum(1, t / 0.004) * np.exp(-t / 0.18)
    return y * env / (np.abs(y).max() + 1e-9)


def _bell(f, dur):
    """FM bell: a bright strike that mellows"""
    n = int(dur * SR); t = np.arange(n) / SR
    idx = 2.4 * np.exp(-t / 0.5)
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * 3.5 * t)) + 0.25 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.4)
    env = np.minimum(1, t / 0.003) * np.exp(-t / 0.9)
    return x * env / (np.abs(x).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / 0.01) * np.minimum(1, np.maximum(0, dur - t) / 0.06)
    return x * env / (np.abs(x).max() + 1e-9)


def _kick(rng):
    m = int(0.45 * SR); t = np.arange(m) / SR
    f = 46 + 110 * np.exp(-t / 0.035)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22) + rng.normal(0, 1, m) * np.exp(-t / 0.003) * 0.15
    return x


def _clap(rng):
    m = int(0.3 * SR); t = np.arange(m) / SR
    nz = _bp(rng.normal(0, 1, m), 900, 5000)
    env = sum(np.exp(-np.maximum(0, t - d) / 0.006) * (t >= d) for d in (0, 0.011, 0.022)) * 0.4 + np.exp(-np.maximum(0, t - 0.03) / 0.07) * (t >= 0.03)
    return nz * env


def _hat(rng, open_=False):
    m = int((0.18 if open_ else 0.05) * SR); t = np.arange(m) / SR
    x = sosfilt(butter(2, 7000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m))
    return x * np.exp(-t / (0.05 if open_ else 0.012))


def _shutter(rng):
    """the camera-shutter click used as a percussion voice"""
    m = int(0.12 * SR); t = np.arange(m) / SR
    c1 = _bp(rng.normal(0, 1, m), 1800, 9000) * np.exp(-t / 0.004)
    c2 = _bp(rng.normal(0, 1, m), 1200, 6000) * np.exp(-np.maximum(0, t - 0.045) / 0.005) * (t >= 0.045) * 0.7
    return c1 + c2 + np.sin(2 * np.pi * 2300 * t) * np.exp(-t / 0.006) * 0.3


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.4 / 4)) * 4)          # whole 4-bar phrases (~100 bpm)
    bar = total_s / bars
    s16 = bar / 16
    n = int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}
    # a gentle pump on the arp and pad wherever the kick plays
    pump = np.ones(n)
    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        mid = t0 + bar / 2
        quiet = inside(mid, hush)
        drums = inside(mid, drums_on) and not quiet
        phrase = b // 4
        # pad
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in ch[1]], bar + 0.6, b % 4)
        put(cache[key] * (0.06 if quiet else 0.09), int(t0 * SR), 0.95, 1.0)
        # sub bass: long notes, eighths with the beat
        if drums:
            for k in range(8):
                if k in (3, 7) and rng.random() < 0.5:
                    continue
                key = ("sub8", ch[0])
                if key not in cache:
                    cache[key] = _sub(hz(ch[0]), s16 * 1.8)
                put(cache[key] * 0.16, int((t0 + k * 2 * s16) * SR), 1, 1)
        else:
            key = ("sub", ch[0])
            if key not in cache:
                cache[key] = _sub(hz(ch[0]), bar)
            put(cache[key] * (0.05 if quiet else 0.11), int(t0 * SR), 1, 1)
        if quiet:
            continue
        # the arpeggio: sparse at the very start and end (the loop seam), full in between
        dens = 0.55 if phrase in (0, bars // 4 - 1) else 1.0
        for k in range(16):
            if dens < 1 and k % 2 == 1:
                continue
            nm = ch[2][ARP[k]]
            key = ("pl", nm)
            if key not in cache:
                cache[key] = _pluck(hz(nm), 0.5, k)
            pan = 0.5 + 0.28 * (1 if k % 2 else -1)
            acc = 1.0 if k % 4 == 0 else 0.72
            put(cache[key] * 0.055 * acc, int((t0 + k * s16) * SR), 1 - pan, pan)
        # the bell motif from the second phrase to the second-to-last
        if 1 <= phrase < bars // 4 - 1:
            pos = 0
            for nm, d in MOTIF[b % 8]:
                key = ("bell", nm)
                if key not in cache:
                    cache[key] = _bell(hz(nm), 2.2)
                put(cache[key] * 0.05, int((t0 + pos * s16) * SR), 0.6, 0.8)
                pos += d
        # drums
        if drums:
            for beat in range(4):
                tb = t0 + beat * 4 * s16
                put(_kick(rng) * 0.32, int(tb * SR), 1, 1)
                i = int(tb * SR); m = int(0.22 * SR)
                pump[i:i + m] = np.minimum(pump[i:i + m], 0.55 + 0.45 * np.linspace(0, 1, m) ** 0.7)
                if beat in (1, 3):
                    put(_clap(rng) * 0.10, int(tb * SR), 0.9, 1)
                for k in range(4):
                    sw = 0.18 * s16 if k % 2 else 0.0
                    g = 0.022 if k % 2 else 0.032
                    put(_hat(rng, open_=(k == 2 and beat == 3)) * g, int((tb + k * s16 + sw) * SR), 0.75, 1.0)
                if beat == 3:
                    put(_shutter(rng) * 0.06, int((tb + 2 * s16) * SR), 1.0, 0.7)
    L *= pump; R *= pump
    out = np.stack([L, R], 1)
    out = _lp(out, 9000)
    ir_n = int(2.6 * SR)
    for c in range(2):                                          # a big soft hall
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.55 * SR))
        ir = sosfilt(butter(2, [200, 5000], btype="band", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.78 * out[:, c] + 0.26 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 3 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail                                    # the hall tail wraps onto the start (loop)
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]
    d = json.loads((root / "renders/cache/scene.json").read_text())
    cuts = dict(d["shots"]["cuts"])
    x = bed(d["duration"], drums_on=[(cuts["xray"] - 0.1, cuts["head"])], hush=[(17.0, 21.0)])
    (root / "audio").mkdir(exist_ok=True)
    sf.write(root / "audio" / "music_preview.wav", x, SR)
    print(f"  music: {len(x) / SR:.2f} s, peak {np.abs(x).max():.2f}")
