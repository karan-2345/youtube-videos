# HANDOFF: "The Sydney Opera House roof nobody could build" (the Opera House Short)

## Status

Delivered 2026-12-05. Final: `renders/final/opera_short.mp4`, 1080 x 1920, 60 fps, 4,235 frames, 70.58 s;
master -13.9 LUFS, true peak -1.9 dBTP, LRA 2.4 LU; the SRT equals the script (197 words); loop seam (last frame
-> frame 0) 3.69 levels against an ordinary frame step of 2.89.

The user gave the topic and the hook (used word for word), the surprise (every shell cut from one sphere, like
peeling an orange), the ending (the architect quit and never saw it finished) and the 3D idea (the sails slicing out
of one glowing sphere). They asked for 100% on the first 2-3 seconds, top-quality animation and colour, a script that
follows the hook as a story, and prompts to like, comment and share. Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 197 words, 70.6 s)

| Beat | What happens on screen |
|---|---|
| hook | Golden hour on the harbour: the Opera House roof hangs in the air above its podium, every shell slowly bobbing, while the camera orbits in (title "THE ROOF / NOBODY COULD BUILD" at frame 0). "THE PLAN: 4 YEARS, $7 MILLION" flips to "REALITY: 14 YEARS" (red, on "fourteen") and the cost rolls up to $102 MILLION; a low shot from the water; a wide shot of the harbour and city with a ferry: "THE ROOF / NO ONE KNEW HOW", a leader pointing at the floating roof. |
| sketch | 1957: Utzon at a drafting table under a lamp ("ARCHITECT · AGE 38 · DENMARK", "JØRN UTZON"); a close-up of the paper: the sails drawn in ink as he says them, a "1ST PRIZE" stamp on "won"; 1959: the bare podium under construction with cranes, ghost sails wobbling over it ("BUILDING STARTS", "ROOF: NO PLAN YET"), falling on "hold them up". |
| fail | A blueprint world: a wireframe sail, "EVERY CURVE DIFFERENT", a giant mould of props growing under it ("EACH SAIL = ITS OWN GIANT MOULD"); the camera rises over a field of trial shapes counting 1 to 12 ("SHAPES TRIED"), each crossed out ("ALL FAILED"). |
| sphere | Dusk: a glowing glass sphere rises over the harbour ("ILLUSTRATION"); every shell's outline is drawn on it in light; on "cut" the shells burst out white-hot ("ONE SPHERE", "150 m ACROSS"); the sphere turns into an orange, the holes show the fruit ("LIKE ORANGE PEEL"). |
| build | The pieces fly down onto the podium, largest first, and land as the roof ("THE SAME CURVE / EVERY SHELL, EVERY RIB"); the tiles slide off and the repeating rib segments glow ("REPEATING PIECES"); the casting yard: rows of identical segments, a tower crane lifts one ("CAST ON THE GROUND", "LIFTED INTO PLACE"); the tiles sweep across the shells while a counter runs to 1,056,006. |
| quit | Utzon's office: invoices pile up while the year flips 1959 → 1966 ("THE BILLS KEEP GROWING"); a letter from the Minister for Public Works ("NEW GOVERNMENT"), stamped "PAYMENT STOPPED"; Utzon walks down the podium steps under the unfinished shells ("UTZON QUITS", "LEFT AUSTRALIA · 1966"); night, the finished Opera House lit up ("OPENED 1973", "UTZON NEVER SAW IT", "HE DIED IN 2008, NEVER HAVING COME BACK"). |
| finale | Golden hour orbit: "WORTH IT? 14 YEARS · $102 MILLION", pills "♥ LIKE", "💬 YES OR NO?", "➤ SEND TO A FRIEND" on their words; on "noticed the sphere" the ghost sphere glows round the building; the roof lifts off again and the camera flies into the hook's path (loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): estimate A$7 million and four years (1957), work began
  2 March 1959, opened 20 October 1973, A$102 million; Utzon (38, Denmark) won on 29 January 1957 with freehand
  sketches; Arup's 12 trial schemes; the spherical solution (1961-62), radius 75.2 m; 2,400 precast ribs, 1,056,006
  tiles; the Askin government (1965), Davis Hughes stopped payments, Utzon resigned 28 February 1966, left
  28 April 1966, never returned, died 2008. Web pages could not be fetched from this environment; the facts come from
  search summaries quoting them (noted in `facts.py`).
- **Simplified (said in the delivery and the description):** "nobody on Earth knew" (no buildable shape until
  1961-62); fourteen years is 1959-1973 (sixteen from 1957); both money figures are Australian dollars; "each sail
  needed its own giant mould" is storytelling for "nothing could be repeated or precast"; the orange is a comparison
  (the Opera House calls the orange story a popular myth); "quit": he resigned after payments were stopped and said he
  was forced out; the floating roof, the glowing sphere and the orange are illustrations ("ILLUSTRATION" tag on
  screen); the building is a hand-made model, not a survey; the minister's letter is an illustrative prop.
- **Geometry** (`lib/opera.js`, `lib/sphere.js`): every shell half is a spherical triangle of radius 75.2 m, so each
  half's group origin is its sphere centre. On the big sphere a half's pose is `SC + dir*off`, `Qs*q_i`
  (`layoutPatches` packs every half on one sphere without overlaps, the side facing the camera first); the "ghost
  sphere" of the finale is drawn round a half in place with `quat = half.quaternion * q_i^-1`.
- **Sets:** the harbour at y >= 0 (podium, city, bridge, Gerstner sea, boats, cranes, the casting yard); the desk and
  the office at (0, -1000, 0); the blueprint world at (0, -2000, 0). Shots `site`/`yard`/`tiling` use eras '59'/'65'.
- **Loop:** `tau(t) = t < D/2 ? t : t - D` drives the sea, the sky, the boats and the roof's bob; the hook camera is
  an orbit that is linear in `tau`, so the finale's orbit blends into it at negative time and lands on frame 0; the
  finale lifts the roof back into the air. The music is 24 bars of D - A/C# - Bm - G (whole bars over the video), the
  reverb and effect tails wrap onto the start.
- **Sound:** 134 synthesized cues on the words (pops on the numbers, a stamp on "fourteen", a burst on "cut", the
  peel, crane motors, tile clicks, applause at the opening); music: a felt piano arpeggio and strings, a choir only
  under the sphere, timpani under the twelve failures and the build, quieter while Utzon leaves.
- **Render:** `Q="ss=1.25" node tools/capture.js render --workers 3` (supersampling 1.25, 4 motion-blur sub-frames
  in the fast shots and 3 elsewhere); 4,235 frames in 5,261 s (88 min, 0.80 frames/s over the 3 workers); assemble about 8 min.

## Files

| Path | What |
|---|---|
| `scenes/3d/Opera.js` | the timeline: looks, eras, cameras, overlays, the sphere sequence, the loop |
| `scenes/3d/lib/opera.js` | the Opera House: podium and steps, 10 shells as tiled spherical triangles (chevron tiles, ribs, segment joints that glow), glass walls, hall cores, night lights |
| `scenes/3d/lib/sphere.js` | `layoutPatches` (every half on one sphere) and the glowing sphere / orange shader, the fruit |
| `scenes/3d/lib/construct.js` | tower cranes, precast rib segments, the casting yard |
| `scenes/3d/lib/city.js` | Sydney: CBD towers (day glass, night windows), the Harbour Bridge, the Botanic Garden, ferries |
| `scenes/3d/lib/ocean.js` | sky + Gerstner harbour water with reflections (reused from `ice_short`) |
| `scenes/3d/lib/studio.js` | the drafting table, the sketch drawn in ink, stamps, invoices, the minister's letter |
| `scenes/3d/lib/figures.js` | Utzon (from `ice_short`'s figurines) |
| `tools/sfx.py`, `tools/music.py` | the effects cue sheet; the piano/strings/choir bed |
| `renders/final/` | `opera_short.mp4` (captioned), `_clean`, `_silent`, `.srt`, `cover.png`, `upload.md` |
