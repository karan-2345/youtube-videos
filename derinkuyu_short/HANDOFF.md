# HANDOFF: "Imagine discovering an entire city hidden beneath your feet" (the Derinkuyu Short)

## Status

**Delivered 2026-12-20** (captioned mp4, `cover.png`, `upload.md` sent; the user hasn't said it is uploaded).

Measured on the final (`python3 -m tools.check`): 1080x1920 at 60 fps, 4181 frames, 69.683 s, 90.0 MB; -13.9 LUFS
integrated, true peak -3.3 dBTP after AAC; SRT text equals the script (198 words); loop seam last -> first frame
3.30 levels mean difference against 1.75 for an ordinary step (0 -> 1). Full render: 3 workers at ss=1.5, 6918 s wall
(1 h 55 min, 0.60 frames/s in all); the stretches with many lit floors and figures ran slowest (0.18 to 0.25 fps
per worker).

The user gave the topic ("Derinkuyu – the underground city that could hide 20,000 people"), the hook word for word
("Imagine discovering an entire city hidden beneath your feet.") and the angle (ventilation shafts, kitchens, escape
systems), and asked for the most care on the first 2-3 seconds, joined-up storytelling with no broken animation, and
top colour, texture and detail. The hook sentence carries on with "because" into the 1963 discovery. Voice: Kokoro
`af_heart`, speed 0.95. 198 words, 69.7 s.

## Script (`config/narration.py`) and what happens on screen

| Beat | On screen |
|---|---|
| hook | Frame 0: a man walks along the village street at golden hour while the ground under him is cut open: his lamp-lit cellar, then the camera pulls straight back and down as every floor lights up level by level until the whole city glows under the village ("A CITY UNDER YOUR FEET", by 2.7 s). "because in 1963": the lights go out, "1963 · CAPPADOCIA, TURKEY"; the man comes down the cellar stairs with a sledgehammer and lantern, two blows land on "knocked" and "wall", the wall bursts into dust and blocks, he lifts the lantern into the tunnel behind it and walks down the steep rock stair, the lantern lighting the walls, into the first hall. |
| city | On "Derinkuyu" every floor lights up at once and the camera pulls back from him to the whole city ("DERINKUYU · UNDERGROUND CITY"); a digger cutting tuff with a pick, chips flying ("SOFT VOLCANIC ROCK · TUFF · CUT BY HAND"); a pull-back down the full section with a depth ruler counting to "85 m DEEP (ESTIMATED)"; the floors fill with people ("20,000 PEOPLE") and a stable with sheep, goats and a donkey ("+ THEIR ANIMALS"). |
| why | Out on the plateau: raiders on horseback ride out of the haze under the snow cone of Mount Erciyes, dust trailing ("RAIDERS"); a hard cut to the village: everyone runs into a hut and down the hidden stair; the street empties, the riders come through an empty town with torches; under them the city waits, lamps low. |
| air | The pillared hall, people breathing; more than fifty shafts light up from the surface to every floor as glowing columns ("50+ AIR SHAFTS"); the camera drops down one shaft past every floor to the bottom, a daylight beam on the water, the bucket on its rope splashes in ("WATER" → "A WELL"). |
| kitchen | A tandır kitchen: a baker slapping flatbread on the oven wall, a kneader, a child; the smoke rises into the shaft above the oven, the camera follows it up to the surface where it drifts out of a chimney in the street ("SMOKE OUT"). |
| doors | Raiders with torches find the entrance stair; inside, people roll a round stone door across the tunnel (on "rolled stone doors"), dust puffing as it seats ("UP TO 500 kg · ROLLED FROM THE INSIDE"), then doors roll shut across the city floor by floor; a lamp glow runs down a long tunnel, the camera rises out of the ground to a map of the plateau: a line runs from Derinkuyu to Kaymaklı ("~9 km · SAID TO CONNECT · NEVER FULLY EXPLORED"). |
| end | A cut back to the city: people leave ("1920s · LEFT BEHIND"), the lamps go out floor by floor; a time-lapse of days over the village with the year counter 1923 → 1963 ("40 YEARS"), the town walking over it; the man walks home along the street into the frame-0 shot and the title returns: loop. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS, 15 claims). Sources were read through search summaries only
  (web pages can't be fetched from the cloud session). See the "Simplified" list in `facts.py` and the description in
  `renders/final/upload.md`: the glowing city in the hook is its heyday, not 1963; the cutaway is compressed and
  labelled "SIMPLIFIED CUTAWAY"; 85 m and 20,000 are estimates (the ruler says "ESTIMATED"); doors "up to" 500 kg; the
  Kaymaklı tunnel "is said to" / "NEVER FULLY EXPLORED".
- **The city** (`lib/layout.js`, `lib/city.js`): one layout (8 floors + the 1963 cellar, rooms, tunnels, stairs,
  shafts, doors) drives everything. The rock is a signed-distance field meshed with surface nets and cut open along
  z = 0; lighting is baked per vertex (lamp light per floor, sky light down the shafts, fire light in the kitchens)
  and switched per floor with `uLvl` so floors can light up or go dark on their own; four dynamic lights (lantern,
  torches, the comet in the long tunnel, the well's bounce) with soft shadows marched through a 3D texture of the
  field. The cut face has its own shader (dark section with ash beds and grain). Tuff albedo, chisel scallops and
  grooves are procedural.
- **The village** (`lib/village.js`): houses of cut tuff with beam ends and flat roofs, the 1963 house cut open, the
  hidden-entrance hut, fairy chimneys, a far plateau of fields, Mount Erciyes as a concave lathe cone with snow and
  haze, a low golden sun. A front plateau (`frontM`, its own material without the cut) rises into place only when the
  camera is high, so the map shot has ground all the way to the bottom of the frame.
- **People and animals** (`lib/figures.js`, `lib/animals.js`): instanced figurines with a pose rig (walk, run,
  swing, pick, push, bake, lantern, haul, ride), headscarves, kalpak hats, coats; riders on horses; sheep, goats,
  donkey.
- **Camera**: PCHIP splines per component with hard cuts: a `'cut@T'` entry in the key list starts a new spline
  segment (keys may run past a cut so each side eases in/out). Cuts at 27.05, 41.6, 48.5, 50.38 and 60.3 replace
  whip-pans that went through walls or made the map's ground pop.
- **Loop:** the end key lands on the frame-0 camera; the man's walk home is timed to reach his frame-0 spot at t = D;
  the footsteps, the drone and the music wrap round onto the start.
- **Sound** (`tools/sfx.py`): new synth effects (lamp-on whumps per floor, galloping hooves with a muffled version
  overhead, sheep bleats, chisel and pick, rubble, a stone door rolling, rope whir and splash, dough slaps, a cave
  drone) on 168 cues. **Music** (`tools/music.py`): D Hijaz (D–E♭–C–D7), a plucked oud line (Karplus-Strong), a ney
  flute motif, a drone on D and A, darbuka "dum/tek" with jingles in the middle only (`drums` from "Derinkuyu" to
  "forgotten"), hushed for the 1963 discovery and the forgotten years.

## Bugs met (also in CLAUDE.md lessons)

- A lantern held forward at chest height on a steep stair is inside the rock ceiling (the ceiling drops 1.45 m per
  metre forward): its light vanished. Hold it low on stairs.
- Steps of a stair that runs into a room were skipped (to avoid floating steps), so the man walked on air: give that
  stair `solid` so it becomes a rock-cut flight.
- Particles added before `puffs.begin()` (which resets the buffer) disappeared: call every `begin()` at the top of
  `update`.
- `ramp()` is eased: a light moving at constant speed along a tunnel needs a linear `clamp01((t - a) / (b - a))`.
- A material that discards everything beyond the cut also discards a plane meant to sit in front of it: give that
  plane its own material.
- The overlay title used `tau(t)` (negative in the second half) and came back mid-film: test `t < D / 2` explicitly.
- Erciyes had no snow (the height range in the shader was wrong) and looked like a pyramid: a lathe profile with a
  concave flank reads as a volcano.

## Files

| Path | What |
|---|---|
| `scenes/3d/Derinkuyu.js` | the timeline: shots, camera keys and cuts, people, lights, particles, overlays, DOF, motion-blur ranges |
| `scenes/3d/lib/layout.js` | the city plan: floors, rooms, tunnels, stairs, shafts, doors, the 1963 house |
| `scenes/3d/lib/city.js` | SDF rock + surface nets, baked lighting, rock/face/prop shaders, dynamic lights with soft shadows |
| `scenes/3d/lib/village.js` | the village, ground, plateau, Erciyes, sky and sun |
| `scenes/3d/lib/props.js` | furnishings, stairs, stone doors, the wall that bursts, wells and water, tools |
| `scenes/3d/lib/figures.js`, `animals.js` | figurines and their poses; horses, sheep, goats, donkey |
| `scenes/3d/lib/lamplight.js` | lamp-light patch for moving objects underground (12 lamp slots + fill) |
| `scenes/3d/lib/fx.js` | dust puffs, glow motes, flames, the light beam down the well, the long tunnel line |
| `tools/sfx.py`, `tools/music.py` | the sound effects and the Hijaz music bed |
| `tools/check.py` | re-measures the final (frames, loudness, captions, seam) and writes `renders/check/sheet.png` |
