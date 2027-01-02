"""
tools/render_shots.py -- the full render as a queue of shots (long ones split), each at its own quality, so a fixed shot
re-renders only itself. Finished pieces are kept in renders/frames/<shot>_<k>.mp4: delete one to redo it.

    nohup python3 -m tools.render_shots 4 > renders/render.log 2>&1 &        # 4 workers -> renders/scene.mp4
    python3 -m tools.render_shots redo leak storm                            # delete these shots' pieces first, then render
    python3 -m tools.render_shots 3 skip dive home                           # leave these for later (no scene.mp4 yet)
    python3 -m tools.render_shots 1 only dive home                           # these alone, beside another run
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FR = ROOT / "renders" / "frames"
FAST = {"piston", "switch", "drill", "dive", "deep", "last"}    # four or more jittered blur samples anyway (LEAST in Trompe.js): these need no supersampling; the rest 1.25
quality = lambda name: 1.0 if name in FAST else 1.25           # supersampling of a shot; patch_frames.py reads it here too
PIECE, SPLIT = 110, {}                       # frames in a piece; shots that need more pieces than that gives


def pieces() -> list:
    d = json.loads((ROOT / "renders/cache/scene.json").read_text())
    n, fps, cuts = d["frames"], d["fps"], d["shots"]["cuts"]
    first = [max(0, -int(-t * fps // 1)) if i else 0 for i, (_, t) in enumerate(cuts)] + [n]
    out = []
    for i, (name, _) in enumerate(cuts):
        a, b = first[i], first[i + 1]
        k = SPLIT.get(name) or max(1, round((b - a) / PIECE))
        out += [(name, j, a + (b - a) * j // k, a + (b - a) * (j + 1) // k) for j in range(k)]
    assert out[0][2] == 0 and out[-1][3] == n and all(p[3] == q[2] for p, q in zip(out, out[1:]))
    return out


def one(p) -> None:
    name, j, a, b = p
    f = FR / f"{name}_{j}.mp4"
    if f.exists() and f.stat().st_size:
        return
    t0, tmp = time.time(), FR / f"tmp_{name}_{j}.mp4"
    env = {**os.environ, "Q": f"ss={quality(name)}&type=none"}      # the lettering is a layer of its own (tools/typelayer.py)
    with open(FR / f"{name}_{j}.log", "w") as log:
        r = subprocess.run(["node", "tools/capture.js", "range", str(a), str(b), str(tmp)], cwd=ROOT, env=env, stdout=log, stderr=log)
    if r.returncode:
        print(f"  FAILED {name}_{j} ({a}-{b}), see {FR / (name + '_' + str(j) + '.log')}", flush=True)
        return
    tmp.rename(f)
    print(f"  {name}_{j} ({a}-{b}) {time.time() - t0:.0f} s", flush=True)


def main() -> None:
    FR.mkdir(parents=True, exist_ok=True)
    args, P = sys.argv[1:], pieces()
    if args and args[0] == "redo":
        for name, j, *_ in P:
            if name in args[1:]:
                (FR / f"{name}_{j}.mp4").unlink(missing_ok=True)
        args = []
    t0, how, names = time.time(), args[1:2], set(args[2:])
    with ThreadPoolExecutor(int(args[0]) if args else 4) as ex:
        list(ex.map(one, [p for p in P if not how or (p[0] in names) == (how == ["only"])]))
    missing = [p for p in P if not (FR / f"{p[0]}_{p[1]}.mp4").exists()]
    if missing:
        sys.exit(f"  not finished: {missing}")
    (FR / "pieces.txt").write_text("".join(f"file '{n}_{j}.mp4'\n" for n, j, *_ in P))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(FR / "pieces.txt"), "-c", "copy", str(ROOT / "renders/scene.mp4")], check=True)
    n = subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(ROOT / "renders/scene.mp4")], capture_output=True, text=True).stdout.strip()
    print(f"  done: {n} frames in {(time.time() - t0) / 60:.1f} min -> renders/scene.mp4", flush=True)


if __name__ == "__main__":
    main()
