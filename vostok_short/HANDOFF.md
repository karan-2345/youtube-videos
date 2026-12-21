# HANDOFF: "This place on Earth once got colder than Mars" (the Vostok Short)

## Status

Built 2026-12-17 from the user's topic "The Vostok Point - Coldest Place on Earth", with the hook written for the
first 2-3 seconds ("This place on Earth once got colder than Mars" lands by 2.6 s while the red column falls past the
Mars mark). **Delivered 2026-12-17**: `renders/final/vostok_short.mp4`, 1080x1920, 60 fps, 4111 frames, 68.52 s,
66 MB.

Voice: Kokoro `af_heart`, speed 0.95; 195 words, 68.5 s, 4111 frames at 60 fps. Built from `tardigrade_short` (the
runtime with depth of field). Note: this checkout of the repo only had the Shorts up to the tardigrade one; the venice,
sail and molasses folders named in CLAUDE.md are not on this branch.

## Script (`config/narration.py`) and what happens on screen

| Beat | On screen |
|---|---|
| hook | Frame 0: a frosted alcohol thermometer by torchlight at night, its red column already falling, a live reading (−52.0 °C) ticking down; the column passes a rust "MARS AVG" mark on "Mars" ("COLDER THAN MARS", leader to "MARS AVERAGE ≈ −60 °C"); "21 JULY 1983 · A WINTER NIGHT"; a pull-back to the station under the aurora ("A TINY STATION", "ANTARCTICA"); back on the thermometer as it hits −89.2 °C, frost bursting ("−128.6 °F", "THE COLDEST AIR EVER MEASURED"). |
| where | Antarctica relief map (real coastline): the Vostok pin drops ("VOSTOK · RUSSIAN RESEARCH STATION"), the camera tilts to show the ice dome ("ON TOP OF THE ICE SHEET", "3.5 km UP · HEIGHT EXAGGERATED" with a height bar), a glowing route to the nearest coast ("1,260 km TO THE NEAREST SEA"), warm orange sea air streaming in and dying out, blue air draining back out ("WARM OCEAN AIR", "ALMOST NEVER GETS THERE"). |
| dark | Time-lapse at the station: twilight fades to night, the windows come on, stars and aurora appear ("POLAR NIGHT", "NO SUNRISE FOR ≈ 4 MONTHS", APRIL → AUGUST); the snow glows thermal orange and embers of heat rise straight up into the stars ("DRY, CLEAR AIR", "THE LAST WARMTH ESCAPES TO SPACE"). |
| life | A worker in a red quilted suit throws a steaming pot of boiling water, which bursts into a glittering cloud of ice backlit by a floodlight ("BOILING WATER", "→ A CLOUD OF ICE"); a frosted fuel drum oozing amber diesel jelly ("DIESEL · THICK AS JELLY"); a frosted steel pipe snapping under a hammer ("METAL · CAN CRACK LIKE GLASS"); lit windows with people moving inside, pulling back to the station ("≈ 13 PEOPLE · STAY THROUGH THE WINTER"). |
| lake | A cut-open slab of the ice sheet: the camera dives down the cut face past layers, dust bands and bubbles with a depth counter (0 → 3,769 m, "BELOW THEIR FEET"); the dark lake under the ice ("HIDDEN FOR 15+ MILLION YEARS", "LAKE VOSTOK"); two water cubes by volume ("VOSTOK 5,400 km³", "LAKE ONTARIO 1,640 km³"); the Earth's heat glowing in the rock below ("STILL LIQUID · ≈ −3 °C"). "NOT TO SCALE" throughout. |
| loop | The camera rises to show the whole section ("−89.2 °C AIR" on top, "LIQUID WATER" below), then flies back over the station to the thermometer, whose column starts falling again: the last frame is frame 0 (and the last word, "because", runs into "This place…"). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS). Sources were read through search summaries only (web pages
  can't be fetched from the cloud session).
- **Simplified (said in the delivery message and in the pinned comment):** "colder than Mars" = colder than Mars's
  average (≈ −60 °C), labelled on screen; "the coldest ever measured" = coldest AIR measured by a thermometer
  (satellites saw snow surfaces near −98 °C nearby); "warmth escapes straight up into space" = radiative cooling;
  "bursts into a cloud of ice" = flash evaporation and freezing; "hidden for millions of years" = covered by ice that
  long (the water itself is exchanged); "more water than Lake Ontario" = by volume (Ontario is larger by area); the
  diesel and metal thresholds (−75 °C, −87 °C) come from one Russian Geographical Society page; the station buildings
  are not a likeness; the thermometer is shown on a post (the record thermometer was in a louvered screen, which also
  stands in the scene).
- **The thermometer** (`lib/station.js`): enamel scale canvas (ticks per degree, "MARS AVG" mark), glass with
  clearcoat, a white enamel stripe, a red column with a meniscus, frost that grows from the edges (fern noise) and
  900 instanced hoar-frost needles along the plate's edges; lit by the worker's torch (a spotlight that follows the worker's hand).
- **The sky** (`lib/sky.js`): a camera-following dome with stars on a polar grid round the celestial pole (78.5° up at
  Vostok), a Milky Way, a ray-marched aurora (periodic in the film's phase), and a twilight term for the time-lapse.
  Star trails are implemented (uTrail) but switched off: at preview size they read as falling snow.
- **The ice cut-away** (`lib/cut.js`): shaders must use positions relative to the set (`uOrigin`): the set sits 3 km
  below the origin and world heights shaded the whole slab as "bottom ice" (a bug met and fixed).
- **Particles**: with additive blending write `gl_FragColor = vec4(rgb, a)`, not `vec4(rgb * a, a)`: three.js
  multiplies by alpha again, which made the ice cloud almost invisible (a bug met and fixed).
- **Loop:** the thermometer camera, reading and frost are functions of `tau(t)`; the finale's camera lands on the
  frame-0 camera (same 30° lens: a 36° lens there made the seam 21 levels); the polar wind bed runs past the end and
  wraps; the music is whole 4-bar phrases with the beat only in "life" and a hush under the lake.
- **Sound** (`tools/sfx.py`): new synth effects `fall` (the column), `groan` (deep ice), `underwater`, `flash`
  (boiling water to ice), `bed_polar` (plateau wind). **Music** (`tools/music.py`): D minor (Dm9 - Bbmaj7 - Gm9 -
  Asus4), icy FM bells, pad, sub, piano motif.

## Files

| Path | What |
|---|---|
| `scenes/3d/Vostok.js` | the timeline: sets, shots, cameras, overlays, DOF, motion-blur ranges |
| `scenes/3d/lib/station.js` | the station (main building, huts, masts, tractor, floodlights, screen) and the thermometer |
| `scenes/3d/lib/sky.js` | polar night sky: stars, Milky Way, aurora, twilight |
| `scenes/3d/lib/snow.js` | snow field with sastrugi, glitter, thermal glow; drifting ice crystals |
| `scenes/3d/lib/life.js` | the polar worker (rig, torch and throw poses), ice cloud, steam, fuel drum and goo, snapping pipe |
| `scenes/3d/lib/map.js` | Antarctica relief, pin, route, height bar, air streams |
| `scenes/3d/lib/cut.js` | ice-sheet section, lake, rock, comparison cubes |
| `tools/antmap.py` | south-polar map texture and a height proxy from world-atlas land-50m |

## Measurements

- 4111 frames, 68.517 s, 1080x1920 at 60 fps; 66 MB (captioned), 66 MB (clean).
- Loudness -13.9 LUFS integrated, true peak -3.8 dBTP after AAC; linear loudnorm. Stems: voice -22.3 LUFS, SFX 8 LU
  under the voice and ducked 5 dB, music 12 LU under and ducked 6 dB.
- SRT text equals `narration.py` (195 words).
- Loop seam (frame 4110 -> 0): mean difference 3.1 levels (an ordinary frame step in the hook: 1.7).
- Render: 3 workers at ss=1.5. The hook worker (motion blur + depth of field) ran at 0.13-0.16 frames/s against
  0.3-0.4 for the others, so frames 700-1370 were re-split onto two extra `range` processes once two workers finished
  (segments joined with concat; joins 699/700, 999/1000, 1369/1370 differ by 0.5-1.0 levels). About 1 h 45 min in all.
  Lesson: give the hook worker a shorter range (the blur and DOF frames are 3-4x slower).
- After the first assemble, frames 1610-1720 and 3340-3545 were re-rendered and spliced (trim + concat, crf 12):
  the "POLAR NIGHT" and "LAKE VOSTOK" titles were a little too wide and the Lake Ontario label clipped the frame edge.
- Not checked by ear: the sound is checked by measurement only.
