# facts.md

| | Claim | Source / check |
|---|---|---|
| PASS | touch a blank sticker with a phone and a picture appears, and when the phone leaves, the picture stays, with no battery inside | [C][D][E] battery-free NFC e-paper tags on sale and in research; [A] the image stays when all power is removed. SIMPLIFIED: the phone must have NFC and an app that writes to the tag, and real tags need a few seconds near the phone (sending this picture alone takes at least 1.3 s); the film shows it in about two |
| PASS | a coil of copper hides under the edge as an antenna | [E][F] an NFC tag's antenna is a flat loop of a few turns, usually round the edge, copper or aluminium |
| PASS | the phone makes a magnetic field that flips millions of times a second | [F] 13.56 MHz: 13.56 million full cycles a second. Slowed down on screen, and labelled |
| PASS | the field pushes electrons through the copper | [F] induction: the changing field drives an alternating current in the coil. The electrons only slosh to and fro (and far less than drawn); the chip rectifies it |
| PASS | it wakes a tiny chip | [E][F] a passive tag's chip runs on the rectified current. [G] on it, or beside it, a booster makes the +15 V and -15 V that move the ink. SIMPLIFIED: one chip stands for two (radio and display driver) |
| PASS | the picture arrives on the same field, because the phone makes it flicker in code | [F] amplitude-shift keying: short pauses in the field spell the bits. The code on screen is slowed down and shortened |
| PASS | that is far too little power for a glowing screen | about 50 mW at the very best, against at least 500 mW for a phone's screen |
| PASS | the sticker just reflects the light around it, like paper | [A] in E Ink's own words |
| PASS | its clear skin covers capsules as wide as a hair | [A] 'about the diameter of a human hair'; [H] about 50 micrometres; hair is 17 to 180 |
| PASS | positive white particles and negative black ones float in oil | [A] 'positively charged white particles and negatively charged black particles suspended in a clear fluid' (a hydrocarbon oil, [H]). OTHER WAY ROUND in some products: E Ink's Carta page gives white negative, black positive. The particles are drawn far bigger and fewer than they are |
| PASS | a negative electrode below pulls the white down and pushes the black up | opposite charges attract, like charges repel; with [A]'s charges, a negative back electrode shows black |
| PASS | pixel by pixel, that draws the picture | [G] one electrode a pixel. The picture is one bit a pixel, dithered, as on real tags [D] |
| PASS | the particles don't drift apart because the oil hides long polymer chains that can't fit between them and press them together from outside | [B] depletion flocculation: where two particles nearly touch, the coiled chains don't fit in the gap, so the crowd outside pushes the pair together. The patent says 'believed to', and it is one of several ways to do it; thick oil, particles sticking to each other and to the wall help too. SIMPLIFIED: the film names only the chains |
| PASS | until a new field pulls them away | [B] the flocculation is weak, so the next writing field breaks it |
| PASS | black and white both stay where they are, like a light switch; bistability | [A] 'All E Ink displays are bi-stable' |
| PASS | only a change costs energy | [A] 'they only consume power while the display is being updated' |
| PASS | one label can show a new price, a new product or nothing at all | [C] more than 100,000 rewrites; [D] reusable container labels |
