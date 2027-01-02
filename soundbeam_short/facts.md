# facts.md

Sources (checked 2026-12-30). Every one was read through search summaries: the pages themselves could not be opened from the cloud session.
  [A]  Holosonics, Audio Spotlight user's manuals (2016 and later): sound outside the beam is reduced by over 90 %; field plots drawn at 0, -6 and -20 dB (10 %);
       surfaces reflect the beam like a mirror; carpet and curtains catch it. static1.squarespace.com/.../Audio_Spotlight_User-Manual.pdf
  [B]  Holosonics, AS-16iX specification sheet: 40 x 40 cm panel, 5 degrees, 1 m x 1 m coverage at a listening distance of 2 m
  [C]  Holosonics, "What makes a sound source directional?" (holosonics.com/technology): the air makes the ultrasound change shape in a predictable way; "the source of
       sound is not the physical device you see, but the invisible beam of ultrasound"
  [D]  Holosonics FAQ (reprinted by Zenton): complete silence outside the beam is impossible unless there is no background noise at all
  [E]  D. Russell, Penn State, "Acoustics and Vibration Animations: baffled piston", and HyperPhysics, "Diffraction of Sound": the beam depends on the size of the source against
       the wavelength; when the waves are long, a loudspeaker radiates equally in all directions
  [F]  Sound from ultrasound; Parametric array (Wikipedia); Gan, Yang, Kamakura, "A review of parametric acoustic array in air", Applied Acoustics 73 (2012) 1211: the air
       demodulates the ultrasound; low efficiency and little low-frequency sound are the known limits
  [G]  Berktay's far-field result, quoted in comparisons of modulation methods for parametric loudspeakers (Nanyang Technological University; ResearchGate 268293342): the audible
       sound follows the second time derivative of the squared envelope of the ultrasound (which is why bass is weak: 12 dB an octave)
  [H]  Nonlinear acoustics: "the peak of the wave will travel faster than c0, resulting in its gradual advance toward the trough" (Purdue, Ultrasonics 2007, 4F-4, and others)
  [I]  American Alliance of Museums, 2021 to 2024 (articles supplied by the maker): Audio Spotlight in the Smithsonian's Molina Family Latino Gallery (eight displays), the UN in New York,
       the Istanbul Cinema Museum; marks on the floor showed visitors of "Boom!" (Saxony) where the sound could be heard
  [K]  Yoneyama and Fujimoto's audio spotlight of 1983: 547 piezoelectric bimorph transducers in one plane, 40 kHz, over 130 dB (US patents 6,359,990, 6,850,623 and 7,657,044;
       "Sound from ultrasound", Wikipedia)
  [L]  Beamforming (Wikipedia; Institute of Acoustics, Leembruggen, on groups of loudspeakers): sources driven in step add up on the axis (6 dB more for every doubling) and drift out
       of step to the sides, where they cancel; the more sources, the narrower the lobe (AIP, compact line arrays)
  [M]  Microchip and Murata, how ultrasonic sensors work: a polarised ceramic (PZT) disc bends or swells with the voltage, thousands of times a second, and shakes the air
  [J]  Fingernail widths of adult women, Journal of Cosmetic Science / PMC: index 9.1 to 10.6 mm, all ten nails 8.4 to 12.4 mm

| | Claim | Source / check |
|---|---|---|
| PASS | At this party, only one person can clearly hear the music, even though everyone is standing in the same room (the nearest guests stand 0.95 m or more away, the beam is drawn 0.8 m wide; the party is staged) | [B]: the maker's own footprint is 1 m x 1 m at 2 m, so a neighbour's head, 0.85 m from the middle at its nearest, is outside it. 'Clearly', because [A] and [D] say some sound always leaks |
| PASS | If she takes one step to the side, it almost disappears | [A]: over 90 % lower (-20 dB) just outside the beam. Not silent: hence 'almost' |
| PASS | Most of an ordinary speaker's sound waves are longer than the speaker is wide | 343 m/s: 3.1 m at 110 Hz, 78 cm at 440 Hz, 34 cm at 1 kHz, 17 cm at 2 kHz, against a 16.5 cm cone; the notes of a song and most of its energy lie below 2 kHz |
| PASS | So they spread out and fill the room | [E]: a source smaller than the wave radiates in all directions, and the walls send it back |
| PASS | Smaller waves spread less | [E]: for the same source. What counts is its size against the wavelength; a 40 cm panel is 47 wavelengths wide at 40 kHz and 1.2 wavelengths wide at 1 kHz |
| PASS | This panel is packed with tiny discs that shake 40,000 times a second | [K], [M]: the first audio spotlight had 547 of them. The panel drawn is an invented one of this kind; Holosonics' own panels use a thin film instead of discs |
| PASS | Each wave is smaller than a fingernail | 343 / 40,000 = 8.6 mm [F: 40 kHz carriers are usual, others are higher and shorter]; an index fingernail is 9.1 to 10.6 mm wide [J] |
| PASS | Because they all push together, the waves add up straight ahead and cancel out at the sides | [L], and computed for 50 discs 11.2 mm apart: at 6 degrees off the axis less than a quarter of the pressure is left. Simplified: weak side lobes remain. In the picture 16 discs and longer waves are drawn, so that they can be seen |
| PASS | Like a flashlight made of sound | [B]: 5 degrees. The comparison with a spotlight is the maker's too |
| PASS | It is far too high for human ears | people hear up to about 20 kHz; 40 kHz is twice that |
| PASS | A circuit turns this ultrasound up and down in the exact shape of the song | [F], [G]: amplitude modulation. Simplified: the song is reshaped first (a square root and an equaliser), so that it comes out undistorted |
| PASS | In a wave this strong, the peaks move slightly faster than the dips, so the wave bends out of shape | [H], [C]. At 130 dB a peak outruns a dip by about 0.5 m/s in 343, and at that rate a 40 kHz wave has turned into a sawtooth after about 1.8 m: the shape is real, the speed of the change is drawn hugely exaggerated, and labelled |
| PASS | And the music comes back out | [C], [F], [G]: the bent wave holds the slow swell itself, and the slow part is what ears can hear |
| PASS | It isn't the panel that makes the music, it's the air itself, all the way along the beam | [C]: 'the source of sound is not the physical device you see, but the invisible beam of ultrasound' |
| PASS | Museums already use it, so one exhibit can talk to you while the next one stays quiet | [I]: the Smithsonian, the UN, Istanbul and others. 'Quiet' as in [A]: over 90 % lower |
| PASS | Why doesn't every home have one? (the long video answers) | [F], [G], [A]: weak bass, low efficiency, reflections and price |
