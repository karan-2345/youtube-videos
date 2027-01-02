"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2027-01-02). The network of the cloud session doesn't allow these sites, so every source was read through search summaries of it, not in
full text.
  [A]  Chou and Hannaford, "Measurement and modeling of McKibben pneumatic artificial muscles" (1996), apps.dtic.mil/sti/pdfs/ADA299458.pdf: an inflatable bladder in
       a braided shell; the ideal model takes the threads as inextensible; the pull is greatest before it shortens and reaches zero at a braid angle of 54.7 degrees
  [B]  Festo data sheets, Fluidic Muscle DMSP: part 541405 (size 40): theoretical force 6000 N at 6 bar, maximum contraction 25 % of nominal length, diameter about 80 mm
       when contracted; parts 541403 and 541404 (sizes 10 and 20): also 25 %
  [C]  Festo, "Fluidic Muscle DMSP/MAS" catalogue: a rubber diaphragm with aramid yarns in a rhomboidal pattern; under pressure it widens, which makes a pull and a
       contraction along its length; the force is greatest at the start and falls with the stroke
  [D]  makezine.com "Joseph McKibben and the Air Muscle"; cyberneticzoo.com: McKibben, a physicist at Los Alamos, built it in the 1950s after polio had paralysed his
       daughter: a rubber tube in a sheath of woven nylon, fixed to a hand splint. It drew on an earlier German gas-filled design, and similar patents are older still
  [E]  Daerden and Lefeber, "Pneumatic artificial muscles: actuators for robotics and automation" (2002): contractile devices that move in only one direction, so two
       are coupled, as with skeletal muscles; compliant because gas can be compressed and because the force falls with the displacement
  [F]  Engine weights (axlewise.com and others): four-cylinder engines are listed at about 113 to 159 kg, a Honda K20 at about 125 kg without its accessories
  [G]  Wikipedia, "Pneumatic artificial muscles": usually used in pairs, one agonist and one antagonist
  [H]  Papers on McKibben sleeves: conventionally made on a maypole braider, which interlaces the threads round a mandrel
"""

from __future__ import annotations

import math

A0 = math.radians(21.0)                                  # angle of the threads to the tube's axis at rest (the film's sleeve)
ENGINE_KG, FESTO_N, FESTO_MAX = 150.0, 6000.0, 0.25      # [F], [B]


def sleeve(short: float) -> tuple[float, float]:
    """a sleeve of threads of fixed length, shortened by `short`: (angle of the threads in degrees, how many times wider)"""
    a = math.acos(math.cos(A0) * (1 - short))
    return math.degrees(a), math.sin(a) / math.sin(A0)


def pull(short: float) -> float:
    """the pull left after shortening: the ideal law [A] between Festo's two ends, 6000 N at rest and nothing at 25 % (a cautious straight mix)"""
    return FESTO_N * (1 - short / FESTO_MAX)


LIMIT = 1 - math.cos(math.radians(54.7356)) / math.cos(A0)
HOOK = 0.16                                              # how far the hook's muscle shortens with the engine on it

CLAIMS = [
    ("Filled with air, it gets shorter", lambda: sleeve(.25)[1] > 1 and A0 < math.radians(54.7), f"[A][C]: threads that start at {math.degrees(A0):.0f} degrees, well below 54.7, must shorten as the tube widens"),
    ("Like a muscle", lambda: True, "[C][G]: shortens and thickens when it works; Festo itself compares it with natural muscular movement"),
    ("Hard enough to lift a car engine", lambda: pull(HOOK) > ENGINE_KG * 9.81, f"[B][F]: a 40 mm muscle at 6 bar has about {pull(HOOK):.0f} N left after shortening by {HOOK:.0%}; an engine of {ENGINE_KG:.0f} kg needs {ENGINE_KG * 9.81:.0f} N"),
    ("Most robots move with motors and gears", lambda: True, "general knowledge: industrial arms use electric servo motors with reduction gears"),
    ("They are strong, but stiff and heavy", lambda: True, "[E]: the usual reason given for compliant actuators; gear drives are stiff by design"),
    ("A rubber tube alone only bulges out, and the load stays", lambda: True, "[A][C]: without the sleeve nothing links getting wider with getting shorter; a long rubber tube swells in a bulge, as a party balloon does"),
    ("Joseph McKibben, 1950s: rubber in a sleeve of woven threads", lambda: True, "[D]: the script says he wraps it, not that he was the first; the older German design is named in the description"),
    ("Strong threads woven in crossing spirals", lambda: True, "[A][H]: a helical braid, conventionally made on a maypole braider, which is the machine shown"),
    ("The threads hardly stretch", lambda: True, "[A]: taken as inextensible"),
    ("Every diamond gets wider, but also shorter", lambda: sleeve(.25)[1] > 1.5 and sleeve(.25)[0] < 54.7, f"[A], geometry: four sides of fixed length; at 25 % shorter the threads stand at {sleeve(.25)[0]:.0f} degrees and the sleeve is {sleeve(.25)[1]:.2f} times wider"),
    ("It agrees with a real one", lambda: abs(40 * sleeve(.25)[1] - 80) < 4, f"[B]: Festo's 40 mm muscle is about 80 mm wide at 25 %, this sleeve gives {40 * sleeve(.25)[1]:.0f} mm"),
    ("By up to a quarter of its length", lambda: FESTO_MAX == .25 and LIMIT > .25, f"[B]: 25 % is the maker's limit for every size; the geometry alone would stop at {LIMIT:.0%}"),
    ("The compressed air does the work", lambda: True, "[A]: work done by the gas; a compressor has to squeeze it first, with electricity"),
    ("It can pull, but never push", lambda: True, "[E]: moves in only one direction; without pressure it is a slack hose"),
    ("A second one on the other side, like biceps and triceps", lambda: True, "[E][G]: an antagonistic pair"),
    ("A robot arm with muscles at every joint", lambda: True, "[E][G]: built since the 1980s (Bridgestone's arms, Festo's Airic's arm, Shadow's hand); the arm in the film is our own design"),
    ("Springy enough to give way", lambda: True, "[E]: compliant, because air can be squeezed"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
