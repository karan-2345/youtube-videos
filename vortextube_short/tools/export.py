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
    ("same", "hook", "same"), ("heat", "hook", "heat"), ("cold", "hook", "cold?"),
    ("into", "ends", "into"), ("tube", "ends", "tube,"), ("comesout", "ends", "comes out"), ("freezing", "ends", "freezing"), ("hotter", "ends", "hotter"), ("boiling", "ends", "boiling"), ("other", "ends", "other,"),
    ("heater", "ends", "no heater,"), ("coolant", "ends", "no coolant,"), ("nomoving", "ends", "no moving"), ("parts", "ends", "parts."),
    ("clue1", "spin", "clue"), ("spinw", "spin", "spin,"), ("compressed", "spin", "compressed"), ("fired", "spin", "fired"), ("side", "spin", "side,"), ("whirls", "spin", "whirls"), ("wall", "spin", "wall"), ("million", "spin", "million"), ("turns", "spin", "turns"), ("minute", "spin", "minute."),
    ("cone", "back", "cone"), ("outer", "back", "outer"), ("escape", "back", "escape,"), ("rest", "back", "rest"), ("backw", "back", "back"), ("sonow", "back", "so now"), ("whirl2", "back", "whirl"), ("inside", "back", "inside"), ("another", "back", "another."),
    ("clue2", "expand", "clue"), ("pressure", "expand", "pressure,"), ("squeezes", "expand", "squeezes"), ("wall2", "expand", "wall,"), ("slips", "expand", "slips"), ("middle1", "expand", "middle,"), ("expands", "expand", "expands,"), ("makes", "expand", "makes"), ("cold2", "expand", "cold."),
    ("cant", "but", "can't"), ("inwards", "but", "inwards"), ("faster", "but", "faster,"), ("water", "but", "water"), ("drain", "but", "drain,"), ("once", "but", "once"), ("slowed", "but", "slowed"), ("warm", "but", "warm"), ("before", "but", "before."),
    ("clue3", "rub", "clue"), ("friction", "rub", "friction,"), ("fast", "rub", "fast"), ("rubs", "rub", "rubs"), ("around", "rub", "around"), ("drags", "rub", "drags"), ("energy", "rub", "energy"), ("outwards", "rub", "outwards,"), ("layer", "rub", "layer"), ("until", "rub", "until"), ("cold3", "rub", "cold"), ("outside", "rub", "outside"), ("hot", "rub", "hot."),
    ("nothing", "sum", "Nothing"), ("created", "sum", "created,"), ("mixed", "sum", "mixed"), ("again", "sum", "again,"), ("almost", "sum", "almost"), ("room", "sum", "room"), ("temperature", "sum", "temperature."),
    ("argue", "end", "argue"), ("details", "end", "details,"), ("withnothing", "end", "with nothing"), ("wearout", "end", "wear out,"), ("already", "end", "already"), ("cools", "end", "cools"), ("cutting", "end", "cutting"), ("factories", "end", "factories,"), ("everyone", "end", "everyone"), ("asks", "end", "asks,"),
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
    cut = [["hero", 0.0],
           ["enter", A["ends"] - 0.12], ["frost", A["comesout"] - 0.10], ["boil", A["hotter"] - 0.22], ["parts", A["heater"] - 0.20],
           ["inlet", A["spin"] - 0.12], ["jets", A["compressed"] - 0.14], ["climb", A["whirls"] - 0.16],
           ["cone", A["back"] - 0.12], ["dive", A["rest"] - 0.12], ["twin", A["sonow"] - 0.14],
           ["squeeze", A["expand"] - 0.12], ["slip", A["slips"] - 0.62],
           ["doubt", A["but"] - 0.12], ["faster", A["inwards"] - 0.86], ["drain", A["water"] - 0.20], ["slow", A["once"] - 0.12],
           ["layers", A["rub"] - 0.12], ["rubbing", A["fast"] - 0.48], ["handon", A["energy"] - 0.62], ["result", A["until"] - 0.12],
           ["mix", A["sum"] - 0.14], ["dial", A["again"] - 0.05], ["argue", A["end"] - 0.12], ["still", A["withnothing"] - 0.12], ["mill", A["already"] - 0.12],
           ["last", A["everyone"] - 0.14]]
    assert all(b[1] - a[1] > 0.6 for a, b in zip(cut, cut[1:])), cut
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


def cues(A: dict) -> list[list]:
    """[t, sound, dB, seed] for everything the scene does on its own clock (more in tools/sfx.py)."""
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
