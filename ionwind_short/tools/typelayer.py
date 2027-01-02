"""
tools/typelayer.py -- the lettering as layers of its own: captions and titles, every frame, with real transparency, straight from the page that
draws them (scenes/3d/lib/type.js). The picture is rendered without a letter on it, so a change of wording or timing costs three minutes, not a
new render, and a version without captions costs nothing. -> renders/type/caps.mov, titles.mov (tools/assemble.py lays them over the picture)

    python3 -m tools.typelayer               # both layers, 4 browsers
    python3 -m tools.typelayer caps          # one of them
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
OUT = ROOT / "renders" / "type"


def build(layers=("caps", "titles"), workers=4) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    n, t0 = json.loads((ROOT / "renders/cache/scene.json").read_text())["frames"], time.time()
    P = workers * 2
    jobs = [(la, k, n * k // P, n * (k + 1) // P) for la in layers for k in range(P)]

    def one(j):
        la, k, a, b = j
        subprocess.run(["node", "tools/capture.js", "type", str(a), str(b), str(OUT / f"{la}_{k}.mov")], cwd=ROOT, check=True, env={**os.environ, "Q": f"type=only&layer={la}"})

    with ThreadPoolExecutor(workers) as ex:
        list(ex.map(one, jobs))
    for la in layers:
        (OUT / f"{la}.txt").write_text("".join(f"file '{la}_{k}.mov'\n" for k in range(P)))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(OUT / f"{la}.txt"), "-c", "copy", str(OUT / f"{la}.mov")], check=True)
        got = int(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(OUT / f"{la}.mov")], capture_output=True, text=True).stdout.strip().strip(","))
        assert got == n, (la, got, n)
        for k in range(P):
            (OUT / f"{la}_{k}.mov").unlink()
        print(f"  {la}: {got} frames, {(OUT / f'{la}.mov').stat().st_size / 1e6:.0f} MB")
    print(f"  {time.time() - t0:.0f} s")


if __name__ == "__main__":
    build(tuple(sys.argv[1:]) or ("caps", "titles"))
