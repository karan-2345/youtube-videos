# Harmonic Drive · Visual Curve

## Stage A · revised audio ready for review
- New branch codex/harmonic-drive, folder from kit/new_short.py. No earlier handoff.
- Latest direction takes precedence on duration. Aim for 35–45 s, 9:16 at 1080 × 1920 and 60 fps, exact supplied opening line, af_heart, continuous loop.
- Read all three reference handoffs and compared covers together. Keep v2 kinetic type and full colour. No plaques, monochrome scenes or recolour pass.

## Reuse plan
- Magnetic Gears · copy the turned metal and machined edge helpers from scenes/3d/lib/metal.js and geo.js where useful. Rework the finish, cuts, reflectors and sizes for coloured steel and anodised parts. No magnet wheels or field lines.
- E-ink v2 · keep the kit’s caption layout and type rendering. Replace the copy, anchors and gestures for deforming words, two contact zones and a tooth-count reveal. Use its separate scene lighting approach.
- Vortex Rings · reuse the wraparound heroCam time convention and its idea of following marked material. Follow one physical tooth and distinguish it from a travelling contact zone.
- New · deforming cup gear, rigid annulus, oval wave generator with bearing, exploded assembly, precision robot joint, camera blocking, workshop, light rig, score and sound placements. Copper, vermilion, blue, forest green and ivory.

## Next
Await the owner’s OK on [the revised preview](renders/Harmonic_Drive_Preview_v2.mp4). Stage B starts with frame cost in every shot and full-size 1:1 still crops. Then render, scan, run pops and flash, render type, assemble, cover and run verify to ALL OK. Finish upload notes, the small library and delivery updates, and the PR into main. Do not merge.

## Issues
Direct manufacturer web pages are denied by the Cloud host list. Used the engineering references linked in facts.md. Kit setup runs in a workspace-only staging directory to leave every old Short untouched.

## Research and narration
- Eight claims checked against Harvard Edge teaching notes, Robot Hardware 03-1 and a published actuator calculation via GitHub. Direct vendor pages were unavailable. config/facts.py generates facts.md with ALL PASS.
- The fixed 202-tooth ring and 200-tooth cup give −3.6 degrees at the output for each clockwise input turn. The bend is enlarged, the marker and contact highlights are explanatory, and the motion omits load error.
- 124 words, af_heart, 39.383 s, 2,363 frames at 60 fps. Pronunciation inspected with --phonemes. End phrase spoken into the hook. Run in the isolated venv /workspace/hd-setup/venv with KOKORO_MODELS=/workspace/hd-setup/models.
- The 19 shots and still reviews are complete.

## Stills
- Built the deforming drive, arm and tooling, studio lighting, a moving camera through the loop and the captions. Magnetic Gears contributed turnedZ, ringZ, screws, metal and the NaN guard. This Short uses new profiles and flexure in splines.js, finish.js and drive.js.
- Initial isolated pitch test omitted the top reference phase. In the assembled scene that caused a half-pitch interference. Corrected both rows to the same angular origin so 50 cup pitches meet 50.5 ring pitches at the top.
- Reviewed 42 stills covering all 19 cuts. Changes include a lower highlight level, more room around the gripper, a width cap on the word groups, contact arcs projected from the real camera and a two-pitch scale at the pointer. Type-only test showed 124 words, no out-of-band group and approx. 116 px minimum side margin at spoken midpoints.
- Use CHROMIUM_PATH=/usr/bin/chromium on this machine. The installed package has no bundled browser. Explicitly set a blank favicon so the player does not request a missing asset.
- Corrected shots reviewed on a new sheet. No production frames rendered.
- Repeatable assembled-geometry test in tools/clearance.js reads the actual profiles in the Three.js scene. It sweeps one input turn in 405 poses, checks each flank corner against the opposite row, measures a minimum clearance of 0.003988 units and confirms a counterclockwise cup turn of 3.6 degrees for 360 degrees clockwise. It checks a section through the teeth, not a stress or contact-force simulation.
- Shifted the cam insertion and cup separation timing to clear the parts before sliding across the axis.

## Audio in the first preview
- 54 synthesized cues including rolling bearings, servo, short metal resonances, pinion placement and a double tick at “two teeth”. All explanatory accents are illustrative.
- Original 16-bar bed in tools/music.py. Electric tines, string pad and pulsing bass with middle percussion only. Wrapped reverb, downbeat on “bends”. Music sits 12 LU below the dry reference before ducking. SFX sit 8 LU below.
- Master measured at −14.01 LUFS and −3.09 dBTP, 1,890,400 stereo frames at 48 kHz. Seam sample step 0.0037 versus 0.193 at p99. Mixcheck reports voice above the bed and effects in all 19 shots. No listening pass.

## Preview recipe
- In this directory run python3 build.py facts, python3 build.py tts and python3 build.py export in order. Run python3 tools/quickview.py 6 after checking the stills.
- Use tools.assemble.mix on the timing dictionary, then tools.assemble.master on the returned premix path with STEMS / "master.wav". Encode the complete numbered preview sequence directly with that master. The scratch encode cut off the last picture, even though all 394 pictures were present.
- The short preview samples every sixth frame, so judge motion blur, fine tooth detail and continuous motion in the production render. The target remains 1080 × 1920 at 60 fps.

- The quick preview reported no shader errors or warnings. Reviewed the opening every 0.2 s and sampled the rest. The first title could be measured before the web font finished loading on an individual worker. Preload Barlow, then initialise type. Re-captured the “wave” and count frames and checked them in a single sheet.
- Preview encoding uses 10 fps PNG input, H.264 CRF 20, max rate 12 Mb/s with 24 Mb buffer, BT.709 yuv420p, AAC 224 kb/s 48 kHz and faststart. Use the labelled preview, not the scratch encode.
- Before the full production run check available disk space. This Cloud workspace has a small writable layer and two CPU cores. Only disposable preview imagery and measured stems are excluded from version control, along with the normal kit caches.

## First Stage A delivery
- Review copy at [renders/Harmonic_Drive_Preview.mp4](renders/Harmonic_Drive_Preview.mp4), 35.1 MB. Branch codex/harmonic-drive. Hold for approval.
- Decoded the H.264 and AAC. 394 pictures, 1080 × 1920 at preview cadence (10 fps), 39.4 seconds. The 39.383-second audio measures −14.0 LUFS and −3.1 dBTP. One preview interval rounds up by one 60 fps frame. Production length is 2,363 frames.
- The last-to-first luminance step measured 10.09, with adjacent steps of 10.05 and 11.86. Checked the edited titles and the loop on a final contact sheet.
- Pending full-frame checks, production master and delivery assets. No PR until Stage B.


## Stage A revision 2 · calmer narration and quiet effects
- [Current review MP4](renders/Harmonic_Drive_Preview_v2.mp4). No changes to the picture, narration text, voice identity, music composition or shot design. Hold for approval before Stage B.
- Re-directed all 29 phrases. Softer stress, narrower inflection, smaller pitch rises and a slightly lower register. Median voiced pitch went from 195 to 184 Hz, spread from 4.32 to 3.15 semitones. The mix now tames strong consonants, syllable peaks and loud sentence starts. The loudest 200 ms sentence opening was 5.94 dB above the median of the other word openings, now 1.84 dB.
- Removed the sustained servo, bearing, sweeps, rumble and ringing effects. Only 10 short damped taps remain. Measured zero on the effects stem between those events. The effects-to-voice RMS ratio fell from −13.1 to −36.9 dB. Music waveform correlation 0.999989 before mastering, with the same score and speech ducking.
- Rebuilt the narration, word times, anchors, effects and master. 124 words, 2,363 production frames. Largest word onset change 12 ms, under one 60 fps frame. The review MP4 copies all 394 picture samples from the first preview and replaces only the audio. Use the revised export and type timings for the full render.
- Master −14.00 LUFS, −3.89 dBTP. Decoded review copy −13.9 LUFS, −4.0 dBTP. Master loop step 0.00029. Checked by measurement, no listening pass. Latest preview remains 10 fps.
