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
    ("camera0", "hook", "camera"), ("have", "hook", "they'd have"), ("n576", "hook", "576"), ("mega", "hook", "megapixels"),
    ("beats", "hook", "beats"), ("phone0", "hook", "every phone"), ("made", "hook", "made"), ("andyet", "hook", "and yet"),
    ("each", "hook", "each of"), ("holeW", "hook", "hole"), ("picture", "hook", "picture"), ("rightnow", "hook", "right now"),
    ("brain0", "hook", "your brain is"), ("hiding", "hook", "hiding"), ("fromyou", "hook", "from you"),
    ("close", "test", "close"), ("lefteye", "test", "left eye"), ("stare", "test", "stare"), ("cross", "test", "cross"),
    ("slowly", "test", "slowly"), ("closer", "test", "closer"), ("until", "test", "until"), ("reddot", "test", "red dot"),
    ("disappears", "test", "disappears"),
    ("nerve", "hole", "nerve"), ("leaves", "hole", "leaves"), ("nolight", "hole", "no light"), ("sensors", "hole", "sensors"),
    ("paints", "hole", "paints"), ("gap", "hole", "gap"),
    ("vanished", "cta", "vanished"), ("like", "cta", "like"), ("typegone", "cta", "type gone"), ("comments", "cta", "comments"),
    ("send", "cta", "send this"), ("friend", "cta", "friend"), ("believe", "cta", "believe"),
    ("notEven", "fake", "not even"), ("trick", "fake", "trick"), ("only1", "fake", "only a"), ("spot", "fake", "spot"),
    ("width", "fake", "width"), ("thumb", "fake", "thumb"), ("armslen", "fake", "arm's length"), ("sharp1", "fake", "truly sharp"),
    ("everything", "fake", "everything"), ("blurry", "fake", "blurry"),
    ("jump", "stitch", "jump"), ("three", "stitch", "three times"), ("second", "stitch", "second"), ("brain2", "stitch", "your brain"),
    ("stitches", "stitch", "stitches"), ("snapshots", "stitch", "snapshots"), ("both", "stitch", "both"), ("oneW", "stitch", "the one"),
    ("wide", "stitch", "wide"), ("w3d", "stitch", "3D"), ("world", "stitch", "world"), ("think", "stitch", "think"),
    ("engineers", "robots", "engineers"), ("robot", "robots", "robot eyes"), ("copying", "robots", "copying"),
    ("cameras", "robots", "cameras"), ("notice", "robots", "notice"), ("changes", "robots", "changes"), ("instead", "robots", "instead"),
    ("adding", "robots", "adding"), ("megapix2", "robots", "megapixels"),
    ("best", "outro", "best"), ("camera2", "outro", "camera you"), ("really", "outro", "really"), ("brain3", "outro", "your brain"),
    ("which3", "outro", "which is"), ("forget", "outro", "forget"), ("tell", "outro", "tell you"), ("that", "outro", "that"),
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
    cut = [["iris", 0.0], ["dive", A["have"] - 0.05], ["versus", A["beats"] - 0.22], ["holeview", A["andyet"] - 0.2],
           ["card", A["test"] - 0.25], ["xray", A["hole"] - 0.12], ["disc", A["nolight"] - 0.3], ["fill", A["paints"] - 0.55],
           ["cta", A["cta"] - 0.2], ["meadow", A["fake"] - 0.15], ["saccade", A["stitch"] - 0.1], ["stereo", A["both"] - 0.3],
           ["depth", A["wide"] - 0.25], ["robot", A["robots"] - 0.15], ["events", A["cameras"] - 0.3],
           ["head", A["outro"] - 0.15], ["return", A["which3"] - 0.1]]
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
        "facts": {"CROSS_X": facts.CROSS_X, "DOT_X": facts.DOT_X, "TEST_Y": facts.TEST_Y, "DOT_PX": facts.DOT_PX},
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
