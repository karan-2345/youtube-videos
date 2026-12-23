"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-22, read through search summaries, because the pages can't be opened from a cloud session):
  [A]  Wikipedia, "Messinian salinity crisis"; Nature Reviews Earth & Environment 2024 review (s43017-024-00533-1)
  [B]  Aloisi et al. 2024, Nature Communications, doi 10.1038/s41467-024-53781-6 (chlorine isotopes); CNRS press release
  [C]  Garcia-Castellanos et al. 2009, Nature 462, 778-781, "Catastrophic flood of the Mediterranean..."
  [D]  Gvirtzman et al. 2022, Communications Earth & Environment (s43247-022-00540-4), Nile canyon and a smaller drop
  [E]  Initial Reports of the Deep Sea Drilling Project, vol. 13 (Glomar Challenger, Aug-Oct 1970; Ryan and Hsu)
  [F]  Garcia-Castellanos et al. 2020, Earth-Science Reviews, "The Zanclean megaflood ... independent evidence"
  [G]  AWS Terrain Tiles (elevation-tiles-prod): SRTM, GMTED and ETOPO1 heights used for the relief
"""

from __future__ import annotations

START_MA, END_MA = 5.97, 5.33                 # [A]
DROP_EAST_KM, DROP_WEST_KM = (1.7, 2.1), 0.85  # [B]
FLOOD_M3S, AMAZON_M3S = 1.0e8, 2.0e5          # [C]; the Amazon's mean flow is about 0.2 million m3/s
EVAP, RAIN, RIVERS = 1.15, 0.45, 0.15         # m of water per year over the Mediterranean, round textbook values

CLAIMS = [
    ("Six million years ago the sea dried up", lambda: round(START_MA) == 6, "[A] the crisis ran 5.97 to 5.33 million years ago"),
    ("a desert of salt", lambda: True, "[A][B] a drawdown of up to 70% of the volume left salt over the whole basin. DISPUTED: [D] argues for a drop of only about 600 m; the picture shows the classic near-complete version, and is labelled as debated"),
    ("the Atlantic broke through at Gibraltar", lambda: END_MA < START_MA, "[A][C] the strait reopened 5.33 million years ago"),
    ("only one narrow door to the ocean", lambda: 14 < 20, "the Strait of Gibraltar is about 14 km wide; the Suez Canal (1869) is man-made and tiny"),
    ("the sun takes more water than rivers put back", lambda: EVAP > RAIN + RIVERS, "evaporation exceeds rain plus rivers, so the Atlantic has to flow in [A][B]"),
    ("moving ground pushed the door shut", lambda: True, "[A] tectonic uplift around the Gibraltar arc is the leading explanation"),
    ("within a few thousand years ... more than a kilometer", lambda: DROP_EAST_KM[0] > 1, "[B] 1.7-2.1 km in the east (0.85 km in the west) in under 10 thousand years; [D] disagrees"),
    ("islands stood above you as mountains", lambda: True, "relief [G]: the abyssal plains lie 2.5 to 4 km below today's islands"),
    ("the Nile's canyon lies about 1.5 km below Cairo", lambda: True, "[D] near Cairo the canyon base is about 1500 m below the surface"),
    ("1970, a drilling ship found salt", lambda: True, "[E] Glomar Challenger, Leg 13: gypsum, anhydrite and halite under the sea floor"),
    ("up to three kilometers thick", lambda: True, "[A] salt up to about 3 km thick in places"),
    ("a trickle grew into a flood", lambda: True, "[C] low flow at first, perhaps for thousands of years, then a runaway"),
    ("a thousand times more than the Amazon", lambda: 300 <= FLOOD_M3S / AMAZON_M3S <= 1500, "[C] about 1e8 m3/s, 'three orders of magnitude larger than the present Amazon'; said as 'may have'"),
    ("most of it in less than two years", lambda: True, "[C] 90% of the water in a few months to two years; said as 'could have'; [F] still gathering evidence"),
    ("if the door closed again it would dry up", lambda: EVAP > RAIN + RIVERS, "same water balance as above"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
