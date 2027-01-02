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

from config import style  # noqa: E402
from tools import captions  # noqa: E402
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
    ("party", "hook", "party,"), ("only1", "hook", "only"), ("one1", "hook", "one"), ("clearly", "hook", "clearly"), ("hear1", "hook", "hear"), ("music1", "hook", "music,"), ("eventhough", "hook", "even"), ("everyone", "hook", "everyone"), ("same", "hook", "same"),
    ("she", "step", "she"), ("onestep", "step", "one"), ("step1", "step", "step"), ("side", "step", "side,"), ("almost", "step", "almost"), ("gone", "step", "disappears."),
    ("ordinary", "spread", "ordinary"), ("most", "spread", "most"), ("waves1", "spread", "waves"), ("longer", "spread", "longer"), ("speakerw", "spread", "speaker is"), ("wide", "spread", "wide,"), ("spreadout", "spread", "spread"), ("fillup", "spread", "fill"), ("room", "spread", "room."),
    ("smallerw", "tiny", "smaller"), ("less", "tiny", "less,"), ("panel1", "tiny", "panel"), ("packed", "tiny", "packed"), ("discs", "tiny", "discs"), ("shake", "tiny", "shake"), ("forty", "tiny", "40,000"), ("second", "tiny", "second,"), ("eachw", "tiny", "each"), ("nail1", "tiny", "fingernail."),
    ("push", "array", "push"), ("together", "array", "together,"), ("addup", "array", "add"), ("ahead", "array", "ahead"), ("cancel", "array", "cancel"), ("sides", "array", "sides,"), ("flash", "array", "flashlight"), ("sound0", "array", "sound."),
    ("far", "silent", "far"), ("high", "silent", "high"), ("ears", "silent", "ears,"), ("nobody", "silent", "nobody"), ("thing", "silent", "thing."),
    ("circuit", "load", "circuit"), ("turns", "load", "turns"), ("up1", "load", "up"), ("down1", "load", "down"), ("exact", "load", "exact"), ("shape", "load", "shape"), ("song", "load", "song,"), ("music2", "load", "music"), ("hides", "load", "hides"),
    ("air1", "air", "air"), ("strange", "air", "strange,"), ("strong", "air", "strong,"), ("peaks", "air", "peaks"), ("faster", "air", "faster"), ("dips", "air", "dips,"), ("bends", "air", "bends"), ("shape2", "air", "shape,"), ("music3", "air", "music"), ("comes", "air", "comes"), ("out", "air", "back |out."),
    ("isnt", "where", "isn't"), ("panel2", "where", "panel"), ("airitself", "where", "air"), ("allthe", "where", "all"), ("alongb", "where", "along"), ("beamw", "where", "beam."),
    ("museums", "use", "Museums"), ("one2", "use", "one"), ("talk", "use", "talk"), ("you", "use", "you"), ("next", "use", "next"), ("quietw", "use", "quiet."),
    ("why", "end", "why"), ("home", "end", "home"), ("one3", "end", "one?"),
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
    a = A
    cut = [["hook", 0.0], ["step", a["step"] - .42], ["spk", a["spread"] - .08], ["long", a["most"] - .34],              # spk: the ordinary speaker; long: one take from its width to the whole room
           ["panel", a["tiny"] - .06], ["disc", a["discs"] - .22], ["nail", a["eachw"] - .10],                          # disc: one emitter cut open
           ["array", a["array"] - .08], ["straight", a["flash"] - .34], ["ear", a["silent"] - .06], ["nobody", a["nobody"] - .20],   # array: one disc, then sixteen in step
           ["hide", a["load"] - .34], ["swell", a["exact"] - .10],                                                      # hide: the circuit
           ["strange", a["air"] - .14], ["peaks", a["strong"] - .82], ["bend", a["bends"] - .60], ["out", a["music3"] - .22], ["joy", a["air_end"] + .02],
           ["notspk", a["where"] - .06], ["along", a["airitself"] - .20],
           ["museum", a["use"] - .10], ["quiet", a["you"] + .16], ["end", a["end"] - .16]]
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


BEATS = 120                                                          # the music's clock: 30 bars of four, a whole number a film, so that it loops


def hear(A: dict, D: float) -> dict:
    """How the song is heard by the listener (the camera), as [t, level] curves that the picture, the music and the effects all read. beam: inside it; far: outside it, a trace;
    room: from the ordinary speaker; score: the quiet bed under the explanations; carry: the song as a flutter on the ultrasound"""
    a = A; c = {n: t for n, t in shots(A, D)["cuts"]}; cs, back = c["step"], a["step_end"] - .34
    beam = [[0, .34], [a["only1"], .34], [a["clearly"] - .1, .55], [a["hear1"] + .05, 1], [4.15, 1], [5.0, .10], [cs - .01, .10], [cs + .03, 1], [a["onestep"] + .15, 1], [a["step1"] + .60, .015], [back + .18, .015], [back + .62, 1], [c["spk"] - .02, 1], [c["spk"], 0],
            [c["out"] + .10, 0], [a["comes"] + .1, .45], [c["joy"] - .02, .6], [c["joy"] + .06, 1], [c["notspk"] - .02, 1], [c["notspk"] + .22, .02], [a["airitself"] - .20, .02], [a["allthe"], .55], [a["beamw"], .95], [c["museum"] - .02, .95], [c["museum"] + .02, 0], [c["end"] - .01, 0], [c["end"] + .06, .22], [a["home"], .30], [D, .34]]
    far = [[0, .5], [a["hear1"], .2], [4.2, .2], [5.0, 1], [cs - .01, 1], [cs + .03, 0], [a["step1"], 0], [a["step1"] + .6, 1], [back + .2, 1], [back + .6, 0], [c["notspk"], 0], [c["notspk"] + .3, 1], [a["airitself"], 1], [a["beamw"], 0], [c["end"] - .01, 0], [c["end"] + .06, .6], [D, .5]]
    room = [[0, 0], [a["most"] - .30, 0], [a["most"] - .1, .10], [a["speakerw"], .16], [a["spreadout"] - .25, .22], [a["fillup"] + .1, .85], [c["panel"] - .03, .85], [c["panel"] + .25, 0], [D, 0]]
    score = [[0, 0], [c["spk"] + .02, 0], [c["spk"] + .35, .75], [a["spreadout"] - .3, .7], [a["fillup"], 0], [c["panel"] + .05, 0], [c["panel"] + .5, .9], [c["ear"], .9], [a["high"], .55], [a["nobody"] - .10, .30], [a["nobody"] + .05, 0], [c["hide"] + .05, 0], [c["hide"] + .7, .9], [c["strange"], .9], [a["peaks"], .7], [c["bend"], .8], [c["out"], .75], [a["comes"], 0],
             [c["notspk"] + .15, 0], [c["notspk"] + .8, .6], [a["allthe"], .4], [a["beamw"], 0], [c["museum"] + .05, 0], [c["museum"] + .5, .8], [c["end"], .8], [a["one3"], 0], [D, 0]]
    carry = [[0, 0], [a["turns"], 0], [a["up1"], .10], [a["exact"], .14], [a["hides"], .10], [c["strange"], .07], [a["strange"], .03], [a["bends"], .05], [a["comes"], 0], [D, 0]]
    return dict(beam=beam, far=far, room=room, score=score, carry=carry)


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
        "beat": tm["duration"] / BEATS, "hear": hear(A, tm["duration"])["beam"], "mus": hear(A, tm["duration"]),
        "shots": shots(A, tm["duration"]),
    }
    data["caps"] = captions.groups(data["words"])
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
