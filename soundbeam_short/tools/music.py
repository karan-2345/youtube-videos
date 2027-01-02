"""
tools/music.py -- the music (no samples, no licences) for the sound beam. Two layers on one clock of 30 bars (~101 bpm), in A major:

  the song    what is playing in the beam: a small party tune (whistle and vibraphone over electric piano, a muted guitar, bass and drums). It is only ever as loud and as
              clear as the listener's place allows: hear.level from tools/export.py says how much of the beam the camera is in, and `how` says through what it is heard:
              "beam"  close and dry, without deep bass (a real audio spotlight has little of it)
              "room"  the ordinary speaker: full, with all its bass, and the walls answering
              "far"   outside the beam: over 90 % lower, dull, a trace
  the score   a quiet plucked bed with a soft bass under the explanations, which steps aside whenever the song is heard, and is silent when nobody hears a thing

The last bar is the upbeat to the first, so the bed loops without a seam.      bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
BARS, T0 = 30, 0.02
SCENE = Path(__file__).resolve().parents[1] / "renders/cache/scene.json"
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}
hz = lambda name: NOTE[name[:-1]] * 2 ** (int(name[-1]) - 4)

# bass root, electric piano voicing, guitar double stop, the plucked figure of the score
CH = {
    "D":  ("D2", ["F#3", "A3", "C#4", "E4"], ["A4", "C#5"], ["D4", "A4", "C#5", "E5", "C#5", "A4", "F#4", "A4"]),
    "C#m": ("C#2", ["E3", "G#3", "B3", "E4"], ["G#4", "B4"], ["C#4", "G#4", "B4", "E5", "B4", "G#4", "E4", "G#4"]),
    "Bm": ("B1", ["F#3", "A3", "C#4", "D4"], ["A4", "D5"], ["B3", "F#4", "A4", "D5", "A4", "F#4", "D4", "F#4"]),
    "E":  ("E2", ["G#3", "B3", "D4", "F#4"], ["G#4", "D5"], ["E4", "B4", "D5", "F#5", "D5", "B4", "G#4", "B4"]),
    "F#m": ("F#2", ["E3", "A3", "C#4", "E4"], ["A4", "E5"], ["F#4", "C#5", "E5", "A5", "E5", "C#5", "A4", "C#5"]),
    "A":  ("A1", ["E3", "A3", "B3", "C#4"], ["A4", "C#5"], ["A3", "E4", "A4", "C#5", "B4", "A4", "E4", "A4"]),
    "Es": ("E2", ["A3", "B3", "E4", "F#4"], ["A4", "B4"], ["E4", "B4", "E5", "F#5", "E5", "B4", "A4", "B4"]),
}
#        hook           step       speaker   panel  discs    nail   array      light ear  silence  circuit         strange      out        air      museum     end
SONG = "D C#m Bm E     D C#m       Bm E      F#m D  Bm       E      F#m D      A     Es   A        F#m D Bm        C#m D Bm E   D C#m      Bm       E          D Es".split()
# the tune, whistled: (note, start, length) in eighths, four bars that answer each other
TUNE = ["C#5:0:1.5 E5:1.5:1.5 F#5:3:2 E5:5:1 C#5:6:2", "B4:0:1.5 C#5:1.5:1.5 E5:3:3 G#5:6.5:1.5", "F#5:0:1.5 E5:1.5:1.5 D5:3:2 C#5:5:1 B4:6:2", "B4:0:1.5 D5:1.5:1.5 F#5:3:2 E5:5:1 B4:6:1 C#5:7:1"]


def _f(x, f, kind, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=0)


def _n(x):
    return x / (np.abs(x).max() + 1e-9)


def _t(dur):
    n = int(dur * SR); return n, np.arange(n) / SR


def _end(x, t, dur, a, b):
    return x * np.minimum(1, t / a) * np.minimum(1, np.maximum(0, dur - t) / b)


def _keys(f, dur=1.6):
    """an electric piano: a struck fork, a bell that dies away at once, a slow tremolo"""
    n, t = _t(dur); m = np.sin(2 * np.pi * f * 14.02 * t) * np.exp(-t / .06) * .35 + np.sin(2 * np.pi * f * t) * np.exp(-t / .5) * .9
    return _n(_end(np.sin(2 * np.pi * f * t + m) * np.exp(-t / .85), t, dur, .003, .12) * (1 + .12 * np.sin(2 * np.pi * 4.6 * t)))


def _guitar(f, dur=.22, mute=.06):
    n, t = _t(dur); x = sum(np.sin(2 * np.pi * f * k * t * (1 + .00005 * k * k)) * np.sin(np.pi * k * .13) / k ** .7 * np.exp(-t / (mute * (1.6 / k ** .5))) for k in range(1, 12))
    return _n(_end(x + _f(np.random.default_rng(int(f)).normal(0, 1, n), [1800, 6000], "band") * np.exp(-t / .004) * .6, t, dur, .001, .02))


def _bass(f, dur):
    n, t = _t(dur); x = sum(np.sin(2 * np.pi * f * k * t) * g * np.exp(-t * (1.6 + 1.6 * k)) for k, g in ((1, 1), (2, .55), (3, .36), (4, .2), (5, .1), (6, .06)))
    return _n(_end(x + _f(np.random.default_rng(3).normal(0, 1, n), [300, 1600], "band") * np.exp(-t / .008) * .25, t, dur, .003, .04))


def _whistle(f, dur, f0=None):
    """a whistled note: almost a pure tone, a little breath, a scoop up into the note and a vibrato that comes late"""
    n, t = _t(dur + .06); r = np.random.default_rng(int(f)); fr = f * (1 - .030 * np.exp(-t / .035)) * (1 + .0065 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .22) / .3, 0, 1)); ph = 2 * np.pi * np.cumsum(fr) / SR
    br = _f(r.normal(0, 1, n), [f * .92, f * 1.10], "band"); return _n(_end(np.sin(ph) + .06 * np.sin(2 * ph) + .10 * br / (br.std() + 1e-9) * .5, t, dur + .06, .035, .07))


def _vibes(f, dur=1.4):
    n, t = _t(dur); return _n(_end((np.sin(2 * np.pi * f * t) * np.exp(-t / .6) + .22 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / .12)) * (1 + .2 * np.sin(2 * np.pi * 5 * t)), t, dur, .002, .2))


def _pluck(f, dur=1.0):
    n, t = _t(dur); x = sum(np.sin(2 * np.pi * f * k * t * np.sqrt(1 + .0002 * k * k)) * np.sin(np.pi * k * .22) / k ** 1.2 * np.exp(-t * (2.8 + 1.4 * k)) for k in range(1, 8))
    return _n(_end(x + _f(np.random.default_rng(int(f)).normal(0, 1, n), [700, 3000], "band") * np.exp(-t / .006) * .25, t, dur, .0015, .06))


def _pad(freqs, dur, seed):
    n, t = _t(dur); r = np.random.default_rng(seed); x = np.zeros((n, 2))
    for f in freqs:
        for d, p in ((-.07, .2), (0, .5), (.06, .8)):
            s = 2 * ((f * 2 ** (d / 12) * t + r.uniform()) % 1) - 1; x[:, 0] += s * (1 - p); x[:, 1] += s * p
    return _n(_f(x, 1000, "low") * (np.minimum(1, t / .8) * np.minimum(1, (dur - t) / .8))[:, None])


def _kick():
    n, t = _t(.32); return np.sin(2 * np.pi * np.cumsum(48 + 95 * np.exp(-t / .018)) / SR) * np.exp(-t / .12) * np.minimum(1, t / .001) + _f(np.random.default_rng(2).normal(0, 1, n), [1500, 5000], "band") * np.exp(-t / .003) * .25


def _clap():
    n, t = _t(.25); r = np.random.default_rng(9).normal(0, 1, n); e = sum(np.where(t >= d, np.exp(-(t - d) / .007), 0) for d in (0, .010, .021)) + np.where(t >= .028, np.exp(-(t - .028) / .06), 0) * .8
    return _n(_f(r, [900, 3600], "band") * e)


def _hat(d=.03):
    n, t = _t(.18); return _n(_f(np.random.default_rng(int(d * 1e4)).normal(0, 1, n), 6500, "high") * np.exp(-t / d) * np.minimum(1, t / .001))


def curve(K, n):
    """a [[t, level], ...] list, eased between its points, for every sample"""
    t = np.arange(n) / SR; T = np.array([k[0] for k in K]); V = np.array([k[1] for k in K], float); i = np.clip(np.searchsorted(T, t, "right") - 1, 0, len(T) - 2); u = np.clip((t - T[i]) / np.maximum(T[i + 1] - T[i], 1e-3), 0, 1); u = u * u * (3 - 2 * u); return V[i] + (V[i + 1] - V[i]) * u


def layers(total_s: float, seed: int = 7):
    """the song and the score, dry, each as long as the film, with their tails wrapped round onto the start"""
    bar = total_s / BARS; e = bar / 8; m = int(round(total_s * SR)); n = m + 4 * SR; rng = np.random.default_rng(seed); C: dict = {}; song, score = np.zeros((n, 2)), np.zeros((n, 2)); low = np.zeros((n, 2)); assert len(SONG) == BARS, len(SONG)
    def get(k, fn):
        if k not in C: C[k] = fn()
        return C[k]
    def put(buf, x, t, g, pan=.5):
        i = int(round((t % total_s) * SR)); st = x if x.ndim == 2 else np.stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)], 1) * 2 ** .5; st = st[: n - i]; buf[i:i + len(st)] += st * g
    for b in range(BARS):
        t0 = T0 + b * bar; root, voi, gtr, fig = CH[SONG[b]]; f = hz(root); sw = lambda k: k * e / 2 + (e / 2 * .14 if k % 2 else 0)       # a light swing on the sixteenths
        for k, ln, g in ((0, 1.5, 1), (3, .5, .7), (6, .8, .85), (11, .5, .7), (14, .5, .6)):                                             # keys: chords in sixteenths
            for j, v in enumerate(voi): put(song, get(("k", v, ln), lambda: _keys(hz(v), .25 + ln * .55)), t0 + sw(k) + .004 * j, .085 * g, .34 + .06 * j)
        for k, g in zip(range(16), (0, .5, .9, .4, 0, .5, 1, .35, 0, .6, .9, .4, .3, .5, 1, .6)):                                              # the muted guitar
            if g:
                for v in gtr: put(song, get(("g", v, g > .8), lambda: _guitar(hz(v), .24, .075 if g > .8 else .03)), t0 + sw(k) + rng.normal(0, .002), .055 * g, .76)
        for k, o, g in ((0, 1, 1), (3, 1, .6), (4, 2, .7), (6, 1, .8), (8, 1, .9), (10, 2, .7), (12, 1.5, .8), (14, 2, .6)):                    # an octave bass
            put(low, get(("b", root, o), lambda: _bass(f * o * (2 if f < 50 else 1), .30)), t0 + sw(k), .20 * g)
        for k in range(4):
            put(low, get("kick", _kick), t0 + k * 2 * e, .30); put(song, get("hat", lambda: _hat(.045)), t0 + (k * 2 + 1) * e, .110, .62)
            if k % 2: put(song, get("clap", _clap), t0 + k * 2 * e, .115, .45)
        for k in range(16): put(song, get("tick", lambda: _hat(.012)), t0 + sw(k), .042 * (1 if k % 2 == 0 else .6), .66)
        for q in TUNE[b % 4].split():
            nm, st, ln = q.split(":"); st, ln = float(st), float(ln); put(song, get(("w", nm, ln), lambda: _whistle(hz(nm) * 2, ln * e * .96)), t0 + st * e, .115, .46); put(song, get(("v", nm), lambda: _vibes(hz(nm))), t0 + st * e, .060, .58)
        # the score
        for k, nm in enumerate(fig): put(score, get(("p", nm), lambda: _pluck(hz(nm))), t0 + k * e + rng.normal(0, .003), .15 * (1 if k == 0 else .62 + .14 * (k % 2 == 0)), .30 + .05 * k)
        for k, g in ((0, 1), (3, .5), (4, .7)): put(score, get(("sb", root), lambda: _bass(f * (2 if f < 50 else 1), .9)), t0 + k * e, .20 * g)
        put(score, get(("pad", SONG[b]), lambda: _pad([hz(v) for v in voi[1:]], bar + 1.0, sum(map(ord, SONG[b])))), t0 - .4, .16)
    wrap = lambda x: (lambda h: (h.__setitem__(slice(0, n - m), h[: n - m] + x[m:]), h)[1])(x[:m].copy()); return wrap(song), wrap(low), wrap(score)


def _room(x, rt, seed, lo, hi):
    n = int(rt * 1.6 * SR); out = np.zeros_like(x)
    for c in range(2):
        ir = np.random.default_rng(seed + c).normal(0, 1, n) * np.exp(-np.arange(n) / (rt / 6.9 * SR)); ir = _f(_f(ir, hi, "low"), lo, "high"); ir /= np.sqrt((ir ** 2).sum()); y = oaconvolve(x[:, c], ir); out[:, c] = y[: len(x)]; k = min(len(x), len(y) - len(x)); out[:k, c] += y[len(x): len(x) + k]
    return out


def bed(total_s: float, **_) -> np.ndarray:
    H = json.loads(SCENE.read_text())["mus"]; song, low, score = layers(total_s); m = len(song)
    beam = _f(song, 170, "high") + .55 * _f(low, 130, "high"); beam = beam + .9 * _f(song, 2400, "high"); beam = beam + .05 * _room(beam, .5, 50, 300, 6000)                       # close, dry, little bass
    room = song * .8 + 2.1 * low + .34 * _room(song + .5 * low, 1.3, 60, 120, 5200)                                                          # the ordinary speaker in a hard room
    far = _f(_room(song + .3 * low, 1.1, 70, 200, 1500), 900, "low")                                                                  # what leaks out: dull and from everywhere
    score = score + .30 * _room(score, 1.6, 80, 220, 4800)
    rms = lambda x: np.sqrt((x ** 2).mean()); beam, room, far, score = (x / rms(x) for x in (beam, room, far, score)); c = lambda k: curve(H[k], m)[:, None]
    out = beam * c("beam") + room * c("room") * .9 + far * c("far") * .115 + score * c("score") * .34
    # the ultrasound with the song pressed onto it: the song's own loudness, heard as a soft flutter on a high shimmer (a real one would be silent)
    env = np.abs(_f(song.mean(1) + low.mean(1), 14, "low")); env /= env.max(); t = np.arange(m) / SR; sh = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((1760., 2637., 3520.))) / 3; out += (sh * env * .8)[:, None] * c("carry")
    return (np.tanh(out / np.abs(out).max() * 1.6) / np.tanh(1.6) * .5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    R = SCENE.parents[2]; D = json.loads(SCENE.read_text())["duration"]; x = bed(D); sf.write(R / "audio/music_preview.wav", x, SR)
    print("  music:", x.shape, "rms by 1.5 s (dB):", " ".join(f"{1.5 * i:.0f}:{20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9):.0f}" for i, s in enumerate(np.array_split(x, 48))))
