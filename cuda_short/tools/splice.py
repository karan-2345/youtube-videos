"""Put re-rendered frame ranges back into renders/scene.mp4.

    python3 -m tools.splice OUT.mp4 f0:f1:seg.mp4 [f0:f1:seg.mp4 ...]

Each segment was made with `node tools/capture.js range f0 f1 seg.mp4` (f1 exclusive). Writes OUT.mp4 (the whole film
with those frames replaced, crf 12 like the capture) and checks its frame count; move it over renders/scene.mp4 and
re-run tools.assemble.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def frames(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                        "stream=nb_read_frames", "-of", "json", str(p)], capture_output=True, text=True, check=True)
    return int(json.loads(r.stdout)["streams"][0]["nb_read_frames"])


def main():
    out, specs = Path(sys.argv[1]), sys.argv[2:]
    total = json.loads((ROOT / "renders/cache/scene.json").read_text())["frames"]
    segs = sorted((int(a), int(b), Path(c)) for a, b, c in (s.split(":", 2) for s in specs))
    for a, b, p in segs:
        n = frames(p)
        assert n == b - a, f"{p}: {n} frames, expected {b - a}"
    pieces, cur = [], 0
    for i, (a, b, _) in enumerate(segs):
        assert a >= cur, "ranges overlap"
        if a > cur:
            pieces.append(("orig", cur, a))
        pieces.append(("seg", i + 1, None))
        cur = b
    if cur < total:
        pieces.append(("orig", cur, total))
    # each original piece opens scene.mp4 as its own input: one input split many ways would queue most of the film's
    # decoded frames in memory while concat works through the pieces in order
    cmd, fc, labels = ["ffmpeg", "-y", "-loglevel", "error"], [], []
    for kind, a, b in pieces:
        k = len(labels)
        if kind == "orig":
            cmd += ["-i", str(ROOT / "renders/scene.mp4")]
            fc.append(f"[{k}:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS[p{k}]")
        else:
            cmd += ["-i", str(segs[a - 1][2])]
            fc.append(f"[{k}:v]setpts=PTS-STARTPTS[p{k}]")
        labels.append(f"[p{k}]")
    fc.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=0[v]")
    cmd += ["-filter_complex", ";".join(fc), "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "12",
            "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-r", "60", str(out)]
    subprocess.run(cmd, check=True)
    n = frames(out)
    print(f"  {out}: {n} frames ({'ok' if n == total else f'expected {total}'})")


if __name__ == "__main__":
    main()
