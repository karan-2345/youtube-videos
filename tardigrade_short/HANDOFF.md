# HANDOFF: "The animal that can't die" (the tardigrade Short)

## Status

**Delivered 2026-12-01.** Final `renders/final/tardigrade_short.mp4`: 1080x1920, 60 fps, 4141 frames, 69.02 s,
62 MB; -13.9 LUFS integrated, true peak -1.8 dBTP after AAC (the master WAV is -3.1 dBTP: AAC added about 1.3 dB on
the clicks and splashes, so the limiter in `tools/assemble.py` now leaves 4.2 dB of headroom); linear loudnorm;
SRT text equals `narration.py` (202 words); loop seam (frame 4140 -> 0) mean difference 2.6 levels against 1.5 for an
ordinary frame step. Full render 3849 s on 3 workers (1.08 frames/s) at ss=1.5 with 3-sample motion blur on the fast
moments and depth of field in the micro sets. `python3 -m tools.check` re-measures all of this and writes
`renders/check/sheet.png`. The user hasn't said yet whether it's uploaded.

The user gave the topic ("the animal that can't die... This animal survived outer space with no suit...") and asked
for a hook that catches attention fast; the hook was written from their line "survived outer space with no suit".
Their "0.01 % water" was corrected to the sourced claim (metabolism slows to 0.01 % of normal). Voice: Kokoro
`af_heart`, speed 0.95. 202 words, 69.0 s.

## Script (`config/narration.py`) and what happens on screen

| Beat | On screen |
|---|---|
| hook | Low Earth orbit over the Atlantic: the water bear drifting, legs paddling, "THE ANIMAL THAT CAN'T DIE?" (frame 0 = last frame); "10 DAYS IN OPEN SPACE", "NO SUIT"; the FOTON capsule with its sample box open ("FOTON-M3 · 2007"); re-entry fireball ("BACK TO EARTH"); darkfield microscope slide: a drop falls on the dry tun ("+ WATER"), it swells and wakes ("ALIVE"), lays three ornamented eggs ("+ EGGS"). |
| who | Moss forest at half-millimetre scale: walking on a giant moss leaf (cells and chloroplasts visible, dew lenses) ("TARDIGRADE", "WATER BEAR", a 0.5 mm scale bar); a real doorstep: macro moss cushion pulling back to the front door, a ring on the moss ("WATER BEARS LIVE HERE"). |
| tun | Time-lapse on the leaf: dew evaporates, moss leaves curl and yellow, the bear pulls in head and legs, shrinks and wrinkles into a tun ("DRYING OUT", "HEAD AND LEGS IN", "−95% OF ITS WATER", "TUN"). |
| glass | Inside the tun: amber cells, water molecules streaming out, wriggling protein strands; a wave of glass sweeps through (strands set, glass shells, glints) ("SPECIAL PROTEINS", "LIKE GLASS"); the pulses of life slow and dim while a counter falls 100% → 0.01% ("OF ITS NORMAL METABOLISM", "BARELY ALIVE"). |
| tests | Steel test chamber, the tun on a glass stage: glowing coils and heat shimmer ("100 °C BOILING HEAT"), frost and cold mist ("−272 °C ALMOST ABSOLUTE ZERO"), a piston slams down ("5× THE PRESSURE OF THE DEEPEST OCEAN"), green-violet radiation streaks ("1,000× A DEADLY DOSE OF RADIATION"), a checklist. |
| wake | Rain on the dried moss: the raindrop, splash, the moss greens and the tun wakes ("+ WATER", "ALIVE AGAIN"); the slide again: a tun and eggs frozen in an ice slab ("JAPAN · ANTARCTIC MOSS", counter 1983 → 2014), the ice melts, it wakes, two babies hatch ("+ BABIES"). |
| catch | Darkfield slide: "THE ANIMAL THAT CAN'T DIE" struck through, "NOT QUITE"; a glass needle dents its soft back ("AWAKE · SOFT & FRAGILE"); it curls back into a tun ("ITS SUPERPOWER · ❚❚ PAUSE"). |
| end | Back in orbit: the camera flies in to the frame-0 composition ("NATURE'S TOUGHEST ASTRONAUT"), the title returns: loop. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS). Sources were read through search summaries only (web pages
  can't be fetched from the cloud session). See the "Simplified" list in `facts.py` and the description in
  `renders/final/upload.md`.
- **Simplified (said in the delivery message and on the pinned comment):** the hook shows the bear awake in space
  (it was dried, in an open sample box); "boiling heat" = 100 °C for an hour in the toughest species; "almost absolute
  zero" = liquid helium (1920s experiments); "a thousand times" = 5000 Gy vs ~5 Gy; "a kind of glass" = vitrification
  (one mechanism of several); "0.01 %" is the popular figure; "5×" pressure is 600 MPa vs ~108 MPa (5.5×, said as
  "beyond the deepest ocean"); the egg shape is a Richtersius-style ornamented egg.
- **The water bear** (`lib/bear.js`): a signed-distance sculpture (segmented body, head with a round mouth ring,
  eight telescoping legs) meshed once with surface nets (64k vertices, ~2 s at boot), posed on the CPU each sub-frame
  (walk cycle, the tun: legs/head retracted + barrel shrink + folds, a poke dent), claws as instances. Cuticle shader:
  papillae bump, parallax granules and gut seen through the skin, light scattering through thin parts (baked
  thickness), rim glow, eyespots; `uDry` turns it into a matte brown tun.
- **Runtime** (`scenes/web/runtime.js`): added a depth-of-field pass (half-resolution disc gather, foreground spill)
  driven per frame by `look(t).dof = { focus, range, max }`; `range` is in scene units.
- **Earth** (`lib/space.js`): a camera-following backdrop with real coastlines (`assets/land.png` from
  `tools/landmap.py`), multi-scale land and cloud noise, cloud shadows, sun glint, city lights, and a ray-marched
  atmosphere shell. Placed by (lat, lon, heading) under the camera.
- **Loop:** the float camera and the bear's tumble are functions of `tau(t)` (t, or t − D in the second half), so the
  finale's camera lands on frame 0; the space drone runs past the end and wraps onto the hook; the music is whole
  4-bar phrases and wraps its reverb tail; the title overlay is on at both ends.
- **Sound** (`tools/sfx.py`): new synth effects (space drone, re-entry roar, splash, life pulse, crystal glass,
  Geiger, coil buzz, freeze crackle, hydraulic press, time-lapse ticks, evaporation, garden ambience). **Music**
  (`tools/music.py`): D major, Dmaj9-Bm9-Gmaj7-A6sus, detuned pad, FM bells, sub bass, felt-piano motif in the hush
  (inside the tun), a light beat in the middle only.

## Bugs met (also in CLAUDE.md lessons)

- A transparent object with `depthTest: false` draws over everything in front of it (three.js sorts transparent after
  opaque): the atmosphere shell washed over the bear. Give backdrops `depthTest: true` instead.
- `A.inside` (a shot name, not an anchor) gave NaN uniforms → black cells and white bloom. Shot names are not
  anchors; use `startOf(name)`.
- Setting `.visible = false` on the shared hero in one set hid it in every later set: reset it when it moves set.
- Point sprites just in front of / behind the camera blow up into screen-filling squares: clamp `gl_PointSize`.
- `pow(1. - ndv, k)` with ndv a hair over 1 is NaN on SwiftShader: always `pow(max(1. - ndv, 0.), k)`.
- From orbit the sun glint on the sea is enormous: keep the sun high (or out of the glint's azimuth).
- `kit/new_short.py` didn't clear one-line `IPA_FIXES`/`SAY` tables from the source Short: fixed.

## Files

| Path | What |
|---|---|
| `scenes/3d/Tardigrade.js` | the timeline: sets, shots, cameras, poses, overlays, DOF, motion-blur ranges |
| `scenes/3d/lib/bear.js` | the water bear (SDF sculpture, posing, claws, cuticle shader) |
| `scenes/3d/lib/space.js` | Earth backdrop, stars, sun, FOTON capsule + BIOPAN, re-entry plasma |
| `scenes/3d/lib/slide.js` | darkfield slide, drop, eggs, frost crystals, glass needle |
| `scenes/3d/lib/moss.js` | moss forest: hero leaf with cells, shoots, dew, sky, bokeh, raindrop and splash |
| `scenes/3d/lib/door.js` | doorstep at real scale, moss cushions with 9000 instanced tips |
| `scenes/3d/lib/inside.js` | inside the tun: cells, strands, water, glass wave, glints |
| `scenes/3d/lib/chamber.js` | test chamber: coils, frost, piston, radiation |
| `scenes/3d/lib/ice.js` | melting ice slab (from the Ice King Short) |
