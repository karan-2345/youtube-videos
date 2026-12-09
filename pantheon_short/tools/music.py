"""
tools/music.py -- a generated music bed (no samples, no licences) for the Pantheon: calm and spacious, 4/4 in A minor,
Am - F - C - G, a harp arpeggio (Karplus-Strong), a soft church-organ pad (the Pantheon is a church), a plucked bass,
a wooden flute tune in the middle phrases, and a low frame drum with a shaker in the middle of the film only, so the
end flows back into the start.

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


CHORDS = [["A2", "E3", "A3", "C4", "E4"], ["F2", "C3", "F3", "A3", "C4"], ["C3", "G3", "C4", "E4", "G4"], ["G2", "D3", "G3", "B3", "D4"]]
ARP = [1, 2, 3, 4, 3, 2, 3, 2]                # eighths across the chord, up and back
# the flute tune: two 4-bar phrases (note, quarters); bar = 4 quarters
TUNE = [
    [("E5", 2), ("C5", 1), ("B4", 1)], [("A4", 3), ("C5", 1)], [("G4", 2), ("E5", 1), ("D5", 1)], [("D5", 4)],
    [("A4", 1), ("C5", 1), ("E5", 2)], [("F5", 2), ("E5", 1), ("C5", 1)], [("E5", 2), ("D5", 1), ("C5", 1)], [("B4", 2), ("D5", 2)],
]


def _ks(f: float, dur: float, seed: int, bright: float = 0.6, decay: float = 0.995) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    p = max(2, int(round(SR / f)))
    buf = r.uniform(-1, 1, p)
    for _ in range(3 - int(2 * bright)):
        buf = np.convolve(buf, np.ones(5) / 5, mode="same")
    buf -= buf.mean()
    out = np.empty(n)
    for i in range(n):
        j = i % p
        out[i] = buf[j]
        buf[j] = decay * (0.5 * buf[j] + 0.5 * buf[(j + 1) % p])
    t = np.arange(n) / SR
    body = sosfilt(butter(2, [120, 2600], btype="band", fs=SR, output="sos"), out)
    x = (0.5 * out + 0.7 * body) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _flute(f: float, dur: float, seed: int) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.005 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.35)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    breath = sosfilt(butter(2, [f * 0.9, min(f * 3, 9000)], btype="band", fs=SR, output="sos"), r.normal(0, 1, n)) * 0.12
    env = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.12) * (0.8 + 0.2 * np.minimum(1, t / 0.5))
    x = (tone + breath) * env
    return x / (np.abs(x).max() + 1e-9)


def _organ(freqs, dur: float) -> np.ndarray:
    """Soft flue pipes: 8' and 4' with a little 2', a slow swell, no tremolo."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for j, f in enumerate(freqs):
        for k, g in ((1, 1.0), (2, 0.45), (3, 0.12), (4, 0.18)):
            x += np.sin(2 * np.pi * f * k * t * (1 + 0.0007 * j) + j * k) * g
    x = sosfilt(butter(2, 2200, btype="low", fs=SR, output="sos"), x)
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.5)
    return x * env / (np.abs(x).max() + 1e-9)


def _drum(rng, low=True):
    m = int(0.6 * SR); tt = np.arange(m) / SR
    if low:
        f = 62 + 40 * np.exp(-tt / 0.03)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.22) + rng.normal(0, 1, m) * np.exp(-tt / 0.006) * 0.15
    x = sosfilt(butter(2, [3500, 9000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.025)
    return x


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 43, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / 2.86 / 4)) * 4)        # whole 4-bar phrases (about 84 bpm)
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
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _organ([hz(x) for x in ch[1:4]], bar + 0.6)
        put(cache[key] * (0.06 if quiet else 0.09), int(t0 * SR), 0.95, 1.0)
        # bass: root on 1, fifth on 3
        for k, nm in ((0, ch[0]), (2, ch[1])):
            key = ("bass", nm)
            if key not in cache:
                cache[key] = _ks(hz(nm) / 2, 1.8, 7, bright=0.3, decay=0.998)
            put(cache[key] * (0.06 if quiet else 0.12), int((t0 + k * q) * SR), 1, 1)
        if not quiet:
            # harp arpeggio (an octave up, ringing)
            for k in range(8):
                nm = ch[ARP[k]]
                f = hz(nm) * 2
                key = ("h", nm)
                if key not in cache:
                    cache[key] = _ks(f, 1.6, int(f), bright=0.75, decay=0.9985)
                pan = 0.5 + 0.25 * np.sin(k * 0.8 + b * 0.5)
                put(cache[key] * (0.07 if k in (0, 4) else 0.05), int((t0 + k * e) * SR), 1 - pan, pan)
            # the flute, from the second phrase until the last one (so the loop seam is just harp and organ)
            if 4 <= b < bars - 4:
                pos = 0
                for nm, d in TUNE[b % 8]:
                    key = ("f", nm, d)
                    if key not in cache:
                        cache[key] = _flute(hz(nm), d * q + 0.08, d)
                    put(cache[key] * 0.06, int((t0 + pos * q) * SR), 0.62, 0.5)
                    pos += d
        # frame drum and shaker: the middle of the film only
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k in range(4):
                put(_drum(rng, True) * (0.14 if k in (0, 2) else 0.06), int((t0 + k * q) * SR), 1, 0.95)
            for k in range(16):
                g = 0.022 if k % 2 == 0 else 0.012
                put(_drum(rng, False) * g, int((t0 + k * q / 4 + (0.008 if k % 2 else 0)) * SR), 0.8, 1)
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 7000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(3.2 * SR)
    for c in range(2):                                         # a big stone room
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.65 * SR))
        ir = sosfilt(butter(2, 3000, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.7 * out[:, c] + 0.3 * oaconvolve(out[:, c], ir)[:n]
    m = int(total_s * SR)
    tail = out[m:m + 4 * SR].copy()
    out = out[:m]
    out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
