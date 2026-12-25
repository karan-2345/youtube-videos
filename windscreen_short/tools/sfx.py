"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them (Windscreen).

Everything is placed on the measured word times (renders/cache/scene.json "anchors") and on the cut list ("shots").
The wind is the lead instrument: a roar outside the hull, a duller one through the open window, silence when he blacks out.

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


# ---------------------------------------------------------------- made for the Taj Mahal Short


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


def _rng(seed):
    return np.random.default_rng(seed * 7919 + 13)


def seeds(seed=1, dur=2.0, rate=260.0, size=1.0, onto="seeds"):
    """Dry seeds pouring: thousands of small hard taps, each a short ring; onto wood they are lower and duller."""
    r = _rng(seed); n = int(dur * SR); x = np.zeros(n + SR // 4)
    env = lambda u: min(1.0, u / 0.12) * min(1.0, (1 - u) / 0.25)
    for _ in range(int(rate * dur)):
        u = r.uniform(0, 1)
        if r.uniform() > env(u):
            continue
        f = r.lognormal(np.log((2600 if onto == "seeds" else 1500) / size), 0.38); m = int(SR * r.uniform(0.004, 0.014)); t = np.arange(m) / SR
        g = r.uniform(0.15, 1.0) ** 2 * np.exp(-t / (m / SR / 4))
        i = int(u * (n - m)); x[i:i + m] += g * (np.sin(2 * np.pi * f * t + r.uniform(0, 6)) + 0.7 * r.normal(0, 1, m))
    bed = _bp(r.normal(0, 1, len(x)), 1200 / size, 7000) * 0.05 * np.interp(np.arange(len(x)) / len(x), [0, 0.1, 0.75, 1], [0, 1, 1, 0])
    return _norm(_bp(x + bed, 350 / size, 11000), 0.5)


def vaultdoor(seed=1, dur=1.8):
    """A steel door on cold hinges: a latch, a low moan, and the air that comes out."""
    r = _rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    f = 62 + 22 * np.sin(2 * np.pi * 0.55 * t) + 6 * np.sin(2 * np.pi * 7 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    moan = (np.tanh(3 * np.sin(ph)) + 0.5 * np.sin(2.01 * ph) + 0.3 * np.sin(5.03 * ph)) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8
    air = _bp(r.normal(0, 1, n), 200, 1800) * np.clip((t - 0.25) / 0.4, 0, 1) * np.exp(-np.clip(t - 0.7, 0, None) / 0.5)
    x = 0.45 * _lp(moan, 900) + 0.5 * air
    for t0, g in ((0.0, 1.0), (0.07, 0.6)):
        i = int(t0 * SR); m = n - i; tt = np.arange(m) / SR
        x[i:] += g * (np.sin(2 * np.pi * 118 * tt) * np.exp(-tt / 0.16) + 0.6 * _bp(r.normal(0, 1, m), 500, 3200) * np.exp(-tt / 0.03) + 0.3 * np.sin(2 * np.pi * 743 * tt) * np.exp(-tt / 0.09))
    return _norm(x, 0.5)


def powerdown(seed=1, dur=2.4):
    """The coolers and lamps die: a hum that sinks in pitch, with relays dropping out one by one."""
    r = _rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    f = 100 * np.exp(-np.clip(t - 0.15, 0, None) / 0.9) + 12; ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.4 * np.sin(3 * ph) + 0.25 * np.sin(7 * ph)) * np.exp(-t / 1.1) * 0.6
    x += _bp(r.normal(0, 1, n), 120, 900) * np.exp(-t / 0.6) * 0.5
    for k in range(7):
        i = int((0.05 + 0.23 * k) * SR); m = min(int(0.3 * SR), n - i); tt = np.arange(m) / SR
        x[i:i + m] += (0.9 - 0.09 * k) * (np.sin(2 * np.pi * (150 - 6 * k) * tt) * np.exp(-tt / 0.05) + 0.7 * _bp(r.normal(0, 1, m), 900, 4000) * np.exp(-tt / 0.012))
    return _norm(x, 0.5)


def slowheart(seed=1, dur=3.0, r0=2.0, tau=1.1):
    """A soft double beat that gets slower and fainter: life slowing down."""
    n = int(dur * SR); x = np.zeros(n + SR); t0 = 0.0; k = 0
    while t0 < dur:
        for d, g, f in ((0.0, 1.0, 58), (0.17, 0.65, 72)):
            i = int((t0 + d) * SR); m = min(int(0.35 * SR), len(x) - i)
            if m > 0:
                tt = np.arange(m) / SR; x[i:i + m] += g * 0.82 ** k * np.sin(2 * np.pi * np.cumsum(f + 30 * np.exp(-tt / 0.03)) / SR) * np.exp(-tt / 0.09)
        t0 += 1 / r0 * np.exp(t0 / tau * 0.55); k += 1
    return _norm(x, 0.5)


def trolley(seed=1, dur=2.0):
    """Four small wheels on concrete, a loose rattle of crates, a joint in the floor now and then."""
    r = _rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    roll = _bp(r.normal(0, 1, n), 90, 700) * (0.75 + 0.25 * np.sin(2 * np.pi * 5.9 * t)) + 0.35 * _bp(r.normal(0, 1, n), 1200, 4200) * (0.5 + 0.5 * np.sin(2 * np.pi * 11.8 * t)) ** 3
    x = 0.6 * roll
    for k in range(int(dur * 3.2)):
        i = int(r.uniform(0, max(0.05, dur - 0.2)) * SR); m = min(int(0.15 * SR), n - i); tt = np.arange(m) / SR
        x[i:i + m] += r.uniform(0.2, 0.7) * (np.sin(2 * np.pi * r.uniform(260, 620) * tt) * np.exp(-tt / 0.02) + 0.6 * _bp(r.normal(0, 1, m), 700, 3500) * np.exp(-tt / 0.01))
    return _norm(_fade(x, 0.12), 0.5)


def shutter(seed=1):
    """Heat-seal bars closing on foil: a servo, a press, a hiss, crackling foil."""
    r = _rng(seed); n = int(1.3 * SR); t = np.arange(n) / SR
    x = 0.8 * np.sin(2 * np.pi * 88 * t) * np.exp(-t / 0.09) + 0.6 * _bp(r.normal(0, 1, n), 300, 2500) * np.exp(-t / 0.02)
    x += 0.35 * _hp(r.normal(0, 1, n), 3500) * np.clip((t - 0.06) / 0.05, 0, 1) * np.exp(-np.clip(t - 0.1, 0, None) / 0.18)
    for _ in range(70):
        i = int(min(1.2, abs(r.normal(0, 0.3))) * SR); m = min(int(0.02 * SR), n - i); tt = np.arange(m) / SR; x[i:i + m] += r.uniform(0.1, 0.5) * _hp(r.normal(0, 1, m), 2500) * np.exp(-tt / 0.004)
    return _norm(x, 0.5)


# ---------------------------------------------------------------- the Jellyfish Short
def under(seed=1, dur=6.0, deep=1.0):
    """Inside the sea: a dark slow rumble that breathes, and far-off small bubbles."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    x = _norm(_bp(r.normal(0, 1, n), 38, 190 * deep), 0.4)
    x *= 0.75 + 0.25 * np.sin(2 * np.pi * 0.21 * t + r.uniform(0, 6)); x += 0.10 * _norm(_bp(r.normal(0, 1, n), 420, 1200), 1) * (0.4 + 0.6 * np.sin(np.pi * 0.13 * t + 1) ** 2)
    for _ in range(int(dur * 0.8)):
        i = int(r.uniform(0, max(0.05, dur - 0.3)) * SR); m = min(int(0.22 * SR), n - i); tt = np.arange(m) / SR; f = r.uniform(280, 620)
        x[i:i + m] += 0.07 * np.sin(_glide(f, f * 1.7, tt, 0.07)) * np.minimum(1, tt / 0.01) * np.exp(-tt / 0.05)
    k = int(min(0.25, dur / 4) * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k)
    return _norm(x, 0.5)


def stroke(seed=1, big=1.0):
    """One beat of the bell: water squeezed out, softly, and the bell filling again."""
    r = np.random.default_rng(seed); n, t = _t(1.0)
    w = _bp(r.normal(0, 1, n), 90, 640 / big); x = _norm(w, 1) * (np.exp(-((t - 0.16) / 0.085) ** 2) + 0.28 * np.exp(-((t - 0.58) / 0.16) ** 2))
    x += 0.7 * np.sin(_glide(92 / big, 48 / big, t, 0.12)) * np.exp(-((t - 0.17) / 0.10) ** 2)
    return _fade(_norm(x, 0.5))


def turnback(seed=1, dur=1.0):
    """Time running backwards: glassy notes that swell and stop, falling in pitch, over a pulled-in breath."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n)
    for k, f in enumerate((1318.5, 987.8, 784.0, 659.3, 493.9)):
        a = dur * (0.10 + 0.20 * k); m = int(min(0.42 * dur, 0.6) * SR); e0 = int(a * SR); i = max(0, e0 - m); tt = np.arange(e0 - i) / SR; u = tt / max(tt[-1], 1e-3)
        x[i:e0] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * u ** 3 * np.minimum(1, (tt[-1] - tt) / 0.006)
    u = t / dur; x = _norm(x, 0.35) + 0.5 * _norm(_bp(r.normal(0, 1, n), 240, 1800), 1) * u ** 2.2 * np.minimum(1, (dur - t) / 0.03)
    return _fade(_norm(x, 0.5), 0.01)


def gulp(seed=1):
    """A fish strikes: a rush of water, the snap of the jaws, a deep swallow."""
    r = np.random.default_rng(seed); n, t = _t(1.1)
    x = _norm(_bp(r.normal(0, 1, n), 160, 2100), 1) * np.exp(-((t - 0.20) / 0.075) ** 2) * 0.8
    c = np.clip(t - 0.27, 0, None); on = t >= 0.27
    x += on * (_hp(r.normal(0, 1, n), 900) * np.exp(-c / 0.006) * 0.30 + np.sin(2 * np.pi * 210 * c) * np.exp(-c / 0.03) * 0.8)
    x += on * np.sin(_glide(150, 44, c, 0.09)) * np.exp(-c / 0.20) * 1.1
    return _fade(_norm(x, 0.55))


def signal(seed=1, dur=1.4, rate=1.15):
    """A nerve at work: quick soft ticks that run outwards, each with a small glassy tail."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n); k = 0
    while k / rate < dur - 0.2:
        for j in range(7):
            i = int((k / rate + 0.055 * j) * SR); m = min(int(0.16 * SR), n - i)
            if m <= 0:
                continue
            tt = np.arange(m) / SR; f = 520 * 1.17 ** j; x[i:i + m] += (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.028) + 0.25 * _hp(r.normal(0, 1, m), 3000) * np.exp(-tt / 0.003)) * (1 - 0.10 * j)
        k += 1
    return _fade(_norm(x, 0.45))


def sniff(seed=1, dur=0.9, narrow=0.0):
    """Air through a nostril. narrow 0: open, smooth and wide; 1: nearly shut, thin, whistling, with a wet flutter."""
    r = np.random.default_rng(seed); n, t = _t(dur); w = r.normal(0, 1, n); u = t / dur
    op = _bp(w, 500, 3800) + 0.6 * _bp(w, 900, 1700)
    f0 = 2350 + 500 * np.sin(np.pi * u) + 60 * np.sin(2 * np.pi * 7 * t); wh = np.sin(2 * np.pi * np.cumsum(f0) / SR + 1.5 * _lp(r.normal(0, 1, n), 60) * 12)
    nar = _bp(w, 1700, 3400) * 0.8 + _bp(w, 2300, 2900) * 0.9; fl = 0.60 + 0.40 * np.sign(np.sin(2 * np.pi * np.cumsum(23 + 7 * np.sin(5 * t)) / SR)) * np.minimum(1, u * 2); fl = _lp(fl, 160)
    env = np.minimum(1, t / (0.10 * dur + 0.03)) * np.minimum(1, (dur - t) / (0.22 * dur)) * (0.55 + 0.45 * u)
    x = (1 - narrow) * op / (np.abs(op).max() + 1e-9) + narrow * (nar / (np.abs(nar).max() + 1e-9) * fl * 0.8 + 0.10 * wh * np.sin(np.pi * u) ** 2)
    return _fade(_norm(x * env, 0.5 - 0.12 * narrow))


def cavern(seed=1, dur=3.0):
    """Inside the nose: a slow, round wind with a low resonance and a drip or two."""
    r = np.random.default_rng(seed); n, t = _t(dur); w = r.normal(0, 1, n)
    x = _bp(w, 90, 420) * 1.6 + _bp(w, 320, 460) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * t)) + 0.25 * _bp(w, 900, 2200)
    env = np.minimum(1, t / 0.35) * np.minimum(1, (dur - t) / 0.35); return _norm(x * env, 0.4)


def balloon(seed=1):
    """A party balloon bumping its neighbours: a hollow rubbery 'dup', sometimes with a short squeak."""
    r = np.random.default_rng(seed); n, t = _t(0.26); f = r.uniform(120, 230)
    x = np.sin(_glide(f * 1.7, f, t, 0.018)) * np.exp(-t / 0.045) + 0.35 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t / 0.022) + 0.25 * _bp(r.normal(0, 1, n), 500, 2200) * np.exp(-t / 0.012)
    if r.random() < 0.3:
        fs = r.uniform(700, 1100); x += 0.18 * np.sign(np.sin(2 * np.pi * np.cumsum(fs * (1 + 0.5 * t / 0.26)) / SR)) * np.exp(-((t - 0.09) / 0.035) ** 2)
    return _fade(_norm(_lp(x, 5200), 0.5))


def sheets(seed=1, dur=1.2):
    """Someone turning over in bed: cloth sliding in two pushes, then a soft weight into the pillow."""
    r = np.random.default_rng(seed); n, t = _t(dur); w = r.normal(0, 1, n); g = np.abs(_lp(r.normal(0, 1, n), 14)); g /= g.max()
    env = np.exp(-((t - 0.28 * dur) / (0.16 * dur)) ** 2) + 0.8 * np.exp(-((t - 0.62 * dur) / (0.13 * dur)) ** 2)
    x = _bp(w, 700, 6500) * env * (0.35 + 0.65 * g); x = x / (np.abs(x).max() + 1e-9); k = int(0.70 * dur * SR); m = n - k; tt = np.arange(m) / SR
    x[k:] += 0.7 * np.sin(_glide(130, 62, tt, 0.05)) * np.exp(-tt / 0.10) + 0.3 * _lp(r.normal(0, 1, m), 500) * np.exp(-tt / 0.08); return _fade(_norm(x, 0.5))


def swell(seed=1, dur=1.4):
    """Tissue filling up: a low rubbery stretch that climbs a little and tightens."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; f = 58 + 46 * u ** 1.5
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.012 * np.sin(2 * np.pi * 9 * t))) / SR) + 0.45 * np.sin(4 * np.pi * np.cumsum(f) / SR); x += 0.5 * _bp(r.normal(0, 1, n), 180, 900) * (0.3 + 0.7 * np.abs(np.sin(2 * np.pi * (4 + 9 * u) * t))) * 3
    env = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.10) * (0.35 + 0.65 * u); return _fade(_norm(x * env, 0.5))


def hush(seed=1, dur=3.0):
    """A bedroom at night: very soft air, a clock far away."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = _lp(r.normal(0, 1, n), 420) * 0.5; x = x / (np.abs(x).max() + 1e-9) * 0.4
    for k in range(int(dur)):
        i = int((k + 0.3) * SR); m = min(int(0.05 * SR), n - i); tt = np.arange(max(m, 0)) / SR
        if m > 0: x[i:i + m] += 0.35 * np.sin(2 * np.pi * (1900 if k % 2 else 1650) * tt) * np.exp(-tt / 0.006)
    return _norm(x * np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.4), 0.35)


def slip(seed=1, dur=6.0, inside=0.0, buffet=1.0):
    """300 mph of air: a heavy roar with fast buffeting and torn gusts; `inside` 1 is the same wind heard through an open window."""
    r = np.random.default_rng(seed); n, t = _t(dur); w = r.normal(0, 1, n)
    slow = _lp(r.normal(0, 1, n), 1.1); slow /= np.std(slow) + 1e-9; fast = _lp(r.normal(0, 1, n), 17.0); fast /= np.std(fast) + 1e-9
    low = _bp(w, 45, 260); mid = _bp(w, 260, 1500); hi = _bp(r.normal(0, 1, n), 1500, 6500)
    low /= np.std(low); mid /= np.std(mid); hi /= np.std(hi)
    x = low * (0.95 + 0.30 * buffet * fast) + mid * (0.60 + 0.14 * slow + 0.12 * buffet * fast) * (1 - 0.45 * inside) + hi * np.clip(0.26 + 0.12 * slow, 0.05, 1) * (1 - 0.8 * inside)
    if inside: x = _lp(x, 5200 - 3300 * inside)
    return (x / (np.std(x) + 1e-9) * 0.09 * np.minimum(1, np.minimum(t, dur - t) / 0.10)).astype(np.float32)


def flutter(seed=1, dur=2.0, rate=17.0):
    """A tie or a sleeve cracking in the wind: quick uneven slaps of cloth."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n + SR); u = 0.0
    while u < dur - 0.05:
        i = int(u * SR); m = int(0.05 * SR); tt = np.arange(m) / SR; b = _bp(r.normal(0, 1, m), 500, 3800) * np.exp(-tt / 0.010) + 0.7 * _bp(r.normal(0, 1, m), 130, 600) * np.exp(-tt / 0.018); x[i:i + m] += b * r.uniform(0.25, 1.0); u += r.uniform(0.55, 1.5) / rate
    return _norm(x[:n] * np.minimum(1, np.minimum(t, dur - t) / 0.15), 0.4)


def cabin(seed=1, dur=4.0):
    """The calm inside an airliner: a low engine hum with a slow beat, and air from the vents."""
    r = np.random.default_rng(seed); n, t = _t(dur); hum_ = sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) for f, a in ((86, 1), (87.3, .8), (172, .35), (259, .15)))
    air = _bp(r.normal(0, 1, n), 200, 1500); return _norm((0.35 * hum_ + air / np.std(air) * 0.32) * np.minimum(1, np.minimum(t, dur - t) / 0.2), 0.25)


def decomp(seed=1):
    """The window goes: a rifle crack, a slam in the chest, and all the air in the cabin leaving at once."""
    r = np.random.default_rng(seed); n, t = _t(2.6); crack = _hp(r.normal(0, 1, n), 1200) * (_env(t, 0.0004, 0.014) + 0.5 * _env(np.maximum(0, t - 0.021), 0.0004, 0.02) * (t > 0.021))
    slam = np.sin(_glide(150, 34, t, 0.06)) * _env(t, 0.001, 0.38); body = _bp(r.normal(0, 1, n), 90, 900) * _env(t, 0.003, 0.22)
    rush = r.normal(0, 1, n); rush = (_bp(rush, 180, 1400) + 0.5 * _bp(rush, 1400, 5200)) * np.minimum(1, t / 0.10) * np.exp(-t / 0.85)
    return _fade(_norm(np.tanh(1.6 * (crack * 0.9 + slam * 1.0 + body * 1.6 + rush * 0.75)), 0.8), 0.2)


def airout(seed=1, dur=2.4):
    """Cabin air racing for the hole: a rising, tearing howl."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; w = r.normal(0, 1, n)
    a, b, c = _bp(w, 120, 500), _bp(w, 400, 1500), _bp(w, 1200, 4800); a /= np.std(a); b /= np.std(b); c /= np.std(c); g = np.sin(np.pi * np.clip(u, 0, 1) ** 0.75)
    f = 420 + 360 * u + 40 * np.sin(2 * np.pi * 5.3 * t); howl = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.clip(_lp(r.normal(0, 1, n), 6) * 25, -1, 1)); x = a * (1 - .5 * u) + b * (0.5 + 0.7 * u) + c * 0.55 * u + 0.5 * howl
    return _norm(x * np.clip(g, 0, 1), 0.5)


def footfall(seed=1):
    """A shoe landing on a cabin floor at a run."""
    r = np.random.default_rng(seed); n, t = _t(0.35); return _fade(_norm(np.sin(_glide(130, 62, t, 0.03)) * _env(t, 0.002, 0.07) + 0.5 * _bp(r.normal(0, 1, n), 250, 1600) * _env(t, 0.001, 0.022) + 0.2 * _bp(r.normal(0, 1, n), 1800, 5200) * _env(np.maximum(0, t - 0.03), 0.004, 0.02), 0.5))


def grabcloth(seed=1):
    """Hands closing hard on trousers."""
    r = np.random.default_rng(seed); n, t = _t(0.4); x = _bp(r.normal(0, 1, n), 700, 5200) * (_env(t, 0.004, 0.03) + 0.5 * _env(np.maximum(0, t - 0.06), 0.02, 0.06)); return _fade(_norm(x + 0.9 * np.sin(_glide(150, 70, t, 0.03)) * _env(t, 0.002, 0.06), 0.5))


def ratchet(seed=1, dur=1.2, rate=24.0):
    """A torque driver running a bolt home: fast clicks and a small motor."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n + SR); u = 0.0
    while u < dur - 0.03:
        i = int(u * SR); m = int(0.03 * SR); tt = np.arange(m) / SR; x[i:i + m] += r.uniform(0.7, 1) * (np.sin(2 * np.pi * r.uniform(2300, 2700) * tt) * np.exp(-tt / 0.004) + 0.6 * _bp(r.normal(0, 1, m), 1500, 7000) * np.exp(-tt / 0.003)); u += 1 / rate
    return _norm(x[:n] * np.minimum(1, (dur - t) / 0.05), 0.4)


def ting(seed=1, f=2900.0):
    """One small steel bolt touched or dropped."""
    r = np.random.default_rng(seed); n, t = _t(0.9); x = sum(a * np.sin(2 * np.pi * f * k * t + r.uniform(0, 6)) * np.exp(-t / d) for k, a, d in ((1, 1, .22), (2.32, .6, .12), (3.9, .35, .06), (5.6, .2, .03)))
    return _fade(_norm((x + 0.5 * _hp(r.normal(0, 1, n), 3000) * np.exp(-t / 0.003)) * np.minimum(1, t / 0.0006), 0.4))


def strain(seed=1, dur=1.4):
    """Thin metal taking a load it was never meant to: a climbing creak with ticks."""
    r = np.random.default_rng(seed); n, t = _t(dur); f = 170 + 260 * (t / dur) ** 1.6; ph = 2 * np.pi * np.cumsum(f * (1 + 0.02 * np.sign(np.sin(2 * np.pi * 31 * t)))) / SR; x = np.tanh(2.5 * np.sin(ph)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (19 + 22 * t / dur) * t)))
    k = (r.random(n) < 14 / SR).astype(float); tk = np.convolve(k, np.exp(-np.arange(400) / 60) * r.normal(0, 1, 400))[:n]; return _fade(_norm(_bp(x, 200, 3200) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6 * 0.5 + 0.6 * tk, 0.45))


def tyres(seed=1):
    """Wheels meeting a runway: two chirps, a bump, and the rumble of the rollout."""
    r = np.random.default_rng(seed); n, t = _t(3.0); x = np.zeros(n)
    for t0, g in ((0.0, 1.0), (0.13, 0.7)):
        u = np.maximum(0, t - t0); f = 1250 - 500 * np.minimum(1, u / 0.25); x += g * (t > t0) * (np.sin(2 * np.pi * np.cumsum(f * (1 + 0.03 * np.sin(2 * np.pi * 90 * t))) / SR) * 0.6 + 0.8 * _bp(r.normal(0, 1, n), 900, 3200)) * _env(u, 0.004, 0.085)
    x += 1.2 * np.sin(_glide(95, 42, t, 0.08)) * _env(t, 0.004, 0.22); rum = _lp(r.normal(0, 1, n), 170); rum /= np.std(rum); return _fade(_norm(x + 0.33 * rum * np.minimum(1, t / 0.15) * np.exp(-t / 1.7), 0.55), 0.3)


SOUNDS = {name: fn for name, fn in globals().items() if callable(fn) and not name.startswith("_") and name not in
          ("butter", "sosfilt", "render_track", "cue_sheet", "Path")}


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect (Windscreen)."""
    d = json.loads(SCENE.read_text())
    A, D = d["anchors"], d["duration"]
    S = {n: t for n, t in d["shots"]["cuts"]}
    C = []
    add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    out = lambda a, b, db, seed: add(a - 0.05, "slip", db, seed, dur=round(b - a + 0.10, 3)); inn = lambda a, b, db, seed: add(a - 0.05, "slip", db, seed, dur=round(b - a + 0.10, 3), inside=1.0)
    # ---- the hook is one shot with the end: one roar runs through the loop point, and his tie cracks in it
    out(S["last"], D + S["legs"], -2, 1); add(S["last"], "flutter", -9, 1, dur=round(D - S["last"] + 4.3, 3)); add(S["last"] - 0.04, "whoomp", -8, 1)
    add(A["sucked"] - 0.12, "whoosh", -4, 1, dur=0.8, lo=150, hi=3000); add(A["sucked"] + 0.05, "exhale", -8, 1, dur=0.7); add(A["window0"] - 0.55, "whoosh", -6, 2, dur=1.6, lo=70, hi=1200); add(A["height"] - 0.03, "thud", -4, 1); add(A["height"], "whoomp", -8, 2); add(S["legs"] - 0.55, "whoosh", -5, 3, dur=0.8, lo=100, hi=2400)
    # ---- the crew has him
    inn(S["legs"], S["seat"], -4, 2); add(A["held0"] - 0.04, "grabcloth", -2, 1); add(A["held0"] + 0.35, "strain", -13, 1, dur=1.3); add(A["legs0"] - 0.05, "grabcloth", -6, 2)
    # ---- a calm climb, then it goes
    add(S["seat"], "cabin", -5, 1, dur=round(S["blowout"] - S["seat"], 3)); add(S["seat"], "tick", -12, 1); add(A["windscreen"] - 0.2, "strain", -12, 2, dur=0.8); add(A["windscreen"] + 0.12, "ting", -14, 1); add(A["blew"] - 0.03, "decomp", -4, 1); out(S["blowout"], S["rush"], -4, 3); add(A["off0"] - 0.05, "whoosh", -3, 4, dur=0.6, lo=300, hi=4200)
    add(S["rush"] - 0.05, "airout", 1, 1, dur=round(S["yank"] - S["rush"] + 0.5, 3)); add(A["rushing"] - 0.14, "thud", -1, 3); add(A["rushing"] - 0.10, "clunk", -4, 1); add(A["rushing"], "rustle", -8, 1, dur=1.0)
    add(A["hit"] - 0.06, "whoomp", 0, 3); add(A["hit"] - 0.02, "thud", 0, 4); add(A["hit"], "airout", -1, 2, dur=round(S["roofer"] - A["hit"] + 0.2, 3)); add(A["tons"] - 0.05, "groan", -5, 1, dur=1.1, f=52.0); add(A["hit"] + 0.4, "flutter", -8, 2, dur=1.8)
    out(S["roofer"], S["black"], -1, 4); add(A["threw"] - 0.10, "whoosh", -2, 5, dur=0.7, lo=120, hi=2600); add(A["onto"] - 0.02, "thud", 2, 5); add(A["onto"], "whoomp", -3, 4); add(S["roofer"], "flutter", -7, 3, dur=round(S["breathe"] - S["roofer"], 3))
    add(A["freezing"] - 0.15, "freeze", -5, 1, dur=1.4); add(A["mph"] - 0.05, "gale", -5, 1, dur=2.6, whistle=2.0)
    # ---- he can't breathe
    for k in range(3): add(A["focus"] - 0.75 + 0.62 * k, "sniff", -3 - k, 1 + k, dur=0.5, narrow=0.75)
    add(A["breathing"] - 0.05, "inhale", -7, 1, dur=0.6); add(S["breathe"] + 0.2, "slowheart", -3, 1, dur=3.6, r0=2.2, tau=1.6); add(S["black"], "slip", -7, 5, dur=round(A["blacked"] - S["black"] + 0.35, 3), inside=0.6); add(A["blacked"] - 0.15, "powerdown", -5, 1, dur=2.0); add(A["blacked"] + 0.05, "exhale", -9, 2, dur=0.9)
    # ---- inside again
    inn(S["caught"], S["sill"], -4, 6); add(S["caught"] - 0.02, "whoomp", -6, 5); add(A["caught"] - 0.05, "clunk", -3, 2); add(A["caught"], "thud", -4, 6); add(A["controls"], "groan", -10, 2, dur=1.0, f=60.0)
    t, k = S["run"] + 0.05, 0
    while t < A["grabbed"] - 0.35: add(t, "footfall", -1 - (0.0 if t > A["ran"] - 0.3 else 3.0), 1 + k % 4); t += 0.262; k += 1
    add(A["grabbed"] - 0.05, "grabcloth", 2, 3); add(A["grabbed"], "thud", -4, 7); add(A["held1"], "strain", -8, 3, dur=1.0); add(A["held1"] - 0.02, "grabcloth", -4, 4)
    add(A["arms"] - 0.10, "freeze", -4, 2, dur=1.7); add(A["frostbite"] - 0.05, "icecrack", -8, 1); add(A["frostbite"] + 0.18, "icecrack", -11, 2)
    # ---- they think he is dead; they don't let go; he kicks
    out(S["sill"], S["grip"], -5, 7); add(A["dead1"] - 0.05, "whoomp", -8, 6); add(A["dead1"], "slowheart", -9, 2, dur=1.0, r0=1.0); inn(S["grip"], S["gap"], -5, 8); add(A["letgo"] - 0.15, "strain", -7, 4, dur=0.9); add(A["letgo"] - 0.05, "grabcloth", -3, 5)
    add(A["kick"] - 0.12, "whoosh", -6, 6, dur=0.35, lo=200, hi=2400); add(A["kick"] - 0.02, "clunk", 1, 3); add(A["kick"], "thud", 0, 8); add(A["kick"] + 0.42, "clunk", -6, 4); add(A["kick"] + 0.05, "chime", -13, 1, f0=880.0)
    # ---- why the window came out
    add(S["gap"], "tick", -9, 2); out(S["gap"], S["plug"], -11, 9); add(A["come"] - 0.20, "whoosh", -5, 7, dur=0.8, lo=150, hi=2200); add(A["come"], "ting", -12, 2)
    add(S["plug"], "cabin", -10, 2, dur=round(S["mech"] - S["plug"], 3)); add(S["plug"] + 0.35, "slide", -9, 1, dur=0.9); add(A["inside"] + 0.10, "clunk", -3, 5); add(A["fitted1"], "blip", -13, 1, f=587.3)
    for k in range(3): add(A["pushes"] - 0.05 + 0.22 * k, "press", -4 - k, 1 + k)
    add(A["tighter"] - 0.1, "strain", -9, 5, dur=0.8); add(A["tighter"] + 0.35, "thud", -5, 9); add(A["frame"], "chime", -13, 2, f0=784.0)
    add(S["bolted"], "tick", -9, 3); add(S["bolted"] + 0.3, "slide", -9, 2, dur=0.9); add(A["outside1"] + 0.10, "clunk", -5, 6); add(A["outside1"] + 0.12, "ratchet", -6, 1, dur=round(A["so3"] - A["outside1"] - 0.1, 3)); add(A["so3"] + 0.12, "press", -3, 4); add(A["bolts1"] - 0.15, "strain", -3, 6, dur=1.3); add(A["heldin"], "ting", -9, 3, f=2500.0); add(A["heldin"] + 0.22, "ting", -11, 4, f=2700.0)
    # ---- the night before
    add(S["mech"] - 0.03, "whoomp", -8, 7); add(S["mech"], "hum", -13, 1, dur=round(S["thread"] - S["mech"], 3)); add(S["mech"] + 0.35, "ratchet", -5, 2, dur=0.55, rate=20.0); add(A["mechanic"] - 0.45, "ratchet", -6, 3, dur=0.6, rate=20.0)
    add(A["matched"] + 0.35, "ting", -5, 5); add(A["matched"] + 0.50, "ting", -8, 6, f=3300.0); add(A["matched"] + 0.3, "whoosh", -13, 8, dur=0.8, lo=200, hi=1800); add(A["oldone"], "ting", -9, 7, f=2600.0); add(A["byeye"] - 0.05, "blip", -11, 2, f=440.0); add(A["bad"] - 0.05, "buzz", -13, 1, dur=0.5); add(A["bad"] - 0.05, "thud", -6, 10)
    for k in range(18): add(A["n84"] - 0.08 + 0.70 * k / 18, "tick", -9 + 0.25 * k, 4 + k % 3)
    add(A["n90"] - 0.05, "thud", -3, 11); add(A["n90"], "whoomp", -8, 8)
    add(S["thread"], "whoosh", -9, 9, dur=0.8, lo=200, hi=2600); add(A["thin"], "ting", -8, 8, f=2400.0); add(A["threads"] + 0.05, "scrape", -5, 1, dur=0.7); add(A["grip"] - 0.25, "slide", -3, 3, dur=0.6); add(A["grip"] + 0.12, "ting", -3, 9, f=2300.0)
    # ---- down, alive, and back in the seat
    out(S["landing"], S["again"], -8, 10); add(A["landed"] - 0.15, "tyres", 1, 1); add(A["still1"], "whoosh", -8, 10, dur=1.0, lo=100, hi=1600); add(A["outside2"], "flutter", -11, 4, dur=0.9)
    add(S["again"], "cabin", -5, 3, dur=round(S["last"] - S["again"], 3)); add(S["again"], "tick", -11, 4); add(A["flying"] - 0.05, "chime", -10, 3, f0=698.5); add(A["five"] - 0.35, "blip", -12, 3, f=880.0); add(S["last"] - 0.45, "whoosh", -3, 11, dur=0.8, lo=100, hi=3000); add(A["hear"] - 0.2, "whoosh", -8, 12, dur=1.2, lo=80, hi=1500)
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
