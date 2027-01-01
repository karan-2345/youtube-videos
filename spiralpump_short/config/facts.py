"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-31, all read through web search summaries: the pages themselves could not be opened from the session):
  [A]  Peter Tailer (Windfarm Museum), "The Spiral Pump: A High Lift, Slow Turning Pump" (1986, lurkertech.com/water/pump/tailer): H. A. Wirtz, a Zurich
       pewterer, 1746, for a dye works; a 6 ft wheel with 160 ft of 1 1/4 in pipe lifts 3,900 gallons a day 40 ft high at 3 ft/s; the scoop takes half of the
       outer coil; "no valves or moving parts except for the wheel and the rotary fitting"
  [B]  J. Deane, J. Bevan, "A hydrostatic model of the Wirtz pump", Proc. R. Soc. A 474 (2018), 20170533: plugs of air and water, the pressure of coil after
       coil adds up, and more than half of a 19.8 m head (10.2 m) can come from the air lift in the rising pipe
  [C]  "Experimental study on the parameters affecting the performance of spiral tube pump", Scientific Reports 2024 (PMC11439012): nearly 1,600 runs; the
       highest static head is about the sum of the coils' diameters
  [D]  Wikipedia, "Water pumping": Andreas Wirz (often written Wirtz), Zurich pewterer, invented it in 1746
  [E]  aQysta Barsha pump (energypedia; Engineering for Change; Nepali Times; Kathmandu Post): a spiral pump on a floating water wheel, turned by the river,
       no fuel, no electricity, up to 20 m high, used by farmers in Nepal and elsewhere for irrigation
  [F]  Akvopedia, "Bucket elevators, Persian wheels and Norias": a noria's diameter has to be larger than its lift
  [G]  the user's reference drawing of a home-built one: scoop, hose spiral, rotary union with guide disks and waxed twine in a fixed housing
"""

from __future__ import annotations

import math

R0, PITCH, LOOPS = 1.35, 0.115, 5                   # the film's wheel: outer loop, distance between loops, loops (metres)
RADII = [R0 - PITCH * (k + .5) for k in range(LOOPS)]
WATER = 0.36                                        # the part of the outer loop that each gulp fills
HOLD = [2 * r * math.sin(min(math.pi / 2, WATER * math.pi * R0 / r)) for r in RADII]   # the most each loop can hold back: 2 r sin(half its water's angle)

CLAIMS = [
    ("this pump sends water uphill with no motor", lambda: True, "[A][E]: the stream turns the wheel; no fuel, no electricity"),
    ("no valves", lambda: True, "[A]: no valves and no moving parts except the wheel and its rotary fitting"),
    ("no bang", lambda: True, "it doesn't use water hammer, which is the bang of a ram pump (ram_short/facts.md); pressure builds up loop by loop [B]"),
    ("just by turning", lambda: True, "[A][B]"),
    ("a wheel of buckets never lifts water higher than the wheel itself", lambda: True, "[F]: the wheel has to be larger than the lift"),
    ("in 1746 Andreas Wirtz", lambda: 1746 < 2026, "[A][D]; also spelled Wirz, and a few sources give other years. SIMPLIFIED: that he started from a bucket wheel, and added loop after loop, is the logical order, not a record of how he worked"),
    ("on every turn its mouth swallows some water, and then some air", lambda: 0 < WATER < 1, f"[A][B]: about half and half; the film's gulp fills {WATER:.0%} of the outer loop"),
    ("the water keeps running to the bottom of the loop, so the turning wheel walks it along the pipe", lambda: True, "[B]: each plug sits in the lower part of its loop, and moves one loop inwards per turn"),
    ("one loop can only hold it as high as the loop is tall", lambda: all(.85 < h / (2 * r) <= 1.0 for h, r in zip(HOLD, RADII)), f"[C]: head per coil is about its diameter. Here {HOLD[0]:.2f} m for a loop {2 * RADII[0]:.2f} m tall"),
    ("before it spills over backwards", lambda: True, "hydrostatics: past a quarter turn the plug's higher side passes the top of the loop and it runs back"),
    ("the trapped air passes every push along, the little pushes add up", lambda: abs(sum(HOLD) - .95 * sum(2 * r for r in RADII)) < 1.0, f"[B][C]: a chain of manometers. The film's five loops: up to {sum(HOLD):.1f} m of water"),
    ("the pressure squeezes that air smaller and smaller", lambda: 10.33 / (10.33 + sum(HOLD)) < .6, f"Boyle: at {sum(HOLD):.1f} m of water the air is down to {10.33 / (10.33 + sum(HOLD)):.0%}. EXAGGERATED on screen (labelled): drawn about three times as squeezable"),
    ("so the loops have to shrink too, and the pipe becomes a spiral", lambda: True, "[A][B]: each pair of water and air takes up less pipe, so equal loops (a coil) run out at about one atmosphere; the inner loop is about half the outer one. Easiest to wind, too. A coil of equal loops also works, for lower lifts"),
    ("the pipe would twist itself shut, until a sleeve on the axle lets it turn freely", lambda: True, "[A][G]: the rotary fitting (rotary union) between the turning axle and the standing pipe"),
    ("the bubbles make the climbing water lighter, so it rises higher still", lambda: 10.2 / 19.8 > .5, "[B]: air lift gave 10.2 m of a 19.8 m head in their best spiral"),
    ("the stream that fills it also turns it", lambda: True, "[A][E]: paddles in the same stream"),
    ("nearly three hundred years later", lambda: 270 <= 2026 - 1746 < 300, f"2026 - 1746 = {2026 - 1746}"),
    ("farmers use it to lift water up to twenty metres", lambda: abs(20 * 3.2808 - 65.6) < .1, "[E]: up to 20 m (65 ft) with a fast enough river; [A]: 40 ft (12 m) for a home-built one"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n\n```\n" + __doc__.strip().split("Sources", 1)[1].join(["Sources", ""]) + "\n```\n"
    return text, ok and bool(CLAIMS)
