# Harmonic Drive · Visual Curve

## Stage B · final ready
- [Captioned MP4](renders/final/harmonic_drive_short.mp4) · [Clean MP4](renders/final/harmonic_drive_short_clean.mp4) · [Cover](renders/final/cover.png) · [Upload notes](renders/final/upload.md) · [Subtitles](renders/final/captions/harmonic_drive_short.srt)
- New branch codex/harmonic-drive, folder from kit/new_short.py. No earlier handoff.
- Latest direction takes precedence on duration. Aim for 35–45 s, 9:16 at 1080 × 1920 and 60 fps, exact supplied opening line, af_heart, continuous loop.
- Read all three reference handoffs and compared covers together. Keep v2 kinetic type and full colour. No plaques, monochrome scenes or recolour pass.

## Reuse plan
- Magnetic Gears · copy the turned metal and machined edge helpers from scenes/3d/lib/metal.js and geo.js where useful. Rework the finish, cuts, reflectors and sizes for coloured steel and anodised parts. No magnet wheels or field lines.
- E-ink v2 · keep the kit’s caption layout and type rendering. Replace the copy, anchors and gestures for deforming words, two contact zones and a tooth-count reveal. Use its separate scene lighting approach.
- Vortex Rings · reuse the wraparound heroCam time convention and its idea of following marked material. Follow one physical tooth and distinguish it from a travelling contact zone.
- New · deforming cup gear, rigid annulus, oval wave generator with bearing, exploded assembly, precision robot joint, camera blocking, workshop, light rig, score and sound placements. Copper, vermilion, blue, forest green and ivory.

## Next
Owner review and merge of `codex/harmonic-drive` into `main`. The captioned MP4 is the publishing copy. The clean version retains the animated titles and audio. The silent copy, stems and intermediate footage stay out of Git.

## Issues
Direct manufacturer web pages are denied by the Cloud host list. Used the engineering references linked in facts.md. Kit setup runs in a workspace-only staging directory to leave every old Short untouched.
- After verification the duplicate scene intermediate was cleared for disk space. In this workspace `python3 -m tools.render_shots 2` joins the retained shot pieces without rendering them again. Rebuild the transparent layers if re-encoding.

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
- [Approved review MP4](renders/Harmonic_Drive_Preview_v2.mp4). No changes to the picture, narration text, voice identity, music composition or shot design.
- Re-directed all 29 phrases. Softer stress, narrower inflection, smaller pitch rises and a slightly lower register. Median voiced pitch went from 195 to 184 Hz, spread from 4.32 to 3.15 semitones. The mix now tames strong consonants, syllable peaks and loud sentence starts. The loudest 200 ms sentence opening was 5.94 dB above the median of the other word openings, now 1.84 dB.
- Removed the sustained servo, bearing, sweeps, rumble and ringing effects. Only 10 short damped taps remain. Measured zero on the effects stem between those events. The effects-to-voice RMS ratio fell from −13.1 to −36.9 dB. Music waveform correlation 0.999989 before mastering, with the same score and speech ducking.
- Rebuilt the narration, word times, anchors, effects and master. 124 words, 2,363 production frames. Largest word onset change 12 ms, under one 60 fps frame. The review MP4 copies all 394 picture samples from the first preview and replaces only the audio. Use the revised export and type timings for the full render.
- Master −14.00 LUFS, −3.89 dBTP. Decoded review copy −13.9 LUFS, −4.0 dBTP. Master loop step 0.00029. Checked by measurement, no listening pass. Latest preview remains 10 fps.

## Stage B · approved
- Keep the revised voice, music and quiet effects. Softened the strip light reflections by 12%, nudged metal roughness up 0.022 and reduced bloom, leaving exposure and base colours alone.
- Facts rechecked and the approved audio timings exported. The owner requested the final with no further preview.
- Production driver on this Cloud computer uses CHROMIUM_PATH=/usr/bin/chromium, EGL_PLATFORM=surfaceless, LIBGL_ALWAYS_SOFTWARE=1, ANGLE_BACKEND=gl-egl and LP_NUM_THREADS=1 per worker. Shot timing at ss=1.25 on 2 workers estimated 123 minutes. No shader errors.
- Inspected 1:1 crops from every shot, softened the macro tooth bevel and rechecked the changed shot. Started the full 2,363-frame render. Follow with scan, pops, flash, type, assembly and cover.
- The first render took 177.1 minutes. No blank frames, stalls or unexpected cuts. Flash passed. A detail sheet around a motion flag at 25.78 s showed the ring passing through the cup for a few frames. Paused before encoding. In `lib/shots.js` the cup now moves fully forward before the two parts move apart vertically, then eases back once their projected radii clear.
- Reviewed the fix at 1:1. Ran `python3 -m tools.render_shots redo count` for its 278 frames (13.9 min), then scan, pops and flash in order. All 2,363 frames present, no black frames, freezes or unexpected jumps. Seam 2.13, adjacent step 2.14. Checked the remaining non-cut flags on sheets. They track normal detail motion and the cup sliding out and easing back. Flash worst 12%, OK. Resumed the type layers and two-pass encode using temporary storage for the transparent layers.

## Final checks
- `python3 tools/verify.py` reported **ALL OK**. Each MP4 decodes all 2,363 frames at 1080 × 1920, 60 fps, 39.383 s. Captioned and clean each 92.2 MB, silent 90.9 MB. BT.709 H.264 with stereo 48 kHz AAC on both sound versions.
- Matched all 124 words in 39 groups to the narration. All 12 SRT cards match the script. Reviewed 60 frames from the captioned file in five contact sheets, including both ends, and checked the 1080 × 1920 cover with its 3:4 crop. The captioned flash check returned OK at 5%.
- Captioned seam 4.33 against 4.12 and 4.13 adjacent steps. Sound loop step 0.0003. Decoded level −13.9 LUFS, true peak −3.9 dBTP, preview v2 and final mix correlation 0.9999. Audio checked by measurement only.
- The fixed 202-tooth ring and 200-tooth cup give the example its 100:1 reduction. The bend is enlarged and labelled. The colour, dot and contact arcs help track motion. Tooth profiles and bearing travel are simplified. See [facts.md](facts.md) for sources and limitations.
