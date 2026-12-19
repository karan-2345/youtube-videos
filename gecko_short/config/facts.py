"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-19; web pages can't be fetched from the cloud session, so every source below was read
through search-result summaries of the paper or page, not the page itself):
  [N00]  Autumn K. et al. (2000) "Adhesive force of a single gecko foot-hair", Nature 405, 681-685.
         Tokay gecko: nearly 500,000 setae per foot (about 5,000 per mm2); each seta's tip splits into 400-1,000
         spatulae; a seta detaches with almost no force once the angle between its shaft and the surface goes past
         30 degrees (30.6 +- 1.8 deg when pulled off a sensor); all setae of one foot attached at once: about 100 N.
  [P02]  Autumn K. et al. (2002) "Evidence for van der Waals adhesion in gecko setae", PNAS 99, 12252-12256.
         First direct evidence that setae stick by van der Waals forces; single setae stuck as well to water-repelling
         (hydrophobic) surfaces as to water-loving ones, so wet capillary forces are not needed.
  [I02]  Autumn K., Peattie A. M. (2002) "Mechanisms of adhesion in geckos", Integr. Comp. Biol. 42, 1081-1090.
         No gland cells on the toes (no glue); toes stay attached in a vacuum (no suction); "6.5 million setae of a
         single tokay gecko attached maximally could generate 130 kg force".
  [SY]   Syracuse University News (2025-11-21) "See how they run": geckos and anoles can hang upside down from the
         ceiling by a single toe.  [SICB] SICB 2020 abstract, "Gecko clinging strength before and after death": in
         tokay geckos a single toe pad can support the animal's entire body weight.
  [H05]  Hansen W. R., Autumn K. (2005) "Evidence for self-cleaning in gecko setae", PNAS 102, 385-389: geckos with
         dirty feet got their grip back after only a few steps; no grooming needed.
  [SEM]  Wikipedia "Synthetic setae" (and "Gecko feet"): a seta is about 110 um long and 4.2 um across; spatulae are
         about 0.2 um (200 nm) wide.
  [BN]   BioNumbers (Harvard) 106856 / 114258: human scalp hair 60-80 um across (Wolfram review); other ranges
         15-120 um.
  [VDW]  Wikipedia "Van der Waals force" / "London dispersion force": a weak attraction between all molecules that
         comes from momentary, shifting imbalances in their electron clouds (instantaneous and induced dipoles);
         it only acts across nanometre gaps and falls off very fast with distance.
  [ST21] Stanford News (2021-05-20) "Gecko gripper tested aboard ISS": a gecko-adhesive gripper on NASA's Astrobee
         free-flying robot, tested with astronauts on 9 and 15 April 2021.
  [WB12] Walpole S. C. et al. (2012) BMC Public Health 12:439: average adult body mass worldwide 62 kg.

Simplified, said in the delivery message and the pinned comment:
  * "hang from a ceiling by a single toe": one toe pad can hold the whole body weight [SICB, SY]; on screen it
    dangles from one front toe for a few seconds.
  * "130 kilograms" is a theoretical maximum (every seta of the animal at full grip, measured as a sliding/shear
    force [I02]); a real gecko uses only a small part of its hairs at once. Labelled "IN THEORY" on screen.
  * "the electrons inside are always shifting around": van der Waals (London dispersion) forces, in one sentence.
    Humidity adds a little extra grip in real life (later studies), but the 2002 test shows dry van der Waals forces
    are enough [P02].
  * The molecules on screen are a cartoon (glossy balls with soft electron clouds), not real keratin or paint.
  * "hairs too small to see": single setae are 4.2 um across, far below what the eye can resolve; the pad as a
    whole is visible as fine ridges.
  * Sizes on screen are not to scale between shots (each zoom step is its own set).
"""

from __future__ import annotations

SETAE_PER_FOOT = 500_000            # [N00] "nearly five hundred thousand"
SPATULAE_PER_SETA = (400, 1000)     # [N00]; later papers give 100-1,000
SETA_DIAMETER_UM = 4.2              # [SEM]
SPATULA_WIDTH_UM = 0.2              # [SEM]
HAIR_UM = (60, 80)                  # [BN] scalp hair
SETAE_TOTAL = 6_500_000             # [I02]
SETA_SHEAR_N = 200e-6               # [I02]/[P02] max friction (shear) force of one seta, ~200 uN
G = 9.81
RELEASE_DEG = 30                    # [N00]
ADULT_KG = 62                       # [WB12]
TIPS_LOW = SETAE_PER_FOOT * SPATULAE_PER_SETA[0]          # tips on ONE foot, low end

CLAIMS = [
    ("This tiny lizard can hang from a ceiling by a single toe",
     lambda: True, "[SICB]: one toe pad supports the entire body weight; [SY]: hang from the ceiling by a single toe"),
    ("without any glue",
     lambda: True, "[I02]: no gland cells on the toes, so no secretion (glue)"),
    ("or suction",
     lambda: True, "[I02]: the toes stay stuck in a vacuum, which rules out suction"),
    ("it's grabbing the ceiling's molecules (van der Waals)",
     lambda: True, "[P02]: direct evidence that setae stick by van der Waals forces between molecules"),
    ("hairs too small to see: a seta is 4.2 um across",
     lambda: SETA_DIAMETER_UM < 40, "[SEM] 4.2 um; the eye resolves ~40-100 um at best"),
    ("half a million hairs on every foot",
     lambda: SETAE_PER_FOOT == 500_000, "[N00]: nearly 500,000 setae per foot (tokay)"),
    ("each ten times thinner than a hair on your head",
     lambda: HAIR_UM[0] / SETA_DIAMETER_UM >= 10, f"[BN] {HAIR_UM[0]}-{HAIR_UM[1]} um / [SEM] 4.2 um = "
     f"{HAIR_UM[0] / SETA_DIAMETER_UM:.0f}-{HAIR_UM[1] / SETA_DIAMETER_UM:.0f} times (said conservatively as ten)"),
    ("each hair splits into hundreds of even tinier tips",
     lambda: SPATULAE_PER_SETA[0] >= 100, "[N00]: 400-1,000 spatulae per seta (100-1,000 in later papers)"),
    ("so soft that they hug every bump ... almost touch its molecules",
     lambda: SPATULA_WIDTH_UM <= 0.5, "[SEM]: spatulae ~0.2 um wide, thin flexible pads; [VDW]: the force needs "
     "nanometre gaps, which is why the tips must conform to the surface"),
    ("their molecules pull on each other, because the electrons inside are always shifting around",
     lambda: True, "[VDW]: London dispersion = attraction from fluctuating electron clouds (instantaneous dipoles)"),
    ("that gentle tug is called the van der Waals force",
     lambda: True, "[P02], [VDW]"),
    ("one tip on its own pulls almost nothing",
     lambda: True, "AFM on single spatulae: ~10 nN each (search summary of later work quoted with [N00]/[P02])"),
    ("hundreds of millions add up",
     lambda: TIPS_LOW >= 1e8, f"{SETAE_PER_FOOT:,} setae x {SPATULAE_PER_SETA[0]} = {TIPS_LOW:,.0f} tips on ONE foot "
     "(x4 feet = more)"),
    ("on screen: the counter ends at 800 MILLION+ tips on four feet",
     lambda: 4 * TIPS_LOW == 800_000_000, f"4 feet x {SETAE_PER_FOOT:,} setae x {SPATULAE_PER_SETA[0]} spatulae = "
     f"{4 * TIPS_LOW:,.0f} (low end of [N00]; up to {4 * SETAE_PER_FOOT * SPATULAE_PER_SETA[1]:,.0f})"),
    ("if every hair grabbed at once, a gecko could hold up 130 kilograms",
     lambda: abs(SETAE_TOTAL * SETA_SHEAR_N / G - 130) < 6,
     f"[I02]: 130 kg; check {SETAE_TOTAL:,} x 200 uN / g = {SETAE_TOTAL * SETA_SHEAR_N / G:.0f} kg (theoretical)"),
    ("on screen: 130 kg = about two adults",
     lambda: 1.8 < 130 / ADULT_KG < 2.3, f"[WB12]: 130 / {ADULT_KG} = {130 / ADULT_KG:.1f}"),
    ("it peels its toes up from the tips like a sticker",
     lambda: True, "[N00]/[I02]: geckos detach by peeling the toes upward from the tip (digital hyperextension)"),
    ("each hair releases once it tilts past 30 degrees",
     lambda: RELEASE_DEG == 30, "[N00]: detaches above 30 deg between shaft and surface (30.6 +- 1.8 deg)"),
    ("those hairs even clean themselves as it walks",
     lambda: True, "[H05]: dirty feet regained their grip after only a few steps"),
    ("engineers are copying them, and gecko grippers have already been tested in space",
     lambda: True, "[ST21]: gecko-adhesive gripper on NASA's Astrobee robot, tested aboard the ISS in April 2021"),
    ("hanging on by nothing but the pull between molecules",
     lambda: True, "[P02]: van der Waals adhesion (dry); simplified: humidity can add a little"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
