# HANDOFF: "The buried ant city" (the cement-cast leafcutter nest Short)

## Status

**Delivered 2026-12-07.** Final `renders/final/ants_short.mp4`: 1080x1920, 60 fps, 4178 frames, 69.63 s; -13.9 LUFS,
true peak -2.0 dBTP; about 90 MB (crf 18 capped at 10.5 Mbit/s); loop seam on the exact last frame 3.0 levels against an
ordinary frame step of 6.9. The full render (3 workers, ss=1.5) took about 2 h 20 min: the chamber shots were re-split
into short chunks after one worker got all of them, and a container restart lost two chunks (re-rendered in 13 min).
The user hasn't said yet whether it's uploaded.

The user asked for a "cut-away" Short, asked for ideas that keep people watching to the end, and picked "the ants one"
(the hook below, from the second round of ideas). The unpicked ideas from both rounds are in `IDEAS.md`.
Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 201 words, 69.6 s)

| Beat | What happens on screen |
|---|---|
| hook | The trench wall at a dig in the Brazilian cerrado: the nest seen cut open in the red soil, a hose pouring grey cement that runs down the tunnels and fills the chambers ("AN ABANDONED ANT NEST", "BRAZIL"); the earth is dug away and the white cast stands in the pit with a person beside it for scale; a house outline drawn round it; the highways, air shafts, rubbish dumps and gardens light up in turn with their labels. |
| pour | The camera dives down the side of the cast while a pulse of cement runs through it ("3 DAYS", a rooms counter to "1,000+ ROOMS"), a ruler from ground level down to "8 METERS". |
| colony | Ants streaming in and out of the mound ("MILLIONS / OF LEAFCUTTER ANTS"); the queen on the garden with her attendants ("ALL DAUGHTERS OF / ONE QUEEN"); a column marching along a cleared trail with leaf pieces ("CLEARED HIGHWAYS"); an ant cutting a circle out of a leaf with its jaws. |
| farm | Carriers with their pieces ("THEY DON'T EAT THE LEAVES / THEY CAN'T DIGEST THEM"); an ant chewing a piece into pulp on the garden; the fungus garden growing up like a sponge ("A FUNGUS / LIKE A SPONGE"); an ant eating the fungus's swellings ("THEY EAT THE FUNGUS"). |
| waste | An ant biting out a dark mould patch ("WEEDING", "MOULD"); the cut face with dashed routes from the gardens down to the dumps ("RUBBISH DUMPS"); old ants on the refuse heap ("THE OLDEST ANTS"); the face labelled "GARDENS / DUMPS". |
| air | The mound in section with wind streaks over it ("WIND →"); air particles drawn out of the central shaft (orange, "STALE AIR OUT") and drawn in at the edges (cyan, "FRESH AIR IN"). |
| end | A dusk plain 66 million years ago: sauropods, a rex, ferns ("ANTS START FARMING / 66 MILLION YEARS AGO"); the asteroid streaks in, a white flash and a fiery glow; the bars ("ANTS 66,000,000 YEARS" vs "HUMANS 12,000 YEARS", with a note that the human bar is drawn far too thick); back to the cut face with its living gardens on "underground", which empty as the hose starts pouring again (the loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): the Forti cast in the documentary "Ants! Nature's Secret Power"
  (cement pumped in over 3 days, weeks of digging, about 8 m deep, about 50 m2, about 1,900 chambers); Atta nest casts in
  the literature (Forti et al. 2017; Moreira et al. 2004); the fungus (Leucoagaricus gongylophorus) and its swellings;
  weeding (Currie & Stuart 2001); waste chambers and older workers (Bot et al. 2001, Hart & Ratnieks 2001); wind-driven
  ventilation (Kleineidam et al. 2001); farming since about 66 million years ago (Schultz et al., Science 2024). Web
  pages could not be fetched from this environment; facts come from search summaries quoting them. The "10 tonnes of
  cement" figure is left out (a peer-reviewed cast of a similar nest used about 3.5 t).
- **Simplified (told to the user):** "as big as a house" is a comparison; the cast nest was made by grass-cutting ants
  (leaf-cutting ants of the same genus); workers sip some sap; "the oldest ants" means older workers in general; the
  ventilation was measured in a related species; 66 million years is a DNA estimate; everything is drawn, not scanned;
  the ants inside chambers and the fungus swellings are far larger than life; the human farming bar is far too thick.
- **Look:** a generated nest (`lib/nest.js`) seen on a trench wall (`lib/site.js`, metres); macro sets in millimetres:
  the surface with the trail, the mound and the shrub leaf (`lib/surface.js`), the chamber with the fungus garden
  (an SDF mesh of a warped gyroid inside lumpy ellipsoids), the queen and the dump (`lib/under.js`); the Cretaceous
  plain (`lib/prime.js`, metres). Ants are one instanced, rigged mesh with a tripod gait in the vertex shader
  (`lib/ant.js`). A depth-of-field pass was added to `scenes/web/runtime.js` (`dof(t)` in the scene).
- **Loop:** the last seconds are the hook's own camera and pour; the gardens on the cut face fade out after the last
  word; the pour starts at D - 2.15 s on the hook's fill clock. Seam (still at the last frame vs t = 0): 3.2 levels, an
  ordinary frame step is 6.9. The music is 32 bars of 4/4 (8 phrases, about 110 bpm); the effects' beds (the field,
  the pour) run across the loop point.
- **Sound:** synthesized effects (`tools/sfx.py`: cement slurry, dirt and shovels, ant feet, leaf snips and the tear,
  chewing, the field, the nest's hush, wind, crickets, a far sauropod call, the asteroid whoosh, boom and rumble);
  a marimba / kalimba / ganza groove with a surdo in the middle and a hush for the impact (`tools/music.py`).
- **Bugs met (see CLAUDE.md lessons):** the mastering limiter delayed the mix by 5 ms (fixed with `latency=1`); the
  growing fungus cast the shadow of its full, ungrown shape (fixed with a `customDepthMaterial`); a camera that reads
  state set later in `update()` made blur sub-frames disagree (a ghosted leaf); random ant lanes overlapped (ghosting);
  two overlapping camera ramps whipped the garden shot.

## Files

| Path | What |
|---|---|
| `scenes/3d/Ants.js` | the timeline: sets, shots, cameras, depth of field, overlays |
| `scenes/3d/lib/nest.js` | the generated nest: tunnels, chambers, the cement's arrival times, the cut face |
| `scenes/3d/lib/site.js` | the dig site: trench, soil shader, the cast, the dig, the hose, the person for scale |
| `scenes/3d/lib/surface.js` | the trail, the mound, grass, the shrub leaf with the cut, the ant column (mm) |
| `scenes/3d/lib/under.js` | the chamber, the fungus garden (growth, mould), gongylidia, the queen, the dump (mm) |
| `scenes/3d/lib/ant.js` | the rigged instanced ant, leaf fragments, the leaf material |
| `scenes/3d/lib/prime.js` | the Cretaceous plain, sauropods, rex, sky, asteroid, impact |
| `tools/sfx.py`, `music.py` | the effects and their cue sheet; the groove bed |
| `renders/final/` | `ants_short.mp4` (captioned), `_clean`, `_silent`, `cover.png`, `upload.md`, captions |
