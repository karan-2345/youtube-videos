"""
tools/music.py -- a generated music bed (no samples, no licences) for the vortex-ring Short: A major, slow twelves, underwater.
The tune is a ring. A harp turns in one circle per bar, six notes up and six notes down, for as long as the water does. It starts
alone, gains a glassy celesta when the edge rolls up, bass and a soft pulse once the ring is whole and flies, and when the ring grows
old its circle loses its beat: notes fall late, then fall out. Air, smoke and the volcano bring it back, and it turns on into the start.

30 bars over the film (~2.36 s each), so the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 30, 0.04
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, the circle (six up; the way down is the same notes), the low strings
CH = {
    "A":   ("A2", ["E4", "A4", "B4"], ["A3", "E4", "A4", "B4", "C#5", "E5", "A5"], "A2"),
    "F#m": ("F#2", ["C#4", "F#4", "A4"], ["F#3", "C#4", "F#4", "A4", "C#5", "E5", "F#5"], "F#2"),
    "D":   ("D2", ["D4", "F#4", "C#5"], ["D3", "A3", "D4", "F#4", "A4", "C#5", "F#5"], "D3"),
    "E/":  ("G#2", ["E4", "G#4", "B4"], ["G#3", "B3", "E4", "G#4", "B4", "E5", "G#5"], "G#2"),
    "E":   ("E2", ["E4", "G#4", "B4"], ["E3", "B3", "E4", "F#4", "G#4", "B4", "E5"], "E3"),
    "Bm":  ("B2", ["D4", "F#4", "A4"], ["B3", "D4", "F#4", "A4", "B4", "D5", "F#5"], "B2"),
    "C#m": ("C#2", ["C#4", "E4", "G#4"], ["C#4", "E4", "G#4", "B4", "C#5", "E5", "G#5"], "C#3"),
    "Es":  ("E2", ["E4", "A4", "B4"], ["E3", "B3", "E4", "A4", "B4", "E5", "A5"], "E3"),
}
#        hook      push    edge       roll-up            ring    drop           engine  wheel       fades          cousins     end
SONG =  "A F#m D   A E/    F#m D Bm   F#m C#m D E        A D     A E/ F#m       D E     A C#m D     Bm F#m Es      A D F#m     D E".split()
HARP =  [1, .9, .9, .55, .7, .5, .55, .6, .5, .6, .75, .85, 1, 1, .85, .85, .9, .9, .95, 1, 1, 1, .8, .7, .5, .8, .85, .9, 1, 1]
CEL =   [.7, .5, .5, 0, .2, 0, .1, .2, .5, .6, .8, .9, 1, .9, .6, .6, .7, .6, .7, .9, .9, 1, .5, .3, .15, .9, .7, .8, .8, .7]
BASS =  [.8, .7, .7, .4, .7, .5, .6, .6, .4, .5, .6, .8, 1, 1, .8, .8, .9, .9, 1, 1, 1, 1, .7, .5, .3, .8, .8, .9, .9, .8]
PULSE = [.5, .5, .5, .2, .6, .4, .5, .5, 0, .2, .4, .6, .9, .9, .6, .7, .8, .9, 1, 1, 1, 1, .5, .3, 0, .6, .6, .8, .7, .5]
PAD =   [.8, .8, .8, .9, .8, .9, .9, .9, 1, 1, 1, 1, .9, .9, .9, .9, .9, .9, .9, .9, .9, .9, 1, 1, 1, .8, .9, .9, .9, .9]
LOW =   [.3, .4, .4, .3, .5, .7, .8, .9, .6, .7, .9, 1, .9, .8, .3, .3, .5, .7, .9, .8, .8, .9, .9, 1, 1, .4, .4, .9, .6, .5]
LOOSE = {22: 0.25, 23: 0.7, 24: 1.3}                          # how far (in twelfths) the circle has lost its beat, and how many notes fall out
# the clarinet: (note, start, length) in twelfths of a bar
REED = {
    0: [("C#5", 0, 5), ("B4", 5, 1), ("E5", 6, 6)], 1: [("C#5", 0, 5), ("A4", 5, 7)], 2: [("F#4", 0, 5), ("A4", 5, 1), ("B4", 6, 6)],
    12: [("C#5", 0, 5), ("E5", 5, 1), ("A5", 6, 6)], 13: [("F#5", 0, 5), ("E5", 5, 1), ("C#5", 6, 6)],
    19: [("E5", 0, 5), ("C#5", 5, 1), ("A4", 6, 6)], 20: [("B4", 0, 5), ("C#5", 5, 1), ("E5", 6, 6)], 21: [("F#5", 0, 8), ("E5", 8, 4)],
    23: [("A4", 0, 6), ("G#4", 6, 6)], 24: [("F#4", 0, 6), ("E4", 6, 6)],
    27: [("C#5", 0, 5), ("E5", 5, 1), ("F#5", 6, 6)], 28: [("F#5", 0, 5), ("E5", 5, 1), ("C#5", 6, 6)], 29: [("B4", 0, 7), ("G#4", 7, 5)],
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


def _kick():
    m = int(0.4 * SR); t = np.arange(m) / SR
    return np.sin(2 * np.pi * np.cumsum(50 + 75 * np.exp(-t / 0.022)) / SR) * np.exp(-t / 0.15) * np.minimum(1, t / 0.002)


def _celesta(f, dur=1.6):
    """a small steel bar over a wooden box"""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55) + 0.30 * np.sin(2 * np.pi * f * 4.02 * t) * np.exp(-t / 0.10) + 0.10 * np.sin(2 * np.pi * f * 9.1 * t) * np.exp(-t / 0.025)
    return _n(x * np.minimum(1, t / 0.0015) * np.minimum(1, (dur - t) / 0.1))


def _cello(f, dur, seed):
    """low strings, bowed slowly"""
    rng = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    v = 1 + 0.0025 * np.sin(2 * np.pi * 4.6 * t) * np.clip((t - 0.5) / 0.6, 0, 1)
    x = sum(2 * ((np.cumsum(f * 2 ** (d / 12) * v) / SR + rng.uniform()) % 1) - 1 for d in (-0.05, 0.0, 0.06))
    return _n(_lp(x, 620) * np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.6))


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    bar = total_s / BARS; e = bar / 12
    m = int(round(total_s * SR)); n = m + 7 * SR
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

    assert {len(x) for x in (SONG, HARP, CEL, BASS, PULSE, PAD, LOW)} == {BARS}
    circle = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]
    for b in range(BARS):
        t0 = T0 + b * bar
        root, pad, run, low = CH[SONG[b]]
        put(get(("pad", SONG[b]), lambda: _pad([hz(x) for x in pad], bar + 1.0, np.random.default_rng(len(SONG[b]) + 3))), t0 - 0.45, 0.125 * PAD[b], send=0.6)
        put(get(("low", low), lambda: _cello(hz(low), bar + 0.5, int(hz(low)))), t0 - 0.2, 0.085 * LOW[b], 0.42, 0.4)
        lo = LOOSE.get(b, 0.0)
        for k, j in enumerate(circle):                           # once round: up on one side, down on the other
            if lo and rng.uniform() < 0.28 * lo:
                continue
            late = lo * rng.uniform(0, 1) * e + rng.normal(0, 0.003)
            put(get(("z", run[j]), lambda: _zither(hz(run[j]), 1.9)), t0 + k * e + late, (0.135 if k % 6 == 0 else 0.092 if k % 3 == 0 else 0.078) * HARP[b], 0.5 - 0.32 * np.cos(2 * np.pi * k / 12), 0.45)
        if CEL[b]:                                               # the second circle, an octave up, half a turn behind
            for k in range(0, 12, 2):
                nm = run[circle[(k + 6) % 12]]; f = hz(nm) * 2
                if lo and rng.uniform() < 0.4 * lo:
                    continue
                put(get(("c", nm), lambda: _celesta(f)), t0 + (k + 1) * e + lo * rng.uniform(0, 1.2) * e, 0.050 * CEL[b], 0.5 + 0.34 * np.cos(2 * np.pi * k / 12), 0.6)
        f = hz(root)
        for k, ff, g in ((0, f, 1), (6, f * 1.5 if f < 95 else f, 0.6), (9, f * 2 if f < 70 else f, 0.45)):
            put(get(("b", round(ff, 2)), lambda: _bass(ff, 1.0)), t0 + k * e, 0.24 * g * BASS[b], 0.5, 0.10)
        if PULSE[b]:
            for k, g in ((0, 1), (6, 0.7)):
                put(get("kick", _kick), t0 + k * e, 0.17 * g * PULSE[b], 0.5, 0.10)
        for nm, st, ln in REED.get(b, []):
            put(get(("h", nm, ln), lambda: _reed(hz(nm), ln * e * 1.05)), t0 + st * e, 0.080, 0.45, 0.7)
    ir_n = int(2.8 * SR)                                         # a wide, dark, wet room
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.72 * SR))
        ir = _lp(ir, 4200) - _lp(ir, 200); ir /= np.sqrt((ir ** 2).sum())
        dry[:, c] += oaconvolve(wet[:, c], ir)[:n]
    out = _lp(dry, 9000)
    head = out[:m].copy(); tail = out[m:]                        # what rings past the end runs on into the start
    head[: len(tail)] += tail
    return (_n(np.tanh(head / np.abs(head).max() * 1.4)) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    R = Path(__file__).resolve().parents[1]
    x = bed(json.loads((R / "renders/cache/scene.json").read_text())["duration"])
    sf.write(R / "audio/music_preview.wav", x, SR)
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by 4.4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 9)))
