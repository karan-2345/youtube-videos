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
    ("pump1", "hook", "pump"), ("water1", "hook", "water"), ("up1", "hook", "up"), ("mountain", "hook", "mountain"), ("motor", "hook", "motor"), ("fuel", "hook", "fuel"), ("electricity", "hook", "electricity"),
    ("built", "hook", "built"), ("problem1", "hook", "problem"), ("never", "level", "never"), ("climbs1", "level", "climbs"), ("higher1", "level", "higher"), ("started", "level", "started"),
    ("race", "run", "race"), ("long", "run", "long"), ("slam1", "run", "slam"), ("shut1", "run", "shut"),
    ("rushing", "bang", "rushing"), ("nowhere", "bang", "nowhere"), ("pressure1", "bang", "pressure"), ("shoots", "bang", "shoots"), ("bang1", "bang", "bang"), ("oldpipes", "bang", "old pipes"),
    ("add", "branch", "add"), ("second", "branch", "second"), ("bang2", "branch", "bang"), ("throws", "branch", "throws"), ("upwards", "branch", "upwards"), ("falls1", "branch", "falls"), ("down1", "branch", "down"),
    ("oneway", "check", "one-way"), ("snaps", "check", "snaps"), ("shut2", "check", "shut"), ("every1", "check", "every"), ("bang3", "check", "bang"), ("lifts", "check", "lifts"), ("higher2", "check", "higher"),
    ("violent", "dome", "violent"), ("jerks1", "dome", "jerks"), ("trap", "dome", "trap"), ("air1", "dome", "air"), ("iron", "dome", "iron"), ("dome1", "dome", "dome"), ("squeezes", "dome", "squeezes"), ("spring1", "dome", "spring"), ("smooths", "dome", "smooths"),
    ("work", "tap", "work"), ("allday1", "tap", "all day"), ("in1796", "tap", "1796"), ("balloon1", "tap", "balloon"), ("joseph", "tap", "Joseph"), ("adds", "tap", "adds"), ("valve2", "tap", "valve"), ("itself", "tap", "itself"), ("slams2", "tap", "slams"), ("shut3", "tap", "shut"), ("drops1", "tap", "drops"), ("fallsopen", "tap", "falls open"), ("open1", "tap", "open"),
    ("carries", "sip", "carries"), ("away", "sip", "away"), ("tiny", "sip", "tiny"), ("hole1", "sip", "hole"), ("sips", "sip", "sips"), ("fresh", "sip", "fresh"), ("bubble", "sip", "bubble"), ("every2", "sip", "every"), ("beat1", "sip", "beat"),
    ("most", "end", "Most"), ("spills", "end", "spills"), ("tenth1", "end", "tenth"), ("top", "end", "top"), ("only", "end", "only"), ("two1", "end", "two"), ("some", "end", "some"), ("beating", "end", "beating"), ("hundred", "end", "hundred"),
]
# the moments the machine bangs (the scene, the sound effects and the music all read these from scene.json)
SLAMS = [17.16, 25.20, 30.38, 33.13, 33.76, 34.31, 35.28, 35.80, 36.30, 39.41, 40.33, 41.30, 42.30, 42.80, 43.30, 43.80, 44.30, 44.80]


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
    cut = [["hero", 0.0], ["nomotor", 2.46], ["nofuel", 3.50], ["noelec", 4.36], ["apart", 5.72], ["level", 7.90], ["intake", 12.80], ["race", 14.35], ["slam", 16.0],
           ["stop", 17.55], ["spike", 19.85], ["pipes", 21.05], ["second", 23.30], ["throw", 25.08], ["fall", 27.05], ["valve", 28.80], ["snap", 30.60], ["ratchet", 32.25],
           ["jerks", 34.80], ["domein", 36.85], ["spring", 39.05], ["smooth", 40.60], ["allday", 41.85], ["balloon", 44.85], ["fit", 49.02], ["drag", 50.10], ["drop", 52.25],
           ["eaten", 55.10], ["hole", 58.05], ["sip", 59.10], ["spill", 61.35], ["tenth", 64.50], ["two", 66.85], ["years", 68.45]]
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
        "facts": {}, "slams": SLAMS,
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
