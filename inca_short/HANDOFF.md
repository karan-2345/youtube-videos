# Inca Short: handoff

**Hook (given by the user, word for word):** "These massive stones fit together so tightly that even a blade struggles to
enter the gaps." Length 71.5 s, 1080 x 1920, 60 fps, loops: the last line ("...without a drop of cement,") ends on a comma and
runs into "These massive stones", while the wall that opens again at the end is already the wall of frame 0.

## Story and shots
hook (stones fly in and shut, NOT EVEN A BLADE, NO CEMENT) -> city (a street in Cusco, 1450 to 500+ YEARS) -> giant
(Sacsayhuaman, 100+ TONNES) -> twelve (12 CORNERS drawn one by one, the neighbours come home) -> noiron, cobble, pound (NO
IRON TOOLS, RIVER STONES, the block takes its shape) -> rest, dust, deeper, again (TRY THE FIT, CRUSHED DUST = TOUCHING, A TIGHT
FIT) -> egg -> jig (A STONE JIGSAW) -> slide (SQUARE BLOCKS) -> lock (NO STRAIGHT LINE) -> grip (FRICTION) -> church (1950, STILL
STANDING) -> home (5 CENTURIES).

## How to rebuild the baked data
- `python3 tools/bake_stone.py`: stone textures -> `assets/tex/` (7 s, 23 MB, not in git).
- `python3 tools/walls.py`: every wall -> `renders/cache/walls/` (about 1 min, not in git; one name rebuilds one wall).
- `RAPIER=<folder of @dimforge/rapier3d-compat> node tools/shake.mjs bricks|church`: the physics -> `assets/sim/` (in git; made from
  the walls above, so run it again after changing `bricks` or `church`).

## Decisions
- Colours are ivory, brown and stone grey only, all type is Gelasio Bold (Georgia's metrics), at the user's request: no Inter,
  no indigo, cyan or yellow. `look.umber` in `scenes/web/runtime.js` pulls yellow towards brown over the whole picture. Dark red
  is used for the weak lines in the wall and for woven bands.
- No "same earthquake, the jigsaw wins" shot. `tools/shake.mjs shake` shook a jigsaw wall and a wall of square blocks on the same
  ground: standing free, the jigsaw section lost more stones (its open ends spread); held at the ends, both stood. The sources
  say the same: a wall's proportions matter as much as its joints. So the film shows only that straight courses can slide
  (real simulation, labelled PHYSICS MODEL), that jigsaw joints have no straight way through, and friction.

## Simplified or exaggerated (also in upload.md)
Fitting method from Protzen's experiments; not every joint is this tight today; ordinary buildings used clay mortar; the
100-tonne stones are at Sacsayhuaman and how they were moved is unsettled; movement in the friction shot is exaggerated (said on
screen); Coricancha's walls are regular courses; the church front and its fall are drawn, and in 1950 only parts of the
building fell. Every source was read through search summaries, since the pages couldn't be opened from the session.

## Measurements
- Final picture: 4290 frames, 71.5 s, 1080 x 1920, 60 fps. First full render 116 min on 4 cores, later redone shot by shot.
- `tools.scan` on the final picture: 0 black frames, 0 frozen steps, one flagged jump that isn't a cut (16.22 s: the corner
  counter's label widens from 9 to 10, meant). Loop seam 0.73 against an ordinary step of 0.69.
- `tools/pops.py`: the marks in the mason shots are fast blows spread over several frames, not single-frame pops.
- Sound of the captioned file: -14.0 LUFS, true peak -3.7 dBTP, loudness range 2.0 LU. Checked by measurement only, never by ear.
- Captions: the SRT text equals the script. Files: 91.4 MB captioned, 91.4 MB clean, 89.1 MB silent.
- `config/facts.py`: ALL PASS.
