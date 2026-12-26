# Ink sticker Short: handoff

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
