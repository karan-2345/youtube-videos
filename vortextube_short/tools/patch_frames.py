"""tools/patch_frames.py -- renders single frames again and puts them into their finished pieces: minutes, where `render_shots redo` takes half an hour a shot.

    python3 -m tools.patch_frames jets_0:82,85 slip_0:78        piece:frames, counted from the piece's own start (as tools/glint.py prints them)

Then join the pieces again with `python3 -m tools.render_shots`. The untouched frames of a patched piece are encoded once more, at CRF 8."""
from __future__ import annotations

import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

from tools.render_shots import FINE, FR, ROOT, pieces

S = 1080 * 1920 * 3 // 2
raw = lambda f: subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(f), "-pix_fmt", "yuv420p", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout


def shoot(job):
    name, j, a, k = job; tmp = FR / f"tmp_{name}_{j}_f{k}.mp4"
    subprocess.run(["node", "tools/capture.js", "range", str(a + k), str(a + k + 1), str(tmp)], cwd=ROOT, check=True, stdout=subprocess.DEVNULL,
                   env={**os.environ, "Q": f"ss={1.6 if name in FINE else 1.25}&type=none"})
    b = raw(tmp); assert len(b) == S, tmp; tmp.unlink(); print(f"  {name}_{j} frame {k}", flush=True); return (name, j, k), b


def main() -> None:
    P = {f"{n}_{j}": (n, j, a, b) for n, j, a, b in pieces()}; want = {q.split(":")[0]: [int(x) for x in q.split(":")[1].split(",")] for q in sys.argv[1:]}
    with ThreadPoolExecutor(4) as ex:
        new = dict(ex.map(shoot, [(*P[p][:3], k) for p, ks in want.items() for k in ks]))
    for p, ks in want.items():
        n, j, a, b = P[p]; f, out = FR / f"{p}.mp4", FR / f"tmp_{p}_patched.mp4"; v = bytearray(raw(f)); assert len(v) == S * (b - a), p
        for k in ks: v[k * S:(k + 1) * S] = new[(n, j, k)]
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", "1080x1920", "-r", "60", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-i", "-",
                        "-c:v", "libx264", "-preset", "medium", "-crf", "8", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", str(out)], input=bytes(v), check=True)
        out.rename(f); print(f"  {p}: {len(ks)} frame(s) replaced", flush=True)


if __name__ == "__main__":
    main()
