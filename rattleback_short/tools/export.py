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
    ("refuses", "hook", "refuses"), ("clockwise", "hook", "clockwise,"), ("soit", "hook", "so it"), ("stops", "hook", "stops,"), ("shakes", "hook", "shakes"), ("turns", "hook", "and turns"), ("around", "hook", "around."),
    ("other", "both", "other"), ("keeps", "both", "keeps"), ("like", "both", "like"), ("ordinary", "both", "ordinary"),
    ("prehist", "axe", "prehistoric"), ("axes", "axe", "axes"), ("same1", "axe", "same"), ("nobody", "axe", "nobody"), ("until", "axe", "until"), ("year", "axe", "1896,"), ("physicist", "axe", "when a"), ("secret", "axe", "secret"), ("beneath", "axe", "underneath."),
    ("build", "flat", "build"), ("bottom", "flat", "bottom"), ("up", "flat", "up,"), ("starting", "flat", "starting"), ("flatw", "flat", "flat"), ("which", "flat", "which"), ("scrapes", "flat", "scrapes"), ("stops2", "flat", "stops."),
    ("roundw", "round", "round"), ("balances", "round", "balances"), ("onone", "round", "on one"), ("point", "round", "point,"), ("sonow", "round", "so now"), ("spin1", "round", "spin"), ("rock1", "round", "rock,"), ("butit", "round", "but it"), ("never", "round", "never"),
    ("trick", "twist", "trick"), ("twistw", "twist", "twist"), ("five", "twist", "five"), ("degrees", "twist", "degrees,"), ("sothat", "twist", "so that"), ("lines", "twist", "lines"), ("weight", "twist", "weight"),
    ("rocks", "push", "rocks,"), ("table", "push", "the table"), ("pushes", "push", "pushes"), ("sideways", "push", "sideways,"), ("andthat", "push", "and that"), ("always", "push", "always"), ("same2", "push", "same"),
    ("wrong", "fight", "wrong"), ("every", "fight", "every"), ("slows", "fight", "slows"), ("energy", "fight", "and the energy"), ("rocking", "fight", "rocking"), ("stronger", "fight", "stronger."),
    ("spin2", "back", "spin"), ("gone", "back", "gone,"), ("butst", "back", "but the stone"), ("still", "back", "still"), ("carry", "back", "so the same"), ("turnit", "back", "turn"), ("around2", "back", "around."),
    ("rattle", "name", "rattleback,"), ("andif", "name", "and if"), ("tapw", "name", "tap"), ("alone", "name", "the rocking"), ("turn2", "name", "turn,"), ("oneway", "name", "one way"), ("because", "name", "because"),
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


META = json.loads((ROOT / "assets/sim/meta.json").read_text())
STOP = {k: v["stop"] for k, v in META["runs"].items()}                          # simulated seconds until the stone stands still
BEAD = META["bead"]


def shots(A: dict, D: float) -> dict:
    """The film's shots, [name, start], and for every shot how film time runs through the recording: [[film, simulated], ...], linear between."""
    b = .11                                                                        # a cut comes just before its word
    cut = [["hook", 0.0], ["halt", A["soit"] - .02], ["turn", A["turns"] - .03],
           ["both", A["both"] - .15], ["smooth", A["like"] - b],
           ["tray", A["axe"] - .15], ["celt", A["axes"] - b], ["desk", A["until"] - b], ["dive", A["physicist"] - b],
           ["build1", A["flat"] - .15], ["scrape", A["which"] - b],
           ["swell", A["round"] - .15], ["spins", A["sonow"] - b], ["never1", A["butit"] - b],
           ["skew", A["twist"] - .15], ["apart", A["sothat"] - b],
           ["boat", A["push"] - .15], ["nudge", A["table"] - b], ["always1", A["andthat"] - b],
           ["drain", A["fight"] - .15], ["pound", A["energy"] - b],
           ["halt2", A["back"] - .15], ["alive", A["butst"] - b], ["again", A["carry"] - b],
           ["title", A["name"] - .15], ["tap", A["andif"] - b]]
    s, e = dict(cut), {n: (cut[i + 1][1] if i + 1 < len(cut) else D) for i, (n, _) in enumerate(cut)}
    tap = A["tapw"] + .06                                                         # film time at which the bead touches the stone
    real = lambda n, k, s0, r=1.: [k, [[s[n], s0], [e[n], s0 + r * (e[n] - s[n])]]]
    W = STOP["wrong"]; back0 = W + .05 + .30 * (e["alive"] - s["alive"])
    run = {
        "hook": real("hook", "hook", s["hook"]), "halt": real("halt", "hook", s["halt"]), "turn": real("turn", "hook", s["turn"]),      # one recording in real time, seen from three places
        "both": real("both", "wrong", .30), "smooth": real("smooth", "right", 1.2),                                                       # real time ("right" beside "wrong" in "both")
        "tray": real("tray", "axe", .05), "celt": real("celt", "axe", STOP["axe"] - (A["same1"] + .15 - s["celt"])), "desk": real("desk", "rest", 0), "dive": real("dive", "axe", STOP["axe"] - .1, .12),
        "build1": real("build1", "rest", 0), "scrape": ["flat", [[s["scrape"], 0.], [A["stops2"] + .10, .245], [e["scrape"], .30]]],
        "swell": real("swell", "sway", 0., .20), "spins": real("spins", "round", .10), "never1": real("never1", "round", 4.2),
        "skew": real("skew", "rest", 0), "apart": real("apart", "rest", 0),
        "boat": real("boat", "rock", .02, .42), "nudge": real("nudge", "rock", .03, .10), "always1": real("always1", "rock", .30, .18),
        "drain": ["wrong", [[s["drain"], .25], [e["drain"], 1.28]]], "pound": ["wrong", [[s["pound"], 1.05], [e["pound"], 1.72]]],
        "halt2": ["wrong", [[s["halt2"], W - .12], [A["gone"] + .10, W], [e["halt2"], W + .10]]], "alive": real("alive", "wrong", W + .05, .30),
        "again": ["wrong", [[s["again"], back0], [A["turnit"], back0 + .45], [e["again"], back0 + 1.75]]],
        "title": real("title", "rest", 0),
        "tap": ["tap", [[s["tap"], BEAD["t"] - .20 - max(0., tap - .5 - s["tap"])], [tap - .5, BEAD["t"] - .20], [tap + .9, BEAD["t"] + .36], [D, BEAD["t"] + .36 + (D - tap - .9)]]],      # the tap at 0.4 of its speed, then real time
    }
    return {"cuts": [[n, round(t, 4)] for n, t in cut], "run": run, "tap": tap, "stop": W, "stopH": STOP["hook"], "stopA": STOP["axe"]}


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
