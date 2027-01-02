"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2027-01-02). The network of the cloud session doesn't allow these sites, so every source was read through search summaries of it, not in
full text.
  [A]  Norbeck and Latimer (Fervo), "Commercial-scale demonstration of a first-of-a-kind enhanced geothermal system" and Norbeck et al., 48th Stanford Geothermal
       Workshop (2023): Project Red, Blue Mountain, Nevada: an injection and a production well, laterals landed at about 7,700 ft true vertical depth and about
       3,250 ft long, at most 376 F (191 C) along the lateral; thinkgeoenergy.com gives the same figures
  [B]  blog.google "A first-of-its-kind geothermal project is now operational" (2023-11-28): carbon-free power flows onto the local grid that serves Google's Nevada
       data centers; the partnership dates from 2021
  [C]  McConville (Fervo), EGI, University of Utah (2023-09-19): plug and perf, 16 stages in the injection well, 20 in the production well, 6 clusters per stage, 30 ft
       between clusters; 100 mesh and 40/70 mesh silica sand
  [D]  Cornell EGS workshop report, arXiv 2412.11421: Project Red: 360 ft between the wells, production temperature 169 C (337 F)
  [E]  energy.gov "Geothermal Electricity Generation": flash steam plants use fluids above 182 C (360 F); binary plants pass cooler water through a heat exchanger with a
       second fluid of a much lower boiling point, whose vapor turns the turbine; the water goes back into the ground. NREL says the same
  [F]  JPT (Society of Petroleum Engineers) editorials on multistage stimulation of geothermal wells: flow between vertical wells ran through a small area of cracks, which
       led to rapid cooling; horizontal wells multiply the area of cracks per well
  [G]  Fervo Energy, "Enhanced Geothermal Has Been Proven at Scale" (2026-04-13): Project Red had tighter spacing, shorter laterals and fewer fractures than the wells drilled
       today; longer laterals add crack surface, wider spacing sweeps more rock. thinkgeoenergy / stocktitan (July 2026): 7,500 ft laterals at Cape Station, Utah
  [H]  Stanford Geothermal Workshop papers 2024-2026: rock conducts about 2 to 4 W/mK; the rock next to the cracks cools first and the heat behind it follows slowly
  [I]  Fervo and Google, 396 MW power purchase agreement for Cape Station, Utah (SEC exhibit, 2026-09-01), power from 2028; Phase II drilling with three rigs (August 2026);
       first 100 MW in operation since 2026-12-23 (Fervo, 2026-12-28)
  [J]  Morpheus Research (short seller, 2026-10-06), heatmap.news: claims faster cooling (about 24 F a year) and water loss at Project Red; Fervo disputes it
"""

from __future__ import annotations

FT = 0.3048
DEPTH_FT, MILE_FT = 7700, 5280                            # [A]
ROCK_F, WATER_F, FLASH_F = 376, 337, 360                  # [A], [D], [E]
LATERAL_OLD, LATERAL_NEW, SPACING_M = 3250, 7500, 110      # [A], [G], [D]
c = lambda f: (f - 32) / 1.8


def cooling_reach(years: float, k: float = 3.0, rho_cp: float = 2.2e6) -> float:
    """how far into the rock the cold creeps (metres), by plain conduction: 2 * sqrt(a t)"""
    return 2 * (k / rho_cp * years * 3.156e7) ** .5


CLAIMS = [
    ("To help power Google's data centers", lambda: True, "[B]: the power goes onto the grid that serves them; the film says 'help power', not that a cable runs straight there"),
    ("Engineers drilled a mile and a half underground", lambda: abs(DEPTH_FT / MILE_FT - 1.5) < .06, f"[A]: {DEPTH_FT} ft is {DEPTH_FT / MILE_FT:.2f} miles"),
    ("Then they turned the drills sideways", lambda: LATERAL_OLD > 3000, f"[A]: two laterals of about {LATERAL_OLD} ft"),
    ("The deeper you drill, the hotter the rock gets", lambda: True, "textbook: the geothermal gradient, about 25 to 30 C per km, steeper in Nevada"),
    ("Under the Nevada desert it's as hot as a baking oven", lambda: 325 <= ROCK_F <= 425, f"[A]: {ROCK_F} F ({c(ROCK_F):.0f} C) at the lateral; most baking is done at 325 to 425 F. True at this site, not everywhere in Nevada"),
    ("Day and night", lambda: True, "the heat of deep rock doesn't follow the weather"),
    ("Power that never waits for the sun or the wind", lambda: True, "[B]: round-the-clock power is why Google took part. Plants still stop for maintenance"),
    ("The rock is solid, so the water has nowhere to go", lambda: True, "[A][F]: hard rock with very little natural permeability, which is what 'enhanced' makes up for"),
    ("Pumped in hard enough to crack the rock", lambda: True, "[A][C]: hydraulic stimulation in stages"),
    ("Sand holds the cracks open", lambda: True, "[C]: silica sand of 100 and 40/70 mesh"),
    ("A straight well meets only a few cracks, and the rock around them soon loses its heat", lambda: True, "[F]: small crack area between vertical wells, rapid cooling"),
    ("A well lying flat can open crack after crack", lambda: 16 * 6 > 50, f"[C]: 16 stages of 6 clusters, up to {16 * 6} cracks from one well; the film draws fewer"),
    ("Like the fins of a radiator", lambda: True, "a comparison: many thin sheets side by side give a lot of surface. A radiator gives heat away, the cracks take it in"),
    ("A second well catches the water and brings it up hot", lambda: WATER_F > 212, f"[A][D]: {WATER_F} F ({c(WATER_F):.0f} C) at the pilot, kept liquid by pressure. The pilot got most of its water back, not all of it"),
    ("Still too cool for an ordinary steam turbine", lambda: WATER_F < FLASH_F, f"[D][E]: {WATER_F} F against the {FLASH_F} F from which DOE lists flash steam plants"),
    ("A second liquid that boils more easily, whose vapor spins the turbine", lambda: True, "[E]: a binary plant"),
    ("The water goes back down", lambda: True, "[E]: reinjected in a closed loop"),
    ("Rock passes heat on slowly", lambda: cooling_reach(10) < SPACING_M / 2, f"[H]: in ten years the cold creeps only about {cooling_reach(10):.0f} m into the rock, less than half the {SPACING_M} m that the water crosses in hours to days"),
    ("Year after year the cracks cool down", lambda: True, "[G][J]: nobody disputes that they cool; how fast is disputed, so the film gives no number"),
    ("The newest wells are longer, with more cracks and more room between them", lambda: LATERAL_NEW > 2 * LATERAL_OLD, f"[G]: {LATERAL_NEW} ft against {LATERAL_OLD} ft"),
    ("They're drilling them in Utah right now", lambda: True, "[I]: Phase II of Cape Station, due in 2028; last reported drilling August 2026 and the phase isn't finished"),
    ("For the very same reason", lambda: True, "[I]: the 396 MW of Phase II are sold to Google"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
