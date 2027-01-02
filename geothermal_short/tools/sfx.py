"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) for the geothermal Short, and the cue sheet that places them.

The film's own sound is rock and water: a bit that grinds (grind), rock that breaks (crack), water that runs down a pipe and thins as it goes deeper, or comes up and
swells (pipe), and water that squeezes through a crack (seep). Round it: a hall of servers whose lights come on rack by rack, an oven, a desert by day and by night,
a wind turbine that stops, a vessel that boils and a turbine that spins up.

Everything is placed on the measured word times (renders/cache/scene.json "anchors") and on the cut list ("shots").

    render_track(total_s) -> mono float32 at SR (what rings past the end wraps round onto the start: the video loops)
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48_000
ROOT = Path(__file__).resolve().parents[1]
SCENE = ROOT / "renders" / "cache" / "scene.json"


def _bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _lp(x, hi, order=2):
    return sosfilt(butter(order, hi, btype="low", fs=SR, output="sos"), x)


def _hp(x, lo, order=2):
    return sosfilt(butter(order, lo, btype="high", fs=SR, output="sos"), x)


def _norm(x, peak=0.5):
    return x / (np.abs(x).max() + 1e-9) * peak


def _t(dur):
    n = int(dur * SR)
    return n, np.arange(n) / SR


def _io(t, dur, a, b):
    """fades in over a and out over b seconds, both rounded"""
    u, v = np.clip(t / max(a, 1e-4), 0, 1), np.clip((dur - t) / max(b, 1e-4), 0, 1)
    return u * u * (3 - 2 * u) * v * v * (3 - 2 * v)


def _sweep(x, f0, f1, q=0.55, k=28):
    """noise through a band whose centre glides from f0 to f1 (overlapping windows, no steps)"""
    n = len(x); out = np.zeros(n); h = n / k; i = np.arange(n)
    for j in range(k + 1):
        w = np.clip(1 - np.abs(i - j * h) / h, 0, 1); a, b = max(0, int((j - 1) * h)), min(n, int((j + 1) * h) + 1); c = f0 * (f1 / f0) ** (j / k); s = max(0, a - 2400)
        out[a:b] += (_bp(x[s:b], c * (1 - q * 0.6), min(c * (1 + q), SR * 0.45))[a - s:]) * w[a:b] / np.sqrt(c)
    return out


def _modes(t, r, L):
    """a struck thing: [(frequency, loudness, decay), ...]"""
    return sum(g * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) * np.exp(-t / d) for f, g, d in L)


def _grains(n, r, count, f, d, g=(0.15, 1.0), up=0.0, when=None):
    """many tiny sounds: count of them, each a note between f[0] and f[1] that lasts about d seconds"""
    y = np.zeros(n)
    for _ in range(count):
        m = int(r.uniform(0.6, 1.5) * d * SR * 4); q = np.arange(m) / SR; c = np.exp(r.uniform(np.log(f[0]), np.log(f[1]))); u = when(r) if when else r.uniform(0, 1); i = int(u * max(1, n - m - 1))
        y[i:i + m] += np.sin(2 * np.pi * c * q * (1 + up * q / (4 * d)) + r.uniform(0, 6)) * np.exp(-q / (d * r.uniform(0.6, 1.4))) * np.minimum(1, q / 0.0012) * r.uniform(*g) ** 1.6
    return y


# ---------------------------------------------------------------- the hall of servers
def hall(seed=1, dur=3.0):
    """Thousands of small fans far and near, and the transformers' low note under them."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = r.normal(0, 1, n)
    y = _norm(_bp(x, 180, 900), 1) * 0.8 + _norm(_bp(x, 1400, 3600), 1) * 0.22 + 0.30 * np.sin(2 * np.pi * 120 * t) + 0.16 * np.sin(2 * np.pi * 240 * t + 1) + 0.10 * np.sin(2 * np.pi * 587 * t) * (1 + 0.3 * np.sin(2 * np.pi * 0.7 * t))
    return _norm(y * _io(t, dur, 0.25, 0.4), 0.4)


def relays(seed=1, dur=1.7, k=17):
    """Racks that wake one after another, nearer each time: a click and a soft rising tone each."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.5); y = np.zeros(n)
    for j in range(k):
        u = j / (k - 1); i = int(dur * u ** 0.85 * SR); m = min(n - i, int(0.30 * SR)); q = np.arange(m) / SR; f = 293.66 * 2 ** ([0, 2, 4, 7, 9][j % 5] / 12 + j // 5)
        y[i:i + m] += (0.5 * np.sin(2 * np.pi * f * q) * np.exp(-q / 0.07) + _bp(r.normal(0, 1, m), 900, 5200) * np.exp(-q / 0.006) + 0.9 * np.sin(2 * np.pi * 82 * q) * np.exp(-q / 0.05)) * (0.15 + 0.85 * u ** 1.5)
    return _norm(y, 0.5)


# ---------------------------------------------------------------- drilling
def grind(seed=1, dur=2.0, rate=7.0, hard=1.0, f0=1.0, f1=1.0):
    """A bit that shears rock: a low motor, teeth that bite `rate` times a second, and a crunch of chips."""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); g = f0 * (f1 / f0) ** (t / dur); ph = np.cumsum(rate * g) / SR
    bite = 0.35 + 0.65 * np.abs(np.sin(np.pi * ph * 1.5)) ** 3; rough = np.interp(t, np.arange(0, dur + 0.1, 0.013), r.uniform(0.2, 1, len(np.arange(0, dur + 0.1, 0.013))) ** 2)
    m = 2 * ((np.cumsum(58 * g) / SR) % 1) - 1
    y = _norm(_bp(N, 130, 620), 1) * bite * 0.9 + _norm(_bp(N, 900, 3400), 1) * bite * rough * 0.7 * hard + _norm(_lp(m, 260), 1) * 0.45 + _grains(n, r, int(70 * dur), (700, 3200), 0.004) * 0.35 * hard
    return _norm(np.tanh(y * 1.1) * _io(t, dur, 0.08, 0.14), 0.5)


def plunge(seed=1, dur=1.8):
    """Falling with the pipe through the layers: a rush that sinks, with a knock at every joint."""
    r = np.random.default_rng(seed); n, t = _t(dur); y = _norm(_sweep(r.normal(0, 1, n), 1500, 210, 0.7), 1) + 0.7 * np.sin(2 * np.pi * np.cumsum(130 * (0.33) ** (t / dur)) / SR)
    for j in range(9):
        i = int(dur * (j + 0.3) / 9 * SR); m = min(n - i, int(0.12 * SR)); q = np.arange(m) / SR; y[i:i + m] += 0.55 * (np.sin(2 * np.pi * (330 - 18 * j) * q) * np.exp(-q / 0.02) + np.sin(2 * np.pi * (880 - 50 * j) * q) * np.exp(-q / 0.010))
    return _norm(y * _io(t, dur, 0.12, 0.25), 0.5)


def whoosh(seed=1, dur=0.8, lo=220.0, hi=1900.0, peak=0.55):
    r = np.random.default_rng(seed); n, t = _t(dur); x = r.normal(0, 1, n); m = int(n * peak)
    y = np.concatenate([_sweep(x[:m], lo, hi, k=14), _sweep(x[m:], hi, lo * 1.3, k=14)])
    return _norm(y * np.where(t < dur * peak, (t / (dur * peak)) ** 2, np.clip((dur - t) / (dur * (1 - peak)), 0, 1) ** 1.6), 0.45)


# ---------------------------------------------------------------- rock
def crack(seed=1, size=1.0, tail=0.7):
    """Rock that breaks: a hard snap, a low shock, and splinters that run on."""
    r = np.random.default_rng(seed); n, t = _t(0.35 + tail); k = 1 / size
    y = 1.2 * np.sin(2 * np.pi * np.cumsum(38 * k + 120 * k * np.exp(-t / 0.03)) / SR) * np.exp(-t / (0.16 * size)) * (size > 0.5) + 1.1 * _norm(_bp(r.normal(0, 1, n), 500 * k, 5200), 1) * np.exp(-t / 0.018) + _modes(t, r, [(310 * k, .5, .05), (740 * k, .4, .03), (1480 * k, .3, .02)])
    y += _grains(n, r, int(60 * tail * size + 8), (600 * k, 4200), 0.004, when=lambda q: q.uniform(0, 1) ** 1.9) * 0.9
    return _norm(np.tanh(y * 1.2) * _io(t, 0.35 + tail, 0.0008, 0.2), 0.55)


def strain(seed=1, dur=1.2):
    """Pressure that builds against rock: a groan that climbs, pump strokes that come quicker, small ticks in the stone."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; f = 46 * (1 + 1.1 * u ** 1.6) * (1 + 0.012 * _norm(_lp(r.normal(0, 1, n), 9), 1)); ph = np.cumsum(f) / SR; saw = 2 * (ph % 1) - 1
    st = np.sin(2 * np.pi * np.cumsum(3.0 + 5.0 * u) / SR) ** 2
    y = _bp(saw, 50, 420) * (0.4 + 0.6 * st) + 0.25 * _bp(saw, 600, 1500) * u ** 2 + 0.3 * _norm(_bp(r.normal(0, 1, n), 200, 900), 1) * st * u + 0.5 * _grains(n, r, int(26 * dur), (900, 2600), 0.005, when=lambda q: q.uniform(0, 1) ** 0.5)
    return _norm(y * (0.15 + 0.85 * u ** 1.4) * _io(t, dur, 0.05, 0.02), 0.5)


def sand(seed=1, dur=2.0):
    """Grains carried in with the water: they patter against the walls and one another, then they sit."""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); w = lambda q: q.beta(1.4, 2.2)
    y = _grains(n, r, int(210 * dur), (1400, 5200), 0.0035, when=w) * 0.9 + _grains(n, r, int(60 * dur), (420, 1100), 0.008, when=w) * 0.7 + 0.5 * _norm(_bp(N, 260, 1300), 1) * np.exp(-t / (dur * 0.55))
    return _norm(y * _io(t, dur, 0.05, 0.3), 0.45)


def chill(seed=1, dur=2.0, f=880.0):
    """Heat that leaves the stone: thin glassy notes that sink, and a dry breath."""
    r = np.random.default_rng(seed); n, t = _t(dur); y = np.zeros(n)
    for j in range(int(9 * dur)):
        i = int(j / (9 * dur) * (n - 0.35 * SR)); m = int(0.35 * SR); q = np.arange(m) / SR; c = f * 2 ** ((-[0, 3, 5, 7, 10][j % 5] - 12 * (j / (9 * dur)) + 12) / 12); y[i:i + m] += (np.sin(2 * np.pi * c * q) + 0.4 * np.sin(2 * np.pi * c * 2.76 * q) * np.exp(-q / 0.03)) * np.exp(-q / 0.10) * np.minimum(1, q / 0.003) * r.uniform(0.4, 1)
    return _norm(y + 0.5 * _norm(_sweep(r.normal(0, 1, n), 3600, 1100, 0.5), 1), 0.36) * _io(t, dur, 0.15, 0.5)


def warmth(seed=1, dur=3.6, f0=55.0, f1=110.0):
    """Rock that gets hotter with depth: a low swell that climbs an octave and starts to glow with overtones."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** u) / SR
    y = sum(np.sin(k * ph + k) * g * u ** (0.25 * (k - 1)) for k, g in ((1, 1), (2, .6), (3, .45), (4, .25), (6, .14))) * (1 + 0.12 * np.sin(2 * np.pi * 4.6 * t)) + 0.35 * _norm(_bp(r.normal(0, 1, n), 90, 500), 1) * u
    return _norm(y * (0.25 + 0.75 * u) * _io(t, dur, 0.5, 0.35), 0.45)


# ---------------------------------------------------------------- water
def pipe(seed=1, dur=2.0, d0=0.0, d1=1.0, rate=60.0):
    """Water in a pipe that leads from the top (0) to the bottom of a well (1): dull and narrow when it is deep, open when it is near."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; w = d0 + (d1 - d0) * u; N = r.normal(0, 1, n); a, b, c = (_norm(_bp(N, *q), 1) for q in ((90, 320), (320, 1100), (1100, 3600)))
    x = a * (0.45 + 0.55 * w) + b * 0.75 * (1 - 0.5 * w) + c * 0.45 * (1 - 0.85 * w)
    for _ in range(int(dur * rate)):
        q = r.uniform(0, 1); i = int(q * (dur - 0.10) * SR); m = min(n - i, int(0.09 * SR)); tt = np.arange(m) / SR; f = 300 * 2 ** r.uniform(-0.3, 1.6) * (1 - 0.3 * (d0 + (d1 - d0) * q))
        x[i:i + m] += np.sin(2 * np.pi * f * tt * (1 + r.uniform(0.4, 2.4) * tt)) * np.minimum(1, tt / 0.0025) * np.exp(-tt / r.uniform(0.010, 0.030)) * r.uniform(0.1, 0.8)
    return _norm(x * _io(t, dur, 0.10, 0.18), 0.45)


def fill(seed=1, dur=1.2):
    """Water that runs down a hole and hits the bottom: the hole's own note climbs as it fills, then it is stopped dead."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.5); u = np.clip(t / dur, 0, 1); N = r.normal(0, 1, n)
    y = (_norm(_sweep(N, 240, 900, 0.3), 1) + 0.6 * _norm(_bp(N, 500, 2600), 1)) * (t < dur) * u ** 0.4; i = int(dur * SR); q = t[: n - i]
    y[i:] += 1.5 * np.sin(2 * np.pi * np.cumsum(52 + 60 * np.exp(-q / 0.03)) / SR) * np.exp(-q / 0.12) + 0.5 * _norm(_bp(N[: n - i], 200, 1200), 1) * np.exp(-q / 0.05)
    return _norm(y * _io(t, dur + 0.5, 0.08, 0.1), 0.5)


def seep(seed=1, dur=1.4):
    """Water that squeezes through a crack a few grains wide: a thin, close trickle with many small drops."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    return _norm(0.5 * _norm(_bp(r.normal(0, 1, n), 700, 2600), 1) * (0.7 + 0.3 * np.sin(2 * np.pi * 5.3 * t)) + _grains(n, r, int(80 * dur), (700, 2600), 0.012, up=0.5) * 0.8, 0.42) * _io(t, dur, 0.12, 0.2)


def boil(seed=1, dur=2.4, k=90):
    """A liquid that starts to boil: a few bubbles, then a rolling crowd."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    y = 0.45 * _norm(_bp(r.normal(0, 1, n), 180, 900), 1) * u * (0.7 + 0.3 * np.sin(2 * np.pi * 6.1 * t)) + _grains(n, r, int(k * dur), (260, 1300), 0.018, up=0.7, when=lambda q: q.uniform(0, 1) ** 0.6)
    return _norm(y * _io(t, dur, 0.05, 0.3), 0.45)


# ---------------------------------------------------------------- machines and rooms
def turbine(seed=1, dur=2.4, f0=90.0, f1=520.0, run=0.8):
    """Vapour through a wheel that runs up: a whine that climbs and holds, with the rush of the jet."""
    r = np.random.default_rng(seed); n, t = _t(dur); k = np.clip(t / run, 0, 1); k = k * k * (3 - 2 * k); ph = np.cumsum(f0 + (f1 - f0) * k) / SR; N = r.normal(0, 1, n)
    y = 0.5 * np.sin(2 * np.pi * ph) + 0.28 * np.sin(4.02 * np.pi * ph) + 0.16 * np.sin(2 * np.pi * 3.5 * ph) + 0.55 * _norm(_bp(N, 700, 4200), 1) * (0.35 + 0.65 * k) * (1 + 0.25 * np.sin(2 * np.pi * ph / 15)) + 0.35 * np.sin(2 * np.pi * np.cumsum(60 + 0 * t) / SR)
    return _norm(y * _io(t, dur, 0.12, 0.35), 0.45)


def oven(seed=1, dur=2.0):
    """A warm kitchen oven: the element's hum, and dough that ticks and sizzles softly."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    return _norm(0.6 * np.sin(2 * np.pi * 100 * t) + 0.3 * np.sin(2 * np.pi * 200 * t) + 0.35 * _norm(_bp(r.normal(0, 1, n), 140, 700), 1) + _grains(n, r, int(50 * dur), (1800, 6000), 0.003) * 0.5, 0.4) * _io(t, dur, 0.1, 0.25)


def ding(seed=1, f=1174.66):
    """The oven's little bell."""
    r = np.random.default_rng(seed); n, t = _t(1.5)
    return _norm(_modes(t, r, [(f, 1, .45), (f * 2.01, .35, .25), (f * 2.76, .30, .16), (f * 5.4, .12, .06)]) * np.minimum(1, t / 0.0012), 0.4)


def wind(seed=1, dur=3.0, f=420.0):
    """Wind over open desert."""
    r = np.random.default_rng(seed); n, t = _t(dur); g = np.interp(t, np.arange(0, dur + 0.6, 0.5), r.uniform(0.45, 1, len(np.arange(0, dur + 0.6, 0.5))))
    return _norm((_norm(_bp(r.normal(0, 1, n), f * 0.4, f * 1.8), 1) + 0.15 * _norm(_bp(r.normal(0, 1, n), 2000, 5200), 1)) * g * _io(t, dur, 0.15, 0.3), 0.4)


def crickets(seed=1, dur=2.0):
    r = np.random.default_rng(seed); n, t = _t(dur); y = np.zeros(n)
    for f, rate, ph, g in ((4350, 2.7, .1, 1), (4720, 3.1, .5, .6), (3980, 2.3, .8, .5)):
        u = (t * rate + ph) % 1; y += g * np.sin(2 * np.pi * f * t) * np.clip(np.sin(2 * np.pi * 38 * t), 0, 1) * (u < 0.42)
    return _norm(y * _io(t, dur, 0.15, 0.25), 0.3)


def blades(seed=1, dur=2.2, rate=1.6, stop=0.8):
    """A wind turbine: a soft swish at every blade, slower and slower until it stands still after `stop` s."""
    r = np.random.default_rng(seed); n, t = _t(dur); v = np.clip(1 - np.clip((t - stop) / max(0.2, dur - stop - 0.2), 0, 1), 0, 1); ph = np.cumsum(rate * v) / SR
    return _norm(_norm(_bp(r.normal(0, 1, n), 260, 1500), 1) * np.clip(np.sin(2 * np.pi * ph), 0, 1) ** 2 * v ** 0.7, 0.42) * _io(t, dur, 0.08, 0.2)


def dusk(seed=1, dur=0.9):
    """The light goes: a tone that sinks and thins."""
    n, t = _t(dur); ph = 2 * np.pi * np.cumsum(440 * 2 ** (-1.6 * t / dur)) / SR
    return _norm((np.sin(ph) + 0.4 * np.sin(2 * ph)) * _io(t, dur, 0.04, 0.6), 0.36)


def needle(seed=1, dur=1.4):
    """The needle of a dial climbs in small ticks, and stops short."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.4); y = np.zeros(n); k = 15
    for j in range(k):
        i = int(dur * (1 - (1 - j / k) ** 1.7) * SR * 0.9); m = min(n - i, int(0.08 * SR)); q = np.arange(m) / SR; y[i:i + m] += (np.sin(2 * np.pi * (1300 + 45 * j) * q) * np.exp(-q / 0.010) + 0.4 * _hp(r.normal(0, 1, m), 2500) * np.exp(-q / 0.002)) * (0.5 + 0.5 * j / k)
    return _norm(y, 0.4)


def clunk(seed=1, f=210.0, d=0.07):
    """Two machined parts that meet."""
    r = np.random.default_rng(seed); n, t = _t(0.5)
    return _norm(_modes(t, r, [(f, 1, d), (f * 2.31, .6, d * .7), (f * 4.07, .45, d * .5), (f * 7.9, .25, d * .3)]) + 0.5 * _bp(r.normal(0, 1, n), 900, 5000) * np.exp(-t / 0.004), 0.5)


def iron(seed=1, dur=1.8):
    """A cast-iron radiator that warms up: pings as it grows, and water that knocks once in its pipe."""
    r = np.random.default_rng(seed); n, t = _t(dur); y = np.zeros(n)
    for j, (u, f) in enumerate(((0.05, 523), (0.24, 659), (0.39, 587), (0.60, 784), (0.74, 698))):
        i = int(u * dur * SR); m = n - i; y[i:] += _modes(np.arange(m) / SR, r, [(f, .8, .16), (f * 2.7, .5, .07), (f * 5.1, .25, .03)]) * (1 - 0.1 * j)
    return _norm(y + 0.18 * _norm(_bp(r.normal(0, 1, n), 200, 900), 1), 0.42) * _io(t, dur, 0.001, 0.3)


def clock(seed=1, dur=2.0, k=10):
    """Years that go by: one wooden tick each, a little lower every time."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.3); y = np.zeros(n)
    for j in range(k):
        i = int(dur * j / k * SR); m = min(n - i, int(0.25 * SR)); q = np.arange(m) / SR; f = 880 * 2 ** (-j / 12); y[i:i + m] += np.sin(2 * np.pi * f * q) * np.exp(-q / 0.035) + 0.4 * np.sin(2 * np.pi * f * 2.6 * q) * np.exp(-q / 0.012) + 0.3 * _bp(r.normal(0, 1, m), 1500, 6000) * np.exp(-q / 0.003)
    return _norm(y, 0.42)


def mark(seed=1, f=587.33, g=1.5):
    """A mark drawn on the picture: two soft wooden notes."""
    n, t = _t(0.6); d = int(0.09 * SR); q = lambda f, t: (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.02)) * np.exp(-t / 0.13) * np.minimum(1, t / 0.002); y = q(f, t); y[d:] += q(f * g, t[: n - d])
    return _norm(y, 0.34)


def problem(seed=1, f=146.83):
    """A new problem: one low, round note with a question's second note above it."""
    n, t = _t(1.1); d = int(0.13 * SR); q = lambda f, t: (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.05)) * np.exp(-t / 0.26) * np.minimum(1, t / 0.004); y = q(f, t); y[d:] += 0.7 * q(f * 1.335, t[: n - d])
    return _norm(y, 0.45)


SOUNDS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_") and k not in ("Path", "butter", "sosfilt")}
# one number a shot, in dB, set by listening to the meters (tools/mixcheck.py): no shot may bury the voice or fall silent
TRIM = {"hall": 5, "last": 8, "rig": 2.5, "bit": -1.5, "ell": 3.5, "warm": .5, "oven": 1.5, "daynight": 4, "idea": 2.5, "never": 3.5, "solid1": 5, "crack": -1, "sand": 3.5, "straight1": 1, "chill": 3, "turn": .5, "fins": -2, "radiator": 5,
        "pair1": 3, "squeeze": 5, "uphot": -1, "gauge": 8, "boil": 2.5, "spin": -1, "down": 2.5, "slow": 5, "longer": -1, "utah": 2.5}


def cue_sheet() -> list:
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; S = {k: t for k, t in d["shots"]["cuts"]}; C = []; names = list(S); E = {k: (S[names[i + 1]] if i + 1 < len(names) else D) for i, k in enumerate(names)}
    add = lambda t, name, db, seed=1, **kw: C.append((t, name, db, seed, kw)); L = lambda s: E[s] - S[s]
    # ---- the hook: the hall wakes up (the lights start just before the loop), the rig, the fall, the bit that turns
    add(S["last"] - 0.05, "hall", -7, 1, dur=D - S["last"] + S["rig"] + 0.15); add(D - 0.75, "relays", -2, 1, dur=1.75)
    add(S["rig"] - 0.12, "whoosh", -6, 1, dur=0.9, lo=160.0); add(S["rig"], "wind", -10, 1, dur=L("rig")); add(S["rig"] + 0.05, "grind", -7, 1, dur=L("rig") + 0.1, rate=5.0, hard=0.5); add(A["engineers"] + 0.35, "clunk", -6, 1, f=160.0, d=0.1)
    add(S["dive"] - 0.05, "plunge", 0, 1, dur=L("dive") + 0.12); add(A["underground"] + 0.1, "grind", -9, 2, dur=0.8, rate=6.0)
    add(S["bit"] - 0.02, "grind", 0, 3, dur=L("bit") + 0.10, rate=7.5, f0=1.0, f1=1.25); add(A["turned1"] - 0.25, "whoosh", -3, 2, dur=1.3, lo=140.0, hi=900.0)
    add(S["ell"] - 0.08, "whoosh", -5, 3, dur=0.9, lo=180.0, hi=1400.0); add(A["why"], "problem", -6, 1, f=196.0)
    # ---- deeper and hotter; the oven; day and night
    add(S["warm"] + 0.15, "warmth", -1, 1, dur=L("warm") - 0.05); add(A["hotter"] - 0.05, "mark", -11, 1, f=392.0); add(A["desert"] - 0.1, "mark", -10, 2, f=440.0)
    add(S["oven"], "oven", -3, 1, dur=L("oven") + 0.1); add(A["baking"] + 0.20, "ding", -7, 1)
    add(S["daynight"], "wind", -9, 2, dur=L("daynight") + 0.1); add(A["night"] - 0.1, "dusk", -8, 1, dur=0.7); add(A["night"] + 0.05, "crickets", -8, 1, dur=0.75)
    # ---- down cold, up hot; sun and wind stop, the plant does not
    add(S["idea"] - 0.1, "whoosh", -9, 4, dur=0.7); add(A["water1"] - 0.10, "pipe", -2, 1, dur=1.45, d0=0.0, d1=1.0); add(A["came"] - 0.05, "pipe", -1, 2, dur=1.2, d0=1.0, d1=0.0, rate=90.0); add(A["hot1"] - 0.03, "mark", -8, 3, f=523.25)
    add(S["never"], "wind", -7, 3, dur=L("never") + 0.1); add(S["never"] + 0.05, "blades", -2, 1, dur=2.1, stop=0.55); add(A["never"] + 0.05, "dusk", -5, 2, dur=0.9); add(A["sun"] - 0.4, "crickets", -9, 2, dur=1.8); add(S["never"] + 0.9, "turbine", -10, 2, dur=L("never") - 0.75, f0=118.0, f1=120.0)
    # ---- the rock is solid: the hole fills and stops; pressure; it breaks; sand
    add(S["solid1"] + 0.02, "fill", 0, 1, dur=A["solid1"] + 0.05 - S["solid1"]); add(A["rock1"], "problem", -8, 2); add(A["nowhere"] - 0.1, "strain", -8, 2, dur=1.0)
    add(A["pump"] - 0.15, "strain", 0, 1, dur=A["crack1"] - A["pump"] + 0.13); add(A["crack1"] - 0.03, "crack", 2, 1, size=1.5, tail=1.1); add(A["crack1"] + 0.16, "crack", -4, 2, size=0.8); add(A["crack1"] + 0.34, "crack", -7, 3, size=0.6); add(A["crack1"] + 0.05, "pipe", -7, 3, dur=1.0, d0=0.6, d1=0.9)
    add(S["sand"] - 0.05, "sand", 0, 1, dur=L("sand") + 0.1); add(A["open1"] - 0.03, "clunk", -12, 2, f=130.0, d=0.1)
    # ---- straight down meets few cracks, and they go cold
    add(S["straight1"], "grind", -3, 4, dur=A["few"] - 0.45 - S["straight1"], rate=6.5, hard=0.8); add(A["few"] - 0.60, "problem", -7, 3); add(A["few"] - 0.50, "crack", -2, 4, size=0.9); add(A["few"] - 0.18, "crack", -3, 5, size=0.9)
    add(S["chill"] + 0.1, "chill", -1, 1, dur=L("chill") + 0.1); add(A["loses"], "warmth", -10, 2, dur=1.2, f0=110.0, f1=58.0)
    # ---- sideways: the turn, the long run, crack after crack, the radiator
    add(A["turned2"] - 0.35, "grind", -2, 5, dur=E["lie"] - A["turned2"] + 0.1, rate=7.0, f1=1.2); add(A["turned2"] - 0.15, "whoosh", -4, 5, dur=1.1, lo=150.0, hi=1100.0); add(A["flat"] - 0.05, "mark", -11, 4, f=440.0)
    for i, t in enumerate(sorted(d["cracks"])):                     # the picture reads the same times (openAt in Geothermal.js)
        add(t + 0.02, "crack", -2 - min(5, 0.5 * i), 10 + i, size=0.95 - 0.03 * (i % 5), tail=0.45)
    add(S["radiator"] - 0.15, "whoosh", -9, 6, dur=0.8); add(S["radiator"] + 0.25, "iron", -2, 1, dur=2.0)
    # ---- the second well, the squeeze, the way up
    add(S["pair1"] + 0.1, "grind", -5, 6, dur=A["catches"] - S["pair1"] - 0.15, rate=6.5, hard=0.7); add(A["catches"] - 0.1, "pipe", -4, 4, dur=1.1, d0=0.9, d1=0.7, rate=80.0); add(A["second1"] - 0.03, "mark", -11, 5, f=493.88)
    add(S["squeeze"] - 0.03, "seep", 0, 1, dur=L("squeeze") + 0.1); add(S["uphot"] - 0.05, "pipe", 1, 5, dur=L("uphot") + 0.15, d0=0.9, d1=0.0, rate=100.0); add(S["uphot"], "warmth", -8, 3, dur=1.3, f0=82.0, f1=165.0)
    # ---- too cool for steam: the dial, the boil, the turbine, back down
    add(S["gauge"] + 0.05, "needle", -2, 1, dur=1.35); add(A["thats3"], "problem", -7, 4); add(A["cool3"], "mark", -9, 6, f=440.0, g=0.75); add(A["steam"] - 0.1, "mark", -11, 7, f=587.33)
    add(A["soit"] - 0.1, "pipe", -7, 6, dur=1.4, d0=0.5, d1=0.5); add(A["second2"] + 0.35, "boil", 0, 1, dur=S["spin"] - A["second2"] + 0.2); add(A["andthat"] - 0.3, "turbine", 0, 1, dur=E["spin"] - A["andthat"] + 0.45, run=0.95)
    add(S["down"] - 0.05, "pipe", 0, 7, dur=L("down") + 0.1, d0=0.0, d1=1.0)
    # ---- it cools down year by year; longer wells, more cracks, more room
    add(A["butrock"], "problem", -7, 5); add(S["slow"] + 0.1, "seep", -9, 2, dur=A["soyear"] - S["slow"]); add(A["soyear"] + 0.1, "clock", -4, 1, dur=E["slow"] - 0.3 - A["soyear"] - 0.1); add(A["soyear"] + 0.2, "chill", -4, 2, dur=E["slow"] - A["soyear"] - 0.2, f=740.0); add(A["cooldown"] - 0.1, "warmth", -9, 4, dur=1.1, f0=104.0, f1=55.0)
    add(S["longer"] - 0.05, "grind", -1, 7, dur=L("longer") + 0.1, rate=7.5, f0=0.95, f1=1.3); add(A["longer1"] - 0.03, "mark", -10, 8, f=523.25)
    for i in range(17):
        add(S["more"] + 0.07 + 0.04 * i, "crack", -6 - 0.25 * i, 40 + i, size=0.8 - 0.02 * i, tail=0.35)
    add(S["more"] + 0.3, "pipe", -7, 8, dur=L("more") - 0.2, d0=0.7, d1=0.5); add(A["moreroom"] - 0.05, "whoosh", -6, 7, dur=1.0, lo=150.0, hi=700.0)
    # ---- Utah, and round again
    add(S["utah"] - 0.1, "whoosh", -8, 8, dur=0.7); add(S["utah"], "wind", -7, 4, dur=L("utah") + 0.1); add(S["utah"] + 0.05, "grind", -7, 8, dur=L("utah"), rate=5.0, hard=0.5); add(A["drilling"], "clunk", -6, 3, f=160.0, d=0.1); add(A["utah1"] + 0.3, "clunk", -9, 4, f=190.0, d=0.1)
    shot = lambda t: [k for k, a in S.items() if a <= max(t, 0) + 0.08][-1]
    return [(t, name, db + TRIM.get(shot(t), 0), seed, kw) for t, name, db, seed, kw in C]


def render_track(total_s: float) -> np.ndarray:
    """All cues; whatever rings past the end wraps round onto the start (the video loops)."""
    n = int(total_s * SR); out = np.zeros(2 * n + 8 * SR, np.float32); cache: dict = {}
    for t0, name, db, seed, kw in cue_sheet():
        key = (name, seed, tuple(sorted(kw.items())))
        if key not in cache:
            x = np.asarray(SOUNDS[name](seed, **kw), np.float32); m = min(len(x), 480); x[-m:] *= np.linspace(1, 0, m); cache[key] = x
        x = cache[key] * 10 ** (db / 20); i = int(round((t0 % total_s) * SR)); out[i:i + len(x)] += x
    tail = out[n:].copy(); out = out[:n].copy()
    for k in range(0, len(tail), n):
        seg = tail[k:k + n]; out[: len(seg)] += seg
    return out


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text()); x = render_track(d["duration"]); (ROOT / "audio").mkdir(exist_ok=True); sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    q = [20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9) for s in np.array_split(x, int(d["duration"]))]
    print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}, finite {np.isfinite(x).all()}; rms per second: " + " ".join(f"{v:.0f}" for v in q))
