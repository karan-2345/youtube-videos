"""tools/mids.py [f ...] -- times inside every shot (fractions of its length), for tools/look.sh:  bash tools/look.sh out.png $(python3 tools/mids.py .6)"""
import json, sys
d = json.load(open("renders/cache/scene.json")); c = d["shots"]["cuts"]; e = [x[1] for x in c[1:]] + [d["duration"]]
print(*[f"{a[1] + (b - a[1]) * float(f):.2f}" for a, b in zip(c, e) for f in (sys.argv[1:] or [".5"])])
