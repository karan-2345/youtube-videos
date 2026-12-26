"""
tools/music.py -- a generated music bed (no samples, no licences) for the Windscreen Short: a held breath, a chase, a cold
question, a runway. Bowed strings play a restless figure over low drums while he is outside; felt piano and one plucked
string ask why the window left; the cello has the tune whenever somebody holds on.

30 bars of 4/4 over the film (about 2.4 s a bar, 100 bpm), D minor, so the big cuts fall on bars: the window goes on bar 5, the
steward runs on 12, the kick is 17, the wheels touch on 27 and bar 29 climbs back into bar 0.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS = 30
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1].replace("Bb", "A#").replace("Eb", "D#"), int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# chord: bass root, strings, the figure (eight eighths)
CH = {
    "Dm": ("D2", ["D3", "A3", "D4", "F4"], ["D4", "A3", "F4", "A3", "D4", "A3", "E4", "A3"]),
    "Bb": ("A#1", ["Bb2", "F3", "D4", "F4"], ["D4", "Bb3", "F4", "Bb3", "D4", "Bb3", "E4", "Bb3"]),
    "Gm": ("G1", ["G2", "D3", "Bb3", "G4"], ["D4", "Bb3", "G4", "Bb3", "D4", "Bb3", "F4", "Bb3"]),
    "A": ("A1", ["A2", "E3", "C#4", "G4"], ["C#4", "A3", "E4", "A3", "C#4", "A3", "G4", "A3"]),
    "F": ("F1", ["F2", "C3", "A3", "F4"], ["C4", "A3", "F4", "A3", "C4", "A3", "G4", "A3"]),
    "C": ("C2", ["C3", "G3", "E4", "G4"], ["E4", "C4", "G4", "C4", "E4", "C4", "D4", "C4"]),
}
#        hook             calm         it goes      over the roof      he is out    she.. they hold on             the kick
PROG = ["Dm", "Dm", "Bb", "Gm", "A", "Dm", "Bb", "Gm", "Dm", "Gm", "A", "A", "Dm", "F", "C", "Gm", "Bb", "Dm",
        # why the window left       the night before          landing            and up again
        "F", "C", "Dm", "Bb", "A", "Dm", "Gm", "Bb", "A", "F", "Bb", "A"]
MODE = "chase chase chase calm calm hit chase chase cold cold out out run run run low low run ask ask ask ask ask night night night ask warm warm climb".split()
# the cello's tune, by bar: (note, start eighth, length)
TUNE = {0: [("D3", 0, 3), ("F3", 3, 3), ("E3", 6, 2)], 1: [("D3", 0, 4), ("A2", 4, 4)], 2: [("Bb2", 0, 4), ("D3", 4, 4)], 8: [("A3", 0, 6), ("G3", 6, 2)], 9: [("Bb3", 0, 5), ("G3", 5, 3)], 10: [("A3", 0, 8)], 12: [("D3", 0, 3), ("F3", 3, 3), ("A3", 6, 2)],
        13: [("C4", 0, 5), ("A3", 5, 3)], 14: [("G3", 0, 5), ("E3", 5, 3)], 15: [("D3", 0, 4), ("Bb2", 4, 4)], 16: [("F3", 0, 6), ("E3", 6, 2)], 17: [("D3", 0, 3), ("A3", 3, 5)], 27: [("C4", 0, 3), ("A3", 3, 3), ("F3", 6, 2)], 28: [("Bb3", 0, 3), ("D4", 3, 5)], 29: [("C#4", 0, 5), ("A3", 5, 3)]}
# the felt piano, by bar
KEYS = {3: [("D5", 0, 4), ("Bb4", 4, 4)], 4: [("A4", 0, 4), ("C#5", 4, 2)], 11: [("A4", 0, 3), ("E4", 4, 4)], 18: [("F4", 0, 2), ("A4", 2, 2), ("C5", 4, 4)], 19: [("E5", 0, 4), ("C5", 4, 4)], 20: [("D5", 0, 2), ("F5", 2, 2), ("A4", 4, 4)], 21: [("D5", 0, 4), ("Bb4", 4, 4)], 22: [("C#5", 0, 4), ("E5", 4, 3)],
        23: [("D5", 0, 3), ("A4", 3, 5)], 24: [("Bb4", 0, 3), ("G4", 3, 5)], 25: [("F4", 0, 3), ("D5", 3, 5)], 26: [("C#5", 0, 2), ("A4", 2, 2), ("E4", 4, 4)], 27: [("F5", 0, 4), ("C5", 4, 4)], 28: [("D5", 0, 4), ("F5", 4, 4)]}


def _f(kind, f, x, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=0)


def _strings(freqs, dur, rng, bright=1500):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros((n, 2))
    for f in freqs:
        for det, pan in ((-0.09, 0.15), (-0.04, 0.4), (0.0, 0.5), (0.05, 0.6), (0.10, 0.85)):
            vib = 0.0025 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6))
            ph = np.cumsum(f * 2 ** (det / 12) * (1 + vib)) / SR + rng.uniform(0, 1)
            saw = 2 * (ph % 1) - 1
            x[:, 0] += saw * (1 - pan); x[:, 1] += saw * pan
    x = _f("low", bright, _f("high", 90, x), 2)
    env = np.minimum(1, t / 1.0) ** 1.5 * np.minimum(1, (dur - t) / 1.2)
    return x * env[:, None] / (np.abs(x).max() + 1e-9)


def _felt(f, dur):
    """A felt piano: soft hammer, few partials that die at different speeds, a little key noise."""
    rng = np.random.default_rng(int(f * 10)); n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 9000:
            break
        a = np.exp(-0.62 * (k - 1)) * (1.0 if k != 7 else 0.2)
        for d in (-0.0006, 0.0007):
            x += a * np.sin(2 * np.pi * fk * (1 + d) * t + rng.uniform(0, 6)) * np.exp(-t * (0.9 + 0.55 * k) * (f / 330) ** 0.4)
    ham = _f("band", [250, 1500], rng.normal(0, 1, n)) * np.exp(-t / 0.012) * 0.5
    x = (x + ham) * np.minimum(1, t / 0.006) * np.minimum(1, (dur - t) / 0.08)
    return x / (np.abs(x).max() + 1e-9)


def _cello(f, dur):
    rng = np.random.default_rng(int(f * 7)); n = int((dur + 0.35) * SR); t = np.arange(n) / SR
    vib = 0.0065 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.25) / 0.5, 0, 1)
    ph = np.cumsum(f * (1 + vib)) / SR
    saw = 2 * (ph % 1) - 1
    x = _f("low", 1900, saw) + 0.5 * _f("band", [230, 700], saw) + 0.02 * _f("band", [1200, 5000], rng.normal(0, 1, n))
    env = np.minimum(1, t / 0.22) ** 1.3 * np.clip((dur + 0.35 - t) / 0.45, 0, 1) * (0.85 + 0.15 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    x = x * env
    return x / (np.abs(x).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    return x * np.minimum(1, t / 0.08) * np.exp(-t / 2.2) * np.minimum(1, (dur - t) / 0.2)


def _taiko(rng, f=52, d=0.42):
    m = int(1.1 * SR); tt = np.arange(m) / SR
    x = np.sin(2 * np.pi * np.cumsum(f + 38 * np.exp(-tt / 0.035)) / SR) * np.exp(-tt / d)
    return x + _f("band", [90, 600], rng.normal(0, 1, m)) * np.exp(-tt / 0.035) * 0.35


def _harp(f, dur):
    """A plucked string: Karplus-Strong with a soft finger."""
    rng = np.random.default_rng(int(f * 13)); n = int(dur * SR); P = SR / f - 0.5; N = int(P); fr = P - N
    ex = _f("low", min(5200, f * 9), rng.uniform(-1, 1, N + 1)); ex -= ex.mean()
    x = np.zeros(n + N + 2); x[: N + 1] = ex; damp = 0.4985 if f < 400 else 0.4975
    for k in range(N + 1, n, N):                                    # one period at a time
        a = x[k - N - 1: k]; m = min(N, n - k); d = (1 - fr) * a[1: 1 + m] + fr * a[: m]; x[k: k + m] = damp * (d + np.roll(d, 1)); x[k] = damp * (x[k - N] + x[k - N - 1])
    x = x[:n]; t = np.arange(n) / SR; x = x * np.minimum(1, (dur - t) / 0.15) * np.exp(-t / 1.3)
    return x / (np.abs(x).max() + 1e-9)


def _spicc(f, d=0.17):
    """A short bowed note: a biting saw that closes as fast as it opened."""
    n = int(0.42 * SR); t = np.arange(n) / SR; r = np.random.default_rng(int(f * 3)); x = np.zeros(n)
    for det in (-0.0035, 0.0, 0.0041): x += 2 * ((f * (1 + det) * t + r.uniform(0, 1)) % 1) - 1
    a = _f("low", 2600, x) * np.exp(-t / 0.05) + _f("low", 900, x) * np.exp(-t / d); a += 0.35 * _f("band", [1800, 6000], r.normal(0, 1, n)) * np.exp(-t / 0.010)
    a = a * np.minimum(1, t / 0.006) * np.minimum(1, (0.42 - t) / 0.05); return a / (np.abs(a).max() + 1e-9)


def _braam(f, dur):
    """Low brass and strings together: a swell with an edge."""
    n = int(dur * SR); t = np.arange(n) / SR; x = sum(2 * ((f * k * (1 + d) * t) % 1) - 1 for k, d in ((1, -.003), (1, .004), (2, .002), (.5, 0))); a, b = _f("low", 260, x), _f("low", 1300, x); e = np.minimum(1, t / 0.05) * np.exp(-t / (dur * .42))
    y = np.tanh(1.5 * (a * e + b * e * np.exp(-t / 0.5))) * np.minimum(1, (dur - t) / 0.3); return y / (np.abs(y).max() + 1e-9)


def bed(total_s: float, seed: int = 11, **_) -> np.ndarray:
    bar = total_s / BARS; e = bar / 8
    n = int(total_s * SR) + 5 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
    rng = np.random.default_rng(seed)

    def put(x, t0, g, pan=0.5, send=0.35):
        i = max(0, int(t0 * SR)); end = min(n, i + len(x))
        if end <= i:
            return
        s = x[: end - i]
        s = s[:, None] * np.array([1 - pan, pan])[None] * 2 ** 0.5 if s.ndim == 1 else s
        dry[i:end] += s * g; wet[i:end] += s * g * send

    cache: dict = {}
    def get(key, fn):
        if key not in cache:
            cache[key] = fn()
        return cache[key]
    #            pad  figure step bass drums
    LV = {"chase": (.09, .105, 1, .13, 2), "calm": (.07, .0, 1, .06, 0), "hit": (.10, .12, 1, .14, 3), "cold": (.10, .055, 2, .09, 1), "out": (.055, 0, 1, .03, 0), "run": (.10, .13, .5, .15, 3), "low": (.10, .06, 1, .11, 1),
          "ask": (.055, 0, 1, .09, 0), "night": (.045, 0, 1, .05, 0), "warm": (.14, .035, 1, .11, 1), "climb": (.10, .10, .5, .12, 2)}
    for b in range(BARS):
        t0 = b * bar; root, st, fig = CH[PROG[b]]; md = MODE[b]; pad, fg, stp, bs, dr = LV[md]
        put(get(("s", PROG[b], md), lambda: _strings([hz(x) for x in st], bar + 1.1, np.random.default_rng(b), {"out": 700, "night": 800, "ask": 1000, "warm": 2300}.get(md, 1500))), t0 - 0.12 if b else 0, pad, send=0.6)
        put(get(("sub", root), lambda: _sub(hz(root), bar)), t0, bs, send=0.05)
        if fg:
            k = 0.0
            while k < 8:
                nm = fig[int(k) % 8]; acc = 1.0 if k % 4 == 0 else 0.74 if k % 1 == 0 else 0.5; g = fg * acc * (0.75 + 0.5 * k / 8 if md == "climb" else 1)
                put(get(("p", nm), lambda: _spicc(hz(nm))), t0 + k * e + rng.uniform(0, 0.006), g, 0.32, 0.28)
                if md in ("run", "hit", "climb") and k % 1 == 0: put(get(("p", root + "x"), lambda: _spicc(hz(root) * 2, 0.13)), t0 + k * e, g * 0.8, 0.66, 0.15)
                k += stp
        if md == "ask":                                              # one plucked string that keeps asking
            for k in range(8):
                nm = fig[k]; put(get(("h", nm), lambda: _harp(hz(nm) * 2, 0.8)), t0 + k * e + rng.uniform(0, 0.006), 0.115 if k % 4 == 0 else 0.075, 0.70, 0.35)
            for k in (0, 3, 4, 7): put(get(("hb", root), lambda: _harp(hz(root) * 2, 1.0)), t0 + k * e, 0.12 if k in (0, 4) else 0.07, 0.42, 0.15)
        for nm, s0, ln in TUNE.get(b, []):
            put(get(("c", nm, ln), lambda: _cello(hz(nm), ln * e)), t0 + s0 * e, 0.115 if md != "out" else 0.05, 0.44, 0.5)
        for nm, s0, ln in KEYS.get(b, []):
            put(get(("k", nm), lambda: _felt(hz(nm), 2.6)), t0 + s0 * e, 0.125, 0.58, 0.75)
        if dr:
            for k in {1: (0,), 2: (0, 3, 6), 3: (0, 1.5, 3, 4, 5.5, 7)}[dr]:
                put(_taiko(rng, 50 if k in (0, 4) else 66, 0.40 if k == 0 else 0.22), t0 + k * e, 0.24 if k == 0 else 0.13, 0.5, 0.35)
        if md == "climb":
            for k in range(8): put(_taiko(rng, 74, 0.12), t0 + k * e, 0.03 + 0.012 * k, 0.5, 0.3)
    for b, g in ((0, .16), (5, .30), (7, .16), (12, .14), (17, .16)):  # the big arrivals
        put(_braam(hz(CH[PROG[b]][0]), 2.3), b * bar, g, 0.5, 0.5)
    # a wide dark hall
    ir_n = int(2.8 * SR); hall = np.zeros_like(wet)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.55 * SR)); ir[: int(0.015 * SR)] *= 0.15
        ir = _f("low", 5200, _f("high", 180, ir)); ir /= np.sqrt((ir ** 2).sum())
        hall[:, c] = oaconvolve(wet[:, c], ir)[:n]
    out = _f("low", 11000, dry * 0.9 + hall * 0.9, 2)
    m = int(total_s * SR)
    tail = out[m:].copy(); out = out[:m]
    out[: len(tail)] += tail                                       # what still rings past the end wraps onto the start
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    sf.write("audio/music_preview.wav", bed(71.883), SR)
