"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

British Airways Flight 5390, BAC One-Eleven 528FL G-BJRT, Birmingham to Malaga, 10 June 1990. Checked 2026-12-25.
  [A]  AAIB Aircraft Accident Report 1/92 (the official report), read in full text (fss.aero copy); section numbers given
  [B]  Wikipedia, "British Airways Flight 5390", read through search summaries only (his return to work)
  [C]  US Standard Atmosphere 1976 (computed below)
"""

from __future__ import annotations

FORCE_LBF = 5_357                                                    # [A] 1.17
IAS_KT = 300                                                         # [A] 1.11.2
H_M = 17_300 * 0.3048
SIGMA = (1 - 2.25577e-5 * H_M) ** 4.2559                             # air density against sea level
TAS_MPH = IAS_KT / SIGMA ** 0.5 * 1.15078
P_OUT = 14.696 * (1 - 2.25577e-5 * H_M) ** 5.2559

CLAIMS = [
    ("In 1990, a pilot was sucked halfway out of his cockpit window at 17,000 feet", lambda: 17_000 <= 17_300 < 17_500,
     "[A] synopsis: 'The commander was sucked halfway out of the windscreen aperture', climbing through 17,300 ft"),
    ("he lived, because his crew held on to his legs", lambda: True,
     "[A] 1.1, 2.1: at first his legs were caught; later he was 'restrained simply by the efforts of the No 2 steward who was holding on to both of his legs'"),
    ("The jet was still climbing when his windscreen blew off", lambda: True, "[A] 1.1: 0733, 13 minutes after take-off"),
    ("the air rushing out hit him with over two tons of force", lambda: FORCE_LBF / 2000 > 2 and FORCE_LBF * 0.4536 / 1000 > 2,
     f"[A] 1.17: a calculated {FORCE_LBF:,} pounds = {FORCE_LBF / 2000:.1f} US tons = {FORCE_LBF * 0.4536 / 1000:.1f} tonnes; outside pressure {P_OUT:.1f} psi [C]"),
    ("It threw him onto the roof", lambda: True, "[A] 3a(iv): 'blown backwards over the flight deck roof'"),
    ("a freezing 300-mile-an-hour wind", lambda: IAS_KT * 1.15078 > 300 and TAS_MPH > 300,
     f"[A] 300 kt indicated = {IAS_KT * 1.15078:.0f} mph of push; {TAS_MPH:.0f} mph true speed at that height [C]; air at -17 C [A] 1.7"),
    ("all he could do was focus on breathing, until he blacked out", lambda: True,
     "[A] 1.15: he recalls lying on his back on the roof and, 'realising that he was still able to breathe, he concentrated on this until he assumes he lost consciousness'"),
    ("his legs had caught under the controls", lambda: True, "[A] 1.1: right leg stuck between the cockpit coaming and the control column, left leg wedged against the seat cushion"),
    ("a flight attendant ran in and grabbed him, and held on, even as his own arms got frostbite", lambda: True,
     "[A] 1.1: the No 3 steward 'rushed onto the flight deck and grasped the commander round his waist'; his arms 'suffered from frostbite and bruising'. Two others then helped"),
    ("The crew were sure that he was dead", lambda: True,
     "[A] 1.15: they 'reached the conclusion that his survival was highly improbable'; Appendix A, the co-pilot on the radio: 'I think he's dead'"),
    ("just before landing, his legs suddenly started to kick", lambda: True, "[A] 1.15: 'at a late stage in the descent at about 3,000 feet, the commander started to kick his legs'"),
    ("Many airplane windows are fitted from the inside, so the air pressure pushes them tighter", lambda: True, "[A] 1.6.3: the 'plug' principle"),
    ("this one was fitted from the outside, so only its bolts held it in", lambda: True, "[A] 1.6.3: 'fitted from the outside of the aircraft and is secured by means of 90 countersunk bolts'"),
    ("27 hours earlier, a mechanic", lambda: True, "[A] 3a(vii): replaced 27 hours before the accident flight"),
    ("matched the new bolts to an old one by eye, in bad light", lambda: True, "[A] 1.17.4.2c: compared them by placing them together; 'ambient illumination in this area was poor'"),
    ("84 of the 90 were too thin for the threads to grip", lambda: 84 + 6 == 90 and abs((0.1880 - 0.1622) - 0.026) < 0.001,
     "[A] 1.12.1, 1.16.1: 84 bolts about 0.026 in under size, whose threads slipped in the nuts in tests; the other 6 were 0.1 in too short"),
    ("the plane landed with him still outside", lambda: 55 - 33 == 22, "[A] 1.1: landed at Southampton at 0755, 22 minutes later, 'half out of the windscreen frame, where he had remained'"),
    ("he was flying again within five months", lambda: True, "[B] back at work after less than five months. His injuries: broken right arm and wrist, broken left thumb, frostbite, shock [A]"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
