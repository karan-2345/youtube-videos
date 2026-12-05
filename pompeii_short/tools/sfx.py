"""
tools/sfx.py -- synthesized sound effects for the Pompeii Short (numpy/scipy only, no samples) and the cue sheet.

Everything sits on the measured word times (renders/cache/scene.json "anchors"): low wind in the studio, the soft glug
of plaster, the eruption's thunder and hiss with lapilli ticking down, grains in the hollow, the trowel and the ash
sliding, the pick breaking in, pouring and brushing, one low note for the bones, a shimmer for the DNA.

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


def _fadeio(x, a=0.3, b=0.3):
    n = len(x); t = np.arange(n) / SR
    return x * np.minimum(1, t / max(a, 1e-3)) * np.minimum(1, (n / SR - t) / max(b, 1e-3))


def _smooth_noise(rng, n, rate):
    """slow random envelope (0..1) changing about `rate` times a second"""
    k = max(2, int(n / SR * rate) + 2)
    pts = rng.uniform(0, 1, k)
    return np.interp(np.arange(n), np.linspace(0, n, k), pts)


# ---------------------------------------------------------------- sounds
def wind(seed, dur=6.0):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = rng.normal(0, 1, n)
    lo = _bp(x, 120, 600); hi = _bp(x, 600, 2200) * 0.25
    g = 0.5 + 0.5 * _smooth_noise(rng, n, 0.8)
    return _norm(_fadeio((lo + hi) * g, 1.2, 1.5), 0.5)


def glug(seed):
    rng = np.random.default_rng(seed); n, t = _t(0.45)
    out = np.zeros(n)
    for k in range(rng.integers(2, 4)):
        t0 = k * rng.uniform(0.07, 0.12); tt = np.clip(t - t0, 0, None)
        f = rng.uniform(160, 260) * (1 + 0.8 * np.exp(-tt / 0.03))
        b = np.sin(2 * np.pi * np.cumsum(f) / SR) * (tt > 0) * np.minimum(1, tt / 0.004) * np.exp(-tt / 0.05)
        out += b * rng.uniform(0.6, 1)
    return _norm(_lp(out, 1500), 0.5)


def thunder(seed, dur=5.0):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = _lp(rng.normal(0, 1, n), 140, 4)
    crackle = _bp(rng.normal(0, 1, n), 300, 1500) * (rng.uniform(0, 1, n) > 0.997) * 4
    env = np.minimum(1, t / 0.25) * np.exp(-t / 1.6) * (0.6 + 0.4 * _smooth_noise(rng, n, 3))
    return _norm((x + _lp(crackle, 900) * 0.3) * env, 0.6)


def hiss(seed, dur=4.0):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = _bp(rng.normal(0, 1, n), 2500, 9000) * (0.6 + 0.4 * _smooth_noise(rng, n, 6))
    return _norm(_fadeio(x, 1.0, 1.0), 0.35)


def tick(seed):
    rng = np.random.default_rng(seed); n, t = _t(0.06)
    f = rng.uniform(1800, 3500)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.006) + _bp(rng.normal(0, 1, n), 2000, 7000) * np.exp(-t / 0.004) * 0.5
    return _norm(x, 0.4)


def grains(seed, dur=3.0):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = np.zeros(n)
    for i in rng.integers(0, n - 2000, int(dur * 40)):
        m = 300; tt = np.arange(m) / SR
        x[i:i + m] += _bp(rng.normal(0, 1, m), 3000, 8000) * np.exp(-tt / 0.002) * rng.uniform(0.2, 1)
    return _norm(_fadeio(x, 0.5, 0.8), 0.3)


def scrape(seed, dur=0.5):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = _bp(rng.normal(0, 1, n), 700, 4000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 23 * t + rng.uniform(0, 6))))
    return _norm(_fadeio(x, 0.04, 0.15), 0.45)


def slide(seed, dur=2.2):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = _bp(rng.normal(0, 1, n), 150, 2500) * (0.5 + 0.5 * _smooth_noise(rng, n, 12))
    x += _lp(rng.normal(0, 1, n), 120) * 2
    env = np.minimum(1, t / 0.15) * np.exp(-t / 0.9)
    return _norm(x * env, 0.55)


def strike(seed):
    rng = np.random.default_rng(seed); n, t = _t(0.6)
    x = _bp(rng.normal(0, 1, n), 400, 5000) * np.exp(-t / 0.03)
    x += np.sin(2 * np.pi * 95 * t) * np.exp(-t / 0.08) * 0.8
    crumble = _bp(rng.normal(0, 1, n), 1500, 6000) * (rng.uniform(0, 1, n) > 0.985) * np.exp(-t / 0.25) * 2
    return _norm(x + crumble, 0.6)


def pour(seed, dur=2.2):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = _bp(rng.normal(0, 1, n), 300, 2400) * (0.7 + 0.3 * _smooth_noise(rng, n, 18))
    bub = np.zeros(n)
    for i in rng.integers(0, n - 8000, 22):
        g = glug(int(rng.integers(0, 1e6)))[: n - i]; bub[i:i + len(g)] += g * 0.6
    return _norm(_fadeio(x + bub, 0.08, 0.4), 0.5)


def brush(seed, dur=2.0):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = _bp(rng.normal(0, 1, n), 1500, 7000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 2.4 * t)) ** 2)
    return _norm(_fadeio(x, 0.1, 0.4), 0.3)


def low_note(seed, dur=4.5, f=73.42):
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * h * t + h) / h ** 1.3 for h in range(1, 7))
    x *= 1 + 0.15 * np.sin(2 * np.pi * 4.8 * t) * np.minimum(1, t / 1.0)
    env = np.minimum(1, t / 0.35) * np.exp(-t / 2.2)
    return _norm(_lp(x * env, 1600), 0.55)


def shimmer(seed, dur=3.0):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = np.zeros(n)
    for f in (880, 1174.7, 1318.5, 1760, 2349.3):
        x += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(3, 7) * t))
    env = np.minimum(1, t / 0.6) * np.exp(-t / 1.2)
    return _norm(x * env, 0.3)


def thud(seed):
    n, t = _t(0.7)
    f = 45 + 60 * np.exp(-t / 0.04)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    return _norm(x, 0.55)


def whoosh(seed, dur=0.9):
    rng = np.random.default_rng(seed); n, t = _t(dur)
    x = rng.normal(0, 1, n)
    out = np.zeros(n)
    for k in range(0, n, 2400):
        c = 400 + 2600 * np.sin(np.pi * k / n)
        seg = slice(k, min(n, k + 2400))
        out[seg] = _bp(x, c * 0.7, c * 1.4)[seg]
    return _norm(out * np.sin(np.pi * t / dur) ** 2, 0.35)


SOUNDS = {"wind": wind, "glug": glug, "thunder": thunder, "hiss": hiss, "tick": tick, "grains": grains, "scrape": scrape,
          "slide": slide, "strike": strike, "pour": pour, "brush": brush, "low": low_note, "shimmer": shimmer, "thud": thud,
          "whoosh": whoosh, "wind_long": lambda s: wind(s, 12.0), "hiss_long": lambda s: hiss(s, 5.0)}


def cue_sheet() -> list[tuple[float, str, float, int]]:
    d = json.loads(SCENE.read_text())
    A, D = d["anchors"], d["duration"]
    c = []
    add = lambda t, name, db, seed: c.append((round(t, 4), name, db, seed))
    # ---- hook: low wind in the studio, plaster glugging up into the hollow
    add(-0.6, "wind_long", -16, 1)
    for k, tg in enumerate((0.25, 2.2, 4.1, 6.6, 8.3, 9.4, A["fill"], A["fill"] + 0.45, A["plaster1"])):
        add(tg, "glug", -18 + (3 if tg >= A["fill"] else 0), 10 + k)
    # ---- eruption
    add(A["erupt"] - 0.25, "whoosh", -16, 1)
    add(A["vesuvius"] - 0.2, "thunder", -9, 1)
    add(A["y79"] - 0.05, "thud", -15, 1)
    add(A["hotash"] - 0.4, "hiss_long", -15, 2)
    r = np.random.default_rng(5)
    for k in range(26):
        add(A["erupt"] + 0.4 + r.uniform(0, A["sethard"] - A["erupt"]), "tick", -24 + r.uniform(-4, 3), 100 + k)
    add(A["sethard"] - 0.1, "slide", -18, 1)
    # ---- rot: near silence, small falling grains; the hollow underground
    add(A["rotted"] - 0.3, "grains", -22, 1)
    add(A["holes"] - 0.3, "whoosh", -19, 2)
    add(A["under"] - 0.2, "grains", -24, 2)
    add(A["y1800"] - 0.05, "thud", -17, 2)
    # ---- dig
    add(A["dighole"] + 0.05, "scrape", -14, 1)
    for k in range(5):
        add(A["clearing"] - 0.1 + 0.42 * k, "scrape", -16 - k, 2 + k)
    add(A["destroys"] - 0.1, "slide", -11, 2)
    add(A["destroys"] + 0.6, "grains", -18, 3)
    # ---- pour: the pick breaks in, light falls in, plaster pours, then brushes
    add(A["y1863"] - 0.05, "thud", -15, 3)
    add(A["broke"] - 0.05, "strike", -11, 1)
    add(A["broke"] + 0.25, "grains", -20, 4)
    add(A["broke"] + 0.1, "shimmer", -22, 1)
    add(A["liquid"] - 0.05, "pour", -12, 1)
    add(A["cleared"] - 0.1, "brush", -16, 1)
    add(A["uncovered"] + 0.1, "brush", -18, 2)
    # ---- bones, DNA
    add(A["bonesin"] - 0.1, "low", -12, 1)
    add(A["y2024"] - 0.05, "thud", -16, 4)
    add(A["dnaw"] - 0.2, "shimmer", -15, 2)
    add(A["figure"] - 0.3, "whoosh", -19, 3)
    add(A["aman"] - 0.05, "low", -14, 2)
    # ---- close: wind returns, and the plaster starts again as the film loops
    add(A["close"] - 0.4, "whoosh", -18, 4)
    add(A["gave"] - 0.8, "wind", -17, 5)
    add(A["tookbones"] - 0.1, "shimmer", -21, 3)
    add(D - 0.35, "glug", -18, 30)
    return sorted(c)


def render_track(total_s: float) -> np.ndarray:
    out = np.zeros(int((total_s + 14) * SR), np.float32)
    cache: dict = {}
    for t0, name, gain_db, seed in cue_sheet():
        key = (name, seed)
        if key not in cache:
            cache[key] = SOUNDS[name](seed).astype(np.float32)
        snd = cache[key] * 10 ** (gain_db / 20)
        i = int(round(t0 * SR))
        if i < 0:                                     # starts before frame 0: its head wraps onto the end
            out[int(total_s * SR) + i:int(total_s * SR)] += snd[: -i]
            snd, i = snd[-i:], 0
        j = min(len(out), i + len(snd))
        out[i:j] += snd[: j - i]
    n = int(total_s * SR)
    tail = out[n:].copy()                             # tails past the end wrap round onto the start (seamless loop)
    out = out[:n]
    out[: len(tail)] += tail[: n]
    return out
