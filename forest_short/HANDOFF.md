# HANDOFF: "The forest's secret internet" (the Wood Wide Web Short)

## Status

**Delivered 2026-12-18.** 68.57 s (4114 frames at 60 fps), 1080 x 1920, 207 words. Master -13.9 LUFS integrated,
true peak -3.6 dBTP; SRT text equals the script; loop seam (last frame -> first) 4.56 levels against an ordinary
frame step of 3.90 (4.60 after the crf 19 encode). The full render took about 2 h at ss=1.5 (3 workers, then 6 parallel ranges to rebalance a
slow stretch: the 2,600-instance plot map and the dense web shots). The captioned file came out at 106 MB at
crf 18 (grain and thousands of glowing threads), so `tools/assemble.py` now steps the crf up until each final is
under 95 MB (GitHub refuses files over 100 MB): the captioned final is crf 19, 89.4 MB.

The user sent an idea card ("The Forest's Secret Internet": "Underneath every step you take in a forest, there's a
massive 'internet' made of fungi... the 'Wood Wide Web'. Trees use this hidden network to swap nutrients, send warnings
about pests, and even 'talk' to their neighbors") and asked for the strongest possible hook in the first 2-3 seconds,
storytelling animation and top-quality colour, texture and detail. Mid-way they asked for the walker's legs to look
less flat and more defined (done: shaped cloth legs, see below). Voice: Kokoro `af_heart`, speed 0.95. 207 words,
68.6 s.

## Script (`config/narration.py`) and what happens on screen

| Beat | On screen |
|---|---|
| hook | Frame 0: a hiker's boot coming down in slow motion on the forest floor of an old Douglas-fir forest, cut open below; the glowing fungal network under the floor flares outward from the strike, "THE FOREST'S SECRET INTERNET"; the second step lands on "step"; a pull-back reveal of the trees standing in the network, their roots lighting up on "wired"; a gold pulse ("FOOD") and a red one ("WARNINGS") race through it. |
| threads | Macro under the soil: a fungal thread beside a human hair sliding in ("FUNGAL THREAD", "A HUMAN HAIR"); a teaspoon heaped with forest soil, threads poking out; four threads race out of it across the forest floor while a counter climbs 0 → 450 m ("OF FUNGAL THREAD IN ONE SPOONFUL OF SOIL"). |
| trade | A root tip wrapped in its fungal mantle at micro scale ("A TRADE", "TREE ROOT", "FUNGUS"): blue particles flow in ("FUNGUS → TREE", "WATER", "NUTRIENTS"), gold sugar flows out ("TREE → FUNGUS", "SUGAR"); back in the forest a tree's roots run gold ("UP TO 1/5 OF THE FOOD IT MAKES", five dots, one lit). |
| web | One fungus grows through an x-ray window in the floor and each tree's roots light up as it reaches them ("ONE FUNGUS", "MANY TREES"); the camera cranes up over the whole web ("WOOD WIDE WEB"); from high above, a 30 x 30 m plot ("BRITISH COLUMBIA, CANADA", "30 × 30 M FOREST PLOT"): a scan line sweeps the trunks away and every tree becomes a glowing node of a map; a gold ring on "ONE OLD GIANT"; a gold wave runs out along its links and the nodes turn gold as the counter climbs 0 → 47 ("OTHER TREES WIRED TO IT"). |
| carbon | A paper birch seedling in the forest ("PAPER BIRCH"), a syringe feeds tracer gas into a bag over it, it glows violet ("TRACEABLE CARBON"); the violet runs through the fungal links to the Douglas-fir seedling next door ("→ THE FIR NEXT DOOR", "DOUGLAS-FIR"); a shade cloth drops over the fir and more violet flows ("SHADE", "EVEN MORE CARBON"). |
| warn | A greenhouse: macro through fir needles onto a caterpillar chewing ("CATERPILLARS", "CHEWING A YOUNG FIR"); a cut-open pot with a Douglas-fir and a pine joined by fungus ("LAB EXPERIMENT · SEEDLINGS IN POTS", "DOUGLAS-FIR", "PINE"); a red wave crosses the links ("WARNING") and the pine lights green ("DEFENSES ON"). |
| doubt | Pull back over rows of pots ("SEEN IN SEEDLINGS", "OFTEN IN POTS"); the old forest again, the network flickering into dashes ("STILL DEBATED", "HOW MUCH BIG TREES REALLY SHARE IN THE WILD"). |
| end | Real white fungal threads (mycelium) on the forest floor round a twig ("REAL"); the walker again, the steps slowing into frame 0; the title returns: loop. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS). Sources were read through search summaries only (web pages
  can't be fetched from the cloud session); the simplified list is in `facts.py` and the upload description.
- **Simplified (said in the delivery message, the description and the pinned comment):** "internet" and "wired" are
  metaphors and the glowing pulses are an illustration; the food and warning experiments used seedlings (the warning
  one in greenhouse pots, labelled on screen), and a 2023 review disputes how much this matters in the wild (said in
  the script); "hundreds of metres" is the low end (181-749 m per gram, about 450 m to 3.7 km a spoonful, all fungi);
  "up to a fifth" is the top of a 1-22 % range; plot, counters and threads are not to scale.
- **Hook:** the user's own caption line turned round so "internet" lands at 1.1 s, with a boot strike lighting the
  network at frame 0.35 s (the loop's slow-motion steps carry straight into it).
- **Sets** (all within a few km of the origin): the forest at the origin (13 hero Douglas-firs with root systems, a
  67-tree plot 44 m back, instanced background trunks and needle-spray crowns, floor life, a cut-open soil block);
  macro at (0, -1000, 0) (1 unit = 10 µm); the lab at (0, -100, 0). One light rig re-aimed per set.
- **The walker** (`lib/hiker.js`): SDF-meshed leather boots with laces and eyelets; jeans as shaped cloth tubes
  (calf, kneecap, flare, stacked folds at the hem, folds behind the knee), a knee piece that shares the tubes' uv,
  MeshPhysical denim with sheen, crease normals, fold wear, gold topstitching and a soft backlight rim; a warm bounce
  light on the legs while they're in shot.
- **The plot map:** crowns cut in a capsule from the plot to the camera; the bark shader sweeps trunks away with a
  glowing scan line (`uTCut`), every tree is a glowing node (instanced, per-instance colour) lit when the gold wave
  from the giant reaches it, in step with the counter.
- **Loop:** the walker's clock and the hook camera are continuous over the seam (`tau(t)`); the forest bed runs past
  the end and wraps onto the hook; the music is 28 whole bars (7 four-bar phrases, ~98 bpm) and wraps its reverb tail.
- **Sound** (`tools/sfx.py`): forest bed with birds, soil rumble, greenhouse air; footsteps on litter at the walker's
  strikes; network glow, signal pings, a warning pulse, thread zip, counter ticks, 47 node plings, a scan sweep, a
  syringe hiss, caterpillar munching, a defence power-up, a doubt flicker. **Music** (`tools/music.py`): E dorian
  (Em9 - Cmaj7(#11) - G6/9 - Dsus2/F#), detuned pad, kalimba arpeggio, sub bass, felt-piano motif in the doubt, an
  organic beat (soft kick, wood block, shaker) from the trade to the doubt only.

## Bugs met (also in CLAUDE.md lessons)

- The jeans' shin and thigh tubes overlapped past the knee, so their side seams crossed into an X; a rim term without
  the albedo made the cloth glow like glass.
- A mirror-smooth steel spoon under the sun bloomed into a white "beam".
- The greenhouse bench cast no shadow, so the pots' shadows fell through it onto the floor and looked like missing pots.
- The one-fungus web in the "grab" shot was hidden by the floor's top surface (camera too low) and its threads were
  under a pixel wide; fixed with an x-ray window, a higher camera and wider ribbons.
- From high above, the plot's trunks read as a bed of pale sticks; replaced by the scan-line map.
- The full render's first worker had the motion-blurred hook (3 sub-frames at ss 1.5, about 12 s a frame) and the
  second had the plot (about 3x a normal frame); they were stopped part-way (an image2pipe segment finalizes cleanly
  when its node process is killed) and the rest of their ranges re-split over five workers.

## Files

- Finals: `renders/final/forest_short.mp4` (captioned), `forest_short_clean.mp4`, `cover.png`, `upload.md`,
  `captions/forest_short.srt`.
- `python3 -m tools.check` re-measures the final and writes `renders/check/sheet.png`.
