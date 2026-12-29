"""
tools/colours.py -- is the film too colourful, or nearly black and white? Measures frames of a video, or stills, against the house look (the magnetic gears film):

    python3 tools/colours.py renders/preview/quick.mp4          python3 tools/colours.py renders/stills/*.png

  coloured    how much of the picture has a clear colour of its own      the gears 24 %, the valve 22 %; the films that were too colourful 41-52 %
  backdrop    the same along the left and right edges (wall, floor)      the gears 16 %, the valve 6 %; too colourful 39-53 %
  three or more different colours at once, share of the frames           the gears 0 %; too colourful 18-42 %
"Too colourful" on a machine means: take colour out of the stage and the props first. A meadow, a sea or a sky may pass a limit, because it is that colour.
"Nearly black and white?" is only a hint to look: give the parts that matter their signal colour, and the materials their own tones.
"""
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

W, H, N = 216, 384, 40
LEAST, LIMIT = 7, {"coloured": 30, "backdrop": 22, "three or more colours": 10}


def frame(f, t):
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-ss", f"{t:.3f}", "-i", f, "-frames:v", "1", "-vf", f"scale={W}:{H}:flags=area", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.uint8).reshape(H, W, 3) / 255.0


def chroma_hue(x):
    """Oklab: how strong the colour is, and which one (degrees)"""
    l = np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
    q = np.cbrt(l @ np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]]).T)
    a, b = q @ np.array([1.9779984951, -2.4285922050, .4505937099]), q @ np.array([.0259040371, .7827717662, -.8086757660])
    return np.hypot(a, b), np.degrees(np.arctan2(b, a)) % 360


def colours(c, h):
    """how many different colours cover more than 3 % of the picture each"""
    b = np.bincount((h[c > .05] // 10).astype(int) % 36, minlength=36) / c.size
    k = np.exp(-.5 * (np.arange(-4, 5) / 1.2) ** 2); s = np.convolve(np.concatenate([b[-4:], b, b[:4]]), k / k.sum(), "valid"); r = int(np.argmin(s)); s, b = np.roll(s, -r), np.roll(b, -r)
    cut = [0] + [i for i in range(1, 35) if s[i] <= s[i - 1] and s[i] < s[i + 1]] + [36]
    return sum(b[i:j].sum() > .03 for i, j in zip(cut, cut[1:]))


def main(files):
    if files[0].lower().endswith((".mp4", ".mov")):
        d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", files[0]], capture_output=True, text=True, check=True).stdout)
        names = [d * (i + .5) / N for i in range(N)]
        with ThreadPoolExecutor(4) as ex: F = list(ex.map(lambda t: frame(files[0], t), names))
        names = [f"{t:.1f} s" for t in names]
    else:
        names, F = [f.split("/")[-1] for f in files], [np.asarray(Image.open(f).convert("RGB").resize((W, H), Image.BOX)) / 255.0 for f in files]
    m = []
    for x in F:
        c, h = chroma_hue(x); e = W // 8
        m.append((100 * (c > .05).mean(), 100 * (np.concatenate([c[:, :e], c[:, -e:]], 1) > .05).mean(), colours(c, h)))
    m = np.array(m); got = {"coloured": m[:, 0].mean(), "backdrop": m[:, 1].mean(), "three or more colours": 100 * (m[:, 2] >= 3).mean()}
    for k, v in got.items():
        print(f"  {k}: {v:.0f} % (limit {LIMIT[k]} %): {'TOO COLOURFUL' if v > LIMIT[k] else 'LOOK: NEARLY BLACK AND WHITE?' if k == 'coloured' and v < LEAST else 'OK'}")
    print("  the most colourful frames: " + ", ".join(f"{names[i]} ({m[i, 0]:.0f} %, {int(m[i, 2])} colours)" for i in np.argsort(-m[:, 0])[:6]))


if __name__ == "__main__":
    main(sys.argv[1:])
