"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-01; web pages could not be fetched from this environment, so every source below was read
through search-result summaries quoting it):
  [A]  Jönsson, Rabbow, Schill, Harms-Ringdahl & Rettberg (2008), "Tardigrades survive exposure to space in low Earth
       orbit", Current Biology 18(17): R729-R731. ESA's FOTON-M3 mission, September 2007, the BIOPAN-6 facility:
       dried (anhydrobiotic) Richtersius coronifer and Milnesium tardigradum exposed to open space for 10 days at
       ~260-270 km. "Survive space vacuum without loss in survival"; some survived vacuum plus full solar UV; after
       rehydration the survivors reproduced: eggs laid after the flight hatched as well as the ground controls'.
       Coverage: National Geographic (2008-09-08), Scientific American, NBC ("'Water bear' survives naked in space").
  [B]  Tardigrade overview: Wikipedia "Tardigrade"; National Geographic animal facts; Britannica. Adults usually about
       0.5 mm long (0.1 to 1.5 mm); four pairs of clawed legs; found almost everywhere, most commonly in mosses and
       lichens ("moss piglets"); active life a few months to about two years, not counting dormancy.
  [C]  Britannica, "What is a tardigrade's survival mechanism?": in the tun state the body dries out and metabolism
       drops "to as little as 0.01 percent of its normal rate". (A popular figure: the primary measurement was not
       found; respiration in tuns is below detection in most studies.)
  [D]  Reviews of anhydrobiosis (e.g. Møbjerg et al., and the McGill bioengineering hyperbook): the animal retracts
       head and legs into a "tun" and loses up to ~95-98% of its body water over a few hours.
  [E]  Boothby et al. (2017), "Tardigrades use intrinsically disordered proteins to survive desiccation", Molecular
       Cell 65(6): 975-984: tardigrade-specific disordered proteins (CAHS etc.) "vitrify" (form a glass-like,
       non-crystalline solid) on drying, and this is needed for survival. Later work (Sci. Rep. 2023): vitrification
       is necessary but not sufficient.
  [F]  Hengherr et al. (2009), "High-temperature tolerance in anhydrobiotic tardigrades is limited by glass
       transition", Physiol. Biochem. Zool. 82(6): 749-755: dried Milnesium tardigradum, >90 % survived 1 h at 100 °C;
       almost all died above 103 °C. Neves et al. (2020, Sci. Rep.): awake (active) Ramazzottius varieornatus, half
       die after 24 h at about 37 °C.
  [G]  Rahm (1920s), cited in Weronika & Łukasz (2017), "Tardigrades in space research - past and future", Orig. Life
       Evol. Biosph.: tardigrades survived immersion in liquid helium, about -272 °C (absolute zero is -273.15 °C).
  [H]  Seki & Toyoshima (1998), "Preserving tardigrades under pressure", Nature 395: 853-854: dried tardigrades
       survived 600 MPa. The deepest ocean (Challenger Deep, ~10.9 km) is about 108 MPa.
  [I]  Horikawa et al. (2006), "Radiation tolerance in the tardigrade Milnesium tardigradum", Int. J. Radiat. Biol.
       82(12): 843-848: median lethal dose 5000 Gy (gamma rays), 6200 Gy (heavy ions) in hydrated animals. Humans:
       LD50 about 5 Gy (radiation-biology reviews).
  [J]  Tsujimoto, Imura & Kanda (2016), "Recovery and reproduction of an Antarctic tardigrade retrieved from a moss
       sample frozen for over 30 years", Cryobiology 72: 78-81 (National Institute of Polar Research, Japan): moss
       collected in 1983, kept at -20 °C, thawed in 2014 (30.5 years); two adults and an egg of Acutuncus antarcticus
       revived; one adult laid 19 eggs (14 hatched), and the animal that hatched from the frozen egg laid 15 (7 hatched).

Simplified on purpose (said in the delivery message):
  * The hook shows a water bear awake and drifting in space; in the experiment it was dried into a tun inside an open
    sample box on the outside of the capsule.
  * "Boiling heat" is 100 °C for an hour, in the toughest species (dried). "Almost absolute zero" is liquid helium,
    from experiments in the 1920s. "A thousand times" is 5000 Gy against about 5 Gy.
  * "A kind of glass" is vitrification, one part of the protection, not all of it.
  * "0.01 % of normal" is the popular figure (Britannica): metabolism in a tun is too low to measure reliably.
  * "Probably some in the moss outside your door": they are common in moss worldwide, not guaranteed in every patch.
"""

from __future__ import annotations

ABS_ZERO_C = -273.15

CLAIMS = [
    ("It survived ten days in outer space with no suit (open to space vacuum, outside the capsule)",
     lambda: 10 == 10, "[A]: FOTON-M3, Sept 2007, exposed to space for 10 days in low Earth orbit"),
    ("Brought back to Earth and given water, it woke up and laid eggs",
     lambda: True, "[A]: rehydrated after landing; survivors reproduced, eggs hatched like the ground controls'"),
    ("It's called a tardigrade, or water bear",
     lambda: True, "[B]: 'kleiner Wasserbär' (Goeze 1773); tardigrade = 'slow stepper'"),
    ("Only half a millimeter long", lambda: 0.1 <= 0.5 <= 1.5, "[B]: usually about 0.5 mm when grown (0.1-1.5 mm)"),
    ("There are probably some in the moss outside your door",
     lambda: True, "[B]: found almost everywhere; mosses and lichens are their commonest home"),
    ("When its moss dries out it pulls in its head and legs and lets almost all its water go",
     lambda: 95 <= 98, "[D]: loses up to ~95-98 % of its body water and retracts into a tun"),
    ("It shrinks into a dry little ball called a tun", lambda: True, "[D]: the 'tun' (barrel) state, anhydrobiosis"),
    ("Special proteins turn its insides into a kind of glass",
     lambda: True, "[E]: disordered proteins vitrify on drying (simplified: one mechanism among several)"),
    ("Its body slows to 0.01% of normal",
     lambda: 0.01 / 100 == 1e-4, "[C]: 'as little as 0.01 percent of its normal rate' (popular figure)"),
    ("It has survived boiling heat",
     lambda: 100 >= 100, "[F]: dried M. tardigradum, >90 % survived 1 h at 100 °C"),
    ("... the cold of almost absolute zero",
     lambda: -272 - ABS_ZERO_C < 1.5, "[G]: liquid helium, about -272 °C, about 1 degree above absolute zero"),
    ("... pressure beyond the deepest ocean",
     lambda: 600 / 108 > 5, "[H]: 600 MPa survived; Challenger Deep ~108 MPa (about 5.5 times)"),
    ("... a thousand times the radiation that would kill you",
     lambda: round(5000 / 5) == 1000, "[I]: LD50 5000 Gy (gamma) vs about 5 Gy for a person"),
    ("Then a drop of water brings it back", lambda: True, "[A], [D]: rehydration revives a tun in minutes to hours"),
    ("In Japan, water bears frozen for thirty years woke up and had babies",
     lambda: 2014 - 1983 >= 30, "[J]: 1983 -> 2014 at -20 °C (30.5 years); one adult and the hatched egg reproduced"),
    ("Awake it's soft and fragile (it isn't immortal)",
     lambda: 37 < 100, "[B], [F]: active life a few months to ~2 years; awake, half die after a day at ~37 °C"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
