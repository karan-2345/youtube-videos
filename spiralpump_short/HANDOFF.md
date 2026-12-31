# Spiral pump Short: handoff

**Hook:** "If you've seen a hundred ram pump videos, this one is for you, because this pump sends water uphill with no motor, no valves and no
bang, just by turning."
68.75 s (4125 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take past six slamming ram pumps towards the wheel (camera, rams, wheel
and water on u = t in the hook, u = t - D at the end). The script's last words, "so it's well worth a look," run into "If you've seen...".

The user asked for a Short on the Wirtz spiral pump that plays on the ram pump trend (`ram_short` had reached 5.4 M views, and viewers were "enjoying
and tired too"), with the ram film's quality. Their pictures: a labelled drawing of a home-built pump (hose spiral on a paddle wheel, scoop, rotary
union with guide discs and waxed twine), and another channel's pixel-art reel whose layout (wheel below, clear pipe up a cliff, tank on top) is used
here, but not its line.

## Story and shots
rams (RAM PUMP VIDEO No. 1 to 100, THIS ONE IS FOR YOU) -> climb -> nomotor, novalve, nobang, turning ->
1. buckets, never (NEVER HIGHER THAN THE WHEEL) -> swap (1746, A PIPE INSTEAD OF BUCKETS), gulp (SOME WATER, THEN SOME AIR), walking
2. push (THE HILL PUSHES BACK), hold (ONLY AS HIGH AS THE LOOP), spill -> wind (ADD MORE LOOPS), pass, stack (THE PUSHES ADD UP)
3. squeeze (THE AIR SHRINKS) -> shrink, spiral
4. spins (THE WHEEL SPINS, THE HILL DOESN'T), wring (IT TWISTS SHUT) -> sleeve, free
-> bubbles, top (HIGHER STILL) -> fills, pays (IT FILLS IT, IT TURNS IT) -> farm, twenty (UP TO 20 METRES) -> look.

## How it works
- **The water in the spiral** (`lib/plugs.js`): plugs of water and pockets of air as a chain of manometers in a turning spiral, solved for any
  number of loops, angle and height of the hill: each plug tilts until its two levels carry its share of the push, air shrinks with
  pressure (3x too much, on purpose, labelled), and a plug pushed over the top of its loop runs back. `node tools/plugcheck.mjs` tests that it repeats
  every turn. Five loops hold 5.3 m, three 4.4 m, one spills.
- **The wheel** (`lib/wheel.js`): `buildCoil` bends the pipe in the vertex shader (any number of loops, grown from outside in) and draws water, menisci,
  crimson air (`uPress`), a running push (`uPulse`) and one pocket alone (`uFocus`) on it; timber wheel, scoop, clips, buckets, bearing on a pier, the
  sleeve cut open with hatched faces, brass guide discs and twine, `clearTube` for the hill pipe with slugs, `buildHose` (a hose that wrings itself).
- **The world** (`lib/world.js`): `ram_short`'s hillside with a cliff, a white tank and a stream that can be cut open (`set.cutOpen(on)`), toned down
  with `dull(k, material)` so that the blue in the pipe is the strongest colour. `lib/field.js`: ridges, wet furrows and cabbages.
- **The rams** are `ram_short`'s machine cloned six times, each on its own phase (`lib/rambeat.js`).
- **Sound**: `paddles()` dips on the wheel's real angle, `glug`/`airgulp` when the mouth goes in and out, `slug` when water reaches the tank, `twist` for the hose. Music: D
  major 6/8, a harp that goes round, one more harp for each loop that is wound on, and three tunes that fit on each other.

## Measurements (final files, 2026-12-31)
- 4125 frames, 68.75 s, 1080 x 1920 at 60 fps; captioned 93.2 MB, clean 92.4 MB. -14.0 LUFS, true peak -3.5 dBTP. `tools/verify.py`: ALL OK.
- Loop seam 3.50 against an ordinary step of 3.48. No black or frozen frames, no jumps that aren't cuts. Flash check: worst 2 % of the picture (limit 25 %).
- Colours: coloured 21 % (limit 30), backdrop 17 % (limit 22), three or more colours 2 % (limit 10).
- Render: about 3 h 20 min with 4 workers, then an hour of redone shots (tank base, blur samples, jets, shadow of the unseen wheel, finer shadow in `gulp`).

## Decisions
- Colours: blue is water, crimson is push. Everything else keeps quiet.
- Hooks not used: "You've seen the ram pump everywhere, so here's the one nobody is showing you..." and "If your feed is full of ram pumps, then meet the pump that
  climbs a hill with no motor, no valves and no bang...".

## Simplified or exaggerated (also in upload.md)
The order of the problems is the logical one, not a record of how Wirtz worked. His name is also spelled Wirz. The pipe is drawn fatter than a real one,
the squeeze of the air is drawn about three times too strong (labelled). A coil of equal loops works too, for lower lifts. "No valves" is right, but the wheel and
the sleeve do move. 20 m is the maker's figure for a commercial pump in a fast river. Every source was read through search summaries, since the pages
couldn't be opened from the session.
