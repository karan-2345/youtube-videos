"""Find title overlays that are on screen together near the same height.

    python3 -m tools.overlaps [scenes/3d/Cuda.js] [--px 150]

Reads every `place(el.NAME, x, y, fadeWin(t, a, b[, f]) ...)` in the scene, evaluates a and b with the anchors and
shot cuts in renders/cache/scene.json (plus simple `const x = endOf(...)` lines), and lists each pair whose windows
overlap within --px pixels of height. A long overlap is usually a designed stack (a title with its subtitle); a short
one (under about 0.3 s) is a crossfade where two titles sit on top of each other for a few frames: end the outgoing one
about 0.12 s before the incoming one starts fading in.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def split_args(args):
    out, depth, cur = [], 0, ""
    for ch in args:
        depth += (ch == "(") - (ch == ")")
        if ch == "," and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return [x.strip() for x in out]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    px = float(sys.argv[sys.argv.index("--px") + 1]) if "--px" in sys.argv else 150.0
    if "--px" in sys.argv:
        args.remove(sys.argv[sys.argv.index("--px") + 1])
    scene_js = Path(args[0]) if args else next((ROOT / "scenes/3d").glob("*.js"))
    s = json.loads((ROOT / "renders/cache/scene.json").read_text())
    cuts = s["shots"]["cuts"]
    names = [c[0] for c in cuts]
    env = {
        "A": s["anchors"], "D": s["duration"], "Math": type("M", (), {"max": max, "min": min}),
        "startOf": lambda n: cuts[names.index(n)][1],
        "endOf": lambda n: cuts[names.index(n) + 1][1] if names.index(n) + 1 < len(cuts) else s["duration"],
    }

    def ev(x):
        return eval(re.sub(r"A\.(\w+)", r"A['\1']", x), env)

    rows = []
    for ln, line in enumerate(scene_js.read_text().split("\n"), 1):
        c = re.match(r"\s*const (\w+) = ([^;]*(?:endOf|startOf|\bD\b)[^;]*);", line)
        if c:
            try:
                env[c.group(1)] = ev(c.group(2))
            except Exception:
                pass
        m = re.search(r"place\(el\.(\w+),\s*([\d.]+),\s*([\d.]+),\s*fadeWin\(", line)
        if not m:
            continue
        i = j = m.end()
        depth = 1
        while depth:
            depth += (line[j] == "(") - (line[j] == ")")
            j += 1
        a = split_args(line[i:j - 1])
        f = ev(a[3]) if len(a) > 3 else 0.18
        rows.append((m.group(1), float(m.group(3)), ev(a[1]) - f, ev(a[2]), ln))

    short = 0
    for i, (n1, y1, a1, b1, l1) in enumerate(rows):
        for n2, y2, a2, b2, l2 in rows[i + 1:]:
            if abs(y1 - y2) <= px and a1 < b2 and a2 < b1:
                ov = min(b1, b2) - max(a1, a2)
                flag = "  <-- crossfade" if ov < 0.3 else ""
                short += ov < 0.3
                print(f"  {n1} (y {y1:.0f}, {a1:.2f}-{b1:.2f} s, line {l1}) x {n2} (y {y2:.0f}, {a2:.2f}-{b2:.2f} s, "
                      f"line {l2}): {ov:.2f} s{flag}")
    print(f"  {len(rows)} overlays; {short} short crossfades")


if __name__ == "__main__":
    main()
