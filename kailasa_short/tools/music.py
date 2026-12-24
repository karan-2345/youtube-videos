"""The rock left behind. An opening fifth, answering plucked line and a string
crescendo. Uses the channel's string, flute, tanpura and tabla synthesizers.
24 complete bars with a four-bar return to the drone.
"""
from __future__ import annotations

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1].replace("Eb", "D#").replace("Bb", "A#"), int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# root (bass), pad voicing, sitar line (eighths)
CHORDS = [
    ("D2", ["A2", "D3", "F#3", "A3"], ["D4", "A3", "A4", "D5", "E4", "A4", "F#4", "E4"]),
    ("G1", ["D3", "G3", "A#3", "D4"], ["D4", "G4", "A#4", "G4", "A4", "G4", "F#4", "G4"]),
    ("C2", ["C3", "E3", "G3", "C4"], ["E4", "G4", "C5", "G4", "E4", "G4", "A#4", "A4"]),
    ("D2", ["D3", "G3", "A3", "D4"], ["A4", "D5", "A4", "G4", "F#4", "E4", "A3", "D4"]),
]
MOTIFS = [[("F#4", 0, 3), ("G4", 3, 1), ("A4", 4, 4)], [("A#4", 0, 3), ("A4", 3, 1), ("G4", 4, 2), ("F#4", 6, 2)],
          [("E4", 0, 2), ("G4", 2, 2), ("C5", 4, 3), ("A#4", 7, 1)], [("A#4", 0, 2), ("A4", 2, 2), ("G4", 4, 1), ("F#4", 5, 1), ("E4", 6, 2)]]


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


def _bell(f, dur, bright=1.0):
    """A sitar-like pluck: Karplus-Strong (block-wise averaging), a pick click, the buzz of a flat bridge."""
    rng = np.random.default_rng(int(f * 10))
    n = int(dur * SR); N = max(2, int(round(SR / f)))
    buf = sosfilt(butter(2, min(0.45 * SR, 4000 * bright), btype="low", fs=SR, output="sos"), rng.uniform(-1, 1, N))
    out = np.zeros(n)
    for k in range(0, n, N):
        m = min(N, n - k)
        out[k:k + m] = buf[:m]
        buf = 0.4975 * (buf + np.roll(buf, -1))
    t = np.arange(n) / SR
    body = sosfilt(butter(2, [180, 2600], btype="band", fs=SR, output="sos"), out)
    buzz = sosfilt(butter(2, [1800, 6500], btype="band", fs=SR, output="sos"), np.tanh(out * 5)) * np.exp(-t / 0.5)
    x = 0.6 * out + 0.7 * body + 0.35 * buzz + rng.normal(0, 1, n) * np.exp(-t / 0.002) * 0.3
    x *= np.minimum(1, t / 0.002) * np.minimum(1, (dur - t) / 0.05)
    return x / (np.abs(x).max() + 1e-9)


def _piano(f, dur):
    """A ney-like flute: a breathy sine with a slow vibrato and a soft attack."""
    rng = np.random.default_rng(int(f))
    n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.4)
    ph = np.cumsum(f * vib) / SR
    tone_ = np.sin(2 * np.pi * ph) + 0.18 * np.sin(4 * np.pi * ph) + 0.06 * np.sin(6 * np.pi * ph)
    breath = sosfilt(butter(2, [f * 0.8, f * 3.5], btype="band", fs=SR, output="sos"), rng.normal(0, 1, n)) * 0.35
    env = np.minimum(1, t / 0.18) * np.exp(-t / 2.5) * np.minimum(1, (dur - t) / 0.2)
    x = (tone_ + breath) * env
    return x / (np.abs(x).max() + 1e-9)


def _sub(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2 * t)
    env = np.minimum(1, t / 0.05) * np.exp(-t / 1.6) * np.minimum(1, (dur - t) / 0.1)
    return x * env


def _kick(rng):
    """The tabla's bass drum: a low skin thump that drops in pitch."""
    m = int(0.5 * SR); tt = np.arange(m) / SR
    x = np.sin(2 * np.pi * np.cumsum(70 + 60 * np.exp(-tt / 0.025)) / SR) * np.exp(-tt / 0.28)
    skin = sosfilt(butter(2, [150, 900], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.02) * 0.3
    return x + skin


def _rim(rng):
    """The tabla's treble drum: a ringing tap."""
    m = int(0.25 * SR); tt = np.arange(m) / SR
    slap_ = sosfilt(butter(2, [900, 5000], btype="band", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.exp(-tt / 0.018)
    return slap_ + np.sin(2 * np.pi * 440 * tt) * np.exp(-tt / 0.07) * 0.9


def _shaker(rng):
    m = int(0.08 * SR); tt = np.arange(m) / SR
    return sosfilt(butter(2, 6000, btype="high", fs=SR, output="sos"), rng.normal(0, 1, m)) * np.minimum(1, tt / 0.01) * np.exp(-tt / 0.03)


def _drone(dur, rng):
    """A low D drone with its fifth, slowly beating (a tanpura)."""
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros((n, 2))
    for f, g in ((hz("D2"), 1.0), (hz("A2"), 0.5), (hz("D3"), 0.35)):
        for c, det in ((0, -0.04), (1, 0.05)):
            ff = round(f * 2 ** (det / 12) * dur) / dur          # a whole number of cycles: the drone loops seamlessly
            saw = 2 * ((ff * t + rng.uniform(0, 1)) % 1) - 1
            x[:, c] += saw * g
    x = _lp(np.concatenate([x, x, x]), 700, 2)[n:2 * n]           # filtered as a loop (no start-up transient)
    return x / (np.abs(x).max() + 1e-9)


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 7, **_) -> np.ndarray:
    bars = 24                                                      # ~98 bpm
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
        put(cache[key], t0, 0.10 if quiet else .142+.07*min(1,b/20))
        key = ("sub", root)
        if key not in cache:
            cache[key] = _sub(hz(root), bar * 0.5 + 0.2)
        for k in (0, 4):
            put(cache[key], t0 + k * e, 0.085 if quiet else 0.142)
        # the arpeggio (sparser in the hush)
        for k in range(8):
            if (quiet or b<4 or b==23) and k % 2:
                continue
            nm = arp[k]
            key = ("bell", nm)
            if key not in cache:
                cache[key] = _bell(hz(nm), 1.4)
            put(cache[key], t0 + k * e, (0.06 if k % 4 else 0.08) * (0.6 if quiet else 1), 0.3 + 0.4 * (k % 3) / 2)
        # the flute: in the hush and on every third bar; on the last phrase before the loop seam it stays out
        if quiet or (4 <= b < bars - 4 and b % 4 == 2):
            for nm, st, ln in MOTIFS[b % 4]:
                key = ("pno", nm)
                if key not in cache:
                    cache[key] = _piano(hz(nm), 2.5)
                put(cache[key], t0 + st * e, 0.09, 0.55)
        # the beat: the middle of the film only
        if inside(t0 + bar / 2, drums_on) and not quiet:
            for k in range(8):
                if k in (0, 3, 4):
                    put(_kick(rng), t0 + k * e, 0.24 if k in (0, 4) else 0.14)
                if k in (2, 6) or (k == 7 and b % 2):
                    put(_rim(rng), t0 + k * e, 0.07 if k in (2, 6) else 0.045, 0.62)
                put(_shaker(rng), t0 + k * e + (0.012 if k % 2 else 0), 0.015 + 0.01 * (k % 2), 0.35)
        if b>=18:
            # Rising voices above the pedal, then the return to the low D.
            upper=[["G3","D4"],["A3","E4"],["D4","F#4"],["G4","D5"],["E4","C5"],["D4","A4"]][b-18]
            put(_pad([hz(x) for x in upper],bar+1.3,rng),t0,[.05,.09,.14,.19,.235,.096][b-18])
        if b in [4,8,10,20,22]:put(_sub(hz("D2"),2.5),t0,.172)
    out = _lp(out, 8400, 2)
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
