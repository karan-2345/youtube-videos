"""
tools/balloons.py -- 700 party balloons dropping into a white room round the young man (position-based rigid balls with a
little air drag), baked at 30 steps a second.   python3 -m tools.balloons -> assets/props/balloons.bin/.json

Why 700: 10,000 litres / 14 litres in a round 30 cm party balloon = about 700 (config/facts.py). The balls here are drawn at
that size, 30 cm across; the person in the middle is life size. Units: cm, the floor of the pile is y = 0.
"""
import json
from pathlib import Path

import numpy as np
from numba import njit

OUT = Path(__file__).resolve().parents[1] / "assets" / "props"
N, R, FPS, SUB = 700, 14.0, 30, 10


@njit(cache=True, fastmath=True)
def run(P0, T0, box, frames, body):
    n = len(P0); P = P0.copy(); V = np.zeros_like(P); out = np.zeros((frames, n, 3), np.float32); dt = 1 / (FPS * SUB); cs = 2 * R + .5
    gx, gz, gy = int(2 * box[0] / cs) + 3, int((box[2] - box[1]) / cs) + 3, 200
    head = -np.ones(gx * gy * gz, np.int64); nxt = -np.ones(n, np.int64); live = np.zeros(n, np.bool_)
    for f in range(frames):
        for s in range(SUB):
            t = (f + s / SUB) / FPS; Q = P.copy()
            for i in range(n):
                live[i] = t >= T0[i]
                if not live[i]: continue
                sp = np.sqrt(V[i, 0] ** 2 + V[i, 1] ** 2 + V[i, 2] ** 2); k = max(0., 1 - (.35 + .0022 * sp) * dt); V[i] *= k; V[i, 1] -= 620 * dt; P[i] += V[i] * dt
            for it in range(5):
                head[:] = -1
                for i in range(n):
                    if not live[i] or P[i, 1] > 5000: continue
                    c = (min(gx - 1, max(0, int((P[i, 0] + box[0]) / cs) + 1)) * gz + min(gz - 1, max(0, int((P[i, 2] - box[1]) / cs) + 1))) * gy + min(gy - 1, max(0, int(P[i, 1] / cs) + 1)); nxt[i] = head[c]; head[c] = i
                for i in range(n):
                    if not live[i]: continue
                    a, b, h = min(gx - 1, max(0, int((P[i, 0] + box[0]) / cs) + 1)), min(gz - 1, max(0, int((P[i, 2] - box[1]) / cs) + 1)), min(gy - 1, max(0, int(P[i, 1] / cs) + 1))
                    for da in range(-1, 2):
                        for db in range(-1, 2):
                            for dh in range(-1, 2):
                                x, z, y = a + da, b + db, h + dh
                                if x < 0 or z < 0 or y < 0 or x >= gx or z >= gz or y >= gy: continue
                                j = head[(x * gz + z) * gy + y]
                                while j >= 0:
                                    if j > i:
                                        d0, d1, d2 = P[i, 0] - P[j, 0], P[i, 1] - P[j, 1], P[i, 2] - P[j, 2]; q = d0 * d0 + d1 * d1 + d2 * d2
                                        if q < 4 * R * R and q > 1e-6:
                                            l = np.sqrt(q); k = .5 * (2 * R - l) / l * .8; P[i, 0] += d0 * k; P[i, 1] += d1 * k; P[i, 2] += d2 * k; P[j, 0] -= d0 * k; P[j, 1] -= d1 * k; P[j, 2] -= d2 * k
                                    j = nxt[j]
                    # walls, floor, and the person (capsules)
                    if P[i, 0] < -box[0] + R: P[i, 0] = -box[0] + R
                    if P[i, 0] > box[0] - R: P[i, 0] = box[0] - R
                    if P[i, 2] < box[1] + R: P[i, 2] = box[1] + R
                    if P[i, 2] > box[2] - R: P[i, 2] = box[2] - R
                    if P[i, 1] < R: P[i, 1] = R
                    for b_ in range(len(body)):
                        ax, ay, az, bx, by, bz, r = body[b_]; ux, uy, uz = bx - ax, by - ay, bz - az; w = max(0., min(1., ((P[i, 0] - ax) * ux + (P[i, 1] - ay) * uy + (P[i, 2] - az) * uz) / (ux * ux + uy * uy + uz * uz + 1e-9)))
                        d0, d1, d2 = P[i, 0] - ax - ux * w, P[i, 1] - ay - uy * w, P[i, 2] - az - uz * w; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9
                        if l < r + R: k = (r + R - l) / l; P[i, 0] += d0 * k; P[i, 1] += d1 * k; P[i, 2] += d2 * k
            for i in range(n):
                if live[i]: V[i] = (P[i] - Q[i]) / dt * .996
        out[f] = P
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True); rng = np.random.default_rng(12); W, Z0, Z1 = 255., -250., 88.; frames = int(5.6 * FPS)
    T0 = np.sort(rng.uniform(0, 1, N) ** .85) * 3.0; P = np.stack([rng.uniform(-W + R, W - R, N), 300 + rng.uniform(0, 60, N), rng.uniform(Z0 + R, Z1 - R, N)], 1); mid = np.abs(P[:, 0]) < 60; P[mid, 0] = np.sign(P[mid, 0] + 1e-3) * rng.uniform(60, W - R, mid.sum()) ** 1.0
    # the person sits with the shirt's bottom at y = 60: neck, head, shoulders, chest (scene y = pile y - 38 for the bust)
    o = 43.; body = np.array([[0, 84 + o, 4, 0, 82 + o, 5, 11.], [0, 72 + o, 1, 0, 64 + o, 0, 8.], [-15, 57 + o, 0, 15, 57 + o, 0, 9.], [-12, 40 + o, 1, 12, 40 + o, 1, 12.], [0, 40 + o, 0, 0, 0, 0, 22.], [-20, 54 + o, 0, -26, 36 + o, 0, 7.], [20, 54 + o, 0, 26, 36 + o, 0, 7.]])
    X = run(P, T0, np.array([W, Z0, Z1]), frames, body); top = np.sort(X[-1][:, 1])[int(.95 * N)]; print(np.percentile(X[-1][:, 1], [10, 50, 75, 90, 97]).round()); print(f"  pile: 95% below {top:.0f} cm; the chin is at {71 + o:.0f} cm")
    for f in range(frames): X[f][T0 > f / FPS] = [0, 900, 0]
    q = np.round(X * 30).clip(-32767, 32767).astype(np.int16); (OUT / "balloons.bin").write_bytes(q.tobytes()); (OUT / "balloons.json").write_text(json.dumps({"n": N, "frames": frames, "fps": FPS, "scale": 1 / 30, "r": R, "o": o, "born": T0.round(3).tolist()})); print(f"  {q.nbytes / 1e6:.1f} MB")


if __name__ == "__main__": main()
