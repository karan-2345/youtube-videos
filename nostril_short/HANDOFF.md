# Nostril Short: handoff

**Hook:** "One of your nostrils is blocked right now, and your brain is doing it on purpose."
Length 70.8 s, 1080 x 1920, 60 fps, loops: the last line ("So your nose isn't broken, it's only changing shifts, because")
runs into the first, and the last shot and the hook are one take (camera, breath, head and blinks on one clock).

The user asked for a realistic, textured, animated face in the style of Zack D. Films (not the old `head.js`), more animation,
a script that explains the reasoning, and white and red with no Inter, indigo, cyan or yellow and not much brown.

## Story and shots
face (ONE SIDE IS BLOCKED) -> brain (glass head, YOUR BRAIN DOES THIS) -> press1, press2 (PRESS ONE SIDE SHUT, NOW TRY THE
OTHER) -> harder (EASY, HARDER) -> dive (NOT SNOT) -> tunnel (SOFT FOLDS OF TISSUE) -> veins (PACKED WITH VEINS) -> signal ->
flood (THE VEIN RELAXES, BLOOD POURS IN) -> swellup (BARELY ROOM FOR AIR) -> swapit (EVERY FEW HOURS, clock, TIME-LAPSE) ->
ages (baby, child, man, old man) -> work (CLEAN, WARM, WET) -> party (10,000 liters, 700 balloons) -> drying (IT DRIES OUT) ->
cilia (TINY HAIRS SWEEP DUST OUT, THEY SLOW DOWN) -> resting (CLOSES TO REST) -> soak (WET AGAIN) -> over (THE OTHER TAKES
OVER) -> scent, scent2 (FAST AIR, SLOW AIR) -> bedtime (ROLL OVER) -> lownose (THE LOWER SIDE BLOCKS) -> last (CHANGING SHIFTS).

## How it works
- **The person** (`tools/mh.py`, `tools/human.py`, `tools/body.py` -> `assets/human/`, `scenes/3d/lib/human.js`): MakeHuman's CC0
  base mesh and face units, re-proportioned, subdivided twice, with real nostrils opened into a vestibule, a painted 4K skin
  (blood and melanin layers, pores, lip creases, stubble), strand hair, brows and lashes that ride the skin, wet eyes with a
  cornea, about 40 face-muscle morphs mixed on the CPU, and baby, child and old shapes. `skinMaterial` has subsurface wrap
  light, a red glow under the blocked side (`uGlowL/R`) and packed occlusion and roughness. `makeHand`, `makeShirt`, `makeArms`.
  To rebuild: get the `anny` wheel from PyPI (see `tools/mh.py`), then `python3 -m tools.human` and `python3 -m tools.body`.
- **Inside the nose** (`tools/nasal.py` -> `assets/nose/`, `lib/nose.js`): one drawn cross-section swept back, walls and three
  folds a side that swell (`uSwL/R`), fill with blood, dry and crack; `section(true)` cuts it open with a painted cut face.
- `lib/vein.js` (vein with a muscle sleeve and flowing red cells), `lib/cilia.js` (beating hairs, mucus sheet, dust and germs),
  `lib/xray.js` + `tools/brain.py` (glass head, brain with grown folds, nerves with pulses), `lib/air.js` (air you can see),
  `lib/props.js` (rose, bed that follows a roll-over, 700 balloons from `tools/balloons.py`).
- Test benches: `scene=TestHead|TestNose|TestSet` in `Q`.

## Decisions
- Titles are white Gelasio Bold on crimson plaques, because most pictures are pale skin or pink tissue; captions are white on dark
  crimson, and the spoken word is red with a white edge.
- Music: two voices, marimba (his right nostril, left speaker) and plucked strings (his left, right speaker). The blocked
  one is always muffled, and they trade places when the picture does.
- Hooks not used: "Right now, you're breathing through only one side of your nose, and in a few hours your brain will switch to
  the other." and "One of your nostrils is almost always blocked, and that's not a cold, because your brain is doing it on
  purpose."

## Simplified or exaggerated (also in upload.md)
"Blocked" is partly blocked; 70-80 % of people show a clear cycle; "on purpose" is a figure of speech; resting is the leading
theory; the swelling is drawn at the strong end; the time-lapse is labelled. Every source was read through search summaries,
since the pages couldn't be opened from the session.

## Measurements
