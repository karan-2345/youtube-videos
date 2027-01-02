"""Flash safety: does a big part of the picture flash more than three times a second (WCAG 2.3.1, photosensitive viewers)?

    python3 tools/flash.py [video]     (about 40 s)

The frame is cut into 6 x 10 blocks; a flash is a pair of opposite changes of 10 % or more in a block's relative luminance, the
darker side under 0.8. It prints, shot by shot, the largest share of the picture that passes three flashes within one second: 25 % is the limit.
"""
import json
import subprocess
import sys

import numpy as np

src = sys.argv[1] if len(sys.argv) > 1 else "renders/scene.mp4"
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", "scale=54:90:flags=area,format=rgb24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, np.uint8).reshape(-1, 90, 54, 3) / 255.0
L = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) @ [0.2126, 0.7152, 0.0722]
P = L.reshape(len(L), 10, 9, 6, 9).mean((2, 4)).reshape(len(L), -1)
ev, ext, way = np.zeros(P.shape, bool), P[0].copy(), np.zeros(P.shape[1])
for i in range(1, len(P)):
    x = P[i]
    ok = np.minimum(x, ext) < 0.8
    up, dn = (x - ext >= 0.1) & ok & (way <= 0), (ext - x >= 0.1) & ok & (way >= 0)
    ev[i], way = up | dn, np.where(up, 1, np.where(dn, -1, way))
    ext = np.where(up | dn, x, np.where(way > 0, np.maximum(ext, x), np.where(way < 0, np.minimum(ext, x), ext)))
c = np.vstack([np.zeros((1, P.shape[1]), int), ev.cumsum(0)])
share = np.array([((c[min(i + 60, len(P))] - c[i]) > 6).mean() for i in range(len(P))])
cuts = json.load(open("renders/cache/scene.json"))["shots"]["cuts"]
worst = 0
for (n, t), e in zip(cuts, [t for _, t in cuts[1:]] + [len(P) / 60]):
    s = share[int(t * 60):int(e * 60)]
    if not len(s):                       # a clip of the film, not all of it
        continue
    worst = max(worst, s.max())
    if s.max() > 0:
        print(f"  {n:10s} {100 * s.max():3.0f} % of the picture, in the second from {t + s.argmax() / 60:.2f} s")
print(f"  worst {100 * worst:.0f} % ->", "OK" if worst < 0.25 else "TOO MUCH FLASHING")
