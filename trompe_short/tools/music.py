"""
tools/music.py -- a generated music bed (no samples, no licences) for the trompe Short, in E flat major with its dark side, C minor.

Two voices that move against each other, like the water and the air: a piano that always falls (eight notes down, over and over) and a marimba
that always rises. Problem 2 leaves the marimba alone (bubbles float up) until the piano overtakes it; while the bubble is squeezed the
marimba's steps shrink from fifths to semitones over a low drum; in the chamber the piano slows down and the marimba climbs free;
the valve brings the horn and the drum, and the end thins out to the first bar's falling piano.

32 bars of four over the film (2.08 s each); the last bar is a B flat that falls into the first bar's E flat, so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS = 32
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D Eb E F F# G Ab A Bb B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the falling piano (eight eighths), the rising marimba (eight), short strings
CH = {
    "Eb": ("Eb2", ["G3", "Bb3", "Eb4"], "Eb6 Bb5 G5 Eb5 F5 Eb5 Bb4 G4", "Eb4 G4 Bb4 Eb5 G4 Bb4 Eb5 G5", ["G3", "Bb3", "Eb4"]),
    "Bb": ("D2",  ["F3", "Bb3", "D4"], "D6 Bb5 F5 D5 Eb5 D5 Bb4 F4", "D4 F4 Bb4 D5 F4 Bb4 D5 F5", ["F3", "Bb3", "D4"]),
    "B7": ("Bb1", ["F3", "Ab3", "D4"], "D6 Bb5 Ab5 F5 D5 Bb4 Ab4 F4", "D4 F4 Ab4 Bb4 D5 F5 Ab5 Bb5", ["F3", "Ab3", "D4"]),
    "Cm": ("C2",  ["G3", "C4", "Eb4"], "C6 G5 Eb5 C5 D5 C5 G4 Eb4", "C4 Eb4 G4 C5 Eb4 G4 C5 Eb5", ["G3", "C4", "Eb4"]),
    "Ab": ("Ab1", ["Ab3", "C4", "Eb4"], "C6 Ab5 Eb5 C5 Bb4 Ab4 Eb4 C4", "C4 Eb4 Ab4 C5 Eb4 Ab4 C5 Eb5", ["Ab3", "C4", "Eb4"]),
    "Fm": ("F2",  ["Ab3", "C4", "F4"], "C6 Ab5 F5 C5 D5 C5 Ab4 F4", "F4 Ab4 C5 F5 Ab4 C5 F5 Ab5", ["Ab3", "C4", "F4"]),
    "G":  ("G1",  ["G3", "B3", "D4"], "D6 B5 G5 D5 F5 D5 B4 G4", "D4 G4 B4 D5 G4 B4 D5 F5", ["G3", "B3", "D4"]),
}
#       hook          | piston | river, pipe, tubes, breaks | float, faster, deeper | one bubble | stuck carve slow gather | way out, shaft, weight | valve drill, mines | not free, pays | deep, few, switch, ask
SONG = ("Eb Bb Eb  Cm G  Ab Eb Bb  Cm Fm Ab Bb  Cm Cm G  Cm Ab Eb  Fm Ab Bb  Eb Ab Eb Bb  Cm Fm Ab  Cm Ab Fm B7").split()
#        0  1  2   3  4  5  6  7   8  9  10 11  12 13 14 15 16 17  18 19 20  21 22 23 24  25 26 27  28 29 30 31
FALL = [1, 1, .6,  0, 0, .7, .9, 1,  0, .6, .9, 1,  .5, .5, .4,  0, .5, .5,  0, .5, .8,  1, 1, 1, 1,  .5, .6, 1,  .8, .7, .6, .9]          # the piano (water)
RISE = [.5, .8, .5, 0, 0, 0, .4, .7,  1, .6, .5, .6,  0, 0, 0,  0, .8, 1,  0, .6, .8,  .9, .8, .9, .9,  0, .4, .7,  .4, .6, .5, .5]          # the marimba (air)
SLOW = {16, 17, 25}                                                                              # the piano plays every other note
BASS = [1, 1, .8,  .9, .9, .8, .9, 1,  .5, .7, .9, 1,  .6, .6, .7,  .9, .8, .9,  .6, .8, 1,  1, 1, 1, 1,  .7, .8, 1,  .8, .8, .8, .9]
PAD =  [.7, .7, .7, .3, .4, .7, .8, .8, .8, .7, .7, .8, 1, 1, 1,  .7, 1, 1,  .9, .8, .9,  .9, .9, .9, 1,  .8, .9, 1,  .9, .9, .8, .8]
STRG = [.7, .8, .4, 1, 1, .5, .6, .8,  0, .5, .8, 1,  .5, .7, .9,  .8, .3, .4,  .4, .7, .9,  1, 1, 1, 1,  .4, .5, .9,  .6, .6, .7, .8]
DRUM = [0, 0, 0,   0, 0, 0, 0, .4,  0, 0, .5, .7,  .7, .8, 1,  .8, 0, 0,  0, .5, .8,  1, 1, 1, .9,  0, 0, .7,  .4, 0, 0, 0]
WOOD = [.6, .7, .5, 1, 1, .5, .6, .7,  .2, .4, .7, .8,  .3, .4, .5,  .6, .3, .4,  .3, .5, .7,  .9, 1, 1, .9,  .4, .5, .8,  .5, .5, .8, .6]
SQUEEZE = {12: "C4 G4 C4 F#4 C4 F4 C4 E4", 13: "C4 Eb4 C4 Eb4 C4 D4 C4 D4", 14: "B3 C4 B3 C4 B3 C4 B3 C4"}           # the steps between two notes shrink
TUNE = {   # bar: (who, note, start, length) in eighths
    0: [("horn", "G4", 0, 3), ("horn", "Bb4", 3, 1), ("horn", "Eb5", 4, 4)], 1: [("horn", "D5", 0, 3), ("horn", "F4", 3, 1), ("horn", "Bb4", 4, 4)], 2: [("horn", "G4", 0, 6)],
    5: [("cello", "C3", 0, 4), ("cello", "Eb3", 4, 4)], 6: [("cello", "G3", 0, 6), ("cello", "F3", 6, 2)], 7: [("cello", "F3", 0, 4), ("cello", "D3", 4, 4), ("flute", "Bb5", 2, 2), ("flute", "D6", 4, 4)],
    8: [("flute", "G5", 0, 3), ("flute", "C6", 3, 1), ("flute", "Eb6", 4, 4)], 9: [("flute", "C6", 0, 3), ("cello", "Ab3", 2, 3), ("cello", "F3", 5, 3)],
    10: [("cello", "Eb3", 0, 4), ("cello", "C3", 4, 4)], 11: [("cello", "D3", 0, 4), ("cello", "Bb2", 4, 4)],
    12: [("cello", "C3", 0, 8)], 13: [("cello", "C3", 0, 4), ("cello", "B2", 4, 4)], 14: [("cello", "G2", 0, 7)],
    16: [("horn", "Eb4", 0, 4), ("horn", "Ab4", 4, 4)], 17: [("horn", "Bb4", 0, 4), ("horn", "Eb5", 4, 4), ("flute", "G5", 2, 2), ("flute", "Bb5", 4, 4)],
    18: [("cello", "F3", 0, 4), ("cello", "Ab3", 4, 4)], 19: [("cello", "C3", 0, 2), ("cello", "Eb3", 2, 2), ("cello", "Ab3", 4, 4)], 20: [("cello", "Bb3", 0, 4), ("horn", "D4", 0, 2), ("horn", "F4", 2, 2), ("horn", "Bb4", 4, 4)],
    21: [("horn", "Eb5", 0, 4), ("horn", "Bb4", 4, 2), ("horn", "G4", 6, 2)], 22: [("horn", "C5", 0, 4), ("horn", "Ab4", 4, 2), ("horn", "C5", 6, 2)], 23: [("horn", "Bb4", 0, 4), ("horn", "Eb5", 4, 4), ("flute", "G5", 4, 4)], 24: [("horn", "D5", 0, 6), ("flute", "F5", 0, 6)],
    25: [("cello", "C3", 0, 8)], 26: [("cello", "Ab3", 0, 4), ("cello", "F3", 4, 4)], 27: [("horn", "Eb4", 0, 2), ("horn", "Ab4", 2, 2), ("horn", "C5", 4, 4), ("cello", "Ab2", 0, 8)],
    28: [("cello", "G3", 0, 4), ("cello", "Eb3", 4, 4)], 29: [("cello", "C3", 0, 8), ("flute", "Eb5", 2, 2), ("flute", "Ab5", 4, 4)], 30: [("flute", "C5", 0, 3), ("flute", "F5", 3, 4)], 31: [("horn", "D4", 2, 2), ("horn", "F4", 4, 4)],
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


def _wood(f, d=0.03):
    m = int(0.16 * SR); t = np.arange(m) / SR
    return _n(np.sin(2 * np.pi * f * t) * np.exp(-t / d) + 0.5 * np.sin(2 * np.pi * f * 2.57 * t) * np.exp(-t / (d * 0.5)) + _bp(np.random.default_rng(int(f)).normal(0, 1, m), 1500, 7000) * np.exp(-t / 0.002) * 0.4)


def _brush():
    m = int(0.16 * SR); t = np.arange(m) / SR
    return _n(_bp(np.random.default_rng(5).normal(0, 1, m), 2200, 9000) * np.minimum(1, t / 0.006) * np.exp(-t / 0.045))


def _wind(f, dur, kind):
    """Clarinet (odd overtones), flute (nearly pure, breath) or cello (bowed, a slow bite)."""
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(int(f) + len(kind))
    vib = 1 + (0.0045 if kind != "clarinet" else 0.0015) * np.sin(2 * np.pi * 5.1 * t + 1) * np.clip((t - 0.22) / 0.3, 0, 1); ph = 2 * np.pi * np.cumsum(f * vib) / SR
    H = {"clarinet": ((1, 1), (2, .06), (3, .42), (4, .06), (5, .18), (7, .07)), "flute": ((1, 1), (2, .22), (3, .06), (4, .03)), "cello": tuple((k, 1 / k ** 1.15) for k in range(1, 12))}[kind]
    att = {"clarinet": 0.045, "flute": 0.06, "cello": 0.11}[kind]; env = np.minimum(1, t / att) ** 1.3 * np.minimum(1, (dur - t) / 0.14) * (0.85 + 0.15 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    x = sum(np.sin(k * ph + k) * g * env ** (1 + 0.18 * k) for k, g in H)
    if kind == "flute":
        x += _bp(rng.normal(0, 1, n), 1800, 6000) * 0.05 * env
    if kind == "cello":
        x = _lp(x, 1800) + 0.35 * _bp(x, 180, 420)
    return _n(x)


def _piano(f, dur=1.7):
    """A soft upright piano: two strings a hair apart, a felt hammer."""
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.00035 * k * k)
        if fk < 9000:
            g = k ** -1.25 * np.exp(-((k - 1) / 5.5) ** 2); d = 1.25 / (1 + 0.45 * k) * (440 / max(f, 220)) ** 0.45
            x += g * np.exp(-t / d) * (np.sin(2 * np.pi * fk * 0.9996 * t) + np.sin(2 * np.pi * fk * 1.0005 * t + 0.4))
    x += _bp(np.random.default_rng(int(f)).normal(0, 1, n), 250, 1800) * np.exp(-t / 0.010) * 0.5
    return _n(x * np.minimum(1, t / 0.0035) * np.minimum(1, (dur - t) / 0.12))


def _marimba(f, dur=0.9):
    """A rosewood bar over its tube: a round note, a tap of wood two octaves up."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / (0.30 * (330 / f) ** 0.5)) + 0.28 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.05) + 0.09 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.02)
    return _n(x * np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.08))


def _horn(f, dur):
    """A French horn at a distance: brightness that follows the breath."""
    n = int(dur * SR); t = np.arange(n) / SR; env = np.minimum(1, t / 0.075) ** 1.2 * np.minimum(1, (dur - t) / 0.16) * (0.86 + 0.14 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    vib = 1 + 0.0022 * np.sin(2 * np.pi * 4.7 * t) * np.clip((t - 0.3) / 0.4, 0, 1); ph = 2 * np.pi * np.cumsum(f * vib) / SR
    return _n(_lp(sum(np.sin(k * ph + 0.3 * k) * k ** -0.9 * env ** (1 + 0.55 * (k - 1)) for k in range(1, 9)), 2300))


def _drum(big):
    """A soft-beaten low drum."""
    n = int(0.9 * SR); t = np.arange(n) / SR; f0 = 62 if big else 82; f = f0 * (1 + 0.7 * np.exp(-t / 0.028)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.20) + 0.35 * np.sin(2 * np.pi * np.cumsum(f * 1.59) / SR) * np.exp(-t / 0.10)
    return _n(x + _bp(np.random.default_rng(8).normal(0, 1, n), 120, 900) * np.exp(-t / 0.02) * 0.5)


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

    hum = lambda: rng.normal(0, 0.005)
    PAN = {"horn": 0.42, "flute": 0.62, "cello": 0.56}; VOL = {"horn": 0.125, "flute": 0.060, "cello": 0.15}
    for b in range(BARS):
        t0 = b * bar; name = SONG[b]; root, pad, down, up, voi = CH[name]; down, up = down.split(), SQUEEZE.get(b, up).split()
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.9, np.random.default_rng(len(name)))), t0 - 0.45, 0.10 * PAD[b], send=0.5)
        for k in range(8):
            if FALL[b] and not (b in SLOW and k % 2):                     # the water: always down, from the right hand side to the left
                put(get(("p", down[k]), lambda: _piano(hz(down[k]))), t0 + k * e + hum(), (0.155 if k == 0 else 0.125 if k == 4 else 0.10) * FALL[b], 0.66 - 0.045 * k, 0.38)
            r = RISE[b] or (0.8 if b in SQUEEZE else 0)
            if r:                                                         # the air: always up, half a step behind
                put(get(("m", up[k]), lambda: _marimba(hz(up[k]))), t0 + (k + 0.5) * e + hum(), (0.085 if k in (0, 4) else 0.066) * r, 0.30 + 0.045 * k, 0.4)
            g = STRG[b] * (1 if k in (0, 3, 6) else 0.45)                 # strings in threes against the four
            if g and not (STRG[b] < 0.6 and k not in (0, 3, 6)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.24, int(hz(v)))), t0 + k * e + hum(), 0.030 * g, 0.60 + 0.1 * j, 0.42)
            put(get(("w", k % 4 == 2), lambda: _wood(940 if k % 4 == 2 else 1290, 0.022)), t0 + k * e, (0.042 if k % 4 == 2 else 0.018) * WOOD[b], 0.36 if k % 2 else 0.62, 0.25)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (3, f * 2, 0.55), (4, f * (1.5 if f < 75 else 1), 0.75), (6, f * 2, 0.5)):
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.9)), t0 + k * e, 0.24 * g * BASS[b], 0.5, 0.08)
        if DRUM[b]:
            for k, big, g in ((0, 1, 1), (3, 0, 0.5), (4, 1, 0.7), (6, 0, 0.55), (7, 0, 0.4)):
                put(get(("d", big), lambda: _drum(big)), t0 + k * e, 0.19 * g * DRUM[b], 0.5, 0.22)
        put(get("brush", _brush), t0 + 4 * e, 0.040 * WOOD[b], 0.45, 0.3)
        for who, nm, st, ln in TUNE.get(b, []):
            put(get((who, nm, ln), lambda: _horn(hz(nm), ln * e * 1.06) if who == "horn" else _wind(hz(nm), ln * e * 1.06, who)), t0 + st * e, VOL[who], PAN[who], 0.55)
    ir_n = int(2.4 * SR)                                        # a stone hall
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.6 * SR))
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
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by 4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 10)))
