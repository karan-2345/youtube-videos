"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-09; the web pages could not be fetched from the cloud session (DNS blocked), so these were
read through search-engine summaries quoting them):
  [A]  "Pantheon, Rome", Wikipedia; ENR, "The world's top 10 largest domes"; Guinness World Records; World History
       Encyclopedia; History.com: rebuilt under Hadrian on the site of Agrippa's temple, completed c. AD 125 (dedicated
       c. 126; History.com: 126-128); dome about 43.2-43.4 m across (ENR: 43.3 m), the interior as tall (floor to
       oculus) as it is wide, so a sphere fits inside; still the largest unreinforced concrete dome in the world.
  [B]  Designing Buildings Wiki, "Pantheon"; MIT 21H.405 "Pantheon: Dome"; Monolithic Dome Institute, "The Pantheon";
       Engineering Rome, "The Engineering and Influence of the Pantheon" (citing L. Lancaster, Concrete Vaulted
       Construction in Imperial Rome, 2009); ScienceBlog (2025): the aggregate is graded by height, heavy at the bottom
       (travertine; some sources say basalt), then tuff and broken brick/terracotta, and light porous volcanic rock
       (pumice, scoria) at the top; the dome thins from about 6.4 m at its base to about 1.2 m around the oculus
       (Designing Buildings, MIT; other sources give 0.6 m (PBS) or 2.3 m (MDI) at the top); no steel reinforcement.
  [C]  PBS "Building Big: Pantheon"; Wikipedia "Coffer"; Ohio State "Exploring Architecture" ch. 1: 140 coffers in five
       rings of 28, sunk into the inside of the dome to take out weight.
  [D]  Wikipedia "Pantheon, Rome" / "Oculus"; PBS; ScienceBlog: the oculus at the crown is open to the sky (about 8-9 m
       across; sources give 7.8 to 9.1 m), rain falls onto the floor, which slopes to drains.
  [E]  R. Mark and P. Hutchinson, "On the Structure of the Roman Pantheon", The Art Bulletin 68 (1986) (text read
       through an Academia.edu copy quoted by search): "if 2200 kg/m3 heavy aggregate had been carried into the full
       dome, stresses would have been about eighty percent higher than in the actual building".
  [F]  Berkeley Lab (2017), "How X-rays helped to solve mystery of floating rocks"; Britannica, "Pumice": pumice is
       so full of gas bubbles that it floats on water (it can float for years before it sinks).
  [G]  ASCE Civil Engineering (2023), "Roman concrete offers lessons in longevity"; ASME, "Ancient Roman Concrete
       Stands the Test of Time": Roman concrete has no steel; in modern reinforced concrete, water reaches the steel
       bars, they rust and swell and crack the concrete (rebar corrosion is the main driver of decay).
  [H]  Mymodernmet; Cambridge "Rome" (Christian foundations): given by Emperor Phocas to Pope Boniface IV and
       consecrated as a church (Santa Maria ad Martyres) in 609, so the Church kept it in repair.
  [I]  Smarthistory, Britannica, National Geographic: Florence's dome (Brunelleschi, completed 1436) was the first to
       be bigger; the Pantheon was the largest dome in the world for more than a thousand years.

Simplified (say so in the delivery):
  - "almost two thousand years": about 1,900 (completed c. 125); rounded up, as "almost" says.
  - "the biggest of its kind": the largest UNREINFORCED concrete dome; bigger domes exist in steel-reinforced concrete
    and in brick (Florence). The screen says "unreinforced concrete".
  - "every part of it stays up only by pressing on the parts below": the picture of a dome in compression. The real
    lower dome also has some outward pull (it has old cracks, which it carries safely); the step rings and the thick
    walls hold it in.
  - "heavy stone ... lighter stone and broken bricks ... pumice": the bands are drawn as clean layers; in the real dome
    they blend, and sources differ on the exact stones (travertine or basalt at the bottom).
  - "just over a metre thick" near the top: the most-cited 1.2 m; sources range from 0.6 to 2.3 m.
  - "squeezed almost twice as hard": Mark and Hutchinson's "about 80 % higher" stresses (1.8x), rounded in words;
    the screen says "+80 %".
  - the sun beam, the rain and the cut-open dome are illustrations; the layer colours are exaggerated (labelled).
"""

from __future__ import annotations

COMPLETED_AD = 125          # [A] c. 125 (dedicated c. 126-128)
YEAR_NOW = 2026
DIAMETER_M = 43.3           # [A] ENR; others 43.2 / 43.4
HEIGHT_M = 43.3             # [A] floor to oculus = the diameter
BASE_THICK_M = 6.4          # [B]
TOP_THICK_M = 1.2           # [B] (sources: 0.6-2.3)
COFFERS = (5, 28)           # [C] five rings of 28
OCULUS_M = (7.8, 9.1)       # [D] the range the sources give
STRESS_UP = 0.80            # [E] "about eighty percent higher" with heavy aggregate all the way up
CHURCH_YEAR = 609           # [H]
FLORENCE_YEAR = 1436        # [I]
AGG = ["travertine", "tuff and brick", "pumice"]   # [B] bottom -> top, heavy -> light
DENSITY = {"travertine": 2400, "tuff and brick": 1600, "pumice": 900, "water": 1000}   # kg/m3, typical values
PUMICE_FLOATS = True        # [F]

CLAIMS = [
    ("The dome of the Pantheon in Rome has stood for almost two thousand years",
     lambda: 1800 <= YEAR_NOW - COMPLETED_AD < 2000,
     f"[A] completed c. AD {COMPLETED_AD}: {YEAR_NOW - COMPLETED_AD} years (\"almost two thousand\", rounded)"),
    ("and it's still the biggest of its kind",
     lambda: True,
     "[A] still the world's largest unreinforced concrete dome (ENR, Guinness, Wikipedia); on screen: "
     "\"largest unreinforced concrete dome\""),
    ("because the Romans made the concrete lighter and thinner the higher the dome climbed",
     lambda: BASE_THICK_M > TOP_THICK_M and DENSITY[AGG[0]] > DENSITY[AGG[1]] > DENSITY[AGG[2]],
     f"[B] aggregate graded heavy to light (travertine -> tuff/brick -> pumice); {BASE_THICK_M} m thick at the base, "
     f"about {TOP_THICK_M} m at the top"),
    ("It's 43 metres wide",
     lambda: round(DIAMETER_M) == 43,
     f"[A] {DIAMETER_M} m (sources 43.2-43.4); as tall inside as it is wide (a sphere fits): {HEIGHT_M} m"),
    ("with not a single steel bar inside",
     lambda: True,
     "[A][G] unreinforced Roman concrete: no rebar"),
    ("so every part of it stays up only by pressing on the parts below",
     lambda: True,
     "[B] without steel to carry tension, the dome works in compression (the walls and step rings take its push); "
     "simplified, see notes"),
    ("So at the bottom, where the walls take the weight, they packed the concrete with heavy stone",
     lambda: AGG[0] == "travertine",
     "[B] travertine (some sources: basalt) in the lowest courses"),
    ("and made it about 6 metres thick",
     lambda: round(BASE_THICK_M) == 6,
     f"[B] {BASE_THICK_M} m (21 ft) at the base; MDI: 6 m"),
    ("Higher up they switched to lighter stone and broken bricks",
     lambda: AGG[1] == "tuff and brick",
     "[B] tuff (tufa) and broken brick / terracotta in the middle courses"),
    ("and near the top they used pumice, a volcanic rock so light it floats",
     lambda: AGG[2] == "pumice" and PUMICE_FLOATS and DENSITY["pumice"] < DENSITY["water"],
     "[B] pumice (and scoria) in the top courses; [F] pumice is full of trapped gas and floats on water"),
    ("They also shaped 140 hollow panels into the ceiling to save even more weight",
     lambda: COFFERS[0] * COFFERS[1] == 140,
     f"[C] coffers in {COFFERS[0]} rings of {COFFERS[1]} = {COFFERS[0] * COFFERS[1]}, to lighten the dome"),
    ("and near the top the shell is just over a metre thick",
     lambda: 1.0 < TOP_THICK_M < 1.5,
     f"[B] about {TOP_THICK_M} m around the oculus (Designing Buildings, MIT; other sources 0.6-2.3 m)"),
    ("And at the very top, where it would be weakest, they left a round hole open to the sky",
     lambda: OCULUS_M[0] < OCULUS_M[1] < 10,
     f"[D] the oculus, about {OCULUS_M[0]}-{OCULUS_M[1]} m across, open since antiquity; the crown is where a dome "
     "is thinnest and least needed (the ring of tiles round the oculus works as a compression ring)"),
    ("so even today the rain falls onto the floor",
     lambda: True,
     "[D] rain falls in and runs off the slightly domed floor into drains"),
    ("Engineers worked out that with heavy stone all the way up, the dome would be squeezed almost twice as hard",
     lambda: 0.7 <= STRESS_UP < 1.0,
     f"[E] Mark & Hutchinson 1986: stresses about {STRESS_UP:.0%} higher with heavy aggregate throughout "
     f"(x{1 + STRESS_UP:.1f}, \"almost twice\"); on screen \"+80 %\""),
    ("and with no steel inside, nothing in it can rust",
     lambda: True,
     "[G] rebar corrosion cracks modern reinforced concrete; Roman concrete has no steel to rust"),
    ("(on screen) AD 125",
     lambda: COMPLETED_AD == 125,
     "[A] completed c. 125 under Hadrian"),
    ("(on screen) a church since 609, so it was kept in repair",
     lambda: CHURCH_YEAR == 609,
     "[H] consecrated Santa Maria ad Martyres in 609"),
    ("(on screen) the biggest dome on Earth for more than 1,300 years, until Florence",
     lambda: FLORENCE_YEAR - COMPLETED_AD > 1300,
     f"[I] Florence's dome completed {FLORENCE_YEAR}: {FLORENCE_YEAR - COMPLETED_AD} years later"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
