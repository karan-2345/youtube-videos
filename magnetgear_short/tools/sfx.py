"""
tools/sfx.py -- every sound effect of the magnetic gear Short, synthesized (no samples, no licences), and its place in the film.
Everything is placed on the word times and cuts of renders/cache/scene.json, and on the wheels' own clocks: a tooth that meets a
tooth, a magnet that flies home and a slip each sound when they happen in the picture.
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
def blorp(seed=1):
    """A wet jiggle: a low wobbling bubble with a squelch on top."""
    r = np.random.default_rng(seed)
    n, t = _t(0.6)
    f = 95 + 40 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.2)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(t, 0.01, 0.16)
    sq = _bp(r.normal(0, 1, n), 300, 1400) * _env(t, 0.004, 0.05) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * t))
    bub = np.sin(_glide(220, 520, t, 0.05)) * _env(t, 0.03, 0.07) * 0.5
    return _fade(_norm(body + 0.35 * sq + bub, 0.5))


def melt(seed=1, dur=1.2):
    """Oozing: a slow, slumping wet sweep downwards."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    noise = r.normal(0, 1, n)
    out = np.zeros(n)
    for k, (lo, hi) in enumerate([(180, 700), (260, 1000), (120, 420)]):
        seg = _bp(noise, lo, hi) * (0.6 + 0.4 * np.sin(2 * np.pi * (5 + 2 * k) * t + k))
        out += seg
    tone = np.sin(_glide(260, 110, t, 0.5)) * 0.4
    env = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm((out + tone) * env, 0.45))


def drip(seed=1):
    """A drop: the classic plip, a short tone that bends up."""
    r = np.random.default_rng(seed)
    n, t = _t(0.25)
    f0 = r.uniform(500, 800)
    x = np.sin(_glide(f0, f0 * 2.3, t, 0.018)) * _env(t, 0.001, 0.045)
    return _fade(_norm(x, 0.45))


def stretch(seed=1, dur=0.75):
    """Rubbery stretching: a rising creaky tone with fibre crackle (fat turning into 'muscle')."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = 90 + 120 * (t / dur) ** 1.4
    ph = 2 * np.pi * np.cumsum(f) / SR
    saw = 2 * ((ph / (2 * np.pi)) % 1) - 1
    tone = _bp(saw, 150, 1600) * (0.7 + 0.3 * np.sin(2 * np.pi * 23 * t))
    crack = (r.random(n) > 0.9985) * r.normal(0, 1, n)
    crack = _bp(crack, 1500, 6000) * 6
    env = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.12)
    return _fade(_norm((tone + 0.4 * crack) * env, 0.45))


def bead(seed=1):
    """A tiny high plip: a bead of sweat."""
    r = np.random.default_rng(seed)
    n, t = _t(0.12)
    f0 = r.uniform(1700, 2600)
    return _fade(_norm(np.sin(_glide(f0, f0 * 1.6, t, 0.01)) * _env(t, 0.0005, 0.02), 0.3))


def xstamp(seed=1):
    """'No': a punchy low thud and a short muted buzz."""
    r = np.random.default_rng(seed)
    n, t = _t(0.45)
    thud = np.sin(_glide(140, 52, t, 0.03)) * _env(t, 0.001, 0.12)
    buzz = (np.sign(np.sin(2 * np.pi * 196 * t)) + np.sign(np.sin(2 * np.pi * 207.7 * t))) * 0.5
    buzz = _lp(buzz, 1400) * _env(t, 0.003, 0.09) * 0.45
    hit = _bp(r.normal(0, 1, n), 800, 4000) * _env(t, 0.0005, 0.012) * 0.6
    return _fade(_norm(thud + buzz + hit, 0.55))


def rewind(seed=1, dur=0.32):
    """A quick reverse whoosh (back to the lump)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 400, 3000)
    env = (t / dur) ** 2.5
    return _fade(_norm(x * env, 0.4), 0.01)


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


def whoomp(seed=1):
    """An impact into the gold: a low boom with a soft air burst."""
    r = np.random.default_rng(seed)
    n, t = _t(1.4)
    boom = np.sin(_glide(90, 42, t, 0.12)) * _env(t, 0.004, 0.45)
    air = _lp(r.normal(0, 1, n), 1800) * _env(t, 0.002, 0.18) * 0.5
    return _fade(_norm(boom + air, 0.6))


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


def chime(seed=1, f0=1046.5):
    """The right answer: two bright bell notes a major third apart."""
    n, t = _t(1.6)
    out = np.zeros(n)
    for k, f in enumerate((f0, f0 * 1.26)):
        d = int(k * 0.09 * SR)
        tt = t[: n - d]
        tone = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.0 * tt) * np.exp(-tt / 0.15)
                + 0.15 * np.sin(2 * np.pi * f * 3.01 * tt) * np.exp(-tt / 0.08))
        out[d:] += tone * _env(tt, 0.002, 0.5)
    return _fade(_norm(out, 0.4))


def pop(seed=1):
    """A soft UI pop for a label."""
    r = np.random.default_rng(seed)
    n, t = _t(0.12)
    f0 = r.uniform(700, 950)
    return _fade(_norm(np.sin(_glide(f0, f0 * 0.45, t, 0.02)) * _env(t, 0.001, 0.03), 0.35))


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


def blip(seed=1, f=660.0):
    """A plucky FM blip (an atom lighting up)."""
    n, t = _t(0.5)
    mod = np.sin(2 * np.pi * f * 2 * t) * 2.5 * np.exp(-t / 0.05)
    x = np.sin(2 * np.pi * f * t + mod) * _env(t, 0.001, 0.14)
    return _fade(_norm(x, 0.4))


def glass(seed=1, f=523.25, dur=2.4):
    """A soft glassy tone (the molecule appears)."""
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * m * t + m) * np.exp(-t / (0.9 / m)) / m for m in (1, 2.01, 3.03, 4.2))
    return _fade(_norm(x * np.minimum(1, t / 0.03), 0.35))


def swirl(seed=1, dur=2.4):
    """Air rushing in, swirling (the oxygen)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = r.normal(0, 1, n)
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 2.2 * t)
    out = _bp(x, 500, 1500) * lfo + _bp(x, 1500, 4000) * (1 - lfo)
    return _fade(_norm(out * np.sin(np.pi * t / dur) ** 1.5, 0.4))


def burst(seed=1):
    """The molecule breaking apart: a pop and a spray of tiny clicks."""
    r = np.random.default_rng(seed)
    n, t = _t(1.5)
    boom = np.sin(_glide(160, 60, t, 0.06)) * _env(t, 0.001, 0.2)
    clicks = np.zeros(n)
    m = int(0.01 * SR)
    for _ in range(140):
        i = int(abs(r.normal(0, 0.25)) * SR)
        if i + m < n:
            clicks[i:i + m] += _bp(r.normal(0, 1, m), 2000, 9000) * np.exp(-np.arange(m) / (0.0015 * SR)) * r.uniform(0.2, 1)
    return _fade(_norm(boom + 0.8 * clicks, 0.55))


def snaps(seed=1, dur=1.6, count=40):
    """Atoms clicking together into new molecules: small wooden snaps spread over a moment."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.04 * SR)
    tt = np.arange(m) / SR
    for _ in range(count):
        i = int(r.uniform(0, 0.8) ** 1.3 * (n - m))
        f = r.uniform(900, 2200)
        out[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.008) * r.uniform(0.3, 1)
    return _fade(_norm(out, 0.4))


def rise(seed=1, dur=1.8):
    """Gas floating up: an airy rising sweep."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = r.normal(0, 1, n)
    out = np.zeros(n)
    k = 10
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k
        c = 300 + 3000 * (i / k) ** 1.5
        out[a:b] = _bp(x, c * 0.7, c * 1.3)[a:b]
    return _fade(_norm(out * np.sin(np.pi * t / dur), 0.35))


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


def thud(seed=1):
    """The 10 kg block landing: a heavy soft thump that jiggles."""
    r = np.random.default_rng(seed)
    n, t = _t(1.0)
    body = np.sin(_glide(110, 48, t, 0.05)) * _env(t, 0.002, 0.25)
    jig = np.sin(2 * np.pi * 120 * t + 3 * np.sin(2 * np.pi * 11 * t)) * _env(t, 0.02, 0.15) * 0.35
    slap = _bp(r.normal(0, 1, n), 200, 1500) * _env(t, 0.001, 0.03) * 0.8
    return _fade(_norm(body + jig + slap, 0.6))


def sizzle(seed=1, dur=2.4):
    """Dissolving into specks: a crackling, rising sparkle hiss."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    crack = (r.random(n) > 0.993) * r.normal(0, 1, n)
    crack = _bp(crack, 2500, 9000) * 4
    hiss = _bp(r.normal(0, 1, n), 3000, 9000) * 0.12
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm((crack + hiss) * env, 0.4))


def slosh(seed=1, dur=1.4):
    """Turning to water: a soft slosh."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _lp(r.normal(0, 1, n), 900)
    wob = 0.5 + 0.5 * np.sin(2 * np.pi * (3 + 2 * t) * t)
    gl = np.sin(_glide(300, 700, t, 0.4)) * 0.2 * np.exp(-t / 0.5)
    env = np.minimum(1, t / 0.12) * np.exp(-t / 0.6)
    return _fade(_norm((x * wob + gl) * env, 0.45))


def step(seed=1):
    """A soft footstep."""
    r = np.random.default_rng(seed)
    n, t = _t(0.25)
    body = np.sin(_glide(120, 60, t, 0.02)) * _env(t, 0.001, 0.05)
    scuff = _bp(r.normal(0, 1, n), 600, 3500) * _env(t, 0.001, 0.02) * 0.6
    return _fade(_norm(body + scuff, 0.4))


def dizzy(seed=1, dur=1.5):
    """Cartoon dizziness: a wobbling slide down with twinkles."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = 900 * np.exp(-t / 1.2) + 380 + 70 * np.sin(2 * np.pi * 11 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 5 * t))
    tw = shimmer(seed, dur, density=10, lo=3000, hi=6000)[:n]
    env = np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm(x * env * 0.6 + tw, 0.45))



# ---------------------------------------------------------------- the desert, the tomb, the lab
def wind(seed=1, dur=4.0):
    """Desert wind: soft band noise that gusts."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 180, 1400) + 0.4 * _bp(r.normal(0, 1, n), 1500, 4000)
    g = 0.6 + 0.4 * np.sin(2 * np.pi * t / dur * 2 + 1) * np.sin(2 * np.pi * t / dur * 3)
    return _norm(x * g, 0.3)


def drag(seed=1, dur=4.0, grit=1.0):
    """A wooden sled dragged over sand: a low rough hiss with grainy crackle, pulsing with the pulls."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    hiss = _bp(r.normal(0, 1, n), 120, 900)
    crack = _bp((r.random(n) > 0.995) * r.normal(0, 1, n), 1200, 5000) * 3 * grit
    return _norm(hiss + crack, 0.35)


def footstep_sand(seed=1):
    """A bare foot on sand: a soft low thump and a short crunchy scuff."""
    r = np.random.default_rng(seed)
    n, t = _t(0.22)
    body = np.sin(_glide(95, 55, t, 0.02)) * _env(t, 0.002, 0.04)
    crunch = _bp(r.normal(0, 1, n), 1200, 5000) * _env(t, 0.004, 0.035) * (0.5 + 0.5 * (r.random(n) > 0.6))
    return _fade(_norm(body + 0.7 * crunch, 0.4))


def pour(seed=1, dur=3.0, big=1.0):
    """Water poured from a jar onto sand: a burbling trickle (many tiny bubbles) over a soft splash hiss."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = _bp(r.normal(0, 1, n), 600, 3500) * 0.25 * big
    m = int(0.05 * SR)
    tt = np.arange(m) / SR
    for _ in range(int(dur * 70 * big)):
        i = int(r.uniform(0, n - m))
        f0 = r.uniform(500, 1600) / (0.7 + 0.3 * big)
        out[i:i + m] += np.sin(_glide(f0, f0 * 1.8, tt, 0.012)) * np.exp(-tt / 0.012) * r.uniform(0.2, 0.8)
    env = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.3)
    return _fade(_norm(out * env, 0.4))


def brush(seed=1, dur=0.35):
    """A broad brush stroke on plaster: a dry bristly swish."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 1500, 7000) * (0.7 + 0.3 * (r.random(n) > 0.5))
    env = np.sin(np.pi * t / dur) ** 1.5
    return _fade(_norm(x * env, 0.35))


def crackle(seed=1, dur=4.0):
    """A torch: low roar and pops."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    roar = _lp(r.normal(0, 1, n), 400) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.1 * t))
    pops = _bp((r.random(n) > 0.9993) * r.normal(0, 1, n), 1500, 7000) * 8
    return _norm(roar + pops, 0.3)


def tick(seed=1):
    r = np.random.default_rng(seed)
    n, t = _t(0.03)
    return _fade(_norm(_bp(r.normal(0, 1, n), 2500, 7000) * _env(t, 0.0005, 0.005), 0.3), 0.005)


def clap(seed=1):
    """One hand clap (the man on the statue's knee keeps the rhythm)."""
    r = np.random.default_rng(seed)
    n, t = _t(0.15)
    x = _bp(r.normal(0, 1, n), 900, 3500) * (_env(t, 0.0005, 0.012) + 0.6 * _env(np.maximum(t - 0.006, 0), 0.0005, 0.02))
    return _fade(_norm(x, 0.45))


def stone(seed=1):
    """A heavy stone settling: a deep thud with a gritty crunch."""
    r = np.random.default_rng(seed)
    n, t = _t(1.2)
    boom = np.sin(_glide(70, 38, t, 0.1)) * _env(t, 0.003, 0.35)
    grit = _bp(r.normal(0, 1, n), 300, 2500) * _env(t, 0.002, 0.08) * 0.6
    return _fade(_norm(boom + grit, 0.6))


def boom(seed=1):
    """A big low hit with an airy tail (HOW?, 2,000,000+)."""
    r = np.random.default_rng(seed)
    n, t = _t(2.0)
    b = np.sin(_glide(80, 36, t, 0.15)) * _env(t, 0.004, 0.6)
    air = _lp(r.normal(0, 1, n), 1200) * _env(t, 0.01, 0.4) * 0.4
    return _fade(_norm(b + air, 0.6))


def hum(seed=1, dur=4.0):
    """A quiet lab: mains hum and a little air."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = 0.4 * np.sin(2 * np.pi * 100 * t) + 0.15 * np.sin(2 * np.pi * 200 * t) + _bp(r.normal(0, 1, n), 300, 2500) * 0.6
    return _norm(x, 0.25)


def motor(seed=1, dur=3.0, f=180.0):
    """The motor stage pulling: a whine with gear ripple."""
    n, t = _t(dur)
    x = np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 37 * t)) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    env = np.minimum(1, t / 0.2) * np.minimum(1, (dur - t) / 0.2)
    return _fade(_norm(_bp(x, 100, 3000) * env, 0.3))


def scrape(seed=1, dur=3.0, jerky=1.0, smooth=0.0):
    """The model sled on sand: dry = gritty stick-slip scrapes; smooth = a soft even hiss."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    g = _bp(r.normal(0, 1, n), 1500, 7000)
    stick = 0.35 + 0.65 * (np.sin(2 * np.pi * 1.1 * t) > 0.2) * jerky + (1 - jerky) * 0.5
    grit = _bp((r.random(n) > 0.99) * r.normal(0, 1, n), 2500, 8000) * 3 * jerky
    soft = _bp(r.normal(0, 1, n), 400, 2500) * smooth
    env = np.minimum(1, t / 0.1) * np.minimum(1, (dur - t) / 0.2)
    return _fade(_norm((g * stick * (1 - smooth) + grit + soft) * env, 0.35))


def squelch(seed=1, dur=0.8):
    """Mud: a wet sucking squelch."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _lp(r.normal(0, 1, n), 1200) * (0.5 + 0.5 * np.sin(2 * np.pi * (6 + 10 * t) * t))
    g = np.sin(_glide(140, 70, t, 0.2)) * 0.5
    return _fade(_norm((x + g) * _env(t, 0.02, 0.25), 0.45))


def click(seed=1, dur=1.2, count=40):
    """Dry grains knocking together: tiny glassy clicks."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.01 * SR)
    for _ in range(count):
        i = int(r.uniform(0, n - m))
        out[i:i + m] += _bp(r.normal(0, 1, m), 3000, 9000) * np.exp(-np.arange(m) / (0.001 * SR)) * r.uniform(0.2, 1)
    return _fade(_norm(out, 0.35))


def tone(seed=1, f=440.0, dur=0.6):
    n, t = _t(dur)
    x = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * _env(t, 0.003, 0.2)
    return _fade(_norm(x, 0.35))




# ---------------------------------------------------------------- the Ice King's own effects
def waves(seed=1, dur=8.0, big=1.0):
    """The sea along a hull: a low wash breathing with the swell, and splashes on top."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _lp(r.normal(0, 1, n), 700) * (0.55 + 0.45 * np.sin(2 * np.pi * (0.13 + 0.03 * big) * t + seed) ** 2)
    hiss = _bp(r.normal(0, 1, n), 1500, 6000) * (0.2 + 0.8 * np.maximum(0, np.sin(2 * np.pi * 0.21 * t + seed * 2)) ** 3)
    low = _lp(r.normal(0, 1, n), 160) * 1.4 * big
    env = np.minimum(1, np.minimum(t, dur - t) / 0.6)
    return _norm((x + 0.35 * hiss + low) * env, 0.45)


def lap(seed=1, dur=6.0):
    """Harbour water lapping against posts: soft irregular slaps."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = _lp(r.normal(0, 1, n), 400) * 0.25
    for k in range(int(dur * 2.2)):
        i = int(r.uniform(0, dur - 0.3) * SR); m = int(0.25 * SR); tt = np.arange(m) / SR
        out[i:i + m] += _bp(r.normal(0, 1, m), 250, 1600) * _env(tt, 0.01, 0.06) * r.uniform(0.3, 1)
    env = np.minimum(1, np.minimum(t, dur - t) / 0.5)
    return _norm(out * env, 0.35)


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


def gull(seed=1):
    """A gull: two or three falling calls with harmonics and a rasp."""
    r = np.random.default_rng(seed)
    n, t = _t(1.3)
    out = np.zeros(n)
    for k in range(2 + seed % 2):
        i = int((0.05 + k * 0.33) * SR); m = int(0.28 * SR); tt = np.arange(m) / SR
        f0 = r.uniform(1500, 1900)
        ph = _glide(f0, f0 * 0.62, tt, 0.12) + 0.3 * np.sin(2 * np.pi * 32 * tt)
        s = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)
        out[i:i + m] += s * _env(tt, 0.02, 0.1) * (1 - 0.3 * k)
    return _fade(_norm(_bp(out, 700, 6000), 0.3))


def flap(seed=1):
    """Canvas taking the wind: two soft thumps of air."""
    r = np.random.default_rng(seed)
    n, t = _t(0.7)
    x = np.zeros(n)
    for k, d in enumerate((0.0, 0.18)):
        i = int(d * SR); m = n - i; tt = np.arange(m) / SR
        x[i:] += _lp(r.normal(0, 1, m), 500) * _env(tt, 0.005, 0.05) * (1 - 0.4 * k)
    return _fade(_norm(x, 0.4))


def _formant_voice(r, n, f0, formants, rate, jitter=0.03):
    t = np.arange(n) / SR
    f = f0 * (1 + jitter * np.sin(2 * np.pi * r.uniform(3, 6) * t + r.uniform(0, 6)))
    ph = np.cumsum(f) / SR
    src = 2 * (ph % 1) - 1                                   # a sawtooth glottal source
    x = np.zeros(n)
    for fc, bw, g in formants:
        x += _bp(src, fc - bw / 2, fc + bw / 2) * g
    return x


def laughs(seed=1, dur=2.0, voices=7):
    """A crowd laughing: several voices of "ha-ha-ha" (vowel formants, bursts at 5-7 Hz)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    for v in range(voices):
        f0 = r.uniform(110, 300)
        x = _formant_voice(r, n, f0, [(800, 300, 1.0), (1250, 300, 0.6), (2600, 500, 0.25)], 6)
        rate = r.uniform(4.5, 6.5); on = r.uniform(0.0, 0.25)
        burst = np.maximum(0, np.sin(2 * np.pi * rate * (t - on))) ** 2 * (t > on)
        breath = _bp(r.normal(0, 1, n), 1200, 5000) * 0.15
        shape = np.exp(-np.maximum(0, t - on) / r.uniform(0.9, 1.6)) * np.minimum(1, (t - on).clip(0) / 0.05)
        out += (x + breath) * burst * shape * r.uniform(0.5, 1.0)
    return _fade(_norm(out, 0.45), 0.2)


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


def ooh(seed=1, dur=1.8):
    """A crowd's "ooh": a rounded vowel swelling and gliding up."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    for v in range(9):
        f0 = r.uniform(120, 280) * (1 + 0.12 * np.minimum(1, t / 0.6))
        ph = np.cumsum(f0 * (1 + 0.02 * np.sin(2 * np.pi * 5 * t + v))) / SR
        src = 2 * (ph % 1) - 1
        x = _bp(src, 250, 450) + 0.5 * _bp(src, 700, 1000)
        out += x * r.uniform(0.5, 1.0)
    env = np.sin(np.pi * np.minimum(1, t / dur)) ** 0.8
    return _fade(_norm(out * env, 0.4))


def scratch(seed=1, dur=2.0):
    """A pen nib on paper: grainy strokes."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 2500, 7000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 2.3 * t + seed))) * (r.random(n) < 0.6)
    env = np.minimum(1, np.minimum(t, dur - t) / 0.08)
    return _norm(x * env, 0.25)


def rustle(seed=1, dur=0.9):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    crinkle = (r.random(n) < 0.02) * r.normal(0, 1, n)
    x = _bp(r.normal(0, 1, n), 1500, 8000) * 0.3 + _bp(crinkle, 2000, 9000) * 3
    return _fade(_norm(x * np.sin(np.pi * t / dur) ** 0.6, 0.35))


def clang(seed=1):
    """An iron door slamming: inharmonic partials, a long ring."""
    r = np.random.default_rng(seed)
    n, t = _t(2.4)
    x = np.zeros(n)
    for k, ratio in enumerate([1.0, 2.32, 3.17, 4.81, 6.3, 8.9]):
        x += np.sin(2 * np.pi * 180 * ratio * t + r.uniform(0, 6)) * np.exp(-t / (0.9 / (1 + k * 0.6))) / (1 + k * 0.4)
    hit = _lp(r.normal(0, 1, n), 2000) * _env(t, 0.001, 0.03) * 2
    thump = np.sin(2 * np.pi * 70 * t) * _env(t, 0.002, 0.12) * 1.5
    return _fade(_norm(x + hit + thump, 0.55))


def icecrack(seed=1):
    """Ice cracking: a sharp snap and the springy "pew" of a crack running."""
    r = np.random.default_rng(seed)
    n, t = _t(0.8)
    snap = _hp(r.normal(0, 1, n), 1500) * _env(t, 0.0005, 0.008) * 2
    pew = np.sin(_glide(3600, 600, t, 0.08)) * _env(t, 0.002, 0.18) * 0.6
    body = _bp(r.normal(0, 1, n), 200, 900) * _env(t, 0.002, 0.05)
    return _fade(_norm(snap + pew + body, 0.5))


def clunk(seed=1):
    """A block of ice set down on wood / on ice."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    knock = np.sin(2 * np.pi * r.uniform(110, 150) * t) * _env(t, 0.001, 0.07)
    crisp = _bp(r.normal(0, 1, n), 1500, 6000) * _env(t, 0.0005, 0.015) * 0.6
    ring = np.sin(2 * np.pi * r.uniform(1700, 2300) * t) * _env(t, 0.001, 0.05) * 0.15
    return _fade(_norm(knock + crisp + ring, 0.5))


def sawstroke(seed=1, dur=1.6):
    """An ice saw: rough strokes back and forth."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    stroke = np.abs(np.sin(2 * np.pi * 1.6 * t)) ** 0.7
    x = _bp(r.normal(0, 1, n), 1800, 5500) * stroke * (0.6 + 0.4 * np.sin(2 * np.pi * 90 * t) ** 2)
    return _fade(_norm(x * np.minimum(1, t / 0.05), 0.35))


def bell(seed=1):
    """The ship's bell: two strikes."""
    n, t = _t(3.0)
    x = np.zeros(n)
    for d in (0.0, 0.42):
        i = int(d * SR); tt = t[: n - i]
        s = sum(np.sin(2 * np.pi * 620 * r * tt) * np.exp(-tt / (2.2 / (1 + k))) / (1 + k) for k, r in enumerate([1.0, 2.4, 2.98, 4.2, 5.4]))
        x[i:] += s * _env(tt, 0.001, 9)
    return _fade(_norm(x, 0.4))


def hammer(seed=1, dur=1.8, count=16):
    """Builders at work, sped up: hammer taps and knocks."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    for k in range(count):
        i = int(r.uniform(0, dur - 0.15) * SR); m = int(0.12 * SR); tt = np.arange(m) / SR
        f = r.uniform(600, 1400)
        out[i:i + m] += (np.sin(2 * np.pi * f * tt) * 0.5 + _bp(r.normal(0, 1, m), 1000, 5000)) * _env(tt, 0.0005, 0.02) * r.uniform(0.4, 1)
    return _fade(_norm(out, 0.4))


def clink(seed=1):
    """An ice cube dropping into a glass: the clink, a ring, a little splash."""
    r = np.random.default_rng(seed)
    n, t = _t(1.6)
    x = np.zeros(n)
    for f, g, d in [(2640, 1.0, 0.5), (4170, 0.6, 0.35), (5920, 0.35, 0.25), (7350, 0.2, 0.18)]:
        x += np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) * g
    tick = _hp(r.normal(0, 1, n), 3000) * _env(t, 0.0003, 0.004)
    i = int(0.03 * SR); m = n - i; tt = np.arange(m) / SR
    splash = np.zeros(n); splash[i:] = _bp(r.normal(0, 1, m), 900, 5000) * _env(tt, 0.003, 0.08) * 0.5
    return _fade(_norm(x * _env(t, 0.0005, 3) + tick + splash, 0.5))


def fizz(seed=1, dur=2.0):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    pops = (r.random(n) < 0.004) * r.normal(0, 1, n)
    x = _hp(pops, 3000) + _bp(r.normal(0, 1, n), 4000, 9000) * 0.05
    return _norm(x * np.exp(-t / (dur * 0.6)) * np.minimum(1, t / 0.05), 0.2)


def hiss(seed=1, dur=3.0):
    """Sawdust pouring: a soft dry rush."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 400, 3000) * (0.8 + 0.2 * np.sin(2 * np.pi * 3 * t)) + _hp((r.random(n) < 0.01) * r.normal(0, 1, n), 2500) * 0.4
    env = np.minimum(1, np.minimum(t, dur - t) / 0.2)
    return _norm(x * env, 0.3)


def slide(seed=1, dur=0.8):
    """Hatch boards sliding open."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 300, 1800) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t)) * np.sin(np.pi * t / dur)
    return _fade(_norm(x, 0.35))


# ---------------------------------------------------------------- the tardigrade Short
def space(seed=1, dur=8.0):
    """Orbit: a deep, slowly breathing drone with a faint airy shimmer (artistic: space is silent)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.zeros(n)
    for f, g, m in ((36.7, 1.0, 0.07), (55.0, 0.7, 0.05), (73.4, 0.35, 0.11), (110.0, 0.12, 0.09)):
        x += g * np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * m * t)) * (0.8 + 0.2 * np.sin(2 * np.pi * m * 0.7 * t + f))
    air = _bp(r.normal(0, 1, n), 2500, 7000) * 0.05 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t))
    rumble = _lp(r.normal(0, 1, n), 90) * 1.2
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.8)
    return _norm((x + air + rumble) * env, 0.4)


def roar(seed=1, dur=1.6):
    """Re-entry: a rising roar of plasma, buffeting and crackle."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    w = r.normal(0, 1, n)
    body = _lp(w, 700) * 2.0 + _bp(w, 700, 3000) * 0.5
    buffet = 0.7 + 0.3 * np.sin(2 * np.pi * 11 * t + 3 * np.sin(2 * np.pi * 3 * t))
    crack = np.zeros(n)
    m = int(0.004 * SR)
    for _ in range(int(60 * dur)):
        i = int(r.uniform(0, n - m)); crack[i:i + m] += r.normal(0, 1, m) * r.uniform(0.3, 1.2)
    env = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.3)
    x = np.tanh((body * buffet + _hp(crack, 1500) * 0.6) * 1.4) * env
    return _fade(_norm(x, 0.6))


def splash(seed=1, big=1.0):
    """A drop landing: a plip, a wet burst, little droplets after."""
    r = np.random.default_rng(seed)
    n, t = _t(0.9)
    f0 = 420 / big
    plip = np.sin(_glide(f0, f0 * 2.1, t, 0.02)) * _env(t, 0.001, 0.05)
    burst = _bp(r.normal(0, 1, n), 600, 5000) * _env(t, 0.002, 0.06 * big) * 0.6
    out = plip + burst
    for k in range(int(4 + 4 * big)):
        d = int(r.uniform(0.04, 0.5) * SR); tt = t[: n - d]; f = r.uniform(900, 2200)
        out[d:] += np.sin(_glide(f, f * 1.8, tt, 0.012)) * _env(tt, 0.001, 0.02) * r.uniform(0.1, 0.35)
    return _fade(_norm(out, 0.5))


def pulse(seed=1, amp=1.0):
    """A soft beat of life: a low double thump."""
    n, t = _t(0.7)
    out = np.zeros(n)
    for d, g in ((0.0, 1.0), (0.16, 0.6)):
        k = int(d * SR); tt = t[: n - k]
        out[k:] += np.sin(_glide(70, 42, tt, 0.06)) * _env(tt, 0.004, 0.12) * g
    return _fade(_norm(out, 0.5 * amp))


def crystal(seed=1, dur=2.4):
    """Water turning to glass: a sweep of glassy pings rising, a cool airy swell."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = _hp(r.normal(0, 1, n), 4000) * 0.04 * np.sin(np.pi * t / dur)
    m = int(0.5 * SR); tt = np.arange(m) / SR
    for i in range(int(40 * dur)):
        at = r.uniform(0, dur - 0.5); f = 900 * 2 ** (2.5 * at / dur + r.uniform(0, 1.2))
        k = int(at * SR)
        out[k:k + m] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt / r.uniform(0.05, 0.25)) * r.uniform(0.1, 0.5)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm(out * env, 0.4))


def geiger(seed=1, dur=3.0, rate=40.0):
    """A Geiger counter: sharp random clicks, speeding up."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.003 * SR); tt = np.arange(m) / SR
    tcur = 0.0
    while tcur < dur - 0.01:
        k = int(tcur * SR)
        out[k:k + m] += (r.normal(0, 1, m) * 0.5 + np.sin(2 * np.pi * 3200 * tt)) * np.exp(-tt / 0.0006)
        tcur += r.exponential(1 / (rate * (0.4 + 1.2 * tcur / dur)))
    return _fade(_norm(_hp(out, 800), 0.4))


def buzz(seed=1, dur=2.0):
    """Heating coils: an electric buzz with a sizzle on top."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    hum_ = np.sign(np.sin(2 * np.pi * 100 * t)) * 0.3 + np.sin(2 * np.pi * 200 * t) * 0.3
    siz = _bp(r.normal(0, 1, n), 3000, 9000) * (0.5 + 0.5 * (r.random(n) > 0.995))
    env = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.3)
    return _fade(_norm((_lp(hum_, 1500) + siz * 0.4) * env, 0.4))


def freeze(seed=1, dur=2.0):
    """Ice forming: crackling and ticking with a cold hiss."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = _bp(r.normal(0, 1, n), 5000, 11000) * 0.06
    m = int(0.02 * SR)
    for _ in range(int(70 * dur)):
        i = int(r.uniform(0, n - m)); f = r.uniform(2000, 6000)
        out[i:i + m] += np.sin(2 * np.pi * f * np.arange(m) / SR) * np.exp(-np.arange(m) / (0.002 * SR)) * r.uniform(0.1, 0.6)
    env = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm(out * env, 0.4))


def press(seed=1):
    """A hydraulic press: hiss down, a heavy metal slam, a groan."""
    r = np.random.default_rng(seed)
    n, t = _t(2.2)
    hiss_ = _bp(r.normal(0, 1, n), 1500, 6000) * np.minimum(1, t / 0.05) * np.exp(-np.maximum(t - 0.3, 0) / 0.05) * 0.4
    k = int(0.35 * SR); tt = t[: n - k]
    slam = np.zeros(n)
    slam[k:] = np.sin(_glide(90, 38, tt, 0.12)) * _env(tt, 0.002, 0.5) + _bp(r.normal(0, 1, n - k), 300, 2500) * _env(tt, 0.001, 0.05) * 0.8
    groan = np.zeros(n)
    groan[k:] = np.sin(2 * np.pi * np.cumsum(140 + 30 * np.sin(2 * np.pi * 1.3 * tt)) / SR) * _env(tt, 0.3, 0.8) * 0.15
    return _fade(_norm(hiss_ + slam + groan, 0.6))


def tlapse(seed=1, dur=4.0, rate=6.0):
    """A time-lapse: a fast, light clock ticking."""
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.02 * SR); tt = np.arange(m) / SR
    for k in range(int(dur * rate)):
        i = int(k / rate * SR)
        if i + m < n:
            out[i:i + m] += np.sin(2 * np.pi * (2600 if k % 2 else 2100) * tt) * np.exp(-tt / 0.003)
    return _fade(_norm(out, 0.3))


def evap(seed=1, dur=2.0):
    """Water leaving: an airy rising hiss with tiny bubbles."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    w = r.normal(0, 1, n)
    for i in range(8):
        a, b = i * n // 8, (i + 1) * n // 8
        c = 1200 + 600 * i
        out[a:b] = _bp(w, c * 0.6, c * 1.5)[a:b]
    out *= np.sin(np.pi * t / dur) * 0.5
    m = int(0.03 * SR); tt = np.arange(m) / SR
    for _ in range(int(25 * dur)):
        i = int(r.uniform(0, n - m)); f = r.uniform(1500, 4000)
        out[i:i + m] += np.sin(_glide(f, f * 1.6, tt, 0.006)) * np.exp(-tt / 0.006) * 0.2
    return _fade(_norm(out, 0.35))


def outdoors(seed=1, dur=4.0):
    """A quiet garden: soft wind in leaves and a distant bird or two."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    wind_ = _lp(r.normal(0, 1, n), 600) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t + 1)) + _bp(r.normal(0, 1, n), 2000, 6000) * 0.06
    out = wind_ * 0.6
    for at in (0.6, 1.9, 3.1):
        if at > dur - 0.4:
            continue
        k = int(at * SR); m = int(0.35 * SR); tt = np.arange(m) / SR
        f = 3200 + 900 * np.sin(2 * np.pi * 14 * tt) + r.uniform(-300, 300)
        out[k:k + m] += np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(tt, 0.01, 0.08) * 0.15 * (k + m < n)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.3)
    return _fade(_norm(out * env, 0.3))



# ---------------------------------------------------------------- Derinkuyu
def lampon(seed=1, f=110.0):
    """An oil lamp catching: a soft breathy 'fff' that blooms into a warm low hum."""
    r = np.random.default_rng(seed)
    n, t = _t(0.9)
    breath = _bp(r.normal(0, 1, n), 900, 5000) * np.minimum(1, t / 0.05) * np.exp(-t / 0.12) * 0.5
    bloom = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.01 * t)) * np.minimum(1, t / 0.08) * np.exp(-t / 0.35)
    flick = _bp(r.normal(0, 1, n), 200, 900) * np.exp(-t / 0.3) * 0.3
    return _fade(_norm(breath + bloom * 0.6 + flick, 0.4))


def gallop(seed=1, dur=4.0, horses=8, rate=2.3, swell=0.15, muffled=0.0):
    """Horses at the gallop on hard dry ground: three-beat hoof patterns from several horses, dust hiss; swells in."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    for h in range(horses):
        ph = r.uniform(0, 1 / rate); rt = rate * r.uniform(0.94, 1.06); g = r.uniform(0.5, 1.0)
        k = 0
        while True:
            t0 = ph + k / rt
            if t0 > dur:
                break
            for off in (0.0, 0.085, 0.2):
                i = int((t0 + off + r.normal(0, 0.006)) * SR)
                m = int(0.14 * SR)
                if i + m >= n:
                    continue
                tt = np.arange(m) / SR
                f = r.uniform(70, 110)
                hit = np.sin(2 * np.pi * f * tt) * _env(tt, 0.001, 0.035) + _bp(r.normal(0, 1, m), 400, 2500) * _env(tt, 0.0005, 0.012) * 0.5
                out[i:i + m] += hit * g * (0.8 if off else 1.0)
            k += 1
    dust = _bp(r.normal(0, 1, n), 300, 3000) * 0.08
    x = out + dust
    if muffled > 0:
        x = (1 - muffled) * x + muffled * _lp(x, 260, 4) * 2.5
    env = (swell + (1 - swell) * np.minimum(1, t / dur) ** 1.5) * np.minimum(1, (dur - t) / 0.3)
    return _norm(x * env, 0.55)


def bleat(seed=1):
    """A sheep or goat: a nasal 'meh-eh-eh' with the bleat's fast tremolo."""
    r = np.random.default_rng(seed)
    dur = r.uniform(0.55, 0.85)
    n, t = _t(dur)
    f0 = r.uniform(330, 460) * (1 - 0.12 * t / dur)
    ph = np.cumsum(f0 * (1 + 0.04 * np.sin(2 * np.pi * r.uniform(18, 26) * t))) / SR
    src = 2 * (ph % 1) - 1
    x = _bp(src, 550, 750) + 0.7 * _bp(src, 1700, 2100) + 0.35 * _bp(src, 2500, 3000)
    trem = 0.55 + 0.45 * np.abs(np.sin(2 * np.pi * r.uniform(9, 13) * t))
    env = np.minimum(1, t / 0.04) * np.minimum(1, (dur - t) / 0.12)
    return _fade(_norm(x * trem * env, 0.35))


def chisel(seed=1):
    """An iron pick striking soft rock: a bright tick, a short ring, crumbs falling."""
    r = np.random.default_rng(seed)
    n, t = _t(0.7)
    tick_ = _hp(r.normal(0, 1, n), 2500) * _env(t, 0.0003, 0.004) * 2.0
    ring = np.sin(2 * np.pi * r.uniform(3200, 4200) * t) * _env(t, 0.001, 0.04) * 0.25
    thock = np.sin(2 * np.pi * r.uniform(180, 240) * t) * _env(t, 0.001, 0.03) * 0.8
    crumbs = _bp(r.normal(0, 1, n), 1500, 6000) * (r.random(n) < 0.02) * np.exp(-t / 0.25) * 2
    return _fade(_norm(tick_ + ring + thock + crumbs, 0.45))


def rubble(seed=1, dur=2.2):
    """A wall giving way: a crack, blocks tumbling and knocking, a rumble and a hiss of dust."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    crack = _hp(r.normal(0, 1, n), 800) * _env(t, 0.0005, 0.02) * 2
    rumble = _lp(r.normal(0, 1, n), 140, 4) * np.exp(-t / 0.6) * 6
    for k in range(26):
        t0 = 0.02 + r.exponential(0.35)
        if t0 > dur - 0.2:
            continue
        i = int(t0 * SR); m = int(0.18 * SR)
        tt = np.arange(m) / SR
        hit = np.sin(2 * np.pi * r.uniform(90, 220) * tt) * _env(tt, 0.001, 0.05) + _bp(r.normal(0, 1, m), 700, 4000) * _env(tt, 0.0005, 0.015) * 0.6
        out[i:i + m] += hit * r.uniform(0.3, 1.0) * np.exp(-t0 / 0.8)
    dust = _bp(r.normal(0, 1, n), 1500, 7000) * np.exp(-t / 0.9) * 0.15
    return _fade(_norm(crack + rumble + out + dust, 0.6))


def rollstone(seed=1, dur=1.4):
    """A millstone door rolled along its groove: a low grinding rumble, gritty, with the turn of the stone in it."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    turn = 0.6 + 0.4 * np.sin(2 * np.pi * 2.2 * t) ** 2
    rumble = _lp(r.normal(0, 1, n), 120, 4) * 5 * turn
    grind = _bp(r.normal(0, 1, n), 250, 1400) * (0.5 + 0.5 * (r.random(n) < 0.3)) * turn * 0.6
    grit = _bp(r.normal(0, 1, n), 2000, 6000) * (r.random(n) < 0.01) * 2
    env = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.08)
    return _fade(_norm((rumble + grind + grit) * env, 0.55))


def ropewhir(seed=1, dur=1.4):
    """A rope paying out fast through hands and over a beam: a rising rough whir."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 700, 3500) * (0.6 + 0.4 * np.sin(2 * np.pi * (8 + 14 * t / dur) * t) ** 2)
    env = np.minimum(1, t / 0.1) * np.minimum(1, (dur - t) / 0.05) * (0.4 + 0.6 * t / dur)
    return _fade(_norm(x * env, 0.3))


def slap(seed=1):
    """Dough slapped onto the hot clay wall of the oven."""
    r = np.random.default_rng(seed)
    n, t = _t(0.3)
    x = _bp(r.normal(0, 1, n), 300, 2500) * _env(t, 0.0005, 0.02) + np.sin(2 * np.pi * 160 * t) * _env(t, 0.001, 0.03) * 0.5
    sizz = _bp(r.normal(0, 1, n), 3000, 8000) * np.minimum(1, t / 0.03) * np.exp(-t / 0.15) * 0.2
    return _fade(_norm(x + sizz, 0.35))


def drone(seed=1, dur=6.0, f=73.4):
    """A dark underground room tone: a low hum with slow beating and a breath of air."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * k * (1 + 0.003 * j) * t + r.uniform(0, 6)) / k for k in (1, 2, 3) for j in (-1, 1))
    air = _bp(r.normal(0, 1, n), 200, 1200) * 0.3 * (0.7 + 0.3 * np.sin(2 * np.pi * 0.2 * t))
    env = np.minimum(1, np.minimum(t, dur - t) / 0.8)
    return _norm((x * 0.4 + air) * env, 0.3)


def gale(seed=1, dur=6.0, whistle=1.0):
    """Strong steady wind through a suspension bridge: a broad rush, gusts, and thin whistles off the cables."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    rush = _bp(r.normal(0, 1, n), 120, 900) + 0.35 * _bp(r.normal(0, 1, n), 900, 3200)
    g = 0.7 + 0.2 * np.sin(2 * np.pi * 0.13 * t + r.uniform(0, 6)) + 0.1 * np.sin(2 * np.pi * 0.37 * t + r.uniform(0, 6))
    wh = np.zeros(n)
    for k in range(3):
        f0 = r.uniform(650, 1400)
        f = f0 * (1 + 0.04 * np.sin(2 * np.pi * r.uniform(0.05, 0.2) * t + k))
        a = np.clip(np.sin(2 * np.pi * r.uniform(0.04, 0.11) * t + r.uniform(0, 6)), 0, 1) ** 2
        wh += np.sin(2 * np.pi * np.cumsum(f) / SR) * a * 0.05 * whistle
    env = np.minimum(1, np.minimum(t, dur - t) / 0.6)
    return _norm((rush * g * 0.3 / np.std(rush) + wh) * env, 0.3)


def groan(seed=1, dur=2.2, f=46.0):
    """A long steel deck twisting: a low metallic moan that bends in pitch, with stick-slip grit on top."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    ff = f * (1 + 0.18 * np.sin(np.pi * t / dur) + 0.02 * np.sin(2 * np.pi * 3.1 * t))
    ph = 2 * np.pi * np.cumsum(ff) / SR
    tone = sum(np.sin(k * ph + r.uniform(0, 6)) * g for k, g in ((1, 1.0), (2, 0.5), (3, 0.35), (5, 0.18), (7.1, 0.1)))
    grit = _bp(r.normal(0, 1, n) * (r.random(n) < 0.02), 400, 2500) * 1.5
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return _fade(_norm((_lp(tone, 900) + grit) * env, 0.45))


def cablesnap(seed=1):
    """A hanger rope or cable band letting go: a hard crack and a ringing, wobbling twang."""
    r = np.random.default_rng(seed)
    n, t = _t(1.6)
    crack = _bp(r.normal(0, 1, n), 1500, 9000) * _env(t, 0.0005, 0.02)
    f0 = r.uniform(180, 320)
    ring = sum(np.sin(2 * np.pi * f0 * m * (1 + 0.01 * np.sin(2 * np.pi * 7 * t)) * t) * g * _env(t, 0.001, 0.5 / m)
               for m, g in ((1, 1.0), (2.76, 0.5), (5.4, 0.3)))
    thump = np.sin(_glide(120, 50, t, 0.05)) * _env(t, 0.002, 0.12)
    return _fade(_norm(crack * 1.3 + ring * 0.45 + thump * 0.6, 0.6))


def bigsplash(seed=1, big=1.0):
    """Tons of steel and concrete hitting water: a deep slam, a roaring white-water burst, then falling spray."""
    r = np.random.default_rng(seed)
    n, t = _t(4.0)
    slam = np.sin(_glide(70, 30, t, 0.2)) * _env(t, 0.003, 0.5)
    roar = _bp(r.normal(0, 1, n), 200, 4000) * _env(t, 0.02, 0.9 * big)
    spray = _bp(r.normal(0, 1, n), 2000, 8000) * np.clip(t - 0.3, 0, None) ** 0.5 * np.exp(-np.clip(t - 0.3, 0, None) / 1.2) * 0.6
    return _fade(_norm(slam + roar * 0.8 + spray, 0.65), 0.3)


def projector(seed=1, dur=4.0, fps=18.0):
    """An old film projector: a soft claw clatter at the frame rate over a motor whirr."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    pul = np.zeros(n)
    for k in range(int(dur * fps)):
        i = int(k / fps * SR + r.uniform(-0.002, 0.002) * SR)
        if 0 <= i < n - 200:
            pul[i] = 1.0 * r.uniform(0.7, 1)
    clat = _bp(pul, 1200, 5000, 2) * 4
    whirr = _bp(r.normal(0, 1, n), 300, 900) * 0.08 + np.sin(2 * np.pi * 60 * t) * 0.03
    env = np.minimum(1, np.minimum(t, dur - t) / 0.3)
    return _norm((clat + whirr) * env, 0.2)


def chain(seed=1):
    """A playground swing's chain and hook: a short squeak and a few links chinking."""
    r = np.random.default_rng(seed)
    n, t = _t(0.7)
    f = 1300 + 500 * np.sin(np.pi * t / 0.35)
    sq = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(t, 0.03, 0.12) * (t < 0.35) * 0.5
    ch = np.zeros(n)
    for k in range(4):
        i = int(r.uniform(0.05, 0.4) * SR)
        ch[i:] += np.sin(2 * np.pi * r.uniform(2500, 4200) * t[: n - i]) * np.exp(-t[: n - i] / 0.03) * 0.3
    return _fade(_norm(sq + ch, 0.35))


# ---------------------------------------------------------------- from the Taj Mahal Short


def trumpet(seed=1, dur=1.3):
    """An elephant calling: a brassy, breathy tone that leaps up, wavers and falls, with a throaty rasp."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = 330 + 260 * np.exp(-((t - 0.38) / 0.22) ** 2) + 90 * np.exp(-((t - 0.8) / 0.18) ** 2) + 14 * np.sin(2 * np.pi * 23 * t)
    f += np.convolve(r.normal(0, 1, n), np.ones(900) / 900, mode="same") * 260
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) * g for k, g in ((1, 0.5), (2, 1.0), (3, 0.9), (4, 0.7), (5, 0.45), (6, 0.35), (8, 0.2)))
    x = np.tanh(x * 0.9) * (1 + 0.35 * np.sin(2 * np.pi * 61 * t)) + _bp(r.normal(0, 1, n), 700, 4200) * 0.5
    env = np.minimum(1, t / 0.07) * np.minimum(1, (dur - t) / 0.45) * (0.75 + 0.25 * np.sin(2 * np.pi * 1.7 * t))
    return _norm(_bp(x, 260, 5200) * env, 0.5)


def bigstep(seed=1):
    """An elephant's foot: a soft, heavy pad and a little grit."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    x = np.sin(_glide(78, 38, t, 0.05)) * _env(t, 0.012, 0.11) + _lp(r.normal(0, 1, n), 420) * _env(t, 0.01, 0.06) * 0.8
    return _norm(x + _bp(r.normal(0, 1, n), 1200, 4200) * _env(t, 0.02, 0.07) * 0.08, 0.5)


def bricks(seed=1, dur=2.0, rate=16.0, pitch=1.0):
    """Bricks (or slabs, pitch > 1) set one on another, fast: dry clay knocks, each a little different."""
    r = np.random.default_rng(seed)
    n, _ = _t(dur + 0.3)
    x = np.zeros(n)
    m = int(0.14 * SR); tt = np.arange(m) / SR
    for k in range(int(dur * rate)):
        i = int(min(dur, max(0, (k + r.uniform(-0.35, 0.35)) / rate)) * SR)
        f = r.uniform(520, 1150) * pitch
        y = sum(np.sin(2 * np.pi * f * q * tt + r.uniform(0, 6)) * np.exp(-tt / (0.020 / q ** 0.5)) * g for q, g in ((1, 1), (1.83, 0.6), (2.71, 0.35)))
        y += _bp(r.normal(0, 1, m), 900, 6000) * np.exp(-tt / 0.006) * 0.9 + np.sin(2 * np.pi * 150 * tt) * np.exp(-tt / 0.03) * 0.5
        e = min(n, i + m); x[i:e] += y[: e - i] * r.uniform(0.35, 1)
    return _norm(_fade(x, 0.05), 0.5)


def anvil(seed=1):
    """An iron clamp hammered home into stone: a hard strike, a short dark ring, a stony thump."""
    r = np.random.default_rng(seed)
    n, t = _t(1.1)
    x = sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) * g for f, d, g in ((742, 0.20, 0.7), (1318, 0.16, 0.8), (2190, 0.11, 0.6), (3460, 0.07, 0.5), (5120, 0.04, 0.35)))
    x += _bp(r.normal(0, 1, n), 1500, 8000) * np.exp(-t / 0.005) * 1.6 + np.sin(_glide(150, 62, t, 0.02)) * np.exp(-t / 0.10) * 1.3
    return _norm(x, 0.5)


def collapse(seed=1, dur=4.0, tau=1.4):
    """The ground giving way under something huge: a deep swelling rumble, grinding stone, sand running."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    env = np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / tau)
    sub = _lp(r.normal(0, 1, n), 85, 3); sub /= np.abs(sub).max()
    mid = _bp(r.normal(0, 1, n), 110, 620); am = np.interp(t, np.arange(0, dur + 0.1, 0.07), r.uniform(0.1, 1, len(np.arange(0, dur + 0.1, 0.07))) ** 2); mid = mid / np.abs(mid).max() * am
    hi = _bp(r.normal(0, 1, n), 1800, 6500); hi = hi / np.abs(hi).max() * (0.25 + 0.4 * am)
    return _norm((sub * 1.1 + mid * 0.9 + hi * 0.20) * env, 0.5)


def birds(seed=1, dur=3.0):
    """First light: a few small birds over the garden, near and far."""
    r = np.random.default_rng(seed)
    n, _ = _t(dur)
    x = np.zeros(n)
    for _k in range(int(dur * 2.6)):
        i, f0, g = int(r.uniform(0, max(0.05, dur - 0.5)) * SR), r.uniform(2600, 4600), r.uniform(0.2, 1)
        for j in range(r.integers(2, 5)):
            m = int(r.uniform(0.05, 0.10) * SR); tt = np.arange(m) / SR; k = i + int(j * 0.115 * SR); e = min(n, k + m)
            y = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.16 * np.sin(np.pi * tt / tt[-1] + r.uniform(0, 1.5)))) / SR) * np.sin(np.pi * tt / tt[-1]) ** 2 * g
            if e > k:
                x[k:e] += y[: e - k]
    return _norm(_fade(x, 0.1), 0.35)


# ---------------------------------------------------------------- made for the ram pump Short


def _modes(t, r, L):
    return sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) * g for f, d, g in L)


def clack(seed=1, size=1.0):
    """The ram's own beat: a brass valve hits its seat, the water behind it thumps, the iron body rings for a moment."""
    r = np.random.default_rng(seed)
    n, t = _t(0.7)
    j = r.uniform(0.97, 1.03) / size ** 0.35
    x = _modes(t, r, [(392 * j, 0.10, 0.75), (741 * j, 0.075, 0.6), (1213 * j, 0.05, 0.5), (2090 * j, 0.03, 0.35), (3370 * j, 0.016, 0.25)])
    x += _bp(r.normal(0, 1, n), 1200, 7000) * np.exp(-t / 0.004) * 0.9
    x += np.sin(_glide(150 * j, 52 * j, t, 0.03)) * np.exp(-t / (0.085 * size)) * 1.9
    x += _modes(t, r, [(207 * j, 0.22, 0.22), (433 * j, 0.17, 0.12)])
    return _norm(_fade(x * np.minimum(1, t / 0.0008), 0.05), 0.5)


def waterhammer(seed=1, dur=2.2):
    """The first slam: a huge blow, then the pressure wave running up and down the steel pipe, each echo softer."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.sin(_glide(120, 34, t, 0.06)) * np.exp(-t / 0.34) * 1.7
    for k in range(7):
        i = int(k * 0.105 * SR); tt = t[: n - i]; g = 0.60 ** k
        y = _modes(tt, r, [(188, 0.24, 0.8), (377, 0.18, 0.7), (612, 0.13, 0.6), (1046, 0.08, 0.5), (1830, 0.05, 0.4), (2950, 0.03, 0.3)])
        y += _bp(r.normal(0, 1, len(tt)), 700, 6500) * np.exp(-tt / (0.006 + 0.004 * k)) * 1.2
        x[i:] += (_lp(y, 6500 * 0.82 ** k) if k else y) * g
    x += _bp(r.normal(0, 1, n), 60, 300) * np.exp(-t / 0.5) * 0.7
    return _norm(_fade(np.tanh(x * 0.8), 0.3), 0.5)


def pipeknock(seed=1, count=5):
    """Old house pipes: a bang behind the wall and the pipe rattling in its clips."""
    r = np.random.default_rng(seed)
    n, t = _t(1.3)
    x = np.zeros(n); at = 0.0
    for k in range(count):
        i = int(at * SR); tt = t[: n - i]; j = r.uniform(0.96, 1.05)
        y = _modes(tt, r, [(262 * j, 0.12, 0.9), (530 * j, 0.10, 0.8), (845 * j, 0.07, 0.6), (1490 * j, 0.05, 0.45), (2360 * j, 0.03, 0.3)])
        y += _bp(r.normal(0, 1, len(tt)), 900, 6000) * np.exp(-tt / 0.004) + np.sin(_glide(140, 60, tt, 0.02)) * np.exp(-tt / 0.07) * (1.6 if k == 0 else 0.7)
        x[i:] += y * (1 if k == 0 else 0.55 * 0.72 ** k)
        at += (0.13, 0.085, 0.10, 0.12, 0.15)[k % 5]
    return _norm(_fade(x, 0.1), 0.5)


def rush(seed=1, dur=2.0, lo=260.0, hi=1500.0, cut=True):
    """Water gathering speed inside a pipe: a hollow roar that climbs in pitch and loudness; cut dead by the slam."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    u = t / dur; N = r.normal(0, 1, n); x = np.zeros(n)
    K = 7
    for k in range(K):                                        # a bank of bands; the energy moves up through them
        fc = lo * (hi / lo) ** (k / (K - 1)); w = np.exp(-((u * (K - 1) - k) / 1.7) ** 2)
        b = _bp(N, fc * 0.72, fc * 1.4); x += b / (b.std() + 1e-9) * w
    x += _lp(r.normal(0, 1, n), 140) * 6 * (0.3 + 0.7 * u)
    wob = np.interp(t, np.arange(0, dur + 0.2, 0.09), r.uniform(0.7, 1.0, len(np.arange(0, dur + 0.2, 0.09))))
    env = (0.12 + 0.88 * u ** 1.3) * np.minimum(1, t / 0.12) * (np.minimum(1, (dur - t) / 0.02) if cut else np.minimum(1, (dur - t) / 0.35))
    return _norm(x * wob * env, 0.5)


def spill(seed=1, dur=0.72):
    """One beat of the waste valve: water wells up, spurts over the rim, patters on stone, and stops with the slam."""
    r = np.random.default_rng(seed)
    n, t = _t(dur + 0.35)
    u = np.clip(t / dur, 0, 1)
    env = np.where(t < dur, u ** 0.9, np.exp(-(t - dur) / 0.09))
    x = _bp(r.normal(0, 1, n), 900, 7500) * env
    for _k in range(int(60 * dur)):                            # single drops on wet stone
        t0 = r.uniform(0.2 * dur, dur + 0.2); i = int(t0 * SR); m = min(n - i, int(0.03 * SR)); tt = np.arange(m) / SR
        x[i:i + m] += np.sin(2 * np.pi * r.uniform(1100, 3800) * tt * (1 + 6 * tt)) * np.exp(-tt / r.uniform(0.003, 0.009)) * r.uniform(0.2, 1.1)
    return _norm(_fade(x, 0.08), 0.5)


def lift(seed=1, dur=0.5):
    """A gulp of water shoved up a pipe: a hollow tone that climbs, with a wet edge."""
    r = np.random.default_rng(seed)
    n, t = _t(dur + 0.15)
    u = np.clip(t / dur, 0, 1)
    f = 135 + 250 * (1 - (1 - u) ** 2)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.45 * np.sin(4 * np.pi * np.cumsum(f) / SR + 0.6)
    w = _bp(r.normal(0, 1, n), 420, 2600); x = x * 0.7 + w / np.abs(w).max() * 1.3
    env = np.minimum(1, t / 0.02) * (1 - u) ** 0.7 + 0.0
    return _norm(_fade(x * env, 0.05), 0.5)


def fallback(seed=1, dur=0.95):
    """The column of water dropping back down the pipe and landing."""
    r = np.random.default_rng(seed)
    n, t = _t(dur + 0.5)
    u = np.clip(t / dur, 0, 1); f = 420 - 270 * u ** 1.4
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.45 * np.where(t < dur, u ** 1.2, 0)
    w = _bp(r.normal(0, 1, n), 300, 3200); x += w / np.abs(w).max() * np.where(t < dur, u ** 2, np.exp(-(t - dur) / 0.13))
    tt = np.maximum(0, t - dur); x += np.where(t > dur, np.sin(2 * np.pi * (58 * tt + 1.6 * (1 - np.exp(-tt / 0.03)))) * np.exp(-tt / 0.12), 0) * 1.1
    return _norm(_fade(x, 0.08), 0.5)


def ironset(seed=1):
    """A heavy casting set down on its flange: a dull iron clunk, then the bolts drawing up."""
    r = np.random.default_rng(seed)
    n, t = _t(0.75)
    x = _modes(t, r, [(171, 0.13, 1.0), (318, 0.11, 0.8), (547, 0.08, 0.6), (921, 0.05, 0.45), (1630, 0.03, 0.3)]) + np.sin(_glide(125, 48, t, 0.03)) * np.exp(-t / 0.10) * 1.5
    x += _bp(r.normal(0, 1, n), 600, 5000) * np.exp(-t / 0.006)
    for k in range(4):
        i = int((0.13 + 0.055 * k) * SR); tt = t[: n - i]; x[i:] += (np.sin(2 * np.pi * (2400 + 130 * k) * tt) + 0.6 * np.sin(2 * np.pi * (3900 + 90 * k) * tt)) * np.exp(-tt / 0.010) * 0.22
    return _norm(_fade(x, 0.06), 0.5)


def squeeze(seed=1, dur=0.62):
    """Trapped air pressed together and pushing back: a soft low spring."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = 92 + 74 * np.exp(-t / 0.05) * np.cos(2 * np.pi * 6.5 * t) + 22 * np.sin(2 * np.pi * 6.5 * t) * np.exp(-t / 0.25)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR) + 0.16 * np.sin(2 * np.pi * np.cumsum(f * 5.03) / SR) * np.exp(-t / 0.12)
    a = _bp(r.normal(0, 1, n), 300, 1600); x = x * np.exp(-t / 0.2) + a / np.abs(a).max() * np.exp(-t / 0.09) * 0.4
    return _norm(_fade(x * np.minimum(1, t / 0.006), 0.05), 0.5)


def sipair(seed=1):
    """One small bubble of air pulled through a pinhole: a short thin hiss, then the bubble's chirp."""
    r = np.random.default_rng(seed)
    n, t = _t(0.42)
    a = _bp(r.normal(0, 1, n), 2600, 8200); x = a / np.abs(a).max() * np.minimum(1, t / 0.05) * np.where(t < 0.13, 1, np.exp(-(t - 0.13) / 0.012)) * 0.7
    for k, (t0, f) in enumerate(((0.12, 520), (0.19, 760), (0.25, 610))):
        i = int(t0 * SR); tt = t[: n - i]; x[i:] += np.sin(2 * np.pi * np.cumsum(f * (1 + 2.6 * tt)) / SR) * np.exp(-tt / 0.028) * np.minimum(1, tt / 0.003) * (1.0, 0.55, 0.4)[k]
    return _norm(_fade(x, 0.03), 0.5)


def gauge(seed=1):
    """A pressure gauge thrown over: a spring-loaded needle twangs against its stop."""
    r = np.random.default_rng(seed)
    n, t = _t(0.9)
    x = _modes(t, r, [(1480, 0.22, 0.6), (2217, 0.16, 0.5), (3560, 0.09, 0.35)]) * (1 + 0.8 * np.sin(2 * np.pi * 27 * t) * np.exp(-t / 0.3))
    return _norm(_fade((x + _bp(r.normal(0, 1, n), 2000, 9000) * np.exp(-t / 0.004)) * np.minimum(1, t / 0.001), 0.05), 0.5)


def brook(seed=1, dur=8.0, white=0.5):
    """A mountain stream: thousands of small bubbles over a soft rush."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 380, 3800); x = x / x.std() * 0.10 * (0.5 + white)
    for _k in range(int(dur * 90)):
        i = int(r.uniform(0, dur - 0.07) * SR); m = int(0.06 * SR); tt = np.arange(m) / SR; f = 380 * 2 ** r.uniform(0, 2.4)
        x[i:i + m] += np.sin(2 * np.pi * f * tt * (1 + r.uniform(0.5, 5) * tt)) * np.exp(-tt / r.uniform(0.005, 0.02)) * np.minimum(1, tt / 0.002) * r.uniform(0.05, 0.5) ** 1.5 * (700 / f) ** 0.4
    e = np.minimum(1, np.minimum(t, dur - t) / min(0.5, dur / 4))
    return _norm(x * e, 0.4)


def crickets(seed=1, dur=1.2):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * t) * (np.sin(2 * np.pi * rt * t + p) > 0.2) * (np.sin(2 * np.pi * 2.6 * t + p) > -0.2) * g for f, rt, p, g in ((4300, 34, 0.3, 1), (4720, 31, 2.2, 0.6), (3950, 37, 4.0, 0.5)))
    return _norm(_lp(x, 7000) * np.sin(np.pi * t / dur) ** 0.6 * (1 + 0 * r.uniform()), 0.35)


def burner(seed=1, dur=1.2):
    """The straw fire under the balloon breathing up."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    am = np.interp(t, np.arange(0, dur + 0.1, 0.045), r.uniform(0.45, 1, len(np.arange(0, dur + 0.1, 0.045))))
    x = _bp(r.normal(0, 1, n), 90, 900); x = x / x.std() * am + _bp(r.normal(0, 1, n), 1500, 6000) * am * 0.8
    return _norm(x * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7, 0.5)


def milling(seed=1, dur=1.4, load=1.0, f=190.0):
    """an end mill in steel: the hum of its teeth, the ring of the block, a spray of chips"""
    rng = np.random.default_rng(seed)
    t = _t(dur)[1]
    w = 1 + 0.012 * np.sin(2 * np.pi * 3.1 * t + seed) + 0.03 * np.minimum(1, t / 0.12)
    ph = 2 * np.pi * np.cumsum(f * w) / SR
    teeth = np.maximum(0, np.sin(ph)) ** 3 + 0.5 * np.maximum(0, np.sin(ph * 4 + 1)) ** 4
    n = rng.normal(0, 1, len(t))
    x = 0.9 * _bp(n * teeth, 900, 5200) + 0.55 * _bp(n * teeth, 2600, 9000) + 0.35 * np.sin(ph) + 0.22 * np.sin(2 * ph + 0.4) + 0.10 * np.sin(4.01 * ph)
    x += 0.25 * np.sin(2 * np.pi * 1730 * t) * _lp(np.abs(_bp(n, 60, 400)), 40) + 0.16 * np.sin(2 * np.pi * 2890 * t + 1) * _lp(np.abs(n), 25)
    e = np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.09)
    return _norm(_hp(x, 90) * e * (0.8 + 0.2 * load * _lp(rng.normal(0, 1, len(t)), 8) * 30).clip(0.4, 1.3), 0.45)


def chips(seed=1, dur=1.0, count=26):
    """steel chips that land on the bench"""
    rng = np.random.default_rng(seed)
    x = np.zeros(int((dur + 0.3) * SR))
    for _ in range(count):
        t0, f = rng.uniform(0, dur), rng.uniform(3200, 8200)
        t = _t(rng.uniform(0.03, 0.09))[1]
        y = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.62 * t)) * np.exp(-t / 0.014) * rng.uniform(0.2, 1)
        a = int(t0 * SR)
        x[a:a + len(y)] += y
    return _norm(x, 0.35)


def flapslam(seed=1, worn=0.0):
    """the flap hits its seat: an iron clap in a pipe full of water; worn, it rattles"""
    rng = np.random.default_rng(seed)
    t = _t(1.1)[1]
    x = np.zeros(len(t))
    for f, a, d in ((74, 1.0, 0.13), (148, 0.6, 0.10), (311, 0.55, 0.09), (522, 0.42, 0.08), (873, 0.30, 0.06), (1460, 0.24, 0.045), (2380, 0.14, 0.03)):
        x += a * np.sin(2 * np.pi * f * (1 + 0.01 * rng.normal()) * t + rng.uniform(0, 6)) * np.exp(-t / d)
    x += _bp(rng.normal(0, 1, len(t)), 500, 6000) * np.exp(-t / 0.006) * 0.9
    for k in range(int(5 * worn)):
        a = int((0.05 + 0.055 * k + 0.01 * rng.uniform()) * SR)
        m = len(t) - a
        x[a:] += (np.sin(2 * np.pi * 980 * t[:m]) + np.sin(2 * np.pi * 1730 * t[:m] + 1)) * np.exp(-t[:m] / 0.018) * 0.30 * 0.75 ** k
    x += _lp(rng.normal(0, 1, len(t)), 500) * np.exp(-t / 0.22) * np.minimum(1, t / 0.02) * 0.9
    return _norm(np.tanh(x * 1.2), 0.6)


def steelslide(seed=1, dur=0.6):
    """a polished rod pushed through a gland, with its stop at the end"""
    rng = np.random.default_rng(seed)
    t = _t(dur + 0.25)[1]
    e = np.clip(t / 0.08, 0, 1) * np.clip((dur - t) / 0.03, 0, 1)
    x = _bp(rng.normal(0, 1, len(t)), 1800, 6500) * e * (0.6 + 0.4 * np.sin(2 * np.pi * 31 * t)) * 0.35
    a = int(dur * SR)
    m = len(t) - a
    for f, g in ((620, 1), (1410, 0.7), (2750, 0.5)):
        x[a:] += g * np.sin(2 * np.pi * f * t[:m]) * np.exp(-t[:m] / 0.045) * 0.5
    return _norm(x, 0.45)


def stroke(seed=1, up=1.0, dur=0.21):
    """one stroke of the piston: the seal rubs, the water is shoved (up) or drawn back (down)"""
    rng = np.random.default_rng(seed)
    t = _t(dur + 0.12)[1]
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8
    n = rng.normal(0, 1, len(t))
    x = _bp(n, 260, 1500) * e * 0.8 + _bp(n, 1500, 4200) * e ** 2 * 0.25 + np.sin(2 * np.pi * np.cumsum((92 if up > 0 else 66) + 40 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.07) * (0.9 if up > 0 else 0.5)
    x += np.sin(2 * np.pi * 540 * t) * np.exp(-t / 0.012) * 0.25
    return _norm(x, 0.5)


def tangle(seed=1, dur=1.6):
    """water that fights itself: gulps and swirls that never settle"""
    rng = np.random.default_rng(seed)
    t = _t(dur)[1]
    x = np.zeros(len(t))
    for _ in range(int(20 * dur)):
        a, d = int(rng.uniform(0, max(0.05, dur - 0.2)) * SR), rng.uniform(0.05, 0.16)
        u = _t(d)[1]
        f0 = rng.uniform(170, 620)
        y = np.sin(2 * np.pi * np.cumsum(f0 * (1 + rng.uniform(-0.5, 1.1) * u / d)) / SR) * np.sin(np.pi * u / d) ** 2 * rng.uniform(0.3, 1)
        x[a:a + len(y)] += y[: len(x) - a]
    n = rng.normal(0, 1, len(t))
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(3.5 + 2.5 * np.sin(2 * np.pi * 0.9 * t)) / SR)
    x = 0.5 * x + 0.9 * _bp(n, 220, 1100) * lfo + 0.4 * _bp(n, 1200, 3600) * (1 - lfo)
    return _norm(x * np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.2), 0.45)


def pen(seed=1, dur=0.9, rate=7.0):
    """a steel nib that draws line after line on heavy paper"""
    rng = np.random.default_rng(seed)
    t = _t(dur)[1]
    g = np.maximum(0, np.sin(2 * np.pi * rate * t + 0.5 * np.sin(2 * np.pi * 1.7 * t))) ** 0.6
    n = rng.normal(0, 1, len(t))
    return _norm((_bp(n, 2400, 7500) + 0.5 * _bp(n, 900, 2000)) * g * np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.08), 0.35)


def lidoff(seed=1):
    """the glass back of a phone lets go: a soft click of its clips and a slide of glass"""
    rng = np.random.default_rng(seed)
    t = _t(0.7)[1]
    x = np.zeros(len(t))
    for k in range(5):
        a = int((0.03 * k + 0.008 * rng.uniform()) * SR)
        m = len(t) - a
        x[a:] += np.sin(2 * np.pi * rng.uniform(1500, 2600) * t[:m]) * np.exp(-t[:m] / 0.008) * 0.6
    x += _bp(rng.normal(0, 1, len(t)), 2000, 8000) * np.clip((t - 0.12) / 0.1, 0, 1) * np.exp(-np.clip(t - 0.22, 0, 9) / 0.12) * 0.25
    x += np.sin(2 * np.pi * 1870 * t) * np.clip((t - 0.15) / 0.02, 0, 1) * np.exp(-np.clip(t - 0.15, 0, 9) / 0.2) * 0.12
    return _norm(x, 0.4)


def flowbed(seed=1, dur=6.0, lo=300.0, hi=1700.0):
    """water running fast and evenly through a narrow channel (a bed: it starts and ends softly)"""
    rng = np.random.default_rng(seed)
    n, t = _t(dur)
    x = rng.normal(0, 1, n)
    y = _bp(x, lo, hi) + 0.45 * _bp(x, hi, hi * 2.6)
    wob = np.interp(t, np.arange(0, dur + 0.3, 0.13), rng.uniform(0.72, 1.0, len(np.arange(0, dur + 0.3, 0.13))))
    trill = _lp(np.abs(_bp(rng.normal(0, 1, n), 9, 26)), 14)
    return _norm(y * wob * (0.7 + 0.6 * trill / (trill.std() + 1e-9) * 0.3) * np.minimum(1, t / 0.35) * np.minimum(1, (dur - t) / 0.35), 0.4)


# ---------------------------------------------------------------- made for the magnetic gear Short
_SC: dict = {}


def _scene():
    if not _SC:
        _SC.update(json.loads(SCENE.read_text()))
    return _SC


def _clock(key, t):
    """a wheel's angle at the times t"""
    K = _scene()["clock"]
    return np.interp(t, np.arange(len(K[key])) / K["rate"], K[key])


def spin(seed=1, t0=0.0, dur=2.0, key="lo", poles=16, base=52.0, k=9.0, air=0.35):
    """A wheel turning on good bearings, from its own clock: a soft hum that rises with its speed and beats as each magnet goes by."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    a = _clock(key, t0 + t)
    w = _lp(np.abs(np.gradient(a)) * SR, 12)
    f = base + k * np.clip(w, 0, 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.45 * np.sin(2 * ph + 0.6) + 0.16 * np.sin(4.02 * ph)
    beat = 0.62 + 0.38 * np.cos(poles * a)
    lvl = np.clip(w / 3.0, 0, 1) ** 0.7
    b = _bp(r.normal(0, 1, n), 700, 3800)
    y = x * beat * lvl + b / (np.abs(b).max() + 1e-9) * air * lvl * (0.7 + 0.3 * beat)
    return _norm(y * np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.12), 0.4)


def toothclick(seed=1, worn=0.0):
    """One tooth meets the next: a small hard steel tick; worn, it grates."""
    r = np.random.default_rng(seed)
    n, t = _t(0.16)
    j = r.uniform(0.96, 1.04)
    x = _modes(t, r, [(1180 * j, 0.020, 0.8), (2310 * j, 0.014, 0.7), (3890 * j, 0.009, 0.5), (640 * j, 0.024, 0.5)]) + _bp(r.normal(0, 1, n), 1800, 9000) * np.exp(-t / 0.0025) * 0.7
    if worn:
        x += worn * _bp(r.normal(0, 1, n), 900, 5200) * np.exp(-t / 0.035) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 140 * t))) * 1.1
    return _norm(_fade(x * np.minimum(1, t / 0.0006), 0.03), 0.5)


def grind(seed=1, dur=2.0):
    """Steel rubbed on steel until it comes away: a rough scrape that gets coarser."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    q = r.normal(0, 1, n)
    x = _bp(q, 480, 1500) * 0.8 + _bp(q, 2100, 4600) * 0.6
    chat = _lp(np.abs(r.normal(0, 1, n)), 42)
    chat = (chat - chat.mean()) / (chat.std() + 1e-9)
    u = t / dur
    x *= np.clip(0.55 + 0.45 * chat * (0.5 + u), 0.05, 2.2) * (0.35 + 0.65 * u)
    x += 0.12 * np.sin(2 * np.pi * np.cumsum(1730 + 60 * np.sin(2 * np.pi * 5.2 * t)) / SR) * np.clip(chat, 0, 2) * x.std() * 2
    return _norm(x * np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.12), 0.45)


def oil(seed=1, dur=0.75):
    """A thin jet of oil: a soft hiss, a thick patter where it lands."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 1500, 6200) * 0.28 * np.minimum(1, t / 0.05)
    for _ in range(34):
        i = int(r.uniform(0.18, dur - 0.08) * SR)
        tt = t[: n - i]
        x[i:] += np.sin(2 * np.pi * np.cumsum(r.uniform(260, 620) * (1 + 1.6 * tt)) / SR) * np.exp(-tt / 0.018) * r.uniform(0.25, 0.8)
    return _norm(x * np.minimum(1, (dur - t) / 0.12), 0.45)


def magnetsnap(seed=1, size=1.0):
    """A magnet flies home onto steel: a bright ceramic click with a small weight behind it."""
    r = np.random.default_rng(seed)
    n, t = _t(0.28)
    j = r.uniform(0.97, 1.03) / size ** 0.5
    x = _modes(t, r, [(2050 * j, 0.022, 0.8), (3320 * j, 0.015, 0.6), (5480 * j, 0.009, 0.4), (980 * j, 0.030, 0.55)]) + _bp(r.normal(0, 1, n), 2500, 11000) * np.exp(-t / 0.0016) * 0.8
    x += np.sin(_glide(210 * j, 84 * j, t, 0.014)) * np.exp(-t / (0.035 * size)) * 1.1 * size
    return _norm(_fade(x * np.minimum(1, t / 0.0004), 0.04), 0.5)


def attract(seed=1, dur=0.9):
    """Two poles that want each other: a low hum that leans in and tightens."""
    n, t = _t(dur)
    u = t / dur
    ph = 2 * np.pi * np.cumsum(58 + 64 * u ** 2.2) / SR
    x = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.22 * np.sin(3 * ph) + 0.10 * np.sin(7.03 * ph)
    return _norm(x * np.minimum(1, t / 0.10) * (0.35 + 0.65 * u) * np.minimum(1, (dur - t) / 0.10), 0.5)


def repel(seed=1, dur=1.0):
    """Two poles pressed together that will not have it: a springy, trembling low note."""
    n, t = _t(dur)
    f = 104 + 30 * np.cos(2 * np.pi * 11.8 * t) * np.exp(-t / 0.35)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.15 * np.sin(5.02 * ph) * np.exp(-t / 0.2)
    return _norm(x * (0.75 + 0.25 * np.sin(2 * np.pi * 11.8 * t)) * np.minimum(1, t / 0.008) * np.exp(-t / 0.38) * np.minimum(1, (dur - t) / 0.08), 0.5)


def slip(seed=1, size=1.0):
    """The magnets let go and catch the next ones: a soft, round lurch, and no metal in it."""
    r = np.random.default_rng(seed)
    n, t = _t(0.6)
    j = r.uniform(0.97, 1.03)
    x = np.sin(_glide(158 * j, 56 * j / size ** 0.3, t, 0.045)) * np.exp(-t / (0.12 * size)) * 1.3
    x += np.sin(2 * np.pi * np.cumsum(96 * j + 34 * np.cos(2 * np.pi * 14 * t) * np.exp(-t / 0.10)) / SR) * np.exp(-t / 0.17) * 0.6
    x += _bp(r.normal(0, 1, n), 260, 1300) * np.exp(-t / 0.03) * 0.35
    return _norm(_fade(x * np.minimum(1, t / 0.004), 0.06), 0.55)


def hoptick(seed=1, f=587.33):
    """The pull jumps to the next piece of steel: a small glassy step with a soft foot."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.11) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.035) + 0.5 * np.sin(_glide(170, 72, t, 0.02)) * np.exp(-t / 0.06)
    x += _bp(r.normal(0, 1, n), 2500, 8000) * np.exp(-t / 0.002) * 0.25
    return _norm(_fade(x * np.minimum(1, t / 0.0015), 0.05), 0.4)


def jawclamp(seed=1):
    """A pair of brake jaws shuts on the ring: a heavy clap, and the pads bite with a groan."""
    r = np.random.default_rng(seed)
    n, t = _t(1.25)
    x = _modes(t, r, [(143, 0.15, 1.0), (266, 0.12, 0.7), (472, 0.09, 0.5), (905, 0.05, 0.35)]) + np.sin(_glide(118, 42, t, 0.03)) * np.exp(-t / 0.13) * 1.6 + _bp(r.normal(0, 1, n), 500, 5200) * np.exp(-t / 0.007)
    f = 212 + 26 * np.exp(-t / 0.3) + 5 * np.sin(2 * np.pi * 23 * t)
    g = 2 * ((np.cumsum(f) / SR) % 1) - 1
    x += _bp(g, 180, 1900) * np.minimum(1, t / 0.05) * np.exp(-t / 0.36) * 0.55
    return _norm(_fade(x, 0.08), 0.55)


def shellopen(seed=1, dur=1.05):
    """The housing opens: a smooth heavy slide of machined steel with a stop at the end."""
    r = np.random.default_rng(seed)
    n, t = _t(dur + 0.4)
    u = np.clip(t / dur, 0, 1)
    e = np.sin(np.pi * u) ** 0.6 * (t < dur)
    x = _bp(r.normal(0, 1, n), 420, 2600) * e * 0.5 + np.sin(2 * np.pi * np.cumsum(70 + 46 * np.sin(np.pi * u)) / SR) * e * 0.6
    i = int(dur * SR)
    tt = t[: n - i]
    x[i:] += _modes(tt, r, [(190, 0.10, 0.9), (402, 0.07, 0.6), (811, 0.05, 0.4), (1530, 0.03, 0.3)]) + np.sin(_glide(120, 50, tt, 0.03)) * np.exp(-tt / 0.09)
    return _norm(_fade(x, 0.05), 0.5)


SOUNDS = {name: fn for name, fn in globals().items() if callable(fn) and not name.startswith("_") and name not in
          ("butter", "sosfilt", "render_track", "cue_sheet", "Path")}


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = _scene()
    A, D, K = d["anchors"], d["duration"], d["clock"]
    S = {n: t for n, t in d["shots"]["cuts"]}
    names = [n for n, _ in d["shots"]["cuts"]]
    E = {n: (S[names[i + 1]] if i + 1 < len(names) else D) for i, n in enumerate(names)}
    C = []
    add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    problem = lambda t, k: add(t, "thud", -8, k)
    turn = lambda a, b, db, seed=1, **kw: add(S[a] - 0.03, "spin", db, seed, t0=S[a], dur=round(E[b] - S[a] + 0.06, 3), **kw)

    def passes(a, b, key, step, off=0.0):
        """the moments in shots a..b when a wheel has turned by another step"""
        t = np.arange(S[a] + 0.01, E[b] - 0.01, 1 / 960)
        q = np.floor((_clock(key, t) - off) / step)
        return [float(x) for x in t[1:][np.diff(q) != 0]]

    # ---- the hook and the end are one take: two wheels that hum and never knock; a card goes through the gap
    turn("last", "last", -9, 1); turn("hero", "gap", -9, 2)
    add(0.0, "whoosh", -10, 1, dur=1.0, lo=260, hi=3200); add(0.92, "whoosh", -13, 2, dur=0.7, lo=400, hi=4200)
    add(A["never"] - 0.12, "thud", -7, 1); add(A["never"] - 0.12, "boom", -14, 1)
    add(S["gap"] - 0.12, "whoosh", -10, 3, dur=0.8, lo=180, hi=2600); add(S["gap"] + 0.05, "attract", -12, 1, dur=2.4); add(A["nothing"] - 0.10, "thud", -12, 2)
    # ---- problem 1: every tooth that meets a tooth is heard
    add(S["teeth"] - 0.08, "clunk", -6, 1); problem(A["push1"] - 0.10, 3)
    for i, t in enumerate(passes("teeth", "wear", "lo", 2 * np.pi / 20)):
        w = max(0.0, min(1.0, (t - S["wear"]) / 1.6))
        add(t, "toothclick", (-1 if t < S["heat"] else -4 if t < S["wear"] else -3 + 3 * w), 1 + i % 7, worn=round(w * 1.1 + 0.05 * (t > S["heat"]), 1))
    add(S["heat"], "sizzle", -13, 1, dur=A["oil"] - S["heat"] + 0.3); add(A["heat"] - 0.14, "thud", -11, 4)
    add(A["oil"] - 0.30, "oil", -4, 1, dur=S["wear"] - A["oil"] + 0.34); add(A["oil"] - 0.05, "hiss", -13, 1, dur=0.55)
    add(S["wear"] - 0.04, "grind", -1, 1, dur=S["swap"] - S["wear"] + 0.02); add(A["grinds"] - 0.18, "thud", -9, 5)
    # ---- the teeth fly off, sixteen magnets fly home on each wheel
    add(S["swap"] + 0.02, "whoosh", -4, 4, dur=1.0, lo=200, hi=3400); add(S["swap"] + 0.05, "clang", -15, 1)
    for i in range(16):
        for j, off in enumerate((0.0, 0.05)):
            add(S["swap"] + 0.62 + off + i * 0.062 + 0.245, "magnetsnap", -7 - 2 * j, 1 + (i * 3 + j) % 9)
    # ---- pull, push
    add(S["poles"] - 0.05, "whoosh", -13, 5, dur=0.7, lo=200, hi=1900); add(A["pull1"] - 0.42, "attract", -2, 2, dur=0.85); add(A["pull1"] + 0.36, "thud", -12, 6)
    add(A["matching"] - 0.16, "whoosh", -10, 6, dur=0.5, lo=300, hi=2200); add(A["push2"] - 0.10, "repel", 0, 1)
    turn("drag", "weak", -7, 3); add(S["drag"] - 0.05, "whoosh", -11, 7, dur=0.8, lo=200, hi=2200); add(A["without"] - 0.12, "thud", -12, 7)
    # ---- problem 2: the grip is weak
    problem(A["few"] - 0.12, 8); add(A["few"] - 0.05, "dim", -12, 1, dur=0.8)
    for i, t in enumerate(K["slips"]):
        add(t - 0.01, "slip", 0 - 0.6 * i, 1 + i)
    # ---- one inside the other
    add(S["inside"] + 0.10, "whoosh", -6, 8, dur=1.1, lo=160, hi=2100); add(S["inside"] + 0.30, "steelslide", -11, 1, dur=0.85)
    add(A["insidew"] + 0.38, "ironset", -3, 1); add(A["insidew"] + 0.36, "attract", -9, 3, dur=0.5)
    turn("every", "speed", -8, 4, key="inn"); add(A["every"] - 0.08, "attract", -3, 4, dur=1.5); add(A["every"] - 0.08, "thud", -9, 9)
    problem(A["locked"] - 0.14, 10); add(A["locked"] - 0.12, "clunk", -7, 2); add(A["locked"] - 0.06, "clank" if "clank" in SOUNDS else "clunk", -11, 3)
    # ---- few big ones, many small ones, and the forces cancel
    add(S["big"] - 0.10, "whoosh", -9, 9, dur=0.7, lo=180, hi=2000)
    for i in range(8):
        add(A["fewbig"] - 0.22 + i * 0.13 + 0.255, "magnetsnap", -4, 1 + i, size=2.0)
    for i in range(44):
        add(S["small"] + 0.12 + i * 0.022 + 0.185, "magnetsnap", -8, 1 + i % 9, size=0.6)
    turn("fight", "sits", -8, 5, key="inn", poles=8); add(A["pushes"] - 0.12, "repel", -5, 2, dur=0.9); add(A["pulls"] - 0.25, "attract", -7, 5, dur=0.7)
    problem(A["cancelw"] - 0.14, 11); add(A["cancelw"] - 0.12, "powerdown" if "powerdown" in SOUNDS else "dim", -8, 2); add(A["sits"] - 0.20, "clunk", -13, 4)
    # ---- twenty-six pieces of steel
    add(S["ring"] - 0.10, "whoosh", -6, 10, dur=1.1, lo=200, hi=3000)
    for i in range(26):
        add(A["trick"] - 0.16 + i * 0.036 + 0.42, "clink", -15 + 2 * (i % 4 == 0), 1 + i % 8)
    add(A["trick"] - 0.16 + 26 * 0.036 + 0.44, "ironset", -5, 2); add(A["nevermoves"] - 0.08, "thud", -7, 12); add(A["nevermoves"] - 0.06, "bell", -15, 1)
    add(S["flow"] - 0.02, "steelslide", -6, 2, dur=0.62); add(A["because2"] + 0.2, "attract", -4, 6, dur=A["carries"] - A["because2"] + 0.7); add(A["carries"] - 0.05, "shimmer", -13, 1, dur=2.0)
    turn("flow", "help", -10, 6, key="inn", poles=8); add(A["sopull"] + 0.1, "attract", -7, 7, dur=1.2); add(A["help"] - 0.28, "chime", -14, 1, f0=987.77); add(A["fight"] - 0.10, "dim", -14, 3, dur=0.6)
    # ---- the pull hops: one step for every piece it reaches
    add(S["hop"] - 0.10, "whoosh", -10, 11, dur=0.7, lo=160, hi=1400); turn("hop", "nudge", -9, 7, key="inn", poles=8)
    scale = (329.63, 369.99, 415.30, 493.88, 554.37, 659.26)
    for i, t in enumerate(passes("hop", "nudge", "inn", 2 * np.pi / 26)):
        add(t, "hoptick", -4, 1 + i % 5, f=scale[i % 6]); add(t + 0.02, "slip", -17, 20 + i % 4, size=0.6)
    add(A["nudges"] - 0.12, "thud", -16, 13)
    # ---- five and a half to one, and the whole machine
    turn("ratio", "ratio", -4, 8, key="inn", poles=8, k=6.0); add(S["ratio"] - 0.05, "whoosh", -8, 12, dur=0.8, lo=220, hi=2800)
    for i, t in enumerate(passes("ratio", "ratio", "inn", 2 * np.pi)):
        add(t, "tone", -9, 1, f=(659.26, 739.99, 830.61, 987.77, 1108.73, 1318.51)[min(i, 5)], dur=0.35)
    add(A["oneslow"] - 0.02, "chime", -10, 2, f0=1318.51)
    add(S["strong"] + 0.02, "shellopen", -3, 1); turn("strong", "over", -6, 9, key="inn", poles=8, k=6.0); add(A["strong2"] - 0.10, "boom", -10, 2)
    # ---- overloaded: it slips, and catches hold again
    add(K["clamp"] - 0.42, "whoosh", -8, 13, dur=0.5, lo=200, hi=1800); add(K["clamp"] - 0.01, "jawclamp", -3, 1); add(K["clamp"], "thud", -12, 14)
    for i, t in enumerate(K["coax"]):
        add(t - 0.01, "slip", -3, 10 + i, size=1.3)
    turn("slipin", "slipin", -9, 10, key="inn", poles=8); add(K["catch"] - 0.03, "ironset", -12, 3); add(K["catch"] - 0.03, "attract", -5, 8, dur=0.5); add(K["catch"], "chime", -13, 3, f0=987.77)
    add(S["last"] - 0.20, "whoosh", -9, 14, dur=0.9, lo=180, hi=2600)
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
