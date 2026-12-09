# HANDOFF: "If termites were our size..." (the termite Short)

## Status

In progress (2026-12-09): script, facts (ALL PASS), voice, all ten shots, sound and music are done; the full render,
assemble, cover and checks come next. Measurements go here when the final is made.

The user's idea card: "The 6-Ton Home Built Without Tools" (termite mounds: air conditioning, fungus gardens, no
blueprint, how do they coordinate?). Their priorities: a hook that stops the scroll in the first 2-3 seconds, strong
storytelling after it, top-quality animation, and prompts that make people comment, like and share.
Voice: Kokoro `af_heart`, speed 0.95.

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
