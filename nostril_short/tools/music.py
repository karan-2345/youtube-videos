"""
tools/music.py -- a generated music bed (no samples, no licences) for the Nostril Short: light, curious, a little cheeky.
Two voices, one for each nostril: a marimba on the left and plucked strings on the right play the same figure. One of them is
always "blocked" (muffled and quiet) while the other is open, and they trade places when the nose does. Around them: upright
bass, finger snaps and brushes, a clarinet with the tune, warm strings, a celesta for the night.

30 bars of 4/4 over the film (about 2.36 s a bar, 102 bpm), A minor; the last bar leads back into the first, so the bed loops.

    bed(total_s, drums_on, hush, swaps) -> stereo (n, 2) float32, peak 0.5      swaps: [(time, open side 0 marimba / 1 plucked)]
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


# chord: bass root and fifth, strings, the figure (eight eighths)
CH = {
    "Am": ("A1", "E2", ["A2", "E3", "A3", "C4"], ["A3", "E4", "C5", "E4", "A4", "E4", "C5", "B4"]),
    "F": ("F1", "C2", ["F2", "C3", "A3", "C4"], ["F3", "C4", "A4", "C4", "F4", "C4", "A4", "G4"]),
    "C": ("C2", "G2", ["G2", "E3", "G3", "C4"], ["C4", "G4", "E5", "G4", "C5", "G4", "E5", "D5"]),
    "G": ("G1", "D2", ["G2", "D3", "G3", "B3"], ["G3", "D4", "B4", "D4", "G4", "D4", "B4", "A4"]),
    "Dm": ("D2", "A2", ["A2", "D3", "F3", "A3"], ["D4", "A4", "F5", "A4", "D5", "A4", "F5", "E5"]),
    "E7": ("E2", "B2", ["G#2", "D3", "E3", "B3"], ["E3", "B3", "G#4", "D4", "E4", "B3", "G#4", "B4"]),
}
#        hook, brain    press, harder         into the nose        order, flood, swell   it swaps      the day's work
PROG = ["Am", "E7", "Am", "F", "C", "Dm", "Am", "E7", "F", "Dm", "E7", "Am", "F", "C", "G",
        # balloons            it dries          rest, wet, over  smells         bed                 home
        "C", "G", "Am", "Dm", "E7", "Am", "F", "C", "F", "G", "Am", "F", "Dm", "Am", "E7"]
# the clarinet's tune, by bar: (note, start eighth, length)
TUNE = {2: [("A4", 0, 1.5), ("C5", 2, 1), ("B4", 3, 1), ("A4", 4, 2), ("E4", 6, 2)], 3: [("F4", 0, 1.5), ("A4", 2, 1), ("G4", 3, 1), ("F4", 4, 3)],
        11: [("A4", 0, 1), ("B4", 1, 1), ("C5", 2, 2), ("E5", 4, 3)], 12: [("D5", 0, 1.5), ("C5", 2, 1), ("A4", 3, 1), ("C5", 4, 3)],
        15: [("E5", 0, 1.5), ("G5", 2, 1), ("E5", 3, 1), ("C5", 4, 2), ("D5", 6, 2)], 16: [("D5", 0, 1.5), ("B4", 2, 1), ("D5", 3, 1), ("G5", 4, 3)], 17: [("E5", 0, 3), ("C5", 4, 2), ("A4", 6, 2)],
        22: [("G4", 0, 2), ("C5", 2, 2), ("E5", 4, 4)], 23: [("F5", 0, 1.5), ("E5", 2, 1), ("C5", 3, 1), ("A4", 4, 3)], 24: [("B4", 0, 3), ("D5", 4, 3)], 28: [("A4", 0, 1.5), ("C5", 2, 1), ("B4", 3, 1), ("A4", 4, 3)]}
CEL = {1: [("E5", 0, 2), ("G#5", 2, 2), ("B5", 4, 4)], 7: [("B5", 0, 2), ("G#5", 4, 2)], 21: [("A5", 0, 2), ("C6", 4, 2)], 25: [("A5", 0, 2), ("E5", 2, 2), ("C6", 4, 3)], 26: [("A5", 0, 2), ("F5", 2, 2), ("C5", 4, 4)], 27: [("D5", 0, 2), ("F5", 2, 2), ("A5", 4, 4)]}
AIRY = {6, 7, 18, 19, 25, 26, 27}                                  # bars without bass and snaps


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


def _marimba(f, dur=1.1):
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(int(f))
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / (0.34 * (330 / f) ** 0.5)) + 0.28 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.05) + 0.07 * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t / 0.018) + 0.10 * _f("band", [400, 2600], rng.normal(0, 1, n)) * np.exp(-t / 0.006)
    return x * np.minimum(1, t / 0.0015) * np.minimum(1, (dur - t) / 0.05)


def _clarinet(f, dur):
    n = int((dur + 0.12) * SR); t = np.arange(n) / SR; vib = 0.0035 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) / 0.4, 0, 1); ph = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR
    br = np.clip(t / 0.05, 0, 1); x = sum(a * np.sin(k * ph) * br ** (k * 0.25) for k, a in ((1, 1.0), (2, 0.05), (3, 0.42), (5, 0.20), (7, 0.09), (9, 0.04)))
    x = x + 0.02 * _f("band", [1500, 5000], np.random.default_rng(int(f)).normal(0, 1, n)); env = np.minimum(1, t / 0.045) * np.clip((dur + 0.12 - t) / 0.14, 0, 1) * (0.88 + 0.12 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    x = _f("low", 3600, x * env); return x / (np.abs(x).max() + 1e-9)


def _bass(f, dur=0.9):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.10)) * np.exp(-t / 0.42) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.18) + 0.12 * np.sin(6 * np.pi * f * t) * np.exp(-t / 0.08)
    return x * np.minimum(1, t / 0.006) * np.minimum(1, (dur - t) / 0.08)


def _snap(rng):
    m = int(0.16 * SR); tt = np.arange(m) / SR; x = _f("band", [1300, 3600], rng.normal(0, 1, m)); return x / np.abs(x).max() * (np.exp(-tt / 0.012) + 0.5 * np.exp(-np.abs(tt - 0.011) / 0.004)) * 0.8


def bed(total_s: float, drums_on: list = (), hush: list = (), swaps: list = ((0.0, 0),), seed: int = 11, **_) -> np.ndarray:
    """drums_on: spans with bass, snaps and brushes; hush: only strings and a few notes; swaps: which of the two voices is open from when."""
    bar = total_s / BARS; e = bar / 8
    n = int(total_s * SR) + 5 * SR
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)
    open_at = lambda t: [s for a, s in swaps if a <= t][-1]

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
    muffle = lambda x: _f("low", 420, x, 2) * 1.2

    for b in range(BARS):
        t0 = b * bar; mid = t0 + bar / 2
        root, fifth, st, fig = CH[PROG[b]]
        q, dr, airy = inside(mid, hush), inside(mid, drums_on), b in AIRY
        put(get(("s", PROG[b], b in (18, 19)), lambda: _strings([hz(x) for x in st], bar + 1.1, np.random.default_rng(b), 1100 if q else 1500)), t0 - 0.12 if b else 0, 0.075 if q else 0.095 if dr else 0.12, send=0.55)
        if not (q or airy):
            for k, nm in ((0, root), (3, root), (4, fifth), (7, fifth)) if dr else ((0, root), (4, fifth)):
                put(get(("b", nm), lambda: _bass(hz(nm))), t0 + k * e, 0.23 if k in (0, 4) else 0.13, 0.5, 0.05)
        else:
            put(get(("sub", root), lambda: _sub(hz(root), bar)), t0, 0.07, send=0.05)
        for k in range(8):                                          # the two voices, one eighth apart
            if (q and k % 2) or (airy and k in (3, 5, 7)):
                continue
            nm = fig[k]; tk = t0 + k * e + rng.uniform(0, 0.007); o = open_at(tk); acc = 1.0 if k in (0, 4) else 0.72; lv = 0.55 if q else 0.8 if airy else 1.0
            put(get(("m", nm, o == 0), lambda: _marimba(hz(nm)) if o == 0 else muffle(_marimba(hz(nm)))), tk, (0.150 if o == 0 else 0.070) * acc * lv, 0.24, 0.35)
            if k % 2 == 0 or not (q or airy):
                nm2 = fig[(k + 2) % 8]; put(get(("h", nm2, o == 1), lambda: _harp(hz(nm2), 0.9) if o == 1 else muffle(_harp(hz(nm2), 0.9))), tk + e / 2, (0.140 if o == 1 else 0.065) * acc * lv, 0.78, 0.30)
        for nm, s0, ln in TUNE.get(b, []):
            put(get(("c", nm, ln), lambda: _clarinet(hz(nm), ln * e)), t0 + s0 * e, 0.092, 0.54, 0.45)
        for nm, s0, ln in CEL.get(b, []):
            put(get(("x", nm), lambda: _celesta(hz(nm), 2.0)), t0 + s0 * e, 0.075, 0.60, 0.9)
        if dr:
            put(_taiko(rng, 48, 0.20), t0, 0.15, 0.5, 0.12); put(_taiko(rng, 48, 0.18), t0 + 4.5 * e, 0.09, 0.5, 0.12)
            for k in (2, 6):
                put(_snap(rng), t0 + k * e, 0.085, 0.57, 0.40)
            for k in range(8):
                put(_brush(rng), t0 + k * e + (0.012 if k % 2 else 0), 0.024 if k % 2 else 0.013, 0.42, 0.15)
    # a small bright room, then a soft hall
    ir_n = int(2.6 * SR); hall = np.zeros_like(wet)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.48 * SR)); ir[: int(0.012 * SR)] *= 0.15
        ir = _f("low", 6500, _f("high", 200, ir)); ir /= np.sqrt((ir ** 2).sum())
        hall[:, c] = oaconvolve(wet[:, c], ir)[:n]
    out = _f("low", 11000, dry * 0.9 + hall * 0.85, 2)
    m = int(total_s * SR)
    tail = out[m:].copy(); out = out[:m]
    out[: len(tail)] += tail                                       # what still rings past the end wraps onto the start
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    sf.write("audio/music_preview.wav", bed(70.8, drums_on=[(4.72, 14.1), (25.9, 42.5), (51.9, 58.9), (66, 68.4)], hush=[(58.9, 66)], swaps=[(0, 0), (29, 1), (52.6, 0), (69.3, 0)]), SR)
