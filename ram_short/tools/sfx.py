"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them (the ram pump).

Everything is placed on the measured word times (renders/cache/scene.json "anchors") and on the cut list ("shots").
Beds (the mountain stream, birds, water running in the pipe) follow the shots; every slam lands on the simulation's own
clock (scene.json "slams" for the hand-worked tap, the beat clock of scenes/3d/lib/sim.js once the pump runs by itself).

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


SOUNDS = {name: fn for name, fn in globals().items() if callable(fn) and not name.startswith("_") and name not in
          ("butter", "sosfilt", "render_track", "cue_sheet", "Path")}


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text())
    A, D, SL = d["anchors"], d["duration"], d["slams"]
    S = {n: t for n, t in d["shots"]["cuts"]}
    C = []
    add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])

    def selfbeat(ts, rate, db, i, water=True, open_=True):
        """one beat of the ram by itself, slamming at ts (beat clock: .62 slam, .80 done, .90 the water runs again)"""
        add(ts - 0.004, "clack", db, 1 + i % 5)
        add(ts + 0.01, "lift", db - 8, 1 + i % 3, dur=max(0.12, 0.18 / rate))
        if open_:
            add(ts + 0.315 / rate, "clunk", db - 12, 20 + i % 4)
        if water:
            add(ts - 0.70 / rate, "spill", db - 7, 1 + i % 4, dur=0.70 / rate)

    # ---- beds: the stream (the end runs on into the start: whatever passes D wraps round), birds, the wind on the hill
    add(S["spill"] - 0.2, "brook", -17, 1, dur=D - S["spill"] + S["level"] + 0.5, white=0.4)
    add(S["level"] - 0.2, "brook", -20, 2, dur=S["intake"] - S["level"] + 0.4, white=0.3)
    add(S["level"], "wind", -22, 1, dur=S["intake"] - S["level"])
    add(S["intake"] - 0.2, "brook", -8, 3, dur=S["race"] - S["intake"] + 0.4, white=1.0)
    add(S["race"] - 0.2, "brook", -19, 4, dur=S["pipes"] - S["race"] + 0.2, white=0.4)
    add(S["second"] - 0.1, "brook", -20, 5, dur=S["spill"] - S["second"] + 0.3, white=0.35)
    for t, b in ((0.4, 1), (S["level"] + 0.4, 2), (S["second"] + 0.2, 3), (S["domein"] + 0.1, 4), (S["fit"] + 0.4, 5), (S["spill"] + 1.0, 6)):
        add(t, "birds", -23, b, dur=3.4)
    # ---- the pump by itself, in the hook and from the spill to the end (one clock through the loop point)
    i, t = 0, 0.27
    while t < S["apart"]:
        selfbeat(t, 1.0, 1 if t < 2 else -2, i); t += 1.0; i += 1
    t, i = D + 0.27 - 1.0, 100
    while t > S["spill"] + 0.1:
        far = S["tenth"] <= t < S["two"]
        selfbeat(t, 1.0, -15 if far else -2, i, water=not far); t -= 1.0; i += 1
    # ---- the hook: up the mountain, the tank, then it comes apart
    add(1.18, "whoosh", -9, 1, dur=1.25, lo=160, hi=2600)
    for k in range(9):
        add(1.38 + 0.86 * (k / 8) ** 0.8, "tick", -13 + k * 0.4, 1 + k)
    add(1.95, "pour", -17, 1, dur=0.9)
    for k, w in enumerate(("motor", "fuel", "electricity")):
        add(A[w] - 0.26, "thud", -9, 1 + k)
    for k in range(9):
        add(5.80 + 0.07 * k, "clunk", -11 - (k % 3), 30 + k)
    add(5.70, "whoosh", -11, 2, dur=0.9)
    add(S["level"] - 0.62, "whoosh", -10, 3, dur=0.9, lo=180, hi=2400)
    # ---- problem 1: it will not climb past its start
    add(8.05, "rush", -12, 1, dur=2.3, lo=520, hi=240, cut=False)
    add(10.0, "slosh", -12, 1, dur=1.4)
    add(A["never"] - 0.1, "thud", -10, 5)
    for k in range(6):
        add(A["climbs1"] + 0.14 * k, "tick", -15, 12 + k)
    # ---- let it race, then slam it
    add(S["race"] - 0.1, "rush", -6, 2, dur=SL[0] - S["race"] + 0.09, lo=260, hi=1900)
    add(S["race"] - 0.15, "whoosh", -10, 4, dur=1.0)
    add(A["slam1"] - 0.05, "creak", -15, 1)
    add(SL[0] - 0.13, "whoosh", -10, 5, dur=0.22, lo=500, hi=4000)
    add(SL[0] - 0.005, "waterhammer", -1, 1)
    add(17.78, "roar", -13, 1, dur=2.0)                                     # the front running back up the pipe
    add(A["nowhere"] - 0.1, "thud", -9, 6)
    add(S["spike"], "rise", -12, 1, dur=0.75)
    add(A["shoots"] - 0.05, "gauge", -4, 1)
    add(A["shoots"], "groan", -13, 1, dur=0.9, f=58.0)
    add(A["bang1"] - 0.005, "pipeknock", -2, 1)
    add(A["oldpipes"] + 0.02, "pipeknock", -9, 2, count=4)
    # ---- the second pipe, and the throw
    add(23.42, "scrape", -20, 1, dur=0.45)
    add(24.41 - 0.005, "ironset", -3, 1)
    add(24.62, "rush", -9, 3, dur=SL[1] - 24.62, lo=260, hi=1300)
    add(SL[1] - 0.005, "waterhammer", -4, 2, dur=1.6)
    add(SL[1] + 0.03, "lift", -5, 4, dur=1.1)
    add(A["upwards"] - 0.05, "splash", -15, 1)
    add(27.42, "fallback", -3, 1)
    add(A["down1"] + 0.05, "slosh", -11, 2, dur=1.0)
    # ---- the one-way valve
    add(28.95, "clunk", -9, 50)
    add(29.86, "clink", -9, 1)
    add(30.22 - 0.01, "ironset", -5, 2)
    add(SL[2] - 0.005, "clack", 0, 7, size=1.5)
    add(SL[2] + 0.02, "lift", -7, 5, dur=0.6)
    add(A["shut2"], "clink", -4, 2); add(A["shut2"], "clack", -6, 8)
    for k, x in enumerate(SL[3:6]):
        add(x - 0.40, "rush", -12, 4 + k, dur=0.40, lo=300, hi=1300)
        add(x - 0.005, "clack", 0, 9 + k, size=1.4); add(x + 0.02, "lift", -6, 6 + k, dur=0.32); add(x + 0.31, "clink", -14, 3 + k)
        add(x + 0.2, "tone", -17, 1, f=(392.0, 493.88, 587.33)[k], dur=0.5)
    # ---- jerks at the top, then the dome
    for k, x in enumerate(SL[6:9]):
        add(x - 0.005, "clack", -6, 14 + k, size=1.4); add(x, "splash", -6 - k, 5 + k, big=0.7); add(x + 0.01, "creak", -16, 4 + k)
    add(37.95, "ironset", -8, 3)
    add(A["dome1"] - 0.62, "whoosh", -13, 6, dur=0.7, lo=120, hi=1200)
    add(A["dome1"] - 0.005, "ironset", 0, 4); add(A["dome1"] - 0.005, "boom", -13, 1)
    for k, x in enumerate(SL[9:12]):
        add(x - 0.33, "rush", -14, 8 + k, dur=0.33, lo=300, hi=1200)
        add(x - 0.005, "clack", -4 - k, 17 + k); add(x + 0.01, "squeeze", 0 - k, 1 + k)
    add(S["smooth"] - 0.1, "pour", -10, 2, dur=1.6)
    # ---- all day long at the tap
    add(S["allday"], "tlapse", -17, 1, dur=2.8, rate=5.0)
    for k, x in enumerate(SL[12:]):
        add(x - 0.28, "creak", -17, 10 + k); add(x - 0.27, "spill", -13, 5 + k % 3, dur=0.27); add(x - 0.005, "clack", -5, 20 + k)
    add(42.85, "crickets", -18, 1, dur=1.1)
    # ---- 1796
    add(S["balloon"] - 0.2, "whoosh", -11, 7, dur=1.1, lo=140, hi=1600)
    add(S["balloon"], "wind", -15, 2, dur=S["fit"] - S["balloon"])
    add(A["in1796"] - 0.08, "thud", -10, 8)
    add(A["balloon1"] - 0.25, "burner", -8, 1, dur=1.3); add(48.15, "burner", -11, 2, dur=0.9)
    # ---- the valve that the water shuts by itself
    add(49.06, "scrape", -20, 2, dur=0.35)
    add(49.67, "ironset", -5, 5); add(49.94, "clink", -8, 6)
    add(S["drag"] - 0.05, "rush", -8, 11, dur=51.50 - S["drag"] + 0.05, lo=240, hi=1700)
    add(50.45, "spill", -9, 9, dur=1.05)
    add(51.50 - 0.005, "clack", 3, 27, size=1.5); add(51.50 - 0.005, "waterhammer", -6, 3, dur=1.2)
    add(51.52, "lift", -8, 9, dur=0.7)
    add(A["drops1"] - 0.1, "exhale", -15, 1, dur=0.8)
    add(A["open1"] + 0.02, "clunk", -3, 70); add(A["open1"] + 0.09, "clunk", -11, 71)
    add(54.45, "spill", -11, 10, dur=0.45)
    # ---- the air goes, and a tiny hole brings it back
    for k in range(5):
        x = S["eaten"] + 0.6 * (k + 0.62)
        if x < S["hole"]:
            selfbeat(x, 1 / 0.6, -11, 40 + k, open_=False)
    add(A["carries"] - 0.2, "fizz", -13, 1, dur=1.9); add(S["eaten"] + 0.3, "bubbles", -11, 1, dur=2.6, count=34)
    add(S["hole"] - 0.12, "whoosh", -12, 8, dur=0.7)
    add(A["hole1"] - 0.03, "clink", -11, 9)
    for k, x in enumerate((59.18, 59.95, A["every2"] - 0.10)):
        add(x - 0.05, "sipair", 0 - 1.5 * k, 1 + k)
    add(60.832 - 0.005, "clack", -3, 31); add(60.87, "bubbles", -10, 2, dur=0.6, count=12); add(60.85, "lift", -9, 10, dur=0.4)
    # ---- the price of the climb
    for k in range(10):
        add(A["spills"] - 0.10 + 0.045 * k, "pop", -14, 1 + k)
    for k in (0, 3, 8, 1, 5, 9, 4, 2, 7):
        add(62.98 + 0.10 * k + 0.42, "drip", -10, 1 + k)
    add(S["tenth"] - 0.15, "whoosh", -10, 9, dur=1.0, lo=180, hi=2600)
    add(S["tenth"], "pour", -15, 3, dur=2.3)
    add(66.14, "blorp", -4, 1); add(66.14, "splash", -14, 9, big=0.4)
    add(S["two"] - 0.1, "dim", -11, 1, dur=0.8)
    add(A["two1"] - 0.02, "clink", -5, 11); add(A["two1"] + 0.16, "clunk", -4, 80)
    # ---- a hundred years
    add(S["years"] - 0.15, "whoosh", -12, 10, dur=0.9)
    add(68.95, "gale", -17, 1, dur=2.0, whistle=0.4)
    add(S["years"], "tlapse", -19, 2, dur=2.6, rate=4.0)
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
