# HANDOFF: "There's a hidden iron tower inside the Statue of Liberty" (the Liberty cut-away Short)

## Status

**Delivered 2026-11-30.** Final `renders/final/liberty_short.mp4`: 1080x1920, 60 fps, 4186 frames, 69.77 s; -14.0 LUFS
integrated, true peak -2.2 dBTP; SRT text equals `narration.py` (194 words); loop seam (last frame -> 0) 2.8 levels,
an ordinary frame step. Full render 3632 s on 3 workers (1.15 frames/s); the shots where the pylon shows (0-404,
1784-2253, 2457-2895, 3469-4186) were re-rendered after the arm truss was bent to follow the arm, and spliced in.
Encoded at crf 19 to stay under 100 MB (the grain makes crf 18 107 MB).

The user asked for a "cut-away Short" and picked idea 2 of four ("Liberty's hidden skeleton"). Voice: Kokoro
`af_heart`, speed 0.95.

## Script (`config/narration.py`, 194 words) and what's on screen

| Beat | On screen |
|---|---|
| hook | Golden hour, New York harbour; a window in her skin opens from the chest down onto Eiffel's iron pylon ("A HIDDEN IRON TOWER", "DESIGNED BY GUSTAVE EIFFEL"); bench macro: her skin (2.4 mm) beside two pennies (3.0 mm); her skin alone slumps ("WITHOUT A FRAME", "EXAGGERATED"). |
| shell | A ruler to the torch ("151 FT"); the window opens on an empty shell ("HOLLOW"), the sheet seams glow ("300+ COPPER SHEETS"); a hammer on a copper sheet over a wooden mould. |
| sand | Sand fills brick compartments inside her to the hips ("PLAN 1: FILL HER WITH SAND"), drains on "1879" (Viollet-le-Duc); pull back to the island, the Eiffel Tower rises behind at true scale as a golden ghost ("HIS TOWER · 1889"). |
| bones | The pylon builds up level by level ("A SKELETON", "IRON PYLON"), then the armature rings and verticals ("THIN IRON BARS", "FOLLOWING EVERY FOLD"). |
| straps | Bench: a copper strap ("saddle") riveted to the skin round an iron bar; the skin slides ("NOT BOLTED ON"); 1,500 strap points light up inside her; wind, the statue sways ("3 IN", "6 IN", "MOTION EXAGGERATED"). |
| rust | Bench: salt drifts, the bar rusts, years count 1886 -> 1984, the bar thins inside a ghost outline of itself ("A THIRD LEFT"). |
| fix | Inside: the rusty bars turn to stainless steel one by one with a flash ("1984 – 86", "STAINLESS STEEL"). |
| close | "EIFFEL'S PYLON · STILL STANDING"; pull back onto the hook's camera path, the window closes and reopens into frame 0. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS); sources read through search summaries (pages not fetchable).
- **Simplified:** "thinner than two pennies" (2.4 mm vs 3.0 mm; NPS/copper.org say "the thickness of two pennies");
  "could never stand up on its own" (shown as an exaggerated slump); "copper straps" = saddles; "a hundred years" =
  98; the sway is exaggerated about 20x; the statue is a stylised SDF model, the armature a drawing of the idea.
- **Look:** statue = one signed distance field (`lib/statue.js`, surface nets, h = 0.11 m, baked crevice shading);
  the cut is a window facing the camera (`uCutN`, `uCutC`, `uWipe`, `uWinTop`, `uWinW`) with a glowing copper edge;
  the armature is found by marching rays from the axis to the skin; sand is drawn with a 3D texture of the field.
- **Loop:** hook camera and window are functions of tau (t - D at the end): wipe = 22 - 3.7 tau.
- **Bugs met:** `Object3D.lookAt` takes a world point (a child's local target laid the sand plane flat); bench noise
  must use local positions (the bench is at y = -1000); a straight arm truss poked out of the bent arm.
