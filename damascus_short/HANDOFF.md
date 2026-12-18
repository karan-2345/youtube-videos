# HANDOFF: "Damascus steel: the lost recipe" (the Damascus Short)

## Status

**Delivered 2026-12-18.** Final: 4287 frames, 71.45 s, 1080 x 1920, 60 fps, 69.6 MB (`renders/final/damascus_short.mp4`, captioned; `_clean` without captions). Audio -14.0 LUFS integrated, LRA 1.9 LU, true peak -3.6 dBFS. SRT text equals the script (196 words). Loop seam (exact last frame -> frame 0): 1.37 mean levels against 0.71 for an ordinary frame step. Full render 4991 s (1 h 23 min) at 0.86 frames/s with 3 workers at ss=1.5. Frames 4107 to 4286 were re-rendered after the backdrop smoke got its loop wrap (`uWrap` in `studio.js`) and spliced into `renders/scene.mp4` (the first render is `renders/scene_orig.mp4`); the splice step (4.33) reads like an ordinary step (4.49). The music is deterministic (seeds from `zlib.crc32`). Cover: the hook at 3.0 s, LOST / RECIPE.

The user gave the topic ("Damascus Steel Lost Recipe") and asked above all for the hook ("the first 2-3 sec should be
the most important part... interesting as hell"), storytelling animation, and top colour, texture and detail. The hook
was written to carry the whole promise in one flowing sentence: "Legend says these swords could slice a silk scarf in
mid-air, but around 1750 the recipe that made them simply stopped working, and for two hundred years nobody knew why."
Frame 0 already moves: the scarf is falling toward the edge, and it parts on the word "slice" (2.07 s). Voice: Kokoro
`af_heart`, speed 0.95. 196 words, 71.45 s.

## Script (`config/narration.py`) and what happens on screen

| Beat | On screen |
|---|---|
| hook | Studio, black-plum backdrop: a red silk scarf drifts down onto a curved watered-steel shamshir and parts in two on the edge ("DAMASCUS STEEL · LEGEND"; frame 0 = last frame). Macro of the blade: the water pattern drains away from tip to hilt ("1750", "THE RECIPE STOPPED WORKING"). A time-lapse desk by a window: four days of sun sweeping over a plain blade gathering dust, a candle burning down at night, the year counting 1750 -> 1950 ("NOBODY KNEW WHY"). |
| india | A South Indian crucible furnace at night (palms, stars): clay crucibles, glowing charcoal; from above, iron pieces and leaves drop into a crucible and it is sealed with clay ("SOUTH INDIA · CRUCIBLE STEEL", "IRON", "LEAVES", "SEALED IN CLAY"); in the coals the furnace and crucible are cut away: leaves char, carbon streams into the iron, it melts into a pool and sets into a domed, dendritic "WOOTZ CAKE · HIGH-CARBON STEEL". |
| forge | An antique parchment map (real coastlines): a red route draws itself from Golconda by sea to Hormuz, Isfahan and Damascus ("PERSIA & SYRIA"). A Persian smithy: the cake on a London-pattern anvil, a ball-peen hammer strikes six times on the voice (sparks), the cake flattens into a bar ("HAMMERED FOR DAYS · AT A GENTLE HEAT"). On the bench a copper ewer pours acid along a bare blade; the watered pattern appears behind the wet front ("ACID", "\\"WATERED\\" STEEL"). |
| why | The camera dives into the steel: an etched micrograph, dark pearlite colonies with white carbide crystals in bands ("UNDER THE MICROSCOPE", "HARD CRYSTALS · IRON CARBIDE", "SOFTER STEEL"). The edge in macro ("SHARP EDGE"), then the whole sword edge-on against a warm glow bends and springs back ("NOT BRITTLE · BENDS, DOESN'T SHATTER"). |
| found | Faraday's candlelit bench, 1820: his notebook ("alloys, trial 17"), test bars with no pattern ("MICHAEL FARADAY · 1820", "FAILED"). A 1990s lab: a CRT shows a banded micrograph ("1990s"), the microscope and screen ("JOHN VERHOEVEN · METALLURGIST"); a smith's anvil with a hot bar ("AL PENDRAY · BLADESMITH"). |
| trace | A lump of Indian ore turns; an x-ray scan line turns it to glass and blue specks glow inside ("INDIAN ORE", "A TRACE", a periodic-table tile "23 V VANADIUM"). One grain of rice, then the camera pulls back to the whole sword ("PER SWORD · ≈ 40 PARTS PER MILLION", "1 GRAIN OF RICE"). The micrograph again: four heat-and-hammer pulses gather the crystals into bands ("HEAT · HAMMER · COOL ×1...×4", "BANDS", "VANADIUM"). |
| mines | The map again: the ore mines in South India go dark one by one and the route fades ("ORE MINES", "THE MINES RAN OUT · (MOST LIKELY)"). The bench by the hearth: the recipe sheet, a plain silver blade, a ghost of the pattern that never comes ("SAME RECIPE", "NO PATTERN"). |
| finale | The watered blade glittering in the studio, the camera gliding back out to the frame-0 composition as the scarf comes in again: loop. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS). Web pages can't be fetched from the cloud session: every source
  was read through search summaries, and the primary papers are named. Sources and the "Simplified or disputed" list
  are in `facts.py` and in `renders/final/upload.md`.
- **Simplified (said in the delivery message, the description and the pinned comment):** the silk scarf is a legend
  (labelled LEGEND on screen); "around 1750" is the last high-quality patterned blades; "the mines ran out" is the
  leading explanation, not proven ("most likely" on screen and in the voice); "two hundred years" is ~1750-1996
  rounded; "hammered for days" = about a week of forging cycles; a grain of rice (~40 ppm) is the lowest level that
  made bands; "crystals" = cementite in a pearlite matrix.
- **Pronunciation** (`tools/tts.py`): `SAY` speaks 1750 as "seventeen fifty" and 1990s as "nineteen nineties";
  `IPA_FIXES` for "a metallurgist" and "vanadium".
- **One world, six sets** far apart under the sea (studio at the origin; desk, furnace, forge, micro, lab at y = -1000),
  only the current shot's set visible. One sword object moves between sets with `putSword()`.
- **The hook** (`lib/clothsim.js`, `lib/cloth.js`): a Verlet cloth with aerodynamic drag, simulated once at setup
  (deterministic) and stored at 60 frames/s; the seam row unwelds where it meets the edge. `node
  scenes/3d/lib/clothtest.mjs` tunes it in node.
- **The pattern** (`lib/sword.js`): one wootz shader drives the drain (a moving mask), the acid wet front, the ghost in
  the "lost" shot, dust in the time-lapse, and the flex (the blade bends in the vertex shader).
- **Cues shared by picture and sound** (`tools/export.py` `cues()`): six hammer blows on "smiths / hammered / days"
  and four pulses on "every / hammering / bands", so the sparks, the camera shake, the anvil strikes and the micro
  heat waves land together.
- **Review fixes worth remembering:** the coal shader failed to compile (`vNormal` under flat shading) and the coals
  were invisible until a per-shot `shaderErrors()` sweep; the furnace cutaway clips the coals and the furnace ring
  with one moving plane so the camera can fly in; the anvil's work light sat inside the hammer head (a glowing
  "lantern"); flat polished steel read black from the tip end (moved the etch cameras to the hilt end, which mirrors
  the window); the flex reads as a silhouette against a soft glowing card; a global clamp in `opaque_fragment` stops
  Inf speculars (a cyan dot with a bloom halo on the hilt).
- **Sound** (`tools/sfx.py`): synthesized anvil strikes on the cues, a blade "shing" on "slice" and "sharp", silk,
  a fire bed through the furnace and the smithy, acid sizzle, crystal shimmers, a blade twang on the spring-back,
  quill scratches for Faraday, an x-ray scan sweep, a vanadium chime, mines going dark (falling blips). The finale's
  drone and the scarf's flutter wrap round onto the start. **Music** (`tools/music.py`): D Hijaz (D - Eb - Gm - D),
  a bowed drone, a Karplus-Strong oud line, a frame drum from the furnace to the mines only, thinned out in the
  "lost" section; whole 4-bar phrases over the video so it loops. Audio is checked by measurement only.

## How to rebuild

```
python3 build.py facts && python3 build.py tts && python3 build.py export
Q="ss=1&blur=1" node tools/capture.js stills 2.3 17.9 29.6 36.9
node tools/capture.js preview 5 renders/preview/preview.mp4 3      # ~6 min at ss=1
nohup node tools/capture.js render --workers 3 > renders/render.log 2>&1 &
python3 -m tools.assemble && python3 -m tools.cover
```
