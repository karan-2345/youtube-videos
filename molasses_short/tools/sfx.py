"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them.

Everything is placed on the measured word times (renders/cache/scene.json "anchors") and on the clocks the scene uses:
the shot cuts, the burst time, the order the seam's rivets pop (same formula as scenes/3d/lib/tank.js), the simulated
times the flood hits each building (lib/sim.js), the runner's strides. Sounds that run past the end wrap onto the start,
so the loop is seamless.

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


# ---------------------------------------------------------------- syrup
def gloop(seed=1):
    """A thick bubble or a foot pulled out of syrup: a low sucking pop."""
    r = np.random.default_rng(seed)
    n, t = _t(0.45)
    f0 = r.uniform(90, 140)
    x = np.sin(_glide(f0, f0 * r.uniform(2.5, 3.6), t, 0.06)) * _env(t, 0.02, 0.08)
    x += _lp(r.normal(0, 1, n), 500) * _env(t, 0.03, 0.06) * 0.3
    return _fade(_norm(_lp(x, 1500), 0.45))


def squelch(seed=1, dur=0.9):
    """Struggling in syrup: a slow stretched suck with wet crackle."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    f = 80 + 90 * np.sin(np.pi * t / dur) + 30 * _lp(r.normal(0, 1, n), 10) / 0.02
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6
    cr = np.zeros(n)
    for _ in range(40):
        i = int(r.uniform(0, n - 400))
        cr[i:i + 400] += np.sin(2 * np.pi * r.uniform(300, 1200) * np.arange(400) / SR) * np.exp(-np.arange(400) / 60)
    x += cr * 0.25
    env = np.sin(np.pi * t / dur) ** 1.5
    return _fade(_norm(_lp(x, 2000) * env, 0.45))


def glug(seed=1, dur=2.4):
    """A thick pour into a barrel: slow glugs over a low trickle."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 120, 900) * 0.25
    m = int(0.3 * SR)
    for k in range(int(dur * 3.2)):
        i = int((k / 3.2 + r.uniform(-0.05, 0.05)) * SR)
        if 0 <= i < n - m:
            x[i:i + m] += gloop(seed * 31 + k)[:m] * r.uniform(0.6, 1.0)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.4)
    return _fade(_norm(x * env, 0.5))


def brush(seed=1, dur=0.8):
    """A wide brush laying paint on steel: a soft bristle hiss that swells and fades."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 1500, 7000) * (0.6 + 0.4 * _lp(np.abs(r.normal(0, 1, n)), 40) / 0.15)
    x += _bp(r.normal(0, 1, n), 200, 800) * 0.2
    env = np.sin(np.pi * t / dur) ** 1.2
    return _fade(_norm(x * env, 0.3))


# ---------------------------------------------------------------- the world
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


def train(seed=1, dur=3.0):
    """An elevated train going by overhead: a low rumble and the wheels' clack-clack over the rail joints."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    rumble = _bp(_brown(r, n), 40, 300) * 0.8
    x = rumble.copy()
    m = int(0.05 * SR)
    tt = np.arange(m) / SR
    for k in range(int(dur / 0.36)):
        for d in (0.0, 0.11):
            i = int((k * 0.36 + d) * SR)
            if i < n - m:
                x[i:i + m] += _bp(r.normal(0, 1, m), 600, 3000) * np.exp(-tt / 0.008) * 0.6 + np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / 0.015) * 0.4
    env = np.sin(np.pi * t / dur) ** 1.5
    return _fade(_norm(x * env, 0.5), 0.2)


def bell(seed=1, f=196.0):
    """A distant church bell, once: inharmonic bell partials (hum, prime, tierce, quint, nominal), long decay."""
    r = np.random.default_rng(seed)
    n, t = _t(6.0)
    parts = [(f * 0.5, 0.5, 3.5), (f, 0.6, 2.6), (f * 1.19, 0.45, 2.0), (f * 1.5, 0.3, 1.6), (f * 2.0, 0.4, 1.3), (f * 2.51, 0.15, 0.9), (f * 3.0, 0.12, 0.7)]
    x = _modes(t, parts, r) * (1 + 0.15 * np.sin(2 * np.pi * 1.3 * t))
    x += _bp(r.normal(0, 1, n), 1000, 4000) * _env(t, 0.0005, 0.01) * 0.2
    return _fade(_norm(_lp(x, 3000), 0.5), 0.5)


def gavel(seed=1):
    """A gavel on its block: a hard wooden knock."""
    r = np.random.default_rng(seed)
    n, t = _t(0.6)
    x = _modes(t, [(r.uniform(380, 430), 0.8, 0.05), (r.uniform(880, 960), 0.5, 0.03), (1750, 0.25, 0.015)], r)
    x += _bp(r.normal(0, 1, n), 1500, 6000) * _env(t, 0.0003, 0.004) * 0.8
    x += np.sin(_glide(160, 90, t, 0.02)) * _env(t, 0.001, 0.06) * 0.5
    return _fade(_norm(x, 0.6))


def stamp(seed=1):
    """A rubber stamp pressed onto paper on a wooden desk."""
    r = np.random.default_rng(seed)
    n, t = _t(0.5)
    x = np.sin(_glide(140, 70, t, 0.02)) * _env(t, 0.001, 0.05)
    x += _bp(r.normal(0, 1, n), 300, 2500) * _env(t, 0.001, 0.015) * 0.5
    return _fade(_norm(x, 0.55))


def pen(seed=1, dur=1.0):
    """A nib scratching a signature: bursts of fine scratch, one per stroke."""
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 2500, 9000)
    strokes = np.maximum(0, np.sin(2 * np.pi * t * 7 + 2 * np.sin(2 * np.pi * t * 2.3))) ** 2
    env = np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.1)
    return _fade(_norm(x * strokes * env, 0.25))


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


def ghost(seed=1, dur=2.6):
    """The memory of the wave: a soft, high-cut swell of the roar with a sweet shimmer on top."""
    x = roar(seed, dur, 50, 500, rise=1.0) * 0.8
    s = shimmer(seed, dur, 25, 1500, 4500)
    return _fade(_norm(x + s * 0.6, 0.45), 0.4)


SOUNDS = {
    "drip": drip, "whoosh": lambda s: whoosh(s, 1.2, 150, 2200), "whoosh_long": lambda s: whoosh(s, 2.2, 120, 1800),
    "whoosh_fast": lambda s: whoosh(s, 0.6, 300, 3200), "shimmer": shimmer, "shimmer_long": lambda s: shimmer(s, 3.2, 70),
    "step": step, "groan": groan, "groan_long": lambda s: groan(s, 4.0), "rivet": rivet, "bang": bang,
    "roar": roar, "roar_long": lambda s: roar(s, 7.0), "roar_close": lambda s: roar(s, 3.6, 80, 1500, 0.08),
    "roar_far": lambda s: roar(s, 5.0, 40, 350, 0.6),
    "crash": crash, "clang": clang, "screech": screech, "gloop": gloop, "squelch": squelch, "glug": glug,
    "brush": brush, "wind": wind, "wind_long": lambda s: wind(s, 9.0), "train": train, "bell": bell, "gavel": gavel,
    "stamp": stamp, "pen": pen, "birds": birds, "ghost": ghost,
}


def _seam_pops() -> list[float]:
    """when each of the seam's rivets pops, relative to the burst (scenes/3d/lib/tank.js, SEAM.n = 46)"""
    out = []
    for i in range(46):
        for c in range(2):
            early = i in (5, 11, 17, 23) and c == 0
            tp = -2.6 + (5, 11, 17, 23).index(i) * 0.17 if early else -1.55 + 1.45 * ((i + c * 0.5) / 46) + 0.03 * np.sin(i * 7.1)
            out.append(tp)
    return sorted(out)


def cue_sheet() -> list:
    d = json.loads(SCENE.read_text())
    A, D = d["anchors"], d["duration"]
    S = dict(d["shots"]["cuts"])
    c = []
    add = lambda t, name, db, seed=1: c.append([t, name, db, seed])
    T_BURST = A["burstw"] - 0.06
    sim = lambda shot, s, s0, rate: S[shot] + (s - s0) / rate          # the time a shot's sim clock reads s
    pops = _seam_pops()

    def burst_at(tb, seed, loud=0):
        """the rivets go (bottom to top, like a machine gun), then the tank"""
        for k, tp in enumerate(pops):
            if tp > -1.6 and k % 2:                                   # the double row pops in pairs: one sound each
                continue
            add(tb + tp, "rivet", (-15 if tp < -2 else -19) + loud + 2 * ((k * 7) % 3 == 0), seed * 100 + k % 24)
        add(tb - 1.8, "groan_long", -13 + loud, seed)
        add(tb - 0.02, "bang", -6 + loud, seed)
        add(tb + 0.1, "roar_long", -9 + loud, seed)

    # ---- the hook: the seam lets go, the wave, the running man, the people caught
    add(D - 2.4 - 0.0, "wind_long", -24, 1)                           # under the loop point, wraps onto the start
    burst_at(T_BURST, 1)
    add(S["hookB"] - 0.2, "roar_close", -11, 2)
    add(sim("hookB", 1.46, 0.72, 0.33), "crash", -9, 1)              # the wave takes the first house
    add(S["hookC"] - 0.1, "roar_long", -11, 3)
    for k in range(40):                                               # the runner's strides (runPose(t * 9.6))
        t = np.ceil(S["hookC"] * 9.6 / np.pi) * np.pi / 9.6 + k * np.pi / 9.6
        if t > A["run"] + 0.05:
            break
        add(t, "step", -19, 70 + k % 6)
    add(A["run"] + 0.1, "gloop", -12, 3)
    add(S["hookD"] - 0.1, "roar_far", -14, 4)
    for k, dt in enumerate((0.2, 0.9, 1.5, 2.1)):
        add(S["hookD"] + dt, "squelch", -16, 10 + k)
    add(A["escape"] + 0.05, "gloop", -14, 5)
    # ---- the tank, the syrup, the leak, the paint
    add(S["tankUp"] - 0.2, "wind_long", -20, 2)
    add(A["tall"] - 0.3, "groan", -18, 3)
    add(S["tankFill"] + 0.2, "glug", -16, 2)
    add(A["million"] - 0.2, "whoosh", -17, 3)
    add(S["pour"] - 0.1, "glug", -13, 3)
    add(S["seam"] + 0.1, "groan", -19, 4)
    for k in range(7):
        add(A["leaked"] + 0.15 + 0.45 * k, "drip", -18 - (k % 3), 20 + k)
    for k in range(3):
        add(S["paint"] + 0.15 + 0.75 * k, "brush", -15, 30 + k)
    for k in range(5):
        add(S["hide"] + 0.3 + 0.5 * k, "drip", -20, 40 + k)
    add(A["nobody"] - 0.2, "whoosh_fast", -18, 5)
    # ---- January 15: the street, the rivets, the burst, the smash, the El, the fire station
    add(S["street"] - 0.3, "wind_long", -19, 3)
    add(S["street"] - 0.2, "train", -15, 1)
    burst_at(S["smash"] - 0.12, 2, loud=1)
    add(sim("smash", 3.29, 2.5, 0.62), "crash", -7, 2)               # the second house
    add(S["el"] - 0.1, "roar_close", -13, 5)
    t_el = S["el"] + (1.0 - 0.5) / 0.58
    add(t_el, "clang", -8, 1)
    add(t_el + 0.05, "screech", -11, 1)
    add(S["fire"] - 0.1, "roar_close", -13, 6)
    add(sim("fire", 2.98, 2.25, 0.55), "crash", -8, 3)               # the fire station shoved off its foundations
    add(sim("fire", 2.98, 2.25, 0.55) + 0.3, "groan", -14, 5)
    # ---- trapped: struggling, sinking, night, the toll
    add(S["stuck"] - 0.1, "roar_far", -20, 7)
    for k in range(7):
        add(S["stuck"] + 0.3 + 0.7 * k, "squelch", -14 + 2 * (A["harder"] < S["stuck"] + 0.3 + 0.7 * k < A["sank"] + 0.3), 50 + k)
    add(A["sank"] + 0.05, "gloop", -12, 6)
    add(S["dusk"] - 0.2, "wind_long", -20, 4)
    add(A["glue"] - 0.1, "squelch", -18, 60)
    add(S["toll"] - 0.5, "wind_long", -22, 5)
    add(A["twentyone"] - 0.15, "bell", -11, 1)
    # ---- the court and the engineer's signature
    add(A["guilty"] - 0.75 + 0.6 * 1.1, "gavel", -9, 1)
    add(A["guilty"] - 0.75 + 0.78 * 1.1, "gavel", -17, 2)           # the bounce
    add(A["sign"] - 0.35, "pen", -14, 1)
    add(A["plans"] - 0.12, "stamp", -10, 1)
    add(A["before"] - 0.1, "shimmer_long", -17, 2)
    # ---- decades later: a summer street, and the wave goes by again
    add(S["summer"] - 0.2, "birds", -18, 1)
    add(S["summer"] + 0.3, "train", -21, 2)
    add(A["sweet"] - 0.1, "shimmer", -18, 3)
    add(A["asif"] - 0.2, "ghost", -12, 1)
    return sorted(c)


def render_track(total_s: float) -> np.ndarray:
    """everything, with the tails that run past the end (and the cues before 0) wrapped round: the video loops"""
    n = int(total_s * SR)
    out = np.zeros(n, np.float32)
    cache: dict = {}
    for t0, name, gain_db, seed in cue_sheet():
        key = (name, seed)
        if key not in cache:
            cache[key] = SOUNDS[name](seed).astype(np.float32)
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
