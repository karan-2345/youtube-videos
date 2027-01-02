# The plane that flies on ionic wind: handoff

**Hook (the user's, word for word):** "This plane can fly without a propeller or a conventional jet engine. So what's pushing it forward?"
69.28 s (4157 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (u = t in `hook`, u = t - D in `last`), and the voice runs over the seam
too ("... but it did prove one thing:" -> "This plane can fly without a propeller ...").

## Story and shots
hook (one flight of the camera: the whole plane, its nose, between the wires, out behind the tail; PROPELLER and JET ENGINE are struck out) -> prop, jet, cart (what engines do: air
back, plane forward) -> **PROBLEM 1 nothing may spin** still (the propeller runs down), pull (electricity pulls a charged ball) -> **PROBLEM 2 air has no charge** neutral, wire, field,
slam (one electron, then 2, 4, 8), ions -> **PROBLEM 3 so few ions** few, across, bump (one ion is followed through the gas), flow, cart2 (IONIC WIND: the propeller's cart again, now
with wires), fly2 -> soda (the plane pulls a can up) -> **PROBLEM 4 every gram counts** weight (the skin comes off), lift, rows, pod, volts (one take through batteries, inverter,
transformer and the six-stage ladder) -> launch, level, ten, seat (ONLY 2.6% EFFICIENT) -> last.

Colour: crimson is positive, navy is negative, white is air (or a field line). Everything else keeps its real tone: the ochre pod, blue wing tips and wood of the real plane, the red running track.
In side views the plane always flies to the left and the air goes to the right.

## How it works
- `scenes/3d/lib/plane.js`: the MIT plane from the paper's figure 1 and the photographs (5 m span, two sets of four rows of wire and strip, pod, pylon, boom, tail). Uniforms: `uPeel` (skin comes off
  the ribs), `uCut` (the pod opens from the nose), `uHalf` (electrodes of the near half away), `uPos`/`uNeg` (charge colours).
- `hall.js`: the sports hall (track, court lines, curtains, trusses, low sun through the far windows, drawn pane by pane on the floor). `rig.js`: rail cart with propeller engine or
  electrode frame, and a turbofan cut open. `pair.js`: one wire and one strip in close-up with computed field lines (`tools/field.py`), ions that run along them.
- `gas.js` + `tools/gas.py`: a gas of 1900 hard-sphere molecules in a periodic box, one of them charged and pulled: its 16 bumps and the 754 that follow are real collisions, and the picture
  (each hit molecule lights up), the counter and the sound (each bump is a note) all read the same list.
- `balls.js`: spheres as impostors with their own depth (26,000 of them cost under 2 s a frame). `conv.js`: batteries and converter. `bits.js`: plates and ball, can, seat.
  `extras.js`: air round the plane, lift arrows, launcher and team, ten flight paths.
- Cameras in the plane's own frame: `inAir(c, flyAt(u))`.
- Sound: `tools/sfx.py`, loud engines against a soft hiss (13 to 20 dB apart in the mix); each struck-out word has a moment of its noise that the strike cuts off. `tools/music.py`: B minor to D major, a
  felt piano (the ion) whose notes are handed on to harp, strings and flute until they are a stream.

## Decisions
- **"No moving parts" is never said of the whole plane**, only of what pushes it: rudder and elevator move.
- "Almost 60 metres": 55 m in the paper's figures, 60 m for the hall in MIT's text. The counter on screen stops at 55.
- "No harder than a can of soda weighs": the thrust was worked out three ways (2.4 to 3.2 N) against 3.5 to 3.9 N for a full can. In the shot the can only just lifts on one edge.
- The plane is never compared to an ion thruster in the film; upload.md says what the difference is.
- The layout inside the pod is ours. The circuit (Li-Po packs, full bridge, transformer, six-stage multiplier) is the paper's.

## Simplified or exaggerated (also in upload.md and facts.md)
- Molecules, ions, electrons: slowed down, not to scale, far too many ions (both said on screen). The first ions change into others within microseconds (not shown).
- Wires, strips and field lines are drawn thicker in the close-ups, and the air is made visible.
- The launcher, the hall and the team are in the style of the photographs, not copies of them.
- The sources were read through search summaries; the pages themselves couldn't be opened from the cloud session. The paper's figure 1 and the photographs came from the user.
- In the collision shot a molecule that comes between the eye and the ion shrinks out of the way (`run()` in `gas.js`), so the ion is never lost in the crowd.

## Measurements (2027-01-02)
4157 frames in 80.6 min with 4 workers at 1.25 x supersampling (1.0 for `bump` and `flow`). Rendered again afterwards: `prop`, `cart`, `still` (air paths had corners, `ease()` in `rig.js`; the slowing blades
need 8 blur samples) and `bump` (the ion was hidden at 39.4 s). The slowest shots are the jet (15 s a frame) and the converter (10 s).
`colours.py`: coloured 6 % (its hint starts under 7: 17 s of the film are grey air with a few red ions, which is meant), backdrop 5 % (limit 22), three or more colours 0 %. Flash check: worst 22 % of the picture
(the flight between the wires in the hook; limit 25). Black or frozen frames: 0; jumps that aren't cuts: none. Loop: a step of 1.95 against an ordinary one of 1.83.
Sound: -14.0 LUFS, true peak -3.5 dBTP; `verify.py`: ALL OK, 220 of 220 words captioned, captioned film 63.9 MB. The engines are 13 to 20 dB louder than the quiet plane. The sound was checked by measurement only, nobody has listened to it.
The cover has a camera of its own (`CAM` in `tools/cover.py`); the plane is sharp and the hall soft.
