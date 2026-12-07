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
    ("chatgpt", "hook", "ChatGPT"), ("runs", "hook", "runs"), ("video", "hook", "video game"), ("chips", "hook", "chips"),
    ("trick", "hook", "trick"), ("turned", "hook", "turned"), ("aibrains", "hook", "AI brains"), ("called", "hook", "called"),
    ("cuda0", "hook", "CUDA"),
    ("whyq", "why", "So why"), ("gamechip", "why", "game chip"), ("because", "why", "Because"), ("frame", "why", "every frame"),
    ("millions", "why", "millions"), ("pixels", "why", "pixels"), ("same", "why", "same little"), ("calc", "why", "calculation"),
    ("instead", "why", "instead"), ("few", "why", "few big"), ("bigcores", "why", "big cores"), ("thousands", "why", "thousands"),
    ("tiny", "why", "tiny ones"), ("working", "why", "working"), ("once", "why", "at once"),
    ("scientists", "hack", "Scientists"), ("wanted", "hack", "wanted"), ("power", "hack", "power"), ("badly", "hack", "badly"),
    ("started", "hack", "started"), ("disguising", "hack", "disguising"), ("maths", "hack", "maths"), ("pictures", "hack", "pictures"),
    ("chip2", "hack", "the chip"), ("solved", "hack", "solved"), ("thinking", "hack", "thinking"), ("drawing", "hack", "drawing"),
    ("game2", "hack", "a game"),
    ("changed", "cuda", "changed"), ("y2007", "cuda", "2007"), ("nvidia", "cuda", "NVIDIA"), ("released", "cuda", "released"),
    ("cuda1", "cuda", "CUDA"), ("programmers", "cuda", "programmers"), ("finally", "cuda", "finally"), ("talk", "cuda", "talk"),
    ("cores2", "cuda", "those cores"), ("plain", "cuda", "plain code"),
    ("write", "kernel", "write"), ("function", "kernel", "small function"), ("kern", "kernel", "a kernel"), ("runs2", "kernel", "CUDA runs"),
    ("thousands2", "kernel", "thousands of threads"), ("threads", "kernel", "threads"), ("atonce", "kernel", "at once"),
    ("squads", "kernel", "squads"), ("t32", "kernel", "thirty-two"), ("march", "kernel", "march"), ("step", "kernel", "perfect step"),
    ("y2012", "alexnet", "2012"), ("student", "alexnet", "student"), ("trained", "alexnet", "trained"), ("twocards", "alexnet", "two gaming"),
    ("bedroom", "alexnet", "bedroom"), ("crushed", "alexnet", "crushed"), ("rival", "alexnet", "rival"), ("photos", "alexnet", "recognising photos"),
    ("kicking", "alexnet", "kicking"), ("boom", "alexnet", "AI boom"),
    ("biggest", "today", "biggest"), ("gcard", "today", "gaming card"), ("n21760", "today", "21,760"), ("cores3", "today", "21,760 cores"),
    ("everyone", "today", "everyone"), ("earth", "today", "Earth"), ("onesum", "today", "one sum"), ("asecond", "today", "a second"),
    ("need", "today", "need over"), ("three", "today", "three hours"), ("match", "today", "match"), ("onesec", "today", "one second of"),
    ("like", "outro", "hit like"), ("comment", "outro", "comment"), ("gcard2", "outro", "graphics card"), ("send", "outro", "send this"),
    ("friend", "outro", "friend"), ("games", "outro", "just for games"),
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
    """The cut list (the scene and the sound both use it): [name, start]."""
    cut = [["hero", 0.0], ["die", A["aibrains"] - 0.3], ["whyq", A["whyq"] - 0.12], ["pixels", A["because"] - 0.2],
           ["race", A["instead"] - 0.25], ["numbers", A["hack"] - 0.12], ["solve", A["chip2"] - 0.3],
           ["code", A["cuda"] - 0.12], ["kern", A["kernel"] - 0.12], ["warps", A["squads"] - 0.3],
           ["bedroom", A["alexnet"] - 0.12], ["scores", A["crushed"] - 0.2], ["boom", A["kicking"] - 0.25],
           ["big", A["today"] - 0.12], ["count", A["n21760"] - 0.3], ["earth", A["everyone"] - 0.3], ["outro", A["outro"] - 0.12]]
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
