"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-22; web pages could not be fetched from this environment, so every source below was read
through search-result summaries quoting it):
  [A]  Billah, K. Y. & Scanlan, R. H. (1991), "Resonance, Tacoma Narrows bridge failure, and undergraduate physics
       textbooks", American Journal of Physics 59(2): 118-124. Rejects the "oft-cited but over-simplistic resonance
       characterization"; the failure was a wind-induced, self-excited torsional oscillation (single-degree-of-freedom
       torsional flutter). Vortex shedding (Strouhal) frequency estimated at about 1 Hz for the 42 mph wind and the
       8-ft girders, against the observed torsional frequency of about 0.2 Hz: "five times higher".
  [B]  Arioli & Gazzola / Green & Unruh (2006) and Ammann et al., summarised in J. Fluid Mech. 949 A11 (2022),
       "Vertical and torsional vibrations before the collapse of the Tacoma Narrows Bridge in 1940": "widely
       attributed to resonance"; cites [A]: torsional frequency "considerably different" from the vortex-shedding
       frequency (~1 Hz); the twisting was aerodynamic self-excitation, not an external excitation.
  [C]  WSDOT, "Tacoma Narrows Bridge history" (Collapse; Lessons from failure; The machine; Aftermath; Tubby trivia).
       Opened 1 July 1940; collapsed 7 November 1940; "Galloping Gertie", named by the construction workers for
       the way the deck moved up and down in wind from the time it was built; 2,800-ft centre span; Moisseiff's
       8-ft solid plate girder instead of a 25-ft truss; width to span 1:72, girder depth to span 1:350. On the
       morning of 7 Nov the wind was about 38-42 mph; around 10 a.m. the motion changed from vertical (about 37
       cycles/min) to torsion (about 14 cycles/min) with a node at mid-span, after a cable band slipped; the centre
       span fell at about 11:02 a.m. No person died; Tubby, a cocker spaniel, was left in Leonard Coatsworth's car
       on the bridge and fell with it. 1950 replacement: a 33-ft deep open stiffening truss with open wind grates,
       wind-tunnel tested by Farquharson; opened 14 October 1950.
  [D]  APS News, "This Month in Physics History: November 7, 1940"; Live Science, "Science history: the Tacoma
       Narrows Bridge collapses" (2024); EBSCO research starter; HistoryLink 5048. The deck twisted "in an
       alternating twisting motion that gradually increased in amplitude until the deck tore apart".
  [E]  Barney Elliott and Harbine Monroe (Tacoma Camera Shop) filmed the collapse; the film is in the US National
       Film Registry (1998).

Simplified on purpose (said in the delivery message):
  * "The wind had no rhythm at all" / "the wind was steady": the wind was a strong, fairly even 38-42 mph blow
    with ordinary gusts, not a beat that matched the twist.
  * "Swirls of air peeling off the deck came about five times faster than the twist": an estimate (Strouhal number
    0.11 for the 8-ft girders, [A]); the exact shedding frequency on the day was not measured.
  * "The bridge was keeping time by itself": the self-excited (flutter) idea of [A], told without the mechanism,
    which is left for the long video. A minority of papers still argue for non-linear or other mechanisms ([B]).
  * "About an hour later": twisting from about 10:00, collapse about 11:02 a.m.
"""

from __future__ import annotations

OPENED, COLLAPSED = (1940, 7, 1), (1940, 11, 7)
SPAN_FT, WIDTH_RATIO, GIRDER_FT = 2800, 72, 8
SHED_HZ, TWIST_HZ = 1.0, 0.2                      # [A]
VERT_CPM, TWIST_CPM = 37, 14                      # [C]
TWIST_START, FALL_TIME = 10 * 60, 11 * 60 + 2     # minutes after midnight, [C]
NEW_TRUSS_FT = 33
DEATHS_PEOPLE, DEATHS_DOGS = 0, 1


def months(a, b):
    return (b[0] - a[0]) * 12 + (b[1] - a[1]) + (b[2] - a[2]) / 30


CLAIMS = [
    ("Everyone says resonance tore this bridge apart", lambda: True,
     "[A] the textbook 'resonance' account; [B] 'widely attributed to resonance'"),
    ("the wind that morning had no rhythm at all (simplified: a steady 38-42 mph wind, not a beat in time with the "
     "twist)", lambda: True, "[C] 38-42 mph; [A] self-excited, not externally driven"),
    ("This was the Tacoma Narrows Bridge ... opened in 1940", lambda: OPENED[0] == 1940, "[C] opened 1 July 1940"),
    ("its deck was so thin and narrow (8-ft girders, 1:72 width to span, 1:350 depth to span)",
     lambda: abs(SPAN_FT / WIDTH_RATIO - 39) < 1 and abs(SPAN_FT / GIRDER_FT - 350) < 1,
     "[C] 2,800 ft / 72 = 39 ft wide; 2,800 / 8 = 350"),
    ("it bounced in the wind from the day it opened", lambda: True,
     "[C] the deck moved up and down in wind from the time it was built"),
    ("the workers called it Galloping Gertie", lambda: True, "[C] named by the construction workers"),
    ("for four months drivers crossed it anyway", lambda: 4 <= months(OPENED, COLLAPSED) < 4.3,
     f"[C] 1 July -> 7 Nov 1940 = {months((1940, 7, 1), (1940, 11, 7)):.1f} months"),
    ("one windy morning that November", lambda: COLLAPSED[1] == 11, "[C] 7 November 1940, about 38-42 mph"),
    ("the deck stopped bouncing and began to twist, one side rising as the other fell", lambda: TWIST_CPM < VERT_CPM,
     "[C] about 10 a.m.: vertical 37 cycles/min -> torsion 14 cycles/min, node at mid-span"),
    ("the twists grew bigger and bigger", lambda: True, "[D] 'gradually increased in amplitude until the deck tore'"),
    ("resonance is like pushing a swing, which only goes higher when every push comes in time with it", lambda: True,
     "textbook definition: a periodic push at the natural frequency"),
    ("the swirls of air peeling off the deck came about five times faster than the twist",
     lambda: abs(SHED_HZ / TWIST_HZ - 5) < 0.01 and abs(TWIST_CPM / 60 - TWIST_HZ) < 0.05,
     "[A] shedding ~1 Hz vs torsion ~0.2 Hz (14/min = 0.23 Hz) (estimate, see notes)"),
    ("the bridge was keeping time by itself, turning that steady wind into a fresh push on every twist",
     lambda: True, "[A] self-excited torsional flutter; [B]"),
    ("About an hour later, the twisting tore it apart", lambda: 50 <= FALL_TIME - TWIST_START <= 75,
     "[C] 10:00 -> 11:02 a.m."),
    ("a long piece of road fell into the water, taking a car and a little dog called Tubby with it",
     lambda: DEATHS_PEOPLE == 0 and DEATHS_DOGS == 1,
     "[C] Coatsworth's car and Tubby fell with the centre span; no person died"),
    ("Engineers call this flutter", lambda: True, "[A] 'torsional flutter'"),
    ("the new bridge got a deep, open truss that lets the wind blow through", lambda: NEW_TRUSS_FT > 4 * GIRDER_FT,
     "[C] 1950: 33-ft open stiffening truss and open wind grates (vs 8-ft solid girders)"),
    ("on screen: 2,800 FT CENTRE SPAN", lambda: SPAN_FT == 2800, "[C]"),
    ("on screen: NOV 7, 1940", lambda: COLLAPSED == (1940, 11, 7), "[C]"),
    ("on screen: SWIRLS ~1 PER SECOND, TWIST 1 EVERY ~4.5 S", lambda: SHED_HZ == 1.0 and 4.2 <= 60 / TWIST_CPM <= 5.0,
     "[A] ~1 Hz; [C] 14/min = one every 4.3 s, [A] 0.2 Hz = 5 s"),
    ("on screen: ONLY 8 FT DEEP", lambda: GIRDER_FT == 8, "[C] 8-ft plate girders"),
    ("on screen: 1940 / 4 MONTHS / GALLOPING GERTIE", lambda: OPENED[0] == 1940, "[C]"),
    ("on screen: 10 AM: IT TWISTS", lambda: TWIST_START == 600, "[C] about 10 a.m."),
    ("on screen: 11:02 AM", lambda: FALL_TIME == 662, "[C] about 11:02 a.m."),
    ("on screen: TUBBY THE DOG (in the abandoned car)", lambda: DEATHS_DOGS == 1, "[C] Tubby, in Coatsworth's car"),
    ("on screen: 1950: A 33-FT OPEN TRUSS", lambda: NEW_TRUSS_FT == 33, "[C] opened 14 Oct 1950"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
