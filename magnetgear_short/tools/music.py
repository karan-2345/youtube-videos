"""
tools/music.py -- a generated music bed (no samples, no licences) for the magnetic gear Short, in E major and C sharp minor.
The tune is the machine. Two glass voices, one left and one right, share a line without ever sounding together: two wheels that
never touch. While the film shows teeth they strike at the same moment, in steel, and it grates. One wheel inside the other: both
voices in unison. The same speed: they are stuck on one figure. The forces cancel: one climbs while the other falls, and the bed
runs out of breath. The ring of steel is a single marimba note that never moves; and when it works, the inside plays eleven
notes to every two of the horn, which is the gear's own ratio, 5.5 to 1.

36 bars over the film (~120 bpm), so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 36, 0.02
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the line the two voices share (eighths), short-string voicing
CH = {
    "E":   ("E2", ["G#3", "B3", "E4"], ["E4", "B4", "G#4", "E5", "B4", "F#5", "G#4", "E5"], ["G#3", "B3", "E4"]),
    "B":   ("B1", ["F#3", "B3", "D#4"], ["D#4", "B4", "F#4", "D#5", "B4", "F#5", "F#4", "D#5"], ["F#3", "B3", "D#4"]),
    "C#m": ("C#2", ["G#3", "C#4", "E4"], ["C#4", "G#4", "E4", "C#5", "G#4", "D#5", "E4", "C#5"], ["G#3", "C#4", "E4"]),
    "A":   ("A1", ["A3", "C#4", "E4"], ["C#4", "A4", "E4", "C#5", "A4", "E5", "E4", "B4"], ["A3", "C#4", "E4"]),
    "F#m": ("F#1", ["A3", "C#4", "F#4"], ["C#4", "A4", "F#4", "C#5", "A4", "E5", "F#4", "C#5"], ["A3", "C#4", "F#4"]),
    "G#":  ("G#1", ["B#3", "D#4", "G#4"], ["D#4", "B#4", "G#4", "D#5", "B#4", "F#5", "G#4", "D#5"], ["B#3", "D#4", "G#4"]),
    "A9":  ("A1", ["B3", "C#4", "E4"], ["C#4", "B4", "E4", "C#5", "A4", "E5", "B4", "F#5"], ["B3", "C#4", "E4"]),
}
NOTE["B#"] = NOTE["C"] * 2
#  bar = 2.0 s   hook        teeth              swap, magnets       weak      inside    same            big, small, cancel          steel, the field guided         hop, ratio, strong          slip and home
SONG = ("E B  C#m C#m G# C#m  A B E B  F#m G#  A B  C#m C#m G#  F#m C#m A G# G#  A9 E B C#m A9 B  E B C#m A B E  F#m B").split()
# how the voices move: x = never together (the hook), c = clash (teeth), u = unison, k = stuck on one figure, m = mirror (they cancel),
# o = almost nothing, g = growing back over the still note, r = eleven to two
MOVE = "x x c c c c x x x x o o u u k k k m m m m o g g g g g g r r r r r r s x".split()
#        0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35
BASS = [.9, .9, .6, .8, .9, .9, .8, .9, 1, 1, .5, .5, 1, 1, .8, .8, .8, .5, .6, .7, .5, 0, .5, .6, .7, .7, .8, .9, .6, .8, 1, 1, .9, .8, .7, .9]
STR =  [.7, .7, .3, .6, .8, .9, .3, .6, .8, .9, 0, .2, .9, 1, .5, .6, .7, .2, .4, .6, .3, 0, 0, .2, .4, .5, .6, .7, .3, .6, .9, 1, .8, .7, .6, .7]
KICK = [.8, .8, 0, .6, .8, .9, .4, .7, .9, .9, 0, 0, 1, 1, .7, .7, .8, 0, .4, .6, .2, 0, 0, .3, .5, .5, .6, .7, .2, .5, 1, 1, .9, .8, .4, .8]
TICK = [.7, .7, .9, 1, 1, 1, .4, .5, .6, .6, .3, .3, .6, .7, .9, .9, .9, .3, .4, .5, .3, .15, .3, .4, .5, .5, .6, .6, .3, .5, .8, .9, .7, .6, .5, .7]
PAD =  [.8, .8, .8, .8, .9, .9, .9, .8, .8, .8, 1, 1, .8, .8, .8, .8, .9, .9, .9, 1, 1, .8, .9, .9, .9, .9, .9, .9, 1, 1, .9, .9, .9, .9, 1, .8]
STILL = [0] * 21 + [0, .5, .6, .7, .8, .8, .9, .9, 1, 1, .9, .7, 0, 0, 0]          # the steel: one marimba note that never moves
# the horn: (note, start, length) in eighths
HORN = {
    0: [("B3", 0, 4), ("E4", 4, 4)], 1: [("F#4", 0, 6), ("D#4", 6, 2)], 6: [("E4", 0, 4), ("C#4", 4, 4)], 7: [("D#4", 0, 4), ("F#4", 4, 4)], 8: [("G#4", 0, 6), ("F#4", 6, 2)], 9: [("D#4", 0, 8)],
    12: [("C#4", 0, 4), ("E4", 4, 4)], 13: [("F#4", 0, 8)], 23: [("G#3", 0, 8)], 24: [("B3", 0, 4), ("D#4", 4, 4)], 25: [("E4", 0, 8)], 26: [("C#4", 0, 4), ("E4", 4, 4)], 27: [("F#4", 0, 8)],
    28: [("E4", 0, 4), ("B3", 4, 4)], 29: [("D#4", 0, 4), ("F#4", 4, 4)], 30: [("G#4", 0, 4), ("E4", 4, 4)], 31: [("A4", 0, 4), ("C#4", 4, 4)], 32: [("B4", 0, 4), ("F#4", 4, 4)], 33: [("G#4", 0, 8)],
    35: [("D#4", 0, 4), ("F#4", 4, 4)],
}


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _bp(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], btype="band", fs=SR, output="sos"), x)


def _n(x):
    return x / (np.abs(x).max() + 1e-9)


def _t(dur):
    return np.arange(int(dur * SR)) / SR


def _glass(f, dur=1.3):
    """The magnet voice: a struck glass rod, soft in front, with a slow shiver."""
    t = _t(dur)
    x = np.sin(2 * np.pi * f * t + 0.9 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.10)) * np.exp(-t / 0.42)
    x += 0.22 * np.sin(2 * np.pi * f * 4.02 * t) * np.exp(-t / 0.07) + 0.10 * np.sin(2 * np.pi * f * 6.8 * t) * np.exp(-t / 0.025)
    return _n(x * (1 + 0.05 * np.sin(2 * np.pi * 5.5 * t)) * np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.08))


def _steel(f, dur=0.5):
    """The tooth voice: a short steel bar, hit hard."""
    t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * r * t) * g * np.exp(-t / d) for r, g, d in ((1, 1, 0.12), (2.76, 0.6, 0.06), (5.40, 0.4, 0.03), (8.93, 0.25, 0.015)))
    return _n((x + _bp(np.random.default_rng(int(f)).normal(0, 1, len(t)), 2000, 9000) * np.exp(-t / 0.003) * 0.5) * np.minimum(1, t / 0.0006) * np.minimum(1, (dur - t) / 0.05))


def _bass(f, dur):
    """A round electric bass."""
    t = _t(dur)
    x = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.5) + 0.22 * np.sin(6 * np.pi * f * t) * np.exp(-t / 0.22) + 0.12 * np.sin(10 * np.pi * f * t) * np.exp(-t / 0.08)
    return _n(np.tanh(1.3 * x * np.exp(-t / (0.8 * dur))) * np.minimum(1, t / 0.005) * np.minimum(1, (dur - t) / 0.05))


def _section(f, dur, seed):
    rng = np.random.default_rng(seed)
    t = _t(dur)
    x = sum(2 * ((f * 2 ** (d / 12) * t + rng.uniform()) % 1) - 1 for d in (-0.09, -0.03, 0.04, 0.10))
    x = _lp(x, 2300) * 0.7 + _lp(x, 800) * 0.6 + _bp(rng.normal(0, 1, len(t)), 1500, 5000) * np.exp(-t / 0.02) * 0.4
    return _n(x * np.minimum(1, t / 0.014) * np.exp(-t / (0.32 * dur)) * np.minimum(1, (dur - t) / 0.03))


def _pad(freqs, dur, rng):
    t = _t(dur)
    x = np.zeros((len(t), 2))
    for f in freqs:
        for det, pan in ((-0.07, 0.15), (0.0, 0.5), (0.08, 0.85)):
            saw = 2 * ((f * 2 ** (det / 12) * t + rng.uniform()) % 1) - 1
            x[:, 0] += saw * (1 - pan)
            x[:, 1] += saw * pan
    return _n(_lp(x, 1050) * (np.minimum(1, t / 0.7) * np.minimum(1, (dur - t) / 0.7))[:, None])


def _horn(f, dur):
    """A soft French horn, the slow outer wheel."""
    t = _t(dur)
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.0025 * np.sin(2 * np.pi * 4.6 * t) * np.clip((t - 0.4) / 0.4, 0, 1))) / SR
    env = np.minimum(1, t / 0.09) * np.minimum(1, (dur - t) / 0.12) * (0.8 + 0.2 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    return _n(sum(np.sin(k * ph) * g * env ** (0.7 + 0.35 * k) for k, g in ((1, 1), (2, 0.62), (3, 0.36), (4, 0.18), (5, 0.10), (6, 0.05))))


def _marimba(f):
    t = _t(0.7)
    return _n(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.17) + 0.35 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.05) + 0.12 * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t / 0.018)) * np.minimum(1, t / 0.002)


def _tick(f, d=0.016):
    t = _t(0.12)
    return _n(np.sin(2 * np.pi * f * t) * np.exp(-t / d) + _bp(np.random.default_rng(int(f)).normal(0, 1, len(t)), 3000, 11000) * np.exp(-t / 0.003) * 0.6)


def _kick():
    t = _t(0.4)
    return np.sin(2 * np.pi * np.cumsum(47 + 72 * np.exp(-t / 0.022)) / SR) * np.exp(-t / 0.15) * np.minimum(1, t / 0.002)


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    bar = total_s / BARS
    e = bar / 8
    m = int(round(total_s * SR))
    n = m + 6 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    C: dict = {}

    def get(key, fn):
        if key not in C:
            C[key] = fn()
        return C[key]

    def put(x, t0, g, pan=0.5, send=0.25):
        i = int(round((t0 % total_s) * SR))
        x = x[: n - i]
        st = x if x.ndim == 2 else np.stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)], 1) * 2 ** 0.5
        dry[i:i + len(x)] += st * g
        wet[i:i + len(x)] += st * g * send

    hum = lambda: rng.normal(0, 0.002)
    glass = lambda nm, t, g, pan, send=0.4: put(get(("g", nm), lambda: _glass(hz(nm))), t + hum(), g, pan, send)
    steel = lambda nm, t, g, pan: put(get(("st", nm), lambda: _steel(hz(nm))), t + hum(), g, pan, 0.2)
    up = lambda nm: nm[:-1] + str(int(nm[-1]) + 1)
    assert all(len(x) == BARS for x in (SONG, MOVE, BASS, STR, KICK, TICK, PAD, STILL)), [len(x) for x in (SONG, MOVE, BASS, STR, KICK, TICK, PAD, STILL)]
    for b in range(BARS):
        t0 = T0 + b * bar
        name, mv = SONG[b], MOVE[b]
        root, pad, line, voi = CH[name]
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.8, np.random.default_rng(len(name)))), t0 - 0.35, 0.135 * PAD[b], send=0.5)
        if mv == "x":                                           # left, right, left, right: never at the same time
            for k in range(8):
                glass(line[k], t0 + k * e, 0.150 if k % 4 == 0 else 0.115, 0.14 if k % 2 == 0 else 0.86)
        elif mv == "c":                                         # teeth: both at once, a semitone or a second apart, in steel
            for k in range(8):
                steel(line[k], t0 + k * e, 0.080 if k % 2 == 0 else 0.055, 0.32)
                if k % 2 == 0 or b > 3:
                    steel(line[(k + 3) % 8], t0 + k * e + 0.012, 0.055, 0.68)
        elif mv == "u":                                         # one inside the other: unison, two octaves
            for k in range(8):
                glass(line[k], t0 + k * e, 0.135, 0.42)
                glass(up(line[k]), t0 + k * e, 0.070, 0.58)
        elif mv == "k":                                         # locked: three notes, over and over
            for k in range(8):
                nm = line[(0, 3, 1)[k % 3]]
                glass(nm, t0 + k * e, 0.120, 0.45, 0.25)
                steel(nm, t0 + k * e, 0.028, 0.55)
        elif mv == "m":                                         # one climbs while the other falls
            order = sorted(set(line), key=hz)
            for k in range(8):
                q = k % len(order)
                g = 0.115 * (1 - 0.35 * (b - 17) / 3)
                glass(order[q], t0 + k * e, g, 0.14)
                glass(order[-1 - q], t0 + k * e, g, 0.86)
        elif mv == "o":
            for k in (0, 3, 6):
                glass(line[k], t0 + k * e, 0.095, 0.3 + 0.07 * k, 0.6)
        elif mv == "g":                                         # they find their places again
            for k in range(8):
                if k % 2 == 0 or b >= 24:
                    glass(line[k], t0 + k * e, 0.085 + 0.008 * (b - 22), 0.14 if k % 2 == 0 else 0.86)
        elif mv == "r":                                         # eleven inside for every two outside
            sc = sorted({*line, *(up(x) for x in line)}, key=hz)
            for k in range(11):
                q = k if k < 8 else 15 - k
                glass(sc[(2 + q) % len(sc)], t0 + k * bar / 11, 0.125 if k in (0, 6) else 0.082, 0.20 + 0.055 * k, 0.45)
        elif mv == "s":                                         # it slips: the figure stumbles, and catches on the last beat
            for k, q in ((0, 0), (0.7, 1), (1.3, 2), (2.6, 3), (3.2, 2), (4.6, 1), (6, 4), (7, 5)):
                glass(line[q], t0 + k * e, 0.11, 0.3 + 0.05 * k, 0.5)
        f = hz(root) * (2 if hz(root) < 41 else 1)
        if BASS[b]:
            for k, ff, g in ((0, f, 1), (3, f, 0.5), (4, f * 2 if f < 60 else f, 0.7), (6, f * 1.5, 0.5)):
                if (BASS[b] < 0.65 or mv in "ko") and k in (3, 6):
                    continue
                put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.85)), t0 + k * e, 0.26 * g * BASS[b], 0.5, 0.06)
        if STR[b]:
            for k, g in ((0, 1), (2, 0.5), (3, 0.8), (5, 0.5), (6, 0.8)) if mv not in "k" else ((0, 1), (3, 1), (6, 1)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.26, int(hz(v)))), t0 + k * e + hum(), 0.050 * g * STR[b], 0.60 + 0.1 * j, 0.35)
        for k in range(16):
            g = (0.052 if k % 4 == 0 else 0.036 if k % 4 == 2 else 0.015) * TICK[b]
            put(get(("w", k % 8 == 4), lambda: _tick(2350 if k % 8 == 4 else 3130)), t0 + k * e / 2, g, 0.70 if k % 2 else 0.34, 0.2)
        if STILL[b]:
            for k in (0, 1, 3, 4, 6, 7):
                put(get("still", lambda: _marimba(hz("B4"))), t0 + k * e + hum(), (0.085 if k in (0, 4) else 0.055) * STILL[b], 0.5, 0.25)
        if KICK[b]:
            for k, g in ((0, 1), (4, 0.9), (7, 0.35 if b % 2 else 0)):
                if g:
                    put(get("kick", _kick), t0 + k * e, 0.27 * g * KICK[b], 0.5, 0.05)
        for nm, st, ln in HORN.get(b, []):
            put(get(("h", nm, ln), lambda: _horn(hz(nm), ln * e * 1.04)), t0 + st * e, 0.105, 0.55, 0.6)
    ir_n = int(1.8 * SR)                                        # a quiet hall
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.42 * SR))
        ir = _lp(ir, 5200) - _lp(ir, 220)
        ir /= np.sqrt((ir ** 2).sum())
        dry[:, c] += oaconvolve(wet[:, c], ir)[:n]
    out = _lp(dry, 12000)
    head = out[:m].copy()
    tail = out[m:]                                              # what rings past the end runs on into the start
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
