"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2027-01-01, all read through web search summaries: the pages themselves could not be opened from the session):
  [A]  Wikipedia, "Trompe": a water-powered air compressor with no moving parts; bubbles go down with the water and are compressed in proportion to the
       head; the air gathers in a separation chamber (wind box); Ragged Chutes, 351 ft (107 m) shaft
  [B]  Practical Engineering (Grady Hillhouse), "What is a Trompe?" (2020): the pressure at the inlets falls below atmospheric, so air is sucked in; the turbulent
       water carries the bubbles down; in the chamber it slows and they rise and are trapped; the height of the second shaft sets the pressure of the air
  [C]  D. Millar, "A review of the case for modern-day adoption of hydraulic air compressors", Applied Thermal Engineering 69 (2014) 55-77: the level
       difference forebay to tailrace is the energy input; separator to tailrace is the delivery pressure; older efficiencies are about 20 points too high
  [D]  HAC demonstrator project paper (ACEEE 2017) and Low-tech Magazine, "History and Future of the Compressed Air Economy" (2018): eighteen (another list: seventeen) big hydraulic air compressors, 1896 to about 1929; most ran for decades, the last until 1981
  [E]  Cobalt Historical Society / Cobalt Mining Legacy: Ragged Chute ran from 1910 until December 1981; 40,000 cubic feet a minute at 120 psi; drills, hoists and
       ventilation of the Cobalt silver mines; the river drops 16.5 m there; stopped only twice for major repairs
  [F]  OSMRE trompe reports (M. Dunn, B. Leavitt, 2011): heads with many small tubes take in air better than a few big ones; no moving parts, no electricity
  [G]  Diving physics (UWA "Problems with pressure"): one atmosphere more for every 10 m; a bubble has 1/2 its volume at 10 m and 1/5 at 40 m
  [H]  Bubble dynamics (Duineveld 1995; Mougin & Magnaudet 2001, via arXiv 2507.12422): millimetre bubbles rise at about 0.3 m/s, and hardly faster when bigger
  [I]  US patent 6,638,024 (hydraulic air compressor): the water in the down pipe must be fast enough to overcome the bubbles' tendency to rise
  [J]  L. E. Schulze, "Hydraulic Air Compressors" (HathiTrust), and Cobalt Mining Legacy: the first one of Taylor's, Magog, Quebec, August 1896, 52 psi
  [K]  Catalan sources on the farga (IEC; Patrimoni Gencat): the trompe came from Italy in the 17th century and blew the iron hearths (not in the script)
"""

from __future__ import annotations

ATM, G, RHO = 101_325.0, 9.81, 1000.0
PSI = 6894.76
# the machine as it is built in the scene (metres): intake level, river below the falls, water level in the chamber
INTAKE, OUTLET, CHAMBER = 0.0, -5.0, -43.4
WATER, RISE = 2.7, 0.3                                     # m/s: the water in the down pipe of the scene, and a bubble's rise
gauge = lambda col: RHO * G * col
times = lambda d: 1 + gauge(d) / ATM                       # how many atmospheres at depth d

CLAIMS = [
    ("falling water can compress air without a motor or a single moving part", lambda: True, "[A], [B], [F]: 'no moving parts'. Nothing in the compressor moves but water and air (the valve and the drill that use the air do move)"),
    ("normally a motor hammers a piston to squeeze air", lambda: True, "the common reciprocating compressor; others use screws or vanes, so 'normally' is a simplification"),
    ("rushing water sucks air in through a ring of small tubes", lambda: True, "[B]: pressure at the inlets drops below the atmosphere's; [F]: many small tubes take in more air than a few big ones"),
    ("bubbles float up, so the water has to fall faster than they rise", lambda: WATER - RISE > 1.5, "[H]: about 0.3 m/s; [I]: water must overcome that; down pipes run at a few m/s"),
    ("the deeper they sink, the more water presses on them", lambda: abs(times(10) - 2) < .05, f"[G]: one atmosphere more every 10 m (computed: {times(10):.2f} at 10 m)"),
    ("on screen: 1/2, 1/3, 1/4, 1/5 of its size at 10, 20, 30, 40 m", lambda: all(abs(times(10 * k) - (k + 1)) < .15 for k in (1, 2, 3, 4)), f"[G], Boyle's law at constant temperature; size means volume (computed: {', '.join(f'{times(10 * k):.2f}' for k in (1, 2, 3, 4))}). Its width falls to 58 %"),
    ("a deep chamber where the water slows down, and the bubbles gather under the roof", lambda: True, "[A], [B]"),
    ("a second shaft lets the water climb back up, and its weight keeps the air squeezed", lambda: 4.5 < times(OUTLET - CHAMBER) < 5.1, f"[B], [C]: the column from the chamber up to the lower river sets the pressure (here {OUTLET - CHAMBER:.0f} m: {times(OUTLET - CHAMBER):.1f} atmospheres, {gauge(OUTLET - CHAMBER) / PSI:.0f} psi; Magog really gave 52 psi [J])"),
    ("the water climbs back up only because its exit is lower than its entrance", lambda: OUTLET < INTAKE, "[C]: the difference between the two river levels is the energy input"),
    ("that air can drive a rock drill", lambda: True, "[E]: rock drills, hoists and ventilation in the Cobalt mines"),
    ("in Canada, one river ran whole silver mines this way for seventy years", lambda: 1981 - 1910 >= 70, f"[E]: Ragged Chutes on the Montreal River, Ontario, 1910 to December 1981 ({1981 - 1910} years). After the silver boom it supplied whichever mines still worked"),
    ("it isn't free energy: the water comes out lower than it went in, and that drop pays for everything", lambda: 0 < gauge(INTAKE - OUTLET), "[C]: forebay to tailrace is the energy input"),
    ("it takes a falling river and a very deep shaft", lambda: abs(gauge(107 - 16.5) / PSI - 125) < 8, f"[A], [C], [E]: Ragged Chutes, 107 m deep with a 16.5 m drop; the column of {107 - 16.5:.1f} m gives {gauge(107 - 16.5) / PSI:.0f} psi, as reported (120 to 128)"),
    ("fewer than twenty big ones were ever built", lambda: max(17, 18) < 20, "[D]: 18 (or 17) big hydraulic air compressors, 1896 to 1929. Small forge trompes were common and aren't counted: hence 'big'"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
