"""
tools/music.py -- a generated music bed (no samples, no licences) for the ink sticker Short: a small mystery in E minor that
comes home to G major when it is solved.
The tune is a pair of notes, one low and one high, black and white: all film long they take turns on a felt piano, like a pixel
that is written over and over. When the script says that both of them stay where they are (bars 29 and 31), they are struck
together for the first time and left to ring. Every answer adds a part: plucked bass, a glassy celesta, a ticking of wood, short
strings; every new problem takes them away again. A cello sings where something holds.

36 bars over the film (~119 bpm); the last two bars are the upbeat to the first, so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 36, 0.06
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the low notes and the high notes of the pair, celesta run (eighths), short-string voicing
CH = {
    "Em": ("E2", ["B3", "E4", "G4"], ["E3", "B3"], ["G4", "F#4"], ["E5", "B5", "G5", "F#5", "B5", "E6", "G5", "B5"], ["B3", "E4", "G4"]),
    "E9": ("E2", ["B3", "F#4", "G4"], ["E3", "B3"], ["F#4", "D5"], ["E5", "F#5", "B5", "D6", "B5", "F#5", "G5", "B5"], ["B3", "E4", "F#4"]),
    "C":  ("C2", ["B3", "E4", "G4"], ["C3", "G3"], ["E4", "B4"], ["C5", "G5", "E5", "B5", "G5", "E6", "B5", "G5"], ["C4", "E4", "G4"]),
    "G":  ("G2", ["B3", "D4", "G4"], ["G3", "D4"], ["B4", "A4"], ["D5", "G5", "B5", "A5", "D6", "B5", "G5", "D6"], ["B3", "D4", "G4"]),
    "G/": ("B2", ["B3", "D4", "G4"], ["G3", "D4"], ["B4", "D5"], ["B4", "D5", "G5", "B5", "A5", "G5", "D6", "B5"], ["B3", "D4", "G4"]),
    "D":  ("D2", ["A3", "D4", "F#4"], ["D3", "A3"], ["F#4", "E4"], ["D5", "A5", "F#5", "E5", "A5", "D6", "F#5", "A5"], ["A3", "D4", "F#4"]),
    "D/": ("F#2", ["A3", "D4", "F#4"], ["D3", "A3"], ["F#4", "A4"], ["F#5", "A5", "D6", "A5", "E5", "F#5", "A5", "D6"], ["A3", "D4", "F#4"]),
    "A":  ("A2", ["C#4", "E4", "G4"], ["A3", "E4"], ["G4", "C#5"], ["E5", "A5", "C#6", "G5", "E6", "C#6", "A5", "G5"], ["C#4", "E4", "A4"]),
    "Am": ("A2", ["C4", "E4", "G4"], ["A3", "E4"], ["G4", "C5"], ["E5", "A5", "C6", "B5", "E6", "C6", "A5", "G5"], ["C4", "E4", "A4"]),
    "B7": ("B1", ["A3", "D#4", "F#4"], ["B3", "F#4"], ["A4", "D#5"], ["F#5", "B5", "A5", "D#6", "B5", "F#5", "A5", "B5"], ["A3", "D#4", "F#4"]),
    "Bs": ("B1", ["A3", "E4", "F#4"], ["B3", "F#4"], ["A4", "E5"], ["F#5", "B5", "E6", "A5", "B5", "F#5", "E5", "B5"], ["A3", "E4", "F#4"]),
    "Bm": ("B2", ["A3", "D4", "F#4"], ["B3", "F#4"], ["D5", "A4"], ["F#5", "B5", "D6", "A5", "F#5", "D6", "B5", "A5"], ["B3", "D4", "F#4"]),
}
#       hook         thin P1  field            code  dark     sun     layers dive inside    pull  pixels gone P3 chains   gap press release both switch  shelf        last
SONG = "Em C G Bm    Em A     Em G/ C D        Em A  Am Bs    G D/    C Em       Am C C     D Em  G      B7 Am    Em C     B7        G  C G   D/ Em C    Em D".split()
#        how the pair moves: t = they take turns, q = quick turns (the code), h = held (a question), u = both struck together, w = wide, slow turns
MOVE = "t t t t      w w      t t t t          q q   h h      w t     t t        w w w     t t   t      h h      w w      h         u  t u   t t t       t t".split()
#           0  1  2  3   4  5   6  7  8  9   10 11   12 13   14 15   16 17   18 19 20   21 22   23   24 25   26 27   28   29 30 31   32 33 34   35 36
SONG, MOVE = SONG[:BARS], MOVE[:BARS]
PIANO =    [1, 1, 1, 1,  .9, .9,  .9, .9, 1, 1,   1, 1,  .8, .8,  1, 1,   1, 1,   .8, .8, .9,  1, 1,  .8, .9, .8, .9,  .9, .9,  1.2, .9, 1.2,  1, 1, 1, 1]
BASS =     [.8, .8, .9, .9,  .4, .6,  .7, .8, .9, 1,   .9, .9,  0, .3,  .8, .9,   1, 1,   .4, .5, .7,  .9, 1,  .4, 0, .4, .6,  .8, .5,  .8, .8, .8,  1, 1, .9, .9]
CELESTA =  [.7, .8, .9, 1,   0, 0,   0, .4, .7, .9,   .5, .6,  0, 0,   1, 1,   .8, .5,   0, .3, .3,  .5, 1,  0, 0, .3, .4,  .4, 0,   .8, .4, .8,  .9, 1, .8, .8]
STRINGS =  [.6, .7, .8, .9,  0, .2,  .4, .6, .8, 1,   .6, .7,  0, 0,   .5, .8,   .9, .5,   0, .2, .5,  .9, 1,  .2, 0, .2, .4,  .8, .3,  .3, .5, .3,  .8, .9, .7, .8]
WOOD =     [.6, .6, .8, .8,  .2, .5,  .7, .8, .9, 1,   1, 1,   0, .3,  .7, .9,   .9, .5,   .3, .4, .6,  .8, 1,  0, .2, .4, .6,  .8, .3,  .3, .9, .4,  1, 1, .8, .8]
KICK =     [.6, .7, .8, .8,  0, .3,   .5, .7, .9, 1,   .8, .9,  0, 0,   .5, .8,   .9, 0,   0, .3, .5,  .8, 1,  0, 0, .3, .5,  .9, 0,   0, .7, 0,   .9, 1, .7, .7]
PAD =      [.7, .7, .7, .8,  .9, .8,  .8, .8, .8, .8,   .6, .7,  1, 1,   1, .9,   .8, .9,   1, 1, .9,  .8, .9,  .9, 1, 1, .9,  .8, 1,   1.1, .8, 1.1,  .8, .8, .7, .8]
# the cello: (note, start, length) in eighths
CELLO = {
    2: [("B3", 0, 5), ("D4", 5, 3)], 3: [("F#4", 0, 5), ("D4", 5, 3)], 12: [("C3", 0, 8)], 13: [("B2", 0, 7)], 14: [("G3", 0, 4), ("B3", 4, 4)], 15: [("D4", 0, 5), ("A3", 5, 3)],
    18: [("E3", 0, 8)], 19: [("G3", 0, 8)], 20: [("E3", 0, 6), ("G3", 6, 2)], 21: [("A3", 0, 4), ("D4", 4, 4)], 22: [("E4", 0, 5), ("B3", 5, 3)],
    23: [("D#3", 0, 8)], 24: [("E3", 0, 7)], 26: [("C3", 0, 4), ("E3", 4, 4)], 27: [("E3", 0, 3), ("G3", 3, 5)], 28: [("F#3", 0, 6)],
    29: [("G3", 0, 8)], 30: [("E4", 0, 4), ("C4", 4, 4)], 31: [("B3", 0, 6), ("D4", 6, 2)], 32: [("A3", 0, 4), ("F#4", 4, 4)], 33: [("G4", 0, 5), ("E4", 5, 3)], 34: [("E4", 0, 4), ("B3", 4, 4)], 35: [("D4", 0, 5), ("A3", 5, 3)],
}


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _bp(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], btype="band", fs=SR, output="sos"), x)


def _n(x):
    return x / (np.abs(x).max() + 1e-9)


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


def _felt(f, dur=2.4):
    """An upright piano with felt between hammer and string: few overtones, a soft knock."""
    n = int(dur * SR); t = np.arange(n) / SR; B = 0.0003
    x = sum(np.sin(2 * np.pi * f * d * k * np.sqrt(1 + B * k * k) * t + k) * g * np.exp(-t * (0.9 + 0.55 * k + f / 900)) for d in (0.9995, 1.0006) for k, g in ((1, 1), (2, 0.42), (3, 0.17), (4, 0.09), (5, 0.04), (6, 0.02)))
    x += _lp(np.random.default_rng(int(f)).normal(0, 1, n), 420) * np.exp(-t / 0.018) * 2.0
    return _n(x * np.minimum(1, t / 0.005) * np.minimum(1, (dur - t) / 0.2))


def _celesta(f, dur=1.5):
    """Small steel bars over wooden boxes, with a breath of glass."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.42) + 0.30 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.20) + 0.16 * np.sin(2 * np.pi * f * 4.02 * t) * np.exp(-t / 0.08) + 0.05 * np.sin(2 * np.pi * f * 6.7 * t) * np.exp(-t / 0.03)
    return _n(x * np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.1))


def _cello(f, dur):
    """One cello: a sawtooth through a wooden body, bowed slowly in, with a vibrato that comes late."""
    n = int(dur * SR); t = np.arange(n) / SR; r = np.random.default_rng(int(f * 3))
    vib = 1 + 0.0045 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.35) / 0.5, 0, 1); ph = np.cumsum(f * vib) / SR
    x = sum(np.sin(2 * np.pi * k * ph + k * k) / k ** 1.15 for k in range(1, 15))
    x = 0.55 * _lp(x, 700) + 0.5 * _bp(x, 220, 520) + 0.30 * _bp(x, 900, 2300) + _bp(r.normal(0, 1, n), 1200, 5200) * 0.035
    env = np.minimum(1, t / 0.16) ** 1.3 * np.minimum(1, (dur - t) / 0.22) * (0.82 + 0.18 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    return _n(x * env)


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

    hum = lambda: rng.normal(0, 0.004)
    felt = lambda nm: get(("f", nm), lambda: _felt(hz(nm)))
    parts = dict(SONG=SONG, MOVE=MOVE, PIANO=PIANO, BASS=BASS, CELESTA=CELESTA, STRINGS=STRINGS, WOOD=WOOD, KICK=KICK, PAD=PAD)
    assert all(len(v) == BARS for v in parts.values()), {k: len(v) for k, v in parts.items()}
    for b in range(BARS):
        t0 = T0 + b * bar
        name = SONG[b]; root, pad, low, high, run, voi = CH[name]; mv = MOVE[b]; P = PIANO[b]
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.8, np.random.default_rng(len(name) + ord(name[0])))), t0 - 0.35, 0.115 * PAD[b], send=0.55)
        # ---- the pair: low, high
        if mv == "t":
            for k, (w, i, g) in enumerate(((low, 0, 1), (high, 0, .8), (low, 1, .7), (high, 0, .6), (low, 0, .85), (high, 1, .85), (low, 1, .6), (high, 0, .7))):
                put(felt(w[i]), t0 + k * e + hum(), 0.150 * g * P, 0.34 if w is low else 0.66, 0.40)
        elif mv == "q":                                         # the code: ones are high, noughts are low
            for k, c in enumerate("1101001011100101"):
                put(felt((high if c == "1" else low)[k // 4 % 2]), t0 + k * e / 2 + hum() / 2, (0.120 if c == "1" else 0.085) * P * (1.15 if k % 4 == 0 else 1), 0.68 if c == "1" else 0.32, 0.25)
        elif mv == "w":
            for k, (w, i) in ((0, (low, 0)), (2, (high, 0)), (4, (low, 1)), (6, (high, 1))):
                put(felt(w[i]), t0 + k * e + hum(), 0.150 * P, 0.34 if w is low else 0.66, 0.55)
        elif mv == "h":
            put(felt(low[0]), t0, 0.155 * P, 0.38, 0.7); put(felt(high[1]), t0 + 3 * e, 0.120 * P, 0.62, 0.8)
        else:                                                   # both at once, and they ring
            for w in (low, high):
                for i in (0, 1):
                    put(felt(w[i]), t0 + 0.006 * i, 0.135 * P, 0.40 if w is low else 0.60, 0.8)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (3, f, 0.5), (4, f * 2 if f < 72 else f, 0.75), (6, f * 1.5, 0.5)):
            if not BASS[b] or ((BASS[b] < 0.6 or mv in "hu") and k in (3, 6)):
                continue
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.9)), t0 + k * e, 0.26 * g * BASS[b], 0.5, 0.08)
        if CELESTA[b]:
            for k in range(8):
                if CELESTA[b] < 0.6 and k % 2:
                    continue
                put(get(("c", run[k]), lambda: _celesta(hz(run[k]))), t0 + k * e + hum(), (0.062 if k % 4 == 0 else 0.046) * CELESTA[b], 0.25 + 0.07 * k, 0.55)
        if STRINGS[b]:
            for k, g in ((0, 1), (1, 0.35), (3, 0.8), (4, 0.5), (6, 0.8), (7, 0.35)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.24, int(hz(v)))), t0 + k * e + hum(), 0.040 * g * STRINGS[b], 0.62 + 0.1 * j, 0.35)
        if WOOD[b]:
            for k in range(16):
                g = (0.050 if k % 4 == 2 else 0.030 if k % 2 == 0 else 0.016) * WOOD[b]
                put(get(("w", k % 8 == 6), lambda: _wood(1480 if k % 8 == 6 else 2230, 0.016)), t0 + k * e / 2 + hum() / 2, g, 0.74 if k % 2 else 0.30, 0.25)
            for k in (2, 6):
                put(get("brush", _brush), t0 + k * e, 0.060 * WOOD[b], 0.45, 0.25)
        if KICK[b]:
            for k, g in ((0, 1), (4, 0.85), (7, 0.3 if b % 2 else 0)):
                if g:
                    put(get("kick", _kick), t0 + k * e, 0.25 * g * KICK[b], 0.5, 0.05)
        for nm, st, ln in CELLO.get(b, []):
            put(get(("v", nm, ln), lambda: _cello(hz(nm), ln * e * 1.08)), t0 + st * e, 0.105, 0.44, 0.5)
    ir_n = int(2.2 * SR)                                        # a quiet hall
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.52 * SR))
        ir = _lp(ir, 4800) - _lp(ir, 220); ir /= np.sqrt((ir ** 2).sum())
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
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by 4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 9)))
