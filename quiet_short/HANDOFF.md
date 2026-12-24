# The world's quietest room: handoff

**Hook (the user's, word for word):** "It's so quiet that you can hear your heartbeat and even internal body sounds."
Length 69.9 s, 1080 x 1920, 60 fps, loops: the man sits down, the lamp goes off, and in the dark he turns into the glass
figure of frame 0 ("...and listen, because" -> "It's so quiet...").

## Story and shots
hook (a glass body in the dark; every heartbeat sends out a shell of light that shows the wedges for a moment) -> room
(lamp on; MINNEAPOLIS, USA; the level sinks past WHISPER and FAINTEST SOUND YOU CAN HEAR to -24.9 DECIBELS) -> echo (a
normal room; each step's ring comes back from the walls, SOUND SLOWED DOWN) -> grow (FIBERGLASS WEDGES burst out of the
plaster, the floor slides apart) -> slit (ONE SOUND WAVE bounces between two wedges) -> fiber (glass threads warm up,
HEAT) -> float (SPRINGS, CONCRETE 30 CM THICK, the city's NOISE STAYS OUT) -> body (HEART, LUNGS, STOMACH, JOINTS) -> head
(BRAIN VOLUME knob) -> four (3 OUT OF 4 heard sounds that weren't there, 4 MINUTES) -> myth (45 MINUTES struck out, 3
HOURS) -> end.

## Decisions
- One heartbeat runs through the film: 66 beats in 69.9 s (`heart_clock()` in `tools/export.py`), placed so that a beat
  lands on "heartbeat". The light shells, the heart, the sound and the music (22 bars of 3 beats) all read it.
- Sound is drawn as light because the subject can't be seen: expanding shells (`SH`, `shellAt()`), mirror-image rings in
  the echo room, and a real 2D wave simulation (FDTD, absorbing walls) between two wedges in `slit.js`.
- Colours: ivory, plaster, browns; the only red is the heart and the line through the myth. Type is Gelasio Bold. No
  Inter, indigo, cyan or yellow, at the user's request.
- People are new (`person.js`): one skinned body with separate garment meshes and hero heads; the reporter has a woman's
  own face. Nobody is a likeness: the reporter is not named.
- The last shot turns the man into the glass figure by dissolving two whole pictures (`dissolve`, `select` in
  `Quiet.js`), with the heart's glow coming through the sweater first.
- After the first full render, `tools/pops.py` showed a pop in that dissolve and a shudder in the sound wave, so the
  wave shot (frames 1417-1772), the reporter's shot (3453-3884) and the whole last shot (3885-4193) were rendered again after fixes in
  `slit.js`, `organs.js`, `person.js` and `head.js`. The other shots come from the first render, so a full render today
  would differ from it in tiny ways (smoother wool, cleaner elbows, the paths of the stomach bubbles).
- In the quiet moments the effects track is really silent, and only a thin pad is left of the music.

## Simplified or disputed (also in upload.md and the delivery message)
Sound made visible and slowed down; the see-through body is an illustration and not everyone hears every sound; the room
and building are drawn from descriptions, not plans; the heat is far too small to feel; the brain turning up its own
volume is debated ("seems to"); the four-minute experiment was in another anechoic room; the record is Guinness's.
Every source was read through search summaries, since the pages could not be opened from the cloud session.

## Tools worth knowing
`?cam=px,py,pz,tx,ty,tz,fov` on the scene (via `Q=`) looks at any moment from close up.

## Measurements (2026-12-23)
- 4194 frames, 69.90 s, 1080 x 1920 at 60 fps. Captioned final 87.4 MB, clean 86.7 MB (both crf 21; 137 MB at crf 18).
- Captioned final: -14.0 LUFS integrated, true peak -3.7 dBTP. Stems before the mix: voice -22.3, effects -27.1, music -18.8 LUFS.
- Captions: 208 words, identical to the script. `facts.md`: ALL PASS (12 claims). `shaderErrors()` empty in every shot.
- Loop, last frame to frame 0 in `scene.mp4`: 4.0 levels outside the title (an ordinary step is 2.7); the title is on
  screen from frame 0, so it appears at the loop, as a cut would.
- `tools/pops.py`: only cuts, changing digits and titles, moving light and the growing wedges are left.
- Render: about 90 min for the 24 chunks at ss=1.5 on 4 cores, then about 30 min for the three shots rendered again.
- The sound was checked by measurement only; nobody has listened to it.
