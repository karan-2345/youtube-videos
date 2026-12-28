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

from config import captions, facts, style  # noqa: E402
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
    ("bend", "hook", "bends"), ("robot", "hook", "robots"), ("precise", "hook", "precision"),
    ("watch", "puzzle", "watch"), ("dot", "puzzle", "white dot"), ("middle", "puzzle", "middle"),
    ("cw", "puzzle", "clockwise"), ("reverse", "puzzle", "creeps backwards"),
    ("why", "open", "why"), ("name", "open", "harmonic drive"), ("lift", "open", "apart"),
    ("rigid", "shell", "rigid ring"), ("thin", "shell", "thin"), ("cup", "shell", "cup"),
    ("tooth", "shell", "teeth"), ("rim", "shell", "rim"),
    ("motor", "push", "motor"), ("oval", "push", "oval"), ("inside", "push", "inside"),
    ("flex", "push", "bending"), ("seat", "push", "mesh"), ("pair", "push", "two"), ("ends", "push", "sides"),
    ("spin", "travel", "spins"), ("points", "travel", "contact points"), ("chase", "travel", "travel"),
    ("audit", "count", "count"), ("inner", "count", "cup"), ("small", "count", "200"),
    ("outer", "count", "ring"), ("large", "count", "202"),
    ("fixed", "step", "held still"), ("once", "step", "one turn"), ("walk", "step", "walks"),
    ("back", "step", "back"), ("exact", "step", "exactly"), ("two", "step", "two teeth"),
    ("drive", "payoff", "motor"), ("hundred", "payoff", "100"), ("single", "payoff", "one turn"),
    ("joint", "payoff", "joint"),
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
    cut = [
        ["hero", 0], ["place", A["robot"] - .02],
        ["watch", A["puzzle"] - .12], ["dot", A["cw_e"] + .02],
        ["explode", A["open"] - .13], ["case", A["shell"] - .06],
        ["cup", A["thin"] - .17], ["flank", A["tooth"] - .04],
        ["input", A["push"] - .08], ["press", A["flex"] - .15],
        ["mesh", A["pair"] - .25], ["wave", A["travel"] - .12],
        ["chase", A["points"] - .05], ["count", A["count"] - .14],
        ["turn", A["step"] - .12], ["index", A["walk"] - .12],
        ["output", A["payoff"] - .12], ["arm", A["single"] - .35],
        ["last", A["end"] - .12],
    ]
    assert not set(b for _, b, _ in ANCHORS).intersection(a for a, _, _ in ANCHORS)
    assert all(a[1] < b[1] for a, b in zip(cut, cut[1:]))
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


def cues(A: dict) -> list[list]:
    """Sparse, dry mechanical accents. Do not fill the gaps with a whir."""
    events = [
        ("bend", .04, 0, 305, .024), ("precise", .28, -2, 344, .018),
        ("lift", 0, -3, 319, .019), ("seat", 0, -1, 370, .022),
        ("small", 0, -4, 471, .014), ("large", 0, -4, 525, .014),
        ("fixed", .03, -4, 276, .021),
        ("two", 0, -2, 425, .015), ("two", .153, -2, 428, .015),
        ("single", 0, -3, 305, .022),
    ]
    return [[A[key]+offset, "contact", db, 610+j, f, decay]
            for j,(key,offset,db,f,decay) in enumerate(events)]


_PLAIN = re.compile(r"[^a-z0-9']")


def caption_groups(words: list) -> list[dict]:
    """config/captions.py with the measured times: every group as lines of words {w, a, b, k: strong, fx}; the words must be the script's own, in order"""
    out, i = [], 0
    for beat, text in captions.CAPTIONS.items():
        for raw in filter(None, (x.strip() for x in text.splitlines())):
            opt = dict(re.findall(r"@(\w+)=(\S+)", raw))
            lines, strong = [], False
            for ln in re.sub(r"@\w+=\S+\s*", "", raw).split("|"):
                row = []
                for tok in re.sub(r"\}(?=\S)", "} ", ln).split():
                    fx = re.search(r"\{(\w+)\}", tok); tok = re.sub(r"\{\w+\}", "", tok)
                    if tok.startswith("*"): strong, tok = True, tok[1:]
                    end = tok.endswith("*"); w = tok[:-1] if end else tok
                    src = words[i]; assert _PLAIN.sub("", w.lower()) == _PLAIN.sub("", src[0].lower()), (beat, raw, w, src)
                    row.append({"w": w, "a": src[1], "b": src[2], "k": strong, "fx": fx.group(1) if fx else ""}); i += 1
                    if end: strong = False
                lines.append(row)
            assert not strong, raw; assert len(lines) <= 2, raw; n = sum(map(len, lines)); assert n <= 7, (n, raw)
            for row in lines:                                        # an effect on the last word of a strong phrase holds for the whole phrase
                for j in range(len(row) - 2, -1, -1):
                    if row[j]["k"] and row[j + 1]["k"] and row[j + 1]["fx"] and not row[j]["fx"]: row[j]["fx"] = row[j + 1]["fx"]
            out.append({"beat": beat, "a": lines[0][0]["a"], "b": lines[-1][-1]["b"], "y": int(opt.get("y", 1400)), "tone": opt.get("tone", "dark"), "lines": lines})
    assert i == len(words), (i, len(words))
    return out


def export() -> dict:
    tm = json.loads(TIMINGS.read_text())
    A = anchors(tm)
    data = {
        "scene": style.SCENE, "fps": style.FPS, "frames": tm["frames"], "duration": tm["duration"],
        "palette": style.PALETTE, "anchors": A,
        "words": [w for b in tm["beats"].values() for s in b["sentences"] for w in s["words"]],
        "facts": {"cup": facts.CUP, "ring": facts.RING},
        "shots": shots(A, tm["duration"]),
    }
    data["caps"] = caption_groups(data["words"])
    data["cues"] = [[round(c[0], 4), *c[1:]] for c in sorted(cues(A), key=lambda c: c[0])]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data))
    print(f"  scene.json: {len(A)} anchors, {len(data['cues'])} cues")
    return data


if __name__ == "__main__":
    d = export()
    for k, v in d["anchors"].items():
        if not k.endswith("_e"):
            print(f"    {k:14s} {v:7.2f}")
