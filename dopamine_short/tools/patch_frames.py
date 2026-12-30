"""tools/patch_frames.py -- renders single frames again and puts them into their finished pieces: minutes, where `render_shots redo` takes half an hour a shot.

    python3 -m tools.patch_frames jets_0:82,85 result_1:73-106        piece:frames, counted from the piece's own start (as tools/glint.py prints them)

Then join the pieces again with `python3 -m tools.render_shots`. The untouched frames of a patched piece are encoded once more, at CRF 8."""
from __future__ import annotations

import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

from tools.render_shots import FINE, FR, ROOT, pieces

S = 1080 * 1920 * 3 // 2
raw = lambda f: subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(f), "-pix_fmt", "yuv420p", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout


def shoot(job):
    p, name, a, k0, k1 = job; tmp = FR / f"tmp_{p}_f{k0}.mp4"
    subprocess.run(["node", "tools/capture.js", "range", str(a + k0), str(a + k1 + 1), str(tmp)], cwd=ROOT, check=True, stdout=subprocess.DEVNULL,
                   env={**os.environ, "Q": f"ss={1.6 if name in FINE else 1.25}&type=none"})
    b = raw(tmp); assert len(b) == S * (k1 - k0 + 1), tmp; tmp.unlink(); print(f"  {p} frames {k0}-{k1}", flush=True)
    return {(p, k0 + i): b[i * S:(i + 1) * S] for i in range(k1 - k0 + 1)}


def main() -> None:
    P = {f"{n}_{j}": (n, j, a, b) for n, j, a, b in pieces()}; want, jobs = {}, []
    for q in sys.argv[1:]:
        p, ks = q.split(":"); want.setdefault(p, [])
        for r in ks.split(","):
            k0, k1 = (int(x) for x in (r.split("-") * 2)[:2]); want[p] += range(k0, k1 + 1); n = -(-(k1 - k0 + 1) // 4) if k1 - k0 > 7 else k1 - k0 + 1
            jobs += [(p, P[p][0], P[p][2], k, min(k + n - 1, k1)) for k in range(k0, k1 + 1, n)]
    new = {}
    with ThreadPoolExecutor(4) as ex:
        for d in ex.map(shoot, jobs): new.update(d)
    for p, ks in want.items():
        n, j, a, b = P[p]; f, out = FR / f"{p}.mp4", FR / f"tmp_{p}_patched.mp4"; v = bytearray(raw(f)); assert len(v) == S * (b - a), p
        for k in ks: v[k * S:(k + 1) * S] = new[(p, k)]
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", "1080x1920", "-r", "60", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-i", "-",
                        "-c:v", "libx264", "-preset", "medium", "-crf", "8", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", str(out)], input=bytes(v), check=True)
        out.rename(f); print(f"  {p}: {len(ks)} frame(s) replaced", flush=True)


if __name__ == "__main__":
    main()
