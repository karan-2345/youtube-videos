# Magnetic gear Short: handoff

**Hook:** "These two gears never touch, yet one is turning the other through nothing but air."
71.97 s (4318 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (`heroCam(u)`, u = t in the hook, u = t - D at the end).

The user asked for magnetic gears as an engineering story: solve one problem, meet the next, and arrive at the real coaxial machine. No people, no
formulas, cinematic metal, exploded views, cross sections, visible fields, slow motion in the air gap, subtle mechanical sound.

## Story and shots
hero (THEY NEVER TOUCH, a card slides through the gap), gap (NOTHING BUT AIR) ->
1. teeth (TOOTH AGAINST TOOTH), heat (IT GETS HOT, IT NEEDS OIL), wear (IT GRINDS ITSELF AWAY) -> swap (SWAP TEETH FOR MAGNETS), poles (OPPOSITE POLES
   PULL / MATCHING POLES PUSH), drag (NO CONTACT)
2. weak (ONLY A FEW MAGNETS PULL), slip (THE GRIP IS WEAK) -> inside (ONE INSIDE THE OTHER), every (NOW EVERY MAGNET PULLS)
3. same (THEY'RE LOCKED TOGETHER), speed (1 TURN IN, 1 TURN OUT) -> big (8 BIG INSIDE), small (44 SMALL OUTSIDE)
4. fight (PUSH = PULL), sits (THE FORCES CANCEL) -> ring (26 PIECES OF STEEL, THEY NEVER MOVE; exploded view), flow (STEEL GUIDES THE FIELD), help (THE
   HELPERS GET THE PULL), hop and nudge (slow motion), ratio (a counter: INSIDE 5 1/2, OUTSIDE 1), strong (the housing opens: SLOW AND STRONG)
-> over (OVERLOAD!, NO TOOTH TO SNAP), slipin (IT JUST SLIPS, ...AND CATCHES HOLD AGAIN), last.

Film convention: red = north, blue = south, for the pole that faces the gap; white arrows push the way the ring should turn, red ones against it.

## How it works
- **The field** (`tools/magnet.py`, `python3 -m tools.magnet`, 10 s): two-dimensional magnetostatics on a grid, iron that does not saturate. The iron never
  moves relative to the grid, so the field is an exact sum over four harmonics of each rotor's angle. Solutions: `pair`, `lock` (16 + 16), `cancel` (8 + 44, no
  steel), `gear` (with the 26 pieces), `open` (the gear's sizes without them, to melt the lines into the steel). They live in `renders/cache/field/` (not in Git) and
  must exist before facts or rendering.
- **The lines** (`lib/field.js`): the solutions are summed on the GPU for the angles of the instant; contours of the vector potential are the field lines, the
  scalar potential colours them and runs the pulses. The arrows and the glow of each steel piece come from the same solution.
- **No strobing**: lines that move about half their spacing in a frame flicker or seem to run backwards. Every shot's line spacing is chosen for its speed, and
  `lodOf()` keeps only every third line when a wheel speeds up. `python3 tools/strobe.py` prints the movement for every shot (aim: under 0.45).
- **No single-frame jumps**: `tools/pops.py` found the steel pieces flashing white in one frame, a wheel that started and stopped dead, arrows and a heat glow that
  popped in, and the paper card switched on before the loop point. All of them now rise or slide in from nothing. What it still lists are cuts, counters and
  magnets that land.
- **The clock** (`clocks()` in `tools/export.py`): every angle of every wheel at 240 samples a second, read by the picture and by the sound (`spin`, tooth clicks, slips, hops).
- `lib/gears.js`, `geo.js`: all the machines. `lib/metal.js`: materials. `lib/studio.js`: the room.

## Decisions
- 8 big magnets (4 pole pairs), 44 small ones (22), 26 pieces: they follow the rule in the sources (pieces = sum of the pole pairs, ratio = 22 / 4 = 5.5). They are not
  claimed to be the numbers of the machine of 2001: that could not be confirmed.
- "Mostly to the small magnets that help": in the solution 82 % of the push goes the right way with the steel and 50 % without it.
- Hooks not used: "This gear has no teeth, and that is why it can never break one." and "A ring of steel that never moves makes this gearbox work."

## Measurements (2026-12-26)
- 4318 frames, 71.97 s, 1080 x 1920, 60 fps. Captioned file 91.8 MB (two passes), clean one 92.7 MB. `python3 tools/verify.py`: ALL OK.
- Sound -13.9 LUFS, true peak -3.7 dBTP. Checked by measurement only. The voice sits at -21 to -24 LUFS in every shot, effects at -29 to -40, music at -36 to -43.
- `tools.scan`: no black or frozen frames, no jump that isn't a cut; loop seam 4.66 against an ordinary step of 4.67. `tools/flash.py`: 7 % at worst (limit 25 %).
- Captions: 233 steps for 233 words, 118 px; the .srt equals the script.
- Full render 101 min with 4 workers (ss 1.25). The dearest shots are ratio (13 s a frame: up to 14 blur samples), strong and slip.

## Simplified or exaggerated (also in upload.md)
The order of the problems is a teaching order. Heat on the teeth is exaggerated and says so; the wear is a time-lapse. "Any work" is rounded: the far magnets do very
little. The pull moves on smoothly from piece to piece. The gear catches hold again once the overload goes. The shafts still have bearings that touch. Most sources were
read through search summaries, since the pages couldn't be opened from the session.
