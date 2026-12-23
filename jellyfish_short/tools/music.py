"""
tools/music.py -- a generated music bed (no samples, no licences) for the Jellyfish Short: a slow underwater waltz in
E minor and G major. Harp, felt piano, celesta, warm strings and a cello. The tune is the story: it plays forwards while
"most jellyfish" live their lives, and note for note BACKWARDS (with reversed piano sounds) while this one turns back.

36 bars of 3/4 over the film (about 2 s a bar), so two bars are the hook and the bed loops with the picture.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS = 36
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1].replace("Bb", "A#").replace("Eb", "D#"), int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# chord: bass, strings, harp figure (six eighths)
CH = {
    "Em": ("E2", ["B2", "E3", "G3", "B3"], ["E3", "B3", "E4", "G4", "E4", "B3"]),
    "C": ("C2", ["G2", "C3", "E3", "B3"], ["C3", "G3", "E4", "G4", "E4", "G3"]),
    "G": ("G1", ["B2", "D3", "G3", "B3"], ["G3", "D4", "G4", "B4", "G4", "D4"]),
    "D": ("D2", ["A2", "D3", "F#3", "A3"], ["D3", "A3", "D4", "F#4", "D4", "A3"]),
    "Am": ("A1", ["A2", "C3", "E3", "A3"], ["A3", "E4", "A4", "C5", "A4", "E4"]),
    "B7": ("B1", ["B2", "D#3", "F#3", "A3"], ["B3", "D#4", "F#4", "A4", "F#4", "D#4"]),
}
#       hook        nail, hurt       it starts over  butterfly        most jellyfish (tune forwards)
PROG = ["Em", "C", "G", "D", "Em", "Am", "D", "C", "G", "D", "G", "D", "Em", "C", "B7",
        # this one: the tune backwards          inside the ball               copies    lab
        "Em", "C", "D", "Em", "Am", "B7", "Em", "C", "G", "D", "Em", "C", "G", "D", "Em",
        # not immortal            home
        "Am", "Em", "Am", "B7", "C", "D"]
# the tune: (note, start eighth, length in eighths) in four bars of six eighths
TUNE = [[("B4", 0, 2), ("E5", 2, 2), ("G5", 4, 2)], [("F#5", 0, 3), ("D5", 3, 3)], [("E5", 0, 2), ("B4", 2, 2), ("G4", 4, 2)], [("A4", 0, 4), ("B4", 4, 2)]]
BACK = [[(n, 6 - a - l, l) for n, a, l in reversed(b)] for b in reversed(TUNE)]        # the same four bars, last note first
PIANO = {0: [("B4", 0, 2), ("E5", 2, 4)], 1: [("G5", 0, 3), ("E5", 3, 3)], **{10 + k: b for k, b in enumerate(TUNE)}, 14: [("B4", 0, 6)], 34: [("G4", 0, 2), ("B4", 2, 2), ("E5", 4, 2)], 35: [("D5", 0, 3), ("A4", 3, 3)]}
REV = {15 + k: b for k, b in enumerate(BACK)}
CELESTA = {5: [("C5", 0, 2), ("E5", 2, 2), ("A5", 4, 2)], 6: [("F#5", 0, 3), ("D5", 3, 3)], 7: [("G5", 0, 2), ("E5", 2, 2), ("C5", 4, 2)], 8: [("D5", 0, 2), ("G5", 2, 2), ("B5", 4, 2)], 9: [("A5", 0, 3), ("F#5", 3, 3)],
           **{26 + k: b for k, b in enumerate(TUNE)}}
CELLO = {2: [("G3", 0, 4), ("B3", 4, 2)], 3: [("A3", 0, 6)], 4: [("G3", 0, 3), ("E3", 3, 3)], 13: [("E3", 0, 6)], 14: [("D#3", 0, 6)], 19: [("C3", 0, 3), ("E3", 3, 3)], 20: [("D#3", 0, 3), ("F#3", 3, 3)],
         21: [("G3", 0, 6)], 22: [("E3", 0, 4), ("G3", 4, 2)], 23: [("B3", 0, 6)], 24: [("A3", 0, 3), ("F#3", 3, 3)], 25: [("G3", 0, 6)], 30: [("A2", 0, 4), ("C3", 4, 2)], 31: [("B2", 0, 6)], 32: [("C3", 0, 3), ("E3", 3, 3)], 33: [("D#3", 0, 6)], 34: [("E3", 0, 6)], 35: [("F#3", 0, 6)]}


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


def _brush(rng):
    m = int(0.18 * SR); tt = np.arange(m) / SR
    return _f("band", [2500, 9000], rng.normal(0, 1, m)) * np.minimum(1, tt / 0.03) * np.exp(-tt / 0.045)


def _harp(f, dur):
    """A plucked string: Karplus-Strong with a soft finger."""
    rng = np.random.default_rng(int(f * 13)); n = int(dur * SR); P = SR / f - 0.5; N = int(P); fr = P - N
    ex = _f("low", min(5200, f * 9), rng.uniform(-1, 1, N + 1)); ex -= ex.mean()
    x = np.zeros(n + N + 2); x[: N + 1] = ex; damp = 0.4985 if f < 400 else 0.4975
    for k in range(N + 1, n, N):                                    # one period at a time
        a = x[k - N - 1: k]; m = min(N, n - k); d = (1 - fr) * a[1: 1 + m] + fr * a[: m]; x[k: k + m] = damp * (d + np.roll(d, 1)); x[k] = damp * (x[k - N] + x[k - N - 1])
    x = x[:n]; t = np.arange(n) / SR; x = x * np.minimum(1, (dur - t) / 0.15) * np.exp(-t / 1.3)
    return x / (np.abs(x).max() + 1e-9)


def _celesta(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.75) + 0.30 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t / 0.13) + 0.10 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.4)
    return x * np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.05)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 11, **_) -> np.ndarray:
    """drums_on: spans with a soft waltz beat; hush: only strings, a few notes."""
    bar = total_s / BARS; e = bar / 6
    n = int(total_s * SR) + 5 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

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

    for b in range(BARS):
        t0 = b * bar; mid = t0 + bar / 2
        root, st, fig = CH[PROG[b]]
        q, dr, back = inside(mid, hush), inside(mid, drums_on), 15 <= b <= 18
        put(get(("s", PROG[b]), lambda: _strings([hz(x) for x in st], bar + 1.3, np.random.default_rng(b), 1500)), t0 - 0.12 if b else 0, 0.10 if q else 0.15, send=0.55)
        put(get(("b", root), lambda: _sub(hz(root), bar)), t0, 0.08 if q else 0.15, send=0.05)
        for k in range(6):
            if q and k not in (0, 3):
                continue
            nm = fig[(5 - k) if back else k]                         # the harp turns round too
            put(get(("h", nm), lambda: _harp(hz(nm), 2.2)), t0 + k * e + rng.uniform(0, 0.010), (0.125 if k == 0 else 0.080) * (0.8 if q else 1), 0.30 + 0.07 * k, 0.55)
        for nm, s0, ln in PIANO.get(b, []):
            put(get(("p", nm), lambda: _felt(hz(nm), 2.6)), t0 + s0 * e, 0.20, 0.45, 0.45)
        for nm, s0, ln in REV.get(b, []):                             # a reversed piano swells INTO the note, then a soft touch lands it
            x = get(("r", nm, ln), lambda: _felt(hz(nm), ln * e + 0.12)[::-1] * np.minimum(1, np.arange(int((ln * e + 0.12) * SR))[::-1] / (0.012 * SR)))
            put(x, t0 + s0 * e - 0.12, 0.20, 0.55, 0.6); put(get(("p", nm), lambda: _felt(hz(nm), 2.6)), t0 + (s0 + ln) * e, 0.05, 0.45, 0.5)
        for nm, s0, ln in CELESTA.get(b, []):
            put(get(("x", nm), lambda: _celesta(hz(nm), 2.0)), t0 + s0 * e, 0.070, 0.62, 0.9)
        for nm, s0, ln in CELLO.get(b, []):
            put(get(("c", nm, ln), lambda: _cello(hz(nm), ln * e)), t0 + s0 * e, 0.105, 0.40, 0.5)
        if dr:
            put(_taiko(rng, 50, 0.36), t0, 0.20, 0.5, 0.3)
            for k in (2, 4):
                put(_brush(rng), t0 + k * e, 0.030, 0.4 + 0.05 * k, 0.25); put(_taiko(rng, 72, 0.14), t0 + k * e, 0.055, 0.56, 0.3)
    # a wide soft hall
    ir_n = int(4.2 * SR); hall = np.zeros_like(wet)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.95 * SR)); ir[: int(0.018 * SR)] *= 0.1
        ir = _f("low", 5200, _f("high", 160, ir)); ir /= np.sqrt((ir ** 2).sum())
        hall[:, c] = oaconvolve(wet[:, c], ir)[:n]
    out = _f("low", 9000, dry * 0.8 + hall * 1.1, 2)
    m = int(total_s * SR)
    tail = out[m:].copy(); out = out[:m]
    out[: len(tail)] += tail                                       # what still rings past the end wraps onto the start
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    sf.write("audio/music_preview.wav", bed(71.92, drums_on=[(14, 28), (52, 60)]), SR)
