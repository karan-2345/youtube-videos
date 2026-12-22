# Mediterranean Short: handoff

**Hook (picked by the user):** "Six million years ago the Mediterranean Sea dried up into a desert of salt, and it stayed
that way until the Atlantic Ocean broke through at Gibraltar and came pouring back in."
Length 68.9 s, 1080 x 1920, 60 fps, loops: the last line has no full stop and runs into the first ("just as it did" ->
"Six million years ago..."), and the sea that starts to sink in the end shot is the sea already sinking in frame 0.

## Story and shots
hook (the sea drains, DRIED UP) -> pour (the Gibraltar breach) -> gate (ONLY ONE DOOR, MORE WATER LEAVES THAN COMES IN) ->
shut (DOOR SHUT, the sea level counts down) -> desert (a walker on the salt, OLD SHORELINE) -> nile (canyon cut, buried,
CAIRO TODAY, 1.5 KM) -> drill (1970, SALT, UP TO 3 KM) -> flood (A WAY ACROSS, 1,000 TIMES THE AMAZON) -> fill (LESS THAN
2 YEARS) -> end (IF IT CLOSED AGAIN).

## Data and how to rebuild it
- `tools/relief.py` fetches AWS Terrain Tiles; `tools/bake.py` turns them into `assets/relief` (NASA Blue Marble and
  Natural Earth I colours; needs a Natural Earth raster `ne_med.png` in the folder you pass it).
- `tools/flood.py` (needs numba) runs the shallow-water flood on the real strait's relief with an invented uplifted sill
  -> `assets/flood`. Its peak is about 6e7 m3/s; the published estimate is about 1e8.
- Orbit: 1 unit = 100 km, heights x 11. Breach: 1 unit = 1 km, heights x 6.5.

## Decisions
- Frame 0 is the draining sea, not the flood, so each word of the hook lands on its picture and the loop closes.
- Type is Gelasio Bold only (Georgia can't be bundled freely); no Inter, no indigo, no cyan, at the user's request.

## Simplified or disputed (also in upload.md)
How far the sea fell is debated (about 0.6 to 2.5 km); the film shows the near-complete version and says so on screen.
Today's relief and land colours; heights exaggerated; city and drill not to scale; the salt-plain view is imagined; the
flood is a sped-up simulation and its published size and speed are model estimates. Every source was read through search
summaries, since the pages could not be opened from the cloud session.

## Measurements
- 4134 frames, 68.9 s, 1080 x 1920, 60 fps. Render: 24 chunks on 4 workers, about 55 min at ss 1.5.
- Master -13.9 LUFS integrated, true peak -3.3 dBTP. SRT text = the script (219 words).
- Loop seam (last frame vs frame 0) 2.2 levels vs 1.8 for the frame step 0 -> 1.
- Finals at crf 18: captioned 72.6 MB, clean 71.3 MB. Sound was checked by measurement only.
