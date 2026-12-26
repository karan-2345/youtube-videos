"""
tools/music.py -- a generated music bed (no samples, no licences) for the valve Short: a precise little engine in D major.
The tune is the valve itself. Water that runs forwards is a clean rising run on a harp; water that runs backwards is the same
run falling, chased by its own echo, so it trips over itself. Every fix adds a part: plucked bass, short strings, a steel
clockwork, a marimba, and once the shake becomes a pump they all run together. Problems lean on B minor, fixes come home to D.

40 bars over the film (~138.6 bpm), so a beat is one turn of the shaker's crank, and the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 40, 0.06
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the forward run (eighths, rising), short-string voicing
CH = {
    "D":  ("D2", ["A3", "D4", "F#4"], ["D4", "F#4", "A4", "D5", "F#5", "A5", "D6", "A5"], ["A3", "D4", "F#4"]),
    "D/": ("F#2", ["A3", "D4", "F#4"], ["F#4", "A4", "D5", "F#5", "A5", "D6", "F#6", "D6"], ["A3", "D4", "A4"]),
    "Bm": ("B2", ["B3", "D4", "F#4"], ["B3", "D4", "F#4", "B4", "D5", "F#5", "B5", "F#5"], ["B3", "D4", "F#4"]),
    "G":  ("G2", ["B3", "D4", "G4"], ["G4", "B4", "D5", "G5", "B5", "D6", "B5", "G5"], ["B3", "D4", "G4"]),
    "A":  ("A2", ["C#4", "E4", "A4"], ["A4", "C#5", "E5", "A5", "C#6", "E6", "C#6", "A5"], ["C#4", "E4", "A4"]),
    "Em": ("E2", ["B3", "E4", "G4"], ["E4", "G4", "B4", "E5", "G5", "B5", "G5", "E5"], ["B3", "E4", "G4"]),
    "F#": ("F#2", ["A#3", "C#4", "F#4"], ["F#4", "A#4", "C#5", "F#5", "A#5", "C#6", "A#5", "F#5"], ["A#3", "C#4", "F#4"]),
}
#       hook        flap               empty  walls       open past  return       weak add         leak          pulses  slow   pump patent    phone  last
SONG = ("D Bm G A  Bm Bm Em F# Bm  Em A  Em F# Bm  G A  D D/  Bm G Em F#  Bm Em A D  Bm Bm Em A  D  D Bm  G  D Bm G A  G A").split()
# how each bar moves: f = the forward run, b = backwards (falling, tripping over its echo), s = sparse, h = held (only long notes)
MOVE = "f f f f  s s s s s  f b  b b s  s f  f f  b b b b  s f f f  s s s s  f  h h  f  f f f f  f f".split()
#            0  1  2  3   4  5  6  7  8   9 10  11 12 13  14 15  16 17  18 19 20 21  22 23 24 25  26 27 28 29  30  31 32  33  34 35 36 37  38 39
HARP =    [1, 1, 1, 1, .6, .6, .6, .7, .5, .8, .8, .7, .7, .6, .6, .9, 1, 1, .8, .9, .9, 1, .6, .8, .9, 1, .5, .5, .6, .7, 1, .7, .7, 1, .9, .8, .9, 1, 1, 1]
BASS =    [1, 1, 1, 1, .7, .8, .9, .9, .4, .7, .7, .7, .7, .5, .6, .9, 1, 1, .6, .8, .9, 1, .5, .8, 1, 1, .4, .5, .6, .8, 1, .4, .4, 1, .8, .8, .9, 1, 1, 1]
STRINGS = [.9, .9, .9, 1, 0, .4, .8, 1, 0, .4, .6, .5, .6, .3, .3, .7, .8, .8, .5, .7, .9, 1, .2, .6, .9, 1, 0, 0, .3, .6, .9, 0, 0, 1, .6, .6, .8, .9, .9, 1]
CLOCK =   [1, 1, 1, 1, .4, .6, .8, .9, 0, .5, .5, .5, .5, .2, .8, 1, .8, .8, .3, .5, .7, .8, .2, .8, 1, 1, .2, .3, .4, .6, 1, .15, .15, 1, .5, .5, .7, .8, 1, 1]
KICK =    [.9, .9, .9, 1, 0, .5, .8, .9, 0, .4, .5, .4, .5, 0, .4, .8, .8, .8, .3, .6, .8, .9, 0, .6, .9, 1, 0, 0, .3, .5, 1, 0, 0, 1, .4, .5, .7, .8, .9, 1]
PAD =     [.7, .7, .7, .7, .8, .8, .8, .8, .9, .6, .6, .8, .8, .8, .7, .7, .8, .8, .9, .9, .9, .9, .8, .7, .7, .9, .9, .9, .9, .8, .7, 1, 1, .8, .9, .9, .9, .8, .7, .7]
MARIMBA = [.8, .8, .8, .9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .3, .6, .9, .9, 0, 0, 0, 0, 0, .6, .8, 1, 0, 0, 0, .4, .9, 0, 0, 1, .7, .7, .8, .8, .9, .9]
# the clarinet: (note, start, length) in eighths
REED = {
    0: [("F#4", 0, 3), ("A4", 3, 1), ("D5", 4, 4)], 1: [("C#5", 0, 3), ("B4", 3, 1), ("F#4", 4, 4)], 2: [("G4", 0, 3), ("B4", 3, 1), ("D5", 4, 3), ("E5", 7, 1)], 3: [("E5", 0, 4), ("C#5", 4, 4)],
    16: [("A4", 0, 4), ("D5", 4, 4)], 17: [("F#5", 0, 6), ("E5", 6, 2)], 25: [("F#5", 0, 3), ("E5", 3, 1), ("D5", 4, 4)],
    33: [("B4", 0, 3), ("D5", 3, 1), ("G5", 4, 4)], 34: [("F#5", 0, 6), ("E5", 6, 2)], 35: [("D5", 0, 4), ("B4", 4, 4)], 36: [("B4", 0, 3), ("D5", 3, 1), ("G5", 4, 4)], 37: [("E5", 0, 4), ("C#5", 4, 4)],
    38: [("G4", 0, 3), ("B4", 3, 1), ("D5", 4, 4)], 39: [("E5", 0, 5), ("C#5", 5, 3)],
}


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _bp(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], btype="band", fs=SR, output="sos"), x)


def _n(x):
    return x / (np.abs(x).max() + 1e-9)


def _string(f, dur, bright, damp, seed):
    """Karplus-Strong with a tuned (fractional) loop, block by block."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR); N = int(SR / f - 0.5); fr = SR / f - 0.5 - N
    buf = _lp(rng.uniform(-1, 1, N + 1), min(0.45 * SR, bright))[: N + 1]
    pos = np.arange(N + 1); buf = buf - np.mean(buf) - np.interp(pos, [0, N], [buf[0], buf[-1]]) + np.mean([buf[0], buf[-1]])
    out = np.zeros(n + N + 2); out[: N + 1] = buf
    i = N + 1
    while i < n:                                                # the loop delay is SR / f exactly: an average and a fraction
        m = min(N - 1, n - i); a, b, c = (out[max(0, i - N - q): i - N - q + m] for q in (0, 1, 2))
        if len(c) < m:
            c = np.concatenate([np.zeros(m - len(c)), c])
        out[i:i + m] = damp * (0.5 * (1 - fr) * a + 0.5 * b + 0.5 * fr * c)
        i += m
    return out[:n]


def _zither(f, dur=1.7):
    """Two steel strings a hair apart, struck near the bridge, with a small wooden body."""
    x = _string(f * 0.9994, dur, 9000, 0.9985, int(f * 7)) + _string(f * 1.0007, dur, 7000, 0.9983, int(f * 11))
    t = np.arange(len(x)) / SR
    x = _n(x) + 0.5 * _n(_bp(x, 220, 900))
    x += np.random.default_rng(int(f)).normal(0, 1, len(x)) * np.exp(-t / 0.0015) * 0.10
    return _n(x * np.minimum(1, t / 0.001) * np.minimum(1, (dur - t) / 0.08))


def _bass(f, dur):
    """A plucked upright bass."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * t * (1 + 0.00012 * k * k)) * g * np.exp(-t * (1.5 + 1.1 * k)) for k, g in ((1, 1), (2, 0.55), (3, 0.30), (4, 0.16), (5, 0.08)))
    x += _bp(np.random.default_rng(3).normal(0, 1, n), 200, 1400) * np.exp(-t / 0.012) * 0.35
    return _n(x * np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.06))


def _section(f, dur, seed):
    """Short bowed strings: four detuned saws, a quick bite, a soft tail."""
    rng = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    x = sum(2 * ((f * 2 ** (d / 12) * t + rng.uniform()) % 1) - 1 for d in (-0.09, -0.03, 0.04, 0.10))
    x = _lp(x, 2600) * 0.7 + _lp(x, 900) * 0.6 + _bp(rng.normal(0, 1, n), 1500, 5000) * np.exp(-t / 0.02) * 0.5
    return _n(x * np.minimum(1, t / 0.012) * np.exp(-t / (0.32 * dur)) * np.minimum(1, (dur - t) / 0.03))


def _pad(freqs, dur, rng):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros((n, 2))
    for f in freqs:
        for det, pan in ((-0.06, 0.2), (0.0, 0.5), (0.07, 0.8)):
            saw = 2 * ((f * 2 ** (det / 12) * t + rng.uniform()) % 1) - 1
            x[:, 0] += saw * (1 - pan); x[:, 1] += saw * pan
    x = _lp(x, 1250)
    return _n(x * (np.minimum(1, t / 0.7) * np.minimum(1, (dur - t) / 0.7))[:, None])


def _reed(f, dur):
    """A soft clarinet: mostly odd overtones, a breath before the note."""
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5.0 * t) * np.clip((t - 0.3) / 0.3, 0, 1); ph = 2 * np.pi * np.cumsum(f * vib) / SR
    env = np.minimum(1, t / 0.045) * np.minimum(1, (dur - t) / 0.09) * (0.85 + 0.15 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    x = sum(np.sin(k * ph) * g * env ** (0.8 + 0.25 * k) for k, g in ((1, 1), (2, 0.07), (3, 0.38), (4, 0.06), (5, 0.17), (7, 0.08), (9, 0.03)))
    x += _bp(np.random.default_rng(int(f)).normal(0, 1, n), 1200, 4500) * 0.02 * env
    return _n(x)


def _marimba(f):
    m = int(0.7 * SR); t = np.arange(m) / SR
    return _n(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.19) + 0.35 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.05) + 0.12 * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t / 0.018)) * np.minimum(1, t / 0.002)


def _wood(f, d=0.03):
    m = int(0.16 * SR); t = np.arange(m) / SR
    return _n(np.sin(2 * np.pi * f * t) * np.exp(-t / d) + 0.5 * np.sin(2 * np.pi * f * 2.57 * t) * np.exp(-t / (d * 0.5)) + _bp(np.random.default_rng(int(f)).normal(0, 1, m), 1500, 7000) * np.exp(-t / 0.002) * 0.4)


def _kick():
    m = int(0.4 * SR); t = np.arange(m) / SR
    return np.sin(2 * np.pi * np.cumsum(50 + 75 * np.exp(-t / 0.022)) / SR) * np.exp(-t / 0.15) * np.minimum(1, t / 0.002)


def _brush():
    m = int(0.16 * SR); t = np.arange(m) / SR
    return _n(_bp(np.random.default_rng(5).normal(0, 1, m), 2200, 9000) * np.minimum(1, t / 0.006) * np.exp(-t / 0.045))


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    bar = total_s / BARS; e = bar / 8
    m = int(round(total_s * SR)); n = m + 6 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    C: dict = {}

    def get(key, fn):
        if key not in C:
            C[key] = fn()
        return C[key]

    def put(x, t0, g, pan=0.5, send=0.25):
        i = int(round((t0 % total_s) * SR)); x = x[: n - i]
        st = x if x.ndim == 2 else np.stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)], 1) * 2 ** 0.5
        dry[i:i + len(x)] += st * g; wet[i:i + len(x)] += st * g * send

    hum = lambda: rng.normal(0, 0.003)
    harp = lambda nm: get(("z", nm), lambda: _zither(hz(nm), 1.5))
    assert len(SONG) == len(MOVE) == len(HARP) == len(BASS) == len(STRINGS) == len(CLOCK) == len(KICK) == len(PAD) == len(MARIMBA) == BARS
    for b in range(BARS):
        t0 = T0 + b * bar
        name = SONG[b]; root, pad, run, voi = CH[name]; mv = MOVE[b]
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.8, np.random.default_rng(len(name)))), t0 - 0.35, 0.120 * PAD[b], send=0.5)
        if mv == "f":                                           # forwards: one clean run up
            for k in range(8):
                put(harp(run[k]), t0 + k * e + hum(), (0.145 if k % 4 == 0 else 0.105) * HARP[b], 0.30 + 0.05 * k, 0.35)
        elif mv == "b":                                         # backwards: the run falls, and its echo trips over it
            for k in range(8):
                put(harp(run[7 - k]), t0 + k * e + hum(), (0.140 if k % 4 == 0 else 0.10) * HARP[b], 0.65 - 0.05 * k, 0.35)
                put(harp(run[(9 - k) % 8]), t0 + (k + 0.5) * e + hum(), 0.075 * HARP[b], 0.2 + 0.08 * k, 0.45)
        elif mv == "s":
            for k in (0, 3, 4, 6):
                put(harp(run[k % 5]), t0 + k * e + hum(), 0.11 * HARP[b], 0.4 + 0.04 * k, 0.4)
        else:                                                   # held: slow motion, one note every beat
            up = b == MOVE.index("h")
            for k in range(4):
                put(harp(run[2 * k if up else 7 - 2 * k]), t0 + 2 * k * e, 0.12 * HARP[b], 0.35 + 0.1 * k, 0.7)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (3, f, 0.55), (4, f * 2 if f < 70 else f, 0.8), (6, f * 1.5, 0.55)):
            if (BASS[b] < 0.6 or mv == "h") and k in (3, 6):
                continue
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.8)), t0 + k * e, 0.27 * g * BASS[b], 0.5, 0.08)
        if STRINGS[b]:
            for k, g in ((0, 1), (1, 0.4), (2, 0.55), (3, 0.8), (5, 0.55), (6, 0.8), (7, 0.4)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.24, int(hz(v)))), t0 + k * e + hum(), 0.046 * g * STRINGS[b], 0.62 + 0.1 * j, 0.35)
        if CLOCK[b]:                                            # a steel clockwork: tick, tock, and a brush
            for k in range(16):
                g = (0.060 if k % 4 == 0 else 0.042 if k % 4 == 2 else 0.018) * CLOCK[b]
                put(get(("w", k % 8 == 4), lambda: _wood(2050 if k % 8 == 4 else 2740, 0.018)), t0 + k * e / 2, g, 0.72 if k % 2 else 0.32, 0.2)
            for k in (2, 6):
                put(get("brush", _brush), t0 + k * e, 0.065 * CLOCK[b], 0.45, 0.25)
        if KICK[b]:
            for k, g in ((0, 1), (4, 0.9), (7, 0.35 if b % 2 else 0)):
                if g:
                    put(get("kick", _kick), t0 + k * e, 0.27 * g * KICK[b], 0.5, 0.05)
        if MARIMBA[b]:                                          # offbeats, high up
            for k in (1, 3, 5, 6):
                nm = run[(k * 3) % 8]
                put(get(("m", nm), lambda: _marimba(hz(nm))), t0 + k * e + hum(), 0.085 * MARIMBA[b], 0.75, 0.3)
        for nm, st, ln in REED.get(b, []):
            put(get(("h", nm, ln), lambda: _reed(hz(nm), ln * e * 1.04)), t0 + st * e, 0.095, 0.42, 0.55)
    ir_n = int(1.9 * SR)                                        # a tall workshop
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.45 * SR))
        ir = _lp(ir, 5200) - _lp(ir, 220); ir /= np.sqrt((ir ** 2).sum())
        dry[:, c] += oaconvolve(wet[:, c], ir)[:n]
    out = _lp(dry, 11000)
    head = out[:m].copy(); tail = out[m:]                        # what rings past the end runs on into the start
    head[: len(tail)] += tail
    return (_n(np.tanh(head / np.abs(head).max() * 1.5)) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    R = Path(__file__).resolve().parents[1]
    x = bed(json.loads((R / "renders/cache/scene.json").read_text())["duration"])
    sf.write(R / "audio/music_preview.wav", x, SR)
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by 4.4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 9)))
