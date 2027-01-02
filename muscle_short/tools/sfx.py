"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) for the artificial muscle, and the cue sheet that places them.

The film's own sound is air: it rushes in (a hiss that closes up as the pressure rises), turns inside a soft tube (the same hiss through a tube's resonances) and is
let go (a puff). Round it: threads that tighten (creak), rubber that stretches, steel that is bolted, a braider whose bobbins pass each other 6.4 times a second as
they do in the picture, and the steel ball that clacks off one robot and is caught softly by the other.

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
        w = np.clip(1 - np.abs(i - j * h) / h, 0, 1)
        a, b = max(0, int((j - 1) * h)), min(n, int((j + 1) * h) + 1)
        c = f0 * (f1 / f0) ** (j / k); s = max(0, a - 2400)
        out[a:b] += (_bp(x[s:b], c * (1 - q * 0.6), min(c * (1 + q), SR * 0.45))[a - s:]) * w[a:b] / np.sqrt(c)
    return out


def _modes(t, r, L):
    """a struck thing: [(frequency, loudness, decay), ...]"""
    return sum(g * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) * np.exp(-t / d) for f, g, d in L)


# ---------------------------------------------------------------- air
def airin(seed=1, dur=2.0, f0=5200.0, f1=1700.0, a=0.05, b=0.5, body=0.35):
    """Compressed air through a hose into something soft: bright when it starts, closing up as the pressure evens out, with a tube's breathy tone under it."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = r.normal(0, 1, n)
    flut = 1 + 0.10 * _norm(_lp(r.normal(0, 1, n), 11), 1)
    h = _sweep(x, f0, f1) * flut; tube = _sweep(r.normal(0, 1, n), 330, 520, 0.18) + 0.5 * _sweep(r.normal(0, 1, n), 820, 1240, 0.14)
    return _norm((_norm(h, 1) + body * _norm(tube, 1)) * _io(t, dur, a, b) * np.exp(-t / (dur * 1.1)), 0.5)


def puff(seed=1, dur=1.0, f=2600.0):
    """Air let go through a silencer: a hard start, 'pssshh', that sinks and thins out."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    x = _sweep(r.normal(0, 1, n), f * 1.5, f * 0.55, 0.7) ; low = _bp(r.normal(0, 1, n), 140, 420) * np.exp(-t / 0.10)
    return _norm((_norm(x, 1) * np.exp(-t / (dur * 0.33)) + 0.5 * _norm(low, 1)) * _io(t, dur, 0.008, dur * 0.4), 0.55)


def inside(seed=1, dur=2.0):
    """Inside the muscle: the rush, heard through its wall, with the slow beat of eddies."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = r.normal(0, 1, n)
    y = _bp(x, 170, 520) + 0.55 * _bp(x, 700, 1300) * (0.6 + 0.4 * np.sin(2 * np.pi * 3.1 * t)) + 0.16 * _bp(x, 2400, 5200) * (0.6 + 0.4 * np.sin(2 * np.pi * 4.3 * t + 1))
    return _norm(y * _io(t, dur, 0.18, 0.30), 0.5)


def chirp(seed=1, f=1500.0):
    """A small pneumatic valve: 'tst'."""
    r = np.random.default_rng(seed); n, t = _t(0.16)
    return _norm(_bp(r.normal(0, 1, n), f, f * 3) * np.exp(-t / 0.035) * np.minimum(1, t / 0.003) + _modes(t, r, [(f * 0.55, .5, .008)]), 0.4)


def whoosh(seed=1, dur=0.8, lo=220.0, hi=1900.0, peak=0.55):
    r = np.random.default_rng(seed); n, t = _t(dur); x = r.normal(0, 1, n); m = int(n * peak)
    y = np.concatenate([_sweep(x[:m], lo, hi, k=14), _sweep(x[m:], hi, lo * 1.3, k=14)])
    return _norm(y * np.where(t < dur * peak, (t / (dur * peak)) ** 2, np.clip((dur - t) / (dur * (1 - peak)), 0, 1) ** 1.6), 0.45)


# ---------------------------------------------------------------- threads and rubber
def creak(seed=1, dur=1.6, rate=34.0, f=620.0, up=1.25):
    """Threads that tighten and slide over one another: small dry slips, each with the tone of a stretched cord, faster and higher as the pull grows."""
    r = np.random.default_rng(seed); n, t = _t(dur); y = np.zeros(n); u = 0.0
    while u < dur - 0.06:
        k = u / dur; i = int(u * SR); m = int(0.045 * SR); tt = np.arange(m) / SR; c = f * up ** k * r.uniform(0.86, 1.16)
        y[i:i + m] += (np.sin(2 * np.pi * c * tt + r.uniform(0, 6)) * np.exp(-tt / 0.007) + 0.5 * np.sin(2 * np.pi * c * 2.63 * tt) * np.exp(-tt / 0.004) + 0.35 * _bp(r.normal(0, 1, m), 1500, 6500) * np.exp(-tt / 0.004)) * r.uniform(0.25, 1)
        u += r.exponential(1 / (rate * (0.6 + 0.8 * np.sin(np.pi * k))))
    return _norm((y + 0.05 * _bp(r.normal(0, 1, n), 900, 3200)) * _io(t, dur, 0.15, 0.3), 0.42)


def rubber(seed=1, dur=1.2, f0=95.0, f1=190.0):
    """Rubber that is stretched: a low, soft groan that rises, with a faint squeak on top."""
    r = np.random.default_rng(seed); n, t = _t(dur); k = t / dur; f = f0 * (f1 / f0) ** (k ** 0.8) * (1 + 0.02 * _norm(_lp(r.normal(0, 1, n), 14), 1)); ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1; y = _bp(saw, 110, 900) + 0.35 * _bp(saw, 1200, 2600) * k ** 2 + 0.15 * _bp(r.normal(0, 1, n), 500, 2200)
    return _norm(y * _io(t, dur, 0.15, 0.25), 0.42)


def boing(seed=1, f=92.0, dur=1.3, w=1.19):
    """A weight that bounces on a rubber strip: the tone follows the bounce."""
    r = np.random.default_rng(seed); n, t = _t(dur); q = 1 - np.exp(-t * 3.2) * np.cos(2 * np.pi * w * t); ph = np.cumsum(f * (1.5 - 0.42 * q)) / SR
    return _norm((np.sin(2 * np.pi * ph) + 0.4 * np.sin(4 * np.pi * ph) + 0.16 * np.sin(6 * np.pi * ph)) * np.exp(-t / 0.38) * np.minimum(1, t / 0.01) + 0.15 * _bp(r.normal(0, 1, n), 300, 1500) * np.exp(-t / 0.05), 0.45)


def twang(seed=1, f=392.0):
    """A thread that snaps taut and holds: one short, tight pluck."""
    r = np.random.default_rng(seed); n, t = _t(0.7)
    return _norm(sum(np.sin(2 * np.pi * f * k * t * (1 + 2e-4 * k * k)) / k ** 1.2 * np.exp(-t * (7 + 5 * k)) for k in range(1, 9)) + 0.4 * _bp(r.normal(0, 1, n), 1500, 6000) * np.exp(-t / 0.004), 0.42)


def thread(seed=1, dur=0.8, f0=349.23, steps=9, up=True):
    """A finger that follows one thread round the sleeve: a run of light plucks, up or down."""
    sc = np.array([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24])[:steps]; sc = sc if up else sc[::-1]; n, _ = _t(dur + 0.5); y = np.zeros(n)
    for j, s in enumerate(sc):
        i = int(j / steps * dur * SR); m = min(n - i, int(0.35 * SR)); tt = np.arange(m) / SR; f = f0 * 2 ** (s / 12)
        y[i:i + m] += (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.09) + 0.3 * np.sin(2 * np.pi * f * 3.93 * tt) * np.exp(-tt / 0.02)) * np.minimum(1, tt / 0.002) * (0.6 + 0.4 * j / steps)
    return _norm(y, 0.36)


def flop(seed=1):
    """A slack sleeve that sags: soft cloth, no tone."""
    r = np.random.default_rng(seed); n, t = _t(0.55)
    return _norm(_bp(r.normal(0, 1, n), 130, 900) * (np.exp(-((t - 0.10) / 0.05) ** 2) + 0.6 * np.exp(-((t - 0.27) / 0.08) ** 2)) + 0.25 * _bp(r.normal(0, 1, n), 1500, 5000) * np.exp(-((t - 0.16) / 0.10) ** 2), 0.4)


def flesh(seed=1, dur=1.2):
    """A muscle that bulges: a low, soft swell."""
    r = np.random.default_rng(seed); n, t = _t(dur); f = 58 + 34 * (t / dur) ** 1.2
    return _norm((np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 + 0.25 * np.sin(2 * np.pi * 23 * t)) + 0.4 * _bp(r.normal(0, 1, n), 120, 480)) * _io(t, dur, 0.3, 0.4), 0.42)


# ---------------------------------------------------------------- steel, iron, wood
def clack(seed=1, size=1.0):
    """The steel ball on a cast robot arm: hard, bright, with a short iron ring."""
    r = np.random.default_rng(seed); n, t = _t(1.5); k = 1 / size
    y = _modes(t, r, [(412 * k, .8, .20), (1010 * k, 1, .26), (1873 * k, .8, .20), (2962 * k, .55, .13), (4410 * k, .35, .07), (6230 * k, .2, .04)]) + 0.9 * _hp(r.normal(0, 1, n), 1200) * np.exp(-t / 0.003) + 1.1 * np.sin(2 * np.pi * 96 * t) * np.exp(-t / 0.07)
    return _norm(y * np.minimum(1, t / 0.0006), 0.6)


def bump(seed=1):
    """The same ball, caught by a soft arm: a round thump, then the arm swings (a low wobble that dies away)."""
    r = np.random.default_rng(seed); n, t = _t(1.5); w = 9 / (2 * np.pi)
    y = np.sin(2 * np.pi * np.cumsum(62 + 55 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.13) + 0.35 * _bp(r.normal(0, 1, n), 200, 900) * np.exp(-t / 0.025)
    wob = np.sin(2 * np.pi * np.cumsum(118 * (1 + 0.16 * np.sin(2 * np.pi * w * t) * np.exp(-t * 2.3))) / SR) * np.exp(-t / 0.42) * np.minimum(1, t / 0.05) * (0.55 + 0.45 * np.cos(2 * np.pi * w * t))
    return _norm(y + 0.55 * wob + 0.22 * _bp(r.normal(0, 1, n), 700, 2200) * np.exp(-t / 0.3) * np.abs(np.sin(2 * np.pi * w * t)) * 0.5, 0.6)


def clunk(seed=1, f=210.0, d=0.07):
    """Two machined parts that meet."""
    r = np.random.default_rng(seed); n, t = _t(0.5)
    return _norm(_modes(t, r, [(f, 1, d), (f * 2.31, .6, d * .7), (f * 4.07, .45, d * .5), (f * 7.9, .25, d * .3)]) + 0.5 * _bp(r.normal(0, 1, n), 900, 5000) * np.exp(-t / 0.004), 0.5)


def clink(seed=1, f=1900.0):
    r = np.random.default_rng(seed); n, t = _t(0.5)
    return _norm(_modes(t, r, [(f, 1, .07), (f * 1.52, .6, .05), (f * 2.71, .4, .03)]) + 0.4 * _hp(r.normal(0, 1, n), 2500) * np.exp(-t / 0.002), 0.35)


def pin(seed=1, dur=0.34):
    """A ground pin that slides into its hole and seats."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.4); s = _sweep(r.normal(0, 1, n), 1500, 4200, 0.4) * (t < dur) * np.clip(t / dur, 0, 1) ** 1.3; c = clunk(seed + 1, 520, 0.04); y = 0.45 * _norm(s, 1); i = int(dur * SR); m = min(len(c), n - i); y[i:i + m] += 2 * c[:m]
    return _norm(y, 0.5)


def nut(seed=1, dur=0.42, k=11):
    """A nut that is spun on, and the last quarter turn that bites."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.35); y = np.zeros(n)
    for j in range(k):
        i = int(dur * (j / k) ** 0.9 * SR); m = int(0.05 * SR); tt = np.arange(m) / SR; y[i:i + m] += (np.sin(2 * np.pi * (1500 + 40 * j) * tt) * np.exp(-tt / 0.006) + 0.5 * _bp(r.normal(0, 1, m), 1500, 7000) * np.exp(-tt / 0.003)) * 0.5
    c = clunk(seed + 2, 330, 0.05); i = int(dur * SR); m = min(len(c), n - i); y[i:i + m] += 2 * c[:m]
    return _norm(y, 0.45)


def chain(seed=1, dur=0.8, k=16):
    """A sling that is pulled tight: links that jump straight, quicker and quicker, then nothing moves any more."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.4); y = np.zeros(n)
    for j in range(k):
        i = int(dur * (j / k) ** 0.6 * SR); m = int(0.22 * SR); tt = np.arange(m) / SR; f = r.uniform(1300, 3600)
        y[i:i + m] += (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.03) + 0.6 * np.sin(2 * np.pi * f * 1.73 * tt) * np.exp(-tt / 0.018)) * r.uniform(0.3, 1) * (0.5 + 0.5 * j / k)
    return _norm(y, 0.4)


def heave(seed=1, dur=3.0):
    """A heavy thing leaves the ground: a low swell, and the steel above takes the load with a soft groan."""
    r = np.random.default_rng(seed); n, t = _t(dur); f = 41 + 7 * np.clip(t / dur, 0, 1); g = 88 * (1 + 0.05 * t / dur) * (1 + 0.008 * _norm(_lp(r.normal(0, 1, n), 9), 1)); saw = 2 * ((np.cumsum(g) / SR) % 1) - 1
    return _norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.0 + 0.30 * _bp(saw, 160, 700) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.9 * t)) + 0.0 * t, 0.5) * _io(t, dur, 0.35, 1.1)


def wood(seed=1, f=170.0):
    """Iron set down on oak, or lifted off it."""
    r = np.random.default_rng(seed); n, t = _t(0.6)
    return _norm(_modes(t, r, [(f, 1, .06), (f * 1.9, .55, .04), (f * 3.3, .35, .025)]) + 0.8 * np.sin(2 * np.pi * 64 * t) * np.exp(-t / 0.09) + 0.35 * _bp(r.normal(0, 1, n), 500, 2600) * np.exp(-t / 0.006), 0.55)


def servo(seed=1, dur=2.0, f0=150.0, f1=310.0, mesh=9.0):
    """An electric motor with a gear train: a whine and the gears' whirr, run up and down."""
    r = np.random.default_rng(seed); n, t = _t(dur); k = _io(t, dur, 0.5, 0.45); f = f0 + (f1 - f0) * k; ph = np.cumsum(f) / SR
    y = 0.5 * np.sin(2 * np.pi * ph) + 0.32 * np.sin(4 * np.pi * ph) + 0.25 * np.sin(2 * np.pi * mesh * ph) * (0.7 + 0.3 * np.sin(2 * np.pi * ph / 4)) + 0.16 * np.sin(2 * np.pi * mesh * 2.01 * ph) + 0.14 * _bp(r.normal(0, 1, n), 900, 3200)
    return _norm(_lp(y, 5200) * k, 0.4)


def braider(seed=1, dur=4.0, rate=6.38, near=2.6):
    """The maypole braider: bobbins that swap tracks (two wooden clicks that take turns, `rate` a second), horn gears that rumble, threads that slither; it moves away after `near` s."""
    r = np.random.default_rng(seed); n, t = _t(dur); y = 0.16 * _bp(r.normal(0, 1, n), 120, 520) * (1 + 0.5 * np.sin(2 * np.pi * rate / 2 * t)); j = 0
    while j / rate < dur - 0.1:
        i = int((j / rate + r.normal(0, 0.003) + 0.005) * SR); m = int(0.09 * SR); tt = np.arange(m) / SR; f = (640, 820)[j % 2] * r.uniform(0.98, 1.02)
        y[i:i + m] += (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.012) + 0.5 * np.sin(2 * np.pi * f * 2.7 * tt) * np.exp(-tt / 0.006) + 0.35 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.02) + 0.3 * _bp(r.normal(0, 1, m), 1500, 6000) * np.exp(-tt / 0.003)) * r.uniform(0.75, 1); j += 1
    far = np.clip((t - near) / 1.2, 0, 1); y = y * (1 - 0.62 * far) + 0.10 * _bp(r.normal(0, 1, n), 2600, 7000) * (0.6 + 0.4 * np.sin(2 * np.pi * rate * t)) * (0.35 + 0.65 * far)
    return _norm(y * _io(t, dur, 0.10, 0.35), 0.45)


def slide(seed=1, dur=0.7, f0=500.0, f1=900.0):
    """A block that runs along a steel rail."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    return _norm(_sweep(r.normal(0, 1, n), f0, f1, 0.5) * _io(t, dur, dur * 0.25, dur * 0.3) * (1 + 0.25 * np.sin(2 * np.pi * 27 * t)), 0.35)


def valve(seed=1, dur=0.5):
    """The lever of a brass ball valve: a dry rub, and the stop."""
    r = np.random.default_rng(seed); n, t = _t(dur + 0.3); y = 0.5 * _norm(_sweep(r.normal(0, 1, n), 700, 1500, 0.35) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5 * (1 + 0.5 * np.sin(2 * np.pi * 41 * t)), 1); c = clunk(seed + 3, 430, 0.045); i = int(dur * SR); m = min(len(c), n - i); y[i:i + m] += 1.6 * c[:m]
    return _norm(y, 0.45)


def mark(seed=1, f=587.33, g=1.5):
    """A mark drawn on the picture: two soft wooden notes."""
    n, t = _t(0.6); d = int(0.09 * SR); q = lambda f, t: (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.02)) * np.exp(-t / 0.13) * np.minimum(1, t / 0.002); y = q(f, t); y[d:] += q(f * g, t[: n - d])
    return _norm(y, 0.34)


def problem(seed=1, f=146.83):
    """A new problem: one low, round note with a question's second note above it."""
    n, t = _t(1.1); d = int(0.13 * SR); q = lambda f, t: (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.05)) * np.exp(-t / 0.26) * np.minimum(1, t / 0.004); y = q(f, t); y[d:] += 0.7 * q(f * 1.335, t[: n - d])
    return _norm(y, 0.45)


SOUNDS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_") and k not in ("Path", "butter", "sosfilt")}


def cue_sheet() -> list:
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; S = {k: t for k, t in d["shots"]["cuts"]}; C = []
    add = lambda t, name, db, seed=1, **kw: C.append((t, name, db, seed, kw))
    # ---- the hook: the valve opens just before the loop, the air runs down, the weave tightens, the sling takes the engine
    add(D - 1.30, "chirp", -13, 3, f=1300.0); add(D - 0.98, "clink", -15, 4, f=1250.0)
    add(D - 0.80, "valve", -5, 1); add(D - 0.72, "airin", -2, 1, dur=3.6, f1=1500.0, a=0.35, b=1.4)
    add(0.02, "creak", -5, 1, dur=2.3, rate=46.0); add(0.05, "rubber", -12, 1, dur=1.9, f0=70.0, f1=128.0)
    add(0.95, "chain", -7, 1, dur=0.75); add(1.62, "clunk", -6, 1, f=120.0, d=0.12); add(1.66, "wood", -7, 1, f=140.0)
    add(1.55, "heave", -2, 1, dur=3.9); add(2.3, "creak", -13, 2, dur=2.9, rate=16.0, f=520.0); add(2.3, "airin", -13, 2, dur=2.8, f0=2600.0, f1=1500.0, a=0.5, b=1.2)
    add(A["engine"] - 0.02, "mark", -11, 1)
    # ---- motors and gears
    add(S["motor"] - 0.10, "whoosh", -12, 2, dur=0.6); add(S["motor"], "servo", -4, 1, dur=2.75)
    for i, t in enumerate((0.25, 0.55, 0.85, 1.15)):
        add(S["motor"] + t, "clink", -12 - i, 10 + i, f=1500.0 + 260 * i)
    add(A["which"], "problem", -7, 1); hit = A["stiff"] + 0.06
    add(hit - 0.62, "whoosh", -9, 3, dur=0.66, peak=0.9); add(hit, "clack", 1, 1)
    add(A["ours"] - 0.15, "flesh", -4, 1, dur=1.3)
    # ---- the bare rubber tube
    add(S["hose"] + 0.12, "valve", -11, 2, dur=0.3); add(S["hose"] + 0.35, "airin", -4, 3, dur=2.6, b=0.9)
    add(A["but1"], "problem", -7, 2); add(A["bulges"] - 0.12, "rubber", -2, 2, dur=1.65); add(A["bulges"] - 0.1, "airin", -8, 4, dur=1.6, f0=3200.0)
    add(A["stays"] + 0.02, "wood", -9, 3, f=110.0)
    # ---- the braider, the spirals
    add(S["braider"] + 0.02, "problem", -8, 3); add(S["braider"], "braider", -2, 1, dur=S["spiral"] - S["braider"] + 0.1)
    add(A["joseph"] + 0.55, "whoosh", -12, 4, dur=1.4, lo=160.0, hi=1100.0)
    add(S["spiral"] + 0.06, "thread", -5, 1, dur=A["crossing"] + 0.2 - S["spiral"], up=False); add(A["crossing"] + 0.02, "thread", -5, 2, dur=A["spirals"] + 0.3 - A["crossing"], f0=523.25)
    # ---- threads do not stretch
    add(S["thread"] + 0.28, "boing", -3, 1); add(S["thread"] + 0.30, "twang", -4, 1, f=466.16); add(S["thread"] + 0.28, "wood", -13, 4, f=210.0)
    add(A["pushes"] - 0.15, "airin", -8, 5, dur=2.9, f0=3000.0, f1=1300.0, a=0.25, b=0.9); add(A["pushes"] - 0.1, "creak", -2, 3, dur=2.85, rate=38.0, f=470.0, up=1.5); add(A["pushes"], "rubber", -12, 3, dur=2.4, f0=62.0, f1=104.0)
    add(A["diamond1"] - 0.02, "mark", -10, 2, f=523.25); add(A["wider"] - 0.20, "creak", -6, 4, dur=1.7, rate=24.0, f=420.0, up=1.4); add(A["wider"] - 0.12, "mark", -7, 3, f=523.25, g=1.335); add(A["shorter2"] - 0.10, "mark", -7, 4, f=698.46, g=0.75)
    add(A["shorter2"] + 0.40, "whoosh", -6, 5, dur=0.95, lo=180.0, hi=1500.0); add(A["alltog"] - 0.10, "airin", -5, 6, dur=1.25, b=0.5); add(A["alltog"] - 0.05, "creak", -7, 5, dur=1.1, rate=40.0)
    add(S["quarter"] + 0.02, "airin", -5, 7, dur=1.9, b=0.6); add(S["quarter"] + 0.1, "creak", -8, 6, dur=1.6, rate=36.0); add(A["quarter"] - 0.1, "mark", -6, 5, f=523.25, g=1.335)
    add(S["inside"] - 0.05, "inside", 0, 1, dur=S["bolt"] - S["inside"] + 0.1); add(S["inside"] + 0.05, "airin", -7, 8, dur=1.8, f0=4200.0, f1=2100.0)
    # ---- bolted to an arm: air in, the load comes up; air out, it goes limp
    b = S["bolt"]; end = A["bolt"] + 0.48; add(b - 0.02, "clunk", -12, 5, f=300.0); add(b + 0.02, "pin", -3, 1, dur=max(0.15, b - 0.05 + (end - b + 0.05) * 0.66 - b - 0.02)); add(end - 0.34, "nut", -4, 1, dur=0.32)
    add(A["letin"] - 0.08, "airin", -1, 9, dur=2.3, b=0.9); add(A["in1"] - 0.02, "wood", -7, 5, f=190.0); add(A["in1"], "creak", -7, 7, dur=1.5, rate=34.0); add(A["in1"], "heave", -9, 2, dur=1.7)
    add(A["letout"] - 0.03, "puff", 1, 1, dur=1.5); add(A["out1"] + 0.20, "wood", 0, 6, f=150.0); add(A["out1"] + 0.21, "clink", -12, 20, f=900.0); add(A["out1"] + 0.55, "puff", -14, 2, dur=0.9, f=1700.0); add(A["limp"] - 0.28, "flop", -4, 1); add(A["limp"] - 0.35, "rubber", -14, 4, dur=0.7, f0=130.0, f1=70.0)
    # ---- it cannot push
    add(A["because3"], "problem", -7, 4); add(S["push"], "airin", -7, 10, dur=0.9, b=0.3); add(S["push"] + 0.05, "slide", -6, 1, dur=0.8); add(A["pull2"] + 0.34, "puff", -5, 3, dur=0.6); add(A["never"] - 0.08, "slide", -5, 2, dur=0.85, f0=760.0, f1=430.0); add(A["push"] - 0.02, "flop", -5, 2)
    # ---- the second muscle; while one fills, the other empties
    s = S["second"]; add(s + 0.15, "whoosh", -6, 6, dur=1.1, peak=0.7); add(A["other"] - 0.16, "clunk", -4, 6, f=240.0); add(A["other"] + 0.02, "pin", -8, 2, dur=0.18); add(A["other"] + 0.26, "nut", -8, 2, dur=0.24)
    add(A["biceps"] - 0.04, "mark", -12, 6, f=466.16); add(A["triceps"] - 0.18, "flesh", -7, 2, dur=0.8); add(A["triceps"] - 0.04, "mark", -12, 7, f=349.23)
    for i, (t, L) in enumerate(((A["fills"] - 0.27, A["empties"] - A["fills"] + 0.35), (A["joint"] - 0.10, A["moves"] - A["joint"] + 0.42), (A["bothw"] - 0.04, S["robot"] - A["bothw"] + 0.1))):
        add(t, "airin", -3 - i, 11 + i, dur=L + 0.25, f0=(5600.0, 4300.0)[i % 2], f1=(2300.0, 1700.0)[i % 2], b=0.45); add(t + 0.05, "puff", -7 - i, 5 + i, dur=L, f=(1900.0, 2700.0)[i % 2]); add(t + 0.1, "creak", -12, 8 + i, dur=L, rate=26.0)
    # ---- the whole arm
    r = S["robot"]
    for i in range(3):
        add(r - 0.05 + 0.22 * i, "whoosh", -7 - i, 20 + i, dur=0.72, hi=1900.0 + 400 * i, peak=0.8); add(r + 0.60 + 0.24 * i, "clunk", -3 - i, 20 + i, f=190.0 + 70 * i); add(r + 0.63 + 0.24 * i, "chirp", -8, 20 + i, f=1300.0 + 300 * i)
    add(A["robot"] - 0.62, "clink", -11, 30, f=1100.0); add(A["robot"] - 0.38, "airin", -3, 20, dur=2.1, b=0.8); add(A["robot"] - 0.36, "heave", -6, 3, dur=2.0); add(A["robot"] - 0.30, "wood", -9, 8, f=200.0); add(A["robot"] - 0.2, "puff", -12, 9, dur=1.3, f=1900.0)
    hit = A["give"] - 0.12; add(hit - 0.60, "whoosh", -9, 24, dur=0.64, peak=0.9); add(hit, "bump", 1, 1); add(hit + 0.02, "chirp", -10, 25, f=1000.0); add(hit + 0.28, "puff", -14, 11, dur=0.7, f=1500.0)
    # measured against the voice, shot by shot (the hook's rush of air would otherwise set the level for everything after it)
    trim = {"hook": -1.5, "stays": 5, "braider": 4, "spiral": 1, "swing": 5.5, "diamond": 6, "quarter": 5, "inside": -2, "bolt": 4, "rise": 1, "limp": 1.5, "push": 2.5, "second": 5, "body": 3, "both": 4, "robot": 1}
    shot = lambda t: [k for k, a in S.items() if a <= max(t, 0) + 0.08][-1]
    return [(t, name, db + trim.get(shot(t), 0), seed, kw) for t, name, db, seed, kw in C]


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
