"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-26). Most of the pages could not be opened from the cloud session (its network allows mainly package
hosts), so the sources below were read through search summaries of them, not in full text:
  [A]  K. Atallah, D. Howe, "A novel high-performance magnetic gear", IEEE Transactions on Magnetics 37(4), 2844-2846, 2001: a
       coaxial gear of two magnet rotors with a ring of steel pole pieces between them; torque density above 100 kNm/m3
  [B]  K. Atallah, S. Calverley, D. Howe, "Design, analysis and realisation of a high-performance magnetic gear", IEE Proceedings
       Electric Power Applications 151(2), 135-143, 2004 (doi 10.1049/ip-epa:20040224): one was built and tested
  [C]  Patents on coaxial magnetic gears (US 7,982,351; 9,425,655; 9,685,851; 10,530,233; 10,707,742): the pole pieces modulate the
       fields of the rotors; their number is the sum of the two rotors' pole pairs; the gear slips harmlessly when overloaded
  [D]  Overload slip and re-engagement: engineerlive.com/node/19266; Machines 13(8), 716, 2025 (mdpi.com/2075-1702/13/8/716);
       University of Texas at Dallas (labs.utdallas.edu/epl): "inherent overload protection", "physical isolation"
  [E]  NASA on magnetic gears (ntrs.nasa.gov/citations/20180005333, 20180004692, 20210017978): no contact between teeth, so no gear
       lubrication and no contact wear; the best ones still carry less torque for their weight than aircraft gearboxes
  [F]  Ordinary gears: friction, heat, oil, pitting and wear (ntrs.nasa.gov/citations/20260002665; nrel.gov/docs/fy20osti/76776.pdf;
       apps.dtic.mil/sti/pdfs/ADA440977.pdf)
  [G]  Magnetic permeability of electrical steel, thousands of times that of air (Wikipedia, "Permeability (electromagnetism)")
  [H]  A review of magnetic gears, preprints.org/manuscript/202507.0392 (2025): side-by-side designs give far less torque than coaxial ones
  [S]  This film's own field simulation (tools/magnet.py): the magnetic field of every machine in the film, solved in two
       dimensions, with iron that does not saturate. The checks below read its results (renders/cache/field/field.json)
"""

from __future__ import annotations

import json
from pathlib import Path

INNER, OUTER, PIECES = 4, 22, 26            # pole pairs inside, pole pairs outside, pieces of steel
_F = Path(__file__).resolve().parents[1] / "renders/cache/field/field.json"
SIM = json.loads(_F.read_text()) if _F.exists() else None      # python3 -m tools.magnet writes it (10 s)
if SIM is None:
    raise SystemExit("no field solution yet: run  python3 -m tools.magnet  first")
GEAR, LOCK, PAIR, CANCEL = (SIM[k] for k in ("gear", "lock", "pair", "cancel"))
RATIO_SIM = GEAR["Tout"] / GEAR["Tin"]
GRIP = LOCK["Tout"] / PAIR["Tmax"]

CLAIMS = [
    ("these two gears never touch, yet one is turning the other through nothing but air", lambda: PAIR["gap"] > 0 and PAIR["Tmax"] > 0,
     f"[C][D][E]; [S] the pair turns with a gap of {PAIR['gap']:.3f} of its radius and passes on a torque. The card that slides through the gap is not magnetic. Bearings on the shafts still touch"),
    ("normal gears push tooth against tooth; the rubbing makes heat, needs oil and slowly grinds the metal away", lambda: True,
     "[F]. SIMPLIFIED: well-oiled gears last for years; the film shows the wear as a time-lapse and labels the heat as exaggerated"),
    ("opposite poles pull and matching poles push, so one wheel drags the other without contact", lambda: PAIR["Tmax"] > 0, "schoolbook; [S] the field in the film is computed, not drawn"),
    ("only the few magnets next to the gap do any work, so the grip is weak", lambda: GRIP > 5,
     f"[H]; [S] the same number of magnets grips {GRIP:.0f} times harder one inside the other. 'Any work' is rounded: the far magnets do very little, not exactly nothing"),
    ("with one wheel inside the other every magnet pulls at once, and they are locked together", lambda: LOCK["p1"] == LOCK["p2"] and LOCK["same_way"] > .99,
     "[S] all sixteen pairs push the same way; equal numbers of poles turn at equal speed (a magnetic coupling)"),
    ("a few big magnets inside and many small ones outside: the forces cancel", lambda: abs(CANCEL["Tout"]) < 1e-9 and abs(CANCEL["same_way"] - .5) < 1e-6,
     f"[C]; [S] without the steel {2 * INNER} big and {2 * OUTER} small magnets give a total torque of {abs(CANCEL['Tout']):.0e}: exactly half of the pushes go each way"),
    ("a ring of steel pieces that never moves", lambda: PIECES == INNER + OUTER,
     f"[A][C] stationary pole pieces between the rotors, as many as both rotors' pole pairs together: {INNER} + {OUTER} = {PIECES}. The rule is from the sources; the film's own numbers "
     "were chosen to fit it, they are not claimed to be those of the 2001 machine"),
    ("steel carries magnetism far better than air", lambda: 2000 / 1 > 100, "[G] relative permeability in the thousands against about 1"),
    ("the pull now flows mostly to the small magnets that help, not the ones that fight", lambda: GEAR["same_way"] > .75 and GEAR["Tout"] > .1,
     f"[C] the pieces modulate the field so that part of it matches the outer magnets; [S] {GEAR['same_way'] * 100:.0f} % of the push on the small magnets goes the same way with the steel, 50 % without. "
     "The white and red arrows are these computed pushes"),
    ("the pull hops from piece to piece, and each hop nudges the outer ring a little", lambda: True,
     "[C][S] the flux in the pieces is a pattern that travels round while the pieces stand still; each piece brightens and fades in turn. SIMPLIFIED: the change is smooth, not a jump"),
    ("five and a half quick turns become one slow, strong turn", lambda: OUTER / INNER == 5.5 and abs(RATIO_SIM - 5.5) < .03,
     f"[A][C] ratio of the pole pairs, {OUTER} / {INNER} = 5.5; [S] computed torque ratio {RATIO_SIM:.2f}. The outer ring turns the other way, as in the film"),
    ("overloaded, no tooth can snap: the magnets slip and catch hold again", lambda: True,
     "[C][D]. SIMPLIFIED: it catches again when the overload goes; long slipping can heat the magnets, and the shafts and bearings can still break"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
