"""
tools/music.py -- a generated music bed (no samples, no licences) for the Inca Short: high, thin mountain air in E minor
pentatonic, the scale of Andean songs. A low drone, a warm string pad (Em - C - G - D), a charango-like plucked line, a
breathy cane flute (quena) with the tune, and a soft skin drum (bombo) with a seed rattle in the middle of the film only,
so the end flows back into the start.

32 bars over the film, whole phrases of four: the bed loops seamlessly with the picture.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1].replace("Eb", "D#").replace("Bb", "A#"), int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# root (bass), pad voicing, charango line (eighths)
CHORDS = [
    ("E2", ["B2", "E3", "G3", "B3"], ["E4", "B4", "G4", "B4", "E5", "B4", "G4", "B4"]),
    ("C2", ["C3", "G3", "B3", "E4"], ["C4", "G4", "E4", "G4", "B4", "G4", "E4", "G4"]),
    ("G1", ["B2", "D3", "G3", "D4"], ["D4", "B4", "G4", "B4", "D5", "B4", "G4", "B4"]),
    ("D2", ["A2", "D3", "G3", "A3"], ["D4", "A4", "G4", "A4", "D5", "A4", "G4", "A4"]),
]
# the flute's tune: two phrases of four bars, (note, eighth it starts on, eighths it lasts)
TUNES = [
    [[("B4", 0, 3), ("D5", 3, 1), ("E5", 4, 4)], [("E5", 0, 2), ("D5", 2, 1), ("B4", 3, 1), ("G4", 4, 4)], [("G4", 0, 2), ("A4", 2, 1), ("B4", 3, 1), ("D5", 4, 4)], [("B4", 0, 1), ("A4", 1, 5)]],
    [[("E5", 0, 3), ("G5", 3, 1), ("E5", 4, 2), ("D5", 6, 2)], [("E5", 0, 2), ("D5", 2, 2), ("B4", 4, 4)], [("D5", 0, 2), ("B4", 2, 1), ("A4", 3, 1), ("G4", 4, 4)], [("A4", 0, 2), ("B4", 2, 1), ("A4", 3, 5)]],
]


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _pad(freqs, dur, rng):
    n = int(dur * SR); t = np.arange(n) / SR
    L, R = np.zeros(n), np.zeros(n)
    for f in freqs:
        for det, pan in ((-0.07, 0.25), (0.0, 0.5), (0.08, 0.75)):
            ff = f * 2 ** (det / 12)
            ph = rng.uniform(0, 1)
            saw = 2 * ((ff * t + ph) % 1) - 1
            L += saw * (1 - pan); R += saw * pan
    x = np.stack([L, R], 1)
    x = _lp(x, 1400, 2)
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9)
    return x * env[:, None] / (np.abs(x).max() + 1e-9)


def _charango(f, dur, bright=1.0):
    """A charango-like pluck: two nylon strings an octave apart (Karplus-Strong), a finger click, a small bright box."""
    rng = np.random.default_rng(int(f * 10))
    n = int(dur * SR); N = max(2, int(round(SR / f)))
    buf = sosfilt(butter(2, min(0.45 * SR, 4000 * bright), btype="low", fs=SR, output="sos"), rng.uniform(-1, 1, N))
    out = np.zeros(n)
    for k in range(0, n, N):
        m = min(N, n - k)
        out[k:k + m] = buf[:m]
        buf = 0.4975 * (buf + np.roll(buf, -1))
    t = np.arange(n) / SR
    body = sosfilt(butter(2, [350, 3400], btype="band", fs=SR, output="sos"), out)
    N2 = max(2, N // 2); b2 = sosfilt(butter(2, 5200, btype="low", fs=SR, output="sos"), rng.uniform(-1, 1, N2)); o2 = np.zeros(n)
    for k in range(0, n, N2):
        m = min(N2, n - k); o2[k:k + m] = b2[:m]; b2 = 0.494 * (b2 + np.roll(b2, -1))
    x = 0.45 * out + 0.8 * body + 0.42 * o2 + rng.normal(0, 1, n) * np.exp(-t / 0.0015) * 0.25
    x *= np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _quena(f, dur, hold):
    """A cane flute: a breathy tone that scoops up into the note, a slow vibrato that grows, and lets go after `hold`."""
    rng = np.random.default_rng(int(f))
    n = int(dur * SR); t = np.arange(n) / SR
    vib = (1 + 0.007 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - 0.25) / 0.5, 0, 1)) * 2 ** (-0.55 * np.exp(-t / 0.035) / 12)
    ph = np.cumsum(f * vib) / SR
    tone_ = np.sin(2 * np.pi * ph) + 0.26 * np.sin(4 * np.pi * ph) + 0.13 * np.sin(6 * np.pi * ph) + 0.04 * np.sin(8 * np.pi * ph)
    breath = sosfilt(butter(2, [f * 0.9, min(f * 5, 9000)], btype="band", fs=SR, output="sos"), rng.normal(0, 1, n)) * (0.30 + 0.9 * np.exp(-t / 0.05))
    env = np.minimum(1, t / 0.07) * (0.85 + 0.15 * np.exp(-t / 0.3)) * np.where(t > hold, np.exp(-(t - hold) / 0.09), 1) * np.minimum(1, (dur - t) / 0.1)
    x = (tone_ + breath) * env
    return x / (np.abs(x).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2 * t)
    env = np.minimum(1, t / 0.05) * np.exp(-t / 1.6) * np.minimum(1, (dur - t) / 0.1)
    return x * env


def _kick(rng):
    """The bombo: a big soft skin drum, a low thump that drops in pitch."""
    m = int(0.5 * SR); tt = np.arange(m) / SR
    x = np.sin(2 * np.pi * np.cumsum(70 + 60 * np.exp(-tt / 0.025)) / SR) * np.exp(-tt / 0.28)
    skin = sosfilt(butter(2, [150, 900], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.02) * 0.3
    return x + skin


def _rim(rng):
    """The bombo's wooden rim."""
    m = int(0.25 * SR); tt = np.arange(m) / SR
    slap_ = sosfilt(butter(2, [900, 5000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.018)
    return slap_ + np.sin(2 * np.pi * 620 * tt) * np.exp(-tt / 0.022) * 0.9


def _shaker(rng):
    """A rattle of dried seed pods."""
    m = int(0.08 * SR); tt = np.arange(m) / SR
    return sosfilt(butter(2, 6000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.minimum(1, tt / 0.01) * np.exp(-tt / 0.03)


def _drone(dur, rng):
    """A low E drone with its fifth, slowly beating."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros((n, 2))
    for f, g in ((hz("E2"), 1.0), (hz("B2"), 0.4), (hz("E3"), 0.3)):
        for c, det in ((0, -0.04), (1, 0.05)):
            ff = round(f * 2 ** (det / 12) * dur) / dur          # a whole number of cycles: the drone loops seamlessly
            saw = 2 * ((ff * t + rng.uniform(0, 1)) % 1) - 1
            x[:, c] += saw * g
    x = _lp(np.concatenate([x, x, x]), 700, 2)[n:2 * n]           # filtered as a loop (no start-up transient)
    return x / (np.abs(x).max() + 1e-9)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 7, **_) -> np.ndarray:
    bars = 32                                                      # ~107 bpm
    bar = total_s / bars
    e = bar / 8                                                    # an eighth note
    n = int(total_s * SR) + 4 * SR
    out = np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, t0, g, pan=0.5):
        i = max(0, int(t0 * SR)); end = min(n, i + len(x))
        if end <= i:
            return
        seg = x[: end - i]
        if seg.ndim == 1:
            out[i:end, 0] += seg * g * (1 - pan) * 2 ** 0.5; out[i:end, 1] += seg * g * pan * 2 ** 0.5
        else:
            out[i:end] += seg * g

    cache: dict = {}
    put(_drone(total_s, rng), 0, 0.09)
    for b in range(bars):
        t0 = b * bar
        root, pad, arp = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in pad], bar + 1.0, np.random.default_rng(b % 4))
        put(cache[key], t0, 0.12 if quiet else 0.16)
        key = ("sub", root)
        if key not in cache:
            cache[key] = _sub(hz(root), bar * 0.5 + 0.2)
        for k in (0, 4):
            put(cache[key], t0 + k * e, 0.1 if quiet else 0.2)
        # the arpeggio (sparser in the hush)
        for k in range(8):
            if quiet and k % 2:
                continue
            nm = arp[k]
            key = ("chr", nm)
            if key not in cache:
                cache[key] = _charango(hz(nm), 1.1)
            put(cache[key], t0 + k * e, (0.06 if k % 4 else 0.08) * (0.6 if quiet else 1), 0.3 + 0.4 * (k % 3) / 2)
        # the flute: whole phrases of four bars, two on and one off; it stays out of the hook's first bars and of the loop seam
        phrase = b // 4
        if phrase in (1, 2, 4, 6) or (quiet and phrase != 0 and b < bars - 1):
            for nm, st, ln in TUNES[phrase % 2][b % 4]:
                key = ("quena", nm, ln)
                if key not in cache:
                    cache[key] = _quena(hz(nm), ln * e + 0.4, ln * e * 0.94)
                put(cache[key], t0 + st * e, 0.075, 0.55)
        # the beat: the middle of the film only
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k in range(8):
                if k in (0, 3, 4):
                    put(_kick(rng), t0 + k * e, 0.24 if k in (0, 4) else 0.14)
                if k in (2, 6) or (k == 7 and b % 2):
                    put(_rim(rng), t0 + k * e, 0.07 if k in (2, 6) else 0.045, 0.62)
                put(_shaker(rng), t0 + k * e + (0.012 if k % 2 else 0), 0.015 + 0.01 * (k % 2), 0.35)
    out = _lp(out, 9000, 2)
    # a big soft hall
    ir_n = int(2.6 * SR)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.75 * SR))
        ir = sosfilt(butter(2, 4500, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.72 * out[:, c] + 0.28 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: min(m, len(tail))] += tail[:m]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
