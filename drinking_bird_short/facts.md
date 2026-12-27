# facts.md

Sources (checked 2026-12-27; the pages could not be opened from the session, so all of them were read through search summaries):
  [W]   Wikipedia, "Drinking bird": two glass bulbs and a tube, sealed, dichloromethane with its own vapour; the cycle step by step; not perpetual motion
  [G]   J. Guemez, R. Valiente, C. Fiolhais, M. Fiolhais, "Experiments with the drinking bird", American Journal of Physics 71 (2003), doi 10.1119/1.1603272:
        the effect of humidity on the motion; heating the body instead of cooling the head also makes it work
  [C]   University of Colorado, lecture demonstration G440 "Evaporation and Expansion - The Drinking Bird": it stops under a bell jar and starts again without it
  [F]   Flinn Scientific, drinking bird notes: it stops when the cup runs dry or the air's relative humidity reaches 100 %
  [B]   Physics FAQ (J. Baez's site), "How does the dippy bird work?": evaporation draws heat from the head; works poorly in humid climates
  [S]   Simon Fraser University demonstration 4C31.30: a box over the bird stops it; alcohol on the head starts it again
  [D]   Dichloromethane: boils at 39.6 C; vapour pressure about 349 mmHg at 20 C and 500 mmHg at 30 C; density 1.33 g/cm3

| | Claim | Source / check |
|---|---|---|
| PASS | There's no motor and no battery, just a sealed glass body with a red liquid trapped inside. | [W]: two glass bulbs joined by a tube, sealed, partly filled with a coloured volatile liquid, usually dichloromethane |
| PASS | The liquid inside never mixes with the water in the glass (shown, and said in the upload notes) | [W]: the body is sealed; the water only wets the felt |
| PASS | Its head is wrapped in felt, and that felt is wet. | [W], [B]: the head is covered in a felt-like material that soaks up water |
| PASS | As the water evaporates, it carries heat away, so the head turns cooler than the body. | [W], [B]: evaporation draws heat out of the head |
| PASS | The space above the liquid is full of its own vapor. | [W]: the space holds the liquid's vapour; the air was taken out before sealing |
| PASS | In the cool head, some of that vapor condenses and the pressure drops. | [W]; [D]: the vapour pressure falls as it gets cooler |
| PASS | So the warmer vapor below pushes the liquid up the tube. | [W]; arithmetic: lifting 11 cm of dichloromethane takes 10.8 mmHg, and one degree gives 15.1 mmHg [D], so 0.7 degrees are enough |
| PASS | As the liquid climbs, the bird's center of mass climbs with it, until the bird is top-heavy and tips over. | [W]: the liquid makes the head heavy; scenes/3d/lib/sim.js computes the marker from the masses of a model bird, crossing the pivot as it tips |
| PASS | The bottom of the tube lifts out of the liquid, so vapor rushes up through it, the pressure evens out, and the liquid drains back down. | [W] and a physics demo sheet (Rowan University): the tube's lower end is exposed, a vapour bubble rises through it, pressures equalise, the liquid runs back |
| PASS | That swings the bird upright, and because its beak just got wet, the cycle can start again. | [W]: bottom-heavy again, it rights itself; the dip wets the felt again |
| PASS | It's a tiny heat engine, powered by evaporation and the warmth of the room around it. | [W]: it runs on the temperature difference between head and body; [G]: heating the body works too |
| PASS | It isn't perpetual motion. | [W]: not a perpetual motion machine |
| PASS | If the head dries out, or the air gets too humid, the bird stops. | [F]: stops when the water is gone or at 100 % humidity; [C], [S]: stops under a jar or a box; [G]: humidity changes the motion |
| PASS | As long as the air is dry enough, and there's water in the glass, this little bird keeps drinking. | [F], [C]: starts again once the jar is off and the head is wet |
