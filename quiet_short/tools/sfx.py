"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them (the
quietest room). Everything sits on the measured word times ("anchors"), the cut list ("shots") and the picture's own
clocks: the heart (scene.json "heart"), the breath (17 a film), the footsteps, the bounces of the simulated wave and the
time-lapse clock. Where the film says "quiet", the track really is quiet.

    render_track(total_s) -> mono float32 at SR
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


def _env(t, a, d):
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def _fade(x, out=0.02):
    m = int(out * SR)
    x[-m:] *= np.linspace(1, 0, m)
    return x


def _glide(f0, f1, t, tau):
    """phase of a tone gliding from f0 to f1 with time constant tau"""
    f = f1 + (f0 - f1) * np.exp(-t / tau)
    return 2 * np.pi * np.cumsum(f) / SR


# ---------------------------------------------------------------- shared effects (from the earlier Shorts)
def whoosh(seed=1, dur=1.0, lo=200, hi=2400):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = r.normal(0, 1, n)
    out = np.zeros(n)
    k = 8
    for i in range(k):                          # a band that sweeps up and back down
        a, b = i * n // k, (i + 1) * n // k
        c = lo + (hi - lo) * np.sin(np.pi * (i + 0.5) / k)
        out[a:b] = _bp(x, c * 0.7, min(c * 1.4, SR / 2 - 100))[a:b]
    env = np.sin(np.pi * t / dur) ** 2
    return _fade(_norm(out * env, 0.45))


def thud(seed=1):
    """The 10 kg block landing: a heavy soft thump that jiggles."""
    r = np.random.default_rng(seed)
    n, t = _t(1.0)
    body = np.sin(_glide(110, 48, t, 0.05)) * _env(t, 0.002, 0.25)
    jig = np.sin(2 * np.pi * 120 * t + 3 * np.sin(2 * np.pi * 11 * t)) * _env(t, 0.02, 0.15) * 0.35
    slap = _bp(r.normal(0, 1, n), 200, 1500) * _env(t, 0.001, 0.03) * 0.8
    return _fade(_norm(body + jig + slap, 0.6))


def inhale(seed=1, dur=1.2, strength=1.0):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 700, 4200) + 0.5 * _bp(r.normal(0, 1, n), 1800, 2600)
    env = np.sin(np.pi * np.minimum(1, t / dur) * 0.5) ** 2 * np.minimum(1, (dur - t) / 0.06)
    return _fade(_norm(x * env, 0.35 * strength))


def exhale(seed=1, dur=1.2, strength=1.0):
    """Breath out: 'hhhh' -- band noise with a soft vowel colour, quick to start, slow to die away."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 250, 2600) + 0.6 * _bp(r.normal(0, 1, n), 900, 1300)
    env = np.minimum(1, t / 0.06) * (1 - t / dur) ** 1.4
    return _fade(_norm(_lp(x, 3200) * env, 0.45 * strength))


def bubbles(seed=1, dur=1.2, count=14):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.08 * SR)
    tt = np.arange(m) / SR
    for _ in range(count):
        i = int(r.uniform(0, n - m))
        f0 = r.uniform(400, 1100)
        out[i:i + m] += np.sin(_glide(f0, f0 * 2, tt, 0.015)) * np.exp(-tt / 0.02) * r.uniform(0.3, 1)
    return _fade(_norm(out, 0.4))


def shimmer(seed=1, dur=2.0, density=60, lo=2500, hi=7500):
    """Sparkles: many tiny bright pings over an airy hiss (the specks)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = _hp(r.normal(0, 1, n), 5000) * 0.05 * np.sin(np.pi * t / dur)
    m = int(0.12 * SR)
    tt = np.arange(m) / SR
    for _ in range(int(density * dur)):
        i = int(r.uniform(0, n - m))
        f = r.uniform(lo, hi)
        out[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / r.uniform(0.015, 0.05)) * r.uniform(0.2, 1.0)
    env = np.minimum(1, t / 0.2) * np.minimum(1, (dur - t) / 0.5)
    return _fade(_norm(out * env, 0.35))


def boom(seed=1):
    """A big low hit with an airy tail (HOW?, 2,000,000+)."""
    r = np.random.default_rng(seed)
    n, t = _t(2.0)
    b = np.sin(_glide(80, 36, t, 0.15)) * _env(t, 0.004, 0.6)
    air = _lp(r.normal(0, 1, n), 1200) * _env(t, 0.01, 0.4) * 0.4
    return _fade(_norm(b + air, 0.6))


def creak(seed=1):
    """Ship's timbers: a stick-slip pulse train sweeping through a wooden resonance."""
    r = np.random.default_rng(seed)
    n, t = _t(0.9)
    f = 28 + 30 * np.sin(np.pi * t / 0.9) + r.uniform(-4, 4)
    ph = np.cumsum(f) / SR
    pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
    x = np.zeros(n)
    for lo, hi, g in [(300, 520, 1.0), (700, 1100, 0.5), (1600, 2400, 0.2)]:
        x += _bp(pulses * r.uniform(0.6, 1.0, n), lo, hi, 2) * g
    return _fade(_norm(x * np.sin(np.pi * t / 0.9), 0.4))


def tick(seed=1):
    r = np.random.default_rng(seed)
    n, t = _t(0.03)
    return _fade(_norm(_bp(r.normal(0, 1, n), 2500, 7000) * _env(t, 0.0005, 0.005), 0.3), 0.005)


def rustle(seed=1, dur=0.9):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    crinkle = (r.random(n) < 0.02) * r.normal(0, 1, n)
    x = _bp(r.normal(0, 1, n), 1500, 8000) * 0.3 + _bp(crinkle, 2000, 9000) * 3
    return _fade(_norm(x * np.sin(np.pi * t / dur) ** 0.6, 0.35))


def murmur(seed=1, dur=6.0, vowel="a"):
    """A crowd talking: many voices, vowels drifting, no words."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    for v in range(10):
        f0 = r.uniform(100, 240)
        F1 = r.uniform(400, 800); F2 = r.uniform(1000, 1900)
        x = _formant_voice(r, n, f0, [(F1, 250, 1.0), (F2, 350, 0.5)], 4, 0.08)
        syl = 0.5 + 0.5 * np.sin(2 * np.pi * r.uniform(3, 5) * t + r.uniform(0, 6))
        out += x * syl * r.uniform(0.3, 1.0)
    env = np.minimum(1, np.minimum(t, dur - t) / 0.6)
    return _norm(_lp(out, 3000) * env, 0.3)


def dim(seed=1, dur=0.9):
    """Lights going down: a falling, darkening whoosh."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = r.normal(0, 1, n)
    out = np.zeros(n)
    k = 8
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k
        c = 2400 * (1 - i / k) + 200
        out[a:b] = _bp(x, c * 0.6, c * 1.3)[a:b]
    tone = np.sin(_glide(520, 180, t, 0.3)) * 0.3
    return _fade(_norm((out + tone) * np.sin(np.pi * t / dur), 0.4))


def brush(seed=1, dur=0.35):
    """A broad brush stroke on plaster: a dry bristly swish."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 1500, 7000) * (0.7 + 0.3 * (r.random(n) > 0.5))
    env = np.sin(np.pi * t / dur) ** 1.5
    return _fade(_norm(x * env, 0.35))


def wind(seed=1, dur=4.0):
    """Desert wind: soft band noise that gusts."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 180, 1400) + 0.4 * _bp(r.normal(0, 1, n), 1500, 4000)
    g = 0.6 + 0.4 * np.sin(2 * np.pi * t / dur * 2 + 1) * np.sin(2 * np.pi * t / dur * 3)
    return _norm(x * g, 0.3)


def blorp(seed=1):
    """A wet jiggle: a low wobbling bubble with a squelch on top."""
    r = np.random.default_rng(seed)
    n, t = _t(0.6)
    f = 95 + 40 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.2)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(t, 0.01, 0.16)
    sq = _bp(r.normal(0, 1, n), 300, 1400) * _env(t, 0.004, 0.05) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * t))
    bub = np.sin(_glide(220, 520, t, 0.05)) * _env(t, 0.03, 0.07) * 0.5
    return _fade(_norm(body + 0.35 * sq + bub, 0.5))


# ---------------------------------------------------------------- made for this Short
def lub(seed=1):
    """The first heart sound: a deep soft thump, with enough body at 90 to 260 Hz to be heard on a phone."""
    r = np.random.default_rng(seed); n, t = _t(0.42)
    low = np.sin(_glide(78, 41, t, 0.035)) * _env(t, 0.006, 0.085)
    mid = np.sin(_glide(190, 96, t, 0.02)) * _env(t, 0.004, 0.045) * 0.75
    valve = _bp(r.normal(0, 1, n), 120, 420) * _env(t, 0.004, 0.028) * 0.55
    return _fade(_norm(low + mid + valve, 0.6), 0.05)


def dub(seed=1):
    """The second heart sound: shorter, higher, lighter."""
    r = np.random.default_rng(seed); n, t = _t(0.3)
    low = np.sin(_glide(96, 58, t, 0.025)) * _env(t, 0.004, 0.05)
    mid = np.sin(_glide(240, 140, t, 0.015)) * _env(t, 0.003, 0.03) * 0.7
    valve = _bp(r.normal(0, 1, n), 180, 600) * _env(t, 0.003, 0.018) * 0.5
    return _fade(_norm(low + mid + valve, 0.42), 0.05)


def heel(seed=1):
    """One shoe on a wooden floor, heel then toe, dry."""
    r = np.random.default_rng(seed); n, t = _t(0.3)
    out = np.zeros(n)
    for d, g in ((0.0, 1.0), (0.075, 0.45)):
        i = int(d * SR); tt = t[: n - i]
        out[i:] += g * (np.sin(_glide(190, 92, tt, 0.012)) * _env(tt, 0.001, 0.035) + 0.5 * _bp(r.normal(0, 1, n - i), 700, 3600) * _env(tt, 0.0008, 0.011)
                        + 0.35 * np.sin(2 * np.pi * 415 * tt) * _env(tt, 0.001, 0.022))
    return _fade(_norm(out, 0.5))


def echostep(seed=1):
    """The same step in a bare room: the picture's slowed-down rings coming back from five walls, then a tail."""
    r = np.random.default_rng(seed); s = heel(seed); n = int(2.2 * SR); out = np.zeros(n); out[: len(s)] += s
    for d, g, f in ((0.13, 0.5, 4200), (0.21, 0.42, 3600), (0.33, 0.33, 3000), (0.47, 0.26, 2500), (0.62, 0.2, 2100), (0.81, 0.15, 1800), (1.02, 0.11, 1500)):
        i = int((d + r.uniform(-0.008, 0.008)) * SR); out[i:i + len(s)] += _lp(s, f) * g
    ir = r.normal(0, 1, int(1.4 * SR)) * np.exp(-np.arange(int(1.4 * SR)) / (0.28 * SR)); ir = _bp(ir, 200, 3400); ir /= np.sqrt((ir ** 2).sum())
    from scipy.signal import oaconvolve
    wet = oaconvolve(s, ir)[:n]; out[: len(wet)] += 0.6 * wet
    return _fade(_norm(out, 0.5), 0.3)


def foam(seed=1, dur=2.0, count=90):
    """Hundreds of soft wedges pushing out of the walls: felt puffs, dense in the middle."""
    r = np.random.default_rng(seed); n, t = _t(dur); out = np.zeros(n); m = int(0.16 * SR); tt = np.arange(m) / SR
    for _ in range(count):
        i = int(np.clip(r.normal(0.42, 0.2), 0, 0.98) * (n - m)); lo = r.uniform(110, 260)
        out[i:i + m] += (_bp(r.normal(0, 1, m), lo, lo * 5) * 0.8 + np.sin(_glide(lo * 1.3, lo * 0.6, tt, 0.02)) * 0.8) * np.minimum(1, tt / 0.012) * np.exp(-tt / 0.035) * r.uniform(0.3, 1)
    return _fade(_norm(out, 0.5))


def bounce(seed=1, f=620.0, soft=0.0):
    """The wave meeting a fiberglass face: a round pluck, duller each time."""
    r = np.random.default_rng(seed); n, t = _t(0.5)
    x = np.sin(_glide(f * 1.25, f, t, 0.02)) * _env(t, 0.003, 0.09) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t) * _env(t, 0.002, 0.03)
    x += 0.45 * _bp(r.normal(0, 1, n), 300, 1800) * _env(t, 0.002, 0.035)
    return _fade(_norm(_lp(x, 3800 * (1 - 0.75 * soft)), 0.45))


def travel(seed=1, dur=5.8):
    """The travelling wave: a flutter of air whose pitch and strength sink as the gap closes round it."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    x = _bp(r.normal(0, 1, n), 260, 1500) * (0.6 + 0.4 * np.sin(2 * np.pi * (15 - 5 * u) * t))
    y = _lp(x, 520); mixd = x * (1 - u) + y * u * 1.6
    return _fade(_norm(mixd * np.minimum(1, t / 0.4) * (1 - u) ** 1.1, 0.4), 0.2)


def warm(seed=1, dur=2.6):
    """Sound turning to heat: a fine rustle of glass threads that melts into a low glow."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    fine = _bp((r.random(n) > 0.994) * r.normal(0, 1, n), 1800, 7000) * 5 * (1 - u) ** 1.6
    glow = sum(np.sin(2 * np.pi * f * t + k) / (k + 1) for k, f in enumerate((73.4, 110.0, 146.8))) * 0.35 * np.sin(np.pi * u) ** 1.2
    return _fade(_norm(fine + glow, 0.4), 0.3)


def city(seed=1, dur=5.0):
    """A street at night: a rumble, tyres going by, a bus, a horn far off."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    x = _lp(r.normal(0, 1, n), 140, 4) * 5 + _bp(r.normal(0, 1, n), 250, 900) * 0.5
    for c, w, g in ((0.22, 0.10, 1.0), (0.5, 0.13, 1.3), (0.8, 0.10, 0.9)):
        e = np.exp(-(((t / dur) - c) / w) ** 2); x += g * e * (_bp(r.normal(0, 1, n), 400, 2600) * 1.3 + 0.5 * np.sign(np.sin(2 * np.pi * (52 + 9 * np.tanh((c - t / dur) * 9)) * t)))
    i = int(0.36 * n); m = int(0.55 * SR); tt = np.arange(m) / SR
    x[i:i + m] += _lp(np.sign(np.sin(2 * np.pi * 349 * tt)) + np.sign(np.sin(2 * np.pi * 440 * tt)), 1300) * np.minimum(1, tt / 0.03) * np.minimum(1, (0.55 - tt) / 0.08) * 0.8
    return _fade(_norm(x * np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.3), 0.5))


def muffled(seed=1, dur=2.0):
    """The same street through 30 cm of concrete: a last breath of bass that is gone."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    return _fade(_norm(_lp(r.normal(0, 1, n), 75, 4) * np.exp(-t / (0.32 * dur)), 0.4), 0.2)


def spring(seed=1, dur=1.6):
    """Heavy coil springs taking up a tremor: low metal, loose and slow."""
    r = np.random.default_rng(seed); n, t = _t(dur); vib = 1 + 0.05 * np.sin(2 * np.pi * 6.1 * t) * np.exp(-t / 0.7)
    x = sum(g * np.sin(2 * np.pi * np.cumsum(f * vib) / SR + k) * np.exp(-t / d) for k, (f, g, d) in enumerate(((82, 1, 0.9), (131, 0.7, 0.6), (287, 0.4, 0.35), (463, 0.25, 0.22), (911, 0.12, 0.12))))
    return _fade(_norm(x * np.minimum(1, t / 0.012) + 0.2 * _bp(r.normal(0, 1, n), 200, 900) * _env(t, 0.005, 0.05), 0.45), 0.2)


def rush(seed=1, dur=1.9, inn=1.0):
    """Air rushing through the windpipe and out into the lungs, like wind in a hollow: louder than any real breath."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; w = r.normal(0, 1, n); out = np.zeros(n); k = 14
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k; q = (i + 0.5) / k; c = (380 + 900 * np.sin(np.pi * q)) if inn else (900 - 500 * q)
        a0 = max(0, a - 2000); out[a:b] = (_bp(w[a0:b], c * 0.6, c * 1.7) + 0.25 * _bp(w[a0:b], 2200, 4200))[a - a0:]
    out = _lp(out, 4500)
    return _fade(_norm(out * np.sin(np.pi * np.clip(u, 0, 1)) ** 1.1, 0.45))


def gurgle(seed=1, dur=1.5):
    """A stomach: a chain of wet, low, bending bubbles."""
    r = np.random.default_rng(seed); n, t = _t(dur); out = np.zeros(n); i = 0
    while i < n - int(0.2 * SR):
        m = int(r.uniform(0.09, 0.22) * SR); tt = np.arange(m) / SR; f = r.uniform(95, 260); k = r.uniform(1.3, 2.4) if r.random() < 0.65 else r.uniform(0.5, 0.8)
        e = np.abs(np.sin(np.pi * tt / tt[-1])) ** 0.7; x = np.sin(2 * np.pi * np.cumsum(f * k ** (tt / tt[-1])) / SR); x = np.tanh(1.8 * x) + 0.35 * _bp(r.normal(0, 1, m), 250, 1100)
        out[i:i + m] += x[: n - i] * e[: n - i] * r.uniform(0.3, 1.0); i += int(m * r.uniform(0.45, 0.9))
    return _fade(_norm(_bp(out, 70, 1300), 0.5), 0.1)


def joint(seed=1):
    """A knee: three dry little clicks and a creak of cartilage."""
    r = np.random.default_rng(seed); n, t = _t(0.7); out = np.zeros(n)
    for d, g in ((0.0, 1.0), (0.035, 0.5), (0.24, 0.8)):
        i = int(d * SR); tt = t[: n - i]; out[i:] += g * (np.sin(_glide(900, 340, tt, 0.004)) * _env(tt, 0.0005, 0.012) + 0.6 * _bp(r.normal(0, 1, n - i), 1200, 5200) * _env(tt, 0.0004, 0.005) + 0.5 * np.sin(2 * np.pi * 170 * tt) * _env(tt, 0.001, 0.03))
    pos = np.cumsum((1 / np.linspace(48, 95, 26))); m = int(0.012 * SR)
    for k, p in enumerate(pos):
        i = int((0.04 + p) * SR)
        if i + m < n: out[i:i + m] += 0.22 * np.sin(2 * np.pi * r.uniform(420, 620) * np.arange(m) / SR) * np.exp(-np.arange(m) / (0.003 * SR)) * np.sin(np.pi * k / 26)
    return _fade(_norm(out, 0.5))


def detents(seed=1, dur=1.4, count=15):
    """The volume knob: its clicks, a little brighter as it turns up."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.1); out = np.zeros(n); m = int(0.03 * SR); tt = np.arange(m) / SR
    for k in range(count):
        u = (k + 0.5) / count; w = 0.5 - np.sin(np.arcsin(1 - 2 * u) / 3); i = int(w * dur * SR)
        out[i:i + m] += (np.sin(2 * np.pi * (1100 + 900 * u) * tt) * np.exp(-tt / 0.004) + 0.6 * np.sin(2 * np.pi * 240 * tt) * np.exp(-tt / 0.008) + 0.3 * r.normal(0, 1, m) * np.exp(-tt / 0.0015)) * (0.5 + 0.5 * u)
    return _fade(_norm(out, 0.4))


def gainup(seed=1, dur=3.0):
    """An amplifier turned right up on nothing: hiss and a faint hum swelling out of the silence."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    x = _bp(r.normal(0, 1, n), 900, 6500) * 0.5 + _bp(r.normal(0, 1, n), 200, 900) * 0.35 + 0.12 * np.sin(2 * np.pi * 110 * t) + 0.06 * np.sin(2 * np.pi * 220 * t)
    return _fade(_norm(x * np.clip(u / 0.6, 0, 1) ** 2.2 * np.minimum(1, (dur - t) / 0.35), 0.35))


def phantom(seed=1, dur=3.0, kind=0):
    """Sounds that aren't there: 0 a wavering ring, 1 a far-off tune hummed under water, 2 whispers."""
    r = np.random.default_rng(seed); n, t = _t(dur); e = np.sin(np.pi * t / dur) ** 0.8
    if kind == 0:
        x = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * v * t + k))) / SR) / (k + 1) for k, (f, v) in enumerate(((2093, 3.1), (2107, 2.3), (3136, 4.4))))
    elif kind == 1:
        x = np.zeros(n); notes = (293.7, 349.2, 329.6, 261.6, 293.7, 440.0); L = n // len(notes)
        for k, f in enumerate(notes):
            tt = t[: min(n - k * L, int(L * 1.7))]; ff = f * (1 + 0.012 * np.sin(2 * np.pi * 4.6 * tt)); x[k * L:k * L + len(tt)] += (np.sin(2 * np.pi * np.cumsum(ff) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(ff) / SR)) * np.sin(np.pi * tt / tt[-1])
        x = _lp(x, 900)
    else:
        x = np.zeros(n); i = 0
        while i < n - int(0.3 * SR):
            m = int(r.uniform(0.07, 0.2) * SR); f = r.uniform(900, 3200); x[i:i + m] += _bp(r.normal(0, 1, m), f * 0.8, f * 1.4) * np.sin(np.pi * np.arange(m) / m) * r.uniform(0.3, 1); i += int(m * r.uniform(0.7, 1.5))
    return _fade(_norm(x * e, 0.35), 0.3)


def clickoff(seed=1):
    """A lamp's switch: two small hard clicks."""
    r = np.random.default_rng(seed); n, t = _t(0.2); out = np.zeros(n)
    for d, g, f in ((0, 0.7, 2300), (0.028, 1.0, 1500)):
        i = int(d * SR); tt = t[: n - i]; out[i:] += g * (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.004) + 0.7 * np.sin(2 * np.pi * 310 * tt) * np.exp(-tt / 0.012) + 0.4 * r.normal(0, 1, n - i) * np.exp(-tt / 0.0012))
    return _fade(_norm(out, 0.45))


def sinking(seed=1, dur=2.6):
    """The level falling past what an ear can hear: a tone that sinks and goes out."""
    n, t = _t(dur); x = np.sin(_glide(392, 62, t, 0.8)) + 0.35 * np.sin(_glide(588, 93, t, 0.8)) + 0.2 * np.sin(_glide(787, 125, t, 0.8))
    return _fade(_norm(x * np.minimum(1, t / 0.15) * (1 - t / dur) ** 0.9, 0.4), 0.2)


def swipe(seed=1, dur=0.42):
    """A thick pencil line struck through a word."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = _bp(r.normal(0, 1, n), 1400, 5200) * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 68 * t))) + 0.5 * _bp(r.normal(0, 1, n), 300, 900)
    return _fade(_norm(x * np.sin(np.pi * np.minimum(1, t / dur)) ** 0.6, 0.4))


SOUNDS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_") and k not in ("butter", "sosfilt", "Path")}


def _invert(f, lo, hi, y):
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) < y else (lo, m)
    return (lo + hi) / 2


# ---------------------------------------------------------------- the cue sheet
def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text())
    A, D, H = d["anchors"], d["duration"], d["heart"]
    S = {n: t for n, t in d["shots"]["cuts"]}
    C = []
    add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    # ---- the heart: every beat of the film's one clock, as loud as the picture shows it (dB at each time, None = silent)
    gain = [(0, -4), (A["heartbeat"], -2), (A["inner"], -4), (S["room"] - 0.05, -7), (S["room"], None),
            (S["body"], -17), (A["inside"], -9), (A["thumps"] - 0.4, -2), (A["lungs"], -4), (A["lungs"] + 0.5, -10), (A["joints"], -13), (S["head"], -13), (S["four"], None),
            (A["light"] - 0.05, None), (A["light"], -13), (A["listen"], -6), (D, -4)]
    def level(t):
        for (a, x), (b, y) in zip(gain, gain[1:]):
            if a <= t < b:
                return None if x is None else (x if y is None else x + (y - x) * (t - a) / (b - a))
        return gain[-1][1]
    for k in range(H["n"]):
        for dt, nm in ((0.02, "lub"), (0.32, "dub")):
            t = H["ph"] + k * H["per"] + dt; g = level(t)
            if g is not None:
                add(t, nm, g, 1 + k % 3)
    # ---- the breath (17 a film), under the glass figure
    P = D / 17
    for k in range(17):
        t = k * P
        if t < S["room"] - 1 or t > A["light"]:
            add(t + 0.15, "inhale", -20, k, dur=P * 0.45); add(t + P * 0.52, "exhale", -21, k, dur=P * 0.42)
    # ---- the hook: other sounds from inside
    add(A["inner"] - 0.1, "rush", -11, 1, dur=1.3); add(A["inner"] + 0.45, "gurgle", -9, 2, dur=1.0)
    # ---- the room: the lamp comes on, and the level sinks past what an ear can hear
    add(S["room"] - 0.03, "clickoff", -8, 1); add(S["room"], "whoosh", -17, 1, dur=1.1, lo=120, hi=1200)
    add(A["farq"] + 0.05, "sinking", -9, 1, dur=A["earw"] + 0.7 - A["farq"]); add(A["faint"], "boom", -17, 1)
    # ---- a normal room: every step comes back
    add(S["echo"] - 0.1, "whoosh", -17, 2, dur=0.7, lo=300, hi=2600)
    k = 0
    while A["step"] + 0.02 + k * 1.2 < S["grow"] - 0.2:
        add(A["step"] + 0.02 + k * 1.2, "echostep", -5, 1 + k % 3); k += 1
    # ---- the wedges
    add(A["walls"] + 0.1, "foam", -5, 1, dur=2.2, count=130); add(A["walls"] + 0.1, "whoosh", -11, 3, dur=1.9, lo=90, hi=900); add(A["deepw"] + 0.5, "thud", -13, 1)
    # ---- one sound between two wedges: it goes in, bounces (times from the ray through the picture's simulation), and dies
    s0 = S["slit"] + 0.1
    add(s0, "travel", -8, 1, dur=S["fiber"] - s0 + 0.2); add(s0 + 0.05, "bounce", -7, 1, f=880.0)
    for j, n in enumerate((213, 343, 414, 463, 487)):
        add(s0 + n / 490 * (S["fiber"] - s0), "bounce", -6 - 3.2 * j, 2 + j, f=(740.0, 622.3, 523.3, 440.0, 370.0)[j], soft=min(0.95, 0.2 + 0.2 * j))
    add(S["fiber"] - 0.05, "warm", -6, 1, dur=S["float"] - S["fiber"] + 0.5)
    # ---- springs, concrete, and a street that can't get in
    add(S["float"] - 0.15, "whoosh", -14, 4, dur=1.0, lo=100, hi=1100)
    add(A["springs"] - 0.05, "spring", -7, 1); add(A["springs"] + 0.75, "spring", -13, 2)
    add(A["concrete"] - 0.03, "thud", -8, 2)
    add(A["concrete"] + 0.2, "city", -5, 1, dur=A["cant"] + 0.15 - A["concrete"]); add(A["cant"] + 0.05, "boom", -12, 2); add(A["cant"], "muffled", -9, 1, dur=1.6)
    # ---- inside: lungs like wind, a stomach, a knee
    add(A["lungs"] - 0.05, "rush", -3, 2, dur=1.55); add(A["lungs"] + 0.1, "wind", -15, 1, dur=1.8)
    add(A["stom"] - 0.1, "gurgle", -3, 1, dur=1.5); add(A["stom"] + 0.4, "bubbles", -14, 1, dur=1.0, count=12)
    add(A["joints"] - 0.02, "joint", -3, 1); add(A["joints"] + 0.12, "creak", -17, 1)
    # ---- the brain turns itself up
    add(S["head"] - 0.05, "whoosh", -17, 5, dur=0.8)
    add(A["turnup"] - 0.12, "detents", -7, 1, dur=A["volume"] + 0.57 - A["turnup"]); add(A["turnup"] - 0.1, "gainup", -9, 1, dur=S["four"] - A["turnup"] + 0.35)
    # ---- three of four hear something that isn't there
    for j, kd in enumerate((0, 1, 2)):
        add(A["heard"] - 0.55 + 0.28 * j, "phantom", (-13, -7, -8)[j], 1 + j, dur=S["myth"] - A["heard"] + 0.4 - 0.28 * j, kind=kd)
    for j in range(4):
        add(A["fourmin"] + 0.02 + j * 0.24, "tick", -7, 1 + j)
    # ---- 45 minutes, crossed out, three hours: a tick for every few minutes of the clock on screen
    sm = lambda x: x * x * (3 - 2 * x)
    a0, a1, b0, b1 = S["myth"] + 0.4, A["m45"] + 0.5, A["reporter"], A["h3"] + 0.15
    for m in range(2, 45, 3):
        add(_invert(lambda t: 45 * sm(np.clip((t - a0) / (a1 - a0), 0, 1)), a0, a1, m), "tick", -6, m % 5)
    for m in range(50, 180, 6):
        add(_invert(lambda t: 45 + 135 * sm(np.clip((t - b0) / (b1 - b0), 0, 1)), b0, b1, m), "tick", -6, m % 5)
    for j in range(4):
        add(S["myth"] + 0.7 + j * 1.3, "rustle", -21, 1 + j, dur=0.5)
    add(A["reporter"] - 0.36, "swipe", -7, 1); add(A["h3"] - 0.05, "thud", -8, 3)
    # ---- sit down, turn off the light, and listen
    add(S["end"] + 0.05, "heel", -14, 4); add(A["sitd"] - 0.45, "rustle", -13, 6, dur=0.9); add(A["sitd"] + 0.3, "creak", -14, 3); add(A["sitd"] + 0.32, "thud", -17, 4)
    add(A["light"] - 0.03, "clickoff", -5, 2); add(A["light"], "dim", -14, 1, dur=1.1)
    return C


def render_track(total_s: float) -> np.ndarray:
    """All cues; whatever rings past the end wraps round onto the start (the video loops)."""
    n = int(total_s * SR)
    out = np.zeros(2 * n + 8 * SR, np.float32)          # beds may run most of a loop past the end
    cache: dict = {}
    for t0, name, gain_db, seed, kw in cue_sheet():
        key = (name, seed, tuple(sorted(kw.items())))
        if key not in cache:
            cache[key] = np.asarray(SOUNDS[name](seed, **kw), np.float32)
        snd = cache[key] * 10 ** (gain_db / 20)
        i = int(round(t0 * SR))
        if i < 0:
            snd, i = snd[-i:], 0
        out[i:i + len(snd)] += snd
    tail = out[n:].copy()
    out = out[:n].copy()
    for k in range(0, len(tail), n):
        seg = tail[k:k + n]; out[: len(seg)] += seg
    return out


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text())
    x = render_track(d["duration"])
    (ROOT / "audio").mkdir(exist_ok=True)
    sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}")
