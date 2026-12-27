"""Check the finished files (python3 tools/verify.py, about a minute): frames, length, sound level, captions against the script, the loop, sizes.

Every line must end in OK. Run it after tools.assemble and tools.cover.
"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import narration, style  # noqa: E402

FINAL, NAME = ROOT / "renders" / "final", ROOT.name + "_v2"
TIMING = json.loads((ROOT / "renders/cache/timings.json").read_text())
bad = []


def say(ok, text):
    bad.append(text) if not ok else None
    print(f"  {text}: {'OK' if ok else 'WRONG'}", flush=True)


def run(*a):
    return subprocess.run(a, capture_output=True, text=True)


def probe(f):
    d = json.loads(run("ffprobe", "-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", str(f)).stdout)
    return d["streams"], float(d["format"]["duration"])


def loud(f):
    e = run("ffmpeg", "-hide_banner", "-nostats", "-i", str(f), "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1])


def decode(f):
    return run("ffmpeg", "-v", "error", "-i", str(f), "-f", "null", "-").stderr.strip()


def main():
    files = {k: FINAL / f"{NAME}{k}.mp4" for k in ("", "_clean", "_silent")}
    with ThreadPoolExecutor(3) as ex:
        errors, levels = dict(zip(files, ex.map(decode, files.values()))), dict(zip(("", "_clean"), ex.map(loud, (files[""], files["_clean"]))))
    for k, f in files.items():
        st, dur = probe(f)
        v, a = [s for s in st if s["codec_type"] == "video"][0], [s for s in st if s["codec_type"] == "audio"]
        n, mb, want = int(v["nb_read_packets"]), f.stat().st_size / 1e6, TIMING["frames"]
        say(n == want and (v["width"], v["height"], v["r_frame_rate"], v["pix_fmt"]) == (1080, 1920, "60/1", "yuv420p") and abs(dur - want / 60) < .05 and mb < 95 and not errors[k],
            f"{f.name}: {n} frames of {want}, {v['width']}x{v['height']} at {v['r_frame_rate']}, {dur:.2f} s, {mb:.1f} MB, decodes cleanly")
        say(len(a) == (0 if k == "_silent" else 1), f"{f.name}: {len(a)} sound track(s)")
    for k, (i, tp) in levels.items():
        say(abs(i + 14) <= .5 and tp <= -1, f"{files[k].name}: {i:.1f} LUFS, true peak {tp:.1f} dBTP")

    norm = lambda s: re.sub(r"\s+", " ", s).strip()
    script = norm(" ".join(x["text"] for b in TIMING["beats"].values() for x in b["sentences"]))
    srt = (FINAL / "captions" / f"{NAME}.srt").read_text()
    text = norm(" ".join(l for l in srt.splitlines() if l and "-->" not in l and not l.isdigit()))
    src = norm(" ".join(re.sub(r"[*_~^]", "", str(b[1] if isinstance(b, (tuple, list)) else b)) for b in (narration.BEATS.items() if isinstance(narration.BEATS, dict) else narration.BEATS)))
    say(text == script, "the .srt says exactly what the voice says")
    say(src == script or script in src, "the voice says exactly what config/narration.py says")
    said, caps = [w[0] for b in TIMING["beats"].values() for x in b["sentences"] for w in x["words"]], json.loads((ROOT / "renders/cache/scene.json").read_text())["caps"]
    cards = [w["w"] for g in caps for l in g["lines"] for w in l]
    say([w.lower() for w in cards] == [w.lower() for w in said] and max(len(g["lines"]) for g in caps) <= 2, f"captions on screen: {len(cards)} of {len(said)} spoken words in {len(caps)} groups, at most two lines")
    v1 = run("git", "status", "--porcelain", "--", *[str(FINAL / f) for f in ("inksticker_short.mp4", "inksticker_short_clean.mp4", "cover.png", "captions/inksticker_short.srt")]).stdout.strip()
    say(not v1, "the first version's files are as they were")
    t = [[int(h) * 3600 + int(m) * 60 + float(s.replace(",", ".")) for h, m, s in re.findall(r"(\d+):(\d+):([\d,]+)", l)] for l in srt.splitlines() if "-->" in l]
    say(all(a < b for a, b in t) and all(p[1] <= q[0] + .051 for p, q in zip(t, t[1:])) and t[-1][1] <= TIMING["frames"] / 60, f"{len(t)} .srt cards in order, none past the end")

    m, sr = sf.read(FINAL / "stems_v2" / "master.wav")
    say(abs(len(m) / sr - TIMING["frames"] / 60) < .01 and np.abs(m).max() < 1, f"master: {len(m) / sr:.2f} s, no clipping")
    step = np.abs(np.diff(m[:, 0])); seam = abs(m[0, 0] - m[-1, 0])
    say(seam <= np.percentile(step, 99.9), f"sound at the loop: a step of {seam:.4f} (the largest ordinary ones are {np.percentile(step, 99.9):.4f})")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(files["_clean"]), "-vf", f"select='lt(n,2)+gte(n,{TIMING['frames'] - 2})',scale=270:480", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(4, -1).astype(int); d = lambda a, b: np.abs(F[a] - F[b]).mean()
    say(d(3, 0) < 1.6 * max(d(0, 1), d(2, 3)), f"picture at the loop: a step of {d(3, 0):.2f}, ordinary ones there {d(0, 1):.2f} and {d(2, 3):.2f}")
    c = Image.open(FINAL / "cover_v2.png"); say(c.size == (1080, 1920), f"cover_v2.png {c.size[0]}x{c.size[1]}")
    say((FINAL / "upload_v2.md").exists() and "Follow Visual Curve for bite-sized science!" in (FINAL / "upload_v2.md").read_text(), "upload_v2.md")
    print("\n  " + (f"{len(bad)} WRONG" if bad else "ALL OK"))
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
