"""
tools/music.py -- a generated music bed (no samples, no licences) for the geothermal Short: A minor that turns to C major, 104 to the minute.

Two lines carry the idea of the film. A felt piano runs down, like the cold water; a marimba runs up, like the hot water, and answers it. The marimba is missing until
"came back up hot", falls silent while the rock is solid or has gone cold, and is at its fullest once the well lies flat. A horn sings the long notes of the warm rock, a
cello the problems. The bass never stops: power that does not wait for the sun or the wind.

32 bars of four (2.30 s each); the last bar is an E that falls into the first bar's A minor, so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS = 32
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, strings, the piano that runs down (8 eighths), the marimba that runs up, plucked strings
CH = {
    "Am": ("A1", ["A3", "C4", "E4"],  "E5 C5 A4 E4 C4 A3 E3 A3", "A3 C4 E4 A4 C5 E5 A5 C6", ["A3", "C4", "E4"]),
    "F":  ("F1", ["A3", "C4", "F4"],  "F5 C5 A4 F4 C4 A3 F3 A3", "A3 C4 F4 A4 C5 F5 A5 C6", ["A3", "C4", "F4"]),
    "C":  ("C2", ["G3", "C4", "E4"],  "E5 C5 G4 E4 C4 G3 E3 G3", "G3 C4 E4 G4 C5 E5 G5 C6", ["G3", "C4", "E4"]),
    "G":  ("G1", ["G3", "B3", "D4"],  "D5 B4 G4 D4 B3 G3 D3 G3", "G3 B3 D4 G4 B4 D5 G5 B5", ["G3", "B3", "D4"]),
    "Dm": ("D2", ["A3", "D4", "F4"],  "F5 D5 A4 F4 D4 A3 F3 A3", "A3 D4 F4 A4 D5 F5 A5 D6", ["A3", "D4", "F4"]),
    "E":  ("E1", ["G#3", "B3", "E4"], "E5 B4 G#4 E4 B3 G#3 E3 G#3", "G#3 B3 E4 G#4 B4 E5 G#5 B5", ["G#3", "B3", "E4"]),
}
#        hook           | deeper, oven   idea | the rock is solid, crack | few, cold      | sideways, radiator | second well | too cool, boil, spin | it cools       | longer, Utah
SONG = ("Am F C G         Am F Dm G  C        Am Dm E                  F Am Dm E        F G C F              C G           Am Dm F G              Am Dm F         G C E").split()
#         0  1  2  3      4  5  6  7  8       9  10 11                 12 13 14 15      16 17 18 19          20 21         22 23 24 25            26 27 28        29 30 31
DOWN =  [.9, .9, .9, .9,  .7, .7, .8, 1, .9,  .8, .7, .5,              .8, .8, .7, .6,  .9, 1, 1, .9,        .9, .9,       .7, .8, .9, 1,        .7, .6, .5,     .9, 1, .9]
UP =    [.5, .5, .6, .4,  0, 0, 0, .8, .9,    0, 0, 0,                 .6, .3, 0, 0,    .8, 1, 1, 1,         .8, 1,        0, .4, .8, 1,         .5, .2, 0,      .9, 1, .7]
STR =   [.7, .7, .8, .9,  .5, .6, .8, .9, 1,  .6, .7, 1,               .8, .7, .7, .8,  .8, 1, 1, 1,         .8, .9,       .6, .7, .9, 1,        .7, .7, .7,     .9, 1, .9]
PULSE = [.8, .8, .9, .9,  .5, .5, .6, .8, .9, .5, .7, 1,               .8, .7, .4, .5,  .9, 1, 1, .9,        .8, .9,       .5, .7, .9, 1,        .5, .4, .5,     .9, 1, .8]
BASS =  [1, 1, 1, 1,      .8, .8, .9, 1, 1,   .8, .9, 1,               1, .9, .8, .9,   1, 1, 1, 1,          .9, 1,        .8, .9, 1, 1,         .9, .8, .8,     1, 1, 1]
TUNE = [   # (bar, who, [(note, start, length in eighths)])
    (0, "horn", [("E4", 0, 3), ("A4", 3, 1), ("C5", 4, 4)]), (1, "horn", [("A4", 0, 6)]), (2, "horn", [("G4", 0, 3), ("C5", 3, 1), ("E5", 4, 4)]), (3, "horn", [("D5", 0, 6)]),
    (4, "cello", [("A2", 0, 4), ("C3", 4, 4)]), (5, "cello", [("F3", 0, 4), ("A3", 4, 4)]), (6, "horn", [("D4", 0, 4), ("F4", 4, 4)]), (7, "horn", [("G4", 0, 4), ("B4", 4, 4)]), (8, "horn", [("C5", 0, 7)]),
    (9, "cello", [("A2", 0, 7)]), (10, "cello", [("D3", 0, 4), ("F3", 4, 4)]), (11, "cello", [("E3", 0, 7)]), (12, "horn", [("F4", 0, 3), ("A4", 3, 1), ("C5", 4, 3)]),
    (13, "cello", [("E3", 0, 4), ("C3", 4, 4)]), (14, "cello", [("D3", 0, 4), ("A2", 4, 4)]), (15, "cello", [("E3", 0, 4), ("G#3", 4, 4)]),
    (16, "horn", [("A4", 0, 3), ("C5", 3, 1), ("F5", 4, 4)]), (17, "horn", [("D5", 0, 3), ("B4", 3, 1), ("G4", 4, 4)]), (18, "horn", [("C5", 0, 3), ("E5", 3, 1), ("G5", 4, 4)]), (19, "horn", [("F5", 0, 4), ("C5", 4, 3)]),
    (20, "cello", [("E3", 0, 4), ("G3", 4, 4)]), (21, "horn", [("B4", 0, 4), ("D5", 4, 3)]), (22, "cello", [("C3", 0, 4), ("A2", 4, 4)]), (23, "cello", [("D3", 0, 4), ("F3", 4, 4)]),
    (24, "horn", [("C5", 0, 3), ("A4", 3, 1), ("F4", 4, 4)]), (25, "horn", [("G4", 0, 2), ("B4", 2, 2), ("D5", 4, 4)]), (26, "cello", [("A3", 0, 4), ("E3", 4, 4)]), (27, "cello", [("F3", 0, 4), ("D3", 4, 4)]), (28, "cello", [("C3", 0, 4), ("F3", 4, 4)]),
    (29, "horn", [("D5", 0, 3), ("B4", 3, 1), ("G4", 4, 4)]), (30, "horn", [("E5", 0, 4), ("C5", 4, 4)]), (31, "horn", [("B4", 0, 4), ("G#4", 4, 3)]),
]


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


def _marimba(f, d=0.34):
    """A rosewood bar with its tuned overtones (4 and 9.8 times) and the tube under it."""
    n = int(0.9 * SR); t = np.arange(n) / SR; d = d * (440 / f) ** 0.55
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / d) + 0.32 * np.sin(2 * np.pi * f * 3.95 * t) * np.exp(-t / (d * 0.22)) + 0.10 * np.sin(2 * np.pi * f * 9.7 * t) * np.exp(-t / 0.018)
    return _n(x * np.minimum(1, t / 0.0012) + 0.10 * _bp(np.random.default_rng(int(f)).normal(0, 1, n), 300, 2400) * np.exp(-t / 0.005))


def _pizz(f, dur=0.5):
    """Three strings plucked together."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * 2 ** (d / 1200) * t) / k ** 1.3 * np.exp(-t * (9 + 6 * k)) for k in range(1, 7) for d in (-5, 1, 6))
    return _n(x * np.minimum(1, t / 0.002) + 0.3 * _bp(np.random.default_rng(int(f) + 1).normal(0, 1, n), 400, 2500) * np.exp(-t / 0.006))


def _felt(f, dur=1.6):
    """An upright piano with a strip of felt between hammer and string: soft start, few overtones, a little wood."""
    n = int(dur * SR); t = np.arange(n) / SR; d = 1.1 * (220 / f) ** 0.4
    x = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 3e-4 * k * k) * (1 + e) * t) * g * np.exp(-t / (d / k ** 0.8)) for k, g in ((1, 1), (2, .42), (3, .20), (4, .09), (5, .04)) for e in (-4e-4, 5e-4))
    return _n(x * np.minimum(1, t / 0.006) * np.minimum(1, (dur - t) / 0.1) + 0.10 * _bp(np.random.default_rng(int(f)).normal(0, 1, n), 120, 900) * np.exp(-t / 0.02))


def _horn(f, dur):
    """A soft French horn: overtones that open as the note swells."""
    n = int(dur * SR); t = np.arange(n) / SR; env = np.minimum(1, t / 0.07) ** 1.4 * np.minimum(1, (dur - t) / 0.18) * (0.80 + 0.20 * np.sin(np.pi * np.clip(t / dur, 0, 1))); vib = 1 + 0.0022 * np.sin(2 * np.pi * 4.8 * t) * np.clip((t - 0.3) / 0.4, 0, 1); ph = 2 * np.pi * np.cumsum(f * vib) / SR
    return _n(_lp(sum(np.sin(k * ph + 0.3 * k) * g * env ** (1 + 0.45 * k) for k, g in ((1, 1), (2, .62), (3, .40), (4, .22), (5, .12), (6, .06))), 2600))


def _drum(f=62.0):
    """A big, soft frame drum: the beat of a pump far down."""
    n = int(0.5 * SR); t = np.arange(n) / SR
    return _n(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.9 * np.exp(-t / 0.025))) / SR) * np.exp(-t / 0.13) + 0.12 * _bp(np.random.default_rng(9).normal(0, 1, n), 200, 1200) * np.exp(-t / 0.012))


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    bar = total_s / BARS; e = bar / 8; m = int(round(total_s * SR)); n = m + 6 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2)); rng = np.random.default_rng(seed); C: dict = {}

    def get(key, fn):
        if key not in C:
            C[key] = fn()
        return C[key]

    def put(x, t0, g, pan=0.5, send=0.25):
        i = int(round((t0 % total_s) * SR)); x = x[: n - i]
        st = x if x.ndim == 2 else np.stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)], 1) * 2 ** 0.5
        dry[i:i + len(x)] += st * g; wet[i:i + len(x)] += st * g * send

    hum = lambda: rng.normal(0, 0.004)
    for b in range(BARS):
        t0 = b * bar; root, voi, down, up, piz = CH[SONG[b]]; down, up = down.split(), up.split()
        put(get(("s", SONG[b]), lambda: _pad([hz(x) for x in voi], bar * 1.25, np.random.default_rng(3))), t0 - 0.10 * bar, 0.085 * STR[b], send=0.45)
        for k in range(8):                                      # cold runs down on the beat, hot runs up between
            put(get(("f", down[k]), lambda: _felt(hz(down[k]))), t0 + k * e + hum(), (0.155 if k % 4 == 0 else 0.105) * DOWN[b], 0.36, 0.28)
            if UP[b]:
                put(get(("m", up[k]), lambda: _marimba(hz(up[k]))), t0 + (k + 0.5) * e + hum(), (0.10 if k % 4 == 3 else 0.078) * UP[b], 0.68, 0.32)
        f = hz(root) * (2 if hz(root) < 50 else 1)
        for k, ff, g in ((0, f, 1), (3, f, 0.55), (4, f * 1.5, 0.75), (6, f, 0.55)):
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 1.0)), t0 + k * e, 0.25 * g * BASS[b], 0.5, 0.05)
        for k, g in ((2, 1), (5, 0.6), (7, 0.5)):
            for j, v in enumerate(piz):
                put(get(("p", v), lambda: _pizz(hz(v))), t0 + k * e + hum(), 0.042 * g * PULSE[b], 0.42 + 0.10 * j, 0.35)
        for k, g in ((0, 1), (3, 0.5), (4, 0.75)):
            put(get("drum", _drum), t0 + k * e, 0.155 * g * PULSE[b], 0.5, 0.15)
        for k in range(8):
            put(get(("w", k % 4 == 2), lambda: _wood(1180 if k % 4 == 2 else 1620, 0.018)), t0 + k * e, (0.040 if k % 4 == 2 else 0.016) * PULSE[b], 0.36 if k % 2 else 0.60, 0.22)
        for k in (2, 6):
            put(get("brush", _brush), t0 + k * e, 0.045 * PULSE[b], 0.46, 0.3)
    VOL, PAN = {"horn": 0.105, "cello": 0.150}, {"horn": 0.42, "cello": 0.60}
    for b, who, L in TUNE:
        for nm, st, ln in L:
            put(get((who, nm, ln), lambda: _horn(hz(nm), ln * e * 1.06) if who == "horn" else _wind(hz(nm), ln * e * 1.05, who)), b * bar + st * e, VOL[who], PAN[who], 0.55)
    ir_n = int(2.4 * SR)                                        # a wide, dark space
    for c in range(2):
        ir = np.random.default_rng(70 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.55 * SR))
        ir = _lp(ir, 4600) - _lp(ir, 220); ir /= np.sqrt((ir ** 2).sum())
        dry[:, c] += oaconvolve(wet[:, c], ir)[:n]
    out = _lp(dry, 11000); head = out[:m].copy(); tail = out[m:]  # what rings past the end runs on into the start
    head[: len(tail)] += tail
    return (_n(np.tanh(head / np.abs(head).max() * 1.5)) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    R = Path(__file__).resolve().parents[1]
    assert all(len(q) == BARS for q in (SONG, DOWN, UP, STR, PULSE, BASS)), [len(q) for q in (SONG, DOWN, UP, STR, PULSE, BASS)]
    x = bed(json.loads((R / "renders/cache/scene.json").read_text())["duration"]); sf.write(R / "audio/music_preview.wav", x, SR)
    print("  music:", x.shape, "peak", round(float(np.abs(x).max()), 3), "rms by 4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 8)), "seam", float(np.abs(x[0] - x[-1]).max()), "largest step", float(np.abs(np.diff(x, axis=0)).max()))
