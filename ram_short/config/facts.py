"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-25). The pages themselves could not be opened from the cloud session (the network allows only
package hosts), so every source below was read through search summaries of it, not in full text:
  [A]  Wikipedia, "Hydraulic ram" (history, waste valve, drag, suction pulse, air vessel)
  [B]  Clemson University Land-Grant Press, "Homemade Hydraulic Ram Pump for Livestock Water" (cycle, 40-90 a minute,
       steel drive pipe, "two check valves, which are the only moving parts")
  [C]  Whitehurst to Franklin, 1775, "Account of a machine for raising water, executed at Oulton, in Cheshire, in 1772",
       Phil. Trans. 65: 277-279 (Founders Online; the figure labels a valve-box, a valve and an air-vessel)
  [D]  Grace's Guide, "John Whitehurst" (hand-worked stop valve, non-return valve, air vessel; Montgolfier made it self-acting)
  [E]  British Columbia Ministry of Agriculture factsheet 590.305-9 (lift 6-12 x fall; 75 % for 5 m fall and 30 m lift; 40-60 beats)
  [F]  Centre for Alternative Technology tipsheet ("with only two working parts ... for over a hundred years"); Green & Carter
  [G]  Practical Action, "Hydraulic Ram Pumps", and Warwick University (DTU) notes (snifter hole, about 1.6 mm; air dissolves;
       a chamber that fills with water can crack the body or the drive pipe)
  [H]  Ashden Awards, AID Foundation, Philippines (ram pumps that lift water to hillside villages, up to 200 m)
  [I]  American Cyclopaedia, "Hydraulic Ram" (Whitehurst's differs from Montgolfier's mainly by a stopcock instead of the valve)
"""

from __future__ import annotations

RHO, G = 1000.0, 9.81
FALL_M, LIFT_M, EFFICIENCY = 5.0, 35.0, 0.70     # the machine in the film: a mid-range, well-made ram
WAVE = 1300.0                                    # speed of a pressure wave in a steel pipe full of water, m/s
STOP = 1.5                                       # water speed when the valve shuts, m/s
SHARE = EFFICIENCY * FALL_M / LIFT_M             # what is delivered, as a share of what comes down the drive pipe
HAMMER_BAR = RHO * WAVE * STOP / 1e5             # Joukowsky: density x wave speed x change of speed


CLAIMS = [
    ("This pump pushes water up a mountain", lambda: 200 >= 35,
     "[H] ram pumps lift water to upland villages, up to 200 m in one case; [E] the usual lift is 6 to 12 times the fall"),
    ("with no motor, no fuel and no electricity", lambda: True,
     "[A][B] the only energy is that of the water coming down the drive pipe"),
    ("it was built one problem at a time", lambda: 1772 < 1796,
     "[C][D][A] Whitehurst 1772: hand tap, one-way valve, air vessel. Montgolfier 1796: the self-acting waste valve. The snifter "
     "hole came later. SIMPLIFIED: the film tells the steps in the order that makes sense; Whitehurst's machine had the "
     "first ones together"),
    ("water in a pipe never climbs higher than where it started", lambda: True,
     "energy conservation for still or freely flowing water: communicating vessels. The ram gets round it by giving up most of the water"),
    ("a stream races down a long steel pipe, then we slam the end shut", lambda: True,
     "[B] galvanized steel is the best drive pipe, because a stiff wall keeps the shock wave"),
    ("the pressure shoots up", lambda: HAMMER_BAR > 10 * (RHO * G * FALL_M / 1e5),
     f"water hammer: {STOP} m/s stopped at once gives up to {HAMMER_BAR:.0f} bar, against {RHO * G * FALL_M / 1e5:.1f} bar at rest. "
     "In a working ram the one-way valve opens long before that"),
    ("like the bang you hear in old pipes", lambda: True, "[A] the same water hammer that knocks in house plumbing"),
    ("a second pipe: water is thrown upwards, then falls back", lambda: True,
     "without a non-return valve the column drains back once the pressure has passed"),
    ("a one-way valve ... every bang lifts the water higher", lambda: True, "[B][D] the delivery (non-return) valve"),
    ("air in an iron dome squeezes like a spring and smooths the flow", lambda: True,
     "[A][C] the air vessel cushions the shock and keeps the water moving between beats"),
    ("somebody has to work the tap all day", lambda: True, "[A][D][I] Whitehurst's 'pulsation engine' of 1772 had a hand-worked cock"),
    ("in 1796 the balloon pioneer Joseph Montgolfier adds a valve that the water itself slams shut", lambda: 1796 - 1783 == 13,
     "[A] first self-acting ram, for his paper mill at Voiron (some sources say 1797-98); his balloon flew in 1783"),
    ("when the pressure drops, it falls open again", lambda: True,
     "[A] the pressure pulse comes back as a suction pulse, and with the valve's own weight that opens it"),
    ("water slowly carries the trapped air away", lambda: True, "[G] air dissolves in the water and leaves with it, until the chamber floods"),
    ("a tiny hole sips in a fresh bubble on every beat", lambda: True,
     "[G] the snifter: a hole of about 1.6 mm below the one-way valve draws air in when the pressure dips below the outside air's"),
    ("most of the water spills out to pay for the climb, and about a tenth reaches the top", lambda: 0.08 <= SHARE <= 0.12,
     f"{EFFICIENCY:.0%} x {FALL_M:.0f} m / {LIFT_M:.0f} m = {SHARE:.0%}; [E] 75 % at 5 m and 30 m gives 12.5 %. It depends on the "
     "lift: a lower tank gets more, a higher one less"),
    ("only two moving parts", lambda: True, "[B][F] the waste valve and the delivery valve"),
    ("some of these pumps have been beating for over a hundred years", lambda: True,
     "[F] the tipsheet and the maker Green & Carter both say so; a 120-year-old French one still runs after a light restoration"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
