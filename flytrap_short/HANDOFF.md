# HANDOFF: "This plant can count" (the Venus flytrap Short)

## Status

**Delivered 2026-12-14.** `renders/final/flytrap_short.mp4`: 3899 frames, 64.98 s, 1080x1920, 60 fps, 85 MB.
Master -13.9 LUFS integrated, true peak -1.7 dBTP, LRA 2.2 LU. SRT text equals `narration.py` (17 cues, 201 words).
Loop seam (exact last frame vs frame 0): mean diff 2.2 levels, against 1.1 for an ordinary step (frames 0 -> 1).
Full render: 3 workers at ss=1.5, 5893 s (0.66 frames/s; the bog's grass and the finger make it slower than ice_short).
Audio was checked by measurement only.

The user sent an idea card ("The Plant That Can Count": the Venus flytrap counts trigger-hair touches) and asked for
everything on the hook, strong storytelling, top animation quality, and prompts that make people comment, like and
share. They also allowed real footage or images; stock and archive hosts are blocked by this environment's network,
so the whole film is 3D. Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 201 words, 65.0 s)

| Beat | What happens on screen |
|---|---|
| hook | Frame 0: a green blowfly is already walking on an open red flytrap, a counter reads "0 TOUCHES". Its leg bends a trigger hair: a cyan pulse sweeps the lobe, "1". It walks on, touches a second hair: "2" turns red, "SNAP!", the trap slams on the word "slams" with the fly inside. |
| snap | The snap again in slow motion (×20) with a stopwatch to 0.100 s, then bars SNAP 0.1 s vs BLINK 0.3 s; a cross-section of the lobes with glowing profiles, "BENT OUTWARD" (cyan) flips to "FLIPS INWARD" (orange). |
| why | A wider bog: the traps, a dead black one, "EVERY SNAP COSTS ENERGY" with a draining battery; rain: a drop hits one hair, "1", "NOTHING HAPPENS", a 0:30 timer runs out and the counter fades back to 0. |
| five | Inside the closed trap from above: the fly kicks, the counter climbs 3, 4, 5 (each kick a pulse); "REAL FOOD"; a side cutaway: the trap fills with digestive juice. |
| nerve | "NO BRAIN"; the pulse runs across the leaf like a wave with a spike trace ("ELECTRIC PULSE", "LIKE A NERVE"); 1873: a sepia Victorian lab bench, a flytrap wired to a galvanometer ("CHARLES DARWIN'S IDEA"); a fly walks inside and the camera whips to the dial as the needle jumps. |
| digest | A week of days and nights in a few seconds ("DAY 1 → 7"); the trap opens on an empty shell ("EMPTY SHELL"). |
| end | A finger pokes trap B twice: it counts 1, 2 and snaps ("EVER POKED ONE?", "SEND TO THAT FRIEND"); the shell blows off the hero trap and a new fly flies in and lands where frame 0 begins (loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): two touches close the trap and five start digestion (Böhm et
  al. 2016, Current Biology); the first touch is remembered about 30 s (Suda et al. 2020, Nature Plants; Böhm gives
  15-20 s); the snap takes about 0.1 s by snap-buckling (Forterre et al. 2005, Nature); a blink 0.1-0.4 s
  (BioNumbers); Burdon-Sanderson's 1873 galvanometer experiment proposed by Darwin (Proc. Roy. Soc.; Darwin
  Correspondence Project); digestion 5-12 days, the shell left. Web pages could not be fetched from this environment;
  facts come from search summaries quoting them.
- **Simplified:** "every hair this fly touches" means the six or so trigger hairs, not the rim's teeth; at five the
  digestion genes switch on and the juice comes over the following hours (the film shows it at once); "like a nerve"
  (plant action potentials are slower and carried partly by other ions); "half a minute" (30 s in one study, 15-20 s
  in another); the galvanometer is drawn as a needle meter (Thomson's used a mirror and a spot of light) and the
  scientist is not drawn; the fly is a generic blowfly (wild traps mostly catch ants and spiders).
- **Hook:** the fly is already walking in frame 0 and the counter shows the promise ("0 TOUCHES"); the payoff (the
  snap) lands at 5.97 s on "slams". The camera follows the fly at macro distance with depth of field.
- **Engagement:** the last beat asks a question everyone can answer ("if you've ever poked one... tell me in the
  comments") and names who to share it with ("send this to the friend who still does it"), with on-screen boxes; the
  pinned comment in `upload.md` asks the same.
- **Look:** a procedural flytrap (`lib/trap.js`: lofted lobes with a snap-buckling state blend, red glandular inner
  face, teeth, trigger hairs, an action-potential shader pulse spreading from a hair), a blowfly with a walking rig and
  bristles (`lib/fly.js`), a bog with moss, grass, pitcher plants and sundews and rain (`lib/bog.js`), water drops and beads in a fresnel shader,
  the 1873 lab, the finger and the juice (`lib/props.js`). The finger (rebuilt at the user's request) is a
  parametric fingertip: wider than deep, a full pad, a slight bend at the last knuckle, a fingerprint whorl, palm
  creases and back wrinkles at the knuckle, skin lines and pores, a warm light-through-skin glow, and a separate
  domed nail plate with thickness (pink bed, pale half-moon, ivory free edge, faint ridges, gloss). It enters from
  the top of the frame, presses hair 1 and hair 2 with its pad and flinches up out of frame as the trap snaps. Depth of field, motion blur, bloom and grain from `scenes/web/runtime.js`.
- **Loop:** the hero trap's state, the shell and the sun are periodic; the closing shot keeps the hook camera's own
  path (keys at negative time) so the fly's landing becomes frame 0; trap B is closed at both ends. The music is 28
  bars of 4/4 (Am-F-Dm-E), drums only from "five" to the end of "nerve"; reverb and SFX tails wrap onto the start.

## Files

| Path | What |
|---|---|
| `scenes/3d/Flytrap.js` | the timeline: shots, cameras, the fly's walk and flight, overlays |
| `scenes/3d/lib/trap.js` | the flytrap: lobes, states (open / snapped / sealed), teeth, hairs, pulse shader, juice |
| `scenes/3d/lib/fly.js` | the blowfly: body, eyes, wings, legs with a tap override, bristles |
| `scenes/3d/lib/bog.js` | moss, grass, pitcher plants and sundews, sky and sun, rain streaks and resting drops |
| `scenes/3d/lib/props.js` | the 1873 lab (bench, galvanometer, wires), the finger, the digestive juice |
| `tools/sfx.py`, `music.py` | buzz, snaps, zaps, count ticks, rain, crickets, lab clock and needle; a 4/4 pizzicato and celesta bed |
