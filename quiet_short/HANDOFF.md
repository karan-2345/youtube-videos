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
- In the quiet moments the effects track is really silent, and only a thin pad is left of the music.

## Simplified or disputed (also in upload.md and the delivery message)
Sound made visible and slowed down; the see-through body is an illustration and not everyone hears every sound; the room
and building are drawn from descriptions, not plans; the heat is far too small to feel; the brain turning up its own
volume is debated ("seems to"); the four-minute experiment was in another anechoic room; the record is Guinness's.
Every source was read through search summaries, since the pages could not be opened from the cloud session.

## Tools worth knowing
`?cam=px,py,pz,tx,ty,tz,fov` on the scene (via `Q=`) looks at any moment from close up.

## Measurements
TODO
