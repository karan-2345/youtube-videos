"""
tools/music.py -- a generated music bed (no samples, no licences) for the vortex tube: B minor that opens into D major.
One tune, two streams: it starts on one note, then a glassy celesta climbs away from it (the cold) while a cello walks down from it (the hot), always in
contrary motion. Under them a plucked figure of six notes goes round and round in sixteenths, from one ear to the other and back (the whirl). It thins out
when the first explanation fails, grinds low and dense for the friction, both voices sing out in D major when the answer is there, and they come back to
the same single note when the two streams are mixed again.

34 bars over the film (~114 bpm); the last two bars are the upbeat to the first, so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 34, 0.04
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the six notes that go round, short-string voicing
CH = {
    "Bm": ("B1", ["B3", "D4", "F#4"], ["B3", "D4", "F#4", "B4", "C#5", "F#4"], ["B3", "D4", "F#4"]),
    "B9": ("B1", ["C#4", "D4", "F#4"], ["B3", "C#4", "F#4", "B4", "D5", "F#4"], ["B3", "C#4", "F#4"]),
    "G":  ("G2", ["B3", "D4", "F#4"], ["G3", "B3", "D4", "F#4", "A4", "D4"], ["B3", "D4", "G4"]),
    "D":  ("D2", ["A3", "D4", "F#4"], ["A3", "D4", "E4", "A4", "D5", "F#4"], ["A3", "D4", "F#4"]),
    "D/": ("F#2", ["A3", "D4", "F#4"], ["A3", "D4", "F#4", "A4", "D5", "F#4"], ["A3", "D4", "F#4"]),
    "A":  ("A2", ["A3", "C#4", "E4"], ["A3", "C#4", "E4", "A4", "B4", "E4"], ["A3", "C#4", "E4"]),
    "Em": ("E2", ["B3", "E4", "G4"], ["B3", "E4", "F#4", "G4", "B4", "E4"], ["B3", "E4", "G4"]),
    "Fs": ("F#2", ["B3", "C#4", "F#4"], ["A#3", "C#4", "F#4", "A#4", "C#5", "F#4"], ["A#3", "C#4", "F#4"]),
    "Fm": ("F#2", ["A3", "C#4", "F#4"], ["A3", "C#4", "F#4", "A4", "C#5", "F#4"], ["A3", "C#4", "F#4"]),
}
#        hook         parts    clue 1: spin   the way back   clue 2: pressure   but       slow     clue 3: friction   answer  mixed   argue   work   last
SONG = "Bm G D A      B9 Fs    Bm G D A       G Em Fm        Bm G D A           Fs G A    Em Fs    Bm G Em A          D G     D/ Em   Bm G    D      A".split()
#         0   1   2   3    4   5    6   7   8   9    10  11  12   13  14  15  16   17  18  19   20  21   22  23  24  25   26  27   28  29   30  31   32  33
WHIRL = [.8, .8, .9, .9,  .4, .4,  .7, .9, 1,  1,   .8, .9, .9,  .5, .7, .9, .9,  .2, .8, 1.1, .3, .4,  .8, .9, 1,  1,   1.1, .9, .7, .7,  .5, .7,  1,  .9]
FAST =  [1,  1,  1,  1,   0,  0,   1,  1,  1,  1,   1,  1,  1,   0,  1,  1,  1,   0,  1,  1,   0,  0,   1,  1,  1,  1,   1,  1,   1,  0,   0,  1,   1,  1]
BASS =  [.8, .8, .9, .9,  .6, .6,  .8, .9, 1,  1,   .6, .8, .9,  .5, .7, .9, .9,  .3, .8, 1,   .4, .5,  .9, 1,  1,  1,   1.1, .9, .8, .7,  .5, .7,  1,  .9]
CELLO_ON = [1, 1, .9, .9, .4, .5,  .5, .6, .8, .8,  .9, .9, .9,  .8, .8, .6, .6,  .8, .5, .5,  .8, .8,  1,  1,  1,  1,   1.1, 1.1, .8, .8, .8, .7,  .9, .9]
CEL =   [1,  1,  .9, .9,  .5, .5,  .5, .6, .8, .9,  .6, .8, .8,  0,  .3, .9, .9,  0,  .5, .8,  .3, .2,  0,  .2, .5, .7,  1.2, .9, .8, .7,  .6, .8,  1,  1]
STR =   [.6, .7, .8, .8,  .5, .6,  .4, .7, .9, 1,   .4, .5, .6,  .3, .5, .8, .8,  0,  .5, 1,   0,  .2,  .7, .9, 1,  1,   .9, .7,  .4, .3,  .2, .4,  .9, .8]
WOOD =  [.5, .6, .8, .8,  .9, .9,  .5, .8, 1,  1,   .3, .5, .6,  .3, .5, .8, .8,  0,  .6, 1,   0,  .3,  .7, .9, 1,  1,   .9, .7,  .5, .5,  .4, .5,  .9, .8]
KICK =  [.6, .7, .8, .8,  .5, .6,  .6, .8, 1,  1,   0,  .4, .6,  .4, .5, .8, .8,  0,  .6, 1,   0,  0,   .8, .9, 1,  1,   1,  .7,  .4, .3,  0,  .4,  .9, .7]
PAD =   [.8, .8, .8, .8,  .5, .6,  .8, .8, .8, .8,  1,  1,  .9,  1,  1,  .9, .9,  .9, .9, .9,  1.1, 1.1, .8, .8, .8, .9, 1.1, 1,  .9, .9, 1,  .9, .8, .8]
# the two streams: (note, start, length) in eighths. They start on the same note and go apart.
COLD = {
    0: "B4:0:2 C#5:2:2 D5:4:2 F#5:6:2", 1: "G5:0:3 A5:3:3 B5:6:2", 2: "A5:0:2 D6:2:4 C#6:6:2", 3: "E6:0:4 C#6:4:4", 4: "F#5:0:2 B5:4:2", 5: "F#5:0:2 C#6:4:2",
    6: "B4:0:4 D5:4:4", 7: "D5:0:3 G5:3:3 B5:6:2", 8: "A5:0:2 D6:2:3 F#6:5:3", 9: "E6:0:3 C#6:3:3 A5:6:2", 10: "D6:0:4 B5:4:4", 11: "B5:0:3 G5:3:3 E5:6:2", 12: "C#6:0:3 A5:3:3 F#5:6:2",
    14: "B5:0:4", 15: "D6:0:3 F#6:3:5", 16: "E6:0:4 A5:4:4", 18: "G5:0:2 A5:2:2 B5:4:2 D6:6:2", 19: "E6:0:2 C#6:2:2 E6:4:2 A6:6:2", 20: "B5:0:6", 21: "C#6:0:6",
    23: "D5:4:4", 24: "E5:0:4 G5:4:4", 25: "A5:0:2 C#6:2:2 E6:4:4", 26: "D6:0:2 E6:2:2 F#6:4:4", 27: "D6:0:3 B5:3:3 A5:6:2", 28: "F#5:0:3 D5:3:5", 29: "E5:0:4 G5:4:4",
    30: "F#5:0:4 D6:4:4", 31: "B5:0:3 D6:3:5", 32: "A5:0:2 D6:2:2 F#6:4:4", 33: "E6:0:3 C#6:3:2 A5:5:3"}
HOT = {
    0: "B3:0:2 A3:2:2 F#3:4:4", 1: "G3:0:3 F#3:3:3 D3:6:2", 2: "F#3:0:4 D3:4:4", 3: "C#3:0:4 E3:4:4", 4: "B2:0:4", 5: "C#3:0:4",
    6: "B3:0:4 F#3:4:4", 7: "G3:0:4 D3:4:4", 8: "F#3:0:3 E3:3:2 D3:5:3", 9: "C#3:0:4 A2:4:4", 10: "B3:0:5 A3:5:3", 11: "G3:0:5 F#3:5:3", 12: "A3:0:4 C#4:4:4",
    13: "B2:0:4 D3:4:4", 14: "D3:0:4 G3:4:4", 15: "F#3:0:5 A3:5:3", 16: "E3:0:4 C#3:4:4", 17: "A#2:0:7", 18: "B2:0:4 D3:4:4", 19: "E3:0:4 C#3:4:4", 20: "G3:0:5 F#3:5:3", 21: "E3:0:4 C#3:4:4",
    22: "B2:0:3 D3:3:3 C#3:6:2", 23: "B2:0:3 G3:3:3 F#3:6:2", 24: "E3:0:3 G3:3:3 F#3:6:2", 25: "E3:0:3 C#3:3:2 A2:5:3", 26: "D3:0:4 F#3:4:4", 27: "G3:0:4 B3:4:4", 28: "A3:0:3 D4:3:5",
    29: "B3:0:4 G3:4:4", 30: "F#3:0:4 D3:4:4", 31: "G3:0:4 B3:4:4", 32: "A3:0:4 F#3:4:4", 33: "E3:0:4 C#3:4:4"}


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


def _celesta(f, dur=1.7):
    """The cold: small steel bars, a breath of glass that hangs on."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.48) + 0.30 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.22) + 0.16 * np.sin(2 * np.pi * f * 4.02 * t) * np.exp(-t / 0.08) + 0.05 * np.sin(2 * np.pi * f * 6.7 * t) * np.exp(-t / 0.03)
    x += 0.20 * np.sin(2 * np.pi * f * 1.003 * t) * np.minimum(1, t / 0.15) * np.exp(-t / 0.7)
    return _n(x * np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.2))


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
    parts = dict(SONG=SONG, WHIRL=WHIRL, FAST=FAST, BASS=BASS, CELLO=CELLO_ON, CEL=CEL, STR=STR, WOOD=WOOD, KICK=KICK, PAD=PAD)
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
    step = 0
    for b in range(BARS):
        t0 = T0 + b * bar; name = SONG[b]; root, pad, six, voi = CH[name]
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.8, np.random.default_rng(sum(map(ord, name))))), t0 - 0.35, 0.115 * PAD[b], send=0.55)
        for k in range(0, 16, 1 if FAST[b] else 2):                                      # round and round, from one ear to the other
            q = (k if FAST[b] else k // 2) % 6; a = 2 * np.pi * q / 6
            put(get(("z", six[q]), lambda: _pluck(hz(six[q]))), t0 + k * e / 2 + rng.normal(0, 0.003), (0.105 if q == 0 else 0.070 + 0.020 * np.cos(a)) * WHIRL[b] * (1.15 if k == 0 else 1), 0.5 - 0.36 * np.sin(a), 0.35)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (3, f, 0.5), (4, f * 2 if f < 72 else f, 0.75), (6, f * 1.5, 0.5)):
            if BASS[b] < 0.6 and k in (3, 6):
                continue
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.9)), t0 + k * e, 0.26 * g * BASS[b], 0.5, 0.08)
        for nm, st, ln in notes(COLD.get(b, "")):
            put(get(("c", nm), lambda: _celesta(hz(nm))), t0 + st * e + rng.normal(0, 0.003), 0.090 * CEL[b], 0.70, 0.7)
        for nm, st, ln in notes(HOT.get(b, "")):
            put(get(("v", nm, ln), lambda: _cello(hz(nm), ln * e * 1.08)), t0 + st * e, 0.115 * CELLO_ON[b], 0.36, 0.45)
        if STR[b]:
            for k, g in ((0, 1), (1, 0.35), (3, 0.8), (4, 0.5), (6, 0.8), (7, 0.35)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.24, int(hz(v)))), t0 + k * e + rng.normal(0, 0.004), 0.036 * g * STR[b], 0.56 + 0.1 * j, 0.35)
        if WOOD[b]:
            for k in range(16):
                put(get(("w", k % 8 == 6), lambda: _wood(1310 if k % 8 == 6 else 1980, 0.016)), t0 + k * e / 2 + rng.normal(0, 0.002), (0.046 if k % 4 == 2 else 0.028 if k % 2 == 0 else 0.015) * WOOD[b], 0.74 if k % 2 else 0.30, 0.25)
            for k in (2, 6):
                put(get("brush", _brush), t0 + k * e, 0.060 * WOOD[b], 0.45, 0.25)
        if KICK[b]:
            for k, g in ((0, 1), (4, 0.85), (7, 0.3 if b % 2 else 0)):
                if g:
                    put(get("kick", _kick), t0 + k * e, 0.25 * g * KICK[b], 0.5, 0.05)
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
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by 2 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 17)))
