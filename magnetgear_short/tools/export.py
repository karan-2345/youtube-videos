"""
tools/export.py -- everything the 3D scene shows, as data: word and phrase times measured on the voice (see
tools/align.py), and the sound cue sheet. Writes renders/cache/scene.json.
"""

from __future__ import annotations

import json
import re
import sys
from math import cos, exp, floor, pi, sin
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from config import facts, style  # noqa: E402
from tools.tts import SAY  # noqa: E402

TIMINGS = ROOT / "renders" / "cache" / "timings.json"
OUT = ROOT / "renders" / "cache" / "scene.json"

_ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
         "seventeen eighteen nineteen").split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def _words(n: int) -> str:
    if n < 20:
        return _ONES[n]
    if n < 100:
        return _TENS[n // 10] + ("" if n % 10 == 0 else "-" + _ONES[n % 10])
    if n < 1000:
        return _ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " " + _words(n % 100))
    return _words(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + _words(n % 1000))


def spoken(text: str) -> str:
    """The text as it is said (SAY replacements, other numbers in words)."""
    for k, v in SAY.items():
        text = text.replace(k, v)
    return re.sub(r"\d[\d,]*", lambda m: _words(int(m.group(0).replace(",", ""))), text)


def _norm(w: str) -> str:
    return re.sub(r"[^\w.']", "", w.lower()).strip(".")


def at(tm: dict, beat: str, phrase: str | None = None, end: bool = False, off: float = 0.0) -> float:
    """Time of a beat's start/end, or of `phrase` inside it (its first word's start, or its last word's end)."""
    b = tm["beats"][beat]
    if phrase is None:
        return round((b["end"] if end else b["start"]) + off, 3)
    want = [_norm(w) for w in phrase.split()]
    for s in b["sentences"]:
        ws = s["words"]
        for i in range(len(ws) - len(want) + 1):
            if [_norm(w[0]) for w in ws[i:i + len(want)]] == want:
                return round((ws[i + len(want) - 1][2] if end else ws[i][1]) + off, 3)
    raise KeyError(f"{phrase!r} not in {beat}")


ANCHORS = [
    ("gears2", "hook", "gears"), ("never", "hook", "never"), ("touch", "hook", "touch,"), ("yet", "hook", "yet"), ("turning", "hook", "turning"), ("nothing", "hook", "nothing"), ("air", "hook", "air."),
    ("push1", "teeth", "push tooth"), ("against", "teeth", "against"), ("rubbing", "teeth", "rubbing"), ("heat", "teeth", "heat,"), ("oil", "teeth", "oil,"), ("slowly", "teeth", "slowly"), ("grinds", "teeth", "grinds"), ("away", "teeth", "away."),
    ("swapit", "swap", "swap"), ("magnets1", "swap", "magnets,"), ("because1", "swap", "because"), ("opposite", "swap", "opposite"), ("pull1", "swap", "pull"), ("matching", "swap", "matching"), ("push2", "swap", "push,"), ("onewheel", "swap", "one wheel"), ("drags", "swap", "drags"), ("without", "swap", "without"),
    ("only", "weak", "only"), ("few", "weak", "few"), ("gapw", "weak", "gap"), ("sogrip", "weak", "so the grip"), ("weakw", "weak", "weak."),
    ("putone", "inside", "put one"), ("insidew", "inside", "inside"), ("andnow", "inside", "and now"), ("every", "inside", "every"), ("once", "inside", "once."),
    ("strong1", "same", "strong,"), ("butnow", "same", "but now"), ("locked", "same", "locked"), ("andgear", "same", "and a gearbox"), ("change", "same", "change"), ("speed", "same", "speed."),
    ("fewbig", "cancel", "few big"), ("bigw", "cancel", "big magnets inside"), ("andmany", "cancel", "and many"), ("small1", "cancel", "small"), ("butevery", "cancel", "but every"), ("pushes", "cancel", "pushes"), ("pulls", "cancel", "pulls,"), ("soforces", "cancel", "so the forces"), ("cancelw", "cancel", "cancel,"), ("sits", "cancel", "sits"),
    ("trick", "steel", "trick"), ("ringof", "steel", "ring of steel"), ("nevermoves", "steel", "never moves,"), ("because2", "steel", "because"), ("carries", "steel", "carries"), ("better", "steel", "better"), ("sopull", "steel", "so the pull"), ("small2", "steel", "small magnets"), ("help", "steel", "help,"), ("fight", "steel", "fight."),
    ("turns1", "hop", "turns, that"), ("hops", "hop", "hops"), ("piece1", "hop", "piece to"), ("piece2", "hop", "piece, and"), ("eachhop", "hop", "each hop"), ("nudges", "hop", "nudges"), ("little", "hop", "little,"), ("sofive", "hop", "so five"), ("quick", "hop", "quick"), ("oneslow", "hop", "one slow,"), ("strong2", "hop", "strong"), ("turnend", "hop", "turn."),
    ("overload", "end", "overload"), ("notooth", "end", "no tooth"), ("snap", "end", "snap,"), ("because3", "end", "because"), ("slipw", "end", "slip"), ("catch", "end", "catch"), ("hold", "end", "hold"), ("asif", "end", "as if"), ("happened", "end", "happened."),
]


def anchors(tm: dict) -> dict:
    A = {k: at(tm, b, p) for k, b, p in ANCHORS}
    for k, b, p in ANCHORS:
        A[k + "_e"] = at(tm, b, p, end=True)
    for b in tm["beats"]:
        A[b] = at(tm, b)
        A[b + "_end"] = at(tm, b, end=True)
    A["duration"] = tm["duration"]
    return A


def shots(A: dict, D: float) -> dict:
    """The film's shots, [name, start] (the scene and the sound both use them)."""
    cut = [["hero", 0.0], ["gap", A["yet"] - 0.12],
           ["teeth", A["teeth"] - 0.12], ["heat", A["rubbing"] - 0.26], ["wear", A["slowly"] - 0.24],
           ["swap", A["swap"] - 0.12], ["poles", A["because1"] - 0.14], ["drag", A["onewheel"] - 0.12],
           ["weak", A["weak"] - 0.12], ["slip", A["sogrip"] - 0.14],
           ["inside", A["inside"] - 0.12], ["every", A["andnow"] - 0.06],
           ["same", A["same"] - 0.10], ["speed", A["andgear"] - 0.12],
           ["big", A["cancel"] - 0.12], ["small", A["andmany"] - 0.12], ["fight", A["butevery"] - 0.12], ["sits", A["soforces"] - 0.12],
           ["ring", A["steel"] - 0.12], ["flow", A["because2"] - 0.14], ["help", A["sopull"] - 0.12],
           ["hop", A["hop"] - 0.12], ["nudge", A["eachhop"] - 0.20], ["ratio", A["sofive"] - 0.12], ["strong", A["oneslow"] + 0.46],
           ["over", A["end"] - 0.12], ["slipin", A["because3"] - 0.12], ["last", A["asif"] - 0.14]]
    assert all(b[1] - a[1] > 0.6 for a, b in zip(cut, cut[1:])), cut
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


# ------------------------------------------------------------------ how everything turns: one table, read by picture and sound
#   pair sets:  lo = the driving (lower) wheel, up = the driven one (it turns the other way; the scene mirrors it), up = lo when locked
#   coaxial:    inn = inner rotor, out = outer ring; the gear's rule is out = -inn * 4 / 22, the coupling's is out = inn
W0 = 2 * pi * 0.16                      # the pair's speed in the hook, rad/s
CLK = 240                               # samples a second


def hero_angles(A: dict, D: float, u: float) -> tuple[float, float]:
    """the hook and the last shot are one take: u = t in the hook, u = t - D at the end; the driven wheel keeps step"""
    return W0 * u, W0 * u


def slipping(u: float, w: float) -> tuple[float, float]:
    """the 'slip' shot: the driven wheel comes along, its load grows, the poles let go, and then it only jerks as each pole goes by"""
    a, u0, u1 = w * u, 0.16, 0.42
    x = a if u < u0 else w * (u0 + (min(u, u1) - u0) - (min(u, u1) - u0) ** 2 / (2 * (u1 - u0)))
    e = 8 * (a - x)
    return a, x + 0.050 * sin(e) * min(1.0, max(0.0, (u - u0) / 0.2))


def clocks(A: dict, D: float, cuts: list) -> dict:
    st = dict(cuts); names = [n for n, _ in cuts]
    en = {n: (cuts[i + 1][1] if i + 1 < len(cuts) else D) for i, n in enumerate(names)}
    sm = lambda x, a, b: (lambda u: u * u * (3 - 2 * u))(min(1.0, max(0.0, (x - a) / (b - a))))
    N = int(D * CLK) + 2
    lo, up, inn, out = ([0.0] * N for _ in range(4))
    # one constant speed for a shot, in turns a second
    turn = {"gap": 0.045, "teeth": 0.16, "heat": 0.035, "wear": 0.16, "weak": 0.11, "every": 0.09, "same": 0.16, "speed": 0.30,
            "big": 0.05, "small": 0.05, "fight": 0.0, "sits": 0.42, "flow": 0.0, "help": 0.012, "hop": 0.046, "nudge": 0.040, "strong": 0.50}
    dt, a, b, prev = 1 / CLK, 0.0, 0.0, None
    for i in range(N):
        t = min(i * dt, D - 1e-6)
        s = next(n for n in reversed(names) if t >= st[n] - 1e-9)
        u = t - st[s]
        w = 2 * pi * turn.get(s, 0.0)
        if s in ("hero", "last"):
            lo[i], up[i] = hero_angles(A, D, t if s == "hero" else i * dt - D)
        elif s == "slip":
            lo[i], up[i] = slipping(u, W0 * 2.4)
        elif s == "drag":                                            # from rest: the driven wheel follows a little late, swings and settles
            lag = 0.16 * sm(u, 0.0, 0.35) * exp(-max(0.0, u - 0.35) * 2.6) * cos(max(0.0, u - 0.35) * 10)
            g = W0 * 1.1 * (u - 0.45 * (1 - exp(-u / 0.45)))
            lo[i], up[i] = g, g - lag
        elif s == "ratio":                                           # five and a half turns inside while the outer ring makes one
            t0, t1, up_, dn = 0.05, A["oneslow"] + 0.02 - st[s], 0.24, 0.36   # done just as the voice says "one slow", so the result stands for half a second
            v = 1 / (t1 - t0 - (up_ + dn) / 2); x = min(t1 - t0, max(0.0, u - t0)); left = t1 - t0 - x
            q = v * x * x / (2 * up_) if x < up_ else 1 - v * left * left / (2 * dn) if left < dn else v * (x - up_ / 2)
            inn[i], out[i] = 5.5 * 2 * pi * q, -2 * pi * q
        elif s == "over":                                            # the clamp stops the outer ring on 'overload'; the inner one runs on
            x = u - (A["overload"] + 0.34 - st[s]); W = 2 * pi * 0.36
            inn[i] = W * u; free = -W * u * 4 / 22; stop = -W * (A["overload"] + 0.34 - st[s]) * 4 / 22
            out[i] = free if x < 0 else stop + 0.010 * sin(4 * W * x) * exp(-0.3 * x)
        elif s == "slipin":
            W = 2 * pi * 0.13
            inn[i], out[i] = W * u, 0.007 * sin(4 * W * u)
            uc, P = A["catch"] + 0.12 - st[s], 2 * pi / 22           # the overload goes: the poles nearest to each other take hold, swing and run on
            if u > uc:
                eq = lambda q: -W * q * 4 / 22
                m = round(-eq(uc) / P) * P
                out[i] = eq(u) + m + (0.007 * sin(4 * W * uc) - eq(uc) - m) * exp(-5.5 * (u - uc)) * cos(17 * (u - uc))
        elif s in ("poles", "swap", "inside", "ring"):               # these shots pose their parts themselves
            pass
        else:
            lo[i] = up[i] = inn[i] = w * u
            out[i] = 0.0 if s in ("big", "small", "fight", "sits") else inn[i] if s in ("every", "same", "speed") else -inn[i] * 4 / 22
    r = lambda L: [round(v, 6) for v in L]
    def passes(L1, L2, p, shot, k=1.0):                              # the moments the poles let go: a whole pole pair of difference gone by
        i0, i1 = int(st[shot] * CLK) + 2, int(en[shot] * CLK) - 1
        f = lambda i: floor((L1[i] - k * L2[i]) * p / (2 * pi) + 0.5)
        return [round(i * dt, 3) for i in range(i0, i1) if f(i) != f(i - 1)]
    slips = passes(lo, up, 8, "slip")
    coax = passes(inn, out, 4, "over", -5.5) + passes(inn, out, 4, "slipin", -5.5)
    return {"rate": CLK, "lo": r(lo), "up": r(up), "inn": r(inn), "out": r(out), "slips": slips, "coax": [t for t in coax if t > A["overload"] + 0.3], "clamp": round(A["overload"] + 0.34, 3), "catch": round(A["catch"] + 0.12, 3)}


def cues(A: dict) -> list[list]:
    """[t, sound, dB, seed] for everything the scene does on its own clock (more in tools/sfx.py)."""
    return []


def export() -> dict:
    tm = json.loads(TIMINGS.read_text())
    A = anchors(tm)
    data = {
        "scene": style.SCENE, "fps": style.FPS, "frames": tm["frames"], "duration": tm["duration"],
        "palette": style.PALETTE, "anchors": A,
        "words": [w for b in tm["beats"].values() for s in b["sentences"] for w in s["words"]],
        "facts": {},
        "shots": (S := shots(A, tm["duration"])), "clock": clocks(A, tm["duration"], S["cuts"]),
    }
    data["cues"] = [[round(c[0], 4), c[1], round(c[2], 2), c[3]] for c in sorted(cues(A), key=lambda c: c[0])]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data))
    print(f"  scene.json: {len(A)} anchors, {len(S['cuts'])} shots, slips at {data['clock']['slips']} and {data['clock']['coax']}")
    return data


if __name__ == "__main__":
    d = export()
    for k, v in d["anchors"].items():
        if not k.endswith("_e"):
            print(f"    {k:14s} {v:7.2f}")
