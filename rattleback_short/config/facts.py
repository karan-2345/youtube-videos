"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-28). The pages themselves could not be opened from the cloud session (arxiv.org, wikipedia.org and the university sites are
not on its network list), so every source below was read through search summaries of it, not in full text:
  [A]  Kondo, Nakanishi, "Rattleback dynamics and its reversal time of rotation", arXiv 1704.06717 (2017)
  [B]  Bondi, "The rigid body dynamics of unidirectional spin", Proc. R. Soc. Lond. A 405, 265-274 (1986), as described by Franti, arXiv 1202.6506, and
       by D. Darling's encyclopedia ("celt")
  [C]  Garcia, Hubbard, "Spin reversal of the rattleback: theory and experiment" (1988), as described in [A] and arXiv 1202.6506
  [D]  Wikipedia, "Rattleback"
  [E]  University demonstrations: North Carolina State ("press down, quickly release and it will spin counter clockwise"), Iowa 1M40.90 ("it will also turn
       in a counter-clockwise direction if you just start it rocking by tapping one end"), Wisconsin, Saint Mary's, Clarkson
  [G]  Linda Hall Library, "Scientist of the Day: Gilbert Walker"; Walker, "On a curious dynamical property of celts", Proc. Cambridge Phil. Soc. (1895), and
       "On a dynamical top", Quarterly J. Pure and Applied Math. 28, 175-184 (1896), as listed there and in [D]
  [H]  Iowa 1M40.90, "Celts or Rattle Backs": the odd behaviour was first noticed by archaeologists studying prehistoric axes and adzes, which they call celts;
       [D] says the same of 19th-century digs, but marks that sentence "citation needed"
  [I]  Rojo, "The chiral knife edge: a simplified rattleback to illustrate spin inversion", arXiv 2309.06154: the torque has one sign, whichever way the body tilts
  [F]  This film's own rigid-body simulation (tools/rattle.py; assets/sim; run "python3 tools/rattle.py check")
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

SIM = Path(__file__).resolve().parents[1] / "assets" / "sim"
M = json.loads((SIM / "meta.json").read_text())
R = {k: np.fromfile(SIM / f"{k}.bin", np.float32).reshape(-1, 15).astype(float) for k in M["runs"]}
WZ, SPIN, ROCK = (lambda k: R[k][:, 12]), (lambda k: R[k][:, 13]), (lambda k: R[k][:, 14])
TWIST = abs(M["base_axis"] - M["weight_axis"])
I0 = int(M["runs"]["wrong"]["stop"] * M["rate"])
TOTAL = SPIN("wrong") + ROCK("wrong")

SH = M["shapes"]


def half_rocks(k: str, t0: float, t1: float) -> np.ndarray:
    """the turn (about the vertical, through the centre of mass) that the table gives the stone during each half rock, from the recorded contact point and force"""
    r = R[k]; b, c, a, d = r[:, 4], r[:, 5], r[:, 3], r[:, 6]; tilt = 2 * (b * d - a * c); T = (r[:, 7] - r[:, 0]) * r[:, 11] - (r[:, 8] - r[:, 1]) * r[:, 10]
    z = np.where(np.diff(np.sign(tilt)))[0]; z = z[(z >= 480 * t0) & (z < 480 * t1)]
    return np.array([T[i:j].sum() / 480 for i, j in zip(z, z[1:]) if j - i > 4])


CLAIMS = [
    ("spun clockwise, this stone stops, shakes and turns itself around", lambda: WZ("hook")[0] < -7 and WZ("hook")[int(480 * (M["runs"]["hook"]["stop"] + 1.2))] > 2 and WZ("wrong")[I0 + 480] > 2,
     f"[A][B][D]; [F] spun clockwise at {abs(WZ('hook')[0]):.1f} rad/s it stands still after {M['runs']['hook']['stop']:.2f} s and then turns anticlockwise. Nothing in the simulation tells it to. "
     "'Refuses' is a figure of speech: it does turn clockwise for those seconds. Which way a rattleback prefers depends on the stone [A]: a mirror-image one does the opposite ('check')"),
    ("spun the other way, it just keeps going", lambda: (WZ("right")[:3000] > 0).all(),
     "[D] most rattlebacks reverse only from one direction, because friction stops them before the weak reversal can build up; [E]; [F] it only slows down. SIMPLIFIED: some rattlebacks "
     "reverse from both directions, one of them weakly"),
    ("some prehistoric stone axes do the same thing", lambda: M["runs"]["axe"]["stop"] is not None and WZ("axe")[1440] > 2,
     f"[G] Walker's title of 1895 is about celts, the archaeologists' word for such axe heads; [H]; [F] an axe-shaped stone of the film (heavier at its blade) turns back after {M['runs']['axe']['stop'] or 0:.1f} s"),
    ("nobody could explain it until 1896, when a physicist found the secret underneath", lambda: True,
     "[A][B][G] Walker's paper of 1896 is called the first mathematically satisfactory analysis; it puts the cause in the base, whose lines of curvature are turned against the axes of the weight. "
     "SIMPLIFIED: he first showed it in Cambridge in 1895, and better models followed (Bondi 1986, Garcia and Hubbard 1988)"),
    ("a flat base just scrapes along and stops", lambda: abs(WZ("flat")[-1]) < .01, f"[F] sliding friction (0.32) under the whole base stops it within {np.flatnonzero(np.abs(WZ('flat')) > .05)[-1] / 480:.2f} s, shown in slow motion"),
    ("a round base balances on one small point, spins and rocks, but never turns back", lambda: SH["round"]["skew"] == 0 and (WZ("round") < 0).all() and ROCK("round")[:480].max() > 1e4,
     "[A] with the lines of the base and of the weight aligned there is no coupling of rocking and spin; [F] the same stone without the twist, rocking just as hard, only slows down"),
    ("twisted by about five degrees, it no longer lines up with the weight", lambda: 4.5 < TWIST < 5.8,
     f"[A] 'the principal axes of inertia should be misaligned to the principal directions of curvature', and the angle is small in typical ones; [B] the same; [F] here {TWIST:.1f} degrees, "
     "integrated from the solid's own shape, and drawn at its true size (the base is turned by 8 degrees, and the weight's own axis follows by 2.7)"),
    ("each time the stone rocks, the table pushes it slightly sideways", lambda: np.abs(R["rock"][20:300, 10:12]).max() > 0,
     "[B] friction at the contact gives a torque that would average to nothing if the axes lined up; with the twist it does not; [F] the arrow is the sideways part of the simulated friction force"),
    ("that push always turns it the same way", lambda: (half_rocks("rock", 0, 1.5) > 0).all() and (half_rocks("wrong", .9, 2.6) > 0).all(),
     f"[I] the torque's direction does not depend on which way the body tilts; [F] in {len(half_rocks('rock', 0, 1.5))} half rocks from rest and {len(half_rocks('wrong', .9, 2.6))} round the reversal, every single one "
     "turns the stone anticlockwise. SIMPLIFIED: rolling from side to side pushes weakly the other way [A], and wins in no shot of this film"),
    ("spun the wrong way, every rock slows it down, and the energy it loses makes the rocking stronger", lambda: ROCK("wrong")[I0 - 200:I0].mean() > 20 * ROCK("wrong")[:60].mean() and (np.diff(TOTAL) < 1e-3 * TOTAL[0]).all(),
     f"[A][D] an instability of the pitching motion; [F] the energy of rocking grows {ROCK('wrong')[I0 - 60:I0 + 60].mean() / ROCK('wrong')[:60].mean():.0f}-fold until the stop; the two bars together only ever shrink, no energy is made"),
    ("soon the spin is gone, but the stone is still rocking", lambda: SPIN("wrong")[I0] < .01 * SPIN("wrong")[0] and ROCK("wrong")[I0 - 60:I0 + 60].mean() > .2 * TOTAL[0],
     f"[E] Wisconsin: rotation turns into an up-and-down rocking; [F] at the stop {100 * ROCK('wrong')[I0 - 60:I0 + 60].mean() / TOTAL[0]:.0f} % of the starting energy is rocking, the rest has gone into friction"),
    ("the same pushes carry on and turn it around", lambda: SPIN("wrong")[I0 + 700] > 10 * SPIN("wrong")[I0 + 60],
     f"[A][E][I]; [F] the new spin holds at most {100 * SPIN('wrong')[I0:].max() / TOTAL[0]:.0f} % of the starting energy. The turning comes from outside, from the table"),
    ("it's called a rattleback", lambda: True, "[D] also celt or wobblestone"),
    ("tap one end, and the rocking alone makes it turn, only ever one way", lambda: WZ("tap")[:180].max() < .01 and WZ("tap")[480:1200].min() > .5,
     f"[E] tapping or pressing one end starts it turning in its preferred direction; [F] a 9 g copper bead falling 11 cm rocks it by about 5 degrees and it reaches {WZ('tap').max():.1f} rad/s"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {claim} | {'PASS' if good else '**FAIL**'} | {note} |")
    text = "# Facts\n\n" + (__doc__ or "").split("Sources", 1)[1].join(["Sources", ""]) + "\n| Claim | Check | Source and numbers |\n|---|---|---|\n" + "\n".join(rows) + f"\n\n**{'ALL PASS' if ok else 'FAILED'}**\n"
    return text, ok
