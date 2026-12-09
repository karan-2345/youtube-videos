# HANDOFF: "If termites were our size..." (the termite Short)

## Status

Delivered 2026-12-09 (measurements below). Finals in `renders/final/`: `termite_short.mp4` (captioned),
`termite_short_clean.mp4`, `cover.png`, `upload.md`, `captions/termite_short.srt`.

The user's idea card: "The 6-Ton Home Built Without Tools" (termite mounds: air conditioning, fungus gardens, no
blueprint, how do they coordinate?). Their priorities: a hook that stops the scroll in the first 2-3 seconds, strong
storytelling after it, top-quality animation, and prompts that make people comment, like and share.
Voice: Kokoro `af_heart`, speed 0.95.

## Measurements (final)

- `termite_short.mp4`: 4229 frames at 60 fps, 70.48 s, 1080 x 1920, 94.8 MB (crf 18 capped at 10.5 Mbit/s; uncapped it
  was 154 MB, too big for git); `_clean` 94.8 MB.
- Loudness: -13.9 LUFS integrated, true peak -2.1 dBFS, LRA 2.0 LU (voice -22.4, SFX 8 LU under, music 12 LU under and
  ducked; drums from the build to the outro, a music hush on "guess in the comments").
- Captions: SRT text equals the script word for word (203 words).
- Loop seam (exact last frame vs frame 0): 2.60 levels mean difference, against 2.19 for an ordinary step (0 -> 1).
- Full render: 3 workers at ss 1.5, 6009 s wall (0.70 frames/s; the middle segment with the nest comb and the city was
  the slowest, about 0.26 frames/s).

## Script (`config/narration.py`, 203 words, 70.5 s)

| Beat | What happens on screen |
|---|---|
| hook | Frame 0: a macro of a blind worker on the very tip of the mound, pressing a wet pellet ("IF TERMITES WERE / OUR SIZE…"); the camera rockets back to the whole 6 m cathedral mound at golden hour; a Burj Khalifa at termite scale rises beside it ("≈ 2 KM TALL", "TALLEST SKYSCRAPER · 828 m"); face to face with the worker ("BLIND", "WORKERS HAVE NO EYES"); a cyan blueprint of the mound burns away ("NO PLAN", "NO BOSS", struck through). |
| build | Termite scale: the worker carries her pellet to a glistening pile and drops it ("FRESH MUD = BUILD HERE"); time-lapse: piles grow into pillars that lean together into arches ("PILES › PILLARS › ARCHES"). |
| lung | A glowing knife line cuts the mound open from the top down: chimney, conduits under the skin, a maze of galleries, the nest below; the tunnels glow in and out like a breath ("IT BREATHES"); day: warm air rises in the walls; night falls (stars) and the flow reverses; violet stale air leaves through the walls ("STALE AIR OUT"). |
| farm | Under the mound: a sponge-like fungus comb with white nodules ("FUNGUS FARM"); workers carry dry grass in from a tunnel ("DRY GRASS", "TOO TOUGH TO EAT"); the grass pile turns white with fungus and nodules grow; a timeline: termite farms ≈ 31 million years against humans 0.3 million. |
| copy | Harare at dusk; a cyan mound outline beside an Eastgate-like office block ("COPIED THE MOUND", "EASTGATE CENTRE · OPENED 1996"); night: cool air drawn in low down (blue), warm air out of the roof chimneys (amber); "AIR CONDITIONING" struck through. |
| guess | Namaqualand from the air, dotted with old mounds ("HOW OLD CAN A MOUND GET?", a comment bubble, "GUESS IN THE COMMENTS"); a beat of silence in the music; the camera drops to one mound as a counter rolls up to "34,000 YEARS OLD"; then woolly mammoths in blowing snow ("ICE AGE", "WHEN MAMMOTHS ROAMED"). |
| end | Back on the savanna: a heart ("TAP LIKE", "FOR THESE TINY ENGINEERS"), a paper plane ("SEND THIS", "TO SOMEONE WHO THINKS / HUMANS ARE THE BEST BUILDERS"); the camera pushes back into the tip, into frame 0. The last line ends on "because", which runs into the hook. |

## Decisions

- **Engagement:** a question with a held answer (the guess beat, with a music hush and a rolling counter), a like
  prompt tied to the subject ("for these tiny engineers") and a share prompt aimed at a person ("someone who thinks
  humans are the best builders"); the pinned comment asks for their guess.
- **Facts** (`config/facts.py`, `facts.md`, ALL PASS). Web pages could not be fetched from this environment; facts come
  from search summaries quoting them. Simplified: the 2 km scaling; King et al. 2015 measured Odontotermes mounds in
  India; termites digest some grass themselves; some Eastgate tenants added air conditioning; 34,000 years is the
  carbonate date (organic carbon 13,000-19,000). Not used from the idea card: "6-ton" and "solar orientation" (the
  compass termites of Australia are a different story).
- **Sets** (all near the origin, one visible at a time): `lib/savanna.js` (sky with a night mode, terrain, 52,000
  grass blades, acacias, dust), `lib/mound.js` (star-shaped radius function with spires, pellet relief down to the
  millimetre, the cut face shader with chimney/conduits/maze/nest, air-flow particles, the blueprint), `lib/termite.js`
  (a worker built in millimetres: tripod gait, antennae, mandibles, setae, translucent abdomen; mud pellets),
  `lib/site.js` (the arches), `lib/nest.js` (a gyroid fungus comb meshed with surface nets, nodules, straw),
  `lib/city.js`, `lib/karoo.js` (heuweltjie grid shared by JS heights and GLSL colours), `lib/steppe.js` (surface-nets
  mammoths with a vertex-shader walk), `lib/tower.js` (the Burj at termite scale).
- **Runtime:** a depth-of-field pass (48-tap gather, depth-aware so the background never bleeds over a sharp subject),
  switched on by the scene's `look().dof`; macro shots get a shallow focus automatically.
- **Loop:** the outro uses the hook camera at negative time (`tau`), the tower sinks again before the end, and every
  periodic motion uses whole multiples of 2π/D. Seam (still at 70.46 s vs 0): 3.1 levels.

## Fixed after the preview (every 4th frame, reviewed on contact sheets)

- Hook: the "IF TERMITES WERE OUR SIZE..." text stayed up only to 2.0 s and the camera stopped dead from 2.2 to 3 s:
  the text now holds until "2 KM TALL" replaces it, and the slow orbit starts while the pull-out is still easing out.
- The skyscraper stood half off the right edge: moved to (2.05, 0, 1.25), beside the mound at the same depth.
- "NO PLAN / NO BOSS" had red lines through the words (reads as the opposite): now red underlines.
- The strike through "AIR CONDITIONING" was hidden under the text: strikes now live on an svg above the text.
- City: the cyan mound outline was mostly out of frame: it now stands beside the office block (scale 6.2).
- Steppe: the snow read as a lake and the mammoths seemed to wade (they stood at y = 0 on ±1.3 m terrain): new snow
  shader (sastrugi, dry grass tufts, trampled trails with footprints behind each mammoth, low specular), the herd on
  `steppeH`, a higher camera.
- Karoo aerial looked like cells on a slide: red-brown sand under patchy shrub cover, bush clumps that show from the
  air, paler crowns with green rings, less sun and haze.
- Outro: "HUMANS ARE THE BEST BUILDERS" ran edge to edge: 54 px.
- Cover: the 5.4 s frame (the skyscraper beside the mound), "BUILT / BLIND" in the sky right of the spire, inside the
  3:4 crop; `Q=cover=1` hides the overlay.
