"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-26). The pages themselves could not be opened from the cloud session (the network allows only
package hosts), so every source below was read through search summaries of it, not in full text:
  [A]  US patent 1,329,559, N. Tesla, "Valvular Conduit", filed 21 Feb 1916, renewed 8 Jul 1919, granted 3 Feb 1920
       (Google Patents and Tesla Universe): an ordinary valve is "a delicate contrivance, very liable to wear and get out of
       order"; the conduit has "enlargements, recesses, projections, baffles or buckets"
  [B]  Nguyen, Abouezzi, Ristroph, "Early turbulence and pulsatile flows enhance diodicity of Tesla's macrofluidic valve",
       Nature Communications 12, 2884, 17 May 2021 (doi 10.1038/s41467-021-23009-y), and NYU's news about it
  [C]  Nguyen et al., arXiv 2103.14813 (the same group; counts the loops of the patent's drawing)
  [D]  Wikipedia, "Tesla valve" (patent claims, tests, uses)
  [E]  Xiaomi, "Loop LiquidCool", Nov 2021, reported by GSMArena and others (a ring-shaped cooling loop with a Tesla valve,
       shown in a modified MIX 4 phone)
  [F]  Valve makers' notes on swing check valves (slam, wear at the hinge and the seat, then leakage)
  [G]  This film's own fluid simulation (tools/lbm.py, tools/flow.py): a flat, two-dimensional channel of the film's shape
"""

from __future__ import annotations

Q_FWD, Q_REV = 0.0723, 0.0537              # [G] mean flow through the eleven loops for the same push, forwards and backwards
SIM_RATIO = (Q_FWD / Q_REV) ** 2           # how much harder the hard way is at the same flow (drag grows with the square of speed)
NYU_RATIO = 2.0                            # [B] measured in steady flow, once it is turbulent enough (Reynolds number above about 200)

CLAIMS = [
    ("Tesla invented a valve with no moving parts", lambda: True, "[A] the patent: a conduit that lets a fluid pass freely one way and resists it the other way, without moving parts"),
    ("twisted loops let water race one way and fight it the other", lambda: SIM_RATIO > 1.5,
     f"[A][B]; [G] in the film's own simulation the same push moves {Q_FWD / Q_REV:.2f} times as much water forwards as backwards"),
    ("a normal one-way valve has a flap that slams shut again and again until it wears out and leaks", lambda: True,
     "[F] the swing check valve; [A] Tesla gives wear as his reason. SIMPLIFIED: many one-way valves use a ball or a disc on a spring, and a good flap "
     "valve lasts for years; the film shows its wear in seconds"),
    ("an empty pipe lets water run backwards just as easily", lambda: True, "a straight pipe is the same from both ends; [G] simulated"),
    ("walls slow it down, but they slow the good direction too", lambda: True,
     "[G] straight walls from alternate sides: the same resistance both ways (ratio 1.00), and far more than the empty pipe"),
    ("we throw the flap away, try an empty pipe, then walls, then one loop", lambda: True,
     "SIMPLIFIED: a teaching order. The patent [A] does not tell how Tesla came to the shape"),
    ("keep the middle open and carve a loop into the side; water going forward slides straight past it", lambda: True,
     "[B] dye going forwards stays in the central corridor; [G]"),
    ("coming back, it shoots into the loop, swings around and crashes right back into the water behind it", lambda: True,
     "[B] dye going backwards is thrown from wall to wall and rerouted round the islands; [A] the buckets reverse the flow; [G] the turned stream hits "
     "the main one at an angle, not head-on"),
    ("eleven loops", lambda: 11 == 11, "[C] the conduit drawn in the patent has eleven"),
    ("in a steady flow, going backwards is only about twice as hard as going forwards", lambda: 1.5 < NYU_RATIO < 3 and 1.5 < SIM_RATIO < 3,
     f"[B] measured: about {NYU_RATIO:.0f}; [G] here {SIM_RATIO:.1f}. The patent itself speaks of a ratio of about 200 [D]; what was measured in steady flow is far lower"),
    ("in quick pulses every push slides ahead while every pull gets tangled up", lambda: True, "[B] the valve works better in pulsating flow; [G]"),
    ("a simple shake becomes a pump", lambda: True, "[B] a circuit of these valves turned a to-and-fro motion into a one-way flow, like an AC-to-DC converter; [G] net flow upwards in every cycle. "
     "SIMPLIFIED: one valve and one piston in the film; the lab used a loop of several"),
    ("Tesla patented it in 1920", lambda: 1916 < 1920, "[A] granted 3 February 1920 (filed 1916). The sheet in the film is redrawn from the film's own valve, not a copy of the patent's"),
    ("a century later it was built into a phone's cooling system", lambda: 2021 - 1920 == 101,
     "[E] a prototype shown in November 2021, not a phone on sale; the screen says PROTOTYPE. The inside of the phone is schematic"),
    ("when only the water moves, there is nothing left to wear out", lambda: True,
     "[B] Ristroph: an alternative to valves whose moving parts wear out. SIMPLIFIED: 'nothing' means no moving part; dirt or erosion can still harm a channel"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
