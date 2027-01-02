"""
tools/music.py -- a generated music bed (no samples, no licences) for the spiral pump Short: a slow 6/8 that turns like the wheel, in D major.

A harp runs up and down six notes a bar, round and round, and the film's loops are voices: the first problem has the harp alone, each
loop of pipe that is wound on adds another harp (bars 20, 21, 22), and once the water climbs, the clarinet's tune, the flute's tune and the
cello all sound together, because they are written over the same four chords. The problems lean on B minor and E minor; the fixes
come home to D. No drums to speak of: the pump has no bang, and neither has its music.

40 bars over the film (1.72 s each); the last bar is an A that falls into the first bar's D, so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 40, 0.0
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the harp's turn (six eighths), the second harp's turn (an answer, a sixteenth later), short strings
CH = {
    "D":  ("D2",  ["A3", "D4", "F#4"], ["D4", "A4", "D5", "F#5", "D5", "A4"], ["F#5", "A5", "D6", "A5", "F#5", "D5"], ["A3", "D4", "F#4"]),
    "A":  ("C#2", ["A3", "C#4", "E4"], ["C#4", "A4", "C#5", "E5", "C#5", "A4"], ["E5", "A5", "C#6", "A5", "E5", "C#5"], ["A3", "C#4", "E4"]),
    "A2": ("A2",  ["A3", "C#4", "E4"], ["A3", "E4", "A4", "C#5", "A4", "E4"], ["C#5", "E5", "A5", "E5", "C#5", "A4"], ["A3", "C#4", "E4"]),
    "Bm": ("B2",  ["B3", "D4", "F#4"], ["B3", "F#4", "B4", "D5", "B4", "F#4"], ["D5", "F#5", "B5", "F#5", "D5", "B4"], ["B3", "D4", "F#4"]),
    "G":  ("G2",  ["B3", "D4", "G4"], ["G3", "D4", "G4", "B4", "G4", "D4"], ["B4", "D5", "G5", "D5", "B4", "G4"], ["B3", "D4", "G4"]),
    "Em": ("E2",  ["B3", "E4", "G4"], ["E4", "B4", "E5", "G5", "E5", "B4"], ["G4", "B4", "E5", "B4", "G4", "E4"], ["B3", "E4", "G4"]),
    "F#m": ("F#2", ["A3", "C#4", "F#4"], ["F#4", "A4", "C#5", "F#5", "C#5", "A4"], ["C#5", "F#5", "A5", "F#5", "C#5", "A4"], ["A3", "C#4", "F#4"]),
}
#       hook            | buckets    | 1746, the pipe, the mouth       | the hill pushes  | more loops   | the squeeze  | the twist      | bubbles      | the stream fills it
SONG = ("D A Bm G  A2  Bm Em A2  D A Bm G  D F#m G A2  Bm Em G A2  D A Bm G  Em Bm G A2  Bm F#m G A2  D A Bm G  G D Em A2").split()
#        0  1  2  3   4  5  6  7   8  9 10 11  12 13 14 15  16 17 18 19  20 21 22 23  24 25 26 27  28 29 30 31  32 33 34 35  36 37 38 39
HARP =  [1, 1, 1, 1,  1, .6, .6, .7, .9, .9, .9, 1, .9, .9, .9, 1, .6, .6, .7, .8, 1, 1, 1, 1, .7, .7, .9, 1, .6, .6, .9, 1, 1, 1, 1, 1, 1, 1, 1, 1]
HARP2 = [.7, .7, .8, .8, .8, 0, 0, 0, 0, 0, 0, .5, .5, .5, .5, .5, 0, 0, 0, 0, 0, .8, .8, 1, .4, .4, .7, .8, 0, 0, .6, .8, .8, .9, 1, 1, .9, .9, .8, .8]
HARP3 = [.5, .5, .6, .6, .6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .8, 1, 0, 0, .5, .8, 0, 0, 0, .5, .6, .8, 1, .9, .7, .7, .6, .5]
SPARSE = {5, 6, 16, 17, 24, 28, 29}                                                      # the harp plays every other eighth
BASS =  [1, 1, 1, 1, 1, .7, .7, .8, .8, .8, .9, .9, .8, .8, .9, .9, .8, .8, .8, .9, .7, .8, .9, 1, .8, .8, .9, 1, .8, .8, .8, .9, 1, 1, 1, 1, 1, 1, 1, 1]
PAD =   [.8, .8, .8, .8, .8, .7, .7, .7, .5, .5, .6, .6, .6, .6, .7, .7, .9, .9, .9, 1, .6, .7, .8, .9, .9, .9, .8, .9, 1, 1, .8, .8, .8, .9, 1, 1, .8, .8, .8, .8]
STRG =  [.7, .7, .7, .7, .8, 0, .4, .6, .5, .5, .6, .7, .5, .5, .6, .7, 0, .4, .5, .6, .5, .6, .8, 1, .4, .5, .7, .9, .5, .6, .5, .7, .7, .8, 1, 1, .8, .8, .8, .7]
WOOD =  [.8, .8, .8, .8, .8, .5, .5, .5, .4, .5, .6, .7, .6, .6, .7, .7, .3, .3, .4, .4, .6, .7, .8, 1, .6, .6, .8, .9, .5, .6, .7, .8, .7, .8, 1, 1, .9, .9, .9, .8]
# the three tunes over D A Bm G: (note, start, length) in eighths
TUNE = {
    "clarinet": [[("F#4", 0, 3), ("A4", 3, 2), ("D5", 5, 1)], [("C#5", 0, 3), ("E5", 3, 2), ("C#5", 5, 1)], [("B4", 0, 3), ("D5", 3, 2), ("F#5", 5, 1)], [("D5", 0, 4), ("B4", 4, 2)]],
    "flute": [[("A5", 0, 2), ("F#5", 2, 1), ("D5", 3, 3)], [("E5", 0, 2), ("A5", 2, 1), ("C#6", 3, 3)], [("B5", 0, 2), ("F#5", 2, 1), ("D5", 3, 3)], [("G5", 0, 2), ("A5", 2, 1), ("B5", 3, 3)]],
    "cello": [[("D3", 0, 5), ("E3", 5, 1)], [("E3", 0, 3), ("C#3", 3, 3)], [("D3", 0, 5), ("C#3", 5, 1)], [("B2", 0, 3), ("D3", 3, 3)]],
}
PLAY = {("clarinet", 0): .9, ("cello", 0): .7, ("clarinet", 8): 1, ("cello", 20): .9, ("clarinet", 20): .7, ("cello", 32): .9, ("clarinet", 32): .9, ("flute", 32): .9}
EXTRA = {   # bar: (who, note, start, length)
    4: [("clarinet", "C#5", 0, 3), ("clarinet", "A4", 3, 3)], 6: [("cello", "G3", 0, 3), ("cello", "E3", 3, 3)], 7: [("cello", "E3", 0, 5)],
    14: [("clarinet", "B4", 0, 3), ("clarinet", "G4", 3, 3)], 15: [("clarinet", "A4", 0, 5)],
    16: [("cello", "D3", 0, 5), ("cello", "C#3", 5, 1)], 17: [("cello", "B2", 0, 6)], 18: [("cello", "D3", 0, 3), ("cello", "G3", 3, 3)], 19: [("cello", "A3", 0, 3), ("cello", "E3", 3, 2)],
    26: [("flute", "G5", 0, 3), ("flute", "B5", 3, 3)], 27: [("flute", "A5", 0, 3), ("flute", "C#6", 3, 2)],
    28: [("cello", "D3", 0, 3), ("cello", "F#3", 3, 3)], 29: [("cello", "C#3", 0, 6)], 30: [("clarinet", "D5", 0, 3), ("clarinet", "B4", 3, 3)], 31: [("clarinet", "C#5", 0, 5)],
    36: [("clarinet", "B4", 0, 3), ("clarinet", "D5", 3, 3)], 37: [("clarinet", "A4", 0, 3), ("clarinet", "F#4", 3, 3)], 38: [("clarinet", "G4", 0, 3), ("clarinet", "B4", 3, 3)], 39: [("clarinet", "A4", 0, 3), ("clarinet", "E4", 3, 3)],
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


def _harp(f, dur=2.2):
    """A gut string plucked near its middle: round, few overtones, a soft wooden body."""
    x = _string(f, dur, 3200, 0.9988 if f < 500 else 0.9975, int(f * 5)); t = np.arange(len(x)) / SR
    x = _n(_lp(x, min(9000, 9 * f))) + 0.4 * _n(_bp(x, 160, 620)) + 0.35 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55)
    return _n(x * np.minimum(1, t / 0.0025) * np.exp(-t / 1.1) * np.minimum(1, (dur - t) / 0.2))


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


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    bar = total_s / BARS; e = bar / 6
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
    PAN = {"clarinet": 0.40, "flute": 0.62, "cello": 0.55}; VOL = {"clarinet": 0.105, "flute": 0.075, "cello": 0.15}
    for b in range(BARS):
        t0 = T0 + b * bar
        name = SONG[b]; root, pad, arp, ans, voi = CH[name]
        put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.8, np.random.default_rng(len(name)))), t0 - 0.4, 0.105 * PAD[b], send=0.5)
        for k in range(6):                                      # the wheel turns: a harp up and down, a second one that answers, a third on top
            if not (b in SPARSE and k % 2):
                put(get(("h", arp[k]), lambda: _harp(hz(arp[k]))), t0 + k * e + hum(), (0.17 if k == 0 else 0.13 if k == 3 else 0.105) * HARP[b], 0.30 + 0.05 * k, 0.4)
            if HARP2[b]:
                put(get(("h", ans[k]), lambda: _harp(hz(ans[k]))), t0 + (k + 0.5) * e + hum(), 0.062 * HARP2[b], 0.74 - 0.05 * k, 0.5)
            if HARP3[b] and k % 2 == 0:
                q = ans[(k + 2) % 6]; q = q[:-1] + str(min(6, int(q[-1]) + 1)); put(get(("h", q), lambda: _harp(hz(q), 1.6)), t0 + k * e + hum(), 0.045 * HARP3[b], 0.5 + 0.18 * (k - 2) / 2, 0.6)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (3, f * (2 if f < 75 else 1.5), 0.7)):
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 1.0)), t0 + k * e, 0.25 * g * BASS[b], 0.5, 0.08)
        if STRG[b]:
            for k, g in ((2, 0.8), (5, 0.8)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.26, int(hz(v)))), t0 + k * e + hum(), 0.034 * g * STRG[b], 0.62 + 0.1 * j, 0.45)
        for k in range(6):                                      # a wooden tick on the wheel's paddles, a brush between
            put(get(("w", k == 3), lambda: _wood(980 if k == 3 else 1340, 0.022)), t0 + k * e, (0.050 if k in (0, 3) else 0.024) * WOOD[b], 0.36 if k % 2 else 0.62, 0.25)
        put(get("brush", _brush), t0 + 3 * e, 0.045 * WOOD[b], 0.45, 0.3)
        for (who, b0), g in PLAY.items():
            if b0 <= b < b0 + 4:
                for nm, st, ln in TUNE[who][b - b0]:
                    put(get((who, nm, ln), lambda: _wind(hz(nm), ln * e * 1.05, who)), t0 + st * e, VOL[who] * g, PAN[who], 0.55)
        for who, nm, st, ln in EXTRA.get(b, []):
            put(get((who, nm, ln), lambda: _wind(hz(nm), ln * e * 1.05, who)), t0 + st * e, VOL[who] * 0.8, PAN[who], 0.55)
    ir_n = int(2.4 * SR)                                        # a wooden hall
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
