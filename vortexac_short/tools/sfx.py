"""
tools/sfx.py -- every sound effect of "why not use it instead of air conditioners?", synthesized (no samples, no licences), and where each one goes.

The idea of the sound: the tube is a thin, bright hiss and nothing else, the air conditioner a wide, soft breath, and the compressor a heavy beat that was there
all along. Its strokes run on the picture's own crank (11.5 rad/s in the cutaway, 10.5 on the big machine), the fans of thirty air conditioners start one after
another on the moments their windows light up and pile up into one chord, and when they stop, only the small hiss is left.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR, TAU = 48_000, 2 * np.pi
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


def _fade(x, a=0.004, b=0.03):
    n = len(x); m, k = max(1, int(a * SR)), max(1, int(b * SR))
    x = x.copy(); x[:m] *= np.linspace(0, 1, m); x[n - k:] *= np.linspace(1, 0, k)
    return x


def _wob(r, dur, n, step=0.1, lo=0.75):
    k = np.arange(0, dur + 2 * step, step)
    return np.interp(np.arange(n) / SR, k, r.uniform(lo, 1.0, len(k)))


def _modes(t, r, L):
    return sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) * g for f, d, g in L)


# ================================================================== air
def whirl(seed=1, dur=3.0, r0=1.1, r1=None, lo=260.0, hi=1500.0, a=0.25, b=0.3, tone=0.0):
    """air that goes round: r0 -> r1 turns a second. Near you it is loud and bright, behind the axis soft and dull"""
    r = np.random.default_rng(seed); n, t = _t(dur); r1 = r0 if r1 is None else r1
    rate = r0 * (r1 / r0) ** (t / dur); ph = 2 * np.pi * np.cumsum(rate) / SR; near = 0.5 + 0.5 * np.sin(ph); N = r.normal(0, 1, n); lift = (rate / 1.1) ** 0.35
    K = 6; x = np.zeros(n); pos = (0.15 + 0.75 * near) * (K - 1) * np.clip(lift, 0.7, 1.5) / 1.25
    for k in range(K):
        fc = lo * (hi / lo) ** (k / (K - 1)); y = _bp(N, fc * 0.74, fc * 1.36); x += y / (y.std() + 1e-9) * np.exp(-((pos - k) / 1.1) ** 2)
    x *= (0.42 + 0.58 * near) * _wob(r, dur, n)
    x += 0.35 * _bp(N, 3000, 8000) / 0.3 * near ** 2 * 0.25
    if tone:
        x += tone * np.sin(2 * np.pi * np.cumsum(330 * lift) / SR) * near
    return _norm(x * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.42)


def hiss(seed=1, dur=2.0, lo=1800.0, hi=7500.0, a=0.05, b=0.3):
    """pressed air that escapes"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n)
    x = _bp(N, lo, hi) + 0.6 * _bp(N, lo * 0.35, lo * 0.8)
    return _norm(x * _wob(r, dur, n, 0.05, 0.8) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.35)


def jet(seed=1):
    """one slot fires"""
    r = np.random.default_rng(seed); n, t = _t(0.42); N = r.normal(0, 1, n)
    x = _bp(N, 700, 5200) * np.exp(-t / 0.09) + 0.8 * _bp(N, 180, 700) * np.exp(-t / 0.05) + np.sin(2 * np.pi * np.cumsum(70 + 90 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.05) * 0.5
    return _norm(_fade(x * np.minimum(1, t / 0.006)), 0.5)


def whoosh(seed=1, dur=0.9, lo=180.0, hi=2200.0, peak=0.55):
    """the camera's own wind: a band that sweeps up and dies away"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; N = r.normal(0, 1, n); x = np.zeros(n); K = 7
    for k in range(K):
        fc = lo * (hi / lo) ** (k / (K - 1)); y = _bp(N, fc * 0.72, fc * 1.4); x += y / (y.std() + 1e-9) * np.exp(-((u / peak * (K - 1) * 0.8 - k) / 1.6) ** 2)
    e = np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.6)
    return _norm(_fade(x * e), 0.45)


# ================================================================== heat and cold
def flame(seed=1, dur=1.1):
    """heat: a soft low burst that blooms and flutters"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n)
    f = _lp(np.abs(_bp(r.normal(0, 1, n), 8, 24)), 14); f = f / (f.std() + 1e-9)
    x = _lp(N, 420) * 2.6 * (0.8 + 0.25 * f) + _bp(N, 500, 1900) * 0.5 * (0.6 + 0.3 * f) + np.sin(2 * np.pi * np.cumsum(58 + 50 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.16) * 0.9
    return _norm(_fade(x * np.minimum(1, t / 0.035) * np.exp(-t / (0.36 * dur)), 0.004, 0.08), 0.5)


def ice(seed=1, f=2093.0):
    """cold: a thin sheet of ice is touched"""
    r = np.random.default_rng(seed); n, t = _t(1.7)
    x = _modes(t, r, [(f, 0.50, 0.8), (f * 1.503, 0.34, 0.5), (f * 2.21, 0.22, 0.35), (f * 2.97, 0.12, 0.25), (f * 4.1, 0.05, 0.2)])
    for _ in range(26):
        i = int(r.uniform(0, 0.5 * SR) ** 1.0); m = int(0.02 * SR); g = r.uniform(0.05, 0.35); q = r.uniform(3500, 9000); x[i:i + m] += np.sin(2 * np.pi * q * t[:m]) * np.exp(-t[:m] / 0.003) * g
    return _norm(_fade(x, 0.001, 0.1), 0.4)


def frostgrow(seed=1, dur=2.0):
    """ice needles that grow: a dry crackle that gets denser"""
    r = np.random.default_rng(seed); n, t = _t(dur); x = _hp(r.normal(0, 1, n), 6000) * 0.03; m = int(0.012 * SR); q = np.arange(m) / SR
    for _ in range(int(110 * dur)):
        i = int((n - m) * r.uniform() ** 0.75); f = r.uniform(2400, 8500); x[i:i + m] += np.sin(2 * np.pi * f * q) * np.exp(-q / r.uniform(0.0008, 0.0025)) * r.uniform(0.08, 0.7) ** 1.6
    return _norm(x * np.minimum(1, t / 0.1) * np.minimum(1, (dur - t) / 0.3), 0.42)


def drop(seed=1):
    """a water drop lands on hot brass and is gone"""
    r = np.random.default_rng(seed); n, t = _t(0.75); N = r.normal(0, 1, n); f = r.uniform(900, 1500)
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.7 * np.minimum(1, t / 0.03))) / SR) * np.exp(-t / 0.018) * 0.6
    s = _bp(N, 2600, 9500) * np.minimum(1, t / 0.03) * np.exp(-t / 0.17) * (0.5 + 0.9 * (_lp(np.abs(_bp(r.normal(0, 1, n), 30, 130)), 90) * 3).clip(0, 1.5))
    x += s; m = int(0.004 * SR)
    for _ in range(16):
        i = int(r.uniform(0.02, 0.45) * SR); x[i:i + m] += r.normal(0, 1, m) * np.linspace(1, 0, m) * r.uniform(0.1, 0.6)
    return _norm(_fade(x), 0.42)


# ================================================================== the machine
def clink(seed=1, f=1150.0):
    """two turned parts come apart"""
    r = np.random.default_rng(seed); n, t = _t(0.8); j = r.uniform(0.96, 1.04)
    x = _modes(t, r, [(f * j, 0.20, 0.7), (f * 1.72 * j, 0.13, 0.5), (f * 2.63 * j, 0.08, 0.4), (f * 4.1 * j, 0.04, 0.3)]) + _bp(r.normal(0, 1, n), 1800, 9000) * np.exp(-t / 0.004) * 0.9 + _bp(r.normal(0, 1, n), 500, 2400) * np.exp(-t / 0.06) * 0.25
    return _norm(_fade(x, 0.0008, 0.08), 0.42)


def strike(seed=1):
    """a word is crossed out: a felt pen, a knock at the end"""
    r = np.random.default_rng(seed); n, t = _t(0.42); N = r.normal(0, 1, n)
    x = _bp(N, 1100, 4800) * np.minimum(1, t / 0.02) * np.where(t < 0.13, 1, np.exp(-(t - 0.13) / 0.02)) * (0.7 + 0.3 * np.sin(2 * np.pi * 47 * t))
    k = int(0.13 * SR); q = t[: n - k]; x[k:] += (np.sin(2 * np.pi * np.cumsum(95 + 120 * np.exp(-q / 0.012)) / SR) * np.exp(-q / 0.055) * 1.5 + _bp(N, 400, 2200)[: n - k] * np.exp(-q / 0.008))
    return _norm(_fade(x), 0.48)


def clue(seed=1, n_=1):
    """a clue: a deep soft knock with a bronze ring above it, a step higher every time"""
    r = np.random.default_rng(seed); n, t = _t(2.0); f = (293.66, 329.63, 369.99)[n_ - 1]
    x = np.sin(2 * np.pi * np.cumsum(52 + 62 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.22) * 1.3 + _modes(t, r, [(f, 0.75, 0.42), (f * 2.0, 0.5, 0.24), (f * 2.99, 0.3, 0.14), (f * 4.2, 0.16, 0.08)]) + _bp(r.normal(0, 1, n), 300, 1600) * np.exp(-t / 0.01) * 0.6
    return _norm(_fade(x, 0.001, 0.2), 0.5)


def count(seed=1, dur=0.5, k=16, f=1900.0):
    """a figure runs up: small ticks that slow down, the last one rings"""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.5); x = np.zeros(n); m = int(0.03 * SR); q = np.arange(m) / SR
    for i in range(k):
        s = dur * (i / (k - 1)) ** 1.7; a = int(s * SR); x[a:a + m] += np.sin(2 * np.pi * f * (1 + 0.25 * i / k) * q) * np.exp(-q / 0.005) * (0.5 + 0.4 * i / k)
    a = int(dur * SR); q = t[: n - a]; x[a:] += _modes(q, r, [(f * 0.66, 0.12, 0.5), (f * 1.32, 0.08, 0.3)])
    return _norm(_fade(x, 0.001, 0.05), 0.35)


def layer(seed=1, k=0):
    """a ring of air is lifted out: a hollow, wooden note, one step higher for every ring"""
    r = np.random.default_rng(seed); n, t = _t(0.5); f = 220 * 2 ** ([0, 2, 5, 7, 9, 12][k] / 12)
    return _norm(_fade(_modes(t, r, [(f, 0.10, 1), (f * 2.76, 0.05, 0.4), (f * 5.4, 0.02, 0.2)]) + _bp(r.normal(0, 1, n), 700, 3500) * np.exp(-t / 0.012) * 0.3, 0.002), 0.42)


def rub(seed=1, dur=3.0, rate=2.0):
    """layers that rub: a grainy, dark drag that swells with every turn"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); g = _lp(np.abs(_bp(r.normal(0, 1, n), 40, 160)), 90); g /= g.std()
    sw = 0.55 + 0.45 * np.sin(2 * np.pi * rate * t)
    x = _bp(N, 150, 620) * (0.5 + 0.35 * g) * 1.6 + _bp(N, 900, 3000) * (0.2 + 0.4 * g) * 0.5 * sw
    return _norm(x * (0.6 + 0.4 * sw) * np.minimum(1, t / 0.2) * np.minimum(1, (dur - t) / 0.3), 0.45)


def handon(seed=1, k=0):
    """energy goes one layer further out"""
    r = np.random.default_rng(seed); n, t = _t(0.8); f = 146.83 * 2 ** ([0, 4, 7, 12, 16, 19][k] / 12)
    x = (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) + 0.18 * np.sin(6 * np.pi * f * t)) * np.exp(-t / 0.20) * np.minimum(1, t / 0.012) + _bp(r.normal(0, 1, n), 300, 1500) * np.exp(-t / 0.05) * 0.35
    return _norm(_fade(x, 0.002, 0.1), 0.45)


def swell(seed=1, dur=1.0):
    """something opens out: a breath that gets wider and lower"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; N = r.normal(0, 1, n)
    x = _bp(N, 160, 700) * 1.4 * np.sin(np.pi * u ** 0.6) + _bp(N, 900, 3200) * 0.4 * np.exp(-((u - 0.25) / 0.2) ** 2) + np.sin(2 * np.pi * np.cumsum(190 - 90 * u) / SR) * np.sin(np.pi * u ** 0.6) * 0.45
    return _norm(_fade(x), 0.45)


def squeeze(seed=1, dur=1.3):
    """pressure builds: a low tone that tightens, with a creak of glass"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    ph = 2 * np.pi * np.cumsum(62 + 48 * u ** 2) / SR; x = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * u ** 1.2 + _bp(r.normal(0, 1, n), 260, 1200) * u ** 2 * 0.9
    return _norm(_fade(x * np.minimum(1, (dur - t) / 0.12), 0.02, 0.1), 0.45)


def gurgle(seed=1, dur=1.5):
    """water round a drain"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); x = _bp(N, 320, 1500) * (0.45 + 0.30 * np.sin(2 * np.pi * np.cumsum(1.6 + 2.0 * t / dur) / SR)) * 0.9
    s = 0.03
    while s < dur - 0.12:
        d = r.uniform(0.03, 0.10); m = int(d * SR); q = np.arange(m) / SR; f = r.uniform(230, 760); i = int(s * SR); x[i:i + m] += np.sin(2 * np.pi * np.cumsum(f * (1 + 0.9 * q / d)) / SR) * np.sin(np.pi * q / d) * r.uniform(0.3, 1.0) * 1.3; s += r.uniform(0.02, 0.085)
    return _norm(x * np.minimum(1, t / 0.06) * np.minimum(1, (dur - t) / 0.12), 0.45)


def valve(seed=1):
    """a small brass valve is opened: a squeak, a click, and the air is there"""
    r = np.random.default_rng(seed); n, t = _t(0.5); N = r.normal(0, 1, n)
    x = np.sin(2 * np.pi * np.cumsum(820 + 260 * np.sin(np.pi * np.minimum(1, t / 0.12))) / SR) * np.exp(-((t - 0.06) / 0.035) ** 2) * 0.35 + _bp(N, 1500, 7000) * np.exp(-np.abs(t - 0.13) / 0.004) + _modes(np.maximum(0, t - 0.13), r, [(1480, 0.05, 0.4), (2900, 0.03, 0.3)]) * (t > 0.13)
    return _norm(_fade(x), 0.38)


def needle(seed=1):
    """the needle of a dial swings over and settles"""
    r = np.random.default_rng(seed); n, t = _t(1.3); sw = np.exp(-t * 3.1) * np.cos(t * 5.2)
    x = _modes(t, r, [(1318, 0.30, 0.5), (1975, 0.22, 0.35), (3160, 0.10, 0.25)]) * (1 + 0.7 * np.sin(2 * np.pi * 23 * t) * np.exp(-t / 0.35)) + _bp(r.normal(0, 1, n), 1600, 6000) * np.abs(np.gradient(sw) * SR) * 0.05
    return _norm(_fade(x, 0.003, 0.1), 0.36)


def ask(seed=1, f=587.33):
    """a question: a soft reed that bends up"""
    n, t = _t(0.55); ph = 2 * np.pi * np.cumsum(f * (1 + 0.06 * np.clip((t - 0.10) / 0.25, 0, 1))) / SR
    x = (np.sin(ph) + 0.35 * np.sin(3 * ph) + 0.12 * np.sin(5 * ph)) * np.minimum(1, t / 0.02) * np.exp(-t / 0.17)
    return _norm(_fade(x), 0.34)


def thud(seed=1):
    r = np.random.default_rng(seed); n, t = _t(0.7)
    return _norm(_fade(np.sin(2 * np.pi * np.cumsum(46 + 74 * np.exp(-t / 0.028)) / SR) * np.exp(-t / 0.17) + _lp(r.normal(0, 1, n), 500) * np.exp(-t / 0.03) * 0.8), 0.5)


def chime(seed=1, f=880.0):
    r = np.random.default_rng(seed); n, t = _t(1.6)
    return _norm(_fade(_modes(t, r, [(f, 0.5, 0.8), (f * 2.01, 0.28, 0.35), (f * 3.02, 0.14, 0.15)]) * np.minimum(1, t / 0.003), 0.001, 0.1), 0.34)


def milling(seed=1, dur=2.4, f=176.0):
    """an end mill in aluminium: the hum of its teeth, a spray of chips"""
    r = np.random.default_rng(seed); n, t = _t(dur); w = 1 + 0.012 * np.sin(2 * np.pi * 3.1 * t + seed); ph = 2 * np.pi * np.cumsum(f * w) / SR; N = r.normal(0, 1, n)
    teeth = np.maximum(0, np.sin(ph)) ** 3 + 0.5 * np.maximum(0, np.sin(ph * 4 + 1)) ** 4; x = 0.9 * _bp(N * teeth, 900, 5200) + 0.5 * _bp(N * teeth, 2600, 9000) + 0.35 * np.sin(ph) + 0.22 * np.sin(2 * ph + 0.4)
    for _ in range(int(34 * dur)):
        i = int(r.uniform(0, n - 4000)); q = t[:3600]; x[i:i + 3600] += np.sin(2 * np.pi * r.uniform(3400, 8200) * q) * np.exp(-q / 0.012) * r.uniform(0.1, 0.6)
    return _norm(_hp(x, 90) * np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.12), 0.42)


# ================================================================== made for this Short
def breeze(seed=1, dur=4.0, a=0.4, b=0.5, fan=1.0):
    """an air conditioner's breath: wide, dull air and the soft hum of its roller fan"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n)
    x = _bp(N, 140, 620) * 1.5 + _bp(N, 620, 1900) * 0.55 + _bp(N, 1900, 4200) * 0.12
    x *= _wob(r, dur, n, 0.35, 0.82); h = sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * g for f, g in ((98.0, 0.5), (196.0, 0.3), (293.5, 0.12)))
    return _norm((x / x.std() + 0.55 * fan * h) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.40)


def thinjet(seed=1, dur=3.0, a=0.15, b=0.3):
    """the tube's cold jet: narrow, bright, very steady"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n)
    x = _bp(N, 3000, 7000) + 0.35 * _bp(N, 1500, 2400) + 0.10 * np.sin(2 * np.pi * 2637 * t + 3 * np.sin(2 * np.pi * 1.1 * t)) * N.std()
    return _norm(x * _wob(r, dur, n, 0.05, 0.86) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.30)


def chug(seed=1, dur=4.0, w=10.5, ph=0.0, a=0.1, b=0.2, bright=1.0):
    """a two-cylinder piston compressor: two strokes a turn of the crank (w rad/s, angle ph at the start), a slap of the belt, its motor's hum"""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n); T = 2 * np.pi / w; m = int(0.30 * SR); q = np.arange(m) / SR
    th = [(0.0, 1.0), (T * 90 / 360, 0.72)]; k0 = -ph / w
    for off, g in th:
        s = k0 + off
        while s < 0: s += T
        while s < dur - 0.31:
            i = int(s * SR); v = g * r.uniform(0.9, 1.08); N = r.normal(0, 1, m)
            x[i:i + m] += v * (np.sin(2 * np.pi * np.cumsum(48 + 66 * np.exp(-q / 0.022)) / SR) * np.exp(-q / 0.085) * 1.5 + _bp(N, 240, 900) * np.exp(-q / 0.045) * 1.5 * bright + _bp(N, 1700, 5200) * np.exp(-q / 0.011) * 0.55 * bright)
            s += T
    N = r.normal(0, 1, n); x += 0.10 * np.sin(2 * np.pi * 100 * t) + 0.06 * np.sin(2 * np.pi * 200 * t + 1) + _bp(N, 90, 420) * 0.35 * (0.7 + 0.3 * np.sin(w * t + ph))
    return _norm(x * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.52)


def stroke(seed=1, dur=0.27):
    """one compression: air squeezed tighter, the steel reed snaps open, the hot air rushes out"""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.24); u = np.minimum(1, t / dur); N = r.normal(0, 1, n)
    x = (_bp(N, 260, 1100) * u ** 2.2 * 0.9 + np.sin(2 * np.pi * np.cumsum(60 + 120 * u ** 2) / SR) * u ** 2 * 0.9) * (t < dur)
    q = np.maximum(0, t - dur); on = t >= dur; x += on * (_modes(q, r, [(1240, 0.03, 0.5), (2380, 0.018, 0.4)]) + _bp(N, 700, 5200) * np.exp(-q / 0.055) * 1.1 + np.sin(2 * np.pi * np.cumsum(52 + 80 * np.exp(-q / 0.015)) / SR) * np.exp(-q / 0.07) * 1.3)
    return _norm(_fade(x), 0.5)


def whirr(seed=1, dur=2.0, rate=1.0, a=0.1, b=0.2):
    """the disc of an electricity meter: a fine whirr with one tick a turn"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); x = _bp(N, 2200, 5200) * (0.16 + 0.10 * np.sin(2 * np.pi * rate * t)) * min(1.0, 0.35 + 0.4 * rate) + 0.05 * np.sin(2 * np.pi * 100 * t) + 0.03 * np.sin(2 * np.pi * 300 * t)
    m = int(0.03 * SR); q = np.arange(m) / SR; s = 0.02
    while s < dur - 0.04:
        i = int(s * SR); x[i:i + m] += (np.sin(2 * np.pi * 2350 * q) * np.exp(-q / 0.004) + 0.5 * np.sin(2 * np.pi * 900 * q) * np.exp(-q / 0.006)) * 0.6; s += max(0.06, 1 / (rate * 5))
    return _norm(x * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.36)


def boil(seed=1, dur=1.2, k=46, cold=1.0):
    """a cold liquid boils: many small round bubbles, glassy when it is cold"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); x = _bp(N, 260, 1200) * 0.22
    for _ in range(int(k * dur)):
        d = r.uniform(0.018, 0.06); m = int(d * SR); q = np.arange(m) / SR; f = r.uniform(420, 1900) * (0.8 + 0.4 * cold); i = int(r.uniform(0, n - m)); x[i:i + m] += np.sin(2 * np.pi * np.cumsum(f * (1 + 0.6 * q / d)) / SR) * np.sin(np.pi * q / d) ** 1.5 * r.uniform(0.15, 0.9)
    return _norm(x * np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.15), 0.42)


def rotor(seed=1, dur=2.0, rate=1.0, ph=0.0):
    """the small rolling compressor, slowed down: one long oily squeeze a turn that tightens and lets go"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = (rate * t + ph) % 1; N = r.normal(0, 1, n)
    x = np.sin(2 * np.pi * np.cumsum(52 + 50 * u ** 2) / SR) * (0.25 + 0.9 * u ** 1.6) + _bp(N, 220, 900) * (0.10 + 0.55 * u ** 2.5) + _bp(N, 1800, 5200) * np.exp(-((u - 0.03) / 0.05) ** 2) * 0.55
    return _norm(_lp(x, 7000) * np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.12), 0.48)


def fanon(seed=1, dur=3.0, f=98.0, b=0.5):
    """one more air conditioner comes on: a relay's click, then a fan runs up and stays"""
    r = np.random.default_rng(seed); n, t = _t(dur); up = 1 - np.exp(-t / 0.22); ph = 2 * np.pi * np.cumsum(f * (0.25 + 0.75 * up) * (1 + 0.004 * np.sin(2 * np.pi * r.uniform(0.5, 1.4) * t))) / SR; N = r.normal(0, 1, n)
    x = (np.sin(ph) + 0.45 * np.sin(2 * ph + 1) + 0.18 * np.sin(3 * ph)) * 0.5 * up + _bp(N, 200, 1400) * 0.30 * up; c = _modes(t, r, [(1900, 0.010, 0.9), (760, 0.02, 0.9)]) + _bp(N, 900, 6000) * np.exp(-t / 0.004)
    return _norm((x + 0.75 * c) * np.minimum(1, (dur - t) / b), 0.45)


def plant(seed=1, dur=3.0):
    """a factory hall: a low roar far away, a few knocks of machines"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); x = _lp(N, 220) * 2.0 + _bp(N, 220, 900) * 0.28 + 0.10 * np.sin(2 * np.pi * 100 * t); m = int(0.5 * SR); q = np.arange(m) / SR
    for _ in range(int(2.2 * dur)):
        i = int(r.uniform(0, max(1, n - m))); f = r.uniform(240, 900); x[i:i + m] += _modes(q, r, [(f, 0.09, 0.5), (f * 2.3, 0.05, 0.3)])[: n - i] * r.uniform(0.15, 0.5)
    return _norm(x * np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.3), 0.40)


def inpipe(seed=1, dur=2.0):
    """pressed air runs through a long pipe"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n); x = np.zeros(n); u = t / dur
    for f, g in ((310, 1.0), (620, 0.7), (1240, 0.45), (2300, 0.25)):
        f2 = f * 1.18; x += _bp(N, f, f2) / 0.08 * g * 0.1
    return _norm((x + 0.35 * _bp(N, 2000, 6000)) * _wob(r, dur, n, 0.12, 0.75) * np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.25), 0.40)


def mains(seed=1, dur=2.0, a=0.1, b=0.3):
    """electricity: a mains hum with a little edge"""
    n, t = _t(dur); ph = 2 * np.pi * 50 * t; x = np.sin(2 * ph) + 0.5 * np.sin(4 * ph + 0.6) + 0.25 * np.sin(6 * ph + 1) + 0.22 * np.sin(12 * ph) + 0.1 * np.sin(22 * ph)
    return _norm(x * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.30)


SOUNDS = {k: f for k, f in globals().items() if callable(f) and not k.startswith("_") and k not in ("Path", "butter", "sosfilt")}


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; cuts = d["shots"]["cuts"]; S = {n: t for n, t in cuts}; ends = [t for _, t in cuts[1:]] + [D]; E = {n: e for (n, _), e in zip(cuts, ends)}
    C = []; add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    L = lambda n: E[n] - S[n]

    # ---- the pair, from the last shot round into the hook: a thin bright jet and a wide soft breath, without a seam
    add(S["last"] - 0.05, "breeze", -5, 1, dur=D - S["last"] + S["inside"] + 0.25, a=0.35, b=0.35); add(S["last"] - 0.05, "thinjet", -9, 1, dur=D - S["last"] + S["inside"] + 0.25, a=0.25, b=0.2); add(S["last"] - 0.05, "whirl", -9, 1, dur=D - S["last"] + S["inside"] + 0.25, r0=1.1)
    add(0.30, "count", -11, 1, dur=0.80, k=18, f=2300.0); add(1.10, "ice", -13, 1, f=2349.3); add(0.56, "count", -17, 2, dur=0.60, k=8, f=1300.0); add(1.22, "chime", -18, 1, f=587.33)
    # ---- nothing moves in it; the question
    add(S["inside"] - 0.25, "whoosh", -12, 2, dur=0.7, lo=300, hi=2600); add(S["inside"], "whirl", -5, 2, dur=L("inside") + 0.15, r0=1.0, r1=1.5, a=0.12, b=0.2); add(S["inside"], "thinjet", -12, 2, dur=L("inside") + 0.1)
    add(A["nomoving"] - 0.05, "thud", -14, 1)
    add(S["instead"] - 0.05, "breeze", -6, 2, dur=L("instead") + 0.15, a=0.15, b=0.2); add(S["instead"], "thinjet", -17, 3, dur=1.4, b=0.7); add(A["acs"] - 0.45, "whoosh", -13, 3, dur=0.9, lo=140, hi=1300)
    # ---- problem 1: down the hose, to what was beating all along
    add(A["first"] - 0.14, "clue", -5, 1, n_=1); add(S["hose"], "thinjet", -14, 4, dur=1.9, b=0.9); add(A["otherend"] + 0.05, "whoosh", -9, 4, dur=1.5, lo=160, hi=1800); add(S["hose"] + 0.9, "inpipe", -9, 1, dur=3.4)
    w = 10.5; t0 = A["hose"] - 0.3; add(t0, "chug", -19, 1, dur=1.3, w=w, ph=(t0 * w) % TAU, a=0.9, b=0.35, bright=0.15)
    t0 = A["leads"] - 0.15; add(t0, "chug", -10, 2, dur=A["compressor"] - t0 + 0.25, w=w, ph=(t0 * w) % TAU, a=0.55, b=0.3, bright=0.45)
    t0 = A["compressor"] - 0.1; add(t0, "chug", -1, 3, dur=E["hose"] - t0 + 0.12, w=w, ph=(t0 * w) % TAU, a=0.12, b=0.14); add(A["compressor"] - 0.08, "thud", -3, 2); add(A["compressor"] + 0.02, "clink", -13, 1, f=620.0); add(A["compressor"] - 0.65, "whoosh", -6, 5, dur=1.1, lo=120, hi=1700)
    a0 = 0.2 * 11.5; t = S["pistons"] + (TAU - a0 % TAU) / 11.5; k = 0                     # the piston is at the top at whole turns of its crank
    while t < E["pistons"] + 0.1:
        add(t - 0.27 - 0.02, "stroke", -1, 1 + k, dur=0.27); t += TAU / 11.5; k += 1
    add(S["pistons"], "chug", -12, 4, dur=L("pistons") + 0.1, w=11.5, ph=a0, bright=0.3)
    add(S["power"], "chug", -9, 5, dur=L("power") + 0.1, w=w, ph=(S["power"] * w) % TAU, b=0.25, bright=0.5); add(S["power"] + 0.1, "mains", -10, 1, dur=L("power") - 0.05); add(A["electricity"] + 0.15, "whirr", -5, 1, dur=E["power"] - A["electricity"] - 0.1, rate=1.6); add(S["power"] - 0.05, "whoosh", -14, 6, dur=0.8)
    # ---- problem 2: two rooms
    add(A["second"] - 0.14, "clue", -5, 2, n_=2); add(S["thin"], "breeze", -12, 3, dur=L("thin") + 0.1, a=0.2, b=0.3); add(S["thin"], "thinjet", -16, 5, dur=L("thin") + 0.1); add(A["cooling1"] - 0.1, "needle", -14, 1)
    add(S["room"] - 0.15, "whoosh", -14, 7, dur=0.7); add(S["room"], "thinjet", -8, 6, dur=L("room") + 0.1); add(A["freezing2"] - 0.02, "ice", -12, 2, f=2637.0); add(A["hardly"] - 0.05, "needle", -11, 2); add(A["theroom"], "thud", -15, 3)
    add(S["breeze"] - 0.15, "whoosh", -9, 8, dur=0.9, lo=130, hi=1200); add(S["breeze"], "breeze", -3, 4, dur=L("breeze") + 0.1, a=0.2, b=0.25); add(A["milder"] - 0.4, "needle", -11, 3)
    add(A["ten"] - 0.55, "swell", -5, 1, dur=1.1); add(A["ten"] - 0.05, "thud", -7, 4); add(A["ten"] + 0.24, "chime", -14, 2, f=880.0)
    # ---- problem 3: the bill, and an air conditioner only moves heat
    add(A["third"] - 0.14, "clue", -5, 3, n_=3); add(S["meter"], "whirr", -6, 2, dur=L("meter") + 0.1, rate=0.9); add(S["meter"] + 0.05, "mains", -14, 2, dur=L("meter"))
    add(S["moves"] - 0.15, "whoosh", -12, 9, dur=0.8); add(S["moves"], "breeze", -11, 5, dur=S["soak"] - S["moves"] + 0.1, a=0.2, b=0.2)
    for i in range(5):                                                                    # each portion of heat: taken up indoors, let go outside
        q = S["moves"] - 0.02 + i * 0.42; add(q + 0.10 * 2.75, "layer", -13, 1 + i, k=min(5, i)) if q + 0.1 < E["moves"] else None
        if q + 0.90 * 2.75 < E["moves"] - 0.05: add(q + 0.88 * 2.75, "handon", -11, 1 + i, k=i)
    add(A["moves1"] - 0.10, "thud", -9, 5)
    add(S["soak"] - 0.2, "whoosh", -15, 10, dur=0.7); add(S["soak"], "gurgle", -8, 1, dur=L("soak") + 0.1); add(S["soak"], "breeze", -14, 6, dur=L("soak") + 0.1, a=0.1, b=0.1); add(A["soaks"] - 0.1, "flame", -12, 1, dur=1.0)
    add(S["boil"] - 0.02, "boil", -2, 1, dur=L("boil") + 0.1, k=70); add(A["boils"] - 0.05, "swell", -13, 2, dur=0.7)
    add(S["squeeze"], "rotor", -2, 1, dur=L("squeeze") + 0.08, rate=1.0, ph=(0.965 - L("squeeze")) % 1); add(S["squeeze"], "mains", -17, 3, dur=L("squeeze")); add(A["pushes"] - 0.15, "squeeze", -7, 1, dur=0.85); add(E["squeeze"] - 0.12, "valve", -12, 1)
    add(S["outside"] - 0.05, "fanon", -7, 1, dur=L("outside") + 0.15, f=110.0, b=0.25); add(A["gives"] - 0.1, "flame", -7, 2, dur=1.4); add(A["away"] - 0.2, "whoosh", -14, 11, dur=0.8, lo=300, hi=2200)
    add(S["liquid"], "boil", -7, 2, dur=L("liquid") + 0.05, k=34, cold=0.3); add(A["turns"], "gurgle", -8, 2, dur=1.15)
    # ---- three moved for one used
    add(S["three"] - 0.1, "whoosh", -15, 12, dur=0.7); add(S["three"], "breeze", -14, 7, dur=L("three") + 0.1, a=0.15, b=0.2)
    for i in range(3):
        add(S["three"] - 1.62 + 0.22 * i + 2.53, "handon", -6, 6 + i, k=(0, 1, 2)[i])
    add(A["energy"] - 0.28, "mains", -13, 4, dur=A["uses"] - A["energy"] + 0.45); add(A["uses"] + 0.06, "clink", -8, 2, f=1480.0)
    add(S["same"], "whirr", -13, 3, dur=L("same"), rate=0.35); add(S["same"] + 0.15, "whirr", -4, 4, dur=L("same") - 0.1, rate=2.4); add(A["same"] - 0.14, "thud", -9, 6)
    # ---- thirty of them, one after another, until they are one chord
    T1 = A["thirty"] + 0.22; add(S["thirty"] - 0.05, "fanon", -10, 1, dur=E["thirty"] - S["thirty"] + 0.1, f=98.0, b=0.16); add(A["need"] - 0.1, "whoosh", -7, 13, dur=1.9, lo=110, hi=1500)
    CH = (98.0, 110.0, 146.83, 164.81, 196.0, 220.0, 293.66, 329.63)
    for i in range(1, 30):
        q = A["need"] + 0.05 + (T1 - A["need"] - 0.05) * (i / 29) ** 0.62; add(q, "fanon", -13 - 3 * i / 29, 2 + i, dur=E["thirty"] - q + 0.1, f=CH[i % 8] * (2 if i > 20 else 1), b=0.16)
    add(T1 - 0.02, "thud", -3, 7); add(T1, "chime", -12, 3, f=587.33)
    # ---- and then only the small hiss: why does it exist?
    add(S["why"] + 0.02, "whirl", -8, 3, dur=L("why") + 0.15, r0=0.9, a=0.3); add(S["why"], "thinjet", -14, 7, dur=L("why") + 0.1); add(A["exist"] + 0.28, "ask", -12, 1)
    add(S["hall"] - 0.05, "plant", -6, 1, dur=S["cabinet"] - S["hall"] + 0.2); add(S["hall"], "inpipe", -5, 2, dur=L("hall") + 0.1); add(A["factories"] - 0.45, "whoosh", -12, 14, dur=0.9, lo=140, hi=1500)
    add(S["mill"], "milling", -7, 1, dur=L("mill") + 0.05); add(S["mill"] + 0.05, "thinjet", -9, 8, dur=L("mill")); add(A["chill"] - 0.05, "ice", -11, 3, f=2093.0)
    add(S["cabinet"], "mains", -9, 5, dur=A["where"] - S["cabinet"] + 0.4, b=0.9); add(S["cabinet"], "flame", -13, 3, dur=1.0); add(A["hot"] + 0.08, "valve", -9, 2); add(A["hot"] + 0.2, "thinjet", -6, 9, dur=E["cabinet"] - A["hot"] - 0.1); add(A["where"] - 0.25, "ice", -11, 4, f=1760.0); add(A["where"] - 0.3, "frostgrow", -15, 1, dur=1.0)
    add(S["still"], "whirl", -6, 4, dur=L("still") + 0.1, r0=1.0, a=0.1); add(A["nothing"] - 0.06, "thud", -12, 8)
    add(S["last"] - 0.15, "whoosh", -13, 15, dur=0.8); add(A["good"] - 0.05, "chime", -14, 4, f=739.99); add(A["different"] - 0.1, "chime", -12, 5, f=880.0); add(D - 1.05, "whoosh", -13, 16, dur=1.3, lo=160, hi=1500)
    return C


def render_track(total_s: float) -> np.ndarray:
    """All cues; whatever rings past the end wraps round onto the start (the video loops)."""
    n = int(round(total_s * SR)); out = np.zeros(2 * n + 8 * SR, np.float32)
    for t0, name, db, seed, kw in cue_sheet():
        x = np.asarray(SOUNDS[name](seed, **kw), np.float32) * 10 ** (db / 20); i = int(round(t0 * SR))
        if i < 0:
            i += n
        out[i:i + len(x)] += x
    head = out[:n].copy()
    for k in range(n, len(out), n):
        seg = out[k:k + n]; head[: len(seg)] += seg
    return head


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text()); x = render_track(d["duration"]); (ROOT / "audio").mkdir(exist_ok=True); sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    q = [20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9) for s in np.array_split(x, 24)]; print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}, rms by 3 s (dB):", " ".join(f"{v:.0f}" for v in q))
