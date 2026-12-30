# Directional sound Short: handoff

**Hook:** "At this party, only one person can clearly hear the music, even though everyone is standing in the same room."
71.52 s (4291 frames), 1080 x 1920, 60 fps, loops: the last shot comes back to the hook's framing with the same people.

The user asked for an impossible-looking demonstration, then the engineering: why sound spreads, how ultrasound makes a beam, how the air makes it audible
again, with the music fading as the camera leaves the beam. Later wishes: a party of people instead of three (nine now), and "explain the engineering behind
this too" (the ceramic disc, many discs in step, the circuit that loads the song).
A long video (8 to 10 min) is planned and **not made**. It answers "So why doesn't every home have one?", and the last 2 s say FULL STORY ON THE CHANNEL.

## Story and shots
hook (the party, one red beam), step (she steps out, the music goes, she steps back) ->
1. spk, long (AN ORDINARY SPEAKER, one wave 34 cm against a 17 cm speaker, SOUND SPREADS OUT) -> panel, disc (one emitter cut open, its ceramic disc bends),
   nail (one wave 8.6 mm), array (ONE DISC / MANY, IN STEP; add up, cancel), straight
2. ear, nobody (NOBODY CAN HEAR IT, real silence) -> hide, swell (the circuit; THE SONG SETS THE HEIGHT)
-> strange, peaks (faster, slower), bend, out (the song rises out of the bent wave), joy -> notspk, along (THE AIR MAKES THE MUSIC) -> museum (THIS ONE TALKS), quiet
(THIS ONE STAYS QUIET) -> end.

Film convention: **blue = ultrasound, crimson = music you can hear**. Everything else is neutral.

## How it works
- **The camera is the listener.** `hear()` in `tools/export.py` gives five curves (`beam, room, far, score, carry`), and `tools/music.py` plays the same song through each: close and dry
  in the beam, full with walls from the speaker, a dull trace about 20 dB down beside the beam, nothing at all while nobody can hear it.
- `lib/beam.js`: the beam (rings and haze), ripples on the floor, sheets of ultrasound. `lib/hall.js`: room, panel, speaker, lights. `lib/party.js`: table, glasses, bulbs.
- `lib/people.js`: nine invented guests from two bodies and two heads (`CAST`, `MOOD`); `lib/acting.js`: standing, listening, the sidestep, gazes, blinks.
- `sets/engine.js`: the cut-open emitter and the ripple tank (sums the waves of 16 discs per pixel, so the beam and the quiet sides are computed, not drawn).
  `sets/lab.js`: the wave as one take. `sets/museum.js`: two exhibits.
- `tools/body.py` paints this film's own hand (`assets/hand`: matte nail, no veins across it), `tools/human.py` this film's woman (`assets/woman`: softer bob).
  `assets/human` is a link to `windscreen_short/assets/human`, so that folder has to stay.

## Decisions
- "Clearly" and "almost": the maker's manual says over 90 % quieter beside the beam, not silent.
- The panel is invented and carries no brand. It has separate discs, like the first audio spotlight of 1983 (547 of them); Holosonics' own uses a thin film.
- The song is mixed 3.5 LU under the voice where it is heard alone (it is the subject), the bed under the explanations about 10 dB lower.
- Hooks not used: "This speaker makes no music at all. The air in front of it does." and "One step to the left, and the song she is listening to is gone."

## Simplified or exaggerated (also in upload.md)
The party is staged. A phone can't send out a real beam, so the sound is simulated (said on screen). Waves are visible, drawn bigger and slowed down; their bend is hugely
exaggerated (said on screen). Real beams leak a little, have weak side beams and bounce off hard surfaces. The song is reshaped before it is loaded. The array shot shows 16 discs in a
row. Every source was read through search summaries, since the pages couldn't be opened from the session.

## Measurements
To be filled in once the full render has been checked.
