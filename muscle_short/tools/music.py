"""
tools/music.py -- a generated music bed (no samples, no licences) for the artificial muscle Short: F major, about 125 to the minute.

The lead is a small reed organ, an instrument that is itself blown by a bellows: its chords swell and sink once a bar like something that breathes. Two marimbas
play against each other like the two families of threads, one line always climbs while the other falls, and they only weave together from the bar in which the
sleeve is woven (bar 11 on; before that they take turns). Once the joint has its second muscle, clarinet and cello become that pair: while one plays, the other
rests, and in the last phrase, with a muscle on every joint, they sound together.

36 bars of four (1.93 s each); the last bar is a C that falls into the first bar's F, so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS = 36
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1].replace("Bb", "A#")] * 2 ** (int(name[-1]) - 4)


# bass, organ voicing, the marimba that climbs (8 eighths), the one that falls, pizzicato
CH = {
    "F":  ("F2",  ["A3", "C4", "F4"],  "F4 A4 C5 F5 A4 C5 F5 A5", "A5 F5 C5 A4 F5 C5 A4 F4", ["A3", "C4", "F4"]),
    "C":  ("E2",  ["G3", "C4", "E4"],  "E4 G4 C5 E5 G4 C5 E5 G5", "G5 E5 C5 G4 E5 C5 G4 E4", ["G3", "C4", "E4"]),
    "C2": ("C2",  ["Bb3", "C4", "E4"], "C4 E4 G4 Bb4 E4 G4 Bb4 C5", "C6 Bb5 G5 E5 Bb5 G5 E5 C5", ["G3", "Bb3", "E4"]),
    "Dm": ("D2",  ["A3", "D4", "F4"],  "D4 F4 A4 D5 F4 A4 D5 F5", "F5 D5 A4 F4 D5 A4 F4 D4", ["A3", "D4", "F4"]),
    "Bb": ("Bb1", ["Bb3", "D4", "F4"], "Bb3 D4 F4 Bb4 D4 F4 Bb4 D5", "F5 D5 Bb4 F4 D5 Bb4 F4 D4", ["Bb3", "D4", "F4"]),
    "Gm": ("G2",  ["Bb3", "D4", "G4"], "G4 Bb4 D5 G5 Bb4 D5 G5 Bb5", "Bb5 G5 D5 Bb4 G5 D5 Bb4 G4", ["Bb3", "D4", "G4"]),
    "Am": ("A2",  ["A3", "C4", "E4"],  "A4 C5 E5 A5 C5 E5 A5 C6", "A5 E5 C5 A4 E5 C5 A4 E4", ["A3", "C4", "E4"]),
}
#       hook         | motors, stiff, ours | the bare tube   | the sleeve      | the threads swing | all together  | arm, limp, push  | the pair       | the whole arm
SONG = ("F C Dm Bb     Dm Am Bb C2           Gm Dm Gm C2       F C Dm Bb         Bb F Gm C2          F C Dm Bb       Bb F Gm C2         F C Dm Bb        Bb F Gm C2").split()
#        0 1 2  3      4  5  6  7            8  9  10 11       12 13 14 15       16 17 18 19         20 21 22 23     24 25 26 27        28 29 30 31      32 33 34 35
ORG =   [1, 1, 1, 1,   .6, .6, .8, .9,       .7, .7, .8, .9,   .6, .7, .8, .8,   .6, .7, .9, 1,      1, 1, 1, .9,    .7, .9, .7, .8,    .8, .9, .9, 1,   .9, 1, 1, 1]
UP =    [.9, .9, .9, .9, .7, .7, .6, .8,     .5, .5, .5, .7,   .9, .9, 1, 1,     .7, .8, .9, 1,      1, 1, 1, .9,    .7, .8, .5, .6,    .9, .9, .9, 1,   .9, 1, 1, 1]
DOWN =  [.7, .7, .7, .8, 0, 0, 0, 0,         0, 0, 0, .5,      .9, .9, 1, 1,     .6, .8, .9, 1,      1, 1, 1, .9,    .5, .7, 0, 0,      .8, .9, .9, 1,   .8, .9, 1, .9]
SPARSE = {4, 5, 8, 9, 10, 26, 27}                                                # the climbing marimba plays every other eighth
BASS =  [1, 1, 1, 1,   .8, .8, .9, 1,        .7, .7, .8, .9,   .9, .9, 1, 1,     .8, .9, .9, 1,      1, 1, 1, 1,     .9, 1, .6, .7,     1, 1, 1, 1,      .9, 1, 1, 1]
PIZZ =  [.8, .8, .8, .8, .7, .7, .5, .6,     0, .4, .5, .7,    .7, .8, .9, 1,    .5, .6, .8, .9,     1, 1, 1, .9,    .8, .9, 0, .4,     .8, .9, .9, 1,   .9, 1, 1, .9]
WOOD =  [.8, .8, .8, .8, .6, .6, .4, .5,     .3, .3, .4, .6,   .8, .8, .9, .9,   .5, .6, .7, .8,     1, 1, 1, .9,    .7, .8, .4, .5,    .9, .9, .9, 1,   .8, .9, 1, .9]
TUNE = [   # (bar, who, [(note, start, length in eighths)])
    (0, "clarinet", [("C5", 0, 3), ("A4", 3, 1), ("F4", 4, 4)]), (1, "clarinet", [("G4", 0, 3), ("C5", 3, 1), ("E5", 4, 4)]), (2, "clarinet", [("D5", 0, 3), ("A4", 3, 1), ("F4", 4, 3)]),
    (6, "cello", [("D3", 0, 4), ("F3", 4, 4)]), (7, "cello", [("E3", 0, 4), ("C3", 4, 4)]), (8, "cello", [("D3", 0, 7)]), (10, "cello", [("Bb2", 0, 4), ("D3", 4, 3)]),
    (14, "clarinet", [("A4", 0, 3), ("D5", 3, 1), ("F5", 4, 4)]), (15, "clarinet", [("D5", 0, 6)]),
    (18, "cello", [("G3", 0, 4), ("Bb3", 4, 4)]), (19, "cello", [("C4", 0, 7)]),
    (20, "clarinet", [("C5", 0, 3), ("A4", 3, 1), ("F4", 4, 4)]), (21, "clarinet", [("G4", 0, 3), ("C5", 3, 1), ("E5", 4, 4)]), (22, "clarinet", [("F5", 0, 3), ("E5", 3, 1), ("D5", 4, 4)]), (23, "clarinet", [("Bb4", 0, 6)]),
    (28, "clarinet", [("C5", 0, 2), ("A4", 2, 2)]), (28, "cello", [("F3", 4, 2), ("A3", 6, 2)]), (29, "clarinet", [("G4", 0, 2), ("C5", 2, 2)]), (29, "cello", [("E3", 4, 2), ("G3", 6, 2)]),
    (30, "clarinet", [("D5", 0, 2), ("F5", 2, 2)]), (30, "cello", [("D3", 4, 2), ("A3", 6, 2)]), (31, "clarinet", [("F5", 0, 2), ("D5", 2, 2)]), (31, "cello", [("Bb3", 4, 2), ("F3", 6, 2)]),
    (32, "clarinet", [("D5", 0, 3), ("F5", 3, 1), ("Bb4", 4, 4)]), (32, "cello", [("Bb2", 0, 4), ("D3", 4, 4)]), (33, "clarinet", [("C5", 0, 3), ("F5", 3, 1), ("A5", 4, 4)]), (33, "cello", [("A2", 0, 4), ("C3", 4, 4)]),
    (34, "clarinet", [("G5", 0, 3), ("D5", 3, 1), ("Bb4", 4, 4)]), (34, "cello", [("G2", 0, 4), ("Bb2", 4, 4)]), (35, "clarinet", [("C5", 0, 4), ("E5", 4, 3)]), (35, "cello", [("C3", 0, 7)]),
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


def _organ(freqs, dur, rng):
    """Free reeds on a bellows: two ranks a hair apart, hollow in the middle, loudness that swells and sinks once; the reeds brighten as the air presses."""
    n = int(dur * SR); t = np.arange(n) / SR; b = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.4; y = np.zeros((n, 2)); lo, hi = np.zeros((n, 2)), np.zeros((n, 2))
    for f in freqs:
        for det, pan in ((-0.045, 0.32), (0.05, 0.68)):
            ph = (f * 2 ** (det / 12) * t + rng.uniform()) % 1; w = np.where(ph < 0.36, 1.0, -0.5625); w = sosfilt(butter(2, 5200, btype="low", fs=SR, output="sos"), w)
            for c, g in ((0, 1 - pan), (1, pan)):
                lo[:, c] += w * g
    hi = _lp(lo, 2300) - _lp(lo, 700); lo = _lp(lo, 900); lo -= _lp(lo, 130); y = lo * b[:, None] ** 0.8 + 0.8 * hi * b[:, None] ** 2
    air = _bp(rng.normal(0, 1, n), 1400, 4200) * 0.02 * b; y += air[:, None] * np.abs(y).max()
    return _n(y)


def _pizz(f, dur=0.5):
    """Three strings plucked together."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * 2 ** (d / 1200) * t) / k ** 1.3 * np.exp(-t * (9 + 6 * k)) for k in range(1, 7) for d in (-5, 1, 6))
    return _n(x * np.minimum(1, t / 0.002) + 0.3 * _bp(np.random.default_rng(int(f) + 1).normal(0, 1, n), 400, 2500) * np.exp(-t / 0.006))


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
        t0 = b * bar; name = SONG[b]; root, voi, up, down, piz = CH[name]; up, down = up.split(), down.split()
        put(get(("o", name), lambda: _organ([hz(x) for x in voi], bar * 1.18, np.random.default_rng(3))), t0 - 0.09 * bar, 0.15 * ORG[b], send=0.35)
        for k in range(8):                                      # the two families of threads: one climbs, the other falls
            if not (b in SPARSE and k % 2):
                put(get(("m", up[k]), lambda: _marimba(hz(up[k]))), t0 + k * e + hum(), (0.150 if k % 4 == 0 else 0.105) * UP[b], 0.30, 0.25)
            if DOWN[b]:
                put(get(("m", down[k]), lambda: _marimba(hz(down[k]))), t0 + (k + 0.5) * e + hum(), (0.085 if k % 4 == 2 else 0.062) * DOWN[b], 0.72, 0.35)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (3, f, 0.55), (4, f * (1.5 if f > 62 else 2), 0.8), (7, f, 0.45)):
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.9)), t0 + k * e + (0.0), 0.26 * g * BASS[b], 0.5, 0.06)
        for k, g in ((2, 1), (6, 1), (5, 0.5)):
            for j, v in enumerate(piz):
                if PIZZ[b]:
                    put(get(("p", v), lambda: _pizz(hz(v))), t0 + k * e + hum(), 0.052 * g * PIZZ[b], 0.40 + 0.12 * j, 0.35)
        for k in range(8):
            put(get(("w", k % 4 == 2), lambda: _wood(1180 if k % 4 == 2 else 1620, 0.018)), t0 + k * e, (0.050 if k % 4 == 2 else 0.020) * WOOD[b], 0.36 if k % 2 else 0.60, 0.22)
        for k in (2, 6):
            put(get("brush", _brush), t0 + k * e, 0.055 * WOOD[b], 0.46, 0.3)
    VOL, PAN = {"clarinet": 0.100, "cello": 0.155}, {"clarinet": 0.38, "cello": 0.60}
    for b, who, L in TUNE:
        for nm, st, ln in L:
            put(get((who, nm, ln), lambda: _wind(hz(nm), ln * e * 1.05, who)), b * bar + st * e, VOL[who], PAN[who], 0.55)
    ir_n = int(2.0 * SR)                                        # a workshop with a high roof
    for c in range(2):
        ir = np.random.default_rng(70 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.45 * SR))
        ir = _lp(ir, 5200) - _lp(ir, 220); ir /= np.sqrt((ir ** 2).sum())
        dry[:, c] += oaconvolve(wet[:, c], ir)[:n]
    out = _lp(dry, 11000); head = out[:m].copy(); tail = out[m:]  # what rings past the end runs on into the start
    head[: len(tail)] += tail
    return (_n(np.tanh(head / np.abs(head).max() * 1.5)) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    R = Path(__file__).resolve().parents[1]
    x = bed(json.loads((R / "renders/cache/scene.json").read_text())["duration"]); sf.write(R / "audio/music_preview.wav", x, SR)
    print("  music:", x.shape, "peak", round(float(np.abs(x).max()), 3), "rms by 4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 9)), "seam", float(np.abs(x[0] - x[-1]).max()), "largest step", float(np.abs(np.diff(x, axis=0)).max()))
