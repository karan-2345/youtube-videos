# HANDOFF: "Your eye is a 576 MP camera... with a hole in it" (the eye Short)

## Status

**Delivered 2026-12-13.** Final `renders/final/eye_short.mp4`: 1080x1920, 60 fps, 4031 frames, 67.18 s; -14.0 LUFS
integrated, true peak -2.1 dBFS (ebur128; loudnorm reports -2.2 dBTP); SRT text equals `narration.py` (201 words, 21
cues); loop seam (frame 4030 -> 0) mean difference 6.6 levels against 5.0 to 5.7 for ordinary frame steps (the
caption changes there as well); no dark frames, and every brightness jump falls on a planned cut. Full render 3506 s
on 3 workers at ss 1.5 (1.15 frames/s). Encoded at CRF 18 capped at 10.5 Mbps (8.2 Mbps average, 71 MB): uncapped,
the grass, flowers and grain made it 164 MB, over GitHub's 100 MB limit. Cover: the hook's iris with the autofocus box
locked in teal, "YOUR EYE: / 576 MP". The user hasn't said yet whether it's uploaded.

The idea came from a screenshot of an idea card ("The 576 Megapixel Camera: Your Eyes": 576 MP vs 50 to 200 MP phones,
the brain hides the blind spot and stitches 2D into 3D, robots copy it). The user asked for everything on the hook
(the first 2 to 3 s decide the reach) and for the video itself to drive likes, comments and shares.
Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 201 words, 67.2 s)

| Beat | What happens on screen |
|---|---|
| hook | Frame 0: an extreme macro of a living iris whose pupil is a 9-blade camera aperture, with a camera's autofocus box hunting round it ("IF YOUR EYE WERE A CAMERA"); the box locks teal (beep-beep), the blades snap shut on "camera" with a flash; we dive through the pupil (the retina glows through it: optic disc, vessels) and down onto the photoreceptors while a counter runs to "576 MEGAPIXELS / A FAMOUS ESTIMATE"; the eye beside a phone's camera bump at true scale, bars "BEST PHONE 200 MP" vs "YOUR EYE 576 MP" ("BEATS EVERY PHONE"); the view through one eye over a golden-hour meadow, where a black hole opens ("A HOLE / IN EACH EYE, RIGHT NOW", "BLIND SPOT") and paint creeps in over it ("YOUR BRAIN / PAINTS OVER IT"). |
| test | A test card fills the screen (+ and a red dot); the steps appear on their words ("CLOSE YOUR LEFT EYE", "STARE AT THE +", "BRING YOUR PHONE CLOSER", "UNTIL THE RED DOT VANISHES"); a 1.3 s pause for the viewer to try it. |
| hole | X-ray of the eye: the optic nerve leaving the back ("OPTIC NERVE"); down on the retina the vessels and fibres converge on the disc, which has no receptors ("NO LIGHT SENSORS / THE BLIND SPOT"); back on the card, the dot fades as "YOUR BRAIN" paints over it. |
| cta | "DID IT VANISH?": like, comment and share badges pop in on "like", "gone", "send", and a "GONE" chip (the comment we ask for). |
| fake | The meadow again ("AND THAT'S NOT EVEN THE BIGGEST TRICK"); a thumbs-up hand at arm's length, a sharp ring just above the thumbnail ("SHARP / ABOUT YOUR THUMB AT ARM'S LENGTH"), everything else goes blurry ("EVERYTHING ELSE: BLURRY"). |
| stitch | The sharp spot jumps 3 times a second leaving sharp tiles behind on a dashed path ("3 JUMPS A SECOND / STITCHED INTO ONE PICTURE"); the left and right eyes' flat pictures float apart ("TWO FLAT PICTURES") and merge into the full 3D meadow ("3D"). |
| robots | A white robot head with two glowing camera eyes ("ROBOT EYES / ARE COPYING US"); its event-camera view: only the edges that move light up ("EVENT CAMERA / ONLY SEES WHAT CHANGES", "NOT MORE ~~MEGAPIXELS~~"). |
| outro | A glass brain with both eyes and the gold visual pathway lit to the back of the brain ("THE BEST CAMERA YOU OWN", "YOUR BRAIN"); the camera flies back into the iris of frame 0, and the hook's text returns ("...when they tell you that / If your eyes were a camera..."). |

## Decisions

- **Hook (the user's top priority):** the first sentence carries two promises (a number that beats every phone, and
  a hole in the viewer's own vision right now), paid off at once by a test the viewer does on their own phone. Frame 0
  already moves: the autofocus box hunts in 4 steps a second, the aperture blades hunt with it, the camera pushes in
  and rolls slowly; the box locks at 0.83 s and the shutter snaps on "camera" (1.09 s); the dive starts at 1.67 s.
  The hunt is a stepped random value with a whole number of steps over the film (`hunt()` in `Eye.js`), so the end
  of the film is the same as frame 0.
- **Engagement:** the test is interactive (pause included), and the call to action is tied to it: comment the word
  "GONE" if the dot vanished, send it to a friend "who won't believe it". The same ask is in the description, Reels
  caption and pinned comment.
- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): Clark's 576 MP estimate; 200 MP phone sensors (ISOCELL HP1);
  the optic disc has no photoreceptors and is filled in; the fovea is about 2 degrees (a thumb at arm's length);
  2 to 3 saccades a second; stereopsis; event cameras (AMI-EV, Science Robotics 2024). Web pages could not be fetched
  from this environment; facts come from search summaries quoting them.
- **Simplified:** 576 MP is a famous back-of-envelope estimate for the whole field (labelled "A FAMOUS ESTIMATE" on
  screen), not a pixel count; "a hole in each eye" is each eye on its own (with both open they cover each other's
  gap); sharpness falls off gradually, not at a ring's edge; "stitches" is the everyday picture; event cameras copy
  the retina's "report changes" idea, not the brain; the robot, meadow and brain are illustrations.
- **Look:** an iris with relief, crypts and fibres and a 9-blade aperture for a pupil (`lib/eye.js`); a retina of
  instanced photoreceptors with vessels and the optic disc (`lib/retina.js`); a golden-hour world with lit clouds,
  snowy ranges, forested hills, a patchwork of fields with hedgerow trees, wind turbines, 76k grass blades, 5600
  flowers, butterflies and birds (`lib/world.js`); the view through an eye (sharp spot, blur, blind spot, saccades,
  event camera) as a post shader (`lib/view.js`); a skin-shaded hand, a phone and a robot made with SDF meshing
  (`lib/props.js`); a glass brain with gyri and the visual pathway (`lib/head.js`).
- **Sound:** 96 synthesized cues (`tools/sfx.py`): focus-motor ticks and a focus-confirm beep-beep, shutter, flash,
  the dive, counter ticks, wind and birds, heartbeats in the test pause, servos and blips for the robot. Music
  (`tools/music.py`): a curious electronic bed in A minor, 28 bars, drums only between the x-ray and the brain, a
  hush during the test pause; the reverb tail wraps onto the start.
- **Bugs met (see CLAUDE.md lessons):** `smoothstep(e0, e1, x)` with e0 == e1 (a uniform at 0) gave black frames; an
  SDF rounded box's radius adds to every side (the robot's "thin" face plate was 3 cm thick and hid its eyes);
  per-vertex random displacement on non-indexed geometry cracks the tree canopies; a Python function named `zip`
  shadowed the builtin.

## Files

| Path | What |
|---|---|
| `scenes/3d/Eye.js` | the timeline: sets, shots, cameras, overlays (autofocus box, bars, steps, badges) |
| `scenes/3d/lib/eye.js` | the eye: iris + aperture pupil, sclera, cornea, optic nerve (x-ray) |
| `scenes/3d/lib/retina.js` | photoreceptors, fibres, vessels, the optic disc |
| `scenes/3d/lib/world.js` | sky, mountains, hills, fields, trees, turbines, grass, flowers, butterflies, birds |
| `scenes/3d/lib/view.js` | the view through an eye: fovea, blur, blind spot, saccade tiles, event camera |
| `scenes/3d/lib/props.js` | the phone, the test card, the robot head, the hand |
| `scenes/3d/lib/head.js` | the glass brain, the eyes and the visual pathway |
| `scenes/3d/lib/studio.js` | the dark studio for the phone and robot shots |
| `tools/sfx.py`, `music.py` | effects and music |
| `renders/final/` | `eye_short.mp4` (captioned), `.srt`, `cover.png`, `upload.md` |
