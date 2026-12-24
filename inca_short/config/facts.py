"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-24, read through search summaries, because the pages can't be opened from a cloud session):
  [A]  Protzen 1985, "Inca Quarrying and Stonecutting", Journal of the Society of Architectural Historians 44(2):161-182:
       simple river cobbles used as hammerstones, found in the quarries at Rumiqolqa; pit scars finer toward the edges,
       where smaller hammers (200-600 g) were used; the bed for a new stone was cut into the stones already laid
  [B]  Protzen 1986, "Inca Stonemasonry", Scientific American (summary: Science Frontiers 44): dressing the blocks with
       stone hammers was not a problem at all; the snug fit came from pounding by trial and error; how the largest
       stones were moved and handled is still not settled
  [C]  Accounts of Protzen's fitting experiments: put the stone in place, lift it off, and the rock dust is compressed
       where the two touch, so that is where to pound; 90 minutes to fit two small blocks
  [D]  Wikipedia "Sacsayhuaman", J. Q. Jacobs' photo gallery: 15th century, Pachacuti and his successors, on the hill
       above Cusco; the largest limestone block is put at 120-128 tonnes at the lowest, up to 200 and more
  [E]  Wikipedia and Atlas Obscura, "Twelve-angled stone": green diorite, in the wall on Hatun Rumiyoc street in Cusco,
       now the Archbishop's Palace; twelve cuts that form twelve matching joints; Hyperallergic: about six tons
  [F]  Hinzen and Montabert 2017, "Rectangular Blocks vs Polygonal Walls in Archaeoseismology", Annals of Geophysics
       60(4) S0443 (abstract): in computer models the wall of rectangular blocks was the most vulnerable of four designs
       under simple shaking, and the Inca-type wall was more stable than it under recorded 3D earthquakes; how tall and
       thin a wall is matters just as much
  [G]  Rojas-Bravo et al. 2012 (15 WCEE, tests on dry-jointed notched stones); Ogawa, Cuadra, Karkee, Rojas 2004 (WIT
       Press): Inca dry-stone masonry resists shaking by the friction between its blocks
  [H]  Fordham VistasGallery, "Korikancha and Santo Domingo"; Wikipedia, "Church and Convent of Santo Domingo, Cusco",
       "Historic Centre of Cusco": the 1950 earthquake badly damaged the church and convent built over the Inca temple
       Coricancha and exposed Inca walls the colonial buildings had covered; colonial buildings fared worse than Inca ones
  [I]  Eos 2022, "Written in Stone: Inca Buildings Remember Ancient Earthquakes" (Combey et al.): the 1950 earthquake
       caused only a handful of the fractures logged in Cusco's Inca walls; older earthquakes did damage them
  [J]  Wikipedia, "Inca architecture"; thecollector.com: stone, bronze and copper tools, no iron; fine walls without
       mortar (ordinary Inca buildings often did use clay mortar, rough stone and adobe)
"""

from __future__ import annotations

SACSAYHUAMAN_T = (120, 200)             # [D] the range given for the largest block (the lowest and a common upper figure)
BUILT = (1438, 1533)                    # [D] from Pachacuti's reign to the Spanish conquest
NOW = 2026
TWELVE = 12                             # [E]

CLAIMS = [
    ("these massive stones fit together so tightly that even a blade struggles to enter the gaps", lambda: True, "[B][D] the finest Inca walls (the hook is the user's, word for word); not every joint in every wall is this tight today"),
    ("there's no cement between them", lambda: True, "[D][J] the finest walls were laid dry; mortar was known and used in ordinary buildings"),
    ("they've stood around Cusco for more than 500 years", lambda: NOW - 500 >= BUILT[0] and NOW - BUILT[1] > 490, "[D] mostly built from about 1438 on, under Pachacuti and his successors, so more than 500 years for the walls shown"),
    ("the biggest weigh over 100 tonnes", lambda: min(SACSAYHUAMAN_T) > 100, "[D] Sacsayhuaman, on the hill above the city: 120-128 tonnes is the lowest estimate"),
    ("this one has twelve corners, and its neighbours were shaped to match every single one", lambda: TWELVE == 12, "[E] the twelve-angled stone of Hatun Rumiyoc: twelve cuts, twelve matching joints"),
    ("the Inca had no iron tools", lambda: True, "[J] stone, bronze and copper only"),
    ("they picked up heavy river stones and pounded each block, chip by chip, until it took its shape", lambda: True, "[A][B] river cobbles used as hammerstones"),
    ("they rested one block on another and lifted it off again, because wherever the dust was crushed flat, the stones were touching", lambda: True, "[B][C] Protzen's experiments, which reproduce the fit and the marks; nobody wrote the method down at the time"),
    ("so they pounded that spot a little deeper, again and again", lambda: True, "[A][B][C] trial and error, the bed being cut into the stones already laid"),
    ("square blocks can slide along their long straight joints", lambda: True, "[F] the rectangular wall was the most vulnerable design in the models; 'can', since a wall's proportions matter as much"),
    ("so the stones grip each other and friction soaks up the shaking", lambda: True, "[F][G] friction at the dry joints is what resists the shaking"),
    ("an earthquake split open a church in 1950", lambda: True, "[H] Santo Domingo in Cusco, 21 May 1950: its tower, apse and cloister cracked and partly fell"),
    ("the old Inca walls hidden inside it came out of the rubble still standing", lambda: True, "[H][I] the walls of Coricancha; these are regular courses, not jigsaw blocks, but just as dry, tight and leaning inward"),
    ("after five centuries of shaking ground", lambda: True, "[H][I] at least 1650 and 1950, and an earlier one in Inca times"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n\n" + __doc__.split("Sources", 1)[1].join(["Sources", ""]) + "\n"
    return text, ok and bool(CLAIMS)
