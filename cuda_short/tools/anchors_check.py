"""tools/anchors_check.py -- every A.xxx the scene uses must exist in scene.json (a missing one gives NaN: black frames)."""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
A = json.loads((ROOT / "renders/cache/scene.json").read_text())["anchors"]
used = set()
for f in (ROOT / "scenes/3d").rglob("*.js"):
    used |= set(re.findall(r"\bA\.(\w+)", f.read_text()))
missing = sorted(u for u in used if u not in A)
print("anchors used:", len(used), "missing:", missing)
sys.exit(1 if missing else 0)
