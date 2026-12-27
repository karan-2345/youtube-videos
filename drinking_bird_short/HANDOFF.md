# Drinking bird Short: handoff

**Hook (the user's own):** "This little bird keeps drinking. But what keeps it moving?"
64.80 s (3888 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take on one clock (`F.cy(t)` / `F.cy(t - D)`, camera `hero(u)`).

The user asked for rich colour (the E-ink reel felt "too black and white and dull"), realistic glass and ruby liquid, one problem at a time, no people,
no boxes behind any type, Georgia-like serif captions with a red glow that travels through the spoken words, and a cover "DRINKING BIRD" / "NO MOTOR".

## Story and shots
hook -> explode (No motor. No battery.) -> ruby -> felt (Problem 1: how does the liquid climb?) -> wetfelt -> macro (wool fibers and drops) -> cool (cooler / warmer)
-> inside, condense (one take from the bulb up into the head) -> push (higher pressure) -> climb (Problem 2: why does it tip over?) -> mass (center of mass) -> over
-> mouth (Problem 3: how does it reset?) -> rush -> drain -> upright -> beak -> again (from above) -> engine -> notperp -> dry -> humid (glass jar) -> last.

## How it works
- `scenes/3d/lib/sim.js`: a rigid bird on its pivot with the liquid's real volumes, levels and centre of mass (pure JS, so it also runs in Node). `film()` gives the
  poses: `cy` (free cycle, 4 s, beak hits the water at 0.56), `story` (the slow cycle whose liquid follows the words), `jar`, `tilt`, `still`.
- `node tools/simexport.mjs` writes the same motion for the sound (`renders/cache/sim.json`); run it after `build.py export`.
- `lib/optics.js`: the room is photographed once into a cube; glass, ruby liquid, tube and water are traced analytically against it (`envAt` with a box
  correction). Absorption of the ruby: `RUBY`. The light the liquid throws on the stone is computed in `room.js` (`caustic`).
- `lib/fx.js`: vapour points are simulated once along the poses of the film; dew, leaving water, drips, centre-of-mass marker, bell jar. `lib/fibres.js`: wool at y = -300.
- `lib/type.js`: captions with a masked glow (`.g`), titles, labels. The picture has no letters on it (`type=none`); `tools/typelayer.py` makes them as a layer.
- `tools/sfx.py`: written new for this Short (small library: bubbles, plop, drip, thin glass, cloche, pivot, gurgle, climbing column, rush, dew, evaporation).
  Dips, drips and pivot ticks come from `sim.json`. `tools/music.py`: F major waltz, 36 bars of 3/4 = the film's length exactly, reverb wrapped round the loop.
- Cover: `python3 -m tools.cover` (`--type` redoes only the letters) -> `renders/final/short.png`, copied to `cover.png`.

## Found and fixed on the finished film
The first full render passed every automatic check, but looking at it closely showed three flaws, and nine shots were rendered again: the blurred reeds ended in a hard line at the
vase's mouth (`room.js`), the bird's eye appeared in a single frame while the felt closed (`bird.cut`), and the neck's bright rim broke into dots (`skin()` in `optics.js`).

To remake everything: `build.py facts|tts|export`, `tools/textures.py` (only if `assets/tex` is missing), `tools/simexport.mjs`, `tools.render_shots 4`, `tools.typelayer`, `tools.assemble`,
`tools.cover`, `tools/verify.py`.

## Simplified or exaggerated (also in upload.md)
- Vapour is drawn as dots (labelled on screen). Real cycles have many small swings between two drinks; here a cycle takes 4 s (the view from above is labelled "sped up", the
  reset "slowed down").
- The tube is somewhat thicker than a real one; the centre of mass is computed for this model bird (glass, felt head, brass, liquid), not measured on a toy.
- The liquid is dyed; what condenses in the head is drawn clear. The jar fogs within a second; in reality it takes minutes.
- All source pages were read through search summaries, because the sites can't be opened from cloud sessions.
