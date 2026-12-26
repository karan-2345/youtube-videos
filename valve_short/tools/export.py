"""
tools/export.py -- everything the 3D scene shows, as data: word and phrase times measured on the voice (see
tools/align.py), and the sound cue sheet. Writes renders/cache/scene.json.
"""

from __future__ import annotations

import json
import re
import sys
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
    ("invented", "hook", "invented"), ("nomove", "hook", "no moving parts,"), ("twisted", "hook", "twisted loops"), ("lets", "hook", "let water"), ("race", "hook", "race one way"), ("fight", "hook", "fight it"), ("other", "hook", "other."),
    ("problem", "flap", "problem"), ("oneway", "flap", "one-way valve"), ("aflap", "flap", "flap,"), ("slams", "flap", "slams shut"), ("again1", "flap", "again and"), ("again2", "flap", "again until"), ("wears", "flap", "wears out"), ("leaks", "flap", "leaks."),
    ("throwit", "pipe", "throw"), ("away", "pipe", "away,"), ("empty", "pipe", "empty pipe"), ("backw", "pipe", "backwards"), ("easily", "pipe", "easily."),
    ("putwalls", "walls", "walls in"), ("slowit", "walls", "slow it down,"), ("butthey", "walls", "but they"), ("good", "walls", "good direction"), ("too", "walls", "too."),
    ("keep", "loop", "keep the middle"), ("open", "loop", "open"), ("carve", "loop", "carve"), ("intoside", "loop", "into the side,"), ("because", "loop", "because"), ("forward", "loop", "forward"), ("straight", "loop", "straight past"),
    ("tries", "back", "tries"), ("comeback", "back", "back,"), ("shoots", "back", "shoots into"), ("swings", "back", "swings"), ("around", "back", "around,"), ("crashes", "back", "crashes"), ("rightback", "back", "right back"), ("behind", "back", "behind"),
    ("oneloop", "chain", "One loop"), ("weak", "chain", "weak,"), ("addone", "chain", "add another"), ("otherside", "chain", "side,"), ("another2", "chain", "another,"), ("eleven", "chain", "eleven loops"), ("throwing", "chain", "throwing"), ("itself", "chain", "itself."),
    ("still", "leak", "still leaks,"), ("steady", "leak", "steady flow,"), ("backhard", "leak", "backwards"), ("twice", "leak", "twice"), ("asforw", "leak", "forwards."),
    ("sendit", "pulse", "send"), ("quick", "pulse", "quick pulses,"), ("push", "pulse", "push"), ("ahead", "pulse", "ahead"), ("pull", "pulse", "pull"), ("tangled", "pulse", "tangled"), ("shake", "pulse", "shake"), ("pump", "pulse", "pump."),
    ("patented", "end", "patented"), ("y1920", "end", "1920,"), ("century", "end", "century"), ("built", "end", "built"), ("phone", "end", "phone's"), ("cooling", "end", "cooling"), ("only", "end", "only the water"), ("nothing", "end", "nothing"), ("wearout", "end", "wear out."),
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
    cut = [["hero", 0.0], ["loops", A["twisted"] - 0.36], ["twin", A["lets"] - 0.06],
           ["flapin", A["flap"] - 0.12], ["slam", A["slams"] - 0.22], ["worn", A["again2"] + 0.42],
           ["throw", A["pipe"] - 0.10], ["empty", A["away_e"] + 0.05],
           ["fins", A["walls"] - 0.10], ["both", A["butthey"] - 0.14],
           ["open", A["loop"] - 0.10], ["carve", A["carve"] - 0.22], ["past", A["because"] - 0.10],
           ["return", A["back"] - 0.10], ["shoot", A["shoots"] - 0.26], ["crash", A["crashes"] - 0.12],
           ["weak", A["oneloop"] - 0.12], ["add", A["addone"] - 0.36], ["eleven", A["eleven"] - 0.10], ["throwback", A["throwing"] - 0.12],
           ["leak", A["leak"] - 0.12], ["twice", A["steady"] - 0.28],
           ["pulses", A["pulse"] - 0.10], ["pushpull", A["push"] - 0.46], ["pump", A["shake"] - 0.56],
           ["patent", A["end"] - 0.12], ["phone", A["built"] - 0.30], ["last", A["only"] - 0.34]]
    assert all(b[1] - a[1] > 0.6 for a, b in zip(cut, cut[1:])), cut
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


def slams(A: dict) -> list[float]:
    """the moments the flap hits its seat: on 'slams' and 'again ... again', then faster while it wears out"""
    return [round(t, 3) for t in (A["slams"] + 0.10, A["again1"] + 0.08, A["again2"] + 0.08, A["wears"] - 0.10, A["wears"] + 0.24, A["wears"] + 0.56)]


def flap_angle(A: dict, t: float) -> float:
    """how far the ordinary valve's flap is open (radians): it flutters in the stream, slams, bounces, is pushed open again, and leaks once worn"""
    from math import exp, sin
    S = slams(A)
    sm = lambda a, b: (lambda u: u * u * (3 - 2 * u))(min(1.0, max(0.0, (t - a) / (b - a))))
    top = lambda i: (1.10, 1.02, 0.98, 0.60, 0.44, 0.42)[i]                       # how far it opens before slam i
    gap = lambda i: 0.0 if i < 3 else 0.035 * (i - 2)                             # what stays open once it is worn
    i = next((k for k, s in enumerate(S) if t < s), len(S))
    if i == len(S):
        return gap(i - 1) + 0.09 * exp(-(t - S[-1]) * 7) * abs(sin((t - S[-1]) * 26)) + 0.012 * (1 + sin(t * 41))
    room = S[i] - S[i - 1] if i else 9.0
    dc = min(0.17, 0.32 * room)
    up = 1.0 if i == 0 else sm(S[i - 1] + 0.10, S[i - 1] + min(0.42, 0.62 * room))
    a = top(i) * up + (0.035 * sin(t * 9.1) + 0.02 * sin(t * 23.0)) * up
    if i:
        a = max(a, gap(i - 1) + 0.11 * exp(-(t - S[i - 1]) * 16) * abs(sin((t - S[i - 1]) * 30)))
    u = min(1.0, max(0.0, (t - (S[i] - dc)) / dc))
    return gap(i) * u * u + a * (1 - u * u)


def _rate(A: dict, t: float) -> float:
    """how many shakes a second the water gets: quick, then one push and one pull in slow motion, then quick again"""
    sm = lambda a, b: (lambda u: u * u * (3 - 2 * u))(min(1.0, max(0.0, (t - a) / (b - a))))
    slow = sm(A["push"] - 0.75, A["push"] - 0.35) * (1 - sm(A["shake"] - 0.75, A["shake"] - 0.45))
    return 2.3 * (1 - slow) + 0.335 * slow


def phase(A: dict, t: float) -> float:
    """the shaker's clock, in shakes: the water runs up from .25 to .75 of a shake and back from .75 to 1.25; .25 falls on 'push'"""
    if t < A["pulse"] - 1.0 or t > A["pulse_end"] + 1.2:
        return 0.0
    t0, h = A["push"] - 0.12, 1 / 240
    n = int(round((t - t0) / h))
    k = range(0, n) if n >= 0 else range(n, 0)
    s = sum(_rate(A, t0 + (i + 0.5) * h) for i in k) * h
    return 100.25 + (s if n >= 0 else -s)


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
        "facts": {}, "slams": slams(A), "flap": [round(flap_angle(A, k / style.FPS), 4) for k in range(int(A["throwit"] * style.FPS) + 60)], "phase": [round(phase(A, k / style.FPS), 5) for k in range(tm["frames"] + 1)],
        "shots": shots(A, tm["duration"]),
    }
    data["cues"] = [[round(c[0], 4), c[1], round(c[2], 2), c[3]] for c in sorted(cues(A), key=lambda c: c[0])]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data))
    print(f"  scene.json: {len(A)} anchors, {len(data['cues'])} cues")
    return data


if __name__ == "__main__":
    d = export()
    for k, v in d["anchors"].items():
        if not k.endswith("_e"):
            print(f"    {k:14s} {v:7.2f}")
