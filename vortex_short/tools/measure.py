"""tools/measure.py -- what the solved ring really does, for config/facts.py: size, speed, spin and how much still water it has taken in.
    python3 -m tools.measure   -> assets/ring_facts.json"""
from __future__ import annotations

import json

import numpy as np
from scipy.ndimage import label

from tools.ringmap import CA, ROOT, from_tube

info, tr = json.loads((CA / "info.json").read_text()), json.loads((CA / "track.json").read_text())
h, z0 = info["h"], info["z0"]


def at(k):
    f = CA / f"vel_{k // 40:03d}.npy"
    return np.load(f, mmap_mode="r")[k % 40].astype(float)


rows = {}
for t in (4, 6, 10, 16, 22):
    k = t * 40
    a = at(k)
    r, z = np.arange(a.shape[1]) * h, z0 + np.arange(a.shape[0]) * h
    psi = np.cumsum(a[..., 1] * r, 1) * h - 0.5 * tr["v"][k] * r * r                 # stream function in the ring's own frame
    j = (z > tr["z"][k] - 1.2) & (z < tr["z"][k] + 1.2)
    lab, _ = label((psi > 0) & j[:, None])
    J, I = int(round((tr["z"][k] - z0) / h)), int(round(tr["r"][k] / h))
    B = lab == lab[J, I]                                                             # the water that goes along with the ring
    vol = float((B * r).sum() * h * h * 2 * np.pi)
    # how much of it came out of the tube (from the flow map)
    m = np.fromfile(CA / "map" / f"{k:04d}.bin", np.float32, tr["wr"] * tr["wz"] * 4).reshape(tr["wz"], tr["wr"], 4)
    c = from_tube(m)
    rr, zz = np.arange(tr["wr"]) / tr["tex"], tr["w0"][k] + np.arange(tr["wz"]) / tr["tex"]
    ii, jj = np.clip((rr / h).round().astype(int), 0, a.shape[1] - 1), np.clip(((zz - z0) / h).round().astype(int), 0, a.shape[0] - 1)
    b = B[np.ix_(jj, ii)]
    tube = float((c * b * rr).sum() / (b * rr).sum())
    w = np.gradient(a[..., 0], h, axis=0) - np.gradient(a[..., 1], h, axis=1)
    circ = float((w * B).sum() * h * h)
    rows[t] = {"core_radius": round(tr["r"][k], 3), "speed": round(tr["v"][k], 3), "volume": round(vol, 3), "from_tube": round(tube, 3), "spin": round(circ, 3)}
    print(t, rows[t])
prof = json.loads((CA / "drops.json").read_text())["lip"][72]
out = {"rows": rows, "lip": {"middle": prof[0], "just_outside": prof[14]}, "re": 2600, "push": 2.15}
(ROOT / "assets").mkdir(exist_ok=True)
(ROOT / "assets" / "ring_facts.json").write_text(json.dumps(out, indent=1))
print(out["lip"])
