"""
tools/music.py -- a generated music bed (no samples, no licences): a warm, curious groove with a Brazilian lilt for
the buried ant city. 4/4 in A minor, Am9 - Fmaj7 - Cmaj9 - Em7; a marimba ostinato in eighths, a round plucked bass,
a soft string pad, a ganza shaker in sixteenths, a kalimba tune in the middle phrases, and a soft surdo and a
woodblock clave in the middle of the film only, so the end flows back into the start.

The tempo is set so a whole number of 4-bar phrases fills the video: the bed loops seamlessly with the picture.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000

NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


def _sos(kind, f, order=2):
    return butter(order, f, btype=kind, fs=SR, output="sos")


# root, then the voicing (low to high)
CHORDS = [["A2", "E3", "G3", "B3", "C4", "E4"],     # Am9
          ["F2", "C3", "E3", "A3", "C4", "E4"],     # Fmaj7
          ["C3", "G3", "B3", "D4", "E4", "G4"],     # Cmaj9
          ["E2", "B2", "D3", "G3", "B3", "D4"]]     # Em7
OSTINATO = [2, 4, 5, 3, 5, 4, 2, 4]                 # marimba, chord tones in eighths
BASS = [(0, 0, 1.0), (6, 1, 0.6), (8, 0, 0.85), (14, 1, 0.5)]   # (sixteenth, chord index, level)
# the kalimba tune: two 4-bar phrases of (note, sixteenths)
TUNE = [
    [("E5", 4), ("C5", 2), ("D5", 2), ("E5", 4), ("G5", 4)], [("A5", 6), ("G5", 2), ("E5", 4), ("C5", 4)],
    [("D5", 4), ("E5", 2), ("G5", 2), ("B5", 4), ("A5", 4)], [("G5", 6), ("E5", 2), ("D5", 4), ("B4", 4)],
    [("A4", 4), ("C5", 4), ("E5", 4), ("A5", 4)], [("G5", 4), ("E5", 4), ("C5", 4), ("A4", 4)],
    [("B4", 4), ("D5", 4), ("G5", 4), ("E5", 4)], [("D5", 8), ("B4", 8)],
]
CLAVE = [0, 3, 6, 10, 13]                           # a bossa-style clave over one bar of sixteenths
SHAKER = [1.0, 0.35, 0.6, 0.4] * 4                  # ganza accents


def _marimba(f: float, dur: float = 1.2) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    d = 0.5 * (220 / f) ** 0.4
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / d) + 0.22 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t / (d * 0.18))
         + 0.06 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t / 0.02))
    click = sosfilt(_sos("low", 2500), np.random.default_rng(int(f)).normal(0, 1, n)) * np.exp(-t / 0.002) * 0.25
    x = (x + click) * np.minimum(1, t / 0.002)
    return x / (np.abs(x).max() + 1e-9)


def _kalimba(f: float, dur: float = 1.6) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.7) + 0.3 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t / 0.08)
         + 0.12 * np.sin(2 * np.pi * 2.0 * f * t + 0.5) * np.exp(-t / 0.25))
    x *= np.minimum(1, t / 0.003) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _bass(f: float, dur: float = 0.9) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.12) + 0.1 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.05)
    x *= np.minimum(1, t / 0.006) * np.exp(-t / 0.45) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _pad(freqs, dur: float, seed: int) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.004, 0.0, 0.0045):
            ph = (f * (1 + det) * t + r.uniform()) % 1
            x += 2 * ph - 1
    x = sosfilt(_sos("low", 1100), x)
    x *= 0.9 + 0.1 * np.sin(2 * np.pi * 0.3 * t + seed)
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return x * env / (np.abs(x).max() + 1e-9)


def _shaker(rng) -> np.ndarray:
    m = int(0.06 * SR); tt = np.arange(m) / SR
    x = sosfilt(_sos("band", [4500, 11000]), rng.normal(0, 1, m)) * np.minimum(1, tt / 0.006) * np.exp(-tt / 0.018)
    return x / (np.abs(x).max() + 1e-9)


def _surdo(rng, open_=True) -> np.ndarray:
    m = int(0.7 * SR); tt = np.arange(m) / SR
    f = 58 + 40 * np.exp(-tt / 0.025)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / (0.32 if open_ else 0.08))
    x += sosfilt(_sos("band", [150, 900]), rng.normal(0, 1, m)) * np.exp(-tt / 0.006) * 0.3
    return x / (np.abs(x).max() + 1e-9)


def _block(rng) -> np.ndarray:
    m = int(0.12 * SR); tt = np.arange(m) / SR
    x = np.sin(2 * np.pi * 1180 * tt) * np.exp(-tt / 0.025) + 0.4 * np.sin(2 * np.pi * 2650 * tt) * np.exp(-tt / 0.01)
    return x / (np.abs(x).max() + 1e-9)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.2 / 4)) * 4)        # whole 4-bar phrases (about 110 bpm)
    bar = total_s / bars
    s16 = bar / 16
    n = int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, t, gl, gr):
        i = max(0, int(round(t * SR))); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}

    def get(key, fn):
        if key not in cache:
            cache[key] = fn()
        return cache[key]

    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        drums = inside(t0 + bar / 2, drums_on) and not quiet
        # pad (always; softer in a hush)
        put(get(("pad", b % 4), lambda: _pad([hz(x) for x in ch[2:5]], bar + 0.6, b % 4)) * (0.06 if quiet else 0.09), t0 - 0.1, 0.95, 1.0)
        # bass
        for pos, idx, lv in BASS:
            nm = ch[idx]
            put(get(("bass", nm), lambda: _bass(hz(nm))) * 0.16 * lv * (0.5 if quiet else 1), t0 + pos * s16, 1, 1)
        if quiet:
            continue
        # marimba ostinato in eighths (swung a hair)
        for k, idx in enumerate(OSTINATO):
            nm = ch[idx]
            f = hz(nm) * 2
            pan = 0.5 + 0.22 * np.sin(k * 0.9 + b * 0.5)
            lv = (0.11 if k % 4 == 0 else 0.075) * (0.85 + 0.15 * rng.random())
            put(get(("m", nm), lambda: _marimba(f)) * lv, t0 + k * 2 * s16 + (0.012 if k % 2 else 0), 1 - pan, pan)
        # shaker in sixteenths
        for k in range(16):
            put(_shaker(rng) * 0.03 * SHAKER[k] * (1.3 if drums else 0.8), t0 + k * s16 + (0.008 if k % 2 else 0), 0.55, 0.75)
        # the kalimba tune: the middle phrases only (so the loop seam is just marimba, bass and pad)
        if 8 <= b < bars - 8:
            pos = 0
            for nm, d in TUNE[b % 8]:
                put(get(("k", nm), lambda: _kalimba(hz(nm))) * 0.06, t0 + pos * s16, 0.75, 0.55)
                pos += d
        # surdo and clave: the middle of the film only
        if drums:
            put(_surdo(rng, False) * 0.10, t0, 1, 1)
            put(_surdo(rng, True) * 0.16, t0 + 4 * s16, 1, 1)
            put(_surdo(rng, False) * 0.08, t0 + 8 * s16, 1, 1)
            put(_surdo(rng, True) * 0.14, t0 + 12 * s16, 1, 1)
            for k in CLAVE:
                put(_block(rng) * 0.035, t0 + k * s16, 0.6, 0.8)
    out = np.stack([L, R], 1)
    out = sosfilt(_sos("low", 9000), out, axis=0)
    ir_n = int(1.8 * SR)
    for c in range(2):                                         # a warm room
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.38 * SR))
        ir = sosfilt(_sos("low", 3800), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.8 * out[:, c] + 0.2 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 3 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    from pathlib import Path
    import soundfile as sf
    root = Path(__file__).resolve().parents[1]
    d = json.loads((root / "renders/cache/scene.json").read_text())
    A = d["anchors"]
    x = bed(d["duration"], drums_on=[(A["hook_end"], A["asteroid"] - 0.6)], hush=[(A["asteroid"] - 0.6, A["dinos"] + 0.3)])
    sf.write(root / "audio" / "music_preview.wav", x, SR)
    print(f"  music: {len(x) / SR:.2f} s, bar {d['duration'] / max(4, int(round(d['duration'] / 2.2 / 4)) * 4):.3f} s")
