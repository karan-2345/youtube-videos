"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them.

Everything is placed on the measured word times (renders/cache/scene.json "anchors") and on the cut list ("shots").
The GPU Short: the card's fans whirr in the studio, the chip hums, events land on their words (the dive into the fan,
the CUDA hit, the pixel flash, the CPU scanning vs the GPU filling, the maths bouncing off the force field, the
disguise, typing, the thread rain, marching squads, the bedroom PC, the data centre powering on, the count, the CTA).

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


# ---------------------------------------------------------------- the GPU Short's own effects
def _crush(x, bits=6, hold=6):
    """bit-crush and sample-and-hold: the digital grit"""
    q = 2 ** (bits - 1)
    y = np.round(x * q) / q
    idx = (np.arange(len(y)) // hold) * hold
    return y[idx]


def fan(seed=1, dur=6.0, rate=11.7, level=1.0):
    """GPU fans: soft air with the blade-pass flutter and a faint motor tone."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    air = _bp(r.normal(0, 1, n), 250, 3800) * (0.75 + 0.25 * np.sin(2 * np.pi * rate * t))
    motor = 0.08 * np.sin(2 * np.pi * 2 * rate * 9 * t) + 0.05 * np.sin(2 * np.pi * 47 * t)
    env = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.4)
    return _norm((air + motor) * env, 0.3 * level)


def dive(seed=1, dur=1.3):
    """Into the fan: a rising, narrowing whoosh with blade chops, ending in a digital snap."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = r.normal(0, 1, n)
    out = np.zeros(n)
    k = 12
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k
        c = 300 + 5200 * (i / k) ** 1.6
        out[a:b] = _bp(x, c * 0.6, min(c * 1.5, SR / 2 - 200))[a:b]
    chop = 0.65 + 0.35 * np.sign(np.sin(2 * np.pi * np.cumsum(14 + 60 * (t / dur) ** 2) / SR))
    env = (t / dur) ** 1.8
    return _fade(_norm(out * chop * env, 0.5), 0.005)


def hit(seed=1, f0=95.0):
    """A big cinematic hit: sub drop, a bright transient and a digital crackle tail."""
    r = np.random.default_rng(seed)
    n, t = _t(2.4)
    sub = np.sin(_glide(f0, 34, t, 0.18)) * _env(t, 0.002, 0.7)
    snap = _bp(r.normal(0, 1, n), 1500, 9000) * _env(t, 0.0005, 0.03)
    tail = _crush(_bp(r.normal(0, 1, n), 800, 6000), 5, 9) * _env(t, 0.01, 0.35) * 0.25
    return _fade(_norm(sub + 0.8 * snap + tail, 0.65))


def glitch(seed=1, dur=0.45):
    """A digital stutter: chopped tones and noise bursts."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    i = 0
    while i < n:
        m = int(r.uniform(0.012, 0.05) * SR)
        f = r.choice([220, 330, 440, 660, 880, 1320, 1760])
        seg = np.arange(min(m, n - i)) / SR
        kind = r.random()
        if kind < 0.45:
            s = np.sign(np.sin(2 * np.pi * f * seg))
        elif kind < 0.8:
            s = r.normal(0, 1, len(seg))
        else:
            s = np.zeros(len(seg))
        out[i:i + len(seg)] = s * r.uniform(0.3, 1)
        i += len(seg)
    out = _bp(_crush(out, 4, 4), 200, 8000)
    return _fade(_norm(out * np.exp(-t / (dur * 0.7)), 0.4))


def riser(seed=1, dur=1.0, f0=200.0, f1=1600.0):
    """A synth riser (saw sweep through a filter)."""
    n, t = _t(dur)
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    saw = sum(np.sin(k * ph) / k for k in range(1, 9))
    env = (t / dur) ** 1.5
    return _fade(_norm(_lp(saw, 4000) * env, 0.35), 0.01)


def zap(seed=1, f=1800.0):
    """A short electric zap (a digit hitting the force field)."""
    r = np.random.default_rng(seed)
    n, t = _t(0.16)
    x = np.sign(np.sin(_glide(f * r.uniform(0.8, 1.25), f * 0.3, t, 0.04))) * 0.5 + _bp(r.normal(0, 1, n), 2000, 8000)
    return _fade(_norm(x * _env(t, 0.0005, 0.04), 0.3))


def rain(seed=1, dur=2.5, count=140):
    """Digits pattering: many tiny bright plinks."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.06 * SR)
    for _ in range(count):
        i = int(r.uniform(0, n - m))
        f = r.choice([1568, 1760, 2093, 2349, 2637, 3136])
        tt = np.arange(m) / SR
        out[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.012) * r.uniform(0.2, 1)
    return _fade(_norm(out * np.minimum(1, t / 0.3), 0.3))


def deny(seed=1):
    """Access denied: a two-tone buzzer."""
    n, t = _t(0.55)
    x = np.zeros(n)
    for k, (a, b) in enumerate(((0, 0.22), (0.27, 0.5))):
        m = (t >= a) & (t < b)
        x[m] = np.sign(np.sin(2 * np.pi * (155 if k == 0 else 130) * t[m])) + 0.5 * np.sign(np.sin(2 * np.pi * 311 * t[m]))
    x = _lp(x, 2500) * np.minimum(1, (0.55 - t) / 0.03)
    return _fade(_norm(x, 0.35))


def boing(seed=1):
    """A cartoon spring: the fake nose and moustache landing."""
    n, t = _t(0.7)
    f = 260 + 90 * np.sin(2 * np.pi * 14 * t) * np.exp(-t / 0.25)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(t, 0.002, 0.25)
    return _fade(_norm(x + 0.3 * np.sin(2 * np.pi * np.cumsum(2 * f) / SR) * _env(t, 0.002, 0.12), 0.4))


def ding(seed=1, f=1318.5):
    """A bright two-note success chime."""
    n, t = _t(1.6)
    x = np.zeros(n)
    for k, ff in enumerate((f, f * 1.335)):
        d = int(k * 0.09 * SR)
        tt = t[: n - d]
        x[d:] += (np.sin(2 * np.pi * ff * tt) + 0.25 * np.sin(2 * np.pi * ff * 2.76 * tt) * np.exp(-tt / 0.1)) * _env(tt, 0.002, 0.5)
    return _fade(_norm(x, 0.35))


def keys(seed=1, dur=2.0, rate=13.0):
    """Typing: key clicks with a little thock, at about rate keys a second."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.035 * SR)
    tt = np.arange(m) / SR
    k = 0.0
    while True:
        k += r.uniform(0.5, 1.5) / rate
        i = int(k * SR)
        if i + m >= n:
            break
        cl = _bp(r.normal(0, 1, m), 2500, 9000) * np.exp(-tt / 0.003)
        th = np.sin(2 * np.pi * r.uniform(180, 260) * tt) * np.exp(-tt / 0.012) * 0.5
        out[i:i + m] += (cl + th) * r.uniform(0.5, 1)
    return _fade(_norm(out, 0.35))


def stomp(seed=1):
    """A whole army stepping at once: a tight low thump with a crisp edge."""
    r = np.random.default_rng(seed)
    n, t = _t(0.35)
    x = np.sin(_glide(120, 50, t, 0.03)) * _env(t, 0.001, 0.08) + _bp(r.normal(0, 1, n), 1200, 6000) * _env(t, 0.0005, 0.012) * 0.6
    return _fade(_norm(x, 0.5))


def clunk(seed=1):
    """A rack powering on: a relay clack and a rising hum."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    clack = _bp(r.normal(0, 1, n), 1000, 5000) * _env(t, 0.0005, 0.01)
    hum_ = (np.sin(2 * np.pi * 100 * t) + 0.4 * np.sin(2 * np.pi * 300 * t)) * np.minimum(1, t / 0.15) * np.exp(-t / 0.3) * 0.25
    return _fade(_norm(clack + hum_, 0.4))


def counter(seed=1, dur=2.6):
    """A counter rolling up: ticks that speed up, then a stop."""
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.02 * SR)
    tt = np.arange(m) / SR
    k = 0.0
    while True:
        u = k / dur
        k += 0.11 * (1 - 0.8 * np.sin(np.pi * min(u, 1)))
        i = int(k * SR)
        if i + m >= n:
            break
        out[i:i + m] += np.sin(2 * np.pi * (1800 + 1400 * u) * tt) * np.exp(-tt / 0.004)
    return _fade(_norm(out, 0.3))


def clock(seed=1, dur=1.5, rate=4.0):
    """A ticking clock."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    out = np.zeros(n)
    m = int(0.03 * SR)
    for k in range(int(dur * rate)):
        i = int(k / rate * SR)
        if i + m >= n:
            break
        out[i:i + m] += _bp(r.normal(0, 1, m), 2500 if k % 2 else 1800, 7000) * np.exp(-np.arange(m) / (0.003 * SR))
    return _fade(_norm(out, 0.3))


def space(seed=1, dur=5.0):
    """Orbit: a slow airy drone."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _lp(r.normal(0, 1, n), 500) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.3 * t))
    x += 0.2 * (np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 82.4 * t))
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return _norm(x * env, 0.3)


def hum2(seed=1, dur=4.0):
    """A computer under load at night: fan hiss and a faint coil whine."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 200, 2500) + 0.05 * np.sin(2 * np.pi * 7200 * t) + 0.15 * np.sin(2 * np.pi * 120 * t)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.3)
    return _norm(x * env, 0.25)


def tape(seed=1, dur=0.5):
    """A time jump: a quick tape rewind chirp."""
    n, t = _t(dur)
    f = 300 + 2400 * (t / dur) ** 2
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 37 * t))
    return _fade(_norm(_bp(x, 200, 6000) * np.sin(np.pi * t / dur), 0.3))


def stamp(seed=1):
    """A rubber stamp slammed down."""
    r = np.random.default_rng(seed)
    n, t = _t(0.6)
    x = np.sin(_glide(140, 60, t, 0.03)) * _env(t, 0.001, 0.12) + _bp(r.normal(0, 1, n), 400, 3000) * _env(t, 0.0005, 0.03)
    return _fade(_norm(x, 0.55))


def whoosh2(seed=1, dur=0.6):
    """A short bright transition whoosh."""
    return whoosh(seed, dur, 400, 5000)


SOUNDS = {name: fn for name, fn in globals().items() if callable(fn) and not name.startswith("_") and name not in
          ("butter", "sosfilt", "render_track", "cue_sheet", "Path")}


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text())
    A, D = d["anchors"], d["duration"]
    cuts = {n: t for n, t in d["shots"]["cuts"]}
    names = [n for n, _ in d["shots"]["cuts"]]
    end_of = {n: (d["shots"]["cuts"][i + 1][1] if i + 1 < len(names) else D) for i, n in enumerate(names)}
    C = []
    add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    span = lambda a, b: max(0.5, end_of[b] - cuts[a])
    # ---- beds: the fans in the studio (the outro runs straight into the hook across the loop)
    add(0.0, "fan", -8, 1, dur=cuts["die"] + 0.3)
    add(cuts["whyq"], "fan", -10, 2, dur=span("whyq", "pixels") + 0.2)
    add(cuts["numbers"], "fan", -12, 3, dur=span("numbers", "solve") + 0.2)
    add(A["solved"] - 0.4, "fan", -4, 4, dur=2.2, rate=30.0)
    add(cuts["big"], "fan", -9, 5, dur=span("big", "big") + 0.2)
    add(cuts["outro"] - 0.2, "fan", -8, 6, dur=D - cuts["outro"] + 0.6)
    # the chip hums (inside the die), the bedroom PC, space
    for s in ("die", "code", "kern", "warps", "count"):
        add(cuts[s], "hum", -16, 2, dur=end_of[s] - cuts[s] + 0.15)
    add(cuts["bedroom"], "hum2", -11, 1, dur=span("bedroom", "scores") + 0.1)
    add(cuts["earth"], "space", -6, 1, dur=end_of["earth"] - cuts["earth"] + 0.4)
    # ---- the hook: text slam, the dive into the fan, the CUDA hit
    add(A["video"] - 0.02, "hit", -7, 1, f0=110)
    add(cuts["die"] - 1.25, "dive", -2, 1, dur=1.3)
    add(cuts["die"], "glitch", -6, 1)
    add(A["aibrains"] - 0.05, "shimmer", -8, 1, dur=1.2)
    add(A["called"] - 0.1, "riser", -9, 1, dur=A["cuda0"] - A["called"] + 0.1)
    add(A["cuda0"], "hit", -2, 2)
    # ---- why a game chip: the question lands, the flight to the wall
    add(cuts["whyq"], "whoosh2", -6, 1)
    add(A["gamechip"], "pop", -4, 1)
    add(cuts["pixels"] - 0.1, "whoosh", -5, 3, dur=1.4, lo=300, hi=3200)
    add(A["millions"] - 0.05, "counter", -10, 1, dur=A["pixels"] - A["millions"] + 0.45)
    add(A["same"] - 0.1, "riser", -10, 2, dur=0.5, f0=600, f1=2400)
    add(A["calc"] - 0.05, "shimmer", -6, 2, dur=1.0, lo=2000, hi=8000)
    # ---- the race: the CPU scans, the GPU fills at once
    add(cuts["race"], "glitch", -9, 2, dur=0.3)
    add(cuts["race"] + 0.1, "click", -14, 3, dur=end_of["race"] - cuts["race"] - 0.1, count=int((end_of["race"] - cuts["race"]) * 16))
    add(A["few"] - 0.05, "pop", -6, 2)
    add(A["thousands"] - 0.05, "pop", -6, 3)
    add(A["tiny"] - 0.1, "riser", -10, 3, dur=0.5, f0=300, f1=1800)
    add(A["tiny"] + 0.35, "hit", -6, 3, f0=80)
    add(A["tiny"] + 0.35, "shimmer", -8, 3, dur=1.4)
    # ---- the hack: digits rain onto the force field and bounce, the buzzer, the disguise, solved
    add(A["wanted"] - 0.4, "rain", -8, 1, dur=A["disguising"] - A["wanted"] + 0.6)
    for k in range(10):
        add(A["power"] - 0.2 + k * 0.19, "zap", -14 - (k % 3) * 2, k + 1, f=1400 + 120 * k)
    add(A["badly"] - 0.05, "deny", -5, 1)
    add(A["disguising"] - 0.1, "swirl", -7, 1, dur=A["pictures"] - A["disguising"] + 0.1)
    add(A["pictures"] - 0.12, "boing", -4, 1)
    add(A["chip2"] - 0.4, "whoosh", -6, 4, dur=0.6, lo=500, hi=4000)
    add(A["solved"] - 0.03, "ding", -6, 1)
    add(A["thinking"] - 0.05, "pop", -5, 4)
    # ---- CUDA: 2007, the panel opens, typing, the cores answer
    add(cuts["code"] - 0.15, "whoosh2", -6, 2)
    add(A["y2007"] - 0.03, "hit", -8, 4, f0=80)
    add(A["released"] - 0.2, "riser", -10, 4, dur=0.3, f0=400, f1=2000)
    add(A["released"] + 0.05, "blip", -8, 1, f=880.0)
    add(A["programmers"] - 0.2, "keys", -8, 1, dur=A["plain_e"] - A["programmers"] + 0.1)
    add(A["talk"], "shimmer", -11, 4, dur=1.2)
    # ---- the kernel cloned into thousands of threads; warps marching
    add(A["kern"] - 0.05, "blip", -8, 2, f=660.0)
    add(A["runs2"] - 0.1, "riser", -9, 5, dur=0.4, f0=500, f1=3000)
    add(A["runs2"] + 0.2, "rain", -6, 2, dur=2.6, count=300)
    add(A["thousands2"], "shimmer", -8, 5, dur=1.6)
    s0 = cuts["warps"]
    k = 0
    while True:
        t0 = s0 + (k + 1) * 0.36
        if t0 >= end_of["warps"] - 0.05:
            break
        add(t0 - 0.01, "stomp", -6 if k % 2 == 0 else -9, 1 + k % 3)
        k += 1
    # ---- 2012: the time jump, the bedroom, the cards, the results
    add(cuts["bedroom"] - 0.25, "tape", -6, 1)
    add(A["y2012"] - 0.03, "hit", -9, 5, f0=70)
    add(A["twocards"] - 0.3, "whoosh", -9, 5, dur=0.8, lo=300, hi=2000)
    add(cuts["scores"] - 0.1, "whoosh2", -8, 3)
    add(A["crushed"] - 0.02, "stamp", -3, 1)
    add(A["photos"] - 0.1, "click", -12, 4, dur=0.6, count=6)
    # ---- the AI boom: racks power on down the aisle, then the hit
    for k in range(9):
        add(A["kicking"] + 0.05 + 0.75 * (k / 9) ** 0.7, "clunk", -8 - k * 0.6, k + 1)
    add(A["boom"] - 0.03, "boom", -2, 1)
    # ---- today: the card, the count, the Earth
    add(cuts["big"] - 0.1, "whoosh2", -6, 4)
    add(A["gcard"] - 0.02, "hit", -7, 6, f0=90)
    add(cuts["count"] - 0.05, "glitch", -9, 3, dur=0.3)
    add(A["n21760"] - 0.1, "counter", -7, 2, dur=A["cores3_e"] - A["n21760"] + 0.2)
    add(A["cores3_e"] + 0.05, "ding", -9, 2, f=1046.5)
    add(cuts["earth"] - 0.3, "whoosh", -5, 6, dur=1.0, lo=150, hi=1500)
    add(A["everyone"] - 0.05, "pop", -7, 5)
    add(A["onesum"], "click", -12, 5, dur=1.4, count=50)
    add(A["three"] - 0.4, "clock", -9, 1, dur=1.2)
    add(A["three"] - 0.02, "hit", -7, 7, f0=75)
    add(A["match"] - 0.4, "whoosh", -6, 7, dur=0.7, lo=400, hi=4500)
    add(A["onesec"] + 0.1, "ding", -9, 3)
    # ---- the outro: like, comment, share
    add(cuts["outro"] - 0.25, "whoosh", -6, 8, dur=0.9, lo=200, hi=2600)
    add(A["like"] - 0.05, "pop", -2, 6); add(A["like"] + 0.02, "ding", -12, 4, f=1568.0)
    add(A["comment"] - 0.05, "pop", -2, 7)
    add(A["send"] - 0.05, "pop", -2, 8)
    add(D - 0.6, "riser", -14, 6, dur=0.6, f0=150, f1=900)
    return C


def render_track(total_s: float) -> np.ndarray:
    """All cues; whatever rings past the end wraps round onto the start (the video loops)."""
    n = int(total_s * SR)
    out = np.zeros(n + 8 * SR, np.float32)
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
    out = out[:n]
    out[: min(n, len(tail))] += tail[:n]
    return out


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text())
    x = render_track(d["duration"])
    (ROOT / "audio").mkdir(exist_ok=True)
    sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}")
