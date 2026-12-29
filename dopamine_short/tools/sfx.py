"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them (the dopamine Short).

Everything is placed on the measured word times (renders/cache/scene.json "anchors") and on the cut list ("shots"). One idea runs through it: a clock's tick, which
races when time flies and nearly stops when it drags; blue light rises in pitch, crimson light falls.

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


def glass(seed=1, f=523.25, dur=2.4):
    """A soft glassy tone (the molecule appears)."""
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * m * t + m) * np.exp(-t / (0.9 / m)) / m for m in (1, 2.01, 3.03, 4.2))
    return _fade(_norm(x * np.minimum(1, t / 0.03), 0.35))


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


def thud(seed=1):
    """The 10 kg block landing: a heavy soft thump that jiggles."""
    r = np.random.default_rng(seed)
    n, t = _t(1.0)
    body = np.sin(_glide(110, 48, t, 0.05)) * _env(t, 0.002, 0.25)
    jig = np.sin(2 * np.pi * 120 * t + 3 * np.sin(2 * np.pi * 11 * t)) * _env(t, 0.02, 0.15) * 0.35
    slap = _bp(r.normal(0, 1, n), 200, 1500) * _env(t, 0.001, 0.03) * 0.8
    return _fade(_norm(body + jig + slap, 0.6))


def slosh(seed=1, dur=1.4):
    """Turning to water: a soft slosh."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _lp(r.normal(0, 1, n), 900)
    wob = 0.5 + 0.5 * np.sin(2 * np.pi * (3 + 2 * t) * t)
    gl = np.sin(_glide(300, 700, t, 0.4)) * 0.2 * np.exp(-t / 0.5)
    env = np.minimum(1, t / 0.12) * np.exp(-t / 0.6)
    return _fade(_norm((x * wob + gl) * env, 0.45))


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


def tone(seed=1, f=440.0, dur=0.6):
    n, t = _t(dur)
    x = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * _env(t, 0.003, 0.2)
    return _fade(_norm(x, 0.35))


def _formant_voice(r, n, f0, formants, rate, jitter=0.03):
    t = np.arange(n) / SR
    f = f0 * (1 + jitter * np.sin(2 * np.pi * r.uniform(3, 6) * t + r.uniform(0, 6)))
    ph = np.cumsum(f) / SR
    src = 2 * (ph % 1) - 1                                   # a sawtooth glottal source
    x = np.zeros(n)
    for fc, bw, g in formants:
        x += _bp(src, fc - bw / 2, fc + bw / 2) * g
    return x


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


def lampon(seed=1, f=110.0):
    """An oil lamp catching: a soft breathy 'fff' that blooms into a warm low hum."""
    r = np.random.default_rng(seed)
    n, t = _t(0.9)
    breath = _bp(r.normal(0, 1, n), 900, 5000) * np.minimum(1, t / 0.05) * np.exp(-t / 0.12) * 0.5
    bloom = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.01 * t)) * np.minimum(1, t / 0.08) * np.exp(-t / 0.35)
    flick = _bp(r.normal(0, 1, n), 200, 900) * np.exp(-t / 0.3) * 0.3
    return _fade(_norm(breath + bloom * 0.6 + flick, 0.4))


# ---------------------------------------------------------------- made for this Short
def _ring(freqs, decs, gains, n, r):
    t = np.arange(n) / SR; x = np.zeros(n)
    for f, d, g in zip(freqs, decs, gains): x += g * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d)
    return x


def toggle(seed=1, up=1.0):
    """A heavy steel toggle switch: the spring gives, the lever slaps over, the plate answers."""
    r = np.random.default_rng(seed); n = int(.45 * SR); x = np.zeros(n)
    for t0, g, k in ((0., .35, 1.25), (.016, 1., 1.), (.047, .28, .9)):
        i = int(t0 * SR); m = n - i; q = _hp(r.normal(0, 1, m), 900) * np.exp(-np.arange(m) / SR / .0035) * .8; q += _ring(np.array([1720, 2890, 4310, 6120]) * k * (1.06 if up > .5 else .92), [.035, .024, .016, .010], [.7, .55, .4, .25], m, r); x[i:] += g * q
    t = np.arange(n) / SR; x += 1.1 * np.sin(2 * np.pi * np.cumsum(118 + 90 * np.exp(-t / .012)) / SR) * np.exp(-t / .055); return _norm(_fade(x, .05), .8)


def tock(seed=1, k=1.0, dur=.16):
    """One tick of a wall clock; k < 1 slower and deeper."""
    r = np.random.default_rng(seed); n = int(dur / k * SR); t = np.arange(n) / SR
    x = _ring(np.array([2350, 3720, 5480]) * k * (1 if seed % 2 else .84), np.array([.010, .007, .004]) / k, [.8, .5, .35], n, r) + _bp(r.normal(0, 1, n), 1500 * k, 7000 * k) * np.exp(-t / (.0025 / k)) * .5 + .5 * np.sin(2 * np.pi * 310 * k * t) * np.exp(-t / (.014 / k)); return _norm(_fade(x, .02), .6)


def race(seed=1, dur=1.4, r0=6.0, r1=26.0):
    """The clock runs away: ticks that come faster and faster over a rush of air."""
    r = np.random.default_rng(seed); n = int(dur * SR); x = np.zeros(n); t = 0.; i = 0
    while t < dur - .05:
        u = t / dur; q = tock(i % 2 + 1, 1.0 + .35 * u, .06) * (.55 + .45 * np.sin(np.pi * u) ** .5); a = int(t * SR); m = min(len(q), n - a); x[a:a + m] += q[:m]; t += 1 / (r0 + (r1 - r0) * u ** 1.3); i += 1
    tt = np.arange(n) / SR; return _norm(_fade(x + .22 * _bp(r.normal(0, 1, n), 400, 3200) * np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 2, .05), .6)


def halt(seed=1, dur=1.6):
    """Everything slows down and stands still: a pitch that sinks away and a hollow air behind it."""
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; f = 46 + 260 * np.exp(-t / .22); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .55) + .35 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR) * np.exp(-t / .3); return _norm(_fade(x + .5 * _bp(r.normal(0, 1, n), 180, 900) * np.exp(-t / .5) * np.minimum(1, t / .05), .3), .7)


def sniffs(seed=1, dur=1.6, rate=9.0):
    """A mouse sniffing."""
    r = np.random.default_rng(seed); n = int(dur * SR); x = np.zeros(n); t = .02
    while t < dur - .08:
        m = int(r.uniform(.035, .055) * SR); q = _bp(r.normal(0, 1, m), 3200, 9000) * np.sin(np.pi * np.arange(m) / m) ** 1.5 * r.uniform(.5, 1); a = int(t * SR); x[a:a + m] += q[:n - a]; t += 1 / rate * r.uniform(.8, 1.2)
    return _norm(x, .4)


def snapin(seed=1, f=880.0):
    """An atom that clicks into its place."""
    r = np.random.default_rng(seed); n = int(.32 * SR); t = np.arange(n) / SR; return _norm(_fade(_ring([f, f * 2.76, f * 5.4], [.075, .03, .012], [1, .35, .2], n, r) + _hp(r.normal(0, 1, n), 2500) * np.exp(-t / .0018) * .5, .04), .5)


def slice_(seed=1, dur=1.8):
    """A level that sinks through soft matter: a wet, dark hiss that comes down."""
    r = np.random.default_rng(seed); n = int(dur * SR); u = np.arange(n) / n; a = _bp(r.normal(0, 1, n), 300, 1100); b = _bp(r.normal(0, 1, n), 1500, 5200); w = np.sin(np.pi * np.clip(u, 0, 1)) ** .8; x = (a * (.4 + u) + b * .55 * (1 - u) ** 1.2) * w * (1 + .35 * _lp(r.normal(0, 1, n), 14) * 30); return _norm(_fade(x, .1), .5)


def sprout(seed=1, dur=2.4):
    """Thousands of small branches growing: a thickening patter of tiny wooden and glassy clicks that climbs."""
    r = np.random.default_rng(seed); n = int(dur * SR); x = np.zeros(n)
    for _ in range(620):
        u = r.random() ** .62; a = int(u * (n - 2400)); m = 2200; f = 500 * 2 ** (u * 2.6 + r.uniform(-.4, .4)); q = np.sin(2 * np.pi * f * np.arange(m) / SR) * np.exp(-np.arange(m) / SR / r.uniform(.004, .014)); x[a:a + m] += q * r.uniform(.15, .8) * (.4 + .6 * u)
    return _norm(_fade(x, .1), .5)


def beep(seed=1, f=1480.0, dur=.12):
    """A clean test tone from a small loudspeaker, with the box round it."""
    n = int((dur + .35) * SR); t = np.arange(n) / SR; g = np.minimum(1, t / .004) * np.minimum(1, np.maximum(0, (dur - t) / .008)); x = (np.sin(2 * np.pi * f * t) + .12 * np.sin(4 * np.pi * f * t)) * g; y = x.copy()
    for d, k in ((.011, .30), (.019, .22), (.031, .15), (.047, .09)): i = int(d * SR); y[i:] += k * x[:-i]
    return _norm(_bp(y, 300, 7000), .5)


def lightup(seed=1, dur=1.2, up=1.0):
    """Light in a glass fibre. up = 1: it swells and brightens; up = 0: it sinks and closes."""
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; u = t / dur; f = (150 * 2 ** (1.9 * (1 - np.exp(-t / .10)))) if up > .5 else (420 * 2 ** (-2.2 * (1 - np.exp(-t / .28)))); ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(ph * k) / k for k in (1, 2, 3, 5)) * .6 + (.5 if up > .5 else .2) * _bp(r.normal(0, 1, n), 2500, 8000) * np.exp(-t / .12); return _norm(_fade(_lp(x, 5200 if up > .5 else 1500) * np.minimum(1, t / .008) * np.exp(-t / (dur * .38)), .1), .6)


def firing(seed=1, dur=1.4, rate=17.0):
    """Nerve cells firing: soft dry pops that come in bursts."""
    r = np.random.default_rng(seed); n = int(dur * SR); x = np.zeros(n); t = 0.
    while t < dur - .03:
        m = 1300; k = np.arange(m) / SR; q = np.sin(2 * np.pi * r.uniform(420, 620) * k) * np.exp(-k / .0045) + .4 * r.normal(0, 1, m) * np.exp(-k / .0012); a = int(t * SR); x[a:a + m] += q[:n - a] * r.uniform(.5, 1); t += r.exponential(1 / rate) + .012
    return _norm(x, .5)


def spring(seed=1, dur=.7, up=1.0):
    """A coil spring that is pressed together (up) or pulled apart (down): a row of small metal ticks and a bending ring."""
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; f = 240 * 2 ** ((1.0 if up > .5 else -1.0) * np.clip(t / (dur * .6), 0, 1)); ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sin(ph) + .6 * np.sin(2.76 * ph) + .4 * np.sin(5.4 * ph)) * np.minimum(1, t / .03) * np.exp(-t / (dur * .5)) * .5
    for i in range(9): a = int((i + .5) / 11 * dur * .75 * SR); m = 900; x[a:a + m] += _ring([3100 + 160 * i * (1 if up > .5 else -1), 5200], [.006, .003], [.5, .3], m, r)[:n - a]
    return _norm(_fade(x, .1), .5)


def bedside(seed=1, dur=6.0, gap=.92):
    """An operating room: a low machine breath and a quiet, regular monitor tone."""
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; x = .16 * _lp(r.normal(0, 1, n), 260) * 6 * (.7 + .3 * np.sin(2 * np.pi * t / 3.2)); k = .2
    while k < dur - .2: a = int(k * SR); m = int(.10 * SR); q = np.sin(2 * np.pi * 980 * np.arange(m) / SR) * np.sin(np.pi * np.arange(m) / m) ** .6; x[a:a + m] += q[:n - a] * .55; k += gap
    return _norm(_fade(x, .25) * np.minimum(1, t / .15), .4)


SOUNDS = {name: fn for name, fn in globals().items() if callable(fn) and not name.startswith("_") and name not in
          ("butter", "sosfilt", "render_track", "cue_sheet", "Path")}


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; S = {n: t for n, t in d["shots"]["cuts"]}; C = []; add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw]); L = D - S["last"]
    # ---- the loop's own clock: a tick every second of u, in the hook and in the last shot (u = t - D there)
    for u in range(-3, 3):
        t = u if u >= 0 else D + u
        if (u >= 0 and t < A["up"] - .3) or (u < 0 and t > S["last"]): add(t, "tock", -10, 1 + u % 2)
    # ---- the hook: up, and time flies; down, and it nearly stops
    add(0.15, "whoosh", -17, 1, dur=2.3, lo=140, hi=1500)
    add(A["flick1"] + .06, "toggle", -1, 1, up=1.0); add(A["flick1"] + .08, "lightup", -8, 1, dur=1.0, up=1.0)
    add(S["flies"] - .05, "race", -5, 1, dur=S["down"] - S["flies"] + .05); add(S["flies"] - .15, "whoosh", -10, 2, dur=1.3, lo=300, hi=4200)
    add(A["down"] - .04, "toggle", -1, 2, up=0.0); add(A["down"] - .02, "lightup", -8, 2, dur=1.1, up=0.0)
    add(S["stops"] - .10, "splash", -10, 3, big=.35); add(S["stops"] + .02, "halt", -6, 1, dur=1.9); add(S["stops"] + 1.10, "tock", -8, 2, k=.42)
    # ---- mouse, molecule
    add(S["mouse"] + .05, "sniffs", -11, 1, dur=S["molecule"] - S["mouse"] - .1); add(S["molecule"] - .15, "whoosh", -15, 3, dur=.6)
    penta = [523.25, 587.33, 698.46, 783.99, 880.0]
    for i in range(20): add(A["chemical"] + 1.18 * i / 20, "snapin", -13 + 3 * i / 20, i, f=penta[i % 5] * (1 + i // 5 * .5))
    add(A["dopamine"] - .05, "chime", -11, 1, f0=1046.5)
    # ---- senses, brain
    add(A["light"] - .14, "lightup", -15, 3, dur=.7, up=1.0)
    for k in range(3): add(A["sound"] - .55 + .28 * k, "glass", -20 + k, k, f=[587.33, 698.46, 880.0][k], dur=1.2)
    add(S["noorgan"] + .05, "tock", -13, 1); add(S["noorgan"] + 1.05, "tock", -13, 2); add(S["brain"] - .10, "whoosh", -14, 4, dur=1.0, lo=120, hi=1200)
    # ---- the slow minute and the short one
    v0 = S["wait"]
    for k in range(4):
        t = v0 + (k / .22)
        if t < S["laugh"] - .1: add(t + .04, "tock", -7, 1 + k % 2, k=.55)
    add(S["wait"], "hum", -27, 1, dur=S["laugh"] - S["wait"]); add(A["minute"] - .1, "exhale", -19, 1, dur=1.3)
    add(S["laugh"] - .02, "race", -9, 2, dur=S["inside"] - S["laugh"], r0=9, r1=20); add(S["laugh"], "murmur", -17, 1, dur=S["inside"] - S["laugh"]); add(A["laugh"] - .1, "clink", -13, 1); add(S["laugh"], "crackle", -20, 1, dur=2.1)
    # ---- down through the brain
    add(S["inside"] + .05, "slice_", -8, 1, dur=S["patches"] - S["inside"] + .15); add(S["patches"] - .1, "whoosh", -13, 5, dur=2.0, lo=90, hi=700); add(A["black"] - .10, "boom", -11, 1)
    add(S["cell"] - .1, "whoosh", -14, 6, dur=.8, lo=200, hi=1800); add(A["make"], "firing", -17, 1, dur=1.0, rate=11.0); add(A["branches"], "sprout", -7, 1, dur=A["million"] - A["branches"] + .5); add(A["million"] + .05, "chime", -11, 2, f0=783.99); add(A["million"], "shimmer", -18, 1, dur=1.4)
    # ---- the test
    for k in (.02, .50): add(A["twobeeps"] + k, "beep", -5, 1)
    add(S["box"] + .1, "sniffs", -19, 2, dur=1.4, rate=8.0); add(A["short"] - .30, "whoosh", -20, 7, dur=.4); add(A["short"] - .08, "snapin", -10, 30, f=880.0); add(A["long"] - .20, "whoosh", -20, 8, dur=.4); add(A["long"] + .06, "snapin", -10, 31, f=587.33)
    add(A["obey"] - .1, "lightup", -9, 4, dur=1.1, up=1.0)
    # ---- blue: on; the gap shrinks
    add(A["flash"], "toggle", -5, 3, up=1.0); add(A["flash"] + .02, "lightup", -6, 5, dur=1.4, up=1.0); add(A["flash"] + .15, "firing", -9, 2, dur=S["gapS"] - A["flash"] - .1, rate=34.0)
    for k in (.04, .50): add(A["samegap"] + k, "beep", -5, 1)
    add(A["shorter"] - .28, "spring", -5, 1, dur=.7, up=1.0); add(A["flown"] - .1, "race", -13, 3, dur=.95, r0=12, r1=26)
    # ---- crimson: off; the gap stretches
    add(S["quiet"] + .14, "toggle", -5, 4, up=0.0); add(S["quiet"] + .16, "lightup", -6, 6, dur=1.5, up=0.0); add(S["quiet"], "firing", -13, 3, dur=.55, rate=16.0)
    for k in (.04, .50): add(A["thatgap"] + k, "beep", -5, 1)
    add(A["longer"] - .28, "spring", -5, 2, dur=.9, up=0.0); add(A["dragging"] - .02, "halt", -12, 2, dur=1.5); add(A["dragging"] + .1, "tock", -9, 1, k=.42); add(A["dragging"] + 1.3, "tock", -10, 2, k=.42)
    # ---- the patient
    add(S["theatre"] - .05, "bedside", -14, 1, dur=S["cake"] - S["theatre"] + .1); add(A["surge"] - .12, "rise", -11, 1, dur=.8); add(A["surge"] + .02, "chime", -13, 3, f0=1174.66); add(A["hshorter"] - .28, "spring", -11, 3, dur=.6, up=1.0)
    # ---- the good evening
    add(S["cake"] - .05, "whoosh", -13, 9, dur=1.0, lo=200, hi=1600); add(S["cake"], "crackle", -17, 2, dur=S["smile"] - S["cake"]); add(A["jumps"], "firing", -17, 4, dur=1.0, rate=26.0); add(A["better"], "chime", -10, 4, f0=880.0); add(A["better"] - .1, "shimmer", -17, 2, dur=1.8)
    add(S["evening"], "murmur", -18, 2, dur=1.6); add(S["evening"] + .1, "race", -9, 4, dur=A["toosoon"] - S["evening"] + .1, r0=8, r1=24); add(A["toosoon"], "outdoors", -21, 1, dur=S["smile"] - A["toosoon"] + .3)
    # ---- and round to the start
    for k in range(3): add(S["smile"] + .15 + k, "tock", -12, 1 + k % 2)
    add(A["blame"] - .02, "tock", -9, 2); add(S["last"] - .05, "whoosh", -13, 10, dur=1.3, lo=120, hi=1500); add(S["last"] + .55, "slice_", -13, 2, dur=1.3); add(A["inside"] - .1, "shimmer", -20, 3, dur=1.4)
    # the quiet shots, brought up so that something is heard in every one (measured with tools/mixcheck.py)
    LIFT = dict(mouse=9, eye=7, ear=7, noorgan=9, brain=8, wait=6, cell=8, tree=3, choose=7, theatre=7, surge=4, cake=4, evening=4, smile=9, last=3, laugh=2, molecule=2)
    for c in C: c[2] += LIFT.get(next((n for n, t in reversed(d["shots"]["cuts"]) if t - .16 <= c[0]), ""), 0)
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
