"""
tools/music.py -- a generated music bed (no samples, no licences) for the quietest room: felt piano, a bowed-cello pad and
a deep sub, in D minor, sparse enough to leave room for the silence.

It is locked to the film's one heartbeat (scene.json "heart"): 66 beats, 22 bars of three, so a chord changes on a "lub"
and the bed loops with the picture. A two-bar opening (the hook: pad only, the heart is the tune), then five phrases of
four bars. A soft pulse (`drums_on`) plays only in the middle; in the `hush` spans nothing is left but a thin pad.

    bed(total_s, drums_on, hush) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
SCENE = Path(__file__).resolve().parents[1] / "renders" / "cache" / "scene.json"
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1], int(name[-1])
    n = {"Bb": "A#", "Eb": "D#"}.get(n, n)
    return NOTE[n] * 2 ** (o - 4)


# root, cello voicing, the piano's six eighths
DM = ("D2", ["D3", "A3", "E4"], ["D4", "A4", "E5", "F5", "E5", "A4"])
BB = ("Bb1", ["D3", "Bb3", "F4"], ["D4", "F4", "Bb4", "D5", "A4", "F4"])
FA = ("F2", ["C3", "A3", "G4"], ["C4", "G4", "A4", "C5", "G4", "E4"])
GM = ("G1", ["D3", "Bb3", "F4"], ["Bb3", "F4", "A4", "D5", "A4", "F4"])
CC = ("C2", ["C3", "G3", "E4"], ["C4", "E4", "G4", "D5", "G4", "E4"])
AS = ("A1", ["E3", "A3", "D4"], ["A3", "E4", "G4", "D5", "E4", "D4"])
SONG = [DM, DM,                         # the hook
        BB, FA, CC, DM,                 # the room, the first steps
        BB, FA, GM, AS,                 # echoes, the wedges
        DM, BB, FA, CC,                 # the slit, heat, concrete
        DM, GM, DM, BB,                 # inside the body
        GM, BB, FA, AS]                 # phantom sounds, three hours, sit down
TUNE = {5: [("A5", 0, 3)], 9: [("G5", 0, 2), ("E5", 2, 4)], 12: [("C6", 0, 3), ("A5", 3, 3)], 13: [("G5", 0, 6)], 17: [("F5", 0, 3), ("D5", 3, 3)],
        18: [("Bb5", 0, 2), ("A5", 2, 2), ("F5", 4, 2)], 19: [("D5", 0, 6)], 20: [("C5", 0, 3), ("E5", 3, 3)]}


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _felt(f, dur, seed):
    """A felt piano: a few slightly stretched partials that die quickly, the soft knock of the hammer, a breath of felt."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k in range(1, 8):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 6000:
            break
        g = np.exp(-0.75 * (k - 1)) * (1 if k != 2 else 1.2); d = 1.9 / (1 + 0.55 * (k - 1)) * (220 / f) ** 0.35
        x += g * (np.sin(2 * np.pi * fk * t + r.uniform(0, 6)) + 0.6 * np.sin(2 * np.pi * fk * 1.0009 * t + r.uniform(0, 6))) * np.exp(-t / d)
    knock = sosfilt(butter(2, [90, 700], btype="band", fs=SR, output="sos"), r.normal(0, 1, n)) * np.exp(-t / 0.02) * 0.9
    x = (x + knock) * np.minimum(1, t / 0.006) * np.minimum(1, (dur - t) / 0.12)
    return x / (np.abs(x).max() + 1e-9)


def _cello(freqs, dur, seed):
    """Bowed strings, far back: detuned saws with a slow vibrato, dark, swelling in and out."""
    r = np.random.default_rng(seed)
    n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for j, f in enumerate(freqs):
        for det, pan in ((-0.05, 0.28), (0.04, 0.72)):
            vib = 1 + 0.0022 * np.sin(2 * np.pi * (4.6 + 0.3 * j) * t + r.uniform(0, 6)) * np.minimum(1, t / 1.2)
            ph = np.cumsum(f * 2 ** (det / 12) * vib) / SR + r.uniform(0, 1)
            saw = 2 * (ph % 1) - 1
            out[:, 0] += saw * (1 - pan); out[:, 1] += saw * pan
    out = _lp(_lp(out, 900, 2), 1500, 2) + 0.012 * _lp(r.normal(0, 1, (n, 2)), 2500)
    env = np.sin(np.pi / 2 * np.minimum(1, t / 1.1)) ** 2 * np.sin(np.pi / 2 * np.minimum(1, (dur - t) / 1.3)) ** 2
    return out * env[:, None] / (np.abs(out).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.1 * np.sin(6 * np.pi * f * t)
    return x * np.minimum(1, t / 0.06) * np.exp(-t / 1.4) * np.minimum(1, (dur - t) / 0.1)


def _pulse(r):
    m = int(0.35 * SR); t = np.arange(m) / SR
    return np.sin(2 * np.pi * np.cumsum(52 + 45 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.12) + 0.15 * sosfilt(butter(2, [200, 900], btype="band", fs=SR, output="sos"), r.normal(0, 1, m)) * np.exp(-t / 0.015)


def _brush(r):
    m = int(0.12 * SR); t = np.arange(m) / SR
    return sosfilt(butter(2, [3000, 9000], btype="band", fs=SR, output="sos"), r.normal(0, 1, m)) * np.minimum(1, t / 0.02) * np.exp(-t / 0.035)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 7, **_) -> np.ndarray:
    H = json.loads(SCENE.read_text())["heart"]
    beat = total_s / H["n"]; bar = 3 * beat; e = beat / 2; t00 = H["ph"]
    n = int(total_s * SR); out = np.zeros((n + 8 * SR, 2)); r = np.random.default_rng(seed)
    inside = lambda x, spans: any(a <= x < b for a, b in spans)

    def put(x, t0, g, pan=0.5):
        i = int(round(t0 * SR)); j = min(len(out), i + len(x)); seg = x[: j - i]
        if seg.ndim == 1:
            seg = np.stack([seg * (1 - pan) * 2 ** 0.5, seg * pan * 2 ** 0.5], 1)
        out[i:j] += seg * g

    cache: dict = {}
    def note(name, dur):
        key = (name, dur)
        if key not in cache:
            cache[key] = _felt(hz(name), dur, len(cache) + 3)
        return cache[key]

    for b, (root, voic, arp) in enumerate(SONG):
        t0 = t00 + b * bar
        q = inside(t0 + bar * 0.4, hush)
        put(_cello([hz(v) for v in voic], bar + 1.3, 11 + b), t0 - 0.05 if b else t0, 0.045 if q else 0.17)
        put(_sub(hz(root), bar * 0.9), t0, 0.05 if q else 0.22)
        for k in range(6):
            tk = t0 + k * e
            if inside(tk, hush):
                if k == 0:
                    put(note(arp[0], 3.0), tk, 0.035, 0.45)                 # one note, and the room
                continue
            human = r.uniform(-0.008, 0.012); g = (0.17, 0.10, 0.12, 0.14, 0.10, 0.09)[k] * r.uniform(0.85, 1.1)
            if b < 4 and k in (1, 4):
                continue                                                   # it opens sparse
            put(note(arp[k], 2.4), tk + human, g, 0.34 + 0.32 * (k % 3) / 2)
        for nm, st, ln in TUNE.get(b, []):
            if not inside(t0 + st * e, hush):
                put(note(nm, 3.0), t0 + st * e, 0.13, 0.58)
        for k in range(6):
            tk = t0 + k * e
            if inside(tk, drums_on) and not inside(tk, hush):
                if k in (0, 3):
                    put(_pulse(r), tk, 0.30 if k == 0 else 0.17)
                if k in (2, 4, 5):
                    put(_brush(r), tk, 0.028, 0.6)
    out = _lp(out, 7500, 2)
    m = int(3.0 * SR)                                                      # a large soft hall
    for c in range(2):
        ir = r.normal(0, 1, m) * np.exp(-np.arange(m) / (0.85 * SR)); ir = sosfilt(butter(2, [150, 3800], btype="band", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum()); out[:, c] = 0.72 * out[:, c] + 0.30 * oaconvolve(out[:, c], ir)[: len(out)]
    tail = out[n:].copy(); out = out[:n]; out[: len(tail)] += tail          # what rings past the end wraps onto the start
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text())
    x = bed(d["duration"], [(12.8, 37.3)], [(0, 5.3), (36.9, 43.5), (67.7, d["duration"])])
    sf.write(SCENE.parents[2] / "audio" / "music_preview.wav", x, SR)
    w = SR * 5
    print("  music rms by 5 s:", " ".join(f"{np.sqrt((x[i:i + w] ** 2).mean()):.3f}" for i in range(0, len(x), w)))
