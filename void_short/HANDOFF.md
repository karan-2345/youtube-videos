# HANDOFF: "There's a huge empty space inside the Great Pyramid" (the muon void Short)

## Status

**Delivered 2026-12-13.** Final `renders/final/void_short.mp4`: 1080x1920, 60 fps, 4203 frames, 70.05 s; -14.0 LUFS integrated, true peak -2.1 dBTP in the master / -1.2 dBTP after AAC; SRT text equals `narration.py` (203 words); loop seam (frame 4202 -> 0) mean difference 3.9 levels (an ordinary frame step is 2.2). Full render 3996 s on 3 workers at ss 1.5 (1.05 frames/s), with 3-sample motion blur on the fast camera moves. The user hasn't said yet whether it's uploaded.

The user asked for "a new cut-away Short related to previous topics" and didn't pick from the four ideas offered
(pyramid void, Titanic's watertight rooms, Persian ice dome, Venice on a forest), so the recommended one was made: the
Big Void found with muons (ScanPyramids, 2017), following on from the pyramid Short. The two unused cut-away ideas
are in `IDEAS.md`. Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 203 words, 70.05 s)

| Beat | What happens on screen |
|---|---|
| hook | Blue-hour Giza: Khufu's pyramid cut in half like a museum model (the rooms carved into the cut face, the east half a faint ghost with cyan edges), the hidden space outlined in dashed amber with a "?"; muons rain from the stars ("A HIDDEN SPACE", "NO ONE ALIVE HAS SEEN IT"); the camera tilts up to the sky ("TINY PARTICLES", "FALLING FROM THE SKY") and back down into the stone ("THROUGH SOLID ROCK"). |
| muons | Looking up into a rain of muons ("MUONS"); the camera cranes out: a cosmic ray falls in ("COSMIC RAY"), flashes in the air ("~15 KM UP") and showers down onto the lights of Cairo; a hand held out on the sand, a muon through the palm on "one", "hand" and after "second" ("≈ 1 EVERY SECOND"). |
| xray | Muons stopping in the stone (sparks) and crossing the Grand Gallery in gold ("STONE STOPS SOME", "EMPTY SPACE DOESN'T"); the fan of directions from the Queen's Chamber ("COUNT WHAT GETS THROUGH"); an X-ray sweep shows every room in cyan and the void in gold ("LIKE AN X-RAY"). |
| film | Inside the Queen's Chamber by lamplight, the film packs laid on the floor ("2015", "SPECIAL FILM / NUCLEAR EMULSION"); pull back ("QUEEN'S CHAMBER"); time-lapse, muons hitting the films ("MONTH 1-3"); the film under a microscope filling with dotted tracks ("11,000,000 MUON TRACKS"). |
| found | The fan again, too many lines through the space above the Grand Gallery ("TOO MANY TRACKS"); the KEK and CEA detectors and their fans ("3 TEAMS · 3 DETECTORS"); the void lights up ("2017", "AT LEAST 30 m" dimension line, "SHAPE UNKNOWN"). |
| corridor | The North Face Corridor glows cyan ("A SMALLER CORRIDOR", "ABOUT 9 m LONG"); the north face, its chevron stones ("2023"); the 5 mm probe slides into a joint, a pencil beside it ("CAMERA · 5 mm", "PENCIL · 7 mm"); the corridor through the endoscope's round view; back to the cut ("RIGHT WHERE THE MUONS SAID"). |
| end | Close on the dark void, gold muons crossing it ("NO ONE HAS BEEN INSIDE", "ITS ONLY VISITORS / MUONS"); the camera pulls back along the hook's own path into frame 0, the hook titles returning (loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): Morishima et al., Nature 2017 (the void, at least 30 m, a
  cross-section like the Grand Gallery's; emulsion films in the Queen's Chamber from December 2015, confirmed by KEK
  scintillators and CEA gas detectors); Highlighting Japan 2018 (8 m² of film, about 11 million muons in one
  analysis); Procureur et al., Nat. Commun. 2023 (the North Face Corridor, about 9 m; the 5 mm endoscope through a
  joint of the chevrons); muons made about 15 km up, about one through your hand a second; late-2026 news (no physical
  access to the void yet). Web pages could not be fetched; sources were read through search summaries.
- **Simplified** (also in the delivery message and the description): the void's real shape is unknown (drawn as a box
  with a "?"); muons drawn far fewer and slower than real ones, and in the stone shot far more stop than really do; the
  shower drawn wider; the fans schematic; the camera's joint was found with radar and ultrasound after the muon images;
  the cut-away is a simplified model after the published plans.
- **Look:** the cut face is a shader on one plane that discards the room outlines (`lib/khufu.js`), the rooms are
  inward-facing prisms lit by their own warm "lamps" (emissive, falling off to the back corners) and only dimly by the
  moon and floodlights; the Queen's Chamber gets two real point lights in its own shot. The muons are instanced
  screen-space ribbons (`lib/muons.js`), periodic over the video, split into gold segments where they cross a room.
  The hand is an SDF mesh (`lib/sets.js`), the emulsion a bright-field micrograph of instanced grain tracks.
- **Loop:** the muon rain is periodic over D; the last shot uses the hook's camera at negative time (`tau`), so it
  pulls back into frame 0; the hook titles and the illustration label fade back in before the loop point. The music
  is 24 bars of 4/4 (6 phrases), its lead-in, reverb and echo wrap round; the effects' tails wrap too.
- **Sound:** a synthesized bed in D harmonic minor (drone, string pad, glassy FM plucks with a ping-pong echo, a
  ney-like flute in the middle phrases, a frame drum from "muons" to "where the muons said"); effects include a
  Poisson particle counter (Geiger clicks) whenever muons are on screen, the cosmic ray's falling zap, the air flash,
  an X-ray scan, deep hits on "huge", "2017" and "dark". Audio was checked by measurement only (levels, seam).

## Bugs met (in CLAUDE.md lessons)

- All face materials shared one uniforms object, so the ghost half rendered solid: give every material its own copy
  (`Object.assign({}, U, {...})`).
- Additive streaks were invisible: three.js AdditiveBlending is (SRC_ALPHA, ONE), so the fragment alpha must be 1.
- The hand was placed under a dune (the ground isn't flat 300 m out): place props with `groundH(x, z)`.
- A DOM overlay element added after the text covers it: create backdrops (the microscope ring) first.
- A detail built in front of a stepped face sat 2.6 m inside the chevron blocks: put a probe on the blocks' real front
  faces, not on the ideal face plane.

## Files

| Path | What |
|---|---|
| `scenes/3d/Void.js` | the timeline: sets, shots, cameras, muon systems, overlays, motion-blur spans |
| `scenes/3d/lib/khufu.js` | the cut pyramid: room plans (z, y), `roomAt` / `stoneAt` for the muons, cut-face, face and room shaders |
| `scenes/3d/lib/giza.js` | the night sky, the plateau, Khafre and Menkaure |
| `scenes/3d/lib/muons.js` | `rain()` (muons marched through the stone) and `buildStreaks()` (instanced ribbons, sparks) |
| `scenes/3d/lib/sets.js` | the cosmic-ray shower set, the hand, the films, lamps, detectors, the emulsion, the north face with the chevrons, probe and pencil, the corridor |
| `tools/sfx.py`, `music.py` | effects and the bed |
