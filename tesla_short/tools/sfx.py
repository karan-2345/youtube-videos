"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them.

Everything sits on the measured word times (renders/cache/scene.json "anchors"), the shot cuts and the clocks the scene
uses: the oscillator's stroke clock (the same formulas as machinePhase() in scenes/3d/Tesla.js), the two hammer hits,
the windows' break times, the swing's pushes, the bridge's rings. Sounds that run past the end wrap onto the start (and
cues before 0 come in from the end), so the loop is seamless.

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


def drip(seed=1):
    """A drop: the classic plip, a short tone that bends up."""
    r = np.random.default_rng(seed)
    n, t = _t(0.25)
    f0 = r.uniform(500, 800)
    x = np.sin(_glide(f0, f0 * 2.3, t, 0.018)) * _env(t, 0.001, 0.045)
    return _fade(_norm(x, 0.45))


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


def step(seed=1):
    """A soft footstep."""
    r = np.random.default_rng(seed)
    n, t = _t(0.25)
    body = np.sin(_glide(120, 60, t, 0.02)) * _env(t, 0.001, 0.05)
    scuff = _bp(r.normal(0, 1, n), 600, 3500) * _env(t, 0.001, 0.02) * 0.6
    return _fade(_norm(body + scuff, 0.4))



def _modes(t, parts, r):
    """sum of decaying sine modes: parts = [(f, amp, decay)]"""
    x = np.zeros_like(t)
    for f, a, d in parts:
        x += a * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) * np.exp(-t / d)
    return x


def _brown(r, n):
    x = np.cumsum(r.normal(0, 1, n))
    x -= np.convolve(x, np.ones(4801) / 4801, mode="same")       # remove the drift
    return x / (np.abs(x).max() + 1e-9)


# ---------------------------------------------------------------- the tank
def groan(seed=1, dur=2.6):
    """Steel under strain: low inharmonic plate modes that bend in pitch, driven by stick-slip friction."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    drift = 1 + 0.06 * np.sin(2 * np.pi * t / dur * r.uniform(0.6, 1.2) + r.uniform(0, 6)) - 0.05 * t / dur
    x = np.zeros(n)
    for f, a in ((r.uniform(55, 70), 1.0), (r.uniform(118, 140), 0.6), (r.uniform(205, 240), 0.35), (r.uniform(330, 380), 0.2)):
        x += a * np.sin(2 * np.pi * np.cumsum(f * drift) / SR + r.uniform(0, 6))
    # stick-slip: a buzzy pulse train whose rate wanders 18..40 Hz
    rate = 18 + 22 * (0.5 + 0.5 * np.sin(2 * np.pi * t * r.uniform(0.4, 0.9)))
    ph = np.cumsum(rate) / SR
    pulses = np.exp(-((ph % 1) * 9)) * (1 + 0.5 * r.normal(0, 1, n))
    x *= 0.4 + 0.6 * _lp(pulses, 200)
    x += _bp(r.normal(0, 1, n), 300, 1500) * 0.15 * pulses
    env = np.sin(np.pi * np.minimum(1, t / dur)) ** 0.7
    return _fade(_norm(_lp(x, 1800) * env, 0.55), 0.2)


def rivet(seed=1):
    """A rivet head shearing off: a sharp crack, a ringing 'pank', a short ricochet whine."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    crack = _hp(r.normal(0, 1, n), 1500) * _env(t, 0.0003, 0.004)
    ring = _modes(t, [(r.uniform(1800, 2400), 0.5, 0.05), (r.uniform(3100, 3800), 0.35, 0.03), (r.uniform(5200, 6200), 0.2, 0.02)], r)
    whine = np.sin(_glide(r.uniform(3000, 4200), r.uniform(1500, 2200), t, 0.12)) * _env(t, 0.01, 0.08) * 0.18
    thump = np.sin(_glide(220, 90, t, 0.02)) * _env(t, 0.001, 0.03) * 0.6
    return _fade(_norm(crack + ring + whine * (r.uniform() < 0.5) + thump, 0.5))


def bang(seed=1):
    """The tank bursting: a deep boom, a tearing metal shriek, and the steel ringing on."""
    r = np.random.default_rng(seed)
    n, t = _t(4.5)
    boom = np.sin(_glide(70, 32, t, 0.25)) * _env(t, 0.003, 0.9)
    blast = _lp(r.normal(0, 1, n), 2500) * _env(t, 0.001, 0.25) * 0.8
    tear = _bp(r.normal(0, 1, n), 900, 4000) * _env(t, 0.005, 0.35) * 0.5
    ring = _modes(t, [(96, 0.3, 1.6), (163, 0.25, 1.2), (241, 0.2, 1.0), (379, 0.14, 0.7), (612, 0.1, 0.5), (1130, 0.06, 0.3)], r)
    return _fade(_norm(boom + blast + tear + ring, 0.8), 0.4)


def roar(seed=1, dur=4.0, lo=60, hi=700, rise=0.15):
    """The wave: a deep thick rumble with slow gurgling surges (low-passed brown noise, modulated)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _brown(r, n) * 0.8 + _lp(r.normal(0, 1, n), hi) * 0.4
    x = _bp(x, lo, hi)
    surge = 0.65 + 0.35 * _lp(r.normal(0, 1, n), 3) / 0.02
    surge = np.clip(surge, 0.2, 1.4)
    glug = np.sin(2 * np.pi * np.cumsum(70 + 40 * _lp(r.normal(0, 1, n), 6) / 0.03) / SR) * 0.25 * _lp(np.abs(r.normal(0, 1, n)), 8) / 0.3
    x = x * surge + _lp(glug, 300)
    env = np.minimum(1, t / rise) * np.minimum(1, (dur - t) / (dur * 0.4))
    return _fade(_norm(x * env, 0.7), 0.3)


def crash(seed=1, dur=2.0):
    """A wooden house giving way: a heavy thud, then cracks and splinters and falling boards."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.sin(_glide(110, 45, t, 0.08)) * _env(t, 0.002, 0.3)
    m = int(0.06 * SR)
    tt = np.arange(m) / SR
    for _ in range(70):
        i = int(min(n - m - 1, abs(r.exponential(0.35)) * SR))
        f = r.uniform(400, 2600)
        burst = _bp(r.normal(0, 1, m), f * 0.7, f * 1.5) * np.exp(-tt / r.uniform(0.004, 0.02))
        x[i:i + m] += burst * r.uniform(0.2, 1.0) * np.exp(-i / SR / 0.8)
    for _ in range(8):                           # boards landing
        i = int(r.uniform(0.2, dur - 0.3) * SR)
        x[i:i + m] += np.sin(2 * np.pi * r.uniform(140, 260) * tt) * np.exp(-tt / 0.02) * 0.4
    return _fade(_norm(x, 0.7), 0.2)


def clang(seed=1):
    """A steel plate hitting the elevated railway's girders."""
    r = np.random.default_rng(seed)
    n, t = _t(2.5)
    x = _modes(t, [(212, 0.6, 0.9), (347, 0.5, 0.7), (523, 0.35, 0.6), (811, 0.25, 0.4), (1277, 0.15, 0.25), (2100, 0.1, 0.12)], r)
    x += _hp(r.normal(0, 1, n), 800) * _env(t, 0.0005, 0.02)
    x += np.sin(_glide(90, 50, t, 0.1)) * _env(t, 0.002, 0.25) * 0.6
    return _fade(_norm(x, 0.7), 0.2)


def screech(seed=1, dur=1.6):
    """Steel girders bending: a rough, slowly falling metallic howl."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = 260 * np.exp(-t / dur * 0.5) * (1 + 0.01 * _lp(r.normal(0, 1, n), 12) / 0.01)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph + k) / k ** 0.8 for k in range(1, 9))
    rough = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * np.cumsum(30 + 20 * r.uniform()) / SR * np.ones(n)))
    x = _bp(x * rough, 150, 3500) + _bp(r.normal(0, 1, n), 1500, 5000) * 0.08
    env = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.5)
    return _fade(_norm(x * env, 0.45), 0.2)


def wind(seed=1, dur=6.0):
    """Cold harbour wind: band-passed noise whose band and level wander."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = r.normal(0, 1, n)
    a = _bp(x, 250, 900); b = _bp(x, 700, 2200)
    m = 0.5 + 0.5 * np.sin(2 * np.pi * t / r.uniform(2.5, 4.0) + r.uniform(0, 6))
    y = a * (1 - m) + b * m * 0.6
    env = np.minimum(1, t / 1.0) * np.minimum(1, (dur - t) / 1.2) * (0.7 + 0.3 * np.sin(2 * np.pi * t / 1.7))
    return _fade(_norm(y * env, 0.35), 0.3)


def birds(seed=1, dur=5.0):
    """A summer street: a few sparrow chirps far off."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 300, 1200) * 0.02
    for _ in range(int(dur * 2.2)):
        i = int(r.uniform(0, dur - 0.3) * SR)
        for c in range(r.integers(2, 5)):
            m = int(0.06 * SR); tt = np.arange(m) / SR
            f0 = r.uniform(3200, 4800)
            ch = np.sin(_glide(f0, f0 * r.uniform(0.6, 1.4), tt, 0.02)) * np.sin(np.pi * tt / tt[-1]) * r.uniform(0.3, 1)
            j = i + int(c * 0.085 * SR)
            if j + m < n:
                x[j:j + m] += ch
    env = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 1.0)
    return _fade(_norm(x * env, 0.3), 0.3)




# ================================================================ the oscillator
def thump(seed=1):
    """One stroke of the steam oscillator: a dull iron knock in the column, a bright tick of the valve, a steam chuff."""
    r = np.random.default_rng(seed)
    n, t = _t(0.32)
    knock = np.sin(_glide(150, 72, t, 0.018)) * _env(t, 0.0008, 0.045)
    ring = _modes(t, [(r.uniform(410, 450), 0.22, 0.05), (r.uniform(980, 1060), 0.14, 0.03), (2630, 0.06, 0.015)], r)
    tick = _hp(r.normal(0, 1, n), 2500) * _env(t, 0.0003, 0.003) * 0.5
    chuff = _bp(r.normal(0, 1, n), 900, 5000) * _env(t, 0.006, 0.05) * 0.4
    return _fade(_norm(knock + ring + tick + chuff, 0.5))


def thump_far(seed=1):
    """The same stroke heard from the street: only the low knock comes through the walls."""
    return _fade(_norm(_lp(thump(seed), 260, 4), 0.5))


def hiss(seed=1, dur=4.0):
    """Steam leaking round the piston: a soft breathy hiss that pulses a little."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 2500, 9000) * (0.7 + 0.3 * np.sin(2 * np.pi * 5.2 * t))
    env = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm(x * env, 0.3), 0.1)


def buzz(seed=1, dur=4.0):
    """The lab's electric air: the Tesla coil's corona crackle over a 60 Hz-ish hum."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    hum = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((60, 0.5), (120, 0.35), (180, 0.15), (240, 0.1)))
    cr = np.zeros(n)
    m = 200
    for _ in range(int(dur * 90)):
        i = int(r.uniform(0, n - m))
        cr[i:i + m] += _hp(r.normal(0, 1, m), 3000) * np.exp(-np.arange(m) / r.uniform(15, 60)) * r.uniform(0.2, 1)
    x = hum * 0.25 + cr * 0.5
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.3)
    return _fade(_norm(x * env, 0.25), 0.1)


def rattle(seed=1, dur=4.0, rise=1.0):
    """Glassware hopping on the shelves: dense little clinks, thicker as the shaking grows."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.zeros(n)
    m = int(0.08 * SR)
    tt = np.arange(m) / SR
    dens = np.minimum(1, t / max(rise, 0.01))
    for _ in range(int(dur * 70)):
        i = int(r.uniform(0, n - m))
        if r.uniform() > dens[i]:
            continue
        f = r.uniform(1800, 5200)
        x[i:i + m] += (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt / r.uniform(0.01, 0.04)) * r.uniform(0.2, 1)
    env = np.minimum(1, (dur - t) / 0.15)
    return _fade(_norm(x * env, 0.35), 0.05)


def rumble(seed=1, dur=6.0, rise=3.0, fall=0.15):
    """The building shaking: a deep throbbing rumble (brown noise, beating), with timber creaks riding on it."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(_brown(r, n), 30, 220) * (0.75 + 0.25 * np.sin(2 * np.pi * 5.2 * t))
    x += _lp(r.normal(0, 1, n), 400) * 0.15
    m = int(0.35 * SR)
    for _ in range(int(dur * 1.4)):
        i = int(r.uniform(0, n - m))
        f = r.uniform(180, 420)
        tt = np.arange(m) / SR
        x[i:i + m] += np.sin(2 * np.pi * np.cumsum(f * (1 + 0.1 * np.sin(2 * np.pi * 9 * tt))) / SR) * np.sin(np.pi * tt / tt[-1]) * 0.12 * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 35 * tt)))
    env = np.minimum(1, t / rise) ** 1.5 * np.minimum(1, (dur - t) / fall)
    return _fade(_norm(x * env, 0.7), 0.05)


def creak(seed=1, dur=1.8):
    """A building leaning: a long low wooden groan."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = r.uniform(70, 110) * (1 + 0.15 * np.sin(np.pi * t / dur))
    ph = 2 * np.pi * np.cumsum(f) / SR
    stick = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(25 + 15 * np.sin(2 * np.pi * t * 0.7)) / SR))
    x = sum(np.sin(k * ph) / k for k in range(1, 7)) * (0.4 + 0.6 * _lp(stick, 80))
    x = _bp(x, 60, 1400)
    env = np.sin(np.pi * t / dur) ** 1.2
    return _fade(_norm(x * env, 0.4), 0.1)


# ================================================================ the street
def shatter(seed=1):
    """A window pane breaking: a crack, a burst of bright glass, shards tinkling onto the stones."""
    r = np.random.default_rng(seed)
    n, t = _t(1.6)
    x = _hp(r.normal(0, 1, n), 2000) * _env(t, 0.0005, 0.05) * 0.8
    m = int(0.1 * SR)
    tt = np.arange(m) / SR
    for _ in range(60):
        i = int(min(n - m - 1, abs(r.exponential(0.12)) * SR))
        f = r.uniform(2500, 8000)
        x[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / r.uniform(0.008, 0.04)) * r.uniform(0.1, 0.7)
    for _ in range(14):                             # landing on the cobbles
        i = int(r.uniform(0.35, 1.3) * SR)
        f = r.uniform(3000, 7000)
        x[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.015) * r.uniform(0.15, 0.4)
    return _fade(_norm(x, 0.6), 0.1)


def whistle(seed=1):
    """A police whistle: two shrill trilling blasts (a pea whistle: a tone warbling fast)."""
    r = np.random.default_rng(seed)
    n, t = _t(1.3)
    gate = ((t > 0.0) & (t < 0.42)) | ((t > 0.55) & (t < 1.2))
    f = 2900 * (1 + 0.035 * np.sign(np.sin(2 * np.pi * 34 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t)))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.25 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    x += _bp(r.normal(0, 1, n), 2000, 6000) * 0.15
    g = _lp(gate.astype(float), 60)
    return _fade(_norm(x * g, 0.4), 0.05)


def runstep(seed=1):
    """A hobnailed boot on granite setts."""
    r = np.random.default_rng(seed)
    n, t = _t(0.2)
    body = np.sin(_glide(160, 70, t, 0.015)) * _env(t, 0.0008, 0.03)
    click = _bp(r.normal(0, 1, n), 1500, 6000) * _env(t, 0.0004, 0.008) * 0.7
    return _fade(_norm(body + click, 0.45))


def clop(seed=1):
    """A horse's hoof on the stones, far off (a pair of knocks)."""
    r = np.random.default_rng(seed)
    n, t = _t(0.35)
    x = _modes(t, [(r.uniform(700, 900), 0.6, 0.02), (r.uniform(1500, 1900), 0.3, 0.01)], r)
    x2 = np.roll(x, int(0.09 * SR)) * 0.7
    return _fade(_norm(_lp(x + x2, 3000), 0.3))


def crowd(seed=1, dur=3.0):
    """People spilling into the street: a murmur of many voices (noise through shifting vowel formants), a few cries."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.zeros(n)
    for v in range(10):
        f0 = r.uniform(110, 260)
        src = np.sign(np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.08 * np.sin(2 * np.pi * r.uniform(1.5, 4) * t + r.uniform(0, 6)))) / SR))
        f1 = r.uniform(400, 800); f2 = r.uniform(1100, 2000)
        y = _bp(src, f1 * 0.8, f1 * 1.25) + 0.5 * _bp(src, f2 * 0.85, f2 * 1.2)
        gate = _lp((np.sin(2 * np.pi * r.uniform(2, 5) * t + r.uniform(0, 6)) > 0.2).astype(float), 20)
        x += y * gate * r.uniform(0.4, 1)
    x += _bp(r.normal(0, 1, n), 300, 2500) * 0.2
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.8)
    return _fade(_norm(x * env, 0.4), 0.2)


# ================================================================ the smash
def swoosh(seed=1):
    """The sledgehammer coming down: a fast heavy whoosh."""
    return whoosh(seed, 0.45, 150, 1800)


def smash(seed=1):
    """Sledgehammer on brass and iron: a huge crunching clang, the gauge glass bursting, steam blowing out."""
    r = np.random.default_rng(seed)
    n, t = _t(3.0)
    hit = np.sin(_glide(120, 45, t, 0.05)) * _env(t, 0.001, 0.18)
    clangx = _modes(t, [(r.uniform(520, 560), 0.6, 0.6), (r.uniform(860, 900), 0.45, 0.45), (1370, 0.35, 0.35), (2210, 0.25, 0.2), (3480, 0.15, 0.12)], r)
    crunch = _bp(r.normal(0, 1, n), 600, 6000) * _env(t, 0.0005, 0.06)
    glass = shatter(seed + 5)
    glass = np.pad(glass, (0, max(0, n - len(glass))))[:n] * 0.5
    steam = _bp(r.normal(0, 1, n), 1200, 9000) * _env(t, 0.02, 0.7) * 0.5
    return _fade(_norm(hit * 1.2 + clangx + crunch + glass + steam, 0.85), 0.3)


def debris(seed=1, dur=2.5, slow=1.0):
    """Gears, nuts and shards bouncing on the floorboards (slow: everything lower and further apart, slow motion)."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.zeros(n)
    m = int(0.25 * SR)
    tt = np.arange(m) / SR
    for _ in range(45):
        i = int(min(n - m - 1, (0.15 + abs(r.exponential(0.5))) / slow * SR))
        f = r.uniform(900, 4200) * slow
        x[i:i + m] += (_modes(tt, [(f, 0.6, 0.04 / slow), (f * 1.83, 0.3, 0.02 / slow)], r) + np.sin(2 * np.pi * 140 * slow * tt) * np.exp(-tt / 0.02) * 0.5) * r.uniform(0.15, 0.8)
    return _fade(_norm(x, 0.5), 0.2)


def slowboom(seed=1):
    """The slow-motion tail of the hit: a deep pitched-down boom with a long metallic ring."""
    r = np.random.default_rng(seed)
    n, t = _t(2.5)
    x = np.sin(_glide(70, 30, t, 0.4)) * _env(t, 0.01, 0.8)
    x += _modes(t, [(220, 0.3, 1.2), (365, 0.22, 0.9), (575, 0.15, 0.6)], r)
    return _fade(_norm(_lp(x, 1500), 0.7), 0.4)


def door(seed=1):
    """The door flung open against the wall: a wooden bang and the latch rattling."""
    r = np.random.default_rng(seed)
    n, t = _t(1.0)
    x = _modes(t, [(r.uniform(140, 170), 0.8, 0.12), (r.uniform(310, 360), 0.5, 0.06), (720, 0.25, 0.03)], r)
    x += _bp(r.normal(0, 1, n), 400, 4000) * _env(t, 0.0005, 0.02) * 0.8
    x += _modes(t, [(2300, 0.15, 0.05), (3300, 0.1, 0.03)], r) * (np.sin(2 * np.pi * 18 * t) > 0)
    return _fade(_norm(x, 0.6), 0.1)


def lantern(seed=1, dur=1.4):
    """Oil lanterns swinging on their bails: a soft squeak and tin rattles."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = np.zeros(n)
    m = int(0.06 * SR)
    tt = np.arange(m) / SR
    for k in range(int(dur * 6)):
        i = int((k / 6 + r.uniform(0, 0.05)) * SR)
        if i + m < n:
            x[i:i + m] += np.sin(2 * np.pi * r.uniform(1600, 2600) * tt) * np.exp(-tt / 0.012) * r.uniform(0.3, 1)
    return _fade(_norm(x, 0.25), 0.1)


# ================================================================ the explainer and the test
def chain(seed=1):
    """A swing's chains at the end of an arc: a short creaky squeak and link chink."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    f = r.uniform(900, 1300) * (1 + 0.3 * np.sin(np.pi * t / 0.5))
    sq = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * np.minimum(1, t / 0.35)) ** 2 * 0.4
    sq *= 0.6 + 0.4 * (np.sin(2 * np.pi * 45 * t) > 0)
    ch = _modes(t, [(r.uniform(3000, 3600), 0.4, 0.02), (r.uniform(4800, 5400), 0.2, 0.015)], r)
    return _fade(_norm(_bp(sq, 500, 4000) + ch, 0.3))


def pop(seed=1, f=523.25):
    """A '+' popping up: a bright plucked note (each push one step higher)."""
    n, t = _t(0.8)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.25) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.08) + 0.15 * np.sin(6 * np.pi * f * t) * np.exp(-t / 0.04)
    return _fade(_norm(x * np.minimum(1, t / 0.002), 0.35))


def deep(seed=1):
    """A ring of force going down a tower: a sub-bass thud with a long hollow tail."""
    r = np.random.default_rng(seed)
    n, t = _t(2.4)
    x = np.sin(_glide(55, 34, t, 0.3)) * _env(t, 0.01, 0.7) + _bp(_brown(r, n), 40, 200) * _env(t, 0.02, 0.5) * 0.4
    return _fade(_norm(x, 0.6), 0.3)


def rustle(seed=1, dur=0.9):
    """Newsprint handled: crinkly bursts of paper noise."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 1500, 8000) * _lp(np.abs(r.normal(0, 1, n)) ** 3, 30) * 3
    env = np.sin(np.pi * t / dur)
    return _fade(_norm(x * env, 0.3))


def motor(seed=1, dur=6.0):
    """The bridge shaker running: a buzzing electric motor at its tuned beat, with the steel humming back."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    mo = sum(np.sin(2 * np.pi * f * t) / k for k, f in enumerate((92, 184, 276, 368, 552), 1)) * 0.4
    beat = 0.6 + 0.4 * np.sin(2 * np.pi * 2.2 * t)
    steel = _modes(np.mod(t, 0.4545), [(410, 0.25, 0.1), (690, 0.18, 0.07)], r)
    x = (mo + _bp(r.normal(0, 1, n), 300, 3000) * 0.08) * beat + steel * 0.4
    env = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.5)
    return _fade(_norm(x * env, 0.35), 0.1)


def ping(seed=1):
    """A ring of vibration running along the bridge: a soft sonar-like glassy ping."""
    n, t = _t(1.6)
    f = 880 * (1 + 0.002 * seed)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.5) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / 0.2)
    return _fade(_norm(x * np.minimum(1, t / 0.01), 0.3), 0.2)


def swell(seed=1, dur=3.0):
    """Energy turning to heat: a warm low swell with a soft shimmer that settles."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) for f in (110, 165, 220.5, 330)) * 0.3
    x += shimmer(seed, dur, 20, 1500, 4000)[:n] * 0.5
    env = np.sin(np.pi * t / dur) ** 1.5
    return _fade(_norm(_lp(x, 3000) * env, 0.4), 0.3)


def reverse(seed=1, dur=2.2):
    """The pieces flying back together: a reversed crash and whoosh, ending in a click."""
    x = (crash(seed, dur) + whoosh(seed, dur, 200, 2600) * 0.6)[::-1].copy()
    n, t = _t(dur)
    x *= np.minimum(1, t / 0.3)
    return _fade(_norm(x, 0.5), 0.05)


def click(seed=1):
    """The machine whole again: a firm mechanical click."""
    r = np.random.default_rng(seed)
    n, t = _t(0.3)
    x = _modes(t, [(1900, 0.6, 0.02), (3100, 0.4, 0.012)], r) + np.sin(_glide(300, 120, t, 0.01)) * _env(t, 0.001, 0.02)
    return _fade(_norm(x, 0.45))


def tick(seed=1):
    """A label landing: a soft woody tick with a little air."""
    r = np.random.default_rng(seed)
    n, t = _t(0.4)
    x = _modes(t, [(1250, 0.6, 0.03), (2600, 0.25, 0.015)], r) + _bp(r.normal(0, 1, n), 2000, 8000) * _env(t, 0.002, 0.04) * 0.3
    return _fade(_norm(x, 0.35))


SOUNDS = {
    "thump": thump, "thump_far": thump_far, "hiss": hiss, "buzz": buzz, "rattle": rattle, "rumble": rumble, "creak": creak,
    "shatter": shatter, "whistle": whistle, "runstep": runstep, "clop": clop, "crowd": crowd,
    "swoosh": swoosh, "smash": smash, "debris": debris, "slowboom": slowboom, "door": door, "lantern": lantern,
    "chain": chain, "pop": pop, "deep": deep, "rustle": rustle, "motor": motor, "ping": ping, "swell": swell,
    "reverse": reverse, "click": click, "tick": tick, "whoosh": whoosh, "wind": wind, "birds": birds, "step": step,
}


# ================================================================ the scene's clocks (mirrors of scenes/3d/Tesla.js)
F_HOOK = 5.2


def _integrate_rate(t, keys):
    acc, prev_t, prev_r = 0.0, 0.0, keys[0][1]
    for kt, kr in keys:
        if kt <= prev_t:
            prev_r = kr
            continue
        end = min(t, kt)
        if end > prev_t:
            r_end = prev_r + (kr - prev_r) * (end - prev_t) / (kt - prev_t)
            acc += 0.5 * (prev_r + r_end) * (end - prev_t)
        if t <= kt:
            return acc
        prev_t, prev_r = kt, kr
    return acc + prev_r * (t - prev_t)


def _crossings(f, t0, t1, dt=0.0005):
    """times in [t0, t1) where the phase f(t) passes a whole number"""
    ts = np.arange(t0, t1, dt)
    ph = np.array([f(x) for x in ts])
    k = np.floor(ph)
    idx = np.nonzero(np.diff(k) != 0)[0]
    return [float(ts[i + 1]) for i in idx]


def cue_sheet() -> list:
    d = json.loads(SCENE.read_text())
    A, D = d["anchors"], d["duration"]
    cuts = d["shots"]["cuts"]
    S = {name: t for name, t in cuts}
    E = {name: (cuts[i + 1][1] if i + 1 < len(cuts) else D) for i, (name, _) in enumerate(cuts)}
    tau = lambda t: t if t < D / 2 else t - D
    T_HIT1, T_HIT2 = A["sledge1"] + 0.14, A["sledge2"] + 0.16
    C = []
    add = lambda t, name, g=0.0, seed=1: C.append((t, name, g, seed))

    # ---- the machine's strokes (one knock per stroke), heard through the walls in the street shots
    lab_hook = [("hookA", 0, S["hookB"]), ("hookC", S["hookC"], S["hookD"]), ("hookE", S["hookE"], T_HIT1)]
    for k, tt in enumerate(_crossings(lambda t: F_HOOK * tau(t), 0.0, T_HIT1)):
        inside = any(a <= tt < b for _, a, b in lab_hook)
        add(tt, "thump" if inside else "thump_far", -4.0 + 3.0 * min(1, tt / T_HIT1) if inside else -6.0, k % 7 + 1)
    for k, tt in enumerate(_crossings(lambda t: 1.2 * (t - S["cut"]), S["cut"], S["bolt"])):
        add(tt, "thump", -3.0, k % 7 + 1)
    for k, tt in enumerate(_crossings(lambda t: 1.2 * (t - S["cut"]) + 0.4 * (t - S["bolt"]) ** 2, S["bolt"], E["bolt"])):
        add(tt, "thump", -3.0, k % 7 + 1)
    keys = [[0, 1.8], [S["dial"] + 0.5, 1.8], [A["until"], 5.2], [E["dial"], 5.6]]
    for k, tt in enumerate(_crossings(lambda t: _integrate_rate(t, keys), S["dial"], E["dial"])):
        add(tt, "thump", -6.0 + 4.0 * (tt - S["dial"]) / (E["dial"] - S["dial"]), k % 7 + 1)
    for k, tt in enumerate(_crossings(lambda t: F_HOOK * t, S["hammer"], T_HIT2)):
        add(tt, "thump", -2.0, k % 7 + 1)
    t_whole = A["real1"] + 0.5
    for k, tt in enumerate(_crossings(lambda t: F_HOOK * (t - D), t_whole, D - 1e-4)):
        add(tt, "thump", -12.0 + 9.0 * (tt - t_whole) / (D - t_whole), k % 7 + 1)

    # ---- the lab's air and the steam (in every lab stretch)
    for a, b in ((-0.0, S["hookB"]), (S["hookC"], S["hookD"]), (S["hookE"], S["est"]), (S["cut"], S["sway"]),
                 (S["dial"], S["block"]), (S["hammer"], S["tower"]), (S["ret"], D)):
        add(a, f"buzz|{b - a + 0.2:.2f}", -14.0, 3)
        if a < S["tower"] and not (S["hammer"] <= a < S["tower"] and False):
            add(a, f"hiss|{b - a + 0.2:.2f}", -16.0, 4)

    # ---- the hook's quake: rumble and rattling glass from the loop point to the first hit (wrapping round)
    q0 = A["but"] - 0.3
    qlen = (D - q0) + T_HIT1 + 0.05
    add(q0, f"rumble|{qlen:.2f}|{qlen * 0.55:.2f}", 0.0, 11)
    add(q0 + 1.0, f"rattle|{qlen - 1.0:.2f}|{qlen * 0.5:.2f}", -5.0, 12)
    # windows breaking in the hook's street shot, the police whistle and their boots
    for k, tt in enumerate((1.4, 1.78, 2.15, 2.5, 2.86)):
        add(tt, "shatter", -4.0 - 2.0 * (k % 2), 20 + k)
    add(A["police1"] - 0.35, "whistle", -3.0, 1)
    for k in range(6):
        add(S["hookD"] + 0.1 + k * 0.314, "runstep", -6.0, 30 + k)
        add(S["hookD"] + 0.25 + k * 0.314, "runstep", -8.0, 40 + k)
    # the first hit (slow motion after it)
    add(T_HIT1 - 0.42, "swoosh", -3.0, 2)
    add(T_HIT1, "smash", 1.0, 1)
    add(T_HIT1 + 0.02, "slowboom", -2.0, 1)
    add(T_HIT1 + 0.05, "debris|2.2|0.5", -5.0, 3)

    # ---- 1898, the street (a horse far off), the labels landing
    add(A["y1898"] - 0.2, "tick", -6.0, 1)
    add(A["small"] - 0.2, "tick", -8.0, 2)
    for k in range(4):
        add(S["est"] + 0.3 + k * 0.42, "clop", -14.0, 50 + k)
    add(S["est"], "wind|2.2", -14.0, 1)

    # ---- every building sways: creaks; the swing: chains at each end of the arc, a rising '+' at each push
    for k, tt in enumerate((S["sway"] + 0.5, A["rhythm"] - 0.2, A["own"] + 0.4)):
        add(tt, f"creak|{2.0 - 0.3 * k:.2f}", -5.0, 60 + k)
    SW_T = 1.6
    backs = [A["each"] - 0.05 + k * SW_T for k in range(3)]
    for k, tb in enumerate(backs):
        add(tb, "pop", -5.0, k + 1)
    tt = backs[0] - 3 * SW_T / 2
    while tt < E["swingS"]:
        if tt >= S["swingS"]:
            add(tt, "chain", -10.0, int(tt * 10) % 9 + 1)
        tt += SW_T / 2
    add(S["swingS"], f"wind|{E['swingS'] - S['swingS']:.2f}", -16.0, 2)

    # ---- the dial: the shake builds, then the whole block shakes and people run out
    add(S["dial"] + 0.4, f"rattle|{E['dial'] - S['dial']:.2f}|{A['until'] - S['dial']:.2f}", -9.0, 70)
    blen = E["block"] - S["block"]
    add(S["block"] - 0.2, f"rumble|{blen + 0.4:.2f}|0.6|0.12", 0.0, 71)
    for k in range(6):
        add(A["shook2"] - 0.3 + k * 0.38, "shatter", -5.0 - (k % 3), 80 + k)
    add(A["people"] - 0.4, f"crowd|{E['block'] - A['people'] + 0.8:.2f}", -7.0, 1)

    # ---- the second hit (the hammer shot) and the door
    add(S["hammer"], f"rumble|{T_HIT2 - S['hammer'] + 0.05:.2f}|0.2|0.08", -3.0, 72)
    add(S["hammer"], f"rattle|{T_HIT2 - S['hammer']:.2f}|0.3", -6.0, 73)
    add(T_HIT2 - 0.42, "swoosh", -3.0, 5)
    add(T_HIT2, "smash", 1.0, 2)
    add(T_HIT2 + 0.02, "slowboom", -2.0, 2)
    add(T_HIT2 + 0.05, "debris|2.6|0.5", -5.0, 4)
    add(S["door"] + 0.3, "door", -3.0, 1)
    add(S["door"] + 0.5, "lantern|1.6", -10.0, 1)
    for k in range(4):
        add(S["door"] + 0.55 + k * 0.33, "step", -10.0, 90 + k)

    # ---- the claim: rings going down the tower
    for k, tt in enumerate((A["bring"], A["empire"] - 0.1, A["empire"] + 0.6)):
        add(tt, "deep", -3.0 - 2 * k, k + 1)
    # ---- the paper
    add(S["paper"] + 0.05, "rustle", -8.0, 1)
    add(A["only"] - 0.15, "tick", -9.0, 3)

    # ---- the 2006 test: the shaker, the rings (the shader's: one every 0.45 s from felt - 1.2), the river air
    add(A["tuned"] - 0.3, f"motor|{E['bridge'] - A['tuned'] + 0.3:.2f}", -6.0, 1)
    for k in range(6):
        add(A["felt"] - 1.2 + k * 0.45, "ping", -9.0 - k, k + 1)
    add(S["bridge"], f"wind|{S['ret'] - S['bridge']:.2f}", -13.0, 3)
    add(S["bridge"] + 0.5, f"birds|{S['ret'] - S['bridge'] - 0.5:.2f}", -16.0, 2)
    add(A["because"] - 0.1, f"swell|{E['heat'] - A['because'] + 0.4:.2f}", -6.0, 1)

    # ---- back together
    add(S["ret"] + 0.1, f"reverse|{t_whole - S['ret'] - 0.1:.2f}", -5.0, 1)
    add(t_whole - 0.02, "click", -6.0, 1)
    return C


def _make(name: str, seed: int) -> np.ndarray:
    key, *args = name.split("|")
    fn = SOUNDS[key]
    if key == "pop":
        return fn(seed, 523.25 * 2 ** ((seed - 1) * 4 / 12))
    return fn(seed, *[float(a) for a in args])


def render_track(total_s: float) -> np.ndarray:
    """everything, with the tails that run past the end (and the cues before 0) wrapped round: the video loops"""
    n = int(total_s * SR)
    out = np.zeros(n, np.float32)
    cache: dict = {}
    for t0, name, gain_db, seed in cue_sheet():
        key = (name, seed)
        if key not in cache:
            cache[key] = _make(name, seed).astype(np.float32)
        snd = cache[key] * 10 ** (gain_db / 20)
        i = int(round(t0 * SR)) % n
        while len(snd):
            j = min(n, i + len(snd))
            out[i:j] += snd[: j - i]
            snd, i = snd[j - i:], 0
    return out


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text())
    x = render_track(d["duration"])
    (ROOT / "audio").mkdir(exist_ok=True)
    sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}")
