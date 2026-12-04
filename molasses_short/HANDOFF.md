# Handoff: the Great Molasses Flood Short

Status: delivered 2026-12-04 (captioned mp4, cover, upload notes). The user's hook, word for word:
"In 1919 a giant tank burst in Boston, and a wave of sticky brown syrup taller than a house rolled through the streets
faster than a person could run, so people who were caught in it couldn't escape."

## What's on screen

| Beat | Shots | What happens |
|---|---|---|
| hook | hookA-D | under the El: the brown tank already leaking, rivets popping, it bursts on "burst"; the wave and its spray over a two-storey house ("taller than a house", 8 m label); a man running from the wave along Commercial Street is caught (35 MPH); people caught in the syrup |
| tank | tankUp, tankFill, pour | the grey riveted tank, 15 m with storey lines; x-ray to 2.3 million gallons; a thick pour into a barrel (-> alcohol) |
| leak | seam, paint, hide | leak streaks from the seams; painted brown from the top down; the leaks hidden |
| burst | street, rivets, smash, el, fire | January 15, a train on the El; rivets shoot out (machine gun) with syrup jets; the second house smashed; a plate hits the El and the girders bend; the Engine 31 firehouse shoved off its foundations |
| trap | stuck, dusk, toll | a man struggling sinks deeper; dusk, the syrup stiffens (4x thicker); night, rescuers with lanterns; 21 dead |
| law | court, sign | 1925 court paper and gavel; a blueprint signed and stamped, the tank rising in wireframe |
| end | summer, ret | decades later, a summer street; the ghost of the wave goes by and the tank re-forms into the hook's first frame |

## How it works

- `scenes/3d/lib/sim.js`: shallow-water (virtual pipes) flood on a 0.6 m grid run at page load (about 6.6 s,
  deterministic), snapshots at 20 Hz for 18 s; buildings as obstacles with hit/gone times; droplets; debris paths.
- Every shot maps t to its own sim time (`SIMT` in `Molasses.js`) so the wave hits on its word.
- `lib/common.js` `syrupGloss`: keeps dark syrup from mirroring the blue sky (tints `specularColorBlended`, low F90).
- Sound: `tools/sfx.py` (175 cues; rivet pops follow the same order formula as `lib/tank.js`; tails wrap onto the
  start). Music: `tools/music.py`, 24 whole bars over the film (83 bpm), strings + music box, low ostinato in the hook
  and the disaster, toms + anvil from the rivets to the toll, hush under "twenty-one people died", circular reverb.

## Checks

See the delivery numbers below (filled in after the render).

### Delivery numbers (2026-12-04)

- Render: 4159 frames, 69.32 s, 1080x1920 at 60 fps, ss 1.5, 3 workers, 6254 s wall (0.66 frames/s).
- Audio: -14.0 LUFS integrated, true peak -2.0 dBTP (voice -22.3, sfx 8 LU under, music 12 LU under, both ducked).
- Captions: the SRT equals the script word for word (200 words).
- Loop seam: mean difference last frame -> frame 0 is 2.6 levels; an ordinary step (frame 0 -> 1) is 2.3.
- Cover: t = 6.6 s (the wave over the first house), "A SYRUP / TSUNAMI".
- Audio was checked by measurement only, not by ear.

### Known weak spots (if it is ever revisited)

- The people are stylised figurines; the struggling man's face is simple.
- The night "21 DEAD" shot is dark (lanterns and debris only).
- The wave's front face is a smooth brown wall at a distance; its detail shows only in the close shots.
