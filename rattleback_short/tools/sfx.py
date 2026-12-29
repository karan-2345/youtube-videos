"""
tools/sfx.py -- the film's sound effects, synthesized (numpy/scipy only, no samples). The stone is heard through the simulation: how fast its contact
point runs over the slab is the level of a dry rolling hiss, and every time the table pushes back harder than the stone weighs, there is a small knock.
In slow motion the same things happen lower and slower, as they would on a slowed recording. The rest are a few quiet, real sounds: the bead, the glass, air.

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


def glass(seed=1, f=523.25, dur=2.4):
    """A soft glassy tone (the molecule appears)."""
    n, t = _t(dur)
    x = sum(np.sin(2 * np.pi * f * m * t + m) * np.exp(-t / (0.9 / m)) / m for m in (1, 2.01, 3.03, 4.2))
    return _fade(_norm(x * np.minimum(1, t / 0.03), 0.35))


def inhale(seed=1, dur=1.2, strength=1.0):
    r = np.random.default_rng(seed)
    n, t = _t(dur)
    x = _bp(r.normal(0, 1, n), 700, 4200) + 0.5 * _bp(r.normal(0, 1, n), 1800, 2600)
    env = np.sin(np.pi * np.minimum(1, t / dur) * 0.5) ** 2 * np.minimum(1, (dur - t) / 0.06)
    return _fade(_norm(x * env, 0.35 * strength))


def knock(seed=1, f=1.0, d=1.0):
    """stone on stone, small: three quick, inharmonic modes and a dull body"""
    r = np.random.default_rng(seed); n, t = _t(0.16 * d)
    x = sum(a * np.sin(2 * np.pi * h * f * r.uniform(.97, 1.03) * t + r.uniform(0, 6)) * np.exp(-t / (q * d)) for h, a, q in ((420, .8, .020), (1310, .55, .012), (2470, .40, .008), (3950, .22, .005)))
    return _norm(_fade(x * np.minimum(1, t / .0008) + _bp(r.normal(0, 1, n), 700 * f, 3600 * f) * np.exp(-t / .004) * .25), .5)


def bead(seed=1, f=1.0):
    """a small solid copper bead on stone: a short bright tick with a little ring"""
    r = np.random.default_rng(seed); n, t = _t(0.5)
    x = sum(a * np.sin(2 * np.pi * h * f * t + r.uniform(0, 6)) * np.exp(-t / q) for h, a, q in ((2960, .5, .070), (4870, .4, .045), (7350, .25, .025), (640, .5, .012)))
    return _norm(_fade(x * np.minimum(1, t / .0006)), .5)


def scribe(seed=1, dur=0.6):
    """a line being drawn: soft graphite"""
    r = np.random.default_rng(seed); n, t = _t(dur); return _norm(_bp(r.normal(0, 1, n), 1800, 5200) * (np.sin(np.pi * t / dur) ** 1.2) * (.7 + .3 * np.sin(2 * np.pi * 23 * t)), .3)


def grind(seed=1, dur=1.2, f0=1.0, f1=1.0):
    """stone being worked: gritty, low, a little uneven, its colour gliding from f0 to f1"""
    r = np.random.default_rng(seed); n, t = _t(dur); x = r.normal(0, 1, n); g = np.zeros(n); k = 10; w = np.hanning(2 * (n // k) + 2)
    for i in range(k + 1):                                                          # overlapping slices, each with its own band
        c = f0 + (f1 - f0) * i / k; y = _bp(x, 160 * c, 780 * c) + .45 * _bp(x, 900 * c, 2600 * c); a = (i - 1) * (n // k); j0, j1 = max(0, a), min(n, a + len(w)); g[j0:j1] += y[j0:j1] * w[j0 - a:j1 - a]
    grit = 1 + .55 * _norm(_lp(r.normal(0, 1, n), 38), 1.); return _fade(_norm(g * grit * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** .7, .4))


def thud(seed=1, f=1.0):
    """a heavy stone set down flat on a slab"""
    r = np.random.default_rng(seed); n, t = _t(.4); return _norm(_fade((np.sin(_glide(118 * f, 62 * f, t, .05)) * np.exp(-t / .07) + .5 * _bp(r.normal(0, 1, n), 300, 1900) * np.exp(-t / .012)) * np.minimum(1, t / .001)), .5)


def paper(seed=1, dur=.5):
    """a sheet of paper laid down"""
    r = np.random.default_rng(seed); n, t = _t(dur); e = _lp(np.abs(r.normal(0, 1, n)), 24); return _norm(_fade(_bp(r.normal(0, 1, n), 1500, 7200) * (e / e.max()) ** 2 * np.sin(np.pi * t / dur) ** .8), .35)


SOUNDS = {"grind": grind, "thud": thud, "paper": paper, "whoosh": whoosh, "glass": glass, "inhale": inhale, "knock": knock, "bead": bead, "scribe": scribe}
COLS = 15


def _sim(k):
    return np.fromfile(ROOT / "assets/sim" / f"{k}.bin", np.float32).reshape(-1, COLS).astype(float)


def shot_clock(d):
    """for every shot: film times (1/960 s apart), the simulated time at each, and the speed of its clock"""
    cuts, D = d["shots"]["cuts"], d["duration"]
    for i, (n, a) in enumerate(cuts):
        if d["shots"]["run"][n][0] == "rest": continue
        b = cuts[i + 1][1] if i + 1 < len(cuts) else D; t = np.arange(a, b, 1 / 960); k, K = d["shots"]["run"][n]; K = np.array(K); f = lambda x: np.interp(x, K[:, 0], K[:, 1])
        st = np.mean([f(t + j * .05) for j in range(-3, 4)], 0) if len(K) > 2 else f(t); yield n, k, t, st, np.gradient(st, t)


def stone_track(d, total):
    """the stone itself, from the recording"""
    n = int(total * SR); out = np.zeros(n + SR); r = np.random.default_rng(3); C = []
    level = {"hook": 1.0, "halt": 1.25, "turn": 1.0, "both": .8, "smooth": .95, "tray": .45, "celt": .55, "dive": .25, "scrape": 1.0, "swell": .5, "spins": 1.0, "never1": .7, "boat": 1.1, "nudge": 1.15, "always1": .8, "drain": .85, "pound": 1.35, "halt2": 1.2, "alive": 1.15, "again": .85, "tap": 1.0}; felt = ("tray", "celt")
    for name, k, t, st, rate in shot_clock(d):
        a = _sim(k); T = np.arange(len(a)) / 480; g = lambda c: np.interp(st, T, a[:, c]); v = np.hypot(np.gradient(np.convolve(a[:, 7], np.ones(5) / 5, "same")), np.gradient(np.convolve(a[:, 8], np.ones(5) / 5, "same"))) * 480
        v[:4] = v[4]; v[-4:] = v[-5]; sp = np.interp(st, T, v) * np.sqrt(np.clip(rate, .1, 1)); turn = np.abs(g(12)) * np.sqrt(np.clip(rate, .1, 1))
        i0, i1 = int(t[0] * SR), int(t[-1] * SR); x = np.arange(i0, i1) / SR; e1, e2 = np.interp(x, t, np.clip(sp / 45, 0, 1.6)), np.interp(x, t, np.clip(turn / 6.5, 0, 1.2)); m = i1 - i0; q = .55 + .45 * float(np.mean(rate))
        if name == "scrape":                                                      # the whole flat base grinds over the slab: as loud as it is fast, gone when it stops
            w0 = np.interp(x, t, np.abs(g(12))); y = (_bp(r.normal(0, 1, m), 240, 1250) + .55 * _bp(r.normal(0, 1, m), 1500, 5200)) * (1 + .5 * _norm(_lp(r.normal(0, 1, m), 46), 1.)) * np.clip(w0 / 14, 0, 1) ** .7 * .30; out[i0:i1] += y * np.minimum(1, np.minimum(np.arange(m), np.arange(m)[::-1]) / (.03 * SR)); continue
        if name in felt: q *= .42
        y = _bp(r.normal(0, 1, m), 900 * q, 4200 * q) * e1 * .090 + _bp(r.normal(0, 1, m), 170 * q, 620 * q) * e2 * .085; w = np.minimum(1, np.minimum(np.arange(m), np.arange(m)[::-1]) / (.03 * SR)); out[i0:i1] += y * w * level[name]
        N = a[:, 9] / np.median(a[-600:, 9]); pk = [i for i in range(2, len(N) - 2) if N[i] > 1.03 and N[i] >= N[i - 1] and N[i] > N[i + 1]]
        for i in pk:                                                              # the hardest push of every rock
            s = i / 480
            if st[0] < s < st[-1] and not (k == "tap" and s < .42):
                q2 = float(np.interp(s, st, rate)); tt = float(np.interp(s, st, t)); kn = knock(20 + i % 9, .62 + .38 * q2, 1.9 - .9 * q2) * min(1., (N[i] - 1) * 2.6) * .42 * level[name]; j = int(tt * SR); out[j:j + len(kn)] += kn
    x = out[:n]; x[:SR] += out[n:n + SR]; return x


def cue_sheet() -> list:
    """[t, sound, dB, seed, kwargs]: everything that is not the stone itself"""
    d = json.loads(SCENE.read_text()); A, D = d["anchors"], d["duration"]; S = {n: t for n, t in d["shots"]["cuts"]}; tap = d["shots"]["tap"]; C = []
    add = lambda t, name, db=0.0, seed=1, **kw: C.append([t, name, db, seed, kw])
    add(A["stops"] - .02, "scribe", -9, 1, dur=.30)                                                # the word is crossed out
    add(S["desk"] - .02, "paper", -11, 1, dur=.55); [add(S["desk"] + a, "scribe", -13, 2 + i, dur=b) for i, (a, b) in enumerate([(.02, .5), (.55, .45), (1.0, .55)])]
    add(S["dive"] + .02, "whoosh", -20, 2, dur=1.5, lo=120, hi=900); add(A["secret"] - .20, "scribe", -13, 6, dur=.8); add(A["beneath"] + .05, "glass", -26, 1, f=1174.7, dur=2.0)
    add(A["flat"] - .05, "grind", -7, 1, dur=max(1., A["up"] - A["flat"] + .3), f0=.7, f1=1.25); add(A["flatw"], "thud", -8, 1)
    add(A["roundw"] - .08, "grind", -7, 3, dur=1.15, f0=1.3, f1=.8); add(A["point"] + .08, "glass", -25, 2, f=1046.5, dur=1.8)
    add(S["skew"] + .05, "whoosh", -23, 4, dur=1.1, lo=140, hi=800); add(S["skew"] + .15, "scribe", -13, 7, dur=.7); add(A["twistw"] - .05, "grind", -6, 5, dur=A["degrees"] - A["twistw"] + .25, f0=.75, f1=1.6); add(A["degrees"] + .05, "glass", -25, 3, f=1318.5, dur=1.8)
    add(A["weight"] - .10, "scribe", -14, 8, dur=.6); add(A["pushes"] - .02, "thud", -14, 2, f=1.5); add(A["sideways"], "whoosh", -24, 5, dur=.7, lo=200, hi=1500)
    add(A["gone"] - .05, "inhale", -23, 1, dur=.8, strength=.6)                                     # the spin runs out
    for i in range(7): add(A["rattle"] - .10 + .092 * i * (1 + .02 * i), "knock", -8 - 2.1 * i, 30 + i, f=1.15 + .1 * (i % 2), d=.9)      # its name, rattled
    add(tap, "bead", -9, 1); add(tap + .004, "knock", -9, 3, f=.8, d=1.4)
    # the bead's hops over the slab, from its own flight (drawn by the same numbers in Rattleback.js)
    b = json.loads((ROOT / "assets/sim/meta.json").read_text()); K = np.array(d["shots"]["run"]["tap"][1]); bd, sh = b["bead"], b["shape"]; y = sh["TOP"] - sh["DOME"] * (bd["x"] / sh["L"]) ** 2 + bd["r"]; v, s = bd["vout"], bd["t"]
    for i in range(4):
        e = np.sqrt(v * v + 2 * 981 * (y - bd["r"])); s += (v + e) / 981; v = e * .45; y = bd["r"]; add(float(np.interp(s, K[:, 1], K[:, 0])), "bead", -15 - 5 * i, 4 + i, f=.92)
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
    out[:n] += stone_track(json.loads(SCENE.read_text()), total_s)[:n]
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
