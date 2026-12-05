"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-04 in the research pass kept at Blender/pompeii_short/facts.md):
  [A]  Pilli E. et al. (2024), "Ancient DNA challenges prevailing interpretations of the Pompeii plaster casts",
       Current Biology (PMC11627482), read in full text: "While the soft tissue decayed, the outlines of the bodies
       remained and were recovered by excavators centuries later by filling the cavities with plaster"; casts
       "preserving the victims' shapes and encasing their bones"; 14 of 86 sampled casts held bone fragments; "the
       79 CE eruption"; the adult with a gold bracelet and a child on the lap, "often interpreted as mother and
       child", is a genetic male, not biologically related to the child. Harvard Medical School news, read.
  [B]  The Past (Current World Archaeology 138), read in page text, and an 1892 account (PMC9255051): Giuseppe
       Fiorelli had plaster poured into the first body hollows in 1863 after workmen broke into them.
  [C]  Arithmetic: 1863 - 79 = 1,784 years, said as "almost 1,800".

Simplified or disputed (say so in the delivery):
  - 1863 is the usual date; some sources give 1864 or 1860, and accounts differ on whether three or four bodies came
    out of that first find, so the script says only "a person".
  - Others had tried plaster in hollows before Fiorelli (search summary only), so the script says he "had them
    pour", not that he invented it.
  - Not every cast holds bones (2015 scans found no complete skeleton in 26 of them, and bones were often removed
    before casting), so the script says "many" hollows and "what was left".
  - The DNA result covers one of five people analysed; the script talks about one figure only.
  - The figure in the animation is a crouching person modelled for this video, not a scan of a real cast; the
    "clear ash" and the glass cast are a cut-away device, labelled on screen.
"""

from __future__ import annotations

ERUPTION = 79            # [A]
FIRST_CAST = 1863        # [B]
DNA_STUDY = 2024         # [A]
SAMPLED, WITH_BONE = 86, 14   # [A]

CLAIMS = [
    ("Vesuvius erupted in the year 79", lambda: ERUPTION == 79, "[A] 'the 79 CE eruption'"),
    ("the flesh rotted and left hollow shapes in the hardened ash", lambda: True, "[A] quoted in full above"),
    ("holes stayed underground for almost 1,800 years",
     lambda: 1700 < FIRST_CAST - ERUPTION < 1800, f"[C] {FIRST_CAST} - {ERUPTION} = {FIRST_CAST - ERUPTION}"),
    ("in 1863 Fiorelli had workmen pour in plaster", lambda: FIRST_CAST == 1863, "[B] (1860/1864 in some sources)"),
    ("many hollows still had bones inside", lambda: WITH_BONE > 0 and WITH_BONE / SAMPLED < 0.5,
     "[A] casts 'encasing their bones'; 14 of 86 sampled held bone fragments, so 'many', not 'all'"),
    ("in 2024 DNA showed the 'mother' was a man unrelated to the child", lambda: DNA_STUDY == 2024,
     "[A] Pilli et al., Current Biology, November 2024"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
