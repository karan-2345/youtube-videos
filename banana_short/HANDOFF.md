# HANDOFF: "Your banana is a clone" (the banana Short)

## Status

**Delivered 2026-12-05.** 1080 x 1920, 60 fps, 4128 frames, 68.8 s; -13.9 LUFS integrated, true peak -2.17 dBTP;
the SRT equals the script (197 words); loop seam (last frame vs frame 0) 1.04 levels, against 0.34 for the ordinary
step from frame 0 to 1. Render: 3 workers at ss=1.5, 58 min. Finals at full quality (CRF 18), 128 MB: sent to the
user whole; in git as `banana_short.mp4.part1` + `.part2` (and the same for `_clean`), since GitHub refuses files
over 100 MB. Rejoin: `cat banana_short.mp4.part1 banana_short.mp4.part2 > banana_short.mp4`. (An 85 MB version capped
at 10.5 Mbps was sent first; the user preferred full quality in parts.) Cover: the 4.5 s frame
(the full display just after the copies land), no motion blur, "BANANA / CLONES".

The hook is the user's own, used word for word. Voice: Kokoro `af_heart`, speed 0.95. The user asked for 100 % on the
first two seconds (high skip rate), for the story and animation to follow it, and for the Short to make people
comment, like and share (their reach has been low).

## Script (`config/narration.py`, 197 words, 68.8 s)

| Beat | What happens on screen |
|---|---|
| hook | Frame 0: one banana in a supermarket crate, a cyan scan running along it, "YOUR BANANA IS A" on top. It copies itself 1 -> 2 -> 4 ... as the camera pulls back; "CLONE" pops on the word and a counter races x2 ... x1050 while the copies fly into every slot of the display ("SAME GENES · EVERY ONE"). Red flashes and flickering light on "went wrong ... once"; the grade turns to an old photo (sepia that keeps reds) and every banana morphs into the fatter, straighter Gros Michel ("YOUR GRANDPARENTS' BANANA"); a 1950s plantation dies as a glowing red fungus front sweeps through it ("FUNGUS", "1950s", "WIPED OUT · AS AN EXPORT CROP"). |
| michel | The Gros Michel hand on an old plank table in window light ("GROS MICHEL", "BIG MIKE", "PEOPLE WHO TASTED IT SAY / EVEN SWEETER"); today's plantation with blue bunch bags, red creeping in the soil ("NOW: THE CAVENDISH", "AGAIN"). |
| seeds | A knife slices a Cavendish; the cut face, its specks circled ("NO SEEDS THAT GROW", "JUST TINY SPECKS THAT NEVER GROW"); a soil block cut open under a plant: the shoot on the corm glows ("SHOOT"), a spade cuts it off, it is lifted out and replanted ("CUT · REPLANTED"); rows of identical plants grow out from one ("SAME GENES") and all flash red ("SAME WEAKNESS"). |
| disease | Red fungus threads creep through the soil to the root tips, up the roots and into the corm ("SOIL FUNGUS", "FUSARIUM"); the Gros Michel's leaves yellow and fold into the dead "skirt" ("PANAMA DISEASE"); boots leave glowing prints, a machete with red mud, floodwater carrying red streaks ("BOOTS / TOOLS / FLOODWATER"); from the air the fronts jump from farm to farm ("FARM -> FARM"). |
| switch | The old-photo hand turns, finger by finger, into a bright Cavendish hand ("GROS MICHEL" -> "CAVENDISH"); the fungus reaches Cavendish roots and fizzles out ("RESISTANT"); the plantation regrows as clones ("CLONES AGAIN"); a night-blue globe, the tropics lit, export arcs to North America, Europe and Asia ("99% / OF EXPORTS TO RICH COUNTRIES / ARE CAVENDISH CLONES"). |
| tr4 | The globe turns to Asia ("1990s"), Taiwan pulses red ("TROPICAL RACE 4", "A NEW STRAIN · ASIA"), Indonesia and Malaysia; a Cavendish plantation dies at dusk ("KILLS THE CAVENDISH", "NO CURE"); the globe spins across the Pacific, dots pop with their years (1997, 2013, 2019, 2021, 2023, "2025"), Ecuador's big pulse ("ECUADOR", "#1 BANANA EXPORTER", "TR4 IS NOW IN 26 COUNTRIES"). |
| ask | Back at the supermarket: a comment bubble, "WHICH BANANAS DO YOU GET? / TELL ME WHERE YOU LIVE"; like + share icons, "SEND THIS / TO SOMEONE WHO EATS / ONE EVERY DAY"; the copies fly back into the one banana (the hook backwards) and "YOUR BANANA IS A" fades back in: the last frame is frame 0. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS, sources [A]-[K]): web pages could not be fetched from this
  environment; every source was read through WebSearch summaries that quote it.
- **Simplified:** "a clone of every other banana in the shop" is true of supermarkets in Europe / North America (the
  ask invites people elsewhere to say what they get); "wiped out" = as an export crop (labelled on screen); "sweeter" is
  an opinion ("people say"); Taiwan's TR4 date is 1989 or 1990 by source; tissue-culture plantlets (also clones) are
  not shown; the copy counter counts the 3D copies; the corm's red-brown streaks stand for the stem's discoloured
  water-conducting tissue.
- **Hook:** something moves in frame 0 (the scan band, a slow orbit), the top line is a sentence the hook word
  finishes, and the first copies land on 1.3 / 1.58 / 1.82 s, before "clone" (2.04 s), so the screen is already
  changing while the first sentence is spoken.
- **Engagement:** the last beat asks a question about the viewer's own life (which bananas do you get) and to send it
  on; comment / like / share icons on screen; the pinned comment repeats the question.
- **Loop:** the clone clock runs backwards over the last 4.6 s, so the copies fly home into the hero banana and the
  camera lands on the frame-0 macro; the hook line fades back in over the last half second. Music: whole 4-bar
  phrases, reverb and effect tails wrap onto the start.
- **Look:** sets far apart in one scene (shop and the three table-top / globe sets at y = -1000, the plantation at the
  origin); a depth-of-field pass and an old-photo grade added to `runtime.js`.

## Files

| Path | What |
|---|---|
| `scenes/3d/Banana.js` | the timeline: sets, cloning, cameras, per-shot animation, overlays |
| `scenes/3d/lib/banana.js` | the finger (Cavendish / Gros Michel morph), peel shader, hands, crown, cut face, section texture |
| `scenes/3d/lib/shop.js` | the supermarket display, aisle, packets, produce, sign |
| `scenes/3d/lib/plant.js`, `field.js` | instanced banana plants (wilt, growth, glow); plantation, sky, infected soil, floodwater, boots, machete |
| `scenes/3d/lib/studio.js` | the plank table, window light and dust, the hand, the board, knife and slice |
| `scenes/3d/lib/diorama.js` | the soil block: layers, corm section, roots, fungus threads, the shoot and the spade |
| `scenes/3d/lib/earth.js` | the night-blue globe: coastlines, tropics, shipping arcs, pulsing markers, stars |
| `tools/sfx.py`, `music.py` | clone blips and cascades, alarm hits, projector, knife, spade, creeping fungus, flood, pings; a marimba bed in A minor |
