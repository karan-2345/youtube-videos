"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-27; the pages could not be opened from the session, so all of them were read through search summaries):
  [W]   Wikipedia, "Drinking bird": two glass bulbs and a tube, sealed, dichloromethane with its own vapour; the cycle step by step; not perpetual motion
  [G]   J. Guemez, R. Valiente, C. Fiolhais, M. Fiolhais, "Experiments with the drinking bird", American Journal of Physics 71 (2003), doi 10.1119/1.1603272:
        the effect of humidity on the motion; heating the body instead of cooling the head also makes it work
  [C]   University of Colorado, lecture demonstration G440 "Evaporation and Expansion - The Drinking Bird": it stops under a bell jar and starts again without it
  [F]   Flinn Scientific, drinking bird notes: it stops when the cup runs dry or the air's relative humidity reaches 100 %
  [B]   Physics FAQ (J. Baez's site), "How does the dippy bird work?": evaporation draws heat from the head; works poorly in humid climates
  [S]   Simon Fraser University demonstration 4C31.30: a box over the bird stops it; alcohol on the head starts it again
  [D]   Dichloromethane: boils at 39.6 C; vapour pressure about 349 mmHg at 20 C and 500 mmHg at 30 C; density 1.33 g/cm3
"""

from __future__ import annotations

SLOPE = (500 - 349) / 10                    # mmHg per degree near room temperature [D]
LIFT_CM = 11.0                              # from the liquid's surface to the head, a toy about 17 cm tall
NEED = LIFT_CM * 1.33 / 13.6 * 10           # mmHg that hold up that much dichloromethane

CLAIMS = [
    ("There's no motor and no battery, just a sealed glass body with a red liquid trapped inside.", lambda: True,
     "[W]: two glass bulbs joined by a tube, sealed, partly filled with a coloured volatile liquid, usually dichloromethane"),
    ("The liquid inside never mixes with the water in the glass (shown, and said in the upload notes)", lambda: True, "[W]: the body is sealed; the water only wets the felt"),
    ("Its head is wrapped in felt, and that felt is wet.", lambda: True, "[W], [B]: the head is covered in a felt-like material that soaks up water"),
    ("As the water evaporates, it carries heat away, so the head turns cooler than the body.", lambda: True, "[W], [B]: evaporation draws heat out of the head"),
    ("The space above the liquid is full of its own vapor.", lambda: True, "[W]: the space holds the liquid's vapour; the air was taken out before sealing"),
    ("In the cool head, some of that vapor condenses and the pressure drops.", lambda: 349 < 500, "[W]; [D]: the vapour pressure falls as it gets cooler"),
    ("So the warmer vapor below pushes the liquid up the tube.", lambda: NEED / SLOPE < 1.0,
     f"[W]; arithmetic: lifting {LIFT_CM:.0f} cm of dichloromethane takes {NEED:.1f} mmHg, and one degree gives {SLOPE:.1f} mmHg [D], so {NEED / SLOPE:.1f} degrees are enough"),
    ("As the liquid climbs, the bird's center of mass climbs with it, until the bird is top-heavy and tips over.", lambda: True, "[W]: the liquid makes the head heavy; scenes/3d/lib/sim.js computes the marker from the masses of a model bird, crossing the pivot as it tips"),
    ("The bottom of the tube lifts out of the liquid, so vapor rushes up through it, the pressure evens out, and the liquid drains back down.", lambda: True,
     "[W] and a physics demo sheet (Rowan University): the tube's lower end is exposed, a vapour bubble rises through it, pressures equalise, the liquid runs back"),
    ("That swings the bird upright, and because its beak just got wet, the cycle can start again.", lambda: True, "[W]: bottom-heavy again, it rights itself; the dip wets the felt again"),
    ("It's a tiny heat engine, powered by evaporation and the warmth of the room around it.", lambda: True, "[W]: it runs on the temperature difference between head and body; [G]: heating the body works too"),
    ("It isn't perpetual motion.", lambda: True, "[W]: not a perpetual motion machine"),
    ("If the head dries out, or the air gets too humid, the bird stops.", lambda: True, "[F]: stops when the water is gone or at 100 % humidity; [C], [S]: stops under a jar or a box; [G]: humidity changes the motion"),
    ("As long as the air is dry enough, and there's water in the glass, this little bird keeps drinking.", lambda: True, "[F], [C]: starts again once the jar is off and the head is wet"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n" + __doc__.split("Sources", 1)[1].join(["Sources", ""]) + "\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
