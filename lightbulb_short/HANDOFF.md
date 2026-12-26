# Light bulb Short: handoff

**Hook:** "This light bulb is about to die right on time, because in 1924, the companies that made it agreed to kill it after 1,000 hours."
Length 71.95 s (4,317 frames), 1080 x 1920, 60 fps, loops: the last line ("Yours never got that chance, so") runs into the first, and the last
shot and the hook are one take on one clock (the hour counter races from 0 to 994 and slows into the hook).

The user asked for the dark story of how the bulb makers agreed on 1,000 hours, in detail, "do whatever to make this one stand out", "with
great storytelling, animations and visuals", a more expressive voice, and "try to show the expression on face too".

## The look
Film noir in black, crimson and white. Light bulbs are the only lamps, so whenever one dies, the picture goes dark. The men of the cartel wear
black suits and have glowing bulbs for heads: they light up when they agree and burst when war breaks the club. The crimson **hour
counter** runs through the film (994 to 1,000, then 2,000, 1,600 and 2,500, and 0 to 994 again).

## Story and shots
watch (the counter, the engineer's face behind the glass) -> table (1924, the heads light one by one) -> lean (from above, they agree) -> dies
(1,000) -> home (roses wilt three times, 2,000) -> shop (SOLD TODAY 000) -> grid (63 bulbs, 63 MILLION -> 28 MILLION) -> map (GENEVA, 23
DECEMBER 1924) -> stamp (1,000 HOURS) -> lab (racks from every city) -> toolate (OVER 1,500 HOURS, FINE) -> proud (2,500) -> sooner1 (the boss
lights up behind) -> dial (PLANNED OBSOLESCENCE) -> coil, atoms, thin (the wire wears thin and snaps) -> level (1,800 -> 1,205 HOURS) ->
belt (+85 MILLION) -> compare (COOLER / HOTTER, TRUE) -> private, tar (the quotation, the mire) -> blackout (1939) -> dark (1901) ->
station (1,000,000+ HOURS) -> near, gentle (60 WATTS THEN, 4 WATTS NOW) -> last.

## How it works
- **Expressive voice** (`config/direction.py`, `tools/director.py`, `tools/tts.py`): the Kokoro graph is cut in two, so every word's length and
  pitch can be directed (slower, stressed, quieter, a pause before it) before the sound is made. The word times come out exact, so nothing is estimated.
- **The acting** (`MOOD` and `act()` in `lib/hero.js`): eight moods, each a mix of face muscles (intent, worry, dread, flinch, grief, pride, shock, fear),
  cross-faded on the words and a little stronger on one side. The skin folds with them (`uWr`, `uWr2` in `lib/human.js`: forehead, brow, smile and
  frown lines, eye corners). On "Yours never got that chance" the engineer looks straight at the viewer. `tools/faces.sh out.png t...` lays the faces side by side.
- `lib/bulb.js` bulbs (single and instanced, heat, snap, soot), hour counter; `lib/men.js` + `tools/bust.mjs` suits, gloves, bulb heads (`man()`);
  `lib/hero.js` the desk and the engineer (face from `nostril_short`, `uDress = 2` hides the skin under a collar); `lib/cartel.js`, `lib/life.js`,
  `lib/works.js`, `lib/micro.js`, `lib/late.js` the other sets; `lib/noir.js` wood, lacquer, plaster, snow, type on canvas.
- `tools/map.py` draws the table map centred on Geneva from the `world-atlas` npm package.
- `tools/shots.sh` puts stills from 4 browsers on one sheet; `tools/errs.sh` checks shaders and anchors in every shot; `tools/mixcheck.py` prints the levels in every shot;
  `tools/flash.py` checks that no large area flashes more than three times a second (the time-lapse shows five days, not nine, and the atoms tremble less, because of it).

## Decisions
- Facts were read through search summaries and quotations, because the web pages are blocked in the cloud session. The list of what is
  simplified is in `facts.md` and `renders/final/upload.md`.
- Hooks not used: "The companies that made your light bulbs once paid fines whenever a bulb lasted too long." and "This light bulb has been
  burning since 1901, and the companies that came after it made sure that would never happen again."
- Music: C minor at 120 beats a minute, so the clock ticks in time (upright bass, vibraphone, brushes, low brass; felt piano from 1901 on). The band
  stops whenever a bulb dies.

## Measurements (final, 2026-12-25)
4,317 frames, 71.95 s, 60 fps; −14.0 LUFS, peak −3.3 dBFS; subtitles equal the script (218 words); captioned file 63 MB; no frozen or broken frames
(nearly black for half a second at 60.7 s, on purpose, after the war puts the last bulb out); loop seam 0.57 against an ordinary step of 0.57;
at most 5 % of the picture flashes more than three times in a second (the limit is 25 %). The sound was checked by measurement only.
