"""
tools/music.py -- a generated music bed (no samples, no licences) for the Seed Vault Short: a cold, hopeful Nordic
score in D minor. Felt piano, warm strings, a cello line, a music box for the frozen seeds, a deep drone and soft
low drums that enter with the backup for the world and with the Syrian seeds.

28 bars of 4/4 over the film (about 95 bpm), so two bars are exactly the hook and the bed loops with the picture.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS = 28
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1].replace("Bb", "A#").replace("Eb", "D#"), int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# chord: bass, strings, piano figure (eighths; None = rest)
CH = {
    "Dm": ("D2", ["A2", "D3", "F3", "A3"], ["D4", "A4", "F4", "A4", "D5", "A4", "F4", "A4"]),
    "Bb": ("Bb1", ["Bb2", "D3", "F3", "Bb3"], ["D4", "Bb4", "F4", "Bb4", "D5", "Bb4", "F4", "Bb4"]),
    "F": ("F2", ["A2", "C3", "F3", "A3"], ["C4", "A4", "F4", "A4", "C5", "A4", "F4", "A4"]),
    "C": ("C2", ["G2", "C3", "E3", "G3"], ["C4", "G4", "E4", "G4", "C5", "G4", "E4", "G4"]),
    "Gm": ("G1", ["Bb2", "D3", "G3", "Bb3"], ["D4", "Bb4", "G4", "Bb4", "D5", "Bb4", "G4", "Bb4"]),
    "A": ("A1", ["A2", "C#3", "E3", "A3"], ["C#4", "A4", "E4", "A4", "C#5", "A4", "E4", "A4"]),
    "Am": ("A1", ["A2", "C3", "E3", "A3"], ["C4", "A4", "E4", "A4", "C5", "A4", "E4", "A4"]),
}
#      hook        the vault                  lost (war, flood, fire)  the backup              seal (frozen)
PROG = ["Dm", "Bb", "F", "C", "Dm", "Bb", "Gm", "A", "Bb", "F", "C", "Dm", "Bb", "F", "Gm",
        # power out         Syria: out, grown, back        water             rebuilt, storm, harvest
        "Dm", "Bb", "Am", "Dm", "Bb", "F", "C", "Gm", "Dm", "A", "Bb", "F", "C"]
# cello melody: bar -> [(note, start eighth, length)]
CELLO = {0: [("D3", 0, 5), ("F3", 5, 3)], 1: [("F3", 0, 3), ("E3", 3, 1), ("D3", 4, 4)], 3: [("E3", 0, 4), ("G3", 4, 4)], 4: [("F3", 0, 6), ("E3", 6, 2)], 5: [("D3", 0, 8)],
         8: [("F3", 0, 4), ("Bb3", 4, 4)], 9: [("A3", 0, 6), ("C4", 6, 2)], 10: [("G3", 0, 4), ("E3", 4, 4)], 18: [("D3", 0, 4), ("A3", 4, 4)], 19: [("Bb3", 0, 6), ("A3", 6, 2)],
         20: [("A3", 0, 3), ("C4", 3, 5)], 21: [("G3", 0, 4), ("E4", 4, 4)], 24: [("E3", 0, 8)], 25: [("F3", 0, 4), ("D4", 4, 4)], 26: [("C4", 0, 5), ("A3", 5, 3)], 27: [("G3", 0, 4), ("E3", 4, 4)]}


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


def _box(f, dur):
    """A music box: a struck steel tine."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.9) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.22) + 0.15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.06)
    return x * np.minimum(1, t / 0.001) * np.minimum(1, (dur - t) / 0.05)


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


def _drone(dur, rng):
    """A deep D with its fifth. Every partial has a whole number of cycles, so it loops without a seam."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros((n, 2))
    for f, g in ((hz("D1"), 0.8), (hz("D2"), 1.0), (hz("A2"), 0.35)):
        for c, det in ((0, -0.05), (1, 0.05)):
            ff = round(f * 2 ** (det / 12) * dur) / dur
            saw = 2 * ((ff * t + rng.uniform(0, 1)) % 1) - 1
            x[:, c] += saw * g
    lfo = 1 + 0.25 * np.sin(2 * np.pi * round(dur / 9.0) / dur * t)
    x = _f("low", 420, np.concatenate([x, x, x]), 2)[n:2 * n] * lfo[:, None]
    return x / (np.abs(x).max() + 1e-9)


def bed(total_s: float, drums_on: list = (), hush: list = (), box: list = (), full: list = (), seed: int = 11, **_) -> np.ndarray:
    """drums_on: spans with drums; hush: only drone and a few notes; box: the music box plays; full: big strings."""
    bar = total_s / BARS; e = bar / 8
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

    put(_drone(total_s, rng), 0, 0.075, send=0.0)
    for b in range(BARS):
        t0 = b * bar; mid = t0 + bar / 2
        root, st, fig = CH[PROG[b]]
        q, dr, bx, fu = inside(mid, hush), inside(mid, drums_on), inside(mid, box), inside(mid, full)
        put(get(("s", PROG[b], fu), lambda: _strings([hz(x) for x in st] + ([hz(st[-1]) * 2] if fu else []), bar + 1.4, np.random.default_rng(b), 2300 if fu else 1300)), t0 - 0.15 if b else 0, 0.040 if q else 0.25 if fu else 0.115, send=0.5)
        put(get(("b", root), lambda: _sub(hz(root), bar)), t0, 0.055 if q else 0.19 if fu else 0.15, send=0.05)
        if dr:
            put(get(("b2", root), lambda: _sub(hz(root), bar / 2)), t0 + 5 * e, 0.12, send=0.05)
        for k in range(8):
            if q and k not in (0, 3):
                continue
            if b < 2 and k not in (0, 3, 6):
                continue
            nm = fig[k]
            put(get(("p", nm), lambda: _felt(hz(nm), 2.6)), t0 + k * e + rng.uniform(0, 0.012), (0.115 if k in (0, 4) else 0.075) * (0.85 if q else 1.15 if fu else 1), 0.35 + 0.3 * (k % 3) / 2, 0.45)
        if bx:
            for k in range(8):
                nm = fig[(k * 3) % 8]
                if (k * 5 + b) % 8 < 5:
                    put(get(("x", nm), lambda: _box(hz(nm) * 2, 1.8)), t0 + k * e, 0.040, 0.25 + 0.5 * ((k * 3) % 5) / 4, 0.9)
        for nm, s0, ln in CELLO.get(b, []):
            put(get(("c", nm, ln), lambda: _cello(hz(nm), ln * e)), t0 + s0 * e, 0.115, 0.42, 0.5)
        if dr:
            for k, g in ((0, 0.34), (3, 0.16), (4, 0.26), (6, 0.12 if b % 2 else 0.0), (7, 0.16 if b % 2 else 0.0)):
                if g:
                    put(_taiko(rng, 52 if k in (0, 4) else 66, 0.42 if k in (0, 4) else 0.25), t0 + k * e, g, 0.5 + 0.08 * (k % 3 - 1), 0.35)
            for k in range(16):
                put(_brush(rng), t0 + k * e / 2, 0.020 if k % 4 == 2 else 0.010, 0.62 if k % 2 else 0.4, 0.2)
    # a big cold hall
    ir_n = int(4.2 * SR); hall = np.zeros_like(wet)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.95 * SR)); ir[: int(0.018 * SR)] *= 0.1
        ir = _f("low", 5200, _f("high", 160, ir)); ir /= np.sqrt((ir ** 2).sum())
        hall[:, c] = oaconvolve(wet[:, c], ir)[:n]
    out = _f("low", 11000, dry * 0.8 + hall * 1.1, 2)
    m = int(total_s * SR)
    tail = out[m:].copy(); out = out[:m]
    out[: len(tail)] += tail                                       # what still rings past the end wraps onto the start
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    sf.write("audio/music_preview.wav", bed(71.0, drums_on=[(20, 28), (45, 55)]), SR)
