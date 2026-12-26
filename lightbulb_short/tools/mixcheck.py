"""python3 tools/mixcheck.py   the mix without the picture: levels by beat, and how far the voice stands above the rest while it speaks"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
R = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(R))
from tools import assemble as a
T = json.loads((R / "renders/cache/timings.json").read_text()); S = json.loads((R / "renders/cache/scene.json").read_text()); T.setdefault("frames", S["frames"])
print(a.mix(T)[1]); st = R / "renders/final/stems"
v, f, m = (sf.read(st / f"{n}.wav")[0][:, 0] for n in ("voice", "sfx", "music")); db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); c = S["shots"]["cuts"]
for (n, t0), t1 in zip(c, [x[1] for x in c[1:]] + [S["duration"]]):
    i, j = int(t0 * 48000), int(t1 * 48000); on = np.abs(v[i:j]) > 0.02; print(f"  {n:9s} voice {db(v[i:j]):6.1f}  sfx {db(f[i:j]):6.1f}  music {db(m[i:j]):6.1f}  sfx peak {20 * np.log10(np.abs(f[i:j]).max() + 1e-9):6.1f}")
