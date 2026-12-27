"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-27). The pages themselves could not be opened from the cloud session (arxiv.org, wikipedia.org and the university sites are
not on its network list), so every source below was read through search summaries of it, not in full text:
  [A]  Kondo, Nakanishi, "Rattleback dynamics and its reversal time of rotation", arXiv 1704.06717 (2017)
  [B]  Bondi, "The rigid body dynamics of unidirectional spin", Proc. R. Soc. Lond. A 405, 265-274 (1986), as described by Franti, arXiv 1202.6506, and
       by D. Darling's encyclopedia ("celt")
  [C]  Garcia, Hubbard, "Spin reversal of the rattleback: theory and experiment" (1988), as described in [A] and arXiv 1202.6506
  [D]  Wikipedia, "Rattleback"
  [E]  University demonstrations: North Carolina State ("press down, quickly release and it will spin counter clockwise"), Iowa 1M40.90 ("it will also turn
       in a counter-clockwise direction if you just start it rocking by tapping one end"), Wisconsin, Saint Mary's, Clarkson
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

CLAIMS = [
    ("this stone can reverse its own spin", lambda: WZ("wrong")[0] < -6 and WZ("wrong")[I0 + 480] > 2,
     f"[A][B][D]; [F] spun clockwise at {abs(WZ('wrong')[0]):.1f} rad/s it stands still after {M['runs']['wrong']['stop']:.2f} s and then turns anticlockwise. Nothing in the simulation tells it to"),
    ("it only does this when spun in one direction", lambda: (WZ("right")[:3000] > 0).all(),
     "[D] most rattlebacks reverse only from their 'strong' direction, because friction stops them before the weak reversal can build up; [E]; [F] spun the other way it just "
     "slows down. SIMPLIFIED: some rattlebacks reverse from both directions, one of them weakly"),
    ("which way it prefers depends on the stone", lambda: True,
     "[A] the sign of the skew angle sets it; [F] the mirror-image stone reverses from the opposite spin ('check'). In the film: anticlockwise, seen from above. Not said in the narration; in upload.md"),
    ("the curved base is twisted slightly out of line with the weight", lambda: 1 < TWIST < 10,
     f"[A] 'the principal axes of inertia should be misaligned to the principal directions of curvature', and the angle is small in typical ones; [B] the same; [F] here {TWIST:.1f} degrees, "
     "integrated from the solid's own shape, and drawn at its true size. The same stone with an untwisted base does not reverse ('check')"),
    ("friction at the contact point nudges it", lambda: np.abs(R["wrong"][400:900, 10:12]).max() > 0,
     "[B] friction at the contact gives a torque that would average to nothing if the axes lined up; with the twist it does not; [F] the arrow is the simulated friction force "
     "(direction and size, very large ones drawn a little shorter)"),
    ("the stone starts to rock, and the rocking grows", lambda: ROCK("wrong")[I0 - 200:I0].mean() > 20 * ROCK("wrong")[:60].mean(),
     f"[A][D] an instability of the pitching motion; [F] the energy of rocking grows {ROCK('wrong')[I0 - 60:I0 + 60].mean() / ROCK('wrong')[:60].mean():.0f}-fold until the stop"),
    ("it takes energy from the spin until the spin runs out", lambda: SPIN("wrong")[I0] < .01 * SPIN("wrong")[0] and ROCK("wrong")[I0] < SPIN("wrong")[0],
     f"[E] Wisconsin: rotation turns into an up-and-down rocking; [F] at the stop {100 * ROCK('wrong')[I0 - 60:I0 + 60].mean() / TOTAL[0]:.0f} % of the starting energy is rocking, the rest has gone into friction"),
    ("the same twist turns the rocking into spin, the other way", lambda: SPIN("wrong")[I0 + 700] > 10 * SPIN("wrong")[I0 + 60],
     f"[A][E]; [F] the new spin holds at most {100 * SPIN('wrong')[I0:].max() / TOTAL[0]:.0f} % of the starting energy"),
    ("no energy is made", lambda: (np.diff(TOTAL) < 1e-3 * TOTAL[0]).all(), "[F] the two bars together only ever shrink. The narration never says that energy or angular momentum of the stone alone is kept: the slab pushes "
     "back on it (friction and the shifting support), and that outside torque is what turns it round"),
    ("this is called a rattleback", lambda: True, "[D] also celt or wobblestone"),
    ("even a gentle rocking motion can make it spin", lambda: WZ("tap")[:180].max() < .01 and WZ("tap")[480:1200].min() > .5,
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
