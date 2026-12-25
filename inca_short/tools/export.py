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
    k = len(phrase.split("|")[0].split()) if "|" in phrase else 0        # "single |one.": the "one" that follows "single"
    want = [_norm(w) for w in phrase.replace("|", " ").split()]
    for s in b["sentences"]:
        ws = s["words"]
        for i in range(len(ws) - len(want) + 1):
            if [_norm(w[0]) for w in ws[i:i + len(want)]] == want:
                return round((ws[i + len(want) - 1][2] if end else ws[i + k][1]) + off, 3)
    raise KeyError(f"{phrase!r} not in {beat}")


ANCHORS = [
    ("massive", "hook", "massive"), ("fit1", "hook", "fit"), ("together", "hook", "together"), ("tightly", "hook", "tightly"),
    ("evena", "hook", "even"), ("blade", "hook", "blade"), ("struggles", "hook", "struggles"), ("enter", "hook", "enter"), ("gaps", "hook", "gaps."),
    ("nocem", "bare", "no cement"), ("between", "bare", "between"), ("andyet", "bare", "and yet"), ("stood", "bare", "stood"), ("cusco", "bare", "Cusco"), ("y500", "bare", "500"), ("years", "bare", "years,"),
    ("eventho", "bare", "even though"), ("biggest", "bare", "biggest"), ("weigh", "bare", "weigh"), ("t100", "bare", "100"),
    ("twelve12", "twelve", "twelve"), ("corners", "twelve", "corners,"), ("neigh", "twelve", "neighbours"), ("shaped", "twelve", "shaped"), ("every", "twelve", "every"), ("one1", "twelve", "single |one."),
    ("inca", "tools", "Inca"), ("noiron", "tools", "no iron"), ("picked", "tools", "picked"), ("river", "tools", "river"), ("pound", "tools", "pounded"), ("chip1", "tools", "chip"), ("chip2", "tools", "by |chip,"), ("until1", "tools", "until"), ("shape", "tools", "shape."),
    ("rested", "fit", "rested"), ("another", "fit", "another"), ("lifted", "fit", "lifted"), ("wherever", "fit", "wherever"), ("dustw", "fit", "dust"), ("crushed", "fit", "crushed"), ("touching", "fit", "touching,"), ("pound2", "fit", "pounded"), ("spot", "fit", "spot"), ("deeper", "fit", "deeper."),
    ("again1", "again", "again"), ("again2", "again", "and |again,"), ("until2", "again", "until"), ("topstone", "again", "top"), ("sat", "again", "sat"), ("bottom", "again", "bottom"), ("likean", "again", "like"), ("egg", "again", "egg"), ("nest", "again", "nest."),
    ("jigsaw", "quake", "jigsaw"), ("beaut", "quake", "beautiful,"), ("because2", "quake", "because"), ("shakes", "quake", "shakes,"), ("square", "quake", "square"), ("slide", "quake", "slide"), ("longs", "quake", "long"), ("joints", "quake", "joints,"),
    ("whilet", "quake", "while"), ("nostr", "quake", "no straight"), ("line1", "quake", "line"), ("follow", "quake", "follow,"), ("sostones", "quake", "so"), ("grip", "quake", "grip"), ("friction", "quake", "friction"), ("soaks", "quake", "soaks"), ("shaking", "quake", "shaking."),
    ("andwhen", "church", "And when"), ("quake50", "church", "earthquake"), ("split", "church", "split"), ("church1", "church", "church"), ("y1950", "church", "1950,"), ("oldinca", "church", "old"), ("hidden", "church", "hidden"), ("came", "church", "came"), ("rubble1", "church", "rubble"), ("still", "church", "still"), ("standing", "church", "standing."),
    ("five", "end", "five"), ("shakingg", "end", "shaking"), ("without", "end", "without"), ("cement2", "end", "cement,"),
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
    """Named stretches of the one continuous camera move (the scene and the sound both use them): [name, start]."""
    cut = [["hook", 0.0], ["city", A["andyet"] - 0.14], ["giant", A["eventho"] - 0.12], ["twelve", A["twelve"] - 0.2],
           ["noiron", A["tools"] - 0.16], ["cobble", A["picked"] - 0.42], ["pound", A["pound"] - 0.2], ["rest", A["fit"] - 0.14],
           ["dust", A["wherever"] - 0.36], ["deeper", A["pound2"] - 0.4], ["again", A["again"] - 0.14], ["egg", A["likean"] - 0.06],
           ["jig", A["quake"] - 0.12], ["slide", A["because2"] - 0.06], ["lock", A["whilet"] - 0.12], ["grip", A["sostones"] - 0.06],
           ["church", A["church"] - 0.12], ["home", A["end"] - 0.14]]
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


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
