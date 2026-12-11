# HANDOFF: "Bees build better than engineers" (the honeycomb Short)

## Status

**Delivered 2026-12-11.** Final `renders/final/bees_short.mp4`: 1080x1920, 60 fps, 4122 frames, 68.7 s; -14.0 LUFS
integrated, true peak -1.8 dBTP; SRT text equals `narration.py` (195 words); loop seam (frame 4121 -> 0) 6.6 levels
against 5.6 and 5.3 for the frames either side. Full render 3509 s on 3 workers (1.17 frames/s); frames 0-31 and
4090-4121 were re-rendered after easing the camera across the loop point (it used to brake there) and spliced in.
The repo copies are encoded at crf 19.5 (crf 18 gave 113 MB, over GitHub's limit); the user was sent
`bees_short_full.mp4` (crf 18, 114 MB, git-ignored), as they asked for the full-quality file in the chat.
The user hasn't said yet whether it's uploaded.

The user asked for a cut-away Short, then sent their own idea instead of the four proposed (a Meta AI page-assistant
idea, "Bees Build Better Than Engineers"), asking for "great interesting hook and animation" and "great cinematic
transition". The hook was written for it in the house style. Voice: Kokoro `af_heart`, speed 0.95.

The idea's own caption said bees heat wax "to 104 °F until physics shapes it": that is the melting theory, which
thermal-camera measurements (Bauer and Bienefeld 2013) contradict, so the Short tells it as a myth and debunks it.

## Script (`config/narration.py`, 68.7 s)

| Beat | What happens on screen |
|---|---|
| hook | Macro of a comb full of honey and bees (moving in frame 0); gold lines trace the hexagons on "perfect hexagons"; pull-back out of a hollow tree, cut open, to the whole comb ("NO RULER · NO PLAN"); the comb turns to a blueprint, a year counter runs 36 BC → 1999 ("VARRO GUESSES THE HEXAGON" … "HALES PROVES IT"); "NO BETTER SHAPE". |
| wax | Whip pan to a studio: a bee hangs from a bar, wax flakes on her belly ("WAX FLAKES"); one flake falls; a thousand rain into a scale's dish (counter to "1,000", "≈ 1 GRAM", the LCD reads 0.91 g); eight honey cubes pop up ("1 g WAX", "8 g HONEY"). |
| shapes | Whip to the shape lab: four tiles (circles with red gaps, triangles "+22% WALL", squares "+7% WALL", hexagons filling with honey "LEAST WAX ✓"), then an overview. |
| strong | Whip to a cut comb: a human hair across the cell rims ("HUMAN HAIR · 0.07 mm", "WAX WALL · 0.07 mm"); pull back as the cells fill ("×20 ITS OWN WEIGHT IN HONEY"). |
| myth | Dip to a sepia "THE MELTING THEORY": round cells soften into hexagons by body heat; flash to a heat camera (ironbow colours, REC, scale 20–45°, "40° WAX FLOWS", "WAX 34–38 °C"): the title is struck out, "NEVER WARM ENOUGH"; flash to the bees shaping the walls ("THE BEES SHAPE THE WALLS" ✓). |
| tech | Match cut from a wax cell into the Nomex honeycomb core of an airliner floor panel; the camera pulls back through the cabin and out of the cut-away fuselage above a sunset cloud sea ("THE SAME SHAPE", "AIRLINER FLOOR PANEL · HONEYCOMB CORE · ABOUT 1 cm"); whip to space: the James Webb Telescope's 18 gold segments light up one by one (counter "18 GOLD HEXAGONS", "JAMES WEBB · SPACE TELESCOPE · 6.5 m MIRROR"). |
| close | Push into one gold segment with a 30° roll; match cut with a gold flash into a honey cell; pull back along the hook's own path out of the hollow tree into frame 0 (loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): Varro 36 BC and Hales 1999 (the honeycomb conjecture);
  about 1,100 wax scales per gram; Whitcomb 1946, 6.66–8.8 g honey per g wax; wall 0.073 mm vs hair 0.06–0.08 mm;
  comb holds about 22× its weight (FAO: up to 50×); circles 9.3 % gaps, squares +7.5 % and triangles +22.5 % wall;
  Pirk 2004 / Karihaloo 2013 (the melting theory); Bauer and Bienefeld 2013 (wax 33.6–37.6 °C, flow needs 40 °C);
  Nomex honeycomb floor panels; JWST 18 hexagonal gold-coated beryllium segments, 6.5 m; wild colonies in hollow
  trees. Web pages could not be fetched; facts come from search summaries quoting them.
- **Simplified (labelled or said in the description):** "almost perfect" hexagons; "no ruler or plan" (bees gauge
  walls with antennae and jaws); Hales's proof is about the flat pattern, not the 3D cell bottom; "melted" (the theory
  says warm wax flows; wax melts at 62–64 °C); the flake rain is a montage; the eight cubes show the Whitcomb ratio;
  the heat-camera shot is a recreation; the airliner and JWST are schematic.
- **Look:** honey comb from instanced hexagon walls with wax/honey shaders (`lib/comb.js`); bees with IK legs, fuzz,
  veined wings, a hanging pose (`lib/bee.js`); a hollow tree cut open in a forest at golden hour (`lib/tree.js`); a
  warm studio with a scale, the shape lab, a cut comb with a hair, the comb's growing edge (`lib/studio.js`); an
  airliner cut-away over a shader cloud sea (`lib/plane.js`); the JWST (`lib/space.js`).
- **Sets:** tree at the origin, studio at y −3000, plane at +30000, space at −30000 (one visible at a time). The
  same four lights are reconfigured per set, so switching sets never recompiles shaders.
- **Transitions:** whip pans (camera roll ±0.85 rad over 0.2 s each side, chromatic aberration, 5 blur samples), a
  dip to warm dark, white flashes, and three match cuts (wax cell → Nomex cell, gold segment → honey cell).
- **Heat camera:** materials write temperature as grey into the red channel when `uTherm` = 1 (0 = 20 °C, 1 = 45 °C);
  `runtime.js` maps it through an ironbow palette (`look.thermal`), with bloom off.
- **Sound:** synthesized colony hum, buzz fly-bys, far birds, studio air, cabin rush and jet air, a space drone,
  flake ticks and a flake rain, scale beep, honey-cube blips, whooshes on every whip, 18 rising glass notes for the
  segments. Music: a 4/4 bed in B minor (Bm7–Gmaj7–Dmaj9–A, about 98 bpm, 28 bars locked to the loop), marimba,
  pad, bass, a celesta tune in the middle phrases, soft drums from wax to theory and from build to the end, a hush
  (pad and bass) during the theory.

## Files

| Path | What |
|---|---|
| `scenes/3d/Bees.js` | the timeline: sets, lights, shots, camera paths, transitions, overlays |
| `scenes/3d/lib/comb.js` | `buildComb`, `slabComb`, `hexLines`, wax and honey materials, `MODE` (blueprint, thermal) |
| `scenes/3d/lib/bee.js` | instanced bees: IK legs (walk, fly, hang), fuzz, wings, pollen |
| `scenes/3d/lib/tree.js` | the hollow tree cut open, forest, light shafts, golden-hour sky |
| `scenes/3d/lib/studio.js` | room, wax scale with flakes and LCD, shape lab, cut comb + hair, the comb's growing edge |
| `scenes/3d/lib/plane.js` | airliner cut-away (cabin, floor panel with Nomex core), sunset cloud sky |
| `scenes/3d/lib/space.js` | JWST: 18 gold segments, secondary mirror, sunshield, starfield |
| `tools/sfx.py`, `tools/music.py` | the effects and the music bed |
