"""
tools/music.py -- a generated music bed (no samples, no licences): synthwave in A minor, Am - F - C - G, about 109 bpm.
A wide detuned-saw pad, a pumping eighth-note saw bass, a 16th-note pulse arpeggio with a dotted-eighth echo, and (in
the middle of the film only) drums: a punchy kick, a gated snare, hats. Where the drums play, the pad and bass duck on
every kick (sidechain pump). The tempo is set so a whole number of 4-bar phrases fills the video, and the reverb tail
wraps round onto the start: the bed loops seamlessly with the picture.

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


CHORDS = [["A1", "A3", "C4", "E4", "A4"], ["F1", "F3", "A3", "C4", "F4"], ["C2", "G3", "C4", "E4", "G4"], ["G1", "G3", "B3", "D4", "G4"]]
ARP = [1, 2, 3, 4, 3, 2, 3, 4, 1, 2, 3, 4, 3, 4, 2, 3]     # 16ths through the chord


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def _saw(f, n, detune=0.0, phase=0.0):
    t = np.arange(n) / SR
    ph = (f * (1 + detune) * t + phase) % 1.0
    return 2 * ph - 1


def _pad(freqs, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for k, f in enumerate(freqs):
        for d in (-0.006, 0.0, 0.0065):
            x += _saw(f, n, d, phase=0.13 * k + d * 10)
    x = _lp(x, 1800, 2)
    env = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.3)
    return x * env / len(freqs)


def _bass(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = _saw(f, n) + 0.5 * _saw(f, n, 0.004)
    # a filter envelope: bright pluck that closes
    out = np.zeros(n)
    k = 6
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k
        out[a:b] = _lp(x, 300 + 1500 * np.exp(-((a + b) / 2 / SR) / 0.06))[a:b]
    out += 0.6 * np.sin(2 * np.pi * f * t)
    return out * np.minimum(1, t / 0.004) * np.exp(-t / 0.22) * np.minimum(1, (dur - t) / 0.01)


def _pluck(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sq = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + 0.5 * _saw(f, n, 0.003)
    return _lp(sq, 3200) * np.minimum(1, t / 0.002) * np.exp(-t / 0.09)


def _kick(rng):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 48 + 110 * np.exp(-t / 0.03)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    x += sosfilt(butter(2, [1500, 6000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, n)) * np.exp(-t / 0.004) * 0.4
    return x


def _snare(rng):
    n = int(0.42 * SR)
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05)
    noise = sosfilt(butter(2, [900, 8000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, n))
    gate = np.where(t < 0.28, 1.0, np.exp(-(t - 0.28) / 0.02))          # the 80s gated tail
    return (0.6 * tone + noise * np.exp(-t / 0.18) * gate) * 0.8


def _hat(rng, open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    t = np.arange(n) / SR
    x = sosfilt(butter(2, 7000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, n))
    return x * np.exp(-t / (0.06 if open_ else 0.012))


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 41, **_) -> np.ndarray:
    bars = max(4, int(round(total_s / (240 / 109) / 4)) * 4)   # whole 4-bar phrases at about 109 bpm
    bar = total_s / bars
    s16 = bar / 16
    n = int(total_s * SR) + 3 * SR
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, i, gl, gr, buf=None):
        i = max(0, i); end = min(n, i + len(x))
        if end > i:
            (buf or (L, R))[0][i:end] += x[: end - i] * gl; (buf or (L, R))[1][i:end] += x[: end - i] * gr

    # pad and bass go to their own bus so the kick can pump them
    PL, PR = np.zeros(n), np.zeros(n)
    pump = np.ones(n)
    cache: dict = {}
    for b in range(bars):
        t0 = b * bar
        ch = CHORDS[b % 4]
        quiet = inside(t0 + bar / 2, hush)
        drums = inside(t0 + bar / 2, drums_on) and not quiet
        key = ("pad", b % 4)
        if key not in cache:
            cache[key] = _pad([hz(x) for x in ch[1:5]], bar + 0.4)
        put(cache[key] * (0.10 if quiet else 0.16), int(t0 * SR), 0.85, 1.0, (PL, PR))
        # bass: eighths on the root, octave jump on the off-beat of beat 4
        for k in range(8):
            f = hz(ch[0]) * (2 if k == 7 else 1)
            key = ("bass", round(f, 2))
            if key not in cache:
                cache[key] = _bass(f, s16 * 2 * 0.95)
            put(cache[key] * (0.10 if quiet else 0.2), int((t0 + k * 2 * s16) * SR), 1, 1, (PL, PR))
        # arp: 16ths, an octave up, with a dotted-eighth echo panned across
        if not quiet:
            for k in range(16):
                nm = ch[ARP[k]]
                f = hz(nm) * 2
                key = ("arp", nm)
                if key not in cache:
                    cache[key] = _pluck(f, 0.3)
                g = 0.075 if k % 4 == 0 else 0.05
                i = int((t0 + k * s16) * SR)
                put(cache[key] * g, i, 0.8, 0.6)
                put(cache[key] * g * 0.45, i + int(3 * s16 * SR), 0.35, 0.95)
                put(cache[key] * g * 0.2, i + int(6 * s16 * SR), 0.9, 0.3)
        if drums:
            for beat in range(4):
                tb = t0 + beat * 4 * s16
                if beat in (0, 2):
                    put(_kick(rng) * 0.34, int(tb * SR), 1, 1)
                    i0 = int(tb * SR); m = int(0.25 * SR)
                    if i0 + m < n:
                        pump[i0:i0 + m] = np.minimum(pump[i0:i0 + m], 0.45 + 0.55 * np.sin(np.linspace(0, np.pi / 2, m)))
                if beat in (1, 3):
                    put(_snare(rng) * 0.16, int(tb * SR), 0.95, 1)
                for h in range(4):
                    put(_hat(rng, open_=(h == 2 and beat == 3)) * (0.04 if h % 2 else 0.028), int((tb + h * s16) * SR), 0.7, 1)
            if b % 4 == 3:                                     # a fill into the next phrase
                for h in range(4):
                    put(_snare(rng) * (0.05 + 0.025 * h), int((t0 + (12 + h) * s16) * SR), 1, 0.9)
    L += PL * pump; R += PR * pump
    out = np.stack([L, R], 1)
    out = sosfilt(butter(2, 9000, btype="low", fs=SR, output="sos"), out, axis=0)
    ir_n = int(2.2 * SR)
    for c in range(2):                                          # a big synthetic plate
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.55 * SR))
        ir = sosfilt(butter(2, [300, 6000], btype="band", fs=SR, output="sos"), ir)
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
    ROOT = Path(__file__).resolve().parents[1]
    d = json.loads((ROOT / "renders" / "cache" / "scene.json").read_text())
    A = d["anchors"]
    x = bed(d["duration"], drums_on=[(A["why"] - 0.3, A["alexnet"]), (A["crushed"] - 0.6, A["outro"] + 1.2)])
    sf.write(ROOT / "audio" / "music_preview.wav", x, SR)
    print(f"  music: {len(x) / SR:.2f} s")
