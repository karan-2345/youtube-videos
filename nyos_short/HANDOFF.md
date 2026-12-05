# HANDOFF: "The lake that let out a deadly cloud overnight" (the Lake Nyos Short)

## Status

**Rendered and delivered 2026-12-05.** Measurements of the final are in the "Checks" section below. The user hasn't
said yet whether it's uploaded.

The user picked idea 2 ("The lake that let out a deadly cloud overnight, Lake Nyos, 1986") and gave the hook, used
word for word. They asked for 100% on the first 2-3 seconds (skip rate), strong storytelling, top animation, and
something that makes people comment, like and share. Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 209 words, 69.65 s)

| Beat | What happens on screen |
|---|---|
| hook | Frame 0: a low camera glides over a moonlit crater lake, the moon in the notch of the crater rim, the lake already fizzing (bubbles popping everywhere, bigger ones bursting near the camera) under the title "THIS LAKE KILLED / 1,746 PEOPLE / IN ONE NIGHT". A deep hit on frame 0. On "let out" (3.7 s) the lake erupts: a column of water and foam, the gas billowing out (shown as a pale blue fog, "CO₂ GAS · NO COLOUR · NO SMELL · SHOWN HERE AS FOG"); the camera rises as the cloud spreads and pours out through the notch ("1.5× HEAVIER THAN AIR"), down the valley as a river of fog, and onto a lantern-lit village; the camera is swallowed by the layer on "slept". |
| toll | Morning over the village on its slope, silent ("1,746 PEOPLE DEAD AND 3,500 FARM ANIMALS"); a dolly past the houses, all standing ("NOTHING BURNED", "NOTHING BROKEN"); the valley with the gas layer drawn in cyan ("A LAYER OF CO₂ ABOUT 50 M DEEP"). |
| gas | A museum cut-away of the crater (NOT TO SCALE): magma glowing deep below, CO₂ bubbling up cracks ("CO₂ FROM THE MAGMA", "MAGMA"); the deep water fills with fine cyan points ("THE DEEP WATER FILLS UP WITH GAS"); arrows press down ("208 M OF WATER PRESSING DOWN"); a soda bottle beside it with the same cyan points ("SEALED"). |
| stir | The deep water swirls; rocks tumble from the rim with a splash ("ROCKFALL?"); cold rain falls, cold water sinks in fingers ("COLD RAIN?"); a red "?"; the comment card "WHAT SET IT OFF? 1 ROCKFALL 2 COLD RAIN 3 SOMETHING ELSE · COMMENT YOUR GUESS". |
| burst | A column of deep water rises, its bubbles growing; the whole lake fizzes white and erupts; the bottle is shaken and its cap flies off in a spray of foam; then the real lake at night: the 100 m fountain with a ghost 30-storey building beside it ("100 M ≈ 30 STOREYS"). |
| pipes | Daylight: the degassing raft and its fountain; the cut-away: a pipe reaches down to the deep water, the fizzy water streams up it; the fountain close up ("NO PUMP · THE GAS LIFTS THE WATER"); the cut-away, the gas points thinning ("SINCE 2001 · A LITTLE GAS AT A TIME"). |
| kivu | A night Earth: an arc from Nyos to Lake Kivu ("NYOS", "LAKE KIVU"); Lake Nyos drawn to scale on Kivu ("LAKE NYOS · SAME SCALE"), the camera zooms out until it is a dot ("MORE THAN 1,000× BIGGER"); Kivu's deep water glows cyan ("THE SAME GAS · DISSOLVED IN ITS DEEP WATER"); thousands of shore lights come on ("2.5 MILLION PEOPLE LIVE AROUND IT"); a dive to the shore at Goma under Nyiragongo's glow: "WOULD YOU SLEEP HERE? YES OR NO · TELL ME IN THE COMMENTS"; a cut back to the Nyos lake, which runs into frame 0 (the loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS, every on-screen number included). Web pages could not be
  fetched from the cloud session; facts come from search summaries quoting the sources (said so in facts.py).
- **Simplified (told to the user):** "nobody could see or smell" (CO₂ has neither, but some survivors reported a
  rotten-egg or gunpowder smell); "while the villages slept" (about 9:30 p.m.); the gas is shown as fog; the terrain
  and villages are generic; the cut-away is not to scale (depth ×3, magma brought close); "a thousand times bigger"
  (about 1,700× by area); the Kivu outline is hand-drawn and simplified; the Kivu question is not a forecast.
- **Engagement:** the comment card at "tell me your guess in the comments" (numbered options, easy to answer with
  one digit); the closing "WOULD YOU SLEEP HERE? YES OR NO" card; the pinned comment asks both and offers a part 2 on
  Kivu; the hook title gives the shocking number in frame 0.
- **Loop:** the hook's clock is `T = t` in the first half and `t - D` in the second; the cut list ends with a second
  `lake` shot (from the end of the Kivu beat), so the last 0.9 s are the hook's own glide, and the title fades back in.
  Seam (last frame -> frame 0) 9.1 levels vs 8.6 for an ordinary frame step (the glitter moves a lot). The crickets,
  lapping, fizz and rumble beds start in that last shot and wrap round onto the start; a deep hit lands on frame 0.
- **Sound:** night crickets and frogs that stop dead when the gas reaches the village; near silence at dawn with a
  boom and a heartbeat on "1,746"; the eruption roars; magma simmer, bubbles, glass clink, cap pop in the diorama;
  rain, stones, splash; a jet of water and birds by day; whooshes and a shimmer of lights at Kivu. Music: C minor,
  Cm-Ab-Eb-Bb, 20 bars, drone + pad + music-box motif + low plucks; deep drums from "stirred" to "pipes"; hushed at
  dawn.

## Files

| Path | What |
|---|---|
| `scenes/3d/Nyos.js` | the timeline: sets (nyos, dio, earth, kivu), looks (night, dawn, day), cameras, overlays |
| `scenes/3d/lib/land.js` | the crater and the valleys (height field, notch, gorge), terrain shader, trees, palms, bushes, grass tufts |
| `scenes/3d/lib/water.js` | the lake: planar mirror, moon glitter, bubbles (domes then rings), the fizz field, churn, red water, foam |
| `scenes/3d/lib/fog.js` | the gas: a field of the path distance from the lake down the valleys (Dijkstra), shells + puffs that fill it |
| `scenes/3d/lib/eruption.js` | the column, spray and gas of the eruption; the degassing jet; the raft |
| `scenes/3d/lib/village.js` | mud-brick houses (thatch, round, zinc), lit windows, cattle standing or lying |
| `scenes/3d/lib/sky.js` | night / dawn / day sky: stars, Milky Way, moon with maria, sun, clouds |
| `scenes/3d/lib/dio.js` | the cut-away diorama: rock face (strata, vent, cracks, magma), water face (fizz points, arrows, bubbles), bottle |
| `scenes/3d/lib/kivu.js` | the night Earth (land-50m texture, city lights, atmosphere, arc); Lake Kivu (outline SDF, terrain, Nyiragongo, lights) |
| `tools/sfx.py`, `tools/music.py` | the effects and the music bed |
| `tools/landmap.py` | `python3 -m tools.landmap` makes `assets/land.png` (gitignored, 6.6 MB) from `assets/land-50m.json` |

## Checks

Measured on the captioned final `renders/final/nyos_short.mp4` (83 MB):

- 4,179 frames, 69.65 s, 1080 x 1920, 60 fps.
- Loudness (ebur128): -14.0 LUFS integrated, LRA 1.8 LU, true peak -2.1 dBTP.
- Captions: the SRT text equals `config/narration.py` word for word (209 words, 18 cues).
- Loop: last frame -> frame 0 differs by 9.3 levels, an ordinary step (frame 0 -> 1) by 8.2.
- Shader errors: none at 0.5, 26, 53, 61 and 64 s (one time in each set).
- Contact sheets of the whole film and of the hook (every 15th frame of the first 5 s), and a sweep of the caption
  band (y 1080-1640, every 30th frame). The sweep found two labels in the cut-away that collided ("MAGMA" on "CO₂ FROM
  THE MAGMA"; "THE DEEP WATER FILLS UP WITH GAS" in the caption band): both moved, frames 1587-1872 re-rendered.
- Audio is checked by measurement only (nobody listened).

How the render was put together (the hook's first worker ran at 0.12 frames/s, the others at 0.4-0.8): extra `range`
workers took frames 500-600, 600-800 and 800-1393 as cores came free, the slow worker was stopped at frame 500 (killing
its node process lets its ffmpeg close the file cleanly), and the parts were joined with ffmpeg trim + concat at
crf 12, with the label fixes spliced in the same way. Every join was measured: the step across it is within 0.15 levels
of the steps beside it. The finals are encoded at CRF 19 (`CRF` in `tools/assemble.py`): at 18 the glitter and grain
made them 105.7 MB, over GitHub's 100 MiB file limit.
