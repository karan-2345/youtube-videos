"""tools/glint.py -- finds what flickers in one frame only, however thin (a see-through triangle that crosses the camera's plane): tools/pops.py works on big blocks
and misses it.   python3 tools/glint.py renders/scene.mp4 | renders/frames/*_[0-9].mp4      (every cut shows up too)

A pixel sparks when it is brighter than in the frame before and the frame after. Moving edges spark in every frame, so a block counts only where its share of
sparks is far above that of the same place, and the places beside it, in the five frames on either side."""
import subprocess, sys
import numpy as np
from scipy.ndimage import maximum_filter
W, H, B = 540, 960, 20


def run(f):
    p = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-i", f, "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    q, s = [], []
    while len(b := p.stdout.read(W * H)) == W * H:
        q.append(np.frombuffer(b, np.uint8).reshape(H, W).astype(np.float32))
        if len(q) == 3:
            d = np.clip(q[1] - np.maximum(q[0], q[2]) - 3, 0, 40); s.append(d.reshape(H // B, B, W // B, B).mean((1, 3))); q.pop(0)
    s = np.array(s); wide = np.array([maximum_filter(k, 3) for k in s]); out = []
    for i in range(len(s)):
        n = [j for j in range(max(0, i - 5), min(len(s), i + 6)) if j != i]
        x = s[i] - 1.6 * wide[n].max(0) - .25; c = int((x > 0).sum())
        if c >= 4: r, k = np.unravel_index(x.argmax(), x.shape); out.append((i + 1, c, (int(k) * B * 2, int(r) * B * 2), round(float(x.max()), 1)))
    return len(s) + 2, out


if __name__ == "__main__":
    for f in sys.argv[1:]:
        n, o = run(f); print(f"  {f.split('/')[-1]:16s} {n:5d} frames  {len(o)} sparks (frame, blocks, x and y, size)", *o[:10])
