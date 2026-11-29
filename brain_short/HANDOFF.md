# HANDOFF: "Your brain runs on lightbulb power"

## Status

**Delivered 2026-11-29.** Final `renders/final/brain_short.mp4`: 1080x1920, 60 fps, 4226 frames, 70.43 s, 79 MB
(x264 crf 18 capped at 10 Mbps: uncapped it was 217 MB because of the fine neuron lines and grain); -13.9 LUFS integrated,
true peak -1.7 dBFS (ebur128); SRT text equals `narration.py` (197 words); loop seam (frame 4225 -> 0) mean difference
1.34 levels against 0.79 for an ordinary frame step. Full render 1546 s on 3 workers at ss=1.5 (2.73 frames/s).

The user gave the topic as a screenshot of Meta's Page assistant idea ("Your Brain Runs on Lightbulb Power": 20 W,
a dim lightbulb, 86 billion neurons, more than a supercomputer) and asked for "a very good and clean animation". The
hook is written in the house style from that idea. Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 197 words, 70.4 s)

| Beat | What happens on screen |
|---|---|
| hook | An old bulb swings in a dark studio; its filament is a glowing brain ("20 WATTS", "YOUR BRAIN, RIGHT NOW", "≈ ONE DIM LIGHTBULB", the bulb flickers on "dim"); a supercomputer hall glimmers far behind it ("MILLIONS OF WATTS"); the camera dives into the brain (warm flash). |
| inside | A forest of neurons (pyramidal cells, tapered dendrites, myelinated axons): "86 BILLION" counts up, "≈ 10 FOR EVERY PERSON ALIVE"; the hero cell's links grow out to hundreds of far cells ("THOUSANDS"); the camera pulls far back as a web lights up ("100 TRILLION CONNECTIONS"). |
| spark | Fly-in and a chase along the hero's axon behind its pulse ("UP TO 400 KM/H", "≈ 250 MPH"); a wide view with every pulse turning warm ("EVERY PULSE COSTS ENERGY"); a dive into the axon's skin: a cross-section of the membrane, pumps carrying sodium (gold) out three at a time and potassium (violet) in, each stroke a warm flash ("SODIUM (SALT)", "PUMP", "PUMPED BACK OUT"). |
| hungry | An anatomical glass figure (skin grain, contour lines, a scan line sweeping up it; inside a frosted skeleton and the whole nervous system, pulses running up the nerves to the brain, amber once energy is named), the camera travelling from the head down to the full figure: bars "WEIGHT 2%", "ENERGY 20%", amber specks rising from the whole body into the head; the studio goes to night ("EVEN WHILE YOU SLEEP"). |
| super | Down the aisle of a supercomputer hall (blinking status lights, perforated floor), a crane up over the rows ("OVER 20 MILLION WATTS"); one bulb with a brain in it, then the camera rises over a field of a million bulbs ("× 1,000,000", "ROUGH ESTIMATE", a ring on the one in the middle: "ONE BRAIN · 20 W"). |
| secret | The neuron forest again, almost dark: only a few cells fire ("< 1% OF NEURONS FIRE AT ONCE (ESTIMATE)"). |
| end | A warm flash, out of the brain, back through the glass to the swinging bulb, which is frame 0 again (the loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS). Web pages could not be fetched from this environment; facts
  come from search summaries quoting the sources (listed in facts.py and upload.md).
- **Simplified:** "one dim lightbulb" = an old 20 W filament bulb; "salt" = sodium ions; the supercomputer comparison
  uses NIST's order-of-magnitude "the brain is about an exaflop" (labelled "ROUGH ESTIMATE"); "a million times" is
  20 W vs Frontier's 20 MW (today's No. 1, LineShine, draws ~42 MW, about 2 million times); "< 1%" is Lennie's (2003)
  estimate for the cortex, labelled "(ESTIMATE)". The neurons, pumps and ions are drawn for clarity, not to scale.
- **Look:** blue-black studio, warm tungsten amber for watts and energy, cool cyan for the brain's signals. New in
  `scenes/3d/lib/`: `brain.js` (a brain as one distance field with noise-carved gyri and sulci, a filament/neural
  glow shader), `bulb.js` (blown-glass lathe, screw base, socket, cord, halo), `neurons.js` (a forest of neurons with
  procedural, deterministic firing along the axons; far field; growing links; web), `membrane.js` (bilayer
  cross-section, sodium-potassium pumps, ions on pump-stroke clocks), `hall.js` (supercomputer hall with shader
  status lights; a field of a million bulbs that averages to a glow below a pixel). The glass figure is `fat_short`'s, given fingers, kneecaps, collarbones and a detailed glass shader; `anatomy.js` adds
  the skeleton and the nervous system inside it, each part hung on its bone.
- **Revision (2026-11-29, user feedback):** the first body shot was a plain smooth mannequin ("no texture and
  detailing"). It was rebuilt as above and only its frames (2163-2625) re-rendered and spliced into `renders/scene.mp4`.
- **Revision 2 (face):** the head is now sculpted (eye sockets, eyeballs with corneas, almond-shaped lids, brow ridge,
  nose bridge/tip/wings/nostrils, lips with a cupid's bow and mouth line, chin, jawline, cheekbones, ears with their
  bowls and lobes, neck muscles, Adam's apple; `headDetail()` in `body.js`) and meshed separately at 1.5 mm (the body is
  4.6 mm; the seam sits on a glass contour line). A frosted skull (cranium, eye sockets, cheekbones, upper jaw with the
  nose opening, lower jaw, 28 teeth) sits inside it. The close-up opens on a front three-quarter view of the face.
  `?faceonly&cam=x,y,z,tx,ty,tz` in the player hides the anatomy and sets the camera, for checking the sculpt.
- **Loop:** the bulb's swing (12 cycles), the camera's orbit and the brain's turn are periodic over the film; the
  last shot pulls back out of the brain along the hook's own camera into frame 0. The bulb hum runs to the last
  sample and restarts in phase at 0; the music is exactly 28 bars and its tails wrap onto the start.
- **Bugs met:** the far-field glow points were 8x too big (a blue wash); `pow(x, 2.)` with negative x avoided
  everywhere (squares written as `x * x`); the TTS cache key now includes the phonemes, so an `IPA_FIXES` change
  re-synthesizes (it didn't before).
