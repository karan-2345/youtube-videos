# Handoff: the Antikythera Mechanism Short ("a 2,000-year-old computer")

Status: rendered and delivered 2026-12-17 (captioned mp4, cover, upload notes). The hook (my wording, the user asked
for the strongest possible first 2-3 seconds):
"Divers found a 2,000-year-old computer at the bottom of the sea, and it was so far ahead of its time that nothing
like it was built again for over a thousand years."  ("2,000-year-old computer" is said by 3.0 s.)

## What's on screen

| Beat | Shots | What happens |
|---|---|---|
| hook | seabed, restore | 45 m down, a shaft of sunlight drifts onto a green-brown lump with a gear's relief and gold light in its cracks (frame 0); on "2,000-year-old" a scan sheet sweeps down and the crust turns to glass, gold gears turning inside on "computer"; pull back over the wreck (ribs, amphorae, marble drums, a 1901 hard-hat diver); the crust burns away, the corroded machine is cleaned by a glowing front and rises upright, its dials spinning ("1,000+ YEARS") |
| find | rise, island, shelf | the lump hauled up past the diver toward the bright surface (1901); a sponge boat in a squall off the island's cliffs; the lump on a tray with its inventory tag (No. 15087) in the museum storeroom ("JUST A ROCK?"), the camera looks away on "nobody looked twice" |
| crack | split | time-lapse (window light swinging, 1901 -> 1902), the crust cracks, the upper layer splits in two and slides apart, revealing the corroded four-spoked wheel; a glint runs over it ("A GEAR!") |
| xray | xr, rice | a blue radiograph: the lump turns to glass, the gear train inside; it explodes into its layers, counter to 30; macro of hand-cut teeth with a grain of rice; a file rasps a tooth (sparks) |
| sky | box, crankS, dial, saros, eclipse | the reconstruction (wooden case, engraved bronze plates with Greek inscriptions) with 34 x 18 cm dimension lines; a night sky rises behind it with a gold zodiac belt; the crank turns; Sun and Moon pointers (half-silvered Moon ball, five planet rings); the back: the Saros spiral, a glyph cell lights; a total eclipse with corona and diamond ring |
| moon | orbit, pinS | Earth and the Moon on an (exaggerated, labelled) ellipse, Kepler speed with a trail of equal-time dots (FAST / SLOW); the pin-and-slot pair at 3x (pin, slot, Moon pointer, an even reference hand) |
| games | olymp | the four-year games dial on the back: the pointer steps a year at a time and lands on OLYMPIA on "Olympic" |
| lost | vanish, clock | the machine dissolves into embers ("LOST"); a Gothic astronomical clock (blue/red/black dial, 24 gilt hours, eccentric zodiac ring, sun and moon hands, gears below) "1300s", "1,400 YEARS LATER" |
| fin | finS | back on the seabed: the machine settles, corrodes, the crust grows back, the light goes dark ("2,000 YEARS IN THE DARK"), the shaft of light returns and the camera lands on frame 0 |

## How it works

- `scenes/3d/lib/train.js`: the gear train as numbers (29 gears, equal 1.8 mm pitch, meshing phases so teeth
  interlock); `node` can check it for clashes (see the comment at the top). b2 -> c -> d -> e gives the real
  254/19 Moon ratio by construction.
- `lib/machine.js`: gear geometry (triangular hand-cut teeth, spokes, slots), engraved plates drawn on canvas
  (FreeSerif Greek), all dials and pointers, `set({years, corr, mode, explode, vanish, ...})`.
  Lesson: a `THREE.Path` started with `lineTo` starts at (0, 0): holes must begin with `moveTo`, or earcut fills
  wedges across the gear.
- `lib/bronze.js`: one bronze material with corrosion (a noise threshold with a glowing restoration edge), an x-ray
  scan plane in world y (add the set's offset!), a vanish dissolve; the crust material (relief attribute, bump from
  screen-space derivatives, glass state, dry state for the museum, glowing cracks); the additive ghost (x-ray) look.
- `lib/lump.js`: the lump (superellipsoid + noise + the wheel's relief) and three clipped pieces for the museum split.
- `lib/sea.js`, `island.js` (ocean/ship from ice_short), `museum.js`, `studio.js`, `cosmos.js`, `clock.js`, `props.js`.
- Sound: `tools/sfx.py` (new: underwater bed, scan sweep, clockwork, crumble, file rasp, gong); music: `tools/music.py`
  D minor with a Karplus-Strong lyre, frame drum from the x-rays to "vanished", hush as it is lost and in the dark.

## Checks

See the delivery numbers below.

### Delivery numbers (2026-12-17)

- Render: 4240 frames, 70.667 s, 1080x1920 at 60 fps, ss 1.5, 3 workers, 5345 s wall (0.79 frames/s).
- Audio: -14.0 LUFS integrated, true peak -3.5 dBTP (voice -22.5 LUFS, sfx 8 LU under, music 12 LU under, both ducked).
- Captions: the SRT equals the script word for word (203 words).
- Loop seam: mean difference last frame -> frame 0 is 1.56 levels; an ordinary step (frame 0 -> 1) is 2.71.
- Cover: t = 2.9 s (the lump turned to glass, gold gears inside), "2,000 YEARS OLD / COMPUTER".
- Audio was checked by measurement only, not by ear.

### Simplified or disputed (said in the delivery message, labelled on screen where it matters)

- "Computer" = a hand-cranked mechanical (analogue) calculator. The clean machine is a modern reconstruction (label
  on screen); the planets follow the 2021 UCL model; the crank is reconstructed.
- "Nothing like it for over a thousand years": nothing of comparable complexity is known; simpler geared devices
  existed (Byzantine sundial-calendar, al-Biruni).
- Who first noticed the gear in 1902 is disputed; the lump cracked as it dried after it was raised.
- The 1901 divers worked in daylight; the shaft of light and the glowing scan of the lump are visual devices.
- The Moon's orbit is exaggerated (labelled); the pin-and-slot offset is exaggerated about 2x (the pair is shown at 3x size).
- "Two thousand years in the dark": about 1,960 years on the seabed.

### Known weak spots (if it is ever revisited)

- The 1901 diver is a simple figurine; the rise shot (lump hauled to the surface) is brief and plain.
- The island shot uses the ice Short's sailing ship with one mast, not a true Greek sponge boat.
