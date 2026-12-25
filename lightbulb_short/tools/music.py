"""
tools/music.py -- a generated film-noir bed (no samples, no licences) for the light bulb cartel: C minor at 120 beats a minute, so a clock can tick
in time with it. An upright bass, a vibraphone, tremolo strings, brushes, a low brass section for the threats, and a soft piano once the old bulb
is found still glowing. The first four bars walk the old spy-film line down (C, B, B flat, A), and the last bar is the dominant, which falls back into them.

36 bars over the film (2.0 s each): the bed loops seamlessly with the picture. `SCORE` follows the story bar by bar.

    bed(total_s, stops, stabs) -> stereo (n, 2) float32, peak 0.5        stops: [(from, to)] silence; stabs: [(time, chord, gain)] low brass
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}
FLAT = {"Eb": "D#", "Bb": "A#", "Ab": "G#", "Db": "C#", "Gb": "F#"}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    return NOTE[FLAT.get(n, n)] * 2 ** (o - 4)


# chord: bass root, bass fifth, string voicing, vibraphone / piano notes
CH = {
    "Cm": ("C2", "G2", ["Eb3", "G3", "C4"], ["C5", "Eb5", "G5", "D5"]), "CmM7": ("B1", "G2", ["Eb3", "G3", "B3"], ["B4", "Eb5", "G5", "D5"]),
    "Cm7": ("Bb1", "G2", ["Eb3", "G3", "Bb3"], ["Bb4", "Eb5", "G5", "D5"]), "Cm6": ("A1", "Eb2", ["Eb3", "G3", "A3"], ["A4", "Eb5", "G5", "C5"]),
    "Ab": ("Ab1", "Eb2", ["C3", "Eb3", "Ab3"], ["Ab4", "C5", "Eb5", "G5"]), "Fm": ("F2", "C2", ["C3", "F3", "Ab3"], ["F4", "Ab4", "C5", "G4"]),
    "G7": ("G1", "D2", ["B2", "F3", "Ab3"], ["G4", "B4", "D5", "F5"]), "Dd": ("D2", "Ab1", ["C3", "F3", "Ab3"], ["D5", "F5", "Ab5", "C5"]),
    "Eb": ("Eb2", "Bb1", ["G3", "Bb3", "Eb4"], ["Eb4", "G4", "Bb4", "D5"]), "Bb7": ("Bb1", "F2", ["Ab3", "D4", "F4"], ["Bb4", "D5", "F5", "Ab4"]),
    "AbM": ("Ab1", "Eb2", ["G3", "C4", "Eb4"], ["Ab4", "C5", "G5", "Eb5"]), "EbG": ("G1", "Eb2", ["G3", "Bb3", "Eb4"], ["G4", "Bb4", "Eb5", "G5"]),
}
# one letter a bar for the mood: t tick (hook), h home, d dark, g groove, r rising tremolo, s sparse, w warm, x nearly nothing
SCORE = [("Cm", "t"), ("CmM7", "t"), ("Cm7", "t"), ("Cm6", "t"), ("Ab", "x"),                         # it dies at 1,000 hours
         ("Eb", "h"), ("Bb7", "h"), ("Eb", "h"),                                                        # a bulb that lasts, a shop nobody visits
         ("Cm", "d"), ("Ab", "d"), ("Fm", "d"), ("G7", "d"),                                            # the crash, Geneva, the deal
         ("Cm", "g"), ("CmM7", "g"), ("Cm7", "g"), ("Cm6", "g"), ("Ab", "g"), ("G7", "g"), ("Cm", "g"),  # tests, fines, orders
         ("Fm", "r"), ("Dd", "r"), ("G7", "r"),                                                         # the wire wears thin
         ("Cm", "g"), ("Ab", "g"), ("G7", "g"),                                                         # 85 million more
         ("Fm", "s"), ("Bb7", "s"), ("Cm", "d"), ("Ab", "d"), ("G7", "d"),                              # true, but in private; the mire
         ("AbM", "x"), ("EbG", "w"), ("AbM", "w"), ("Eb", "w"), ("Fm", "w"), ("G7", "t")]               # 1901, still glowing; and round again


def _sos(kind, f, order=2):
    return butter(order, f, btype=kind, fs=SR, output="sos")


def _lp(x, f, order=2):
    return sosfilt(_sos("low", f, order), x, axis=0)


def _strings(freqs, dur, rng, trem=0.0, bright=1500):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros((n, 2))
    for f in freqs:
        for det, pan in ((-0.10, 0.15), (-0.03, 0.4), (0.04, 0.6), (0.11, 0.85)):
            vib = 1 + 0.0035 * np.sin(2 * np.pi * (5.1 + rng.uniform(-0.4, 0.4)) * t + rng.uniform(0, 6)); ph = np.cumsum(f * 2 ** (det / 12) * vib) / SR + rng.uniform(0, 1); saw = 2 * (ph % 1) - 1
            x[:, 0] += saw * (1 - pan); x[:, 1] += saw * pan
    x = _lp(x, bright, 2); env = np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.6)
    if trem:
        env = env * (1 - trem * (0.5 + 0.5 * np.sin(2 * np.pi * 12 * t)))
    return x * env[:, None] / (np.abs(x).max() + 1e-9)


def _bass(f, dur, seed):
    """An upright bass: a dull plucked string, a wooden body, a finger on the board."""
    rng = np.random.default_rng(seed); n = int(dur * SR); N = int(round(SR / f)); buf = sosfilt(_sos("low", 900), rng.uniform(-1, 1, N * 4))[-N:]; out = np.zeros(n)
    for k in range(0, n, N):
        m = min(N, n - k); out[k:k + m] = buf[:m]; buf = 0.4985 * (buf + np.roll(buf, -1))
    t = np.arange(n) / SR; out /= np.abs(out).max() + 1e-9
    x = out + 0.9 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55) + 0.25 * sosfilt(_sos("band", [90, 260]), out) + 0.10 * rng.normal(0, 1, n) * np.exp(-t / 0.006)
    x *= np.minimum(1, t / 0.004) * np.exp(-t / 0.8) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _vibes(f, dur):
    """A vibraphone: the bar's fourth harmonic dies first, the fans turn slowly."""
    n = int(dur * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * f * t) * np.exp(-t / 1.3) + 0.30 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.25) + 0.06 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t / 0.05)
    x *= (1 - 0.30 * (0.5 + 0.5 * np.sin(2 * np.pi * 4.6 * t))) * np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.2)
    return x / (np.abs(x).max() + 1e-9)


def _piano(f, dur):
    """A felt piano: soft hammers, few overtones, a little detuned."""
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k, g in enumerate((1, 0.42, 0.20, 0.09, 0.05), 1):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        for d in (-0.6, 0.5):
            x += g * np.sin(2 * np.pi * (fk + d * 0.4) * t + k) * np.exp(-t * (0.8 + 0.45 * k))
    x += 0.05 * sosfilt(_sos("band", [200, 1200]), np.random.default_rng(int(f)).normal(0, 1, n)) * np.exp(-t / 0.02)
    x *= np.minimum(1, t / 0.006) * np.minimum(1, (dur - t) / 0.3)
    return x / (np.abs(x).max() + 1e-9)


def _brass(freqs, dur, rng):
    """Low trombones: the tone opens and closes with the breath."""
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for f in freqs:
        for d in (-0.05, 0.04):
            x += 2 * ((f * 2 ** (d / 12) * t + rng.uniform(0, 1)) % 1) - 1
    env = np.minimum(1, t / 0.05) * np.exp(-np.maximum(0, t - 0.25) / 0.55); a = _lp(x, 320, 2); b = _lp(x, 1500, 2); y = (a * (1 - env) + b * env) * env * np.minimum(1, (dur - t) / 0.2)
    return np.tanh(1.6 * y / (np.abs(y).max() + 1e-9))


def _tick(tock):
    n = int(0.12 * SR); t = np.arange(n) / SR; f = 1650 if tock else 2150
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.010) + 0.5 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t / 0.004) + 0.35 * np.sin(2 * np.pi * 480 * t) * np.exp(-t / 0.018)) * np.minimum(1, t / 0.0005)


def _brush(rng, dur=0.30, soft=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    return sosfilt(_sos("band", [1800, 7500]), rng.normal(0, 1, n)) * np.minimum(1, t / (0.05 * soft + 0.004)) * np.exp(-t / (0.09 * soft + 0.03))


def _kick():
    n = int(0.4 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(46 + 55 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.13)


def bed(total_s: float, stops: list = (), stabs: list = (), seed: int = 7, **_) -> np.ndarray:
    bars = len(SCORE); bar = total_s / bars; q = bar / 4; n = int(total_s * SR) + 5 * SR; out = np.zeros((n, 2)); rng = np.random.default_rng(seed); cache: dict = {}

    def put(x, t0, g, pan=0.5):
        i = max(0, int(t0 * SR)); end = min(n, i + len(x)); seg = x[: end - i]
        if seg.ndim == 1:
            out[i:end, 0] += seg * g * (1 - pan) * 2 ** 0.5; out[i:end, 1] += seg * g * pan * 2 ** 0.5
        else:
            out[i:end] += seg * g

    def get(key, fn):
        if key not in cache:
            cache[key] = fn()
        return cache[key]

    bass = lambda nm, t0, g, d=0.9: put(get(("b", nm, d), lambda: _bass(hz(nm), d, int(hz(nm) * 7))), t0, g)
    vib = lambda nm, t0, g, pan=0.6: put(get(("v", nm), lambda: _vibes(hz(nm), 2.6)), t0, g, pan)
    pno = lambda nm, t0, g, pan=0.42: put(get(("p", nm), lambda: _piano(hz(nm), 3.0)), t0, g, pan)
    sw = q * 0.17                                                       # the off-beats lean back, as in swing
    for b, (c, m) in enumerate(SCORE):
        t0 = b * bar; root, fifth, pad, arp = CH[c]; nxt = CH[SCORE[(b + 1) % bars][0]][0]
        g = {"t": 0.050, "h": 0.050, "d": 0.095, "g": 0.060, "r": 0.12, "s": 0.055, "w": 0.095, "x": 0.045}[m]
        put(_strings([hz(x) for x in pad], bar + 0.6, np.random.default_rng(b), 0.75 if m == "r" else 0.35 if m == "d" else 0, {"r": 1100 + 700 * (b % 4), "w": 1700, "d": 1150}.get(m, 1300)), t0, g)
        if m in "tdgrs":                                                  # a clock: loud in the hook, underneath later
            for k in range(4):
                put(get(("tk", k % 2), lambda: _tick(k % 2)), t0 + k * q, {"t": 0.085, "d": 0.035, "g": 0.022, "r": 0.050, "s": 0.040}[m], 0.40 + 0.2 * (k % 2))
        if m == "t":
            bass(root, t0, 0.30, 1.4); vib(arp[0], t0 + q, 0.060); vib(arp[1], t0 + 1.5 * q + sw, 0.048); vib(arp[3], t0 + 2.5 * q + sw, 0.040, 0.7)
        if m == "h":
            for k, nm in ((0, root), (2, fifth)):
                bass(nm, t0 + k * q, 0.24)
            for k, j in ((0, 0), (1, 1), (1.5, 2), (2, 3), (3, 2), (3.5, 1)):
                vib(arp[j], t0 + k * q + (sw if k % 1 else 0), 0.050, 0.45 + 0.08 * j)
            for k in (1, 3):
                put(_brush(rng, 0.30), t0 + k * q, 0.030, 0.62)
        if m == "d":
            bass(root, t0, 0.32, 1.4); bass(fifth, t0 + 2.5 * q + sw, 0.22); bass(nxt, t0 + 3.5 * q + sw, 0.18); vib(arp[2], t0 + 1 * q, 0.036, 0.7)
        if m == "g":                                                      # walking bass, brushes, a soft kick
            for k, nm in enumerate((root, fifth, root, fifth)):
                bass(nm, t0 + k * q, 0.29 if k % 2 == 0 else 0.23, 0.6)
            bass(nxt, t0 + 3.5 * q + sw, 0.17, 0.5); put(get("kick", _kick), t0, 0.24); put(get("kick", _kick), t0 + 2.5 * q + sw, 0.17)
            for k in range(4):
                put(_brush(rng, 0.26, 0.4 if k % 2 else 1.0), t0 + k * q, 0.060 if k % 2 else 0.026, 0.60); put(_brush(rng, 0.12, 0.3), t0 + (k + 0.5) * q + sw, 0.022, 0.35)
            if b % 2 == 0:
                for k, j in ((0.5, 2), (1, 1), (2.5, 3), (3, 0)):
                    vib(arp[j], t0 + k * q + (sw if k % 1 else 0), 0.040, 0.70)
        if m == "r":
            u = (b - 19) / 3
            for k in range(8):
                bass(root, t0 + k * q / 2, 0.13 + 0.07 * u + 0.03 * (k % 2 == 0), 0.4)
        if m == "s":
            bass(root, t0, 0.26, 1.4); bass(fifth, t0 + 2 * q, 0.18, 1.0)
            for k, j in ((1, 1), (2.5, 2), (3, 3)):
                vib(arp[j], t0 + k * q + (sw if k % 1 else 0), 0.040)
        if m == "w":
            bass(root, t0, 0.18, 1.8)
            for k, j in ((0, 0), (0.5, 1), (1, 2), (1.5, 3), (2, 2), (3, 1)):
                pno(arp[j], t0 + k * q, 0.078 if k == 0 else 0.058, 0.36 + 0.08 * j)
        if m == "x":
            pno(arp[0], t0 + 2 * q, 0.050); pno(arp[2], t0 + 3 * q, 0.040)
    for t, c, g in stabs:
        put(_brass([hz(CH[c][0]), hz(CH[c][0]) * 2, hz(CH[c][1]) * 2], 1.8, rng), t, g)
    m = int(total_s * SR); gate = np.ones(n)
    for a, b in stops:                                                   # a held breath: the dry band stops, the hall rings on
        t = np.arange(n) / SR; gate *= 1 - np.clip((t - a) / 0.03, 0, 1) * (1 - np.clip((t - b) / 0.10, 0, 1))
    out = _lp(out * gate[:, None], 9500, 2); ir_n = int(2.8 * SR)
    for c in range(2):
        ir = _lp(rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.70 * SR)), 3800, 2); ir /= np.sqrt((ir ** 2).sum()); out[:, c] = 0.74 * out[:, c] + 0.24 * oaconvolve(out[:, c], ir)[:n]
    tail = out[m:].copy(); out = out[:m]; out[: len(tail)] += tail
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import json
    from pathlib import Path

    import soundfile as sf
    R = Path(__file__).resolve().parents[1]; d = json.loads((R / "renders/cache/scene.json").read_text()); x = bed(d["duration"]); sf.write(R / "audio/music_preview.wav", x, SR); print("  music:", x.shape, "rms", float(np.sqrt((x ** 2).mean())))
