"""An original 16-bar mechanical study for Harmonic Drive, with electric tines,
soft bowed pads and a low pulse. Each pair of bars swaps the plucking rhythm.
The reverb tail is folded over the head before the whole bed is phased to picture.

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

# Eight paired voicings. The high and low plucks approach one another in contrary motion.
CHORDS = [
    ("B1", ("F#3","B3","D4","A4"), ("D5","B3","F#4","A4","D4")),
    ("G2", ("D3","B3","C#4","F#4"), ("B4","D4","A4","F#4","D4")),
    ("D2", ("A3","D4","E4","F#4"), ("A4","F#4","E4","A3","D4")),
    ("A1", ("E3","A3","B3","D4"), ("E5","B3","D4","E4","C#4")),
    ("E2", ("G3","B3","D4","F#4"), ("B4","D4","F#4","G4","B3")),
    ("G2", ("G3","D4","F#4","A4"), ("D5","A3","B4","A4","F#4")),
    ("F#2", ("A3","D4","E4","A4"), ("A4","D4","F#4","E4","A3")),
    ("A1", ("E3","G3","B3","C#4"), ("B4","C#4","E4","G4","B3")),
]


def tine(f, dur, felt):
    """An electric tine with a felt attack and two short, inharmonic modes."""
    t = np.arange(int(dur*SR)) / SR
    x = np.zeros(len(t))
    for ratio,level,loss in [(1,.80,.38),(2.006,.21,.16),(3.93,.105,.083),(6.34,.065,.034)]:
        ph = 2*np.pi*f*ratio*t + .24*np.exp(-t/.020)
        x += level * np.sin(ph) * np.exp(-t/(loss*felt))
    return x * (1-np.exp(-t/.0045)) * np.minimum(1,(dur-t)/.069)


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


def bed(total_s: float, drums_on: list = (), hush: list = (), seed: int = 82, shift: float = 0.0, **_) -> np.ndarray:
    bars = 16
    bar = total_s / bars
    e = bar / 8                                                    # an eighth note
    n = round(total_s * SR) + 4 * SR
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
    # The first downbeat lands on "bends". Rotating the *whole* loop carries
    # ambience over the edit without placing a new drum attack at frame zero.
    lengths = (0, 2.5, 3.5, 5, 7)
    for b in range(bars):
        t0 = b * bar
        j = (0,1,2,3, 4,5,6,7, 0,5,2,3, 4,1,6,7)[b]
        root, pad, notes = CHORDS[j]
        mid = (t0 + shift + bar/2) % total_s
        quiet = inside(mid, hush)
        if j not in cache:
            cache[j] = _pad([hz(x) for x in pad], bar + .85, np.random.default_rng(j+101))
        put(cache[j], t0, .105 if quiet else .15)
        put(_sub(hz(root), bar*.94), t0, .10 if quiet else .225)
        if b in (2,4,6,9,11,14):
            put(_sub(2*hz(root), bar*.42), t0+4.5*e, .069)
        for k, (when,note) in enumerate(zip(lengths,notes)):
            if (quiet and k not in (0,3)) or (b in (0,15) and k in (1,4)):
                continue
            if b%2: when = (0,1.5,3,4.5,6.5)[k]
            pan = (.35,.62,.39,.68,.46)[k]
            gain = (.16,.087,.117,.13,.077)[k] * (.62 if quiet else 1)
            put(tine(hz(note),1.27,1.25 if k==0 else .88),t0+when*e,gain,pan)
            put(tine(hz(note)*1.002,.8,.72),t0+(when+1.5)*e,gain*.16,1-pan)
        if inside(mid, drums_on) and not quiet:
            for k in (0, 3.5 if b%2 else 5):
                put(_kick(rng), t0+k*e, .185 if k==0 else .103)
            for k in (2,6):
                put(_rim(rng), t0+k*e, .043, .61)
            for k in (1,3,4.5,7):
                put(_shaker(rng),t0+k*e+.009,.031 if k==3 else .021,.33)
    out = _lp(out, 9000, 2)
    # a big soft hall
    ir_n = int(1.66 * SR)
    for c in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-np.arange(ir_n) / (0.44 * SR))
        ir = sosfilt(butter(2, 4500, btype="low", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = 0.72 * out[:, c] + 0.28 * oaconvolve(out[:, c], ir)[:n]
    m = round(total_s * SR)
    tail = out[m:].copy()
    out = out[:m]
    out[: min(m, len(tail))] += tail[:m]
    out = np.roll(out, round(shift*SR), axis=0)
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
