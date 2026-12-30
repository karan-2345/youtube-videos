"""
tools/sfx.py -- synthesized sound effects (numpy/scipy only, no samples) and the cue sheet that places them (the beam of sound).

What the film itself sounds like: a room full of people talking (murmur), and a tone that climbs until nobody can hear it any more (climb). Ultrasound is never faked as a whine that
stays: it goes up, and it is gone. Everything is placed on the measured word times, the cut list and the listening curves (renders/cache/scene.json).

    render_track(total_s) -> mono float32 at SR
"""

from __future__ import annotations

import json
import math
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


def _fade(x, a=0.004, b=0.03):
    n = len(x); m, k = max(1, int(a * SR)), max(1, int(b * SR))
    x = x.copy(); x[:m] *= np.linspace(0, 1, m); x[n - k:] *= np.linspace(1, 0, k)
    return x


def _wob(r, dur, n, step=0.1, lo=0.75):
    k = np.arange(0, dur + 2 * step, step)
    return np.interp(np.arange(n) / SR, k, r.uniform(lo, 1.0, len(k)))


def _modes(t, r, L):
    return sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) * g for f, d, g in L)


# ================================================================== borrowed
def hiss(seed=1, dur=2.0, lo=1800.0, hi=7500.0, a=0.05, b=0.3):
    """pressed air that escapes"""
    r = np.random.default_rng(seed); n, t = _t(dur); N = r.normal(0, 1, n)
    x = _bp(N, lo, hi) + 0.6 * _bp(N, lo * 0.35, lo * 0.8)
    return _norm(x * _wob(r, dur, n, 0.05, 0.8) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), 0.35)


def whoosh(seed=1, dur=0.9, lo=180.0, hi=2200.0, peak=0.55):
    """the camera's own wind: a band that sweeps up and dies away"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; N = r.normal(0, 1, n); x = np.zeros(n); K = 7
    for k in range(K):
        fc = lo * (hi / lo) ** (k / (K - 1)); y = _bp(N, fc * 0.72, fc * 1.4); x += y / (y.std() + 1e-9) * np.exp(-((u / peak * (K - 1) * 0.8 - k) / 1.6) ** 2)
    e = np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.6)
    return _norm(_fade(x * e), 0.45)


def clink(seed=1, f=1150.0):
    """two turned parts come apart"""
    r = np.random.default_rng(seed); n, t = _t(0.8); j = r.uniform(0.96, 1.04)
    x = _modes(t, r, [(f * j, 0.20, 0.7), (f * 1.72 * j, 0.13, 0.5), (f * 2.63 * j, 0.08, 0.4), (f * 4.1 * j, 0.04, 0.3)]) + _bp(r.normal(0, 1, n), 1800, 9000) * np.exp(-t / 0.004) * 0.9 + _bp(r.normal(0, 1, n), 500, 2400) * np.exp(-t / 0.06) * 0.25
    return _norm(_fade(x, 0.0008, 0.08), 0.42)


def chime(seed=1, f=880.0):
    r = np.random.default_rng(seed); n, t = _t(1.6)
    return _norm(_fade(_modes(t, r, [(f, 0.5, 0.8), (f * 2.01, 0.28, 0.35), (f * 3.02, 0.14, 0.15)]) * np.minimum(1, t / 0.003), 0.001, 0.1), 0.34)


def thud(seed=1):
    r = np.random.default_rng(seed); n, t = _t(0.7)
    return _norm(_fade(np.sin(2 * np.pi * np.cumsum(46 + 74 * np.exp(-t / 0.028)) / SR) * np.exp(-t / 0.17) + _lp(r.normal(0, 1, n), 500) * np.exp(-t / 0.03) * 0.8), 0.5)


# ================================================================== people
def _voice(r, dur, f0):
    """one person talking, words unmade: syllables of buzz through three moving formants, with breaths between the phrases"""
    n, t = _t(dur); out = np.zeros(n); at = r.uniform(0, .5)
    while at < dur - .15:
        for _ in range(int(r.integers(3, 9))):
            d = r.uniform(.09, .24); i = int(at * SR); m = min(int(d * SR), n - i)
            if m < 900: break
            u = np.arange(m) / SR; f = f0 * r.uniform(.86, 1.22) * (1 + r.uniform(-.12, .08) * u / d); ph = np.cumsum(f) / SR; buzz = 2 * (ph % 1) - 1 + r.normal(0, .12, m); y = np.zeros(m)
            for lo, hi, g in ((300, 850, 1.), (900, 2300, .55), (2400, 3300, .22)): c = r.uniform(lo, hi); y += _bp(buzz, c * .87, c * 1.13) * g
            out[i:i + m] += y * np.sin(np.pi * np.minimum(1, u / d)) ** .7 * r.uniform(.5, 1.); at += d * r.uniform(.8, 1.1)
        at += r.uniform(.25, .9)
    return out


def murmur(seed=1, dur=4.0, k=11, a=.4, b=.4, lo=140., hi=2300.):
    """a room full of people talking, some paces away"""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n)
    for _ in range(k): x += _voice(r, dur, r.choice([1., 1.75]) * r.uniform(95, 130)) * r.uniform(.4, 1.)
    y = _hp(_lp(x, hi), lo); w = np.zeros(n)
    for d, g in ((.013, .5), (.029, .45), (.047, .4), (.071, .33), (.103, .25), (.151, .18)): q = int(d * SR); w[q:] += y[: n - q] * g
    return _norm((y + w) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), .42)


def guide(seed=1, dur=1.6):
    """the exhibit that talks: one calm voice, close, thin, without words"""
    r = np.random.default_rng(seed); x = _voice(r, dur, 128.); return _norm(_fade(_hp(_lp(x, 4200), 260), .05, .15), .42)


def step(seed=1):
    """a soft shoe on concrete"""
    r = np.random.default_rng(seed); n, t = _t(.24); return _norm(_bp(r.normal(0, 1, n), 90, 420) * np.exp(-t / .035) + .35 * _bp(r.normal(0, 1, n), 900, 3600) * np.exp(-np.abs(t - .035) / .016), .5)


# ================================================================== waves
def climb(seed=1, dur=1.2, f0=220., f1=15500.):
    """a tone that climbs until it is too high to be heard"""
    n, t = _t(dur); u = t / dur; f = f0 * (f1 / f0) ** (u ** .9); ph = 2 * np.pi * np.cumsum(f) / SR; g = np.minimum(1, t / .05) * np.clip((13500 / f) - .85, 0, 1) ** .7 / (1 + f / 2600); return _norm((np.sin(ph) + .25 * np.sin(ph * .5)) * g, .4)


def wum(seed=1, dur=2.4, rate=2.4, t0=0., f=92., k=.0):
    """slow motion: a push of air on every beat of the disc"""
    r = np.random.default_rng(seed); n, t = _t(dur); ph = (t - t0) * rate; p = ph % 1.; g = np.exp(-p / .22) * np.minimum(1, p / .06) * (ph >= 0); x = np.sin(2 * np.pi * f * (1 + .30 * np.exp(-p / .10)) * t) * g + .5 * _bp(r.normal(0, 1, n), 200, 900) * g; return _norm(_fade(x, .02, .2), .45)


def ripple(seed=1, dur=2., rate=4.2, k=1., f=392.):
    """rings on a sheet of air: a soft drop of tone for each"""
    r = np.random.default_rng(seed); n, t = _t(dur); p = (t * rate) % 1. / rate; i = np.floor(t * rate); x = np.sin(2 * np.pi * f * (1 + .12 * np.exp(-p / .02)) * p) * np.exp(-p / .07) * np.minimum(1, p / .003); return _norm(_fade(x * (1 - .25 * (i % 2)) * k, .01, .12), .4)


def join(seed=1, k=0):
    """one more disc falls in step"""
    n, t = _t(.30); f = 392. * 2 ** ([0, 2, 4, 7, 9][k % 5] / 12 + k // 5); return _norm(np.sin(2 * np.pi * f * t) * np.exp(-t / .07) + .3 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / .02), .4)


def unison(seed=1, dur=3., a=.7, b=.4, f=196.):
    """many small voices on one note: a chord that opens as they add up"""
    r = np.random.default_rng(seed); n, t = _t(dur); x = np.zeros(n)
    for m, g in ((1, 1.), (1.5, .6), (2, .8), (3, .4), (4, .35), (6, .16)):
        for d in (-.05, 0, .06): x += np.sin(2 * np.pi * f * m * 2 ** (d / 12) * t + r.uniform(0, 6)) * g * (np.clip(t / a, 0, 1) ** (.6 + .3 * m))
    return _norm(x * (.8 + .2 * np.cos(2 * np.pi * 4.2 * t)) * np.minimum(1, (dur - t) / b), .36)


def damp(seed=1, dur=.9):
    """two sounds that wipe each other out: a tone and its twin slide against each other and stop"""
    n, t = _t(dur); x = np.sin(2 * np.pi * 330 * t) + np.sin(2 * np.pi * (330 * t + .5 * np.clip(t / (dur * .75), 0, 1))); return _norm(x * np.minimum(1, t / .03) + 1e-6, .36)


def torch(seed=1, dur=1.1):
    """the beam comes down: a soft rush that narrows to a point"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; N = r.normal(0, 1, n); x = _bp(N, 250, 900) * (1 - u) ** 2 + _bp(N, 900, 3200) * np.sin(np.pi * u) ** 2 + .8 * _bp(N, 3000, 9000) * u * (1 - u) ** 1.5 * 2; return _norm(x * np.minimum(1, t / .08) + .5 * np.sin(2 * np.pi * np.cumsum(160 + 420 * u ** 2) / SR) * np.sin(np.pi * u) ** 2 * x.std(), .45)


def hum(seed=1, dur=3., f=98., a=.3, b=.4):
    """a circuit at work"""
    n, t = _t(dur); x = sum(np.sin(2 * np.pi * f * k * t + k) / k ** 1.2 for k in (1, 2, 3, 5, 8)); return _norm(x * (1 + .1 * np.sin(2 * np.pi * 3 * t)) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), .3)


def click(seed=1, f=2200.):
    n, t = _t(.06); return _norm(np.sin(2 * np.pi * f * t) * np.exp(-t / .006) + _hp(np.random.default_rng(seed).normal(0, 1, n), 3000) * np.exp(-t / .0015) * .6, .4)


def bow(seed=1, dur=.6, f0=220., f1=440.):
    """the wave swells or sinks: a glide"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; f = f0 * (f1 / f0) ** (u * u * (3 - 2 * u)); ph = 2 * np.pi * np.cumsum(f) / SR; return _norm((np.sin(ph) + .4 * np.sin(2 * ph) + .15 * np.sin(3 * ph)) * np.sin(np.pi * u) ** .7 + .15 * _bp(r.normal(0, 1, n), 400, 2400) * np.sin(np.pi * u), .4)


def slowdown(seed=1, dur=1.3):
    """time runs down into slow motion"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; f = 420 * (.16) ** (u ** .7); ph = 2 * np.pi * np.cumsum(f) / SR; return _norm((np.sin(ph) + .5 * np.sin(2 * ph) + .25 * _bp(r.normal(0, 1, n), 150, 1200) * (1 - u) * 3) * (1 - u) ** .6 * np.minimum(1, t / .03), .45)


def stretch(seed=1, dur=1.4):
    """a wave that is pulled out of shape: a taut creak that rises and thickens"""
    r = np.random.default_rng(seed); n, t = _t(dur); u = t / dur; f = 88 * (1 + .75 * u ** 1.5); ph = np.cumsum(f * (1 + .02 * np.sin(2 * np.pi * 9 * t))) / SR; k = .06 + .94 * u; q = ph % 1; saw = np.where(q < 1 - .5 * k, q / (1 - .5 * k), (1 - q) / (.5 * k)) * 2 - 1; x = _lp(saw, 500) * (1 - u) + _lp(saw, 2600) * u + .12 * _bp(r.normal(0, 1, n), 500, 2500) * (.5 + .5 * saw); return _norm(x * np.minimum(1, t / .15) * np.minimum(1, (dur - t) / .12), .42)


def pop(seed=1):
    """the song is free: a cork of air and a small bright chord"""
    n, t = _t(1.1); x = np.sin(2 * np.pi * np.cumsum(120 + 260 * np.exp(-t / .03)) / SR) * np.exp(-t / .07) + .35 * sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in ((880., .45), (1108.7, .4), (1318.5, .35), (1760., .22))) * np.minimum(1, t / .01); return _norm(x, .5)


def tone(seed=1, dur=3., a=.3, b=.4):
    """a room with nobody talking in it"""
    r = np.random.default_rng(seed); n, t = _t(dur); return _norm((_lp(r.normal(0, 1, n), 180) * 3 + _bp(r.normal(0, 1, n), 200, 900) * .3) * np.minimum(1, t / a) * np.minimum(1, (dur - t) / b), .3)


SOUNDS = {f.__name__: f for f in (hiss, whoosh, clink, chime, thud, murmur, guide, step, climb, wum, ripple, join, unison, damp, torch, hum, click, bow, slowdown, stretch, pop, tone)}


def _hsh(i, k):
    s = math.sin(i * 127.1 + k * 311.7) * 43758.5453
    return s - math.floor(s)


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs] for every effect."""
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; cuts = d["shots"]["cuts"]
    S = {n: t for n, t in cuts}; E = {n: (cuts[i + 1][1] if i + 1 < len(cuts) else D) for i, (n, _) in enumerate(cuts)}
    C: list = []; add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    # ---- the party runs over the seam; close to her it steps back
    add(S["end"] - .05, "murmur", -8, 1, dur=D - S["end"] + A["one1"] + .5, a=.35, b=.9); add(A["one1"] - .3, "murmur", -19, 2, dur=2.9, a=.8, b=.8, k=8); add(4.15, "murmur", -6, 3, dur=S["step"] - 4.10, a=.6, b=.10)
    add(A["one1"] - .55, "torch", -13, 1, dur=1.3); add(.62, "clink", -20, 40, f=1870.); add(5.35, "clink", -17, 41, f=2140.); add(5.47, "clink", -21, 42, f=2410.); add(D - 2.1, "clink", -19, 43, f=1980.)
    # ---- one step aside, and back
    s1 = A["step1"]; add(S["step"], "murmur", -20, 4, dur=s1 - S["step"] + .4, a=.15, b=.4, k=8); add(s1 - .05, "murmur", -3, 5, dur=A["step_end"] - s1 + .30, a=.55, b=.45)
    for t, k in ((A["onestep"] + .28, 1), (s1 + .20, 2), (A["step_end"] + .02, 3), (A["step_end"] + .26, 4)): add(t, "step", -9, 50 + k)
    add(A["step_end"] - .12, "torch", -14, 2, dur=.8)
    # ---- the ordinary speaker
    add(S["spk"] - .10, "whoosh", -13, 2, dur=.6); add(S["spk"] + .02, "thud", -9, 1)
    for i, w in enumerate(("most", "longer", "wide")): add(A[w] - .04, "bow", -11, 60 + i, dur=.75, f0=98. * (1 + .0 * i), f1=73.)
    add(A["speakerw"], "click", -13, 1); add(A["longer"] - .12, "click", -15, 2, f=1800.); add(A["spreadout"] - .15, "whoosh", -5, 3, dur=1.5, lo=120, hi=1500, peak=.6); add(A["fillup"] - .1, "murmur", -12, 6, dur=S["panel"] - A["fillup"] + .1, a=.4, b=.05)
    # ---- the panel and its discs
    add(S["panel"] - .12, "whoosh", -11, 4, dur=.9); add(S["panel"], "tone", -16, 1, dur=E["panel"] - S["panel"] + .2); add(A["smallerw"] - .12, "torch", -8, 5, dur=1.3)
    for i in range(26): add(A["packed"] - .10 + .034 * i, "click", -21 + 5 * _hsh(i, 3), 100 + i, f=2600. + 1500 * _hsh(i, 8))
    add(S["disc"] - .10, "whoosh", -12, 5, dur=.5); add(A["shake"] - .32, "wum", -5, 1, dur=E["disc"] - A["shake"] + .42, rate=2.4, t0=.05); add(A["forty"] - .10, "climb", -8, 1, dur=1.35)
    add(S["nail"] - .08, "whoosh", -14, 6, dur=.5); add(A["nail1"] - .02, "click", -12, 3)
    for i in range(9): add(S["nail"] + .15 + i * .23, "join", -23 + 3 * _hsh(i, 5), 1, k=12)
    # ---- one, then many in step
    add(S["array"] + .02, "ripple", -11, 1, dur=A["push"] - S["array"] + .25)
    for i in range(8): add(A["push"] + .02 + .037 * i, "join", -11 - .3 * i, 1, k=i)
    add(A["push"] + .10, "unison", -8, 1, dur=E["array"] - A["push"] + .1, a=1.4); add(A["cancel"] - .06, "damp", -11, 1)
    add(S["straight"] - .06, "torch", -4, 3, dur=1.1); add(S["straight"], "murmur", -21, 7, dur=E["straight"] - S["straight"] + .1, k=7)
    # ---- too high; and then nothing at all
    add(S["ear"] - .06, "whoosh", -14, 7, dur=.5); add(A["far"] - .10, "climb", -10, 2, dur=A["ears"] - A["far"] + .35, f0=500.)
    # ---- the circuit
    add(S["hide"] - .10, "whoosh", -10, 8, dur=.7); add(S["hide"], "hum", -13, 1, dur=S["swell"] - S["hide"] + 1.2, b=1.0); add(A["circuit"] - .03, "click", -8, 4, f=1500.); add(A["circuit"] + .05, "click", -12, 5, f=2300.)
    add(A["up1"] - .22, "bow", -5, 71, dur=.50, f0=196., f1=392.); add(A["down1"] - .12, "bow", -6, 72, dur=.60, f0=392., f1=165.); add(A["exact"] - .10, "bow", -9, 73, dur=1.0, f0=220., f1=330.); add(A["song"] - .1, "bow", -10, 74, dur=.9, f0=330., f1=247.); add(A["hides"] - .1, "damp", -13, 2, dur=.7)
    # ---- the air
    add(A["strange"] - .35, "slowdown", -5, 1, dur=1.4)
    for w, k in (("peaks", 0), ("faster", 1)): add(A[w] - .10, "whoosh", -8 + k, 80 + k, dur=.7, lo=400, hi=3800, peak=.4)
    add(A["dips"] - .08, "bow", -9, 75, dur=.8, f0=130., f1=98.); add(A["bends"] - .15, "stretch", -5, 1, dur=S["out"] - A["bends"] + .30); add(S["out"] + .10, "pop", -4, 1); add(A["comes"] - .1, "chime", -12, 1, f=880.)
    # ---- not the panel, the air
    add(S["notspk"], "tone", -15, 2, dur=E["notspk"] - S["notspk"] + .4); add(A["panel2"] - .05, "thud", -12, 2); add(S["notspk"], "murmur", -16, 8, dur=E["notspk"] - S["notspk"] + .7, k=8)
    for i in range(12): add(A["airitself"] + .02 + i * .155, "join", -17 + .35 * i, 1, k=2 + (i * 2) % 9)
    # ---- the museum
    add(S["museum"] - .08, "whoosh", -14, 9, dur=.6); add(S["museum"], "tone", -11, 3, dur=S["end"] - S["museum"] + .1); add(S["museum"] + .5, "step", -19, 60); add(S["museum"] + 1.08, "step", -20, 61)
    add(A["one2"] - .30, "torch", -13, 4, dur=.8); add(A["talk"] - .28, "guide", -6, 1, dur=E["museum"] - A["talk"] + .40); add(S["quiet"] + .75, "step", -20, 62); add(S["quiet"] + 1.3, "step", -20, 63); add(S["end"] - .10, "whoosh", -14, 10, dur=.5)
    return C


def render_track(total_s: float) -> np.ndarray:
    """All cues; whatever rings past the end wraps round onto the start (the video loops)."""
    n = int(round(total_s * SR)); out = np.zeros(2 * n + 8 * SR, np.float32)
    for t0, name, db, seed, kw in cue_sheet():
        x = np.asarray(SOUNDS[name](seed, **kw), np.float32) * 10 ** (db / 20); i = int(round(t0 * SR))
        if i < 0:
            i += n
        out[i:i + len(x)] += x
    head = out[:n].copy()
    for k in range(n, len(out), n):
        seg = out[k:k + n]; head[: len(seg)] += seg
    return head


if __name__ == "__main__":
    import soundfile as sf
    d = json.loads(SCENE.read_text()); x = render_track(d["duration"]); (ROOT / "audio").mkdir(exist_ok=True); sf.write(ROOT / "audio" / "sfx_preview.wav", x, SR)
    q = [20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9) for s in np.array_split(x, 24)]; print(f"  sfx: {len(cue_sheet())} cues, peak {np.abs(x).max():.2f}, rms by 3 s (dB):", " ".join(f"{v:.0f}" for v in q))
