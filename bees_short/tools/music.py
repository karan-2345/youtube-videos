"""
tools/music.py -- a generated music bed (no samples, no licences) for the bees Short: a warm, cinematic 4/4 in
B minor, Bm7 - Gmaj7 - Dmaj9 - A, with a wooden marimba arpeggio (modal synthesis), a soft detuned pad, a round bass,
a celesta tune in the middle phrases, and light drums (kick, rim, shaker) only where the film moves fast, so the end
flows back into the start.

The tempo is set so a whole number of 4-bar phrases fills the video (about 98 bpm): the bed loops with the picture.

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


# bass, pad voicing, arpeggio notes
CHORDS = [
    ("B1", ["D3", "F#3", "A3", "B3"], ["B3", "D4", "F#4", "A4"]),
    ("G1", ["D3", "F#3", "G3", "B3"], ["G3", "B3", "D4", "F#4"]),
    ("D2", ["F#3", "A3", "C#4", "E4"], ["D4", "F#4", "A4", "E5"]),
    ("A1", ["E3", "A3", "B3", "C#4"], ["A3", "C#4", "E4", "B4"]),
]
ARP = [0, 1, 2, 3, 2, 1, 2, 3]                       # eighths
# the celesta tune: two 4-bar phrases of (note, beats)
TUNE = [
    [("F#5", 3), ("E5", 1)], [("D5", 3), ("B4", 1)], [("A4", 2), ("C#5", 1), ("E5", 1)], [("C#5", 4)],
    [("B5", 2), ("A5", 1), ("F#5", 1)], [("G5", 2), ("F#5", 1), ("D5", 1)], [("E5", 2), ("F#5", 1), ("A5", 1)], [("E5", 4)],
]


def _env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.minimum(1, (n / SR - t) / d)


def _marimba(f: float, dur: float = 1.6) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for ratio, g, tau in ((1, 1.0, 0.45), (3.93, 0.35, 0.12), (9.2, 0.1, 0.04)):
        if f * ratio < SR / 2.2:
            x += np.sin(2 * np.pi * f * ratio * t) * g * np.exp(-t / tau)
    click = np.random.default_rng(int(f)).normal(0, 1, n) * np.exp(-t / 0.002) * 0.08
    x = x + sosfilt(butter(2, 3000, btype="low", fs=SR, output="sos"), click)
    return x * _env(n, 0.002, 0.05) / (np.abs(x).max() + 1e-9)


def _celesta(f: float, dur: float) -> np.ndarray:
    n = int((dur + 1.2) * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.3)
         + 0.12 * np.sin(2 * np.pi * 4.07 * f * t) * np.exp(-t / 0.05))
    x *= np.exp(-t / 0.9)
    return x * _env(n, 0.003, 0.2) / (np.abs(x).max() + 1e-9)


def _pad(freqs, dur: float, seed: int) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.006, 0.0, 0.0065):
            ph = (f * (1 + det) * t + r.random()) % 1
            x += 2 * ph - 1
    x = sosfilt(butter(2, 1400, btype="low", fs=SR, output="sos"), x)
    x *= 0.9 + 0.1 * np.sin(2 * np.pi * 0.35 * t + r.random() * 6)
    return x * _env(n, 0.5, 0.6) / (np.abs(x).max() + 1e-9)


def _bass(f: float, dur: float) -> np.ndarray:
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.1 * np.sin(2 * np.pi * 3 * f * t)
    x *= np.exp(-t / 0.9)
    return x * _env(n, 0.008, 0.08) / (np.abs(x).max() + 1e-9)


def _kick(rng):
    m = int(0.5 * SR); tt = np.arange(m) / SR
    f = 46 + 70 * np.exp(-tt / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.22) + rng.normal(0, 1, m) * np.exp(-tt / 0.003) * 0.15


def _rim(rng):
    m = int(0.3 * SR); tt = np.arange(m) / SR
    nz = sosfilt(butter(2, [900, 5000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.05)
    return nz + np.sin(2 * np.pi * 200 * tt) * np.exp(-tt / 0.04) * 0.6


def _shaker(rng):
    m = int(0.12 * SR); tt = np.arange(m) / SR
    return sosfilt(butter(2, 6000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.sin(np.pi * tt / tt[-1]) ** 2


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.45 / 4)) * 4)        # whole 4-bar phrases (~98 bpm)
    bar = total_s / bars
    q = bar / 4
    e = q / 2
    n = int(total_s * SR) + 4 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            L[i:end] += x[: end - i] * gl; R[i:end] += x[: end - i] * gr

    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        bass, voicing, arp = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        drums = inside(t0 + bar / 2, drums_on) and not quiet
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in voicing], bar + 0.7, b % 4)
        put(cache[key] * (0.16 if quiet else 0.12), int(t0 * SR), 0.95, 1.0)
        key = ("bass", bass)
        if key not in cache:
            cache[key] = _bass(hz(bass), q * 2.2)
        for k in ((0,) if quiet else (0, 2.5) if drums else (0, 2)):
            put(cache[key] * (0.1 if quiet else 0.22), int((t0 + k * q) * SR), 1, 1)
        if not quiet:
            for k in range(8):
                nm = arp[ARP[k]]
                key = ("m", nm)
                if key not in cache:
                    cache[key] = _marimba(hz(nm))
                pan = 0.5 + 0.25 * np.sin(k * 0.9 + b * 0.5)
                g = 0.11 if k % 2 == 0 else 0.075
                put(cache[key] * g, int((t0 + k * e) * SR), 1 - pan, pan)
            # the celesta tune, in the middle phrases only (so the loop seam is marimba and pad)
            if 4 <= b < bars - 4:
                pos = 0.0
                for nm, d in TUNE[b % 8]:
                    key = ("c", nm, d)
                    if key not in cache:
                        cache[key] = _celesta(hz(nm), d * q)
                    put(cache[key] * 0.06, int((t0 + pos * q) * SR), 0.6, 0.75)
                    pos += d
        if drums:
            for k in range(16):                                  # sixteenths
                s = t0 + k * e / 2
                if k in (0, 8, 11):
                    put(_kick(rng) * 0.2, int(s * SR), 1, 1)
                if k in (4, 12):
                    put(_rim(rng) * 0.07, int(s * SR), 0.9, 1)
                g = 0.03 if k % 2 == 0 else 0.016
                put(_shaker(rng) * g, int((s + (0.008 if k % 2 else 0)) * SR), 0.7, 1)
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 8000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(2.4 * SR)
    for c in range(2):                                             # a soft hall
        ir = np.random.default_rng(seed + c).normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.55 * SR))
        ir = sosfilt(butter(2, 4000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.78 * out[:, c] + 0.22 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    from pathlib import Path
    import soundfile as sf
    root = Path(__file__).resolve().parents[1]
    d = json.loads((root / "renders/cache/scene.json").read_text())
    cuts = dict(d["shots"]["cuts"])
    x = bed(d["duration"], drums_on=[(cuts["wax"], cuts["theory"]), (cuts["build"], cuts["end"])], hush=[(cuts["theory"], cuts["thermal"])])
    (root / "audio").mkdir(exist_ok=True)
    sf.write(root / "audio" / "music_preview.wav", x, SR)
    print("  music", x.shape, f"{len(x) / SR:.2f} s")
