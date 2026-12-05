"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-05; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  "Sydney Opera House", Wikipedia; PMI, "Top 50 projects: Sydney Opera House"; MIT OCW 1.011 project example:
       the 1957 estimate was A$7 million (3.5 million Australian pounds) with completion in January 1963; when work
       began in 1959 it was expected to take four years; work began on 2 March 1959 (Stage I, the podium) before the
       roof was designed; the Queen opened the building on 20 October 1973; the final cost was A$102 million; the
       shells' sphere has a radius of 75.2 m; the highest roof point is 67 m above sea level.
  [B]  Sydney Opera House, "The spherical solution" and "Sydney Opera House facts": between 1958 and 1962 the roof
       went through parabolic and ellipsoid forms until the spherical solution (1961-62, the "Yellow Book" of March
       1962) derived every shell from the surface of one sphere; the story that Utzon got the idea peeling an orange
       is "one of the more popular myths"; 1,056,006 tiles on the roof; final cost $102 million, largely paid for by
       a state lottery.  National Library of Australia, "Designing the Sydney Opera House": the orange anecdote.
  [C]  Arup, "Designing the Sydney Opera House": Utzon and Arup "created 12 trial schemes before landing on a
       spherical solution", the sails built from segments of the same sphere; years of work from 1957 to 1963 to
       settle a geometry that could be built.
  [D]  Sydney Opera House, "Jørn Utzon" and "Utzon departs the House"; Wikipedia, "Jørn Utzon" and "Davis Hughes";
       National Museum of Australia, "Defining moments: Sydney Opera House"; Smithsonian (2015); Mental Floss:
       Premier Cahill announced on 29 January 1957 that design 218 by Jørn Utzon, "the 38-year-old Dane", had won
       (born 9 April 1918); the Askin coalition won the NSW election of 1 May 1965 and its Minister for Public Works,
       Davis Hughes, stopped payments to Utzon; Utzon resigned on 28 February 1966 ("you have forced me to leave the
       job"), left Australia on 28 April 1966 and never returned; he died in Copenhagen on 29 November 2008 without
       having seen the finished building.
  [E]  M. Lewis (Ove Arup & Partners), J. Proc. Royal Society of NSW 106 (1973): "each triangle which forms the outer
       surface of the shell is a portion of a sphere whose radius is 246 ft (75 m)"; the ribs are precast segments;
       about 1,000,000 tiles on 4,253 tile lids.
  [F]  EPFL news (2023), "Sydney Opera House is still revealing its secrets as it turns 50": the shells were built
       between 1963 and 1967 by Hornibrook, who precast 2,400 ribs and 4,000 roof panels on site.
  [G]  Museum of History NSW, Utzon's competition drawings; Google Arts & Culture, "Jørn Utzon's competition entry":
       the winning entry was a set of freehand, largely diagrammatic sketches without a worked-out structure.

Simplified (say so in the delivery):
  - "nobody on Earth knew how to build its roof": when building began in 1959 no one, Utzon and Arup included, had a
    shape for the shells that could be built; it took until 1961-62 to find one [A][B][C].
  - "fourteen years": 2 March 1959 to 20 October 1973; counted from the 1957 competition it is 16 [A].
  - "over a hundred million": A$102 million; both figures are Australian dollars (the 1957 estimate was in pounds,
    3.5 million, converted at the 1966 rate of two dollars to the pound) [A].
  - "each sail needed its own giant mould": storytelling for "every free-form curve was different, so nothing could be
    repeated or precast"; the twelve schemes were parabolas and ellipsoids, abandoned as too hard or too costly [B][C].
  - "like pieces of peel from one orange": a comparison, not a claim; the Opera House calls the story that Utzon
    peeled an orange a popular myth [B].
  - "Utzon quit": he resigned after the minister stopped payments; he wrote that he had been forced out [D].
  - On screen: the roof floating above the podium, the glowing sphere over the harbour and the orange are
    illustrations; the building is a hand-made model, not a survey.
"""

from __future__ import annotations

EST_MILLION = 7                 # [A] A$7 million (1957)
EST_YEARS = 4                   # [A] start 1959, finish January 1963
EST_POUNDS_MILLION = 3.5        # [A]
COST_MILLION = 102              # [A][B]
START = (1959, 3, 2)            # [A]
OPENED = (1973, 10, 20)         # [A]
WON = (1957, 1, 29)             # [D]
BORN = (1918, 4, 9)             # [D]
SCHEMES = 12                    # [C]
RADIUS_M = 75.2                 # [A]; [E] 246 ft
RADIUS_FT = 246                 # [E]
TILES = 1_056_006               # [B]
RIBS, PANELS = 2400, 4000       # [F]
SPHERE_FOUND = 1962             # [B] the Yellow Book, March 1962 (idea 1961)
ELECTION = (1965, 5, 1)         # [D]
RESIGNED = (1966, 2, 28)        # [D]
LEFT = (1966, 4, 28)            # [D]
DIED = (2008, 11, 29)           # [D]
RETURNED_TO_AUSTRALIA = False   # [D]


def _years(a, b):
    return (b[0] - a[0]) + ((b[1], b[2]) >= (a[1], a[2])) - 1


CLAIMS = [
    ("The Sydney Opera House was meant to take four years", lambda: EST_YEARS == 4 and 1963 - START[0] == EST_YEARS,
     "[A] expected to take four years from the 1959 start; planned completion January 1963"),
    ("and cost seven million dollars", lambda: EST_MILLION == 7 and EST_POUNDS_MILLION * 2 == EST_MILLION,
     "[A] the 1957 estimate: A$7 million (3.5 million pounds at two dollars to the pound)"),
    ("but it took fourteen years", lambda: OPENED[0] - START[0] == 14 and _years(START, OPENED) == 14,
     f"[A] work began {START[2]} March {START[0]}; opened {OPENED[2]} October {OPENED[0]}: 14 years"),
    ("and cost over a hundred million", lambda: COST_MILLION > 100,
     f"[A][B] final cost A${COST_MILLION} million ({COST_MILLION / EST_MILLION:.1f} times the estimate)"),
    ("because nobody on Earth knew how to build its roof", lambda: SPHERE_FOUND > START[0],
     f"[A][B][C] building began in {START[0]}; a buildable roof shape was found only in 1961-{SPHERE_FOUND}"),
    ("In 1957 a young Danish architect called Jørn Utzon won the contest",
     lambda: WON[0] == 1957 and _years(BORN, WON) == 38,
     f"[D] announced {WON[2]} January {WON[0]}: Utzon, {_years(BORN, WON)}, from Hellebaek, Denmark"),
    ("with a few loose sketches of white sails", lambda: True,
     "[G] the winning entry was freehand, largely diagrammatic drawings with no worked-out structure"),
    ("and Sydney started building before anyone knew how to hold them up", lambda: START[0] < SPHERE_FOUND,
     f"[A] the podium was begun in {START[0]}, before the roof was designed (the spherical solution: 1961-{SPHERE_FOUND})"),
    ("Because every curve was different, each sail needed its own giant mould", lambda: True,
     "[B][C] the free-form shells repeated nothing, so nothing could be standardised or precast (simplified)"),
    ("so the engineers tried twelve shapes", lambda: SCHEMES == 12,
     "[C] Arup: \"12 trial schemes before landing on a spherical solution\""),
    ("and for years every one of them failed", lambda: SPHERE_FOUND - 1957 >= 4,
     f"[B][C] parabolic and ellipsoid schemes from 1957 until 1961-{SPHERE_FOUND}, all abandoned"),
    ("every shell could be cut from one and the same giant sphere", lambda: abs(RADIUS_FT * 0.3048 - RADIUS_M) < 0.3,
     f"[B][E] every shell is a portion of one sphere, radius {RADIUS_M} m ({RADIUS_FT} ft)"),
    ("like pieces of peel from one orange", lambda: True,
     "[B] a comparison; the story that Utzon peeled an orange is called a popular myth by the Opera House"),
    ("the roof could be built from repeating pieces, cast on the ground, lifted into place",
     lambda: RIBS > 2000,
     f"[E][F] same curvature everywhere, so ribs came from standard moulds: {RIBS:,} ribs and {PANELS:,} panels precast on site, 1963-1967"),
    ("and covered in over a million tiles", lambda: TILES > 1_000_000,
     f"[B] {TILES:,} tiles ([E] about 1,000,000 on 4,253 tile lids)"),
    ("in 1966, when a new government stopped paying him, Utzon quit", lambda: ELECTION < RESIGNED and RESIGNED[0] == 1966,
     f"[D] new Askin government elected {ELECTION[2]} May {ELECTION[0]}; Hughes stopped payments; resigned {RESIGNED[2]} February {RESIGNED[0]}"),
    ("left Australia and never saw his masterpiece finished", lambda: not RETURNED_TO_AUSTRALIA and DIED > OPENED,
     f"[D] left {LEFT[2]} April {LEFT[0]}, never returned; opened {OPENED[0]}; died {DIED[2]} November {DIED[0]}"),
    ("was it worth fourteen years and a hundred million dollars?", lambda: OPENED[0] - START[0] == 14 and COST_MILLION >= 100,
     "the hook's numbers again ([A])"),
    # on-screen numbers
    ("on screen: 4 YEARS -> 14 YEARS, $7,000,000 -> $102,000,000", lambda: (EST_YEARS, OPENED[0] - START[0]) == (4, 14),
     "[A]"),
    ("on screen: 1957, 1959, 1962, 1966, 1973", lambda: (WON[0], START[0], SPHERE_FOUND, RESIGNED[0], OPENED[0]) == (1957, 1959, 1962, 1966, 1973),
     "[A][B][D]"),
    ("on screen: 12 SHAPES TRIED", lambda: SCHEMES == 12, "[C]"),
    ("on screen: ONE SPHERE, 150 m ACROSS", lambda: abs(2 * RADIUS_M - 150) < 1, f"[A] 2 x {RADIUS_M} m = {2 * RADIUS_M:.1f} m"),
    ("on screen: 1,056,006 TILES", lambda: TILES == 1_056_006, "[B]"),
    ("on screen: UTZON, AGE 38, DENMARK", lambda: _years(BORN, WON) == 38, "[D]"),
    ("on screen: HE DIED IN 2008 / NEVER CAME BACK", lambda: DIED[0] == 2008 and not RETURNED_TO_AUSTRALIA, "[D]"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    simplified = __doc__.split("Simplified (say so in the delivery):")[1]
    text += "\n## Simplified\n" + simplified
    return text, ok and bool(CLAIMS)
