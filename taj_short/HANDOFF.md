# Taj Mahal Short: handoff

**Hook:** "The Taj Mahal should have sunk into the ground almost 400 years ago, because it was built on wet river sand,
and what saved it is still hidden underneath."
Runners-up: "Beneath the white marble, the Taj Mahal is really a giant pile of red bricks." and "The Taj Mahal is hiding
a second dome."
Length 71.5 s, 1080 x 1920, 60 fps, loops (the ground closes over the stone legs and the camera flies back to the river
view, where frame 0 starts to sink).

## Story and shots
hook (the tomb sinks into the river bank, IMAGINED: IT NEVER SANK; everything winds back; the camera swings round to the
cut ground and the 42 legs) -> bank (Shah Jahan at dusk, 1631, the tomb he imagines in points of light) -> sand (a marble
block sinks, TOO HEAVY) -> wells (dig, timber lining, rubble; the ground peels away: 42 WELLS, THE NUMBER VARIES BY
SOURCE) -> brick (the tomb rises in BRICK, then its MARBLE SKIN) -> haul (elephant and wagon, 400 KM) -> clamp (IRON
CLAMPS) -> scaf / night / dawn (THE LEGEND, HISTORIANS DOUBT IT) -> dome (cut open: TWO DOMES, LOW DOME, GIANT DOME,
EMPTY SPACE) -> towers (THEY LEAN OUT, LEAN EXAGGERATED; one falls AWAY FROM HER, IMAGINED) -> end.

## Decisions
- One world at full scale (1 unit = 1 m): river x < -66 with its surface at y = -9, terrace top y = 0, plinth 6.7 m, tomb
  73 m in all. The ground is cut by the plane `WU.uSoil`, the building by `TU.uCut` with a stencil-counted cap.
- `runtime.js` gained a stencil buffer in the scene pass for that cap.
- Colour comes from the materials and the light (marble, sandstone, brick, gold dusk, torch light); type is Gelasio Bold
  in ivory, brass only for 1631. No purple, no neon, at the user's request ("no AI slop fonts and colors").
- Shah Jahan is seen from behind in a white mourning shawl, so no portrait is invented.
- 1631 is on screen only: the script says "when his wife Mumtaz died".

## Simplified or disputed (also in the delivery message and upload.md)
"Should have sunk" is a figure of speech and the sinking is imagined; 42 wells is one official's number, others differ, and
their depth is drawn; the brick scaffold is a legend (bamboo is far more likely); the towers' lean is exaggerated and
its reason is "probably"; the solid brick round the inner chamber leaves out the side rooms; she was first buried at
Burhanpur. Every source was read through search summaries, since the pages could not be opened from the cloud session.

## Measurements
- 4292 frames, 71.533 s, 1080 x 1920, 60 fps. Render: 24 chunks on 4 workers (`tools/render.sh`), about 65 min at
  ss 1.5, then the falling tower (frames 3576-3934) and the end shot (3794-4292) again.
- Master -14.0 LUFS integrated, true peak -3.5 dBTP. SRT text = the script (212 words).
- Loop seam (last frame vs frame 0) 2.5 levels vs 4.9 for the frame step 0 -> 1, after running the water and clouds on
  `t - D` in the end shot.
- Finals at crf 20: captioned 81.1 MB, clean 81.2 MB. Sound was checked by measurement only.
- `renders/frames/` holds the first render's chunks; the two fixed ranges were spliced into `renders/scene.mp4` by hand,
  so a new `tools/render.sh` run should start from an empty `renders/frames/`.
