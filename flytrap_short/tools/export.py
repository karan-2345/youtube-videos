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
    ("plant0", "hook", "plant"), ("counting0", "hook", "counting"), ("hair0", "hook", "hair"), ("fly0", "hook", "fly"),
    ("touches0", "hook", "touches"), ("moment", "hook", "moment"), ("reaches", "hook", "reaches"), ("two0", "hook", "two"),
    ("trap0", "hook", "the trap"), ("slams", "hook", "slams"), ("shut", "hook", "shut"),
    ("takes", "snap", "takes"), ("tenth", "snap", "tenth"), ("second", "snap", "second"), ("faster", "snap", "faster"),
    ("blink", "snap", "blink"), ("because1", "snap", "because"), ("leaves", "snap", "leaves"), ("held", "snap", "held"),
    ("bent", "snap", "bent"), ("spring", "snap", "spring"), ("flips", "snap", "flips"), ("insideout", "snap", "inside out"),
    ("waits", "why", "waits"), ("fortwo", "why", "for two"), ("costs", "why", "costs"), ("energy", "why", "energy"),
    ("so1", "why", "so if"), ("raindrop", "why", "raindrop"), ("hits", "why", "hits"), ("onehair", "why", "one hair"),
    ("nothing", "why", "nothing"), ("happens", "why", "happens"), ("halfmin", "why", "half a minute"), ("later1", "why", "later"),
    ("forgets", "why", "forgets"),
    ("alive", "five", "alive"), ("kicking", "five", "kicking"), ("keeps2", "five", "keeps counting"), ("counting2", "five", "counting"),
    ("until", "five", "until"), ("at5", "five", "five"), ("knows", "five", "knows"), ("caught", "five", "caught"),
    ("food", "five", "real food"), ("floods", "five", "floods"), ("digestive", "five", "digestive"), ("juice", "five", "juice"),
    ("without", "nerve", "without"), ("brain", "nerve", "brain"), ("because2", "nerve", "because"), ("touch2", "nerve", "every touch"),
    ("sends", "nerve", "sends"), ("electric", "nerve", "electric"), ("pulse", "nerve", "pulse"), ("leaf", "nerve", "the leaf"),
    ("likenerve", "nerve", "like a nerve"), ("nerveW", "nerve", "nerve"), ("y1873", "nerve", "1873"), ("darwin", "nerve", "Charles Darwin"),
    ("asked", "nerve", "asked"), ("scientist", "nerve", "scientist"), ("wire", "nerve", "wire"), ("flyw", "nerve", "a fly walking"),
    ("walking", "nerve", "walking"), ("made", "nerve", "made"), ("needle", "nerve", "needle"), ("jump", "nerve", "jump"),
    ("week", "digest", "week"), ("later2", "digest", "later"), ("opens", "digest", "opens"), ("again", "digest", "again"),
    ("allleft", "digest", "all that's"), ("left", "digest", "left"), ("emptyshell", "digest", "empty shell"), ("shell", "digest", "shell"),
    ("ever", "end", "ever"), ("poked", "end", "poked"), ("watch", "end", "watch"), ("snapw", "end", "snap"),
    ("countingyou", "end", "counting you"), ("too", "end", "too"), ("tell", "end", "tell me"), ("comments", "end", "comments"),
    ("send", "end", "send"), ("friend", "end", "friend"), ("still", "end", "still"), ("doesit", "end", "does it"),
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
    cut = [["hook", 0.0], ["slowmo", A["takes"] - 0.12], ["section", A["because1"] - 0.12], ["energy", A["why"] - 0.12],
           ["rain", A["so1"] - 0.1], ["forget", A["halfmin"] - 0.25], ["inside", A["five"] - 0.12], ["juice", A["floods"] - 0.4],
           ["nobrain", A["nerve"] - 0.12], ["pulse", A["because2"] - 0.15], ["lab", A["y1873"] - 0.3],
           ["labfly", A["flyw"] - 0.25], ["week", A["digest"] - 0.12], ["poke", A["end"] - 0.12], ["cta", A["tell"] - 0.3]]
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
