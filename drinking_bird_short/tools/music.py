"""
tools/music.py -- the bed: a small, curious waltz in F major for plucked strings, celesta, clarinet and soft strings. It swings in three like the bird.

36 bars of 3/4 in exactly the length of the film (64.8 s: 100 beats a minute), nine phrases of four bars, one for each step of the story; the reverb is a
circular convolution over the whole film, so the last bar's tail falls on the first bar and the loop has no seam. Synthesized (numpy), no samples.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, lfilter, sosfilt

SR = 48_000
BARS = 36
N = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def _m(s):
    """'Bb4' -> frequency"""
    k = N[s[0]] + s.count("b") - 2 * s.count("b") + s.count("#"); return 440 * 2 ** ((k + 12 * (int(s[-1]) + 1) - 69) / 12)


def _t(d): return np.arange(int(d * SR)) / SR


def pluck(f, d=1.4, bright=.5, seed=1):
    """a plucked string (Karplus-Strong with a loop filter)"""
    n = int(d * SR); p = SR / f; k = int(p - .5); fr = p - .5 - k; r = np.random.default_rng(seed); e = np.zeros(n); b = r.uniform(-1, 1, k); b = sosfilt(butter(1, min(.45 * SR, f * (3 + 14 * bright)), fs=SR, output="sos"), b); q = max(1, int(k * .22)); b = b - np.roll(b, q); e[:k] = b
    g = .5 ** (1 / (f * (.16 + .55 * bright))) ; a = np.zeros(k + 3); a[0] = 1; h = .5 * g; a[k] -= h * (1 - fr); a[k + 1] -= h; a[k + 2] -= h * fr
    x = lfilter([1], a, e); t = np.arange(n) / SR; x *= np.exp(-t / (d * .33)); x[-960:] *= np.linspace(1, 0, 960); x[:72] *= np.linspace(0, 1, 72) ** 2; return x / (np.abs(x).max() + 1e-9)


def celesta(f, d=1.8):
    t = _t(d); return (np.sin(2 * np.pi * f * t + .55 * np.exp(-t / .09) * np.sin(2 * np.pi * 4 * f * t)) + .18 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / .2)) * np.exp(-t / (.42 * (520 / f) ** .3)) * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .05)


def marimba(f, d=.9):
    t = _t(d); return (np.sin(2 * np.pi * f * t) + .22 * np.sin(2 * np.pi * 3.98 * f * t) * np.exp(-t / .045) + .05 * np.sin(2 * np.pi * 9.8 * f * t) * np.exp(-t / .015)) * np.exp(-t / (.24 * (300 / f) ** .35)) * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .05)


def clarinet(f, d, amp=1.0):
    t = _t(d + .12); e = np.minimum(1, t / .07) * np.clip((d + .10 - t) / .12, 0, 1); v = 1 + .0028 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - .25) / .3, 0, 1); ph = 2 * np.pi * np.cumsum(f * v) / SR
    x = np.sin(ph) + .07 * np.sin(2 * ph) + .34 * np.sin(3 * ph) * e + .13 * np.sin(5 * ph) * e + .05 * np.sin(7 * ph) * e; br = np.random.default_rng(int(f)).standard_normal(len(t)); br = sosfilt(butter(2, [1200, 4000], "bandpass", fs=SR, output="sos"), br) * .02
    return (x * .7 + br) * e * amp


def strings(f, d, seed=1):
    t = _t(d + .7); r = np.random.default_rng(seed); x = np.zeros_like(t)
    for _ in range(5):
        c = 2 ** (r.uniform(-7, 7) / 1200); ph = 2 * np.pi * np.cumsum(f * c * (1 + .002 * np.sin(2 * np.pi * r.uniform(4.2, 5.6) * t + r.uniform(0, 6)))) / SR + r.uniform(0, 6)
        for k in range(1, 9): x += np.sin(k * ph) / k ** 1.75 / 5
    e = np.clip(t / .55, 0, 1) ** 1.5 * np.clip((d + .7 - t) / .7, 0, 1) ** 1.5; return x * e


# ---- the piece: chords (bass, three voices), one per bar; tunes as (bar, beat, note, beats)
CH = dict(F=("F2", "A3 C4 F4"), Dm=("D2", "A3 D4 F4"), Gm=("G2", "Bb3 D4 F4"), C=("C2", "G3 Bb3 E4"), Bb=("Bb2", "Bb3 D4 F4"), Am=("A2", "A3 C4 E4"), Bbm=("Bb2", "Bb3 Db4 G4"), CE=("E2", "G3 C4 Bb3"), Cs=("C2", "G3 C4 F4"), BbM=("Bb2", "A3 D4 F4"), A7=("A2", "G3 C#4 E4"), Bdim=("B2", "Ab3 D4 F4"))
PROG = ("F Dm Gm C  F Dm Bb C  BbM Am Gm C  Dm Bb Gm A7  Bb C Dm CE  Bdim Bb Gm C  F Dm Gm C  F Am Bb C  Gm Bbm Cs C").split()
TUNE = [  # celesta: a tune that dips and bobs up
    (0, 0, "C6", 1), (0, 1, "A5", .5), (0, 1.5, "F5", .5), (0, 2, "C5", 1), (1, 0, "D5", .5), (1, .5, "F5", .5), (1, 1, "A5", 2), (2, 0, "Bb5", 1), (2, 1, "G5", .5), (2, 1.5, "F5", .5), (2, 2, "D5", 1), (3, 0, "E5", .5), (3, .5, "G5", .5), (3, 1, "C6", 2),
    (4, 0, "A5", 1), (4, 2, "F5", 1), (5, 0, "D5", 2), (6, 0, "F5", 1), (6, 1, "D5", 1), (6, 2, "Bb5", 1), (7, 0, "G5", 2),
    (24, 0, "C6", 1), (24, 1, "A5", .5), (24, 1.5, "F5", .5), (24, 2, "C5", 1), (25, 0, "D5", .5), (25, .5, "F5", .5), (25, 1, "A5", 2), (26, 0, "Bb5", 1), (26, 1, "G5", .5), (26, 1.5, "F5", .5), (26, 2, "D5", 1), (27, 0, "E5", .5), (27, .5, "G5", .5), (27, 1, "C6", 2),
    (28, 0, "C6", 1), (28, 1, "D6", 1), (28, 2, "C6", 1), (29, 0, "A5", 1), (29, 1, "E5", 2), (30, 0, "F5", 1), (30, 1, "A5", 1), (30, 2, "D6", 1), (31, 0, "C6", 1), (31, 1, "G5", 2),
    (32, 0, "Bb5", 2), (33, 0, "G5", 3), (34, 1, "F5", 1), (34, 2, "G5", 1), (35, 0, "Bb5", .5), (35, .5, "G5", .5), (35, 1, "E5", 1), (35, 2, "G5", .5), (35, 2.5, "Bb5", .5)]
CLAR = [(8, 0, "D5", 2), (8, 2, "C5", 1), (9, 0, "C5", 2.5), (10, 0, "Bb4", 2), (10, 2, "A4", 1), (11, 0, "G4", 2.8), (12, 0, "F4", 2), (12, 2, "A4", 1), (13, 0, "Bb4", 2.6), (14, 0, "D5", 1.5), (14, 1.5, "C5", 1.5), (15, 0, "C#5", 2.8),
        (20, 0, "Ab4", 2.6), (21, 0, "F4", 2.6), (22, 0, "G4", 1), (22, 1, "Bb4", 2), (23, 0, "Bb4", 1), (23, 1, "G4", 1), (23, 2, "E4", .9), (28, 0, "A4", 2.8), (29, 0, "C5", 2.8), (30, 0, "D5", 2.8), (31, 0, "E5", 2.6)]


def bed(total_s: float) -> np.ndarray:
    n = int(round(total_s * SR)); beat = total_s / BARS / 3; L = np.zeros((n, 2)); W = np.zeros((n, 2)); r = np.random.default_rng(12)
    def put(x, bar, b, g, pan=0.0, wet=.3):
        i = int(round((bar * 3 + b) * beat * SR + r.uniform(-.004, .004) * SR)); k = (np.arange(len(x)) + i) % n; a = (pan + 1) * np.pi / 4; y = np.stack([x * np.cos(a), x * np.sin(a)], 1) * g; np.add.at(L, k, y); np.add.at(W, k, y * wet)
    for bar, name in enumerate(PROG):
        bass, v = CH[name]; v = v.split(); ph = bar // 4; thin = ph == 8 and bar < 34
        if not thin or bar == 32: put(pluck(_m(bass), 1.7, .22, bar), bar, 0, .50, -.05, .16)                                            # plucked bass on one
        if ph not in (2, 5, 8) or bar >= 34:                                                                                             # pizzicato on two and three
            for b in (1, 2):
                for j, q in enumerate(v): put(pluck(_m(q), .8, .30, bar * 10 + j + b), bar, b + .012 * j, .15 if b == 1 else .12, (-.45, -.15, .25)[j], .30)
        if ph in (3, 4, 6, 7):                                                                                                           # marimba: running quavers; in "climb" they go up a step a bar
            o = v + [v[1]] + [v[2]] + [v[1]]
            for j in range(6): put(marimba(_m(o[j]) * (2 if ph == 4 and j > 2 - (bar - 16) else 1), .8), bar, j / 2, (.075, .10, .13, .16)[bar % 4] if ph == 4 else .10, .35, .3)
        if ph not in (0, 5) or bar in (22, 23):                                                                                          # soft strings underneath
            g = {1: .045, 2: .085, 3: .085, 4: .095, 5: .06, 6: .075, 7: .095, 8: .075}[ph]
            for j, q in enumerate(v): put(strings(_m(q), 3 * beat - .1, bar * 5 + j), bar, 0, g, (-.5, .1, .5)[j], .45)
        if ph == 5: put(strings(_m(bass) * 2, 3 * beat - .1, bar), bar, 0, .10, 0, .4)
    for b, k, q, d in TUNE: put(celesta(_m(q), 1.0 + .6 * d), b, k, .15 if b < 32 else .11, .22, .5)
    for b, k, q, d in CLAR: put(clarinet(_m(q), d * beat * .96), b, k, .085, -.25, .45)
    # a small hall, wrapped round the loop
    t = _t(1.9); X = np.fft.rfft(W, axis=0)
    for c in (0, 1):
        ir = np.random.default_rng(80 + c).standard_normal(len(t)) * np.exp(-t / .42); ir = sosfilt(butter(1, [240, 4200], "bandpass", fs=SR, output="sos"), ir); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); L[:, c] += .9 * np.fft.irfft(X[:, c] * np.fft.rfft(ir, n), n)
    return (L / np.abs(L).max() * .7).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf, sys
    sf.write(sys.argv[1] if len(sys.argv) > 1 else "/tmp/music.wav", bed(64.8), SR)
