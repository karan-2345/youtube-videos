"""
tools/music.py -- a generated music bed (no samples, no licences) for the dopamine Short, in D minor turning to F major.

The idea: the pulse never changes, but the number of notes in it does. A felt piano and a vibraphone share one harmony; where time flies the vibraphone runs in
sixteenths, where it drags the piano is left with one note in half a bar, and in between they walk in eighths. So the listener hears felt time change over a clock
that doesn't. Strings hold the harmony, a plucked bass marks the bars, a cello sings in the dark part of the brain.

32 bars over the film (about 105 bpm), whole phrases of eight: the bed loops seamlessly with the picture.

    bed(total_s) -> stereo (n, 2) float32, peak 0.5
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

SR = 48_000
SCENE = Path(__file__).resolve().parents[1] / "renders" / "cache" / "scene.json"
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    n, o = name[:-1].replace("Eb", "D#").replace("Bb", "A#").replace("Ab", "G#"), int(name[-1])
    return NOTE[n] * 2 ** (o - 4)


# bass, strings, the notes the runs are made of (low to high)
CHORDS = [
    ("D2", ["A3", "C4", "E4", "F4"], ["D4", "F4", "A4", "C5", "E5", "F5", "A5", "C6"]),           # Dm9
    ("A#1", ["A3", "D4", "F4"], ["D4", "F4", "A4", "Bb4", "D5", "F5", "A5", "D6"]),               # Bbmaj7
    ("F2", ["G3", "C4", "F4", "A4"], ["C4", "F4", "G4", "A4", "C5", "F5", "G5", "A5"]),           # Fadd9
    ("C2", ["G3", "C4", "D4", "E4"], ["C4", "E4", "G4", "C5", "D5", "E5", "G5", "C6"]),           # Cadd9
    ("G1", ["Bb3", "D4", "F4", "A4"], ["D4", "G4", "A4", "Bb4", "D5", "F5", "A5", "Bb5"]),        # Gm9
    ("A#1", ["Bb3", "D4", "F4", "C5"], ["D4", "F4", "Bb4", "C5", "D5", "F5", "Bb5", "C6"]),       # Bbadd9
    ("F2", ["A3", "C4", "E4"], ["C4", "E4", "A4", "C5", "E5", "F5", "A5", "C6"]),                 # Fmaj7
    ("C2", ["G3", "C4", "F4"], ["C4", "F4", "G4", "C5", "D5", "F5", "G5", "C6"]),                 # Csus, which wants to go home to bar 1
]
RUN = [0, 2, 4, 3, 5, 4, 6, 5, 7, 6, 4, 5, 3, 4, 2, 3]                       # the way a run climbs and comes back
WALK = [0, 3, 5, 4, 2, 4, 6, 3]


def _f(x, f, kind="low", order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=0)


def felt(f, dur=3.2, hard=.5):
    """A felt piano: a soft hammer, three strings a hair apart, partials that die the sooner the higher they are."""
    r = np.random.default_rng(int(f * 7)); n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros((n, 2)); B = 3.2e-4 * (f / 261) ** .8
    for k in range(1, 13):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 9000: break
        a = np.exp(-(k - 1) * (.72 - .32 * hard)) * (1 if k != 7 else .3); d = 1.9 * (261 / f) ** .45 / (1 + .32 * (k - 1))
        for c, det in enumerate((-.00042, .00036)): x[:, c] += a * (np.sin(2 * np.pi * fk * (1 + det) * t + r.uniform(0, 6)) * (.7 * np.exp(-t / (d * .35)) + .3 * np.exp(-t / d)))
    th = _f(r.normal(0, 1, n), [90, 900], "band") * np.exp(-t / .012) * .5; x += th[:, None]; x *= (np.minimum(1, t / .005) * np.minimum(1, (dur - t) / .25))[:, None]; return x / np.abs(x).max()


def vibe(f, dur=1.8):
    """A vibraphone with soft mallets and a slow motor."""
    n = int(dur * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * f * t) * np.exp(-t / .85) + .28 * np.sin(2 * np.pi * f * 3.99 * t) * np.exp(-t / .16) + .07 * np.sin(2 * np.pi * f * 9.8 * t) * np.exp(-t / .04)
    w = .16 * np.sin(2 * np.pi * 4.6 * t); y = np.stack([x * (1 + w), x * (1 - w)], 1) * (np.minimum(1, t / .003) * np.minimum(1, (dur - t) / .2))[:, None]; return y / np.abs(y).max()


def strings(fs, dur, seed):
    """A small string section: seven players a note, each with a bow and a vibrato of their own."""
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for f in fs:
        for _ in range(5):
            pan = r.uniform(.15, .85); ph = np.cumsum(f * 2 ** (r.normal(0, .055) / 12) * (1 + .0028 * np.sin(2 * np.pi * r.uniform(4.6, 5.8) * t + r.uniform(0, 6)))) / SR + r.random(); s = 2 * (ph % 1) - 1; out[:, 0] += s * np.sqrt(1 - pan); out[:, 1] += s * np.sqrt(pan)
    out = _f(_f(out, 1500), 120, "high"); e = np.minimum(1, t / 1.1) ** 1.3 * np.minimum(1, (dur - t) / 1.2); return out * e[:, None] / np.abs(out).max()


def cello(f, dur, seed=1):
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; vib = .0045 * np.minimum(1, np.maximum(0, t - .35) / .6) * np.sin(2 * np.pi * 5.1 * t); ph = np.cumsum(f * (1 + vib)) / SR; s = 2 * (ph % 1) - 1 + .05 * _f(r.normal(0, 1, n), [800, 4000], "band")
    x = _f(s, 1100) + .8 * _f(s, [220, 420], "band", 1) + .25 * _f(s, [900, 1700], "band", 1); e = np.minimum(1, t / .28) * np.minimum(1, (dur - t) / .5); x *= e; return x / np.abs(x).max()


def bass(f, dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR; x = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.4 * np.exp(-t / (.9 / k ** .6)) for k in range(1, 7)); x *= np.minimum(1, t / .006) * np.minimum(1, (dur - t) / .2); return x / np.abs(x).max()


def bed(total_s: float, seed: int = 7, **_) -> np.ndarray:
    d = json.loads(SCENE.read_text()); A = d["anchors"]; S = {n: t for n, t in d["shots"]["cuts"]}; S["END"] = total_s
    bars = 32; bar = total_s / bars; s16 = bar / 16; N = int(round(total_s * SR)); out = np.zeros((N, 2)); r = np.random.default_rng(seed)
    # how many notes felt time puts into the pulse: 16 flies, 8 walks, 2 drags, 0 rests
    spans = [(0, A["up"] - .1, 8), (A["up"] - .1, S["down"] + .1, 16), (S["down"] + .1, S["mouse"], 0), (S["mouse"], S["wait"], 8), (S["wait"], S["laugh"], 2), (S["laugh"], S["inside"], 16), (S["inside"], S["cell"], 4),
             (S["cell"], S["tree"], 8), (S["tree"], S["box"], 16), (S["box"], S["flash"], 8), (S["flash"], S["quiet"], 16), (S["quiet"], S["theatre"], 2), (S["theatre"], S["surge"], 4), (S["surge"], S["cake"], 8), (S["cake"], S["smile"], 16), (S["smile"], total_s, 8)]
    den = lambda t: next((v for a, b, v in spans if a <= t < b), 8)
    dark = lambda t: S["inside"] <= t < S["cell"] or S["quiet"] <= t < S["theatre"] or S["down"] <= t < S["mouse"]

    def put(x, t0, g, pan=.5):                                                # everything wraps: the end rings on into the start
        i = int(round(t0 * SR)) % N; y = (np.stack([x * np.sqrt(1 - pan), x * np.sqrt(pan)], 1) * 2 ** .5 if x.ndim == 1 else x) * g; m = min(len(y), N)
        a = min(m, N - i); out[i:i + a] += y[:a]
        if a < m: out[:m - a] += y[a:m]

    mem: dict = {}
    def get(k, f):
        if k not in mem: mem[k] = f()
        return mem[k]

    for b in range(bars):
        t0 = b * bar; root, pad, tones = CHORDS[b % 8]; tm = t0 + bar / 2; v = den(tm); dk = dark(tm)
        put(get(("s", b % 8), lambda: strings([hz(x) for x in pad], bar + 1.7, b % 8)), t0 - .35, .200 if v == 16 else .175 if not dk else .125 if v else .075)
        for k in ((0, 10) if v >= 8 else (0,)): put(get(("b", root), lambda: bass(hz(root))), t0 + k * s16, (.135 if k == 0 else .08) * (1 if v else .4))
        for k in range(16):
            t = t0 + k * s16; v = den(t); f0 = lambda i: hz(tones[i])
            if v == 16:
                nm = tones[RUN[k]]; put(get(("v", nm), lambda: vibe(hz(nm))), t + r.uniform(-.004, .004), (.150 if k % 4 == 0 else .100) * r.uniform(.88, 1.1), .32 + .36 * (k % 4) / 3)
                if k % 4 == 0: put(get(("p", nm), lambda: felt(hz(nm))), t, .15)
            elif v == 8 and k % 2 == 0:
                nm = tones[WALK[k // 2]]; put(get(("p", nm), lambda: felt(hz(nm))), t + r.uniform(-.006, .006), (.25 if k % 8 == 0 else .17) * r.uniform(.9, 1.08))
                if k in (0, 8) and b % 2: up = tones[min(7, WALK[k // 2] + 3)]; put(get(("v", up), lambda: vibe(hz(up))), t, .095, .66)
            elif v == 4 and k % 4 == 0: nm = tones[[0, 2, 4, 2][k // 4]]; put(get(("p", nm), lambda: felt(hz(nm))), t, .20)
            elif v == 2 and k % 8 == 0: nm = tones[[2, 0][k // 8]]; put(get(("p2", nm), lambda: felt(hz(nm) / 2, 4.5, .35)), t, .27)
            # a soft pulse in the middle of the film: a brush on the off beats, a felt kick on one and three
            if S["mouse"] < t < S["last"] and v >= 8 and not dk:
                if k % 8 == 0: m = int(.35 * SR); q = np.arange(m) / SR; put(np.sin(2 * np.pi * np.cumsum(46 + 60 * np.exp(-q / .02)) / SR) * np.exp(-q / .10), t, .105)
                if k % 4 == 2 or (v == 16 and k % 2 == 1): m = int(.07 * SR); q = np.arange(m) / SR; put(_f(r.normal(0, 1, m), 5200, "high") * np.minimum(1, q / .006) * np.exp(-q / .018), t, .036 if k % 4 == 2 else .020, .64)
    # the cello: under the switch as time stops, down in the brain, and while the light is out
    b8 = lambda t: round(t / (bar / 2)) * bar / 2
    for t, nm, ln, g in ((b8(S["stops"]), "D3", 1.9, .10), (b8(S["inside"]), "F3", bar, .11), (b8(S["inside"]) + bar, "E3", bar * .55, .10), (b8(S["patches"]) + bar * .25, "D3", bar * 1.5, .13), (b8(S["quiet"]), "A3", bar, .10), (b8(S["quiet"]) + bar, "G3", bar, .11), (b8(S["quiet"]) + 2 * bar, "D3", bar * .9, .10)): put(cello(hz(nm), ln + .4), t, g, .42)
    # one bright hall, wrapped round the loop
    m = int(2.4 * SR); q = np.arange(m) / SR; wet = np.zeros_like(out)
    for c in range(2): ir = _f(np.random.default_rng(40 + c).normal(0, 1, m), [220, 5200], "band") * np.exp(-q / .52) * np.minimum(1, q / .012); ir /= np.sqrt((ir ** 2).sum()); w = oaconvolve(out[:, c], ir); w[:m - 1] += w[N:N + m - 1]; wet[:, c] = w[:N]
    out = .80 * out + .24 * wet; w3 = np.concatenate([out[-SR:], out, out[:SR]]); out = _f(_f(w3, 9500), 32, "high")[SR:SR + N]
    return (out / (np.abs(out).max() + 1e-9) * .5).astype(np.float32)


if __name__ == "__main__":
    import soundfile as sf
    x = bed(json.loads(SCENE.read_text())["duration"]); sf.write(Path(__file__).resolve().parents[1] / "audio" / "music_preview.wav", x, SR); print("  music", x.shape, "rms", round(float(np.sqrt((x ** 2).mean())), 3), "seam step", round(float(np.abs(x[0] - x[-1]).max()), 5), "usual step", round(float(np.abs(np.diff(x[:, 0])).mean()), 5))
