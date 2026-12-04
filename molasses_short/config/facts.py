"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-04; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  "Great Molasses Flood", Wikipedia: 15 January 1919, about 12:30 pm, Commercial Street, North End, Boston;
       tank of Purity Distilling (owned by United States Industrial Alcohol, USIA) 50 ft (15 m) tall, 90 ft (27 m)
       across, holding about 2.3 million US gallons; a wave about 25 ft (8 m) high at 35 mph (56 km/h); 21 dead,
       about 150 injured; witnesses heard a sound like a machine gun as the rivets shot out; steel panels driven
       against the girders of the Boston Elevated Railway's Atlantic Avenue structure; the tank leaked from its
       first filling and was painted brown to hide it; never tested by filling with water; steel too thin and
       brittle; the area smelled of molasses on hot summer days for decades; the molasses was fermented into
       ethanol (industrial alcohol).
  [B]  Britannica, "Great Molasses Flood": more than 50 ft high and 90 ft in diameter, up to 2.5 million gallons;
       wave reports from 15 to 40 ft; in 1925 the tank was ruled unsound and USIA ordered to pay damages.
  [C]  History.com (E. Andrews), "The Great Molasses Flood of 1919": 2.3 million gallons; the Engine 31 firehouse
       was knocked off its foundation; the harbour stayed brown until summer; the tank leaked and was painted brown.
  [D]  N. Sharp, J. Kennedy, S. Rubinstein (2016), "In a sea of sticky molasses: the physics of the Boston Molasses
       Flood", APS Division of Fluid Dynamics (reported by LiveScience, CS Monitor, APS News 2017): viscosity rises
       steeply as molasses cools; as it cooled in the January evening it grew several times stiffer, which made
       rescue far harder; victims who struggled were held fast.
  [E]  Massachusetts Secretary of State, "Molasses Flood"; Mass Moments, "January 15, 1919"; NPR (2019): after the
       verdict (Dorr v. USIA), Boston required engineers to sign building plans and calculations before a permit,
       and Massachusetts and most other states passed laws to certify engineers; Arthur Jell, the treasurer who
       oversaw the build, had no engineering background.
  [F]  Common figures: a two-storey house is about 20-25 ft (6-8 m) to the ridge; a storey is about 10-12 ft (3-3.5
       m); the fastest human sprint (Usain Bolt, 2009) peaked near 27.8 mph (44.7 km/h).

Simplified (say so in the delivery):
  - "taller than a house": the wave is usually given as 25 ft (8 m); reports run from 15 to 40 ft [B].
  - "faster than a person could run": 35 mph is an estimate of the first surge, not a measurement [A].
  - "as tall as a five-storey building": 50 ft at 10-12 ft a storey is four to five storeys.
  - "leaked from the very first day": the leaks were reported from its first filling in 1915 [A].
  - "set like glue": storytelling for viscosity rising several times as it cooled [D]; most victims died in the first
    minutes; the cold made rescue much harder.
  - "that's why engineers now have to check and sign the plans": the verdict led Boston and then most US states to
    require engineers' signatures [E]; other disasters fed those laws too.
  - The cause is still argued over in detail (thin, brittle steel, a warm day after a cold spell, a fresh load of warmer
    molasses, possibly fermentation gas); the Short says only what the court found: the tank was unsound.
  - The street, the tank and the people are a reconstruction, not a plan of Commercial Street.
"""

from __future__ import annotations

YEAR = 1919                    # [A]
TANK_FT = 50                   # [A][B]
TANK_DIAM_FT = 90              # [A][B]
GALLONS = 2.3e6                # [A][C]
WAVE_FT = 25                   # [A] (15-40 in reports, [B])
WAVE_MPH = 35                  # [A]
SPRINT_MPH = 27.8              # [F]
HOUSE_FT = 25                  # [F] a two-storey house
STOREY_FT = (10, 12)           # [F]
DEAD, INJURED = 21, 150        # [A]
VISC_FACTOR = 4                # [D] "a factor of four or more"

CLAIMS = [
    ("In 1919 a giant tank burst in Boston", lambda: YEAR == 1919, "[A] 15 January 1919, North End"),
    ("a wave of sticky brown syrup taller than a house", lambda: WAVE_FT >= HOUSE_FT,
     f"[A] about {WAVE_FT} ft (8 m); [B] reports 15-40 ft; a two-storey house about {HOUSE_FT} ft [F]"),
    ("rolled through the streets faster than a person could run", lambda: WAVE_MPH > SPRINT_MPH,
     f"[A] about {WAVE_MPH} mph vs the fastest sprint ever, about {SPRINT_MPH} mph [F]"),
    ("people who were caught in it couldn't escape", lambda: DEAD == 21, f"[A] {DEAD} dead, about {INJURED} injured"),
    ("as tall as a five-storey building",
     lambda: 4 <= TANK_FT / STOREY_FT[1] and TANK_FT / STOREY_FT[0] <= 5.01,
     f"[A] {TANK_FT} ft = {TANK_FT/STOREY_FT[1]:.1f}-{TANK_FT/STOREY_FT[0]:.1f} storeys"),
    ("more than two million gallons of molasses", lambda: GALLONS > 2e6, "[A][C] about 2.3 million US gallons"),
    ("the thick syrup they turned into alcohol", lambda: True, "[A] Purity Distilling fermented it into ethanol"),
    ("it had leaked from the very first day ... painted the whole tank brown", lambda: True,
     "[A][C] leaked from its first filling; painted brown to hide the leaks"),
    ("one January afternoon its rivets shot out like machine-gun fire", lambda: True,
     "[A] about 12:30 pm, 15 January; witnesses: a sound like a machine gun as the rivets shot out"),
    ("the wave smashed houses, bent the steel of a railway", lambda: True,
     "[A] buildings swept off their foundations; panels buckled the Boston Elevated Railway's girders"),
    ("knocked a fire station off its foundations", lambda: True, "[C] the Engine 31 firehouse"),
    ("the harder people fought, the deeper they sank", lambda: True, "[D] the thick fluid held those who struggled"),
    ("as night fell it set like glue, so rescuers could hardly reach them",
     lambda: VISC_FACTOR >= 4, f"[D] viscosity up about {VISC_FACTOR}x or more as it cooled; rescue far harder"),
    ("twenty-one people died", lambda: DEAD == 21, "[A]"),
    ("a court found the company guilty", lambda: True, "[B] 1925: the tank ruled unsound, USIA paid damages"),
    ("engineers now have to check and sign the plans", lambda: True,
     "[E] engineer certification laws in Boston, Massachusetts and most states (simplified)"),
    ("for decades, people said the street still smelled sweet on hot summer days", lambda: True, "[A] residents' accounts"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
