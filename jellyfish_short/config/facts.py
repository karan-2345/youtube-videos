"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-23, read through search summaries, because the pages can't be opened from a cloud session):
  [A]  Piraino, Boero, Aeschbach, Schmid 1996, "Reversing the Life Cycle: Medusae Transforming into Polyps and Cell
       Transdifferentiation in Turritopsis nutricula", Biological Bulletin 190:302 (the animal is now called T. dohrnii)
  [B]  Matsumoto, Piraino, Miglietta 2019, "Transcriptome Characterization of Reverse Development in Turritopsis dohrnii",
       G3 (PMC6893190): triggers are physical damage, bad conditions or aging; medusa -> cyst -> stolons -> polyp, polyp
       features 24-36 hours after the cyst; "no cell tracking ... has been performed to confirm" transdifferentiation
  [C]  American Museum of Natural History, "The Immortal Jellyfish": about 4.5 mm across, tentacles retract, the body
       shrinks, it sinks to the sea floor and starts again as a polyp; Smithsonian NEMESIS: adults up to 3.3 mm
  [D]  Wikipedia, "Turritopsis dohrnii": bright red stomach, cross-shaped in section; young medusae 1 mm with 8 tentacles,
       adults 80-90; most are eaten or fall ill before they can revert
  [E]  Kubota 2011, "Repeating rejuvenation in Turritopsis, an immortal hydrozoan", Biogeography 13:101 (Kyoto University,
       Shirahama): one colony from Okinawa, May 2009 to March 2011, ten rejuvenations
  [F]  Smithsonian Magazine, Discover, Natural History Museum London: ball-like cyst, new polyp, genetically identical
       medusae a few weeks later
  [G]  Schmid and co-workers (reviewed with [A]): isolated striated muscle of a hydrozoan jellyfish turned into smooth
       muscle and then into nerve cells in the dish; in the cyst itself it is inferred, not filmed
  [H]  Plazi treatment of T. dohrnii: polyps with 12-20 thread-like tentacles over the upper three quarters of the body,
       pear-shaped medusa buds below it, colourless to pinkish, stalk in a firm brown sheath
  [I]  Miglietta 2023, PNAS letter (PMC10089194): a sister species, T. rubra, can also turn back, though less often
"""

from __future__ import annotations

BELL_MM = (2.7, 4.5)                    # [C][D] adult bell, the range the sources give
LITTLE_NAIL_MM = 9.0                    # a small adult's little fingernail is about 9-10 mm wide
CYST_TO_POLYP_H = (24, 36)              # [B]
KUBOTA = {"start": (2009, 5), "tenth": (2011, 3), "times": 10}   # [E]
KUBOTA_MONTHS = (KUBOTA["tenth"][0] - KUBOTA["start"][0]) * 12 + KUBOTA["tenth"][1] - KUBOTA["start"][1]

CLAIMS = [
    ("this tiny jellyfish can return to an earlier stage of its life", lambda: True, "[A][B][C] the adult medusa turns back into a polyp, the stage it budded from"),
    ("smaller than the nail on your little finger", lambda: max(BELL_MM) < LITTLE_NAIL_MM, "[C][D] about 4.5 mm at most, against a nail about 9-10 mm wide"),
    ("when it is hurt, starving or growing old", lambda: True, "[A][B] physical damage, adverse conditions (starvation is the usual lab trigger) or aging"),
    ("it doesn't have to die, because it can start its life all over again", lambda: True, "[A][B] in the lab nearly all healthy medusae managed it; it 'can', it does not always"),
    ("as if a butterfly could turn back into a caterpillar", lambda: True, "a comparison (adult form back to young form), not a claim about butterflies: it says 'as if'"),
    ("most jellyfish begin as a polyp, a tiny stalk on the sea floor", lambda: True, "[A][D] simplified: an egg and a swimming larva come first, and a few jellyfish have no polyp"),
    ("which buds off young jellyfish that swim away, grow up, breed and then die", lambda: True, "[A] most medusae die after they have spawned"),
    ("it sinks to the sea floor, pulls in its tentacles and shrinks into a soft little ball", lambda: True, "[B][C] medusa -> contraction -> cyst; the 'clover' stage on the way is from [A]"),
    ("within a few days that ball grows roots and becomes a polyp again", lambda: max(CYST_TO_POLYP_H) <= 72, "[B] stolons ('roots') and polyp features 24-36 hours after the ball forms"),
    ("its old cells seem to change jobs", lambda: True, "[A][B] 'seem': the evidence is strong, but nobody has followed single cells through the ball"),
    ("a cell that once worked as muscle could become a nerve", lambda: True, "[G] shown for isolated jellyfish muscle in a dish, so the script says 'could'"),
    ("scientists call this transdifferentiation", lambda: True, "[A][B] one mature cell type turning into another"),
    ("the new polyp then buds off copies of the old jellyfish", lambda: True, "[F] genetically identical medusae"),
    ("in a lab in Japan, one family line started over ten times in two years", lambda: KUBOTA["times"] == 10 and KUBOTA_MONTHS <= 24, f"[E] ten times in {KUBOTA_MONTHS} months, a Turritopsis from Okinawa kept at Shirahama"),
    ("that doesn't make it truly immortal", lambda: True, "[C][D] it can still be killed; 'immortal' is a nickname"),
    ("in the wild, most are eaten or fall ill before they get the chance", lambda: True, "[D]"),
    ("almost every other animal can only grow older", lambda: True, "[I] 'almost': its sister species T. rubra and a few other jellyfish can turn back too"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
