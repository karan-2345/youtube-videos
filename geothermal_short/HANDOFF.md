# Why the drills turned sideways (enhanced geothermal): handoff

**Hook (the user's, word for word):** "To help power Google's data centers, engineers drilled a mile and a half underground. Then they turned the drills sideways. But why?"
73.5 s (4410 frames), 1080 x 1920, 60 fps, 248 words. Three seconds longer than usual because "But why?" needs four problems to be answered. It loops: the last shot and the hook are one
take down the same server hall (u = t, and u = t - D), and the sentence runs over the seam ("... for the very same reason:" -> "To help power Google's data centers").

The idea came from a sponsored reel the user sent. Only the topic and the hook were taken from it; its weaker claims ("infinite energy", "no water is lost", "a giant heat pump") were left out.

## Story and shots
hall, rig, dive, bit, ell (the hook) -> warm, oven, daynight (rock as hot as an oven) -> idea, never (cold down, hot up; no waiting for sun or wind) -> **PROBLEM 1 the rock is solid** solid1,
crack, sand -> **PROBLEM 2 too few cracks** straight1, chill -> turn, lie, fins, radiator (the heart of the film: crack after crack along a level well dissolves into a radiator) -> pair1, squeeze,
uphot -> **PROBLEM 3 too cool for steam** gauge, boil, spin, down -> **PROBLEM 4 the rock cools down** slow, longer, more -> utah, last.

Colour: blue is cold water, crimson is hot water, and nothing else. Hot rock is a dusty red grey, cooled rock plain grey, vapour and the second liquid white or clear. The rock stays grey until
the voice says it gets hotter.

## How it works
- `lib/deep.js`: the cut through the ground, 1 unit = 100 m, one cut face from the surface to the granite. `path()` bends a well anywhere; `well.set()` fills it along its length with any
  temperature; `crack()` draws up to 30 cracks; `chill()` cools the rock round given places; `tip()` puts the bit on a growing well.
- `tools/seep.py`: water that really seeps through a rough crack from one well to the other (Darcy flow on a grid): travel time, stream lines and heat for every point of the crack, and the branching
  cracks of the close-up. `tools/range.py`: the real relief round Blue Mountain, Nevada.
- `lib/bore.js` (the hole, a six-blade bit that turns a corner, rock that cracks), `lib/sand.js` (grains that prop a crack), `lib/plant.js` (dial, vessel with boiling second liquid, turbine),
  `lib/hall.js` (server hall with a wave of light), `lib/home.js` (oven with cookies, cast-iron radiator whose sections stand where the cracks were), `lib/desert.js` (rig, wind turbine, solar
  panels, binary plant, sky from day to night), `lib/rock.js` (rock textures, colour of heat in rock and water).
- `tools/export.py` `crack_times()`: one list of moments for the cracks, read by the picture and the sound.
- Sound: `tools/sfx.py` is new for this film (bit, plunge, cracks, sand, seep, pipes that open as they near the surface, boiling, turbine, server hall). `tools/music.py`: A minor to C major, a felt
  piano that runs down (cold) and a marimba that runs up (hot).

## Simplified or exaggerated (also in upload.md and facts.md)
- The wells are drawn much wider than they are, and fewer cracks are drawn (both on screen). Years pass in seconds (on screen).
- The power goes onto the grid that serves the data centers; no cable runs straight there.
- "As hot as a baking oven" is true of this site (376 F), not of all of Nevada.
- The four problems come in their logical order, not as a diary of the project.
- How fast the cracks cool is disputed between the company and a short seller, so the film gives no number. The pilot didn't get all of its water back (about 70 % was reported).
- Cracking rock can cause small earthquakes: in upload.md, not in the film.
- The sources were read through search summaries; the pages themselves couldn't be opened from the cloud session.

## Measurements
