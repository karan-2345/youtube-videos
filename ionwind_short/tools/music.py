"""
tools/music.py -- a generated music bed (no samples, no licences) for the ionic wind film: B minor that lifts into D major.
It tells the handover. A felt piano is the single ion: one small note at a time. The engines get low strings in hard even strokes, and when nothing may spin they stop dead,
so the piano stands alone. In problem 3 each bar passes the piano's note on to one more voice (harp, then high strings, then a breathy flute), until at "all that air
flows backwards" everybody has it and the figure that was single notes is a stream. Problem 4 is light again, plucked and dry; the flight gets the whole band.

37 bars over the film (~128 bpm), so that the propeller starts on bar 3, electricity on bar 7, the field on bar 13, problem 3 on bar 17, the flow on bar 22, the can of
soda on bar 25, the rows on bar 28, the launch on bar 32 and "ten times" on bar 34; the last bar is an A that falls into the first bar's B minor, so the bed loops.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 37, 0.0
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the stream (eight eighths), short-string voicing
CH = {
    "Bm": ("B1", ["B3", "D4", "F#4"], ["B3", "F#4", "D4", "F#4", "B4", "F#4", "D4", "F#4"], ["B3", "D4", "F#4"]),
    "G":  ("G1", ["B3", "D4", "G4"], ["B3", "G4", "D4", "G4", "B4", "G4", "D4", "A4"], ["B3", "D4", "G4"]),
    "D":  ("D2", ["A3", "D4", "F#4"], ["D4", "A4", "F#4", "A4", "D5", "A4", "F#4", "E4"], ["A3", "D4", "F#4"]),
    "D/": ("F#1", ["A3", "D4", "F#4"], ["D4", "A4", "F#4", "A4", "D5", "A4", "F#4", "A4"], ["A3", "D4", "F#4"]),
    "A":  ("A1", ["A3", "C#4", "E4"], ["C#4", "A4", "E4", "A4", "C#5", "A4", "E4", "B4"], ["A3", "C#4", "E4"]),
    "Em": ("E2", ["B3", "E4", "G4"], ["E4", "B4", "G4", "B4", "E5", "B4", "G4", "F#4"], ["B3", "E4", "G4"]),
    "F#": ("F#1", ["A#3", "C#4", "F#4"], ["C#4", "F#4", "A#4", "F#4", "C#5", "F#4", "A#4", "F#4"], ["A#3", "C#4", "F#4"]),
}
#        0-2 the question  3-5 engines  6 cut  7-8 electricity  9-10 no charge  11-13 wire and field  14-16 avalanche  17-18 few  19 across  20-21 the handover  22-24 FLOW  25-26 soda, weight  27 wings  28 rows  29-31 nose, volts  32-34 the flight  35 need  36 last
SONG = ("Bm G A Bm Bm G F# Bm G Em Em Bm G Bm G A F# Em Bm G D/ A D G A Em Bm G D G Em A D G Bm G A").split()
HARP =   [.8, .9, 1,   .3, .3, .5,  0,   0, .4,     0, 0,      .3, .5,   .8,   .5, .7, .6,    0, 0,   .4,   .0, .5,    1.1, 1.1, 1,   .4, .4,   .8, .9,  .7, .7, .9,   1.1, 1.1, 1,  .6, .9]
BASS =   [.6, .7, .8,  1, 1, 1,     .3,  0, .5,     .3, .3,    .5, .7,   .9,   .7, .8, .8,    .3, .3, .5,   .3, .6,    1, 1, 1,       .5, .5,   .8, .9,  .7, .8, .9,   1.1, 1.1, 1,  .7, .8]
ENGINE = [0, 0, 0,     1.2, 1.3, 1.1, 0, 0, 0,      0, 0,      0, 0,     .5,   .4, .5, .5,    0, 0,   0,    0, 0,      .3, .3, .3,    0, 0,     0, .2,   .3, .6, .9,   .5, .5, .4,  0, 0]
STR =    [.3, .5, .6,  .5, .6, .6,  0,   0, .2,     0, 0,      .2, .4,   .8,   .5, .7, .7,    0, 0,   .3,   0, .5,     1, 1, .9,      .4, .4,   .7, .8,  .5, .6, .8,   1.1, 1.1, .9, .4, .6]
WOOD =   [.5, .7, .7,  .6, .7, .7,  0,   .3, .4,    0, 0,      .4, .6,   .8,   .6, .8, .7,    0, 0,   .4,   0, .5,     1, 1, .9,      .7, .7,   .8, .9,  .7, .8, .9,   1, 1, 1,     .6, .7]
KICK =   [.5, .7, .7,  1, 1, 1,     0,   0, .4,     0, 0,      .3, .5,   .9,   .6, .7, .7,    0, 0,   .4,   0, .5,     1, 1, .9,      .5, .5,   .7, .9,  .6, .7, .8,   1.1, 1.1, 1, .5, .6]
PAD =    [.9, .9, .9,  .5, .5, .6,  .7,  .7, .9,    1, 1,      .9, .9,   .9,   .9, .9, 1,     1, 1,   .9,   1, 1,      1, 1, 1,       .8, .9,   1, .9,   .9, .9, .9,   1, 1, 1,     1, 1]
FELT =   [1, 1, 1,     .5, .5, .6,  1.2, 1.2, 1.1,  1.1, 1.1,  1, 1,     .9,   1, 1, 1,       1.2, 1.2, 1.1, .9, 1,    1, 1, 1,       1.1, 1.1, 1, 1,    1, 1, .9,     1, 1, 1,     1.1, 1]
CELLO =  [.7, .8, .9,  .9, 1, 1,    .9,  0, .6,     .8, .8,    .6, .8,   1,    .8, .9, 1,     .7, .8, .9,   .9, 1,     1.1, 1.1, 1,   .7, .8,   1, 1,    .8, .9, 1,     1.1, 1.1, 1, .9, .9]
FLUTE =  [0, 0, .5,    0, 0, 0,     0,   0, 0,      .4, .4,    0, 0,     0,    0, 0, 0,       0, 0,   0,    .6, .8,    1.1, 1.1, 1,   0, 0,     .8, .8,  0, 0, 0,      1, 1.1, 1,   .5, .7]
# the ion (felt piano), the floor under it (cello), the air (flute): (note, start, length) in eighths
ION = {
    0: "F#5:0:3 D5:3:1 B4:4:4", 1: "G5:0:3 D5:3:1 B4:4:4", 2: "E5:0:2 F#5:2:2 A5:4:4", 3: "B4:0:4", 4: "F#4:4:4", 5: "G4:0:4 B4:4:4", 6: "C#5:0:4 A#4:4:4",
    7: "F#5:0:4 B4:4:2 C#5:6:2", 8: "D5:0:4 G5:4:4", 9: "B4:0:5 E5:5:3", 10: "G5:0:5 F#5:5:3", 11: "D5:0:2 F#5:2:2 B5:4:4", 12: "B4:0:2 D5:2:2 G5:4:4", 13: "F#5:0:2 D5:2:2 F#5:4:2 B5:6:2",
    14: "G5:0:2 B5:4:2 D6:6:2", 15: "C#6:0:2 E6:4:2 A5:6:2", 16: "A#5:0:4 F#5:4:4", 17: "E5:0:8", 18: "F#5:0:4 B4:4:4", 19: "G4:0:2 B4:2:2 D5:4:2 G5:6:2", 20: "A5:0:8", 21: "C#5:0:2 E5:2:2 A5:4:2 C#6:6:2",
    22: "D6:0:3 A5:3:1 F#5:4:2 A5:6:2", 23: "B5:0:3 G5:3:1 D5:4:2 G5:6:2", 24: "A5:0:3 E5:3:1 C#5:4:4", 25: "E5:0:1 G5:2:1 B5:4:1 G5:6:1", 26: "D5:0:1 F#5:2:1 B5:4:1 F#5:6:1", 27: "G5:0:3 D5:3:1 B5:4:4", 28: "A5:0:2 F#5:2:2 D5:4:2 F#5:6:2",
    29: "G5:0:4 B5:4:4", 30: "B5:0:2 G5:2:2 E5:4:2 G5:6:2", 31: "A5:0:2 C#6:2:2 E6:4:4", 32: "F#6:0:3 D6:3:1 A5:4:4", 33: "G6:0:3 D6:3:1 B5:4:4", 34: "F#6:0:2 D6:2:2 B5:4:4", 35: "G5:0:3 D5:3:1 B4:4:4", 36: "E5:0:2 F#5:2:2 A5:4:4"}
FLOOR = {
    0: "B2:0:4 D3:4:4", 1: "G2:0:4 B2:4:4", 2: "A2:0:4 C#3:4:4", 3: "B2:0:3 F#3:3:3 D3:6:2", 4: "B2:0:3 F#3:3:3 E3:6:2", 5: "D3:0:4 G3:4:4", 6: "F#3:0:6", 8: "G2:0:4 D3:4:4", 9: "E3:0:8", 10: "G3:0:5 E3:5:3", 11: "B2:0:8", 12: "D3:0:8",
    13: "F#3:0:3 D3:3:3 B2:6:2", 14: "G2:0:3 B2:3:3 D3:6:2", 15: "A2:0:3 C#3:3:3 E3:6:2", 16: "F#3:0:4 C#3:4:4", 17: "E3:0:8", 18: "D3:0:8", 19: "G2:0:4 B2:4:4", 20: "F#2:0:4 A2:4:4", 21: "A2:0:3 C#3:3:3 E3:6:2",
    22: "F#3:0:3 D3:3:3 A3:6:2", 23: "B3:0:4 G3:4:4", 24: "A3:0:3 E3:3:5", 25: "E3:0:4 G3:4:4", 26: "F#3:0:4 D3:4:4", 27: "G3:0:3 B3:3:5", 28: "A3:0:4 F#3:4:4", 29: "G3:0:4 D3:4:4", 30: "E3:0:3 G3:3:5", 31: "A3:0:3 C#4:3:5",
    32: "D4:0:3 A3:3:3 F#3:6:2", 33: "G3:0:3 B3:3:3 D4:6:2", 34: "D4:0:4 B3:4:4", 35: "B3:0:3 G3:3:3 D3:6:2", 36: "E3:0:4 C#3:4:4"}
AIR = {2: "C#5:0:8", 9: "G4:0:8", 10: "B4:0:8", 20: "D5:0:4 F#5:4:4", 21: "E5:0:4 A5:4:4", 22: "F#5:0:5 A5:5:3", 23: "G5:0:5 D5:5:3", 24: "E5:0:4 C#5:4:4", 27: "D5:0:8", 28: "F#5:0:5 E5:5:3", 32: "A5:0:5 F#5:5:3", 33: "B5:0:5 G5:5:3", 34: "D5:0:4 F#5:4:4", 35: "D5:0:8", 36: "C#5:0:8"}


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _bp(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], btype="band", fs=SR, output="sos"), x)


def _n(x):
    return x / (np.abs(x).max() + 1e-9)


def _bass(f, dur):
    """A plucked upright bass."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * t * (1 + 0.00012 * k * k)) * g * np.exp(-t * (1.5 + 1.1 * k)) for k, g in ((1, 1), (2, 0.6), (3, 0.34), (4, 0.18), (5, 0.08)))
    x += _bp(np.random.default_rng(3).normal(0, 1, n), 200, 1400) * np.exp(-t / 0.012) * 0.35
    return _n(x * np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.06))


def _pluck(f, dur=0.9):
    """The whirl: a small wooden harp, muted (a string solved mode by mode, a knock of the finger)."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * t * np.sqrt(1 + 0.0002 * k * k)) * np.sin(np.pi * k * 0.22) / k ** 1.1 * np.exp(-t * (3.6 + 1.5 * k)) for k in range(1, 9))
    x += _bp(np.random.default_rng(int(f)).normal(0, 1, n), 700, 3200) * np.exp(-t / 0.006) * 0.35
    return _n(x * np.minimum(1, t / 0.0015) * np.minimum(1, (dur - t) / 0.05))


def _section(f, dur, seed):
    """Short bowed strings."""
    rng = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    x = sum(2 * ((f * 2 ** (d / 12) * t + rng.uniform()) % 1) - 1 for d in (-0.09, -0.03, 0.04, 0.10))
    x = _lp(x, 2600) * 0.7 + _lp(x, 900) * 0.6 + _bp(rng.normal(0, 1, n), 1500, 5000) * np.exp(-t / 0.02) * 0.5
    return _n(x * np.minimum(1, t / 0.012) * np.exp(-t / (0.32 * dur)) * np.minimum(1, (dur - t) / 0.03))


def _pad(freqs, dur, rng):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros((n, 2))
    for f in freqs:
        for det, pan in ((-0.06, 0.2), (0.0, 0.5), (0.07, 0.8)):
            saw = 2 * ((f * 2 ** (det / 12) * t + rng.uniform()) % 1) - 1; x[:, 0] += saw * (1 - pan); x[:, 1] += saw * pan
    return _n(_lp(x, 1250) * (np.minimum(1, t / 0.7) * np.minimum(1, (dur - t) / 0.7))[:, None])


def _wood(f, d=0.03):
    m = int(0.16 * SR); t = np.arange(m) / SR
    return _n(np.sin(2 * np.pi * f * t) * np.exp(-t / d) + 0.5 * np.sin(2 * np.pi * f * 2.57 * t) * np.exp(-t / (d * 0.5)) + _bp(np.random.default_rng(int(f)).normal(0, 1, m), 1500, 7000) * np.exp(-t / 0.002) * 0.4)


def _kick():
    m = int(0.4 * SR); t = np.arange(m) / SR
    return np.sin(2 * np.pi * np.cumsum(50 + 75 * np.exp(-t / 0.022)) / SR) * np.exp(-t / 0.15) * np.minimum(1, t / 0.002)


def _brush():
    m = int(0.16 * SR); t = np.arange(m) / SR
    return _n(_bp(np.random.default_rng(5).normal(0, 1, m), 2200, 9000) * np.minimum(1, t / 0.006) * np.exp(-t / 0.045))


def _felt(f, dur=2.0):
    """The ion: a piano with felt between hammer and string."""
    n = int(dur * SR); t = np.arange(n) / SR; B = 0.0004
    x = sum(np.sin(2 * np.pi * f * h * np.sqrt(1 + B * h * h) * t + h) * g * (0.7 * np.exp(-t * (1.2 + 0.9 * h)) + 0.3 * np.exp(-t * (0.5 + 0.35 * h))) for h, g in ((1, 1), (2, 0.42), (3, 0.16), (4, 0.07), (5, 0.03)))
    x += _bp(np.random.default_rng(int(f)).normal(0, 1, n), 180, 900) * np.exp(-t / 0.012) * 0.22
    return _n(x * np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.3))


def _flute(f, dur):
    """The air: a flute that is half breath."""
    n = int(dur * SR); t = np.arange(n) / SR; r = np.random.default_rng(int(f * 7)); ph = np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * 4.9 * t) * np.clip((t - 0.4) / 0.6, 0, 1))) / SR
    x = np.sin(2 * np.pi * ph) + 0.20 * np.sin(4 * np.pi * ph) + 0.07 * np.sin(6 * np.pi * ph) + _bp(r.normal(0, 1, n), f * 0.9, min(9000, f * 5)) * 0.45
    return _n(x * np.minimum(1, t / 0.16) ** 1.4 * np.minimum(1, (dur - t) / 0.25))


def _cello(f, dur):
    """The hot: one cello, bowed slowly in, with a vibrato that comes late."""
    n = int(dur * SR); t = np.arange(n) / SR; r = np.random.default_rng(int(f * 3))
    ph = np.cumsum(f * (1 + 0.0045 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.35) / 0.5, 0, 1))) / SR
    x = sum(np.sin(2 * np.pi * k * ph + k * k) / k ** 1.15 for k in range(1, 15))
    x = 0.55 * _lp(x, 700) + 0.5 * _bp(x, 220, 520) + 0.30 * _bp(x, 900, 2300) + _bp(r.normal(0, 1, n), 1200, 5200) * 0.035
    return _n(x * np.minimum(1, t / 0.13) ** 1.3 * np.minimum(1, (dur - t) / 0.20))


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    bar = total_s / BARS; e = bar / 8; m = int(round(total_s * SR)); n = m + 6 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2)); rng = np.random.default_rng(seed); C: dict = {}
    parts = dict(SONG=SONG, HARP=HARP, BASS=BASS, ENGINE=ENGINE, STR=STR, WOOD=WOOD, KICK=KICK, PAD=PAD, FELT=FELT, CELLO=CELLO, FLUTE=FLUTE)
    assert all(len(v) == BARS for v in parts.values()), {k: len(v) for k, v in parts.items()}

    def get(key, fn):
        if key not in C:
            C[key] = fn()
        return C[key]

    def put(x, t0, g, pan=0.5, send=0.25):
        i = int(round((t0 % total_s) * SR)); x = x[: n - i]
        st = x if x.ndim == 2 else np.stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)], 1) * 2 ** 0.5
        dry[i:i + len(x)] += st * g; wet[i:i + len(x)] += st * g * send

    notes = lambda s: [(a, float(b), float(c)) for a, b, c in (q.split(":") for q in s.split())]
    for b in range(BARS):
        t0 = T0 + b * bar; name = SONG[b]; root, pad, fig, voi = CH[name]
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.8, np.random.default_rng(sum(map(ord, name))))), t0 - 0.35, 0.110 * PAD[b], send=0.55)
        if HARP[b]:                                                                      # the stream: sixteenths when the air flows, eighths elsewhere
            full = b in (22, 23, 24, 32, 33, 34)
            for k in range(16 if full else 8):
                q = fig[(k // 2 if full else k) % 8]; f = hz(q) * (2 if full and k % 2 else 1)
                put(get(("z", round(f, 1)), lambda: _pluck(f)), t0 + k * e * (0.5 if full else 1) + rng.normal(0, 0.003), (0.098 if k == 0 else 0.076 if k % 4 == 0 else 0.056) * HARP[b] * (0.8 if full and k % 2 else 1), 0.28 + 0.44 * (k % 8) / 7, 0.38)
        f = hz(root); f = f * 2 if f < 50 else f
        if BASS[b]:
            for k, ff, g in ((0, f, 1), (3, f, 0.55), (4, f * 1.5, 0.7), (6, f * 2, 0.45)):
                if BASS[b] < 0.6 and k in (3, 6):
                    continue
                put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.9)), t0 + k * e, 0.25 * g * BASS[b], 0.5, 0.08)
        if ENGINE[b]:                                                                    # engines: hard low strokes in sixteenths, three and three and two
            for k in range(16):
                acc = k % 8 in (0, 3, 6)
                put(get(("s", root, acc), lambda: _section(f * (2 if acc else 3), 0.15, int(f) + acc)), t0 + k * e / 2, (0.090 if acc else 0.040) * ENGINE[b], 0.40 + 0.2 * (k % 2), 0.12)
        for nm, st, ln in notes(ION.get(b, "")):
            put(get(("c", nm), lambda: _felt(hz(nm))), t0 + st * e + rng.normal(0, 0.003), 0.150 * FELT[b], 0.56, 0.55)
        for nm, st, ln in notes(FLOOR.get(b, "")):
            if CELLO[b]:
                put(get(("v", nm, ln), lambda: _cello(hz(nm), ln * e * 1.08)), t0 + st * e, 0.100 * CELLO[b], 0.36, 0.45)
        for nm, st, ln in notes(AIR.get(b, "")):
            put(get(("f", nm, ln), lambda: _flute(hz(nm), ln * e * 1.10)), t0 + st * e, 0.070 * FLUTE[b], 0.64, 0.75)
        if STR[b]:
            for k, g in ((0, 1), (2, 0.5), (3, 0.8), (5, 0.35), (6, 0.8)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.22, int(hz(v)))), t0 + k * e + rng.normal(0, 0.004), 0.032 * g * STR[b], 0.56 + 0.1 * j, 0.35)
        if WOOD[b]:
            for k in range(16):
                put(get(("w", k % 8 == 6), lambda: _wood(1240 if k % 8 == 6 else 1870, 0.016)), t0 + k * e / 2 + rng.normal(0, 0.002), (0.040 if k % 4 == 2 else 0.024 if k % 2 == 0 else 0.011) * WOOD[b], 0.74 if k % 2 else 0.30, 0.25)
            for k in (2, 6):
                put(get("brush", _brush), t0 + k * e, 0.058 * WOOD[b], 0.45, 0.25)
        if KICK[b]:
            for k, g in ((0, 1), (4, 0.85), (7, 0.3 if b % 2 else 0)):
                if g:
                    put(get("kick", _kick), t0 + k * e, 0.23 * g * KICK[b], 0.5, 0.05)
    ir_n = int(2.2 * SR)                                        # a quiet hall
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.52 * SR))
        ir = _lp(ir, 4800) - _lp(ir, 220); ir /= np.sqrt((ir ** 2).sum()); dry[:, c] += oaconvolve(wet[:, c], ir)[:n]
    out = _lp(dry, 11000); head = out[:m].copy(); tail = out[m:]; head[: len(tail)] += tail   # what rings past the end runs on into the start
    return (_n(np.tanh(head / np.abs(head).max() * 1.5)) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    R = Path(__file__).resolve().parents[1]
    x = bed(json.loads((R / "renders/cache/scene.json").read_text())["duration"]); sf.write(R / "audio/music_preview.wav", x, SR)
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by bar (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 37)))
