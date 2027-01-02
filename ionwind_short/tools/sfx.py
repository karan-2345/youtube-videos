"""
tools/sfx.py -- synthesized sound effects (no samples, no licences) for the ionic wind film, and where they land.

The idea is one contrast. A propeller and a jet are LOUD: a blade beat with its overtones, exhaust, a fan's whine. The ionic-wind plane is a soft breath with a few
dry crackles in it. So the engines arrive at full size, the propeller runs down to nothing on "when nothing spins", and after that every sound is small and close:
what an electron does is a tick, what an ion does is a note, and a few thousand such notes together are the wind. In the hook, each struck-out word gets a moment of
the noise it stands for, cut off by the strike.

    render_track(total_s) -> mono float32; cue_sheet() -> [t, sound, dB, seed, kwargs]
"""
import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48_000
ROOT = Path(__file__).resolve().parents[1]
SCENE = ROOT / "renders" / "cache" / "scene.json"
GAS = ROOT / "assets" / "phys" / "gas.json"
TAU = 2 * np.pi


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


def _fade(x, a=0.004, b=0.03):
    n = len(x); m, k = max(1, int(a * SR)), max(1, int(b * SR)); x = x.copy()
    x[:m] *= np.linspace(0, 1, m) ** 1.5; x[n - k:] *= np.linspace(1, 0, k) ** 1.5
    return x


def _wob(r, dur, n, step=0.1, lo=0.75):
    k = np.arange(0, dur + 2 * step, step)
    return np.interp(np.arange(n) / SR, k, r.uniform(lo, 1.0, len(k)))


def _modes(t, r, L):
    return sum(np.sin(TAU * f * t + r.uniform(0, 6)) * np.exp(-t / d) * g for f, d, g in L)


# ================================================================== the loud ones
def prop(seed=1, dur=2.0, a=0.1, b=0.1, rate=1.0, down=None, far=0.0):
    """A piston engine and its propeller: three blades at 40 turns a second (a 120 Hz beat with many overtones), exhaust pops, the torn air behind it.
    down=(t0, t1): the engine is cut at t0 and the last blade stops at t1."""
    r = np.random.default_rng(seed); n, t = _t(dur); f = np.full(n, 40.0 * rate)
    if down:
        u = np.clip((t - down[0]) / (down[1] - down[0]), 0, 1); f = f * (1 - u) ** 2
    ph = np.cumsum(f * (1 + 0.004 * np.sin(TAU * 1.3 * t))) / SR; v = f / 40.0
    beat = sum(np.sin(TAU * 3 * k * ph + 0.7 * k * k) / k ** 0.8 for k in range(1, 15)); beat = np.tanh(beat * 0.9)
    pops = sum(np.sin(TAU * 1.5 * k * ph + k) / k for k in range(1, 9)); saw = (3 * ph) % 1
    air = _bp(r.normal(0, 1, n), 180, 2600) * (0.35 + 0.95 * np.exp(-saw / 0.16)); grit = _bp(r.normal(0, 1, n), 1800, 7000) * (0.2 + 0.8 * np.exp(-saw / 0.08)) * 0.35
    fire = 1.0 if not down else np.clip(1 - (t - down[0]) / 0.35, 0, 1)                    # the exhaust stops first, then only blades in air are left
    x = 0.62 * beat * v ** 0.8 + 0.42 * _lp(pops, 420) * fire + (0.95 * air + grit) * v ** 1.3 + 0.35 * _lp(r.normal(0, 1, n), 140) * 6 * v
    if down:                                                                              # the slow last turns: each blade that goes past is one soft swish
        slow = np.clip((v - 0.01) / 0.06, 0, 1) * np.clip((0.55 - v) / 0.2, 0, 1); x += _bp(r.normal(0, 1, n), 220, 1400) * np.exp(-((saw - 0.5) / 0.11) ** 2) * slow * 1.5
    if far:
        x = _lp(x, 900)
    return _fade(x, a, b) * 0.20


def jet(seed=1, dur=1.5, a=0.08, b=0.1):
    """A turbofan: a wall of low roar, tearing mid, the fan's whine with its buzz-saw overtones."""
    r = np.random.default_rng(seed); n, t = _t(dur); f = 1480 * (1 + 0.012 * np.sin(TAU * 0.6 * t)); ph = np.cumsum(f) / SR
    roar_ = _lp(r.normal(0, 1, n), 210) * 5.5 + _bp(r.normal(0, 1, n), 200, 1100) * 1.5 * _wob(r, dur, n, 0.03, 0.55) + _bp(r.normal(0, 1, n), 1200, 6000) * 0.5
    whine = 0.55 * np.sin(TAU * ph) + 0.30 * np.sin(TAU * 2 * ph + 1) + 0.14 * np.sin(TAU * 3.01 * ph) + sum(np.sin(TAU * ph * k / 22 + k * 2.1) * 0.06 for k in range(9, 40, 3))
    return _fade(roar_ + 0.50 * whine * _wob(r, dur, n, 0.07, 0.8), a, b) * 0.20


# ================================================================== the quiet ones
def ion(seed=1, dur=4.0, a=0.3, b=0.4, crackle=5.0, air=1.0):
    """The ionic-wind plane from near: a soft breath of air, a thin corona hiss over it, and a few dry crackles."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 260, 1500) * 0.50 * air * _wob(r, dur, n, 0.35, 0.6) + _bp(r.normal(0, 1, n), 4200, 11000) * 0.20 * _wob(r, dur, n, 0.05, 0.6)
    for q in np.sort(r.uniform(0, dur, r.poisson(crackle * dur))):                         # one crackle: a click with a short dry ring
        i = int(q * SR); m = min(n - i, int(0.012 * SR)); tt = np.arange(m) / SR
        x[i:i + m] += (r.normal(0, 1, m) * np.exp(-tt / 0.0007) + np.sin(TAU * r.uniform(3000, 6500) * tt) * np.exp(-tt / 0.002)) * r.uniform(0.15, 0.7)
    return _fade(x, a, b) * 0.20


def hall(seed=1, dur=4.0, a=0.3, b=0.4):
    """The empty sports hall: its own low air, a lamp somewhere."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    return _fade(_lp(r.normal(0, 1, n), 170) * 2.2 * _wob(r, dur, n, 0.6, 0.7) + _bp(r.normal(0, 1, n), 300, 900) * 0.10 + 0.05 * np.sin(TAU * 100 * t) + 0.02 * np.sin(TAU * 200 * t), a, b) * 0.20


def breeze(seed=1, dur=4.0, a=0.4, b=0.5, lo=220.0, hi=1700.0):
    """Moving air, wide and soft."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    return _fade(_bp(r.normal(0, 1, n), lo, hi) * _wob(r, dur, n, 0.28, 0.45) + _bp(r.normal(0, 1, n), 2400, 6000) * 0.10, a, b) * 0.20


def whoosh(seed=1, dur=0.9, lo=180.0, hi=2200.0, peak=0.55):
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; e = np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.5); z = r.normal(0, 1, n)
    k = 6; out = np.zeros(n)
    for i in range(k):                                                                    # the band climbs to the peak and falls again
        c = lo * (hi / lo) ** ((i + 0.5) / k); w = np.exp(-((np.log(c / lo) / np.log(hi / lo) - 0.15 - 0.7 * e) / 0.22) ** 2); out += _bp(z, c * 0.75, c * 1.35) * w
    return _norm(_fade(out * e, 0.01, 0.03), 0.4)


def thud(seed=1, f=58.0):
    r = np.random.default_rng(seed); n, t = _t(0.55)
    return _norm(np.sin(TAU * np.cumsum(f + 50 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.13) + _bp(r.normal(0, 1, n), 120, 900) * np.exp(-t / 0.02) * 0.4, 0.5)


def strike(seed=1):
    """A word is struck out: one dry stroke of a pen on thick paper."""
    r = np.random.default_rng(seed); n, t = _t(0.26); u = t / 0.26
    return _norm(_bp(r.normal(0, 1, n), 900, 5200) * np.sin(np.pi * np.clip(u * 1.25, 0, 1)) ** 1.5 * (0.7 + 0.3 * np.sin(TAU * 85 * t)) + 0.8 * np.sin(TAU * 90 * t) * np.exp(-((t - 0.17) / 0.03) ** 2), 0.4)


def problem(seed=1, n_=1):
    """A new problem: n low wooden knocks, close together, and a soft body under the last."""
    r = np.random.default_rng(seed); n, t = _t(0.9); x = np.zeros(n)
    for i in range(n_):
        q = int((0.14 - 0.0 + 0.105 * (i - n_ + 1)) * SR) if n_ > 1 else int(0.14 * SR); q = max(0, q); tt = t[: n - q]; last = i == n_ - 1
        x[q:] += _modes(tt, r, [(392, 0.07, 1), (1010, 0.03, 0.45), (1890, 0.014, 0.25)]) * (1 if last else 0.55) + (np.sin(TAU * 73.4 * tt) * np.exp(-tt / 0.18) * 0.9 if last else 0)
    return _norm(x, 0.42)


def tick(seed=1, f=2600.0, d=0.012):
    """An electron hits a molecule: a tiny glassy tick."""
    r = np.random.default_rng(seed); n, t = _t(0.16)
    return _norm(np.sin(TAU * f * t) * np.exp(-t / d) + 0.4 * np.sin(TAU * f * 2.31 * t) * np.exp(-t / (d * 0.4)) + _hp(r.normal(0, 1, n), 3000) * np.exp(-t / 0.0012) * 0.5, 0.35)


def note(seed=1, f=440.0, hard=1.0, dur=0.9):
    """An ion bumps a molecule: a small wooden bar with a felt head. Harder is brighter."""
    r = np.random.default_rng(seed); n, t = _t(dur)
    x = np.sin(TAU * f * t) * np.exp(-t / 0.20) + 0.32 * hard * np.sin(TAU * f * 3.93 * t) * np.exp(-t / 0.045) + 0.12 * hard * np.sin(TAU * f * 9.2 * t) * np.exp(-t / 0.012)
    return _fade(x + _bp(r.normal(0, 1, n), 500, 3200) * np.exp(-t / 0.004) * 0.35 * hard, 0.0008, 0.1) * 0.35


def zoom(seed=1, dur=1.2, up=True):
    """Down into the small world (or back out of it): air that closes in, and a low tone that slides."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; u = u if up else 1 - u
    f = 70 * (2.6 ** u); x = np.sin(TAU * np.cumsum(f) / SR) * 0.5 + 0.2 * np.sin(TAU * np.cumsum(f * 2.01) / SR)
    return _norm((x + _bp(r.normal(0, 1, n), 300, 2400) * 0.5 * u ** 1.5) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.4, 0.4)


def switch(seed=1):
    """The high voltage comes on: a relay, and a field that stands up."""
    r = np.random.default_rng(seed); n, t = _t(0.5)
    return _norm(_modes(t, r, [(1450, 0.008, 1), (620, 0.018, 0.8), (210, 0.03, 0.6)]) + _hp(r.normal(0, 1, n), 2000) * np.exp(-t / 0.002) * 0.6, 0.42)


def field(seed=1, dur=3.0, a=0.6, b=0.5, f=110.0):
    """A strong electric field: a low, even, almost dry hum that leans in, with the corona's hiss on top."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    x = sum(np.sin(TAU * f * k * t + k) * g for k, g in ((1, 1), (2, 0.6), (3, 0.22), (4, 0.16), (6, 0.07))) * (0.7 + 0.3 * np.sin(TAU * 0.9 * t)) * 0.35 + _bp(r.normal(0, 1, n), 3800, 9500) * 0.22 * (0.3 + 0.7 * u)
    return _fade(x, a, b) * 0.22


def charged(seed=1, dur=1.0):
    """The ball swings over to the plate: a string that tightens."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    return _norm((np.sin(TAU * np.cumsum(150 * 2 ** (u * 0.7)) / SR) * 0.6 + _bp(r.normal(0, 1, n), 500, 2200) * 0.35) * np.sin(np.pi * u) ** 1.2, 0.32)


def creak(seed=1, dur=0.5, f=240.0):
    """Cord or rope taking a load."""
    r = np.random.default_rng(seed); n, t = _t(dur); rate = 38 + 30 * np.sin(np.pi * t / dur); ph = np.cumsum(rate) / SR
    pulse = np.exp(-((ph % 1) / 0.08)); return _norm(_bp(pulse * (1 + 0.3 * r.normal(0, 1, n)), f, f * 7) * np.sin(np.pi * t / dur) ** 1.2, 0.3)


def can(seed=1):
    """A full drinks can touched down on metal: dull, with a thin ring."""
    r = np.random.default_rng(seed); n, t = _t(0.45)
    return _norm(_modes(t, r, [(310, 0.05, 1), (905, 0.03, 0.5), (2210, 0.05, 0.22), (3480, 0.03, 0.12)]) + _bp(r.normal(0, 1, n), 300, 3000) * np.exp(-t / 0.006) * 0.6, 0.4)


def peel(seed=1, dur=1.2):
    """Thin film drawn off a frame of ribs: it crackles over each one."""
    r = np.random.default_rng(seed); n, t = _t(dur); x = _bp(r.normal(0, 1, n), 1800, 9000) * _wob(r, dur, n, 0.02, 0.0) ** 2 * 0.8
    for q in np.linspace(0.1, dur - 0.12, 13):
        i = int(q * SR); m = int(0.03 * SR); tt = np.arange(m) / SR; x[i:i + m] += _bp(r.normal(0, 1, m), 700, 5000) * np.exp(-tt / 0.005) * 2.2
    return _norm(x * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.5, 0.35)


def slot(seed=1, f=700.0):
    """A row of wires slides in and clicks home: light wood and a taut wire."""
    r = np.random.default_rng(seed); n, t = _t(0.5)
    x = _bp(r.normal(0, 1, n), 1500, 6000) * np.exp(-((t - 0.06) / 0.035) ** 2) * 0.45; q = int(0.11 * SR); tt = t[: n - q]
    x[q:] += _modes(tt, r, [(f, 0.10, 0.6), (f * 2.76, 0.05, 0.3), (330, 0.03, 0.9)]) + _hp(r.normal(0, 1, n - q), 1500) * np.exp(-tt / 0.002) * 0.5
    return _norm(x, 0.36)


def shell(seed=1, dur=0.9):
    """The nose comes open: a light shell that slides along itself."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    x = _bp(r.normal(0, 1, n), 700, 3600) * np.sin(np.pi * np.clip(u, 0, 1)) ** 0.8 * _wob(r, dur, n, 0.015, 0.4); q = int(0.9 * dur * SR); tt = t[: n - q]
    x[q:] += _modes(tt, r, [(420, 0.03, 2.2), (980, 0.015, 1.2)]); return _norm(x, 0.3)


def climb(seed=1, dur=2.0, f0=98.0, f1=784.0):
    """200 volts on their way to 40,000: a converter's whine that climbs in six steps, one for each stage of its ladder."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = np.clip(t / (dur * 0.86), 0, 1) * 6; k = np.minimum(np.floor(u), 5); s = np.clip((u - k) / 0.28, 0, 1); s = s * s * (3 - 2 * s)
    f = f0 * (f1 / f0) ** ((k + s) / 6); ph = np.cumsum(f) / SR; e = 0.45 + 0.55 * t / dur
    x = (np.sin(TAU * ph) + 0.45 * np.sin(TAU * 2 * ph) + 0.20 * np.sin(TAU * 5 * ph)) * 0.5 * e + _bp(r.normal(0, 1, n), 3500, 9500) * 0.18 * e ** 2
    for i in range(6):
        q = int((i / 6) * dur * 0.86 * SR); m = min(n - q, int(0.05 * SR)); tt = np.arange(m) / SR; x[q:q + m] += _modes(tt, r, [(1250 + 130 * i, 0.006, 0.9), (520, 0.012, 0.6)])
    return _fade(x, 0.05, 0.25) * 0.20


def launch(seed=1):
    """A bungee lets go: a deep twang, a slide along the rail, and then only air."""
    r = np.random.default_rng(seed); n, t = _t(1.5); f = 92 * (1 + 0.5 * np.exp(-t / 0.05))
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.22) + 0.5 * np.sin(TAU * np.cumsum(f * 2.02) / SR) * np.exp(-t / 0.11) + _modes(t, r, [(780, 0.012, 0.7), (1900, 0.006, 0.4)])
    x += _bp(r.normal(0, 1, n), 500, 3800) * np.exp(-((t - 0.24) / 0.13) ** 2) * 1.0 + _bp(r.normal(0, 1, n), 250, 1300) * np.exp(-((t - 0.62) / 0.30) ** 2) * 0.55
    return _norm(x, 0.48)


def pass_(seed=1, dur=0.5):
    """One more flight goes by."""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur
    return _norm(_bp(r.normal(0, 1, n), 380, 2100) * np.sin(np.pi * u) ** 3, 0.3)


def count(seed=1, dur=0.5, k=16, f=1900.0):
    r = np.random.default_rng(seed); n, t = _t(dur + 0.06); x = np.zeros(n)
    for i in range(k):
        q = int(dur * (i / k) ** 0.9 * SR); m = min(n - q, int(0.03 * SR)); tt = np.arange(m) / SR; x[q:q + m] += np.sin(TAU * f * (1 + 0.004 * i) * tt) * np.exp(-tt / 0.004)
    return _norm(x, 0.25)


def chime(seed=1, f=880.0):
    n, t = _t(1.8)
    return _fade(np.sin(TAU * f * t) * np.exp(-t / 0.5) + 0.25 * np.sin(TAU * f * 2 * t) * np.exp(-t / 0.25) + 0.10 * np.sin(TAU * f * 4.02 * t) * np.exp(-t / 0.08), 0.002, 0.3) * 0.3


SOUNDS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_") and k not in ("butter", "sosfilt", "Path")}
LIFT = {'ion': 5, 'hall': 3, 'field': 4, 'breeze': 3, 'slot': 5, 'creak': 4, 'peel': 4, 'shell': 5, 'climb': 4, 'can': 3, 'charged': 3, 'switch': 3}          # dB: what is quiet by nature must still be heard on a phone
PENTA = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.26, 739.99, 880.0, 987.77, 1174.66]      # D major pentatonic


# ================================================================== where they land
def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; cuts = d["shots"]["cuts"]; S = dict(cuts); E = {n: e for (n, _), e in zip(cuts, [t for _, t in cuts[1:]] + [D])}
    C = []; add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    L = lambda n: E[n] - S[n]

    # ---- the plane, from the last shot round into the hook without a seam: a hall, a soft breath, a few crackles
    w = D - S["last"] + S["prop"]; add(S["last"] - 0.05, "hall", -8, 1, dur=w + 0.1, a=0.3, b=0.08); add(S["last"] - 0.05, "ion", -3, 1, dur=w + 0.1, a=0.3, b=0.10, crackle=7)
    add(0.02, "whoosh", -7, 1, dur=1.7, lo=150, hi=1500, peak=0.5); add(2.2, "whoosh", -14, 2, dur=1.5, lo=200, hi=1800)
    q = A["propeller"] - 0.10; add(q, "prop", -3, 2, dur=A["propeller"] + 0.30 - q, a=0.06, b=0.05); add(A["propeller"] + 0.20, "strike", -3, 1)                 # the noise each word stands for, struck out with it
    q = A["jet0"] - 0.26; add(q, "jet", -3, 2, dur=A["jet0"] + 0.27 - q, a=0.08, b=0.05); add(A["jet0"] + 0.16, "strike", -3, 2)
    # ---- what loud means
    add(S["prop"] - 0.04, "prop", 6, 1, dur=L("prop") + 0.10, a=0.03, b=0.06); add(S["jet"] - 0.03, "jet", 5, 1, dur=L("jet") + 0.08, a=0.04, b=0.06)
    t0 = S["cart"] - 0.04; add(t0, "prop", 4, 3, dur=E["cart"] - t0 + 0.03, a=0.05, b=0.05); add(A["pushes1"] - 0.25, "whoosh", 0, 3, dur=1.4, lo=120, hi=1200, peak=0.7)
    t0 = S["still"] - 0.02; add(t0, "prop", 6, 4, dur=A["nothing"] + 0.45 - t0, a=0.03, b=0.05, down=(0.12, A["nothing"] + 0.35 - t0)); add(A["first"] - 0.14, "problem", 2, 1, n_=1)
    # ---- electricity pulls on a charge
    add(S["pull"] + 0.05, "switch", -7, 1); add(S["pull"], "field", -11, 1, dur=L("pull") + 0.05, a=0.5, b=0.15, f=110.0); add(A["pulls1"] - 0.15, "charged", -4, 1, dur=1.1); add(A["charge1"] - 0.02, "chime", -12, 1, f=587.33)
    # ---- down among the molecules
    add(S["neutral"] - 0.35, "zoom", -5, 1, dur=1.3); add(S["neutral"], "breeze", -12, 1, dur=L("neutral") + 0.1, a=0.3, b=0.3, lo=300, hi=900); add(A["no"] - 0.20, "problem", 2, 2, n_=2)
    r = np.random.default_rng(3)
    for i in range(16):                                                                   # gas at rest: soft bumps, in no order
        add(S["neutral"] + 0.1 + 2.8 * r.random(), "note", -21 - 6 * r.random(), 1, f=PENTA[r.integers(0, 6)], hard=0.2)
    # ---- a wire, a strip, 40,000 volts
    add(S["wire"] - 0.2, "zoom", -7, 2, dur=1.1, up=False); add(S["wire"], "hall", -13, 2, dur=L("wire"), a=0.3, b=0.3)
    add(A["v40"] - 0.06, "switch", -1, 2); add(A["v40"], "field", -6, 2, dur=S["slam"] - A["v40"] + 0.05, a=0.5, b=0.1, f=110.0); add(A["v40"] + 0.06, "count", -12, 1, dur=0.5, k=14)
    add(A["thin"], "tick", -11, 3, f=3200.0); add(A["wider"], "note", -12, 2, f=220.0, hard=0.6); add(A["strong"] - 0.25, "zoom", -4, 3, dur=1.5)
    # ---- one electron, then two, four, eight
    add(S["slam"], "field", -12, 3, dur=E["ions"] - S["slam"], a=0.1, b=0.6, f=110.0); add(S["slam"], "whoosh", -12, 4, dur=0.5, lo=900, hi=5000, peak=0.85)
    for j, q in enumerate([A["slams"], A["into1"] + 0.10, A["knocks"] + 0.02, A["more1"] + 0.12]):
        m = 2 ** j
        for i in range(m):
            add(q + 0.011 * i, "tick", -1 - 3.2 * j, 10 + 7 * j + i, f=1900 * 2 ** ((j * 3 + i % 4) / 12), d=0.016); add(q + 0.011 * i, "note", -2 - 3.0 * j, 11 + i, f=PENTA[(5 + 2 * i) % 12], hard=1.0)
    add(A["leaves"] - 0.15, "whoosh", -13, 5, dur=0.9, lo=300, hi=2600); add(A["ions1"] - 0.05, "chime", -13, 2, f=440.0)
    # ---- so few of them
    add(S["few"] - 0.1, "zoom", -9, 4, dur=1.6, up=False); add(S["few"], "breeze", -13, 2, dur=L("few") + 0.1, a=0.3, b=0.3, lo=250, hi=900); add(A["third"] - 0.19, "problem", 2, 3, n_=3); add(A["few"], "note", -6, 1, f=880.0, hard=0.5, dur=0.9)
    add(S["across"] - 0.1, "whoosh", -10, 6, dur=0.9); add(S["across"], "field", -9, 4, dur=L("across") + 0.05, a=0.2, b=0.2, f=146.83); add(A["negative"] - 0.04, "switch", -9, 3); add(A["pulls2"] - 0.1, "whoosh", -7, 7, dur=1.15, lo=260, hi=3000, peak=0.75)
    # ---- the handover: every bump of the red ion is a note (the simulation's own moments), everything it has pushed on is a softer one, and together they become the wind
    g = json.loads(GAS.read_text()); a = S["bump"]; end = E["bump"]; kid = [h for h in g["hit"] if h[3] > 1.2 and a + h[0] < end]
    for i, h in enumerate(h for h in g["ion"] if a + h[0] < end):
        add(a + h[0], "note", -1 if i % 3 else 1, 20 + i, f=PENTA[[5, 7, 8, 7, 10, 8, 5, 8, 10, 12, 10, 8, 12, 13, 12, 10][i % 16]], hard=1.0); add(a + h[0], "thud", -13, 2, f=70.0)
    for i, h in enumerate(kid[:: max(1, len(kid) // 150)]):
        add(a + h[0], "note", -21 + 5 * h[0] / 3.7, 40 + i % 24, f=PENTA[(i * 5 + int(h[3] * 3)) % 16], hard=0.3, dur=0.5)
    add(S["bump"], "breeze", -8, 3, dur=E["flow"] - S["bump"] + 0.05, a=3.0, b=0.25); add(A["millions"] - 0.05, "count", -9, 2, dur=0.55, k=26, f=2400.0)
    add(S["flow"] - 0.15, "whoosh", -1, 8, dur=2.3, lo=130, hi=1700, peak=0.62); add(S["flow"], "breeze", 0, 4, dur=L("flow") + 0.1, a=0.7, b=0.2)
    # ---- ionic wind: the same cart as the propeller's, and how little it says
    add(S["cart2"] - 0.05, "ion", -1, 2, dur=L("cart2") + 0.10, a=0.10, b=0.12, crackle=9); add(S["cart2"] - 0.05, "breeze", -4, 5, dur=L("cart2") + 0.1, a=0.1, b=0.12); add(A["ionic"] - 0.02, "chime", -9, 3, f=739.99)
    add(S["fly2"] - 0.05, "hall", -9, 3, dur=L("fly2") + 0.1, a=0.1, b=0.1); add(S["fly2"] - 0.05, "ion", -2, 3, dur=L("fly2") + 0.1, a=0.1, b=0.12, crackle=7); add(S["fly2"] - 0.15, "whoosh", -4, 9, dur=1.6, lo=150, hi=1600, peak=0.4)
    # ---- a can of soda
    add(S["soda"] - 0.02, "ion", -6, 4, dur=L("soda"), a=0.1, b=0.2, crackle=5); add(A["harder"] - 0.1, "creak", -8, 1, dur=0.6); add(A["can"] - 0.08, "creak", -5, 2, dur=0.45, f=320.0); add(A["can"] + 0.06, "can", -3, 1); add(A["soda"] + 0.20, "can", -7, 2); add(A["soda"] + 0.48, "can", -13, 3)
    # ---- weight: skin off, rows in, nose open
    add(S["weight"] - 0.05, "hall", -14, 4, dur=S["volts"] - S["weight"], a=0.2, b=0.4); add(A["last"] - 0.19, "problem", 2, 4, n_=4); add(S["weight"] + 0.35, "peel", -4, 1, dur=1.35)
    add(A["wings"] - 0.15, "breeze", -5, 6, dur=E["lift"] - A["wings"] + 0.2, a=0.3, b=0.2); add(A["lifting"] - 0.35, "whoosh", -6, 10, dur=0.9, lo=180, hi=1600)
    for k in range(8):                                                                    # the rows slide in from the top, one after the other
        add(A["rows"] - 0.13 + k * 0.115, "slot", -4 - 0.5 * k, 1 + k, f=587.33 * 2 ** (-[0, 2, 3, 5, 7, 8, 10, 12][k] / 12))
    add(S["pod"] - 0.15, "whoosh", -12, 11, dur=0.7); add(A["nose"] - 0.05, "shell", -3, 1, dur=A["holds"] + 0.55 - A["nose"]); add(A["batteries"] - 0.03, "thud", -9, 3, f=66.0)
    add(A["turns"] - 0.1, "switch", -5, 4); add(A["v200"] + 0.05, "climb", -1, 1, dur=S["launch"] - A["v200"] - 0.1); add(A["v40b"] + 0.50, "chime", -10, 4, f=587.33)
    # ---- 2018
    add(S["launch"] - 0.05, "hall", -6, 5, dur=E["ten"] - S["launch"] + 0.1, a=0.1, b=0.2); add(S["launch"] + 0.10, "launch", 1, 1); add(S["launch"] + 0.4, "ion", -3, 5, dur=E["level"] - S["launch"] - 0.3, a=0.5, b=0.2, crackle=8)
    add(S["level"] - 0.15, "whoosh", -5, 12, dur=1.5, lo=150, hi=1500, peak=0.4); add(A["flew"] + 0.1, "count", -13, 3, dur=A["metres"] - A["flew"] - 0.1, k=10, f=1500.0); add(A["metres"] + 0.02, "chime", -11, 5, f=880.0)
    for i in range(10):                                                                   # ten flights
        add(S["ten"] - 0.45 + i * 0.105, "pass_", -7 + 0.3 * i, 1 + i, dur=0.42); add(S["ten"] - 0.25 + i * 0.105, "note", -11, 30 + i, f=PENTA[3 + i], hard=0.7)
    # ---- a person's weight on the same thread
    add(S["seat"] - 0.05, "ion", -5, 6, dur=L("seat") + 0.1, a=0.1, b=0.3, crackle=6); add(A["thrust"] - 0.55, "creak", -4, 3, dur=0.7, f=210.0); add(A["thrust"] + 0.25, "creak", -7, 4, dur=0.6, f=260.0); add(A["efficiency"] - 0.05, "thud", -7, 4); add(A["people"] - 0.1, "creak", -9, 5, dur=0.5)
    add(S["last"] - 0.2, "whoosh", -4, 13, dur=1.5, lo=150, hi=1500, peak=0.5); add(A["prove"], "chime", -13, 6, f=739.99); add(A["thing"], "chime", -12, 7, f=987.77)
    return C


def render_track(total_s: float) -> np.ndarray:
    """All cues; whatever rings past the end wraps round onto the start (the film loops)."""
    n = int(round(total_s * SR)); out = np.zeros(2 * n + 8 * SR, np.float32); memo = {}
    for t0, name, db, seed, kw in cue_sheet():
        key = (name, seed, tuple(sorted(kw.items())))
        if key not in memo:
            memo[key] = np.asarray(SOUNDS[name](seed, **kw), np.float32)
        x = memo[key] * 10 ** ((db + LIFT.get(name, 0)) / 20); i = int(round(t0 * SR)) % n; out[i:i + len(x)] += x
    head = out[:n].copy()
    for k in range(n, len(out), n):
        seg = out[k:k + n]; head[: len(seg)] += seg
    return head


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text()); x = render_track(d["duration"]); (ROOT / "audio").mkdir(exist_ok=True); sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}; level in each shot (dB):")
    cuts = d["shots"]["cuts"] + [["end", d["duration"]]]
    print("  " + "  ".join(f"{n} {20 * np.log10(np.sqrt((x[int(t * SR):int(u * SR)] ** 2).mean()) + 1e-9):.0f}" for (n, t), (_, u) in zip(cuts, cuts[1:])))
