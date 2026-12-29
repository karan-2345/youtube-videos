"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them (the vortex tube).

The film's own sound is a whirl of air: a breath of noise that goes round, brighter as it comes towards you, at the rate the picture turns. Heat is a
soft low flame, cold is a ring of thin ice. Everything is placed on the measured word times and on the cut list (renders/cache/scene.json).

    render_track(total_s) -> mono float32 at SR
"""

from __future__ import annotations

import json
import math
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


SOUNDS = {k: f for k, f in globals().items() if callable(f) and not k.startswith("_") and k not in ("Path", "butter", "sosfilt")}


def _hsh(i, k):
    s = math.sin(i * 127.1 + k * 311.7) * 43758.5453
    return s - math.floor(s)


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; cuts = d["shots"]["cuts"]
    S = {n: t for n, t in cuts}; E = {n: (cuts[i + 1][1] if i + 1 < len(cuts) else D) for i, (n, _) in enumerate(cuts)}
    C: list = []; add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    air = lambda s, db, seed, pre=0.12, post=0.2, **kw: add(S[s] - pre, "whirl", db, seed, dur=E[s] - S[s] + pre + post, **kw)
    # ---- the hook, joined to the last shot: one whirl that runs over the seam
    add(S["last"] - 0.1, "whirl", -7, 1, dur=D - S["last"] + S["enter"] + 0.2, r0=1.15, lo=240, hi=1500, a=0.3, b=0.35)
    add(S["last"] - 0.25, "whoosh", -9, 20, dur=0.8)
    add(A["heat"] - 0.06, "flame", -3, 1); add(A["heat"] - 0.04, "count", -11, 1, dur=0.42, k=16, f=1500)
    add(A["cold"] - 0.05, "ice", -5, 1); add(A["cold"], "frostgrow", -14, 1, dur=0.9)
    # ---- one stream in, two out
    add(S["enter"] - 0.15, "whoosh", -8, 2, dur=0.8); add(S["enter"], "hiss", -14, 1, dur=E["enter"] - S["enter"], lo=1200, hi=5200)
    add(A["into"] - 0.1, "whirl", -10, 2, dur=E["enter"] - A["into"] + 0.2, r0=1.3)
    add(S["frost"] - 0.1, "whoosh", -10, 3, dur=0.6); add(S["frost"], "frostgrow", -7, 2, dur=E["frost"] - S["frost"] + 0.1); add(A["freezing"] - 0.10, "ice", -7, 2, f=1760.0); add(S["frost"], "hiss", -17, 2, dur=E["frost"] - S["frost"])
    add(S["boil"] - 0.12, "whoosh", -11, 4, dur=0.6); add(A["hotter"] - 0.08, "flame", -8, 2)
    for i in range(11):
        t = S["boil"] - 0.62 + i * 0.235 + 0.05 * _hsh(i, 71)
        if S["boil"] - 0.02 < t < E["boil"] - 0.15:
            add(t, "drop", -7 - 3 * _hsh(i, 5), 30 + i)
    # ---- the parts, and three words crossed out
    for k, dt in enumerate((0.15, 0.40, 0.70, 1.05, 1.45)):
        add(S["parts"] + dt, "clink", -13, 40 + k, f=(1480, 1180, 930, 1320, 1040)[k])
    for k, w in enumerate(("heater", "coolant", "nomoving")):
        add(A[w] + 0.10 + (0.08 if k == 2 else 0), "strike", -6, 50 + k)
    # ---- clue 1: spin
    add(A["clue1"] - 0.18, "clue", -5, 1, n_=1); add(S["inlet"], "whirl", -14, 3, dur=E["inlet"] - S["inlet"] + 0.2, r0=0.8, r1=1.2); add(A["spinw"] - 0.05, "whirl", -9, 4, dur=0.8, r0=2.6, r1=3.4, a=0.05, b=0.45)
    add(S["jets"] - 0.1, "whoosh", -11, 5, dur=0.6); add(S["jets"], "hiss", -14, 3, dur=E["jets"] - S["jets"])
    for k in range(6):
        add(A["fired"] - 0.04 + 0.055 * k, "jet", -8 - k * 0.7, 60 + k)
    air("jets", -13, 5, r0=1.0)
    air("climb", -8, 6, r0=1.1, r1=2.4, hi=1900); add(A["million"] - 0.25, "count", -8, 2, dur=0.52, k=22, f=1700); add(A["million"] + 0.27, "chime", -8, 1, f=1174.66)
    # ---- the way back
    air("cone", -11, 7, r0=1.4); add(A["cone"] - 0.04, "clink", -11, 45, f=1240); add(A["escape"] - 0.12, "hiss", -9, 4, dur=E["cone"] - A["escape"] + 0.4, lo=1500)
    add(A["rest"] - 0.15, "whoosh", -7, 6, dur=1.5, lo=140, hi=1500, peak=0.45); air("dive", -11, 8, r0=1.6, lo=180, hi=1000)
    air("twin", -10, 9, r0=1.1); add(A["sonow"], "whirl", -12, 10, dur=E["twin"] - A["sonow"], r0=2.2, lo=700, hi=3200)
    # ---- clue 2: pressure
    add(A["clue2"] - 0.18, "clue", -5, 2, n_=2); air("squeeze", -14, 11, r0=1.0); add(A["squeezes"] - 0.15, "squeeze", -6, 1, dur=A["wall2"] - A["squeezes"] + 0.35)
    air("slip", -15, 12, r0=1.0); add(A["slips"] - 0.10, "whoosh", -11, 7, dur=0.9, lo=300, hi=1500); add(A["expands"] - 0.06, "swell", -4, 1, dur=1.0); add(A["cold2"] - 0.08, "ice", -8, 3)
    # ---- but
    add(A["cant"] - 0.10, "thud", -4, 1); add(S["doubt"], "whirl", -18, 13, dur=E["doubt"] - S["doubt"], r0=0.9)
    add(S["faster"], "whirl", -7, 14, dur=E["faster"] - S["faster"] + 0.1, r0=0.7, r1=3.6, hi=2100); add(S["drain"] - 0.06, "gurgle", -4, 1, dur=E["drain"] - S["drain"] + 0.16)
    add(S["slow"], "whirl", -9, 15, dur=A["warm"] - S["slow"], r0=2.8, r1=0.4, b=0.6); add(A["warm"] - 0.05, "flame", -14, 3, dur=0.9); add(A["warm"], "chime", -13, 2, f=587.33)
    # ---- clue 3: friction
    add(A["clue3"] - 0.18, "clue", -5, 3, n_=3)
    for k in range(6):
        add(A["friction"] - 0.32 + 0.12 * k, "layer", -10, 70 + k, k=k)
    air("layers", -17, 16, r0=0.9)
    add(S["rubbing"], "whirl", -14, 17, dur=E["rubbing"] - S["rubbing"], r0=1.5); add(A["rubs"] - 0.12, "rub", -5, 1, dur=E["rubbing"] - A["rubs"] + 0.5, rate=2.0)
    for k in range(6):
        add(A["energy"] - 0.15 + 1.5 * (k + 0.55) / 6, "handon", -6, 80 + k, k=k)
    add(S["result"] - 0.12, "whoosh", -9, 8, dur=1.3, lo=160, hi=1300, peak=0.6); add(A["cold3"] - 0.06, "ice", -6, 4); add(A["cold3"] - 0.1, "hiss", -14, 5, dur=1.0)
    add(A["outside"] - 0.2, "whoosh", -6, 9, dur=1.3, lo=200, hi=2600, peak=0.7); add(A["hot"] - 0.08, "flame", -4, 4); air("result", -14, 18, r0=1.2)
    # ---- mixed again
    add(A["nothing"] - 0.05, "thud", -11, 2); add(S["mix"], "hiss", -17, 6, dur=E["dial"] - S["mix"], lo=900, hi=4200, b=0.6); add(A["mixed"] - 0.62, "valve", -7, 1); add(A["mixed"] - 0.35, "whirl", -10, 19, dur=E["dial"] - A["mixed"] + 0.3, r0=2.0, r1=0.9, b=0.8)
    add(A["again"] - 0.05, "needle", -7, 1); add(A["room"] - 0.04, "chime", -11, 3, f=587.33)
    # ---- not settled; nothing moves but the air; at work
    air("argue", -16, 20, r0=1.1)
    for k, f in enumerate((587.33, 493.88, 659.26)):
        add(A["argue"] - 0.12 + 0.16 * k, "ask", -9, 90 + k, f=f)
    air("still", -8, 21, r0=1.1); add(A["withnothing"] - 0.05, "thud", -13, 3)
    add(S["mill"] - 0.10, "whoosh", -11, 10, dur=0.5); add(S["mill"] - 0.05, "milling", -8, 1, dur=E["mill"] - S["mill"] + 0.15); add(S["mill"], "hiss", -13, 7, dur=E["mill"] - S["mill"])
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
