# Ink sticker Short: handoff

There are two finished versions of the same film: `renders/final/inksticker_short.mp4` (the first, untouched) and **`renders/final/inksticker_short_v2.mp4`**
(the new look, 2026-12-27; its own cover, captions file and `upload_v2.md`). The code is version 2's; version 1's is in git before the commit "v2: colour,
light, kinetic captions". Notes from here to "Version 2" describe version 1 where they speak of plaques, slate and the wording of titles.

**Hook:** "Touch this blank sticker with a phone and a picture appears, and when the phone leaves, the picture stays, even though there's no
battery inside." 72.53 s (4352 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (`heroCam(u)`, `heroTap(u)`,
u = t in the hook, u = t - D at the end).

The user asked for a battery-free E-ink sticker told as a mystery that engineering solves, one problem at a time: no people, no formulas, a phone
that moves by itself, macro to micro, and a practical use at the end.

## Story and shots
hero (NO BATTERY / IT STAYS), thin (NO BATTERY INSIDE) ->
1. WHERE'S THE POWER? xray (the skin turns clear, the coil comes up), coilrun (AN ANTENNA), fieldon (MAGNETIC FIELD), flip (13.56 MILLION TIMES A
   SECOND), electrons, chip (THE CHIP WAKES UP), code (1 / 0), bits (THE PICTURE, BIT BY BIT)
2. TOO LITTLE POWER TO GLOW: dark, sun (IT REFLECTS LIGHT), explode (four names), dive, inside (A HUMAN HAIR, WHITE: + / BLACK: -), pull (OPPOSITES
   ATTRACT), push, pixels (PIXEL BY PIXEL)
3. WHAT HOLDS THE PICTURE? gone, drift (IF NOTHING HELD THEM), chains (POLYMER CHAINS), gap (TOO BIG FOR THE GAP), press, release (UNTIL A NEW FIELD)
-> both (BOTH STAY PUT, NO POWER), switch, called (BISTABLE), shelf (NEW PRICE, NEW PRODUCT, BLANK AGAIN), last.

## How it works
- `tools/picture.py` draws the 320 x 416 one-bit pictures (`assets/img`). `tools/capsim.py` simulates 1500 particles in a capsule and records three
  runs (`assets/sim`: `swap` mixed, then sorted by the field; `flip` black up to white up; `loose` drifting back to grey). Both take seconds.
- `lib/sticker.js`: the whole sticker. `show({a, b, t})` writes picture b over a (each pixel goes black, white, new); `xray(u)`, `explode(gap)`,
  `bend(k)`, `electrons(...)`. `lib/phone.js`, `lib/field.js` (lines followed through the real field of a rectangular loop), `lib/micro.js` (capsules,
  electrodes, hair), `lib/nano.js` (chains as sums of bending modes that may not enter a particle), `lib/shelf.js`, `lib/studio.js`.
- `Sticker.js`: every shot is a camera (`cam`), a light (`LIT`, `lightsFor`) and the state of the parts (`update`). The dive and the way back
  dissolve between two sets (`mixAt`).
- The field's clock (`FQ`) and the code's (`RATE`, `CODE`) are repeated in `tools/sfx.py`: change both together. RATE stays under 6 a second, so
  the flicker is flash-safe.

## Decisions
- White is the positive one, as on E Ink's own explanation page. Their Carta page says the opposite, which is why upload.md mentions it.
- "The oil hides long polymer chains" is E Ink's patented explanation (US 7,170,670), not the only one.
- Hooks not used: "This sticker has no battery, yet when a phone comes close, a picture appears, and when the phone leaves, the picture stays." and
  "There is no battery in this sticker, so how did a phone just draw a picture on it that never switches off?"

## Measurements
- 4352 frames, 72.533 s, 1080 x 1920, 60 fps, H.264 (two passes, 92 MB) and AAC 48 kHz. Render: about 2 h with 4 workers, plus 40 min of fixes.
- Sound: -13.9 LUFS, true peak -3.4 dBFS, no click at the loop (step 0.04 against 0.12 between ordinary neighbours in the same music).
- `tools.scan`: no black or frozen frames; loop seam 1.64 against 1.68 for an ordinary step. The four jumps it lists are meant (code digits,
  the toggle, two phone screens). `tools/flash.py`: 3 % of the picture at worst (limit 25 %).
- Captions equal the script, 235 words. `facts.md`: ALL PASS, 17 claims. The sound was checked by measurement only, not by ear.

## Fixed late (worth knowing for the next one)
- The copper traces were inside out, so only their edges showed; the coil looked like thin grey lines until then.
- The mastering limiter delays the sound by 5 ms, which would have clicked at the loop: `master()` now works on the wrapped loop.
- Two cuts between nearly the same framing (pull to push, press to release) looked like hiccups, so each pair is one camera move now.
- The counter's flecks came from a stretched noise and looked like worms: they are separate mineral grains now (`STONE` in `studio.js`).
- One frame at 71.97 s showed the counter's mirror-like underside: its top was two huge triangles, and the software renderer flips one whose corner crosses the
  camera's plane. The counter is tiled now.
- The dive flashed too much (47 % of the picture, limit 25 %): it goes into the calm area beside the leaf now (`EYE`), with less contrast on the way (`uSoft`).
- The hair vanished in one frame while still in the picture: it lifts away now (`hairUp`).
- Electrons far out of focus became little flowers (one dot per blur tap): less blur in that shot.

## Simplified or exaggerated (also in upload.md)
The phone needs NFC and an app, and a real tag takes a few seconds. Field, electrons and code are slowed down; electrons only slosh, far less than
drawn. Layers drawn thicker, particles bigger and far fewer. One chip stands for two. The polymer chains are one of several things that keep the
ink in place. Sources were read through search summaries, since the pages couldn't be opened from the session.

## Version 2: the new look
The user liked the animation and the story but found the picture "too dull, monochromatic and lifeless", and disliked the red plaques and the red pill behind
the spoken word. Script, voice, timing, shapes, particle runs and the sound's levels are the same.
- **Every place has its colours** (`PALETTE`, `LIT`, `lightsFor`): green linoleum desk in low sun with a window's leaf shadow, terracotta pot and cup;
  green circuit film with burnished copper under amber light; petrol-blue oil with a warm rim; apricot haze for the polymers; a sky-blue wall with a copper
  toggle; a cafe in oak, tiles and copper. The sticker's own picture stays black and white, and so do the pigment particles.
- **The hook:** the phone is already there in frame 0 with a colour butterfly (`tools/colour.py` paints it from the one-bit picture), the picture turns
  black and white on the phone and grows on the sticker from 1.1 s. NO BATTERY is painted on the desk and lit by the scene.
- **Energy** is amber light from the field's own clock (`wave`), on the copper it reaches; charges are + vermilion and − sky blue, shown on few balls and
  only while the voice speaks of them.
- **Lettering** is a layer of its own (`lib/type.js`, `overlay.css`, `config/captions.py`, `tools/typelayer.py`), Barlow, nothing behind it. The title of
  each scene acts out its meaning: POWER goes dark, OPPOSITES / ATTRACT meet, WAKES UP lights with the chip. Seven old titles that said what the
  voice says are gone.
- `runtime.js` maps tones neutrally (`tone: 'neutral'`), so colours keep their hue; there is no grade over the film.
- Sound: only three cues in the hook moved, to where the picture now appears.

### Commands that changed
`python3 -m tools.render_shots 4` (picture only) -> `python3 -m tools.typelayer` -> `python3 -m tools.assemble` -> `python3 -m tools.cover` -> `python3 tools/verify.py`;
`python3 tools/refs.py <video> <dir>` and `python3 tools/compare.py` make the before-and-after sheets in `renders/final/v2_review`.
A wording or timing change of a caption needs only the last four.

### Measurements of version 2
- 4352 frames, 1080 x 1920, 60 fps, 72.53 s, the same length as the first version. With captions 92.6 MB, titles only 92.6 MB, silent 90.2 MB (two passes).
- Render: about 2 h in 4 processes, 20 min to redo four shots, 5 min for the two lettering layers, 15 min to encode.
- Sound: master -13.9 LUFS, true peak -4.5 dBTP (-3.4 in the finished file). Checked by measurement only, nobody has listened to it.
- `tools.scan`: no black or frozen frame; the jumps left are the code flicker, the toggle and the phone's screens. Loop seam 2.58 against an ordinary step of 2.48.
- `tools/flash.py` on the captioned file: 7 % of the picture at worst (limit 25 %). `tools/verify.py`: ALL OK, 235 of 235 words on screen in 59 groups.
- Repaired after the first full render: the leaf shadow vanished in one frame when the light's mask was switched (now blended), and four frames
  next to a cut were half out of focus because the focus followed the blur sample's shot and not the frame's (`cur` in `look`).
