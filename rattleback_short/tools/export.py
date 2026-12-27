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
    ("reverse", "hook", "reverse"), ("watch", "hook", "Watch"), ("strangely", "both", "Strangely"), ("one", "both", "one"), ("direction", "both", "direction"),
    ("beneath", "under", "underneath"), ("curved", "under", "curved"), ("twisted", "under", "twisted"), ("line", "under", "line"), ("weight", "under", "weight"),
    ("wrong", "touch", "wrong"), ("friction", "touch", "friction"), ("point", "touch", "point"), ("nudges", "touch", "nudges"), ("rock", "touch", "rock"),
    ("grows", "drain", "grows"), ("energy", "drain", "energy"), ("out", "drain", "out"), ("still", "back", "still"), ("same", "back", "and the same"), ("turns", "back", "turns"), ("spin2", "back", "spin"), ("other", "back", "other"),
    ("rattle", "name", "rattleback"), ("even", "name", "Even"), ("gentle", "name", "gentle"), ("make", "name", "make"),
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


STOP = json.loads((ROOT / "assets/sim/meta.json").read_text())["runs"]["wrong"]["stop"]          # simulated seconds until the stone stands still
BEAD = json.loads((ROOT / "assets/sim/meta.json").read_text())["bead"]


def shots(A: dict, D: float) -> dict:
    """The film's shots, [name, start], and for every shot how film time runs through the recording: [[film, simulated], ...], linear between."""
    cut = [["hook", 0.0], ["both", A["strangely"] - .24], ["under", A["under"] - .22], ["wrong", A["touch"] - .16], ["contact", A["friction"] - .12], ["rock", A["nudges_e"] + .02],
           ["drain", A["drain"] - .20], ["still", A["back"] - .16], ["back", A["same"] - .10], ["name", A["name"] - .34]]
    s, e = dict(cut), {n: (cut[i + 1][1] if i + 1 < len(cut) else D) for i, (n, _) in enumerate(cut)}
    tap = A["gentle"] - .30                                                       # film time at which the bead touches the stone
    run = {
        "hook": ["wrong", [[0, 0], [e["hook"], e["hook"]]]],                       # real time
        "both": ["wrong", [[s["both"], 0], [e["both"], e["both"] - s["both"]]]],    # real time (and "right" beside it)
        "under": ["glass", [[s["under"], .10], [A["beneath"], .55], [A["curved"], .72], [e["under"], .86]]],
        "wrong": ["wrong", [[s["wrong"], .05], [e["wrong"], .05 + .45 * (e["wrong"] - s["wrong"])]]],
        "contact": ["wrong", [[s["contact"], .62], [e["contact"], .62 + .17 * (e["contact"] - s["contact"])]]],
        "rock": ["wrong", [[s["rock"], 1.00], [e["rock"], 1.00 + .24 * (e["rock"] - s["rock"])]]],
        "drain": ["wrong", [[s["drain"], .30], [A["out"] + .25, STOP - .05], [e["drain"], STOP + .02]]],
        "still": ["wrong", [[s["still"], STOP - .05], [e["still"], STOP - .05 + .16 * (e["still"] - s["still"])]]],
        "back": ["wrong", [[s["back"], STOP - .02], [A["spin2"], STOP + .50], [e["back"], STOP + 1.75]]],
        "name": ["tap", [[s["name"], BEAD["t"] - .20 - (tap - .5 - s["name"])], [tap - .5, BEAD["t"] - .20], [tap + .9, BEAD["t"] + .36], [e["name"], BEAD["t"] + .36 + (e["name"] - tap - .9)]]],      # the tap at 0.4 of its speed, then real time
    }
    return {"cuts": [[n, round(t, 4)] for n, t in cut], "run": run, "tap": tap, "stop": STOP}


def cues(A: dict) -> list[list]:
    return []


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
        "facts": {}, 
        "shots": shots(A, tm["duration"]),
    }
    data["caps"] = caption_groups(data["words"])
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
