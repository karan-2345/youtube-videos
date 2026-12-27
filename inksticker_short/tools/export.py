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
    ("touch", "hook", "Touch"), ("blank", "hook", "blank"), ("withphone", "hook", "phone"), ("picture", "hook", "picture appears,"), ("appears", "hook", "appears,"), ("leaves", "hook", "leaves,"), ("stays", "hook", "stays,"), ("eventho", "hook", "even though"), ("nobatt", "hook", "no battery"), ("battery", "hook", "battery"),
    ("problem", "coil", "problem"), ("electricity", "coil", "electricity,"), ("socoil", "coil", "so a coil"), ("copper", "coil", "copper"), ("hides", "coil", "hides"), ("antenna", "coil", "antenna."),
    ("magfield", "field", "magnetic field"), ("fieldw", "field", "field"), ("flips", "field", "flips"), ("millions", "field", "millions"), ("pushes", "field", "pushes"), ("electrons", "field", "electrons"), ("copper2", "field", "copper"), ("wakes", "field", "wakes"), ("chip", "field", "chip."),
    ("arrives", "code", "arrives"), ("samefield", "code", "same field,"), ("because1", "code", "because"), ("flicker", "code", "flicker"), ("incode", "code", "code."),
    ("little", "glow", "little"), ("glowing", "glow", "glowing"), ("sothe", "glow", "so the sticker"), ("reflects", "glow", "reflects"), ("light", "glow", "light"), ("paper", "glow", "paper."),
    ("skin", "caps", "skin"), ("capsules", "caps", "capsules"), ("hair", "caps", "hair,"), ("positive", "caps", "positive"), ("whitep", "caps", "white"), ("negative", "caps", "negative"), ("blackp", "caps", "black"), ("floatin", "caps", "float"), ("oil", "caps", "oil."),
    ("attract", "pull", "attract,"), ("electrode", "pull", "electrode"), ("pulls", "pull", "pulls"), ("down", "pull", "down"), ("pushup", "pull", "pushes"), ("up", "pull", "up,"), ("pixel", "pull", "pixel by"), ("draws", "pull", "draws"), ("picture2", "pull", "picture."),
    ("now", "gone", "now"), ("isgone", "gone", "gone,"), ("sowhy", "gone", "so why"), ("drift", "gone", "drift"),
    ("hides2", "chains", "hides"), ("polymer", "chains", "polymer"), ("cant", "chains", "can't"), ("fit", "chains", "fit"), ("sothey", "chains", "so they"), ("press", "chains", "press"), ("outside", "chains", "outside"), ("until", "chains", "until"), ("newfield", "chains", "new field"), ("away", "chains", "away."),
    ("soblack", "stable", "So black"), ("both", "stable", "both"), ("staywhere", "stable", "stay"), ("like", "stable", "like a"), ("switch", "stable", "switch,"), ("called", "stable", "called"), ("bistab", "stable", "bistability."),
    ("change", "end", "change"), ("onelabel", "end", "one label"), ("price", "end", "price,"), ("product", "end", "product,"), ("nothing", "end", "nothing"), ("atall", "end", "all,"), ("andall", "end", "and all"), ("touch2", "end", "touch"), ("phone2", "end", "phone."),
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
    cut = [["hero", 0.0], ["thin", A["eventho"] - 0.16],
           ["xray", A["coil"] - 0.14], ["coilrun", A["hides"] - 0.18],
           ["fieldon", A["field"] - 0.14], ["flip", A["flips"] - 0.16], ["electrons", A["pushes"] - 0.16], ["chip", A["wakes"] - 0.22],
           ["code", A["code"] - 0.18], ["bits", A["because1"] - 0.12],
           ["dark", A["glow"] - 0.12], ["sun", A["sothe"] - 0.12],
           ["explode", A["caps"] - 0.14], ["dive", A["capsules"] - 0.10], ["inside", A["positive"] - 0.30],
           ["pull", A["pull"] - 0.12], ["push", A["pushup"] - 0.24], ["pixels", A["pixel"] - 0.30],
           ["gone", A["gone"] - 0.14], ["drift", A["sowhy"] - 0.12],
           ["chains", A["chains"] - 0.12], ["gap", A["cant"] - 0.36], ["press", A["sothey"] - 0.10], ["release", A["until"] - 0.10],
           ["both", A["stable"] - 0.12], ["switch", A["like"] - 0.16], ["called", A["called"] - 0.34],
           ["shelf", A["end"] - 0.12], ["last", A["andall"] - 0.14]]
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
