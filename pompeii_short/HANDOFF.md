# HANDOFF: the empty people of Pompeii

Status: built from the user's hook and the approved draft script (Blender/pompeii_short/script.md), word for word.
Voice 71.8 s (4,310 frames at 60 fps). See "Measurements" for the final checks.

## Decisions

- **Renderer:** the look tests were made in Blender Cycles (Blender/pompeii_short/look/), but the cloud machine has no
  GPU: Cycles took about 2 minutes per full-size frame and EEVEE ran slower still in software. The user chose the
  house three.js pipeline on 2026-12-05. The figure meshes still come from the Blender look tests: `figure.py` (the
  signed distance field of the crouching figure) is baked by `tools/blender/meshes.py` into `assets/mesh/*.bin`.
- **Blender in the cloud:** `pip install bpy==5.3.0` in a Python 3.13 venv (`/home/user/bvenv`) works where
  download.blender.org is blocked. openvdb lives inside the wheel (`bpy/5.3/python/lib/python3.13/site-packages`),
  which `meshes.py` adds to the path itself. Run: `/home/user/bvenv/bin/python tools/blender/meshes.py` (about 30 s).
- **Meshes:** `cast` (rough plaster, also the hollow and the underground cut-away), `body` (smooth, with a per-vertex
  cloth/skin flag for the living figure), `pair` (a seated adult with a child on the lap, modelled for this video,
  with the bracelet wrist position in `meshes.json`).
- **Sets:** studio (clear-ash block, the hollow as a thin mirror, plaster clipped at its fill height with a flat cap
  drawn from back faces), room (Pompeian red wall with flaking plaster, rising and falling ash surface, lapilli), and
  "cave": the ground cut in half on x = 0 so the hollow shows as a crouching person-shaped cavity in banded ash. The
  first idea for that beat, a camera inside the hollow (look test `inside.png`), read as a cloudy sky with a moon in
  three.js, so it was replaced.
- **On screen:** EMPTY, 79 AD, 1,800 YEARS, 1863 / GIUSEPPE FIORELLI, STILL INSIDE, 2024 / DNA FROM THE BONES,
  MOTHER? (struck out) / A MAN / NOT RELATED, and "CLEAR ASH: A CUT-AWAY VIEW" on the clear-block shots.
- **Loop:** the close shot runs the hook's own camera path into frame 0 (`hookCam(t - D)`), and the plaster drains
  back to frame 0's level in the last two seconds (the one place where motion reverses).
- **Sound:** all synthesized (`tools/sfx.py`, `tools/music.py`): wind, plaster glugs, thunder, hiss, lapilli ticks,
  trowel scrapes, a pick strike, pouring, brushes, one low note for the bones, shimmer for the DNA. Music: a D drone
  with plucked-lyre notes (Dm, Bb, Gm, A) at 66 bpm in a dark hall, a frame-drum pulse only from the trowel to the
  reveal. Tails wrap round onto the start.

## Rebuild

```
cd pompeii_short
python3 build.py facts && python3 build.py tts && python3 build.py export
/home/user/bvenv/bin/python tools/blender/meshes.py           # only if figure.py or the poses change
Q="ss=1" node tools/capture.js stills 0 16 25 42 51 57.5 62 69
Q="ss=1.25" nohup node tools/capture.js render --workers 3 > renders/render.log 2>&1 &   # about 55 min
python3 -m tools.assemble && python3 -m tools.cover
```

## Known limits

- The figures have real fingers, toes, a bowed head and a draped tunic, but no facial detail: the hands cover the face
  in the crouching pose, as in the look tests.
- The child on the pair cast is a simple shape; it reads as a small body across the lap, not a detailed child.
- Audio is checked by measurement only.
