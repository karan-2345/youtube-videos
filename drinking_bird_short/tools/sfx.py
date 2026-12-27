"""
tools/sfx.py -- the sounds of the drinking bird: glass, water, felt, brass, vapour. Everything is synthesized here (numpy/scipy, no samples).

render_track(total) -> mono track. The bird's own motion (renders/cache/sim.json, made by tools/simexport.mjs) times its dips, drips and pivot
ticks; words and cuts time the rest. Whatever rings past the end is folded back onto the start, so the track loops.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48_000
ROOT = Path(__file__).resolve().parents[1]
rng = np.random.default_rng


def _t(d): return np.arange(int(d * SR)) / SR
def _f(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x)
def _bp(x, lo, hi, order=2): return _f(x, "bandpass", [lo, hi], order)
def _norm(x, p=.5): return x * (p / (np.abs(x).max() + 1e-9))


def _ends(x, a=.004, b=.03):
    n, m = max(1, int(a * SR)), max(1, int(b * SR)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x


def _swell(t, d, a=.35, b=.4):
    """rises over the first part of d, falls over the last"""
    u = t / d; s = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); return s(u / a) * s((1 - u) / b)


def _moving(noise, f, q=1.2):
    """noise through a band whose centre moves along f(t): blocks of a state-variable filter"""
    lo = bp = 0.0; out = np.empty_like(noise); g = 2 * np.sin(np.pi * np.minimum(f, 7500) / SR); k = 1 / q
    for i in range(len(noise)):
        lo += g[i] * bp; hi = noise[i] - lo - k * bp; bp += g[i] * hi; out[i] = bp
    return out


# ================================================================ the instruments
def bubble(f, d=.09, up=.35):
    """one bubble of air in water: a sine that rises as it dies (Minnaert)"""
    t = _t(d * 5); return np.sin(2 * np.pi * np.cumsum(f * (1 + up * (1 - np.exp(-t / d)))) / SR) * np.exp(-t / d) * np.minimum(1, t / .0015)


def plop(seed=1, big=1.0):
    """the beak meets the water"""
    r, t = rng(seed), _t(1.1); x = np.zeros_like(t)
    for at, f, a, d in ((0, 430, .9, .045), (.035, 690, .6, .032), (.085, 960, .34, .026), (.15, 780, .22, .03), (.24, 1250, .12, .02)):
        b = bubble(f * (1 + .06 * r.standard_normal()) / big ** .4, d, .55) * a; i = int(at * SR); x[i:i + len(b)] += b[:len(x) - i]
    s = _bp(r.standard_normal(len(t)), 900, 5200) * np.exp(-t / .055) * .20 + _bp(r.standard_normal(len(t)), 300, 1400) * np.exp(-t / .16) * .12
    return _ends(_norm(x + s))


def drip(seed=1):
    r = rng(seed); f = r.uniform(1050, 1750); b = bubble(f, .030, .42); x = np.pad(b, (0, 9600)); n = len(x); e = bubble(f * 1.31, .018, .3) * .3; x[1500:1500 + len(e)] += e[:n - 1500]
    x += _bp(r.standard_normal(n), 2500, 8000) * np.exp(-np.arange(n) / SR / .008) * .10; return _norm(x)


def ting(seed=1, f=2350, d=1.3, soft=1.0):
    """thin glass touched: partials of a small bowl, each a close pair that beats"""
    r, t = rng(seed), _t(d * 2.4); x = np.zeros_like(t)
    for k, a, q in ((1, 1, 1), (2.32, .50, .62), (4.25, .26, .36), (6.63, .13, .22), (9.38, .06, .14)):
        for s in (-1, 1): x += a * np.sin(2 * np.pi * f * k * (1 + s * .0011) * t + r.uniform(0, 6.28)) * np.exp(-t / (d * q * .42)) * .5
    x += _bp(r.standard_normal(len(t)), 3000, 11000) * np.exp(-t / .003) * .25; return _ends(_norm(_f(x, "low", 9500 * soft)))


def cloche(seed=1):
    """a heavy glass dome set down on stone"""
    r, t = rng(seed), _t(2.4); x = sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / q) for f, a, q in ((416, .7, .55), (418.2, .5, .6), (1012, .45, .34), (1016, .3, .3), (1840, .22, .2), (2890, .10, .12)))
    x += np.sin(2 * np.pi * (74 + 40 * np.exp(-t / .02)) * t) * np.exp(-t / .07) * .9 + _bp(r.standard_normal(len(t)), 500, 3500) * np.exp(-t / .012) * .5
    b = _bp(r.standard_normal(len(t)), 1500, 5000) * np.exp(-np.maximum(0, t - .075) / .01) * (t > .075) * .12; return _ends(_norm(x + b))


def pivot(seed=1):
    """the brass axle rolls in its fork: two dry little ticks"""
    r, t = rng(seed), _t(.16); x = np.zeros_like(t)
    for at, a in ((0, 1), (.028 + .012 * r.random(), .45)):
        u = np.maximum(0, t - at); on = t >= at; x += on * a * (_bp(r.standard_normal(len(t)), 1800, 6000) * np.exp(-u / .003) + .5 * np.sin(2 * np.pi * 3150 * u) * np.exp(-u / .012) + .35 * np.sin(2 * np.pi * 1220 * u) * np.exp(-u / .010))
    return _ends(_norm(x), .001)


def squeak(seed=1, d=.34):
    """a very small creak as the bird leans over"""
    r, t = rng(seed), _t(d); f = 1; ph = 2 * np.pi * np.cumsum(520 + 160 * t / d + 25 * np.sin(2 * np.pi * 11 * t)) / SR; x = np.tanh(3 * np.sin(ph)) * (.5 + .5 * np.sin(2 * np.pi * 46 * t) ** 2); return _ends(_norm(_bp(x, 900, 4200) * _swell(t, d)), .02)


def gurgle(seed=1, d=1.2, lo=240, hi=760, rate=17, rise=0.0):
    """liquid and vapour changing places in a glass tube"""
    r, t = rng(seed), _t(d + .5); x = np.zeros_like(t); s = 0.03
    while s < d:
        u = s / d; f = r.uniform(lo, hi) * 2 ** (rise * u); b = bubble(f, r.uniform(.028, .06), r.uniform(.15, .5)) * r.uniform(.35, 1) * (np.sin(np.pi * min(1, u * .9 + .08)) ** .6); i = int(s * SR); m = min(len(b), len(x) - i); x[i:i + m] += b[:m]; s += r.exponential(1 / rate) + .012
    body = _bp(r.standard_normal(len(t)), lo, hi * 1.6) * _swell(np.minimum(t, d), d) * .10; x = x + body
    return _ends(_norm(x + .5 * _bp(x, 1300, 1900)))                                                    # the tube's own ring


def climb(seed=1, d=2.6, f0=170, f1=420):
    """liquid rising in a narrow glass: the note of the air above it goes up"""
    r, t = rng(seed), _t(d); f = f0 * (f1 / f0) ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sin(ph) + .28 * np.sin(2 * ph) + .10 * np.sin(3.01 * ph)) * (.85 + .15 * np.sin(2 * np.pi * 5.1 * t))
    n = _moving(r.standard_normal(len(t)), f * 2.4, 4) * .30; return _ends(_norm((x * .6 + n) * _swell(t, d, .3, .25)), .05, .1)


def evaporate(seed=1, d=3.0, rate=26):
    """water leaving as vapour: a breath of air with fine high grains in it"""
    r, t = rng(seed), _t(d); x = _bp(r.standard_normal(len(t)), 4200, 11000) * (.7 + .3 * np.sin(2 * np.pi * .7 * t + 1)) * .16
    for _ in range(int(rate * d)):
        i = int(r.uniform(0, d - .2) * SR); f = r.choice([2093, 2349, 2637, 3136, 3520, 4186]) * r.choice([1, 1, 2]); u = _t(.16); x[i:i + len(u)] += np.sin(2 * np.pi * f * (1 + .05 * u) * u) * np.exp(-u / .035) * np.minimum(1, u / .006) * r.uniform(.03, .12)
    return _ends(_norm(x * _swell(t, d, .25, .35)), .05, .1)


def cooling(seed=1, d=2.2):
    """a cold, glassy veil that sinks a little"""
    r, t = rng(seed), _t(d); x = np.zeros_like(t)
    for f in (1760, 2093, 2637, 3520):
        for s in (-1, 1): x += np.sin(2 * np.pi * np.cumsum(f * (1 - .03 * t / d) * (1 + s * .0018)) / SR + r.uniform(0, 6)) / (f / 1760)
    return _ends(_norm(x * _swell(t, d, .45, .5)), .05, .2)


def dew(seed=1, d=2.4, n=13):
    """vapour turns to drops on cold glass: tiny tuned taps, denser and lower as it goes"""
    r, x = rng(seed), np.zeros(int((d + .8) * SR)); S = [3520, 3136, 2637, 2349, 2093, 1760, 1568]
    for k in range(n):
        u = (k + r.uniform(0, .7)) / n; f = S[min(6, int(u * 7))] * r.choice([1, 1, 1.5]); g = _t(.6); y = (np.sin(2 * np.pi * f * g) + .3 * np.sin(2 * np.pi * f * 2.76 * g) * np.exp(-g / .03)) * np.exp(-g / .11) * np.minimum(1, g / .001); i = int(u * d * SR); m = min(len(y), len(x) - i); x[i:i + m] += y[:m] * r.uniform(.4, 1)
    return _ends(_norm(x))


def pressure(seed=1, d=2.0, f0=52, f1=88):
    """a soft push from below"""
    r, t = rng(seed), _t(d); f = f0 * (f1 / f0) ** ((t / d) ** 1.4); ph = 2 * np.pi * np.cumsum(f) / SR; x = np.sin(ph) + .45 * np.sin(2 * ph) + .22 * np.sin(3 * ph) + .12 * np.sin(4 * ph); n = _moving(r.standard_normal(len(t)), 180 + 420 * (t / d) ** 2, 1.4) * .32
    return _ends(_norm((x * .5 + n) * _swell(t, d, .65, .22)), .05, .1)


def rush(seed=1, d=1.9):
    """vapour runs up the tube"""
    r, t = rng(seed), _t(d); f = 420 + 1900 * (t / d) ** 1.2; x = _moving(r.standard_normal(len(t)), f, 3.2) * _swell(t, d, .3, .35) * (.7 + .3 * np.sin(2 * np.pi * (6 + 5 * t) * t)); return _ends(_norm(x), .03, .1)


def whoosh(seed=1, d=.8, lo=260, hi=1500, back=False):
    r, t = rng(seed), _t(d); u = t / d; u = 1 - u if back else u; f = lo * (hi / lo) ** np.sin(np.pi * np.clip(u, 0, 1) * .75); return _ends(_norm(_moving(r.standard_normal(len(t)), f, 1.1) * _swell(t, d, .45, .5)), .02, .06)


def felt(seed=1, d=.9):
    """wool drawn round glass"""
    r, t = rng(seed), _t(d); g = _f(np.abs(r.standard_normal(len(t))), "low", 38); g = g / g.max(); return _ends(_norm(_bp(r.standard_normal(len(t)), 350, 2600) * g ** 2 * _swell(t, d, .3, .4)), .02, .06)


def room(seed=1, d=8.0):
    r = rng(seed); n = int(d * SR); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); X *= (f > 60) / (1 + (f / 260) ** 1.35); return _norm(np.fft.irfft(X, n))     # made in the frequency domain: loops by itself


SOUNDS = {k: v for k, v in dict(globals()).items() if callable(v) and not k.startswith("_") and k not in ("butter", "sosfilt", "Path", "rng")}


# ================================================================ where they go: [time, sound, dB, arguments]
def cue_sheet() -> list:
    d = json.loads((ROOT / "renders/cache/scene.json").read_text()); A, D, c = d["anchors"], d["duration"], d["shots"]["cuts"]; M = json.loads((ROOT / "renders/cache/sim.json").read_text())
    st = {n: t for n, t in c}; en = {n: t for (n, _), t in zip(c, [x[1] for x in c[1:]] + [D])}; Q = []; add = lambda t, s, db, **k: Q.append([t, s, db, k])

    # ---- the free-running bird: its dip, the liquid running back, the drips, and the pivot at each pass through upright
    th = np.array(M["cy"]); ups = [(i / 100, abs(th[i + 1] - th[i]) * 100) for i in range(len(th) - 1) if th[i] * th[i + 1] <= 0]
    def cycle(shot, hit0, db=0.0):
        for k in range(-3, 6):
            h = hit0 + 4 * k; a, b = st[shot], en[shot]; z = int(abs(h) * 100) + k
            if a <= h < b: add(h, "plop", -9 + db, seed=20 + z); add(h - .03, "ting", -33 + db, seed=z, f=2480, d=.5)
            if a <= h + .32 < b and b - h > .7: add(h + .28, "gurgle", -20 + db, seed=30 + z, d=min(.85, b - h - .3), lo=300, hi=820)
            for i in range(2):
                if a <= h + 1.02 + .11 * i < b: add(h + 1.02 + i * .11 + .085 + .03 * i, "drip", -19 - 3 * i + db, seed=40 + z + i)
            for u, v in ups:
                t = h - M["hit"] + u
                if a <= t < b and v > .25: add(t, "pivot", -29 + db + min(6, 3 * v), seed=int(u * 100))
    cycle("hook", M["hit"]); cycle("last", D + M["hit"]); cycle("again", A["again"] - .46, -2); cycle("engine", A["warmth"] - .35, -3); cycle("notperp", A["perpetual"] + .62, -1)

    # ---- no motor, no battery: the parts lift off the glass, hang, and leave
    add(st["explode"] - .10, "whoosh", -22, seed=3, d=.55)
    add(A["sealed"] + .18, "whoosh", -17, seed=4, d=1.0, lo=240, hi=1100); add(A["nomotor"], "pivot", -20, seed=5); add(A["nomotor"] + .16, "ting", -25, seed=6, f=1980, d=.7); add(A["nobattery"], "pivot", -20, seed=7); add(A["nobattery"] + .14, "ting", -25, seed=8, f=2220, d=.7)
    add(A["just"] + .05, "whoosh", -18, seed=9, d=1.0, lo=300, hi=1700); add(A["glass"], "ting", -15, seed=10, f=1568, d=2.0)
    # ---- the red liquid rocks in its bulb
    for i, (o, g) in enumerate(((.0, -17), (.72, -20), (1.35, -22))): add(st["ruby"] + .05 + o, "gurgle", g, seed=60 + i, d=.55, lo=170, hi=420, rate=11)
    # ---- felt, then water in it
    add(st["felt"] - .05, "whoosh", -25, seed=11, d=.6); add(A["wrapped"] - .50, "felt", -13, seed=12, d=1.25); add(A["wrapped"] + .62, "drip", -22, seed=13)
    for i, o in enumerate((.12, .47, .95, 1.22)): add(st["wetfelt"] + o, "drip", -21 - i, seed=70 + i)
    # ---- evaporation, the cold head
    add(st["macro"] - .15, "evaporate", -14, seed=14, d=2.9); add(A["carries"] - .1, "cooling", -23, seed=15, d=2.0); add(st["cool"] - .1, "evaporate", -21, seed=16, d=2.2, rate=16); add(A["cooler"] - .35, "cooling", -19, seed=17, d=1.9); add(A["body"] - .30, "pressure", -21, seed=18, d=1.2, f0=66, f1=74)
    # ---- inside
    add(st["inside"] - .1, "whoosh", -22, seed=19, d=.7); add(A["space"], "evaporate", -21, seed=21, d=3.2, rate=10); add(A["cool"] - .15, "cooling", -20, seed=22, d=2.2)
    add(A["condenses"] - .1, "dew", -16, seed=23, d=2.5); add(A["drops"] - .2, "climb", -22, seed=24, d=1.1, f0=300, f1=170); add(A["warmer"] - .15, "pressure", -15, seed=25, d=2.0); add(A["pushes"] - .05, "gurgle", -17, seed=26, d=1.4, lo=150, hi=360, rate=9)
    add(st["climb"], "climb", -15, seed=27, d=st["mass"] - st["climb"] + .1, f0=175, f1=390); add(st["climb"] + .2, "gurgle", -24, seed=28, d=1.9, lo=260, hi=620, rate=8)
    # ---- the weight goes up, and over it goes
    add(A["center"], "ting", -24, seed=29, f=1318, d=1.2); add(A["center"] + .6, "climb", -21, seed=31, d=2.6, f0=196, f1=330); add(A["topheavy"] - .05, "squeak", -24, seed=32, d=.42); add(A["topheavy"] + .42, "squeak", -26, seed=33, d=.30); add(A["tips"] - .10, "whoosh", -15, seed=34, d=1.0, lo=200, hi=950); add(A["tips"] - .02, "pivot", -18, seed=35)
    h = M["story"][0]; add(h, "plop", -5, seed=36, big=1.35); add(h - .02, "ting", -27, seed=37, f=1890, d=.8)
    # ---- the reset
    add(A["bottom"], "pressure", -24, seed=38, d=1.4, f0=60, f1=66); add(A["lifts"] + .02, "gurgle", -13, seed=39, d=.8, lo=240, hi=700, rate=20); add(A["lifts"] + .10, "plop", -21, seed=41, big=.8)
    add(A["rushes"] - .05, "rush", -13, seed=42, d=1.9)
    for i in range(4): add(A["rushes"] + .02 + i * .46, "gurgle", -15, seed=43 + i, d=.42, lo=280, hi=640, rate=20, rise=.7)
    add(A["evens"] + .08, "climb", -24, seed=47, d=1.2, f0=230, f1=226); add(A["liquid3"] - .02, "gurgle", -11, seed=48, d=A["down_e"] - A["liquid3"] + .25, lo=200, hi=640, rate=19, rise=-.7)
    # ---- upright again
    add(A["swings"] - .05, "whoosh", -17, seed=49, d=.9, lo=230, hi=1000); add(A["swings"], "pivot", -20, seed=50)
    for i in range(4): add(A["swings"] + .02 + i * .10 + .07 + .015 * i, "drip", -15 - 2 * i, seed=51 + i)
    for i in range(3): add(A["swings"] + 1.0 + .55 * i, "pivot", -25 - 2 * i, seed=56 + i)
    add(A["beak"] - .1, "evaporate", -23, seed=57, d=1.7, rate=14); add(A["gotwet"], "drip", -20, seed=58); add(st["again"] - .08, "whoosh", -24, seed=59, d=.6)
    # ---- the heat engine: evaporation above, warmth from the room below
    add(A["powered"] - .1, "evaporate", -19, seed=61, d=2.2); add(A["warmth"] - .3, "pressure", -18, seed=62, d=2.2, f0=58, f1=73)
    # ---- what stops it
    add(st["dry"] - .05, "felt", -21, seed=63, d=.8); add(st["dry"] + .1, "evaporate", -23, seed=64, d=1.1, rate=5); add(st["humid"] - .12, "whoosh", -15, seed=65, d=.85, lo=220, hi=900, back=True); add(st["humid"] + .66, "cloche", -8, seed=66); add(A["humid"] - .2, "evaporate", -23, seed=67, d=2.0, rate=3)
    for i, (o, g) in enumerate(((-1.05, -25), (-.55, -28), (-.12, -31))): add(A["stops"] + o, "pivot", g, seed=68 + i)
    add(st["last"] - .06, "whoosh", -21, seed=72, d=.6)
    return sorted(Q, key=lambda q: q[0])


def render_track(total_s: float) -> np.ndarray:
    n = int(round(total_s * SR)); x = np.zeros(n)
    for t, s, db, kw in cue_sheet():
        y = SOUNDS[s](**kw) * 10 ** (db / 20) * 2; i = int(round(t * SR)) % n; idx = (np.arange(len(y)) + i) % n; x[idx] += y          # round the end and back to the start
    x += np.resize(room(9, total_s), n) * 10 ** (-41 / 20)
    # a small, warm room round everything (circular, so it loops)
    r, t = rng(4), _t(.55); ir = _f(r.standard_normal(len(t)) * np.exp(-t / .10), "low", 5200); ir[:int(.006 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); wet = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, n), n)
    return (x + .20 * wet).astype(np.float32)


if __name__ == "__main__":
    for q in cue_sheet(): print(f"{q[0]:7.2f} {q[1]:10s} {q[2]:5.0f} {q[3]}")
