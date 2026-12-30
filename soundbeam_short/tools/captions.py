"""
tools/captions.py -- the word captions, exactly as in the magnetic gears film: one line of up to three words, Gelasio Bold, white with a near-black
edge; the word being spoken gets a wide crimson edge and nothing moves, only a new group pops in. The groups make themselves from the measured word
times, breaking at every comma and full stop. tools/export.py puts them into scene.json, tools/assemble.py burns them in (libass).

    python3 -m tools.captions still.png 12.4 out.png      # the captions of that moment laid over a still
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import style  # noqa: E402

ASS = ROOT / "renders" / "cache" / "captions.ass"


def groups(words: list) -> list[dict]:
    """[word, start, end] of the whole film -> groups {a, b, lines: [[{w, a, b}]]} (one line each)"""
    out, cur = [], []
    for w, a, b in words:
        if cur and (len(cur) == style.CAPTION["max_words"] or sum(len(x["w"]) + 1 for x in cur) + len(w) > style.CAPTION["max_chars"]):
            out.append(cur); cur = []
        cur.append({"w": w, "a": a, "b": b})
        if w.endswith((".", ",", "?", ";", ":", "!")):
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    return [{"a": g[0]["a"], "b": g[-1]["b"], "lines": [g]} for g in out]


def _t(t: float) -> str:
    cs = int(round(t * 100)); h, cs = divmod(cs, 360_000); m, cs = divmod(cs, 6000); s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _c(h: str) -> str:
    h = h.lstrip("#")
    return f"&H00{h[4:6]}{h[2:4]}{h[0:2]}".upper()


def write_ass(caps: list[dict], out: Path = ASS) -> Path:
    P = style.PALETTE; edge, back, y, ev = _c(P["spoken"]), _c(P["bg"]), sum(style.CAPTION_Y) // 2, []
    for i, g in enumerate(caps):
        ws, end = g["lines"][0], g["b"] + 0.25
        if i + 1 < len(caps) and caps[i + 1]["a"] - g["b"] < 0.6:
            end = caps[i + 1]["a"]
        for j, w in enumerate(ws):
            t1 = ws[j + 1]["a"] if j + 1 < len(ws) else end
            text = " ".join(f"{{\\3c{edge}&\\bord11}}{x['w']}{{\\3c{back}&\\bord7}}" if k == j else x["w"] for k, x in enumerate(ws))
            pop = "{\\fscx86\\fscy86\\t(0,90,\\fscx100\\fscy100)}" if j == 0 else ""
            ev.append(f"Dialogue: 0,{_t(w['a'])},{_t(t1)},Cap,,0,0,0,,{{\\pos({style.WIDTH // 2},{y})}}{pop}{text}")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(f"""[Script Info]
ScriptType: v4.00+
PlayResX: {style.WIDTH}
PlayResY: {style.HEIGHT}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{style.FONT_CAPTIONS},{style.CAPTION['font_px']},{_c(P['ink'])},&H00FFFFFF,{back},&H80000000,0,0,0,0,100,100,0.5,0,1,7,3,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n", encoding="utf-8")
    return out


def video_filter(ass: Path = ASS) -> str:
    """the ffmpeg filter that burns them in (run ffmpeg with cwd=ROOT)"""
    return f"subtitles={ass.relative_to(ROOT).as_posix()}:fontsdir=assets/fonts"


if __name__ == "__main__":
    write_ass(json.loads((ROOT / "renders/cache/scene.json").read_text())["caps"])
    if len(sys.argv) == 4:
        subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-loop", "1", "-i", str(Path(sys.argv[1]).resolve()), "-vf",
                        f"setpts=PTS+{float(sys.argv[2])}/TB,scale=1080:1920,scale=out_color_matrix=bt709:out_range=tv,format=yuv444p,{video_filter()},scale=in_color_matrix=bt709:in_range=tv,format=rgb24",
                        "-frames:v", "1", str(Path(sys.argv[3]).resolve())], check=True, cwd=ROOT)
