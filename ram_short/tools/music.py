"""
tools/music.py -- a generated music bed (no samples, no licences) for the ram pump Short: an alpine workshop in G major.
The film adds one part to a machine at a time, and so does the music: a lone zither for the first problem, then a plucked
bass, short strings, wooden clockwork, a warm pad when the dome smooths the flow, a horn for the balloon, and everything
together once the pump runs by itself. The problems lean on E minor and A minor, the fixes come home to G.

36 bars over the film (~119 bpm), with the bar lines on the pump's own slams at the loop point (t = 0.27 s): the pump beats
once a second, so its beat and the half bar stay together through the hook and the end, and the bed loops without a seam.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 36, 0.27
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    return NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)


# bass, pad voicing, zither figure (eighths), short-string voicing
CH = {
    "G":  ("G2", ["G3", "B3", "D4"], ["G4", "D5", "B4", "D5", "G5", "D5", "B4", "D5"], ["B3", "D4", "G4"]),
    "D":  ("F#2", ["A3", "D4", "F#4"], ["F#4", "D5", "A4", "D5", "F#5", "D5", "A4", "D5"], ["A3", "D4", "F#4"]),
    "Em": ("E2", ["G3", "B3", "E4"], ["E4", "B4", "G4", "B4", "E5", "B4", "G4", "B4"], ["G3", "B3", "E4"]),
    "C":  ("C2", ["G3", "C4", "E4"], ["E4", "C5", "G4", "C5", "E5", "D5", "C5", "G4"], ["G3", "C4", "E4"]),
    "Am": ("A2", ["A3", "C4", "E4"], ["A4", "E5", "C5", "E5", "A5", "E5", "C5", "E5"], ["A3", "C4", "E4"]),
    "D2": ("D2", ["A3", "D4", "F#4"], ["D4", "A4", "F#4", "A4", "D5", "A4", "F#4", "A4"], ["A3", "D4", "F#4"]),
}
SONG = ("G D Em C  Em Am C D2  Em Em C D2  G D Am D2  G Em C D2  G Em C D2  G D Em C  Am C D2 D2  G D Em C").split()
# the layers, by bar: how loud each part plays (0 = silent). The film's parts arrive at bars 12 (second pipe), 14-16 (one-way
# valve), 19-20 (dome), 22 (balloon), 24 (the valve that works itself), 29 (the tiny hole), 32 (the top).
#            0  1  2  3   4  5  6  7   8  9 10 11  12 13 14 15  16 17 18 19  20 21 22 23  24 25 26 27  28 29 30 31  32 33 34 35
ZITHER = [1, 1, 1, 1, .7, .7, .8, .9, .5, .5, .6, .7, .9, .9, .5, .7, 1, .6, .8, .8, 1, .7, .8, .8, 1, .9, .9, .5, .5, .8, .9, 1, 1, 1, 1, 1]
SPARSE = {4, 5, 8, 9, 10, 14, 17, 21, 27, 28}                                          # bars in which the zither plays only quarters
BASS =   [1, 1, 1, 1, 0, 0, .7, 1, .9, .9, .9, .9, 1, 1, .7, .8, 1, .9, .9, .9, 1, .8, .5, .5, 1, 1, 1, .7, .7, .9, 1, 1, 1, 1, 1, 1]
STRINGS = [1, 1, 1, 1, 0, 0, 0, .4, 0, 0, 0, .5, .9, .9, .5, .7, 1, .9, .7, .8, .8, .8, 0, 0, .9, .9, .9, .5, .5, .7, .9, 1, 1, 1, 1, 1]
WOOD =   [1, 1, 1, .8, 0, 0, 0, 0, 0, 0, 0, 0, .3, .3, .2, .8, 1, 1, .8, .8, .8, 1, .3, .3, .9, 1, 1, .8, .8, .7, .9, 1, 1, 1, 1, 1]
KICK =   [1, 1, 1, .6, 0, 0, 0, .5, 0, 0, 0, .5, .6, .6, 0, .5, .8, .8, .5, .5, .8, .6, 0, 0, .9, 1, 1, .5, .5, .6, .9, 1, 1, 1, 1, 1]
PAD =    [.8, .8, .8, .8, .5, .5, .5, .5, .8, .8, .8, .7, .5, .5, .6, .5, .5, .5, .5, .7, 1, .8, 1, 1, .9, .8, .8, .8, .8, .7, .8, .9, 1, 1, .9, .9]
# the horn: (note, start, length) in eighths
HORN = {
    0: [("D4", 0, 3), ("G4", 3, 1), ("B4", 4, 4)], 1: [("A4", 0, 3), ("F#4", 3, 1), ("D4", 4, 4)],
    2: [("E4", 0, 3), ("G4", 3, 1), ("B4", 4, 3), ("C5", 7, 1)], 3: [("D5", 0, 2), ("C5", 2, 2), ("G4", 4, 4)],
    20: [("B4", 0, 6), ("A4", 6, 2)], 22: [("G4", 1, 2), ("C5", 3, 1), ("E5", 4, 4)], 23: [("D5", 0, 3), ("C5", 3, 1), ("A4", 4, 4)],
    24: [("B4", 0, 6), ("A4", 6, 2)], 25: [("F#4", 0, 4), ("D4", 4, 4)],
    30: [("A4", 0, 4), ("F#4", 4, 4)], 31: [("A4", 0, 3), ("B4", 3, 1), ("C5", 4, 4)],
}
HORN.update({32 + k: HORN[k] for k in range(4)})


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


def _horn(f, dur):
    """A horn across the valley: the overtones open with the breath."""
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.0035 * np.sin(2 * np.pi * 4.8 * t) * np.clip((t - 0.25) / 0.3, 0, 1); ph = 2 * np.pi * np.cumsum(f * vib * (1 - 0.012 * np.exp(-t / 0.03))) / SR
    env = np.minimum(1, t / 0.07) ** 1.4 * np.minimum(1, (dur - t) / 0.16) * (0.82 + 0.18 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    x = sum(np.sin(k * ph) * g * env ** (0.8 + 0.45 * k) for k, g in ((1, 1), (2, 0.62), (3, 0.42), (4, 0.22), (5, 0.12), (6, 0.06), (7, 0.03)))
    return _n(x)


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

    hum = lambda: rng.normal(0, 0.004)
    for b in range(BARS):
        t0 = T0 + b * bar
        name = SONG[b]; root, pad, arp, voi = CH[name]
        if PAD[b]:
            put(get(("pad", name), lambda: _pad([hz(x) for x in pad], bar + 0.7, np.random.default_rng(len(name)))), t0 - 0.35, 0.115 * PAD[b], send=0.5)
        for k in range(8):                                      # the zither's figure
            if b in SPARSE and k % 2:
                continue
            put(get(("z", arp[k]), lambda: _zither(hz(arp[k]))), t0 + k * e + hum(), (0.15 if k % 4 == 0 else 0.105) * ZITHER[b], 0.32 + 0.09 * (k % 4), 0.35)
        if BASS[b]:
            f = hz(root); up = f * 1.5
            for k, ff, g in ((0, f, 1), (3, f, 0.6), (4, f * 2 if f < 70 else f, 0.85), (6, up, 0.6)):
                if BASS[b] < 0.6 and k in (3, 6):
                    continue
                put(get(("b", round(ff, 2)), lambda: _bass(ff, 0.85)), t0 + k * e, 0.26 * g * BASS[b], 0.5, 0.08)
        if STRINGS[b]:
            for k, g in ((0, 1), (2, 0.55), (3, 0.8), (5, 0.55), (6, 0.8)):
                for j, v in enumerate(voi):
                    put(get(("s", v), lambda: _section(hz(v), 0.30, int(hz(v)))), t0 + k * e + hum(), 0.050 * g * STRINGS[b], 0.62 + 0.1 * j, 0.4)
        if WOOD[b]:                                             # clockwork: tick, tock, and a brush
            for k in range(16):
                g = (0.075 if k % 4 == 0 else 0.05 if k % 4 == 2 else 0.018) * WOOD[b]
                put(get(("w", k % 8 == 4), lambda: _wood(1180 if k % 8 == 4 else 1560)), t0 + k * e / 2, g, 0.7 if k % 2 else 0.35, 0.2)
            for k in (2, 6):
                put(get("brush", _brush), t0 + k * e, 0.06 * WOOD[b], 0.45, 0.25)
        if KICK[b]:
            for k, g in ((0, 1), (4, 1), (7, 0.35 if b % 2 else 0)):
                if g:
                    put(get("kick", _kick), t0 + k * e, 0.26 * g * KICK[b], 0.5, 0.05)
        for nm, st, ln in HORN.get(b, []):
            put(get(("h", nm, ln), lambda: _horn(hz(nm), ln * e * 1.06)), t0 + st * e, 0.135, 0.42, 0.6)
    ir_n = int(2.2 * SR)                                        # a wooden hall
    for c in range(2):
        ir = np.random.default_rng(90 + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.55 * SR))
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
    print("  music:", x.shape, "peak", np.abs(x).max(), "rms by 4 bars (dB):", " ".join(f"{20 * np.log10(np.sqrt((s ** 2).mean())):.1f}" for s in np.array_split(x, 9)))
