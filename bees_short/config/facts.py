"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-11; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  "Honeycomb conjecture", Wikipedia; T. C. Hales, "The Honeycomb Conjecture", Discrete & Computational Geometry
       25 (2001) 1-22, arXiv math/9906042 (posted June 1999): of all ways to divide the plane into regions of equal
       area, the regular hexagonal grid has the least total perimeter. The earliest record of the idea is Marcus
       Terentius Varro, 36 BC (often credited to Pappus of Alexandria, 4th century AD). L. Fejes Toth proved it for
       convex cells in 1943.
  [B]  "Beeswax", Wikipedia: worker bees secrete wax from glands on the underside of the abdomen as small scales;
       about 1,100 scales make a gram; C. Whitcomb (1946): 6.66 to 8.80 kg of honey yield 1 kg of wax (Wikipedia
       also gives 8.4 lb of honey per lb of wax). Beekeeping sources give 6 to 10.
  [C]  Cell wall thickness 0.073 +- 0.002 mm (Frisch & Frisch 1974; Tautz 2008, "The Buzz about Bees"), quoted in
       Apidologie (Springer, 2022, s13592-022-00915-8); fresh comb measured at 0.088 +- 0.010 mm (PMC study), walls
       thicken as comb ages. Human scalp hair 60-80 um (dermatology review via BioNumbers); range 17-181 um
       (Physics Factbook).
  [D]  Bee Culture magazine: a pound of beeswax formed into comb can hold about 22 pounds of honey. FAO, "Beekeeping
       and sustainable livelihoods / Chapter 4 Wax": a 20 g comb can support 1,000 g of honey.
  [E]  C. W. W. Pirk et al., "Honeybee combs: construction through a liquid equilibrium process?",
       Naturwissenschaften 2004; B. L. Karihaloo, K. Zhang, J. Wang, "Honeybee combs: how the circular cells
       transform into rounded hexagons", J. R. Soc. Interface 10 (2013) 20130299 (cells circular at "birth", molten
       visco-elastic wax flows into rounded hexagons; press coverage: wax heated to about 45 C).
  [F]  D. Bauer, K. Bienefeld, "Hexagonal comb cells of honeybees are not produced via a liquid equilibrium process",
       Naturwissenschaften 100 (2013) 45-49: infrared/thermographic video of comb building; wax 33.6 to 37.6 C while
       hexagonal cells were built, well below the 40 C needed for liquid equilibrium; bees worked the wax with
       antennae, mandibles and legs in a regular sequence (direct construction). Also F. Nazzi, "The hexagonal shape
       of the honeycomb cells depends on the construction behavior of bees", Sci. Rep. 6 (2016) 28341; Gallo et al.
       2023 (bees build walls in response to edges).
  [G]  Aircraft cabin floors: thin sandwich panels (about 1 cm) with a honeycomb core (Nomex aramid paper) between
       fibre-reinforced skins (USPTO 8741416 and others; NASA NTRS 19790012962, a Boeing floor-panel study).
  [H]  NASA, "Webb's Mirrors" (science.nasa.gov/mission/webb/webbs-mirrors) and jwst.nasa.gov/mirrors.html: the
       6.5 m primary mirror is 18 hexagonal segments of gold-coated beryllium; hexagons give the most mirror area with
       the least dead space between segments, and the segments fold to fit the rocket.
  [I]  Wild honey bee colonies nest in tree cavities (Seeley & Morse 1976, hollow-tree nests of 30-60 litres; PeerJ
       2018, "The neglected bee trees"). Honey bees (genus Apis) are known from fossils about 14 million years old
       (Science News, "Fossil shows first all-American honeybee"); Homo sapiens is about 300,000 years old.
  [J]  Geometry (any textbook): only three regular polygons tile the plane (triangle, square, hexagon); for a cell of
       area A the perimeter is 4.559 sqrt(A) (triangle), 4 sqrt(A) (square), 3.722 sqrt(A) (hexagon); the densest
       packing of equal circles covers pi / (2 sqrt 3) = 90.7 % of the plane.

Simplified (say so in the delivery):
  - "almost perfect hexagons": real cells are slightly irregular and rounded at the corners.
  - "without a ruler or a plan": bees have no tools or blueprint; they do gauge walls with their antennae and jaws.
  - "the best shape": Hales's proof is about the flat pattern (the hexagon cross-section); the cell's pointed 3D
    bottom is not the very best possible (Fejes Toth, 1964, found one that saves about 0.3 % of the wax).
  - "melted": the hypothesis says the warmed wax flows like a thick liquid; beeswax actually melts at about 62-64 C.
  - The debate on how the hexagon forms is not completely closed; the measurements [F] point to bees building it.
  - "engineers keep coming back to the same shape": engineers choose hexagons for the same reason (no gaps, little
    material), not necessarily by copying bees.
"""

from __future__ import annotations

import math

VARRO_YEAR = -36            # [A] 36 BC
HALES_YEAR = 1999           # [A] proof posted June 1999 (published 2001)
SCALES_PER_GRAM = 1100      # [B]
HONEY_PER_WAX = (6.66, 8.80)  # [B] Whitcomb 1946
WALL_MM = 0.073             # [C]
HAIR_MM = (0.060, 0.080)    # [C] scalp hair
COMB_LOAD = (22, 50)        # [D] times its own weight
WAX_T_C = (33.6, 37.6)      # [F]
FLOW_T_C = 40.0             # [F]
JWST_SEGMENTS = 18          # [H]
APIS_FOSSIL_MYR = 14        # [I]
SAPIENS_MYR = 0.3           # [I]

K = {"triangle": 2 * 3 ** 0.75, "square": 4.0, "hexagon": 2 * math.sqrt(2 * math.sqrt(3))}   # [J] perimeter / sqrt(area)
CIRCLE_COVER = math.pi / (2 * math.sqrt(3))                                                    # [J]
MORE_WALL = {k: K[k] / K["hexagon"] - 1 for k in ("triangle", "square")}                       # shown on screen

CLAIMS = [
    ("Bees build their honeycomb out of almost perfect hexagons", lambda: True,
     "[A][C] hexagonal prism cells; 'almost': real cells are slightly irregular, rounded at the corners"),
    ("without a ruler or a plan", lambda: True,
     "[F] built directly by many bees with antennae, mandibles and legs; no tools, no blueprint (storytelling)"),
    ("it took mathematicians two thousand years to prove", lambda: HALES_YEAR - VARRO_YEAR - 1 > 2000,
     f"[A] Varro 36 BC -> Hales 1999: {HALES_YEAR - VARRO_YEAR - 1} years"),
    ("that no engineer could have picked a better shape", lambda: K["hexagon"] < K["square"] < K["triangle"],
     "[A] Hales: the hexagonal grid has the least wall of all equal-area divisions of a flat surface "
     "(the flat pattern; the 3D cell bottom is not the very best)"),
    ("a bee makes it in flakes so tiny that a thousand weigh about a gram", lambda: 0.85 <= 1000 / SCALES_PER_GRAM <= 1.15,
     f"[B] about {SCALES_PER_GRAM} scales per gram: a thousand weigh {1000 / SCALES_PER_GRAM:.2f} g"),
    ("every gram costs the colony about eight grams of honey", lambda: HONEY_PER_WAX[0] <= 8 <= HONEY_PER_WAX[1],
     f"[B] Whitcomb 1946: {HONEY_PER_WAX[0]} to {HONEY_PER_WAX[1]} g of honey per g of wax"),
    ("circles leave gaps", lambda: 0.09 < 1 - CIRCLE_COVER < 0.10,
     f"[J] even packed as tightly as possible, circles leave {100 * (1 - CIRCLE_COVER):.1f} % of the space empty"),
    ("triangles and squares need more wall", lambda: min(MORE_WALL.values()) > 0,
     f"[J] for equal cells: squares +{100 * MORE_WALL['square']:.1f} %, triangles +{100 * MORE_WALL['triangle']:.1f} % "
     "wall vs hexagons (on screen: +7 %, +22 %)"),
    ("hexagons hold the most honey with the least wax", lambda: K["hexagon"] == min(K.values()),
     "[A][J] Hales: least wall per cell of any equal-area division"),
    ("those walls are about as thin as a hair", lambda: HAIR_MM[0] <= WALL_MM <= HAIR_MM[1] + 0.01,
     f"[C] wall {WALL_MM} mm; scalp hair {HAIR_MM[0]}-{HAIR_MM[1]} mm"),
    ("a comb can hold more than twenty times its own weight in honey", lambda: min(COMB_LOAD) > 20,
     f"[D] Bee Culture: about {COMB_LOAD[0]}x; FAO: a 20 g comb supports 1,000 g ({COMB_LOAD[1]}x)"),
    ("Some scientists thought the bees' body heat melted round cells into hexagons", lambda: True,
     "[E] Pirk 2004; Karihaloo 2013: circular cells, molten wax flows into rounded hexagons ('melted' simplified)"),
    ("when others filmed them with heat cameras", lambda: True, "[F] Bauer & Bienefeld 2013: thermographic video"),
    ("the wax never got warm enough to flow", lambda: max(WAX_T_C) < FLOW_T_C,
     f"[F] wax {WAX_T_C[0]}-{WAX_T_C[1]} C during building; flow needs {FLOW_T_C:.0f} C"),
    ("the bees were shaping the walls themselves", lambda: True,
     "[F] direct construction with antennae, mandibles and legs; Nazzi 2016; Gallo 2023 (debate not fully closed)"),
    ("the honeycomb inside airplane floors", lambda: True,
     "[G] cabin floor panels: honeycomb (Nomex) core between thin skins"),
    ("the eighteen golden hexagons of the James Webb Space Telescope's mirror", lambda: JWST_SEGMENTS == 18,
     "[H] 18 hexagonal gold-coated beryllium segments; hexagons leave the least dead space"),
    ("our best engineering was hanging in a hollow tree long before anyone could draw it",
     lambda: APIS_FOSSIL_MYR > 10 * SAPIENS_MYR,
     f"[I] wild colonies nest in hollow trees; honey bees >= {APIS_FOSSIL_MYR} million years, humans ~0.3 million"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
