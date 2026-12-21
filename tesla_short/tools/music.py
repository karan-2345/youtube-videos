"""
tools/music.py -- a generated music bed (no samples, no licences) for Tesla's earthquake machine: curious and
electric, then tense. A low string pad (E minor - C - A minor - B) under a plucked pizzicato arpeggio and a sparse
glassy bell; a clockwork pulse (low plucks in eighths and a tick on each beat, like the machine) in the hook, the
shaking and the end; toms, a kick and an electric crackle only from the shaking to the smash, with a roll into it;
then a hush (just the pad and a low swell) until the claim, so the end flows back into the start. The tempo is set so
the film is a whole number of bars (BARS) and the bed is periodic: the reverb tail wraps round onto the start.

    bed(total_s, drums_on, hush, pulse_on, swell_at) -> stereo (n, 2) float32
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48_000
BARS = 28                     # 69.12 s / 28 = 2.47 s a bar, about 97 BPM

#          bass root  pad tones (Hz)                               arpeggio notes for the bar
CHORDS = [(82.41, [164.81, 196.00, 246.94, 329.63], [329.63, 392.00, 493.88, 659.26]),    # E minor
          (65.41, [130.81, 164.81, 196.00, 261.63], [329.63, 392.00, 523.25, 659.26]),    # C
          (55.00, [110.00, 130.81, 164.81, 220.00], [329.63, 440.00, 523.25, 659.26]),    # A minor
          (61.74, [123.47, 155.56, 185.00, 246.94], [311.13, 369.99, 493.88, 622.25])]    # B (major: the pull home)
ARP = [0, 1, 2, 3, 2, 1, 2, 1]                                                            # eighths through the bar


def _f(x, kind, f, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=0)


def strings(freqs, dur, rng):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for k, f in enumerate(freqs):
        for det in (-0.15, 0.0, 0.17):
            vib = 1 + 0.002 * np.sin(2 * np.pi * (4.8 + k * 0.3) * t + rng.uniform(0, 6))
            ph = np.cumsum(f * (1 + det / 100) * vib) / SR + rng.uniform(0, 1)
            x += (2 * (ph % 1) - 1) * 0.3
    x = _f(x, "lowpass", 1000)
    env = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.0)
    return x * env


def pizz(f, dur=0.9):
    """a plucked string: harmonics that die faster the higher they are, a woody thump at the start"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum((1 / k) * np.sin(2 * np.pi * k * f * t) * np.exp(-t * (4 + 1.1 * k * k)) for k in range(1, 9))
    x += 0.3 * np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t * 30)
    return x * np.minimum(1, t / 0.0015)


def bell(f, dur=3.0):
    """a glassy FM bell (a little like a celesta)"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t / 0.4) * np.sin(2 * np.pi * f * 3.5 * t))
    x += 0.25 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.5)
    return x * np.minimum(1, t / 0.002) * np.exp(-t / 1.1)


def low_pluck(f, dur=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t + 1.4 * np.exp(-t / 0.05) * np.sin(2 * np.pi * f * 2 * t))
    return _f(x, "lowpass", 700) * np.minimum(1, t / 0.004) * np.exp(-t / 0.16)


def tick(rng, hi=True):
    """the clockwork tick of the pulse (a short filtered click with a tiny ring)"""
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    x = _f(rng.normal(0, 1, n), "bandpass", [3000, 7000] if hi else [1500, 3500]) * np.exp(-t / 0.004)
    x += 0.3 * np.sin(2 * np.pi * (2900 if hi else 1900) * t) * np.exp(-t / 0.02)
    return x


def tom(f0=55, dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f0 + 70 * np.exp(-t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3)


def kick(dur=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 42 + 110 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)


def snare(rng, dur=0.25):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return _f(rng.normal(0, 1, n), "bandpass", [900, 6000]) * np.exp(-t / 0.06) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)


def crackle(rng, dur=0.9):
    """an electric crackle: sparse sharp sparks in band-passed noise, with a mains hum under it"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    imp = (rng.random(n) < 0.004) * rng.normal(0, 1, n) * 6
    x = _f(imp + 0.15 * rng.normal(0, 1, n), "bandpass", [1800, 9000]) * np.exp(-t / 0.35)
    x += 0.25 * np.sign(np.sin(2 * np.pi * 120 * t)) * np.exp(-t / 0.3)
    return _f(x, "highpass", 80) * np.minimum(1, t / 0.01)


def swell(dur, rng):
    """a low, dark swell (cellos and a drone)"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = strings([41.2, 82.41, 123.47], dur, rng) * 1.2
    return x * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5


def bed(total_s: float, drums_on=(), hush=(), pulse_on=(), swell_at=(), seed: int = 11) -> np.ndarray:
    """drums_on: spans with drums (they build to the end of the span); pulse_on: spans with the clockwork pulse;
    hush: spans with only the pad; swell_at: [(t, dur)] low swells."""
    n = int(round(total_s * SR))
    BAR = total_s / BARS
    BEAT = BAR / 4
    L, R = np.zeros(n), np.zeros(n)
    rng = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)
    build = lambda x: max([(x - a) / (b - a) for a, b in drums_on if a <= x < b] or [0])

    def put(x, t0, gl, gr):                     # add with wrap-round (the bed is periodic)
        i = int(round(t0 * SR)) % n
        while len(x):
            j = min(n, i + len(x))
            L[i:j] += x[: j - i] * gl; R[i:j] += x[: j - i] * gr
            x, i = x[j - i:], 0

    cache = {}
    def C(key, fn):
        if key not in cache:
            cache[key] = fn()
        return cache[key]

    for bar in range(BARS):
        root, tones, arp = CHORDS[bar % 4]
        t0 = bar * BAR
        put(strings(tones, BAR + 1.0, rng) * 0.05, t0 - 0.5, 1.0, 0.92)
        put(strings([root * 2], BAR + 1.0, rng) * 0.045, t0 - 0.5, 0.95, 1.0)
        for e in range(8):                                                 # the pizzicato arpeggio, in eighths
            te = t0 + e * BEAT / 2
            if inside(te, hush):
                continue
            f = arp[ARP[e]] * (0.5 if bar % 8 >= 4 and e in (3, 7) else 1.0)
            pan = 0.5 + 0.3 * np.sin(bar * 1.1 + e * 0.9)
            acc = 1.0 if e % 2 == 0 else 0.7
            put(C(("p", f), lambda: pizz(f)) * 0.045 * acc, te, 1 - pan, pan)
            if inside(te, pulse_on):                                       # the clockwork pulse: low plucks + ticks
                put(C(("l", root, e), lambda: low_pluck(root * (2 if e % 4 == 3 else 1))) * 0.1, te, 1, 1)
                if e % 2 == 0:
                    put(tick(rng, hi=e % 4 == 0) * 0.025, te, 0.8, 1)
        if bar % 2 == 1 and not inside(t0, hush):                          # a sparse glassy bell over every other bar
            f = arp[3] * (1.0 if bar % 4 == 1 else 0.75)
            put(C(("b", f), lambda: bell(f)) * 0.03, t0 + BEAT * 1.5, 0.35, 0.65)
        for b in range(4):                                                 # drums: kick, toms, snare, crackle; building
            tb = t0 + b * BEAT
            if not inside(tb, drums_on):
                continue
            k = build(tb)
            g = 0.55 + 0.45 * k
            if b in (0, 2):
                put(kick() * 0.34 * g, tb, 1, 1)
            put(tom(55 if b % 2 == 0 else 73) * (0.22 if b == 0 else 0.16) * g, tb + (BEAT / 2 if b == 3 else 0), 1, 0.92)
            if b in (1, 3) and k > 0.35:
                put(snare(rng) * 0.08 * g, tb, 0.95, 1)
            if b == 0 and bar % 2 == 0:
                put(crackle(rng) * 0.05 * g, tb + BEAT * 0.5, 0.7, 1)
    # a snare roll into the end of each drum span (the smash)
    for a, b in drums_on:
        steps = int(BAR / (BEAT / 4))
        for s in range(steps):
            ts = b - BAR + s * BEAT / 4
            put(snare(rng) * (0.03 + 0.09 * s / steps), ts, 1, 0.95)
    for ts, d in swell_at:
        put(swell(d, rng) * 0.09, ts, 1, 1)
    out = np.stack([L, R], 1)
    # a dark hall, periodic: convolve circularly
    ir_n = int(2.4 * SR)
    for ch in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.6 * SR))
        ir = sosfilt(butter(2, 3500, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        wet = np.real(np.fft.ifft(np.fft.fft(out[:, ch]) * np.fft.fft(ir, n)))
        out[:, ch] = 0.75 * out[:, ch] + 0.25 * wet
    out = _f(out, "highpass", 30)
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    import soundfile as sf
    from pathlib import Path
    ROOT = Path(__file__).resolve().parents[1]
    d = json.loads((ROOT / "renders/cache/scene.json").read_text())
    A, total = d["anchors"], d["frames"] / d["fps"]
    T_HIT2 = A["sledge2"] + 0.16
    x = bed(total, drums_on=[(A["shake"], T_HIT2)], hush=[(T_HIT2, A["claim"] + 0.3)],
            pulse_on=[(0, A["machine"] + 0.4), (A["shake"], T_HIT2), (A["end"] - 0.5, total)], swell_at=[(T_HIT2 - 0.2, 5.0)])
    sf.write(ROOT / "audio/music_preview.wav", x, SR)
    print("music:", x.shape, float(np.abs(x).max()))
