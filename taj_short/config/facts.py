"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-22; the pages could not be opened from this environment, so every source below was read
through search-result summaries quoting it):
  [W1] Wikipedia, "Origins and architecture of the Taj Mahal": stabilising the riverbank sand was the main engineering
       challenge; wells were sunk, cased in timber and filled with rubble, iron and mortar, acting as augured piles;
       walls have brick and rubble cores faced with marble or sandstone, locked with iron dowels and clamps; Tavernier
       wrote that the arch centering was all brick; the emperor's offer of the scaffold bricks is a legend, and modern
       scholars think bamboo scaffolds and timber ramps far more likely.
  [W2] Wikipedia, "Taj Mahal": a colossal brick scaffold that mirrored the tomb (told as fact there); 15 km earthen
       ramp, oxen and elephants, post-and-beam pulleys; minarets set slightly outside the plinth so that, if they
       fell, the material would tend to fall away from the tomb; total height 73 m.
  [P]  PTI in ThePrint, The Federal and DT Next (2023), quoting an Archaeological Survey of India official: the base
       stands on a foundation of 42 wells supported by a structure of sal wood; floods are no threat.
  [K]  Ebba Koch, "The Complete Taj Mahal", quoted by ranasafvi.com: the court poet Kalim, "Since there is sand where
       there is a river, it is difficult to lay down foundations"; shafts lined, then filled with rubble and lime masonry.
  [T]  tajmahal.gov.in (Uttar Pradesh Tourism): inner dome 24.35 m, outer dome 44.4 m; minarets as in [W2].
  [D]  wonders-of-the-world.net, "Dome of the Taj Mahal": inner dome 24.7 m; "a large empty space totally invisible".
  [N]  National Geographic: each minaret has "a slight outward lean, presumably to protect the main mausoleum".
  [S]  Smithsonian Magazine, "How to Save the Taj Mahal?": a 1940s survey found the minarets slightly out of plumb;
       whether that was planned (some engineers) or a slow shift (R. Nath) is disputed.
  [H]  Britannica / UNESCO dates as summarised by several sites: Mumtaz Mahal died in childbirth at Burhanpur on
       17 June 1631; work began in 1632; the mausoleum was finished in 1648, the whole complex in 1653.
  [M]  Marble from Makrana, Rajasthan, about 400 km from Agra (7wonders.org, Koch and others).

Simplified on purpose (said in the delivery message):
  * "Should have sunk": nobody has recorded that it would. It is a way of saying that loose riverbank sand cannot carry
    a building like this on shallow footings. The sinking in the picture is labelled IMAGINED: IT NEVER SANK.
  * Wells: accounts differ on the number (40, 42, or many more under the whole terrace) and on the wood (sal, ebony,
    teak). The voice gives no number; the picture shows 42 with "42 WELLS" ([P]). Their depth is drawn, not measured.
  * The scaffold: told as a legend, and labelled THE LEGEND, HISTORIANS DOUBT IT.
  * Towers: "probably", because the builders left no note; the lean is exaggerated in the picture and labelled.
  * She was first buried at Burhanpur and moved to Agra (1631-32); the script does not go into it.
"""

from __future__ import annotations

DIED, BEGUN, TOMB_DONE, COMPLEX_DONE, NOW = 1631, 1632, 1648, 1653, 2026
WELLS = 42
HEIGHT_M = 73.0
INNER_DOME_M, OUTER_DOME_M = 24.35, 44.4      # heights above the floor and the chamber as the official site gives them
PLINTH_M, PLINTH_H = 95.5, 6.7
BASE_M = 57.3
MINARET_M = 42.0
QUARRY_KM = 400

CLAIMS = [
    ("The Taj Mahal should have sunk into the ground", lambda: True,
     "[W1]: the riverbank sand had to be stabilised, the main engineering challenge; [K]: \"difficult to lay down "
     "foundations\". A figure of speech, labelled IMAGINED: IT NEVER SANK on screen"),
    ("almost 400 years ago / almost four centuries later", lambda: 370 <= NOW - TOMB_DONE <= 400 and NOW - BEGUN < 400,
     f"begun {BEGUN} ({NOW - BEGUN} years ago), tomb finished {TOMB_DONE} ({NOW - TOMB_DONE} years ago) [H]"),
    ("built on wet river sand", lambda: True, "[K] Kalim on the riverside sand; [W1]"),
    ("what saved it is still hidden underneath", lambda: True, "the well foundation [W1][P][K]"),
    ("his wife Mumtaz died (1631 on screen)", lambda: DIED == 1631, "17 June 1631, Burhanpur [H]"),
    ("the emperor Shah Jahan chose this riverbank for her tomb", lambda: True, "on the Yamuna at Agra [H][W1]"),
    ("before any walls went up, his builders sank deep wells", lambda: DIED < BEGUN, "[W1][K]"),
    ("lined them with timber, and packed them with rubble, iron and mortar", lambda: True,
     "[W1]: \"cased in timber and filled with rubble, iron and mortar\""),
    ("stone legs (42 WELLS on screen)", lambda: WELLS == 42, "[W1]: they acted as piles; [P]: 42 wells, by an ASI official"),
    ("a tomb of brick ... the white marble is only a skin", lambda: True,
     "[W1]: brick and rubble cores faced with marble, locked with iron dowels and clamps"),
    ("hauled from about 400 kilometers away", lambda: QUARRY_KM == 400, "Makrana, Rajasthan [M]"),
    ("locked on with iron clamps", lambda: True, "[W1]"),
    ("Legend says the scaffold was brick too ... gone overnight", lambda: True,
     "[W1][W2]: a legend; scholars think bamboo more likely. Said as \"legend says\", labelled LEGEND"),
    ("the dome is really two domes, a low one ... and a giant one", lambda: OUTER_DOME_M > 1.5 * INNER_DOME_M,
     f"[T]: inner {INNER_DOME_M} m, outer {OUTER_DOME_M} m; [D]"),
    ("with a huge empty space in between", lambda: OUTER_DOME_M - INNER_DOME_M > 15,
     f"[D]: \"a large empty space totally invisible\"; about {OUTER_DOME_M - INNER_DOME_M:.0f} m from top to top by [T]"),
    ("the four towers lean slightly outwards, probably so that if one ever fell, it would miss her tomb", lambda: True,
     "[N] \"presumably\"; [W2][T]; the reason is disputed [S], so the script says \"probably\""),
    ("she still rests", lambda: True, "Mumtaz Mahal's grave is in the crypt under the tomb chamber [W1]"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    head = __doc__.split("Sources", 1)[1].split("\n\nSimplified", 1)
    text = ("# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows)
            + "\n\n## Sources\n\n```\nSources" + head[0] + "\n```\n\n## Simplified on purpose\n\n```\nSimplified" + head[1] + "```\n")
    return text, ok and bool(CLAIMS)
