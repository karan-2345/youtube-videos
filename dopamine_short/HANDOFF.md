# Dopamine and time Short: handoff

**Hook:** "Imagine a switch inside your head: flick it up and time flies, flick it down and time almost stops."
72.88 s (4373 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (clock u = t in the hook, u = t - D at the end; the lid of the head opens in between).

The user asked for "chemical that controls sense of time", a story, a shocking hook in the style of "imagine you feel time pass slow or fast just by smelling this", faces at the
level of the nose and pilot films, a solid brain, and only if the facts hold. They do for dopamine; nothing supports a smell, so the film doesn't claim one.

## Story and shots
hook, flies, down, stops (the switch, and what it does to an ordinary coffee) -> mouse (DONE IN MICE), molecule (DOPAMINE) -> eye, ear, noorgan (NO ORGAN FOR TIME), brain ->
wait (ONE MINUTE), laugh (THE SAME MINUTE) -> inside, patches (SUBSTANTIA NIGRA) -> cell, tree (CONNECTIONS 1,000,000+) -> box, choose (SHORT, LONG) -> fibre (CELLS THAT OBEY LIGHT),
flash (SWITCHED ON), gapS (FEELS SHORTER) -> quiet (SILENCED), gapL (FEELS LONGER) -> theatre (AWAKE DURING BRAIN SURGERY), surge -> cake, evening -> smile, last.

Film convention: blue = switched on, dopamine, time flies; crimson = silenced, time drags. Nothing else is blue or crimson (but two candles and the cherries).

## How it works
- **People** (`tools/people.py`, `human.py`, `hair.py`, `crew.py`): two invented faces from the MakeHuman base. `PERSON=woman python3 -m tools.human` (60-100 s, up to 8 GB: never two at once),
  then `PERSON=woman python3 -m tools.crew`. `lib/people.js` has the moods. The old patient is the man with `age_patient: 1`.
- **Brain** (`tools/brain.py`, `lib/brain.js`): OpenNeuro ds002179 (CC0), a 100-micron MRI of a donated brain. Surface mesh, a 3D texture for the sinking cut, a sharp axial slice at
  y = -1.15 cm. The scan has no colour: grey and white matter get natural colours, and the black substance is drawn darker than it is.
- **Cells** (`tools/neuron.py`, `lib/cells.js`), **mouse** (`tools/mouse.py`, `lib/mouse.js`), **coffee** (`tools/splash.py`), **rail** (`lib/rail.js`: a rigid bar for the real gap, a spring for the felt one),
  **theatre** (`lib/theatre.js`), **tables and waiting room** (`lib/table.js`), **her kitchen, the open head and the switch** (`lib/home.js`).
- **Sound**: `tools/music.py` keeps one pulse and changes only how many notes are in it with felt time. `tools/sfx.py`: `LIFT` brings the quiet shots up.

## Decisions
- The story of Oliver Sacks' slow patients was dropped: he is the only witness, and he admitted inventing details.
- "Moments with a quick surge ... seemed shorter": a link in a handful of patients, so the script never says "made". "Which may be why" for the evenings.
- Hooks not used: "Your brain has no clock, so one chemical is deciding how long this video feels." and "Imagine if a flash of light could make time fly."
- BETTER THAN EXPECTED was taken off the cake shot: it covered her face, and the captions say it.

## Simplified or exaggerated (also in upload.md)
The switch is an image and its place in the head is schematic; "almost stops" exaggerates; "seemed" for mice means how they chose; drug studies often point the other way; the million is an estimate;
the colours of the light are simplified (on screen: COLOURS SIMPLIFIED). The Science paper of 2016 was read
through its abstract and press coverage, the Brain paper of 2026 in full only as a preprint.

## Measurements
- 4373 frames, 72.88 s. Full render 148 min with 4 workers at ss 1.25; `stops`, `laugh`, `theatre`, `surge` and half of `smile` redone (32 min); titles layer 85 s; assembly 7 min.
- `tools/verify.py` ALL OK: -14.0 LUFS, true peak -2.3 dBTP, 224 of 224 words captioned, captions equal the script, picture step at the loop 1.94 (ordinary 1.82-1.85).
- `tools.scan`: nothing black or frozen; the "jumps" at 4.43 s and 43.2 s are the switch and the light going on. `flash.py` 2 %. `colours.py` 26 / 17 / 0 %: OK.
- `dopamine_short.mp4` 66.5 MB, `dopamine_short_clean.mp4` 64.5 MB (no captions).
- The sound was only measured, never listened to.

## Found in the finished shots and fixed
Dust in front of her face read as spots; a friend's hand beside hers read as a second hand; the weave on the drapes drew rings; focus pulled to the clock broke her hair into dots;
the lid of the head jumped 2 cm in its first frame; one pink frame as the switch turned blue.
