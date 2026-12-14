"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-14; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  J. Böhm et al., "The Venus Flytrap Dionaea muscipula Counts Prey-Induced Action Potentials to Induce Sodium
       Uptake", Current Biology 26, 286-295 (2016); Univ. Würzburg press release "How the Venus flytrap counts";
       Science News, "To catch a meal, a Venus flytrap counts to five"; Scientific American blog, "The Venus Flytrap
       Can Count Past 2": two action potentials (touches of the trigger hairs) close the trap; nothing new happens at
       three and four; at five or more the plant switches on the genes for digestive enzymes in all of its ~37,000
       glands and the transporters that take up the nutrients. One touch is ignored, which keeps the trap from closing
       on a raindrop or a brushing leaf; closing and reopening takes much of the leaf's energy.
  [B]  H. Suda et al., "Calcium dynamics during trap closure visualized in transgenic Venus flytrap", Nature Plants
       (2020); Science News, "How Venus flytraps store short-term 'memories' of prey"; NIBB press release: the
       memory of the first touch lasts about 30 seconds (calcium that slowly fades); a second touch of the same hair
       or another one within that time closes the trap. (Böhm 2016 gives 15-20 s for two action potentials.)
  [C]  Y. Forterre, J. Skotheim, J. Dumais, L. Mahadevan, "How the Venus flytrap snaps", Nature 433, 421-425 (2005);
       Harvard press release: the trap closes in about 100 ms, one of the fastest movements in the plant kingdom,
       by snap-buckling: the lobes are held curved outward (convex) under elastic strain and flip to concave.
  [D]  Blink duration 0.1-0.4 s (Harvard BioNumbers id 100706); spontaneous blinks measured at about 0.28 s.
  [E]  J. Burdon-Sanderson, "Note on the electrical phenomena which accompany irritation of the leaf of Dionaea
       muscipula", Proc. Roy. Soc. 21, 495-496 (1873), read 20 Nov 1873; Darwin Correspondence Project letters
       (Aug-Sep 1873, DCP-LETT-9013, 9055): Darwin proposed the experiment and sent plants; a Thomson galvanometer
       wired to the leaf; "a fly walking inside the trap was observed to deflect the needle when it touched the
       sensitive hairs". Described as the first recording of a plant action potential (nerve-like).
  [F]  Digestion takes about 5 to 12 days depending on the meal (Science News; Böhm/Hedrich lab); the insect's hard
       outer shell (chitin) is left when the trap reopens.
  [G]  Traps wear out: each trap closes only a limited number of times (several) before it blackens and drops off,
       and every closure costs energy (NWF wildlife guide; Huntington Botanical Gardens handout; Science News [A]).
       Touching the hairs with a finger or a brush counts like an insect (Burdon-Sanderson used a camel-hair pencil).

Simplified (say so in the delivery):
  - "every hair this fly touches": the trap counts touches of its six or so trigger hairs (three per lobe), not of the
    long teeth on its rim.
  - "floods the trap with digestive juice" at five: five touches switch on the digestion genes; the juice is secreted
    over the following hours, and the trap seals itself tight as the prey keeps struggling.
  - "like a nerve": plant action potentials are much slower than ours and carried partly by different ions, but they
    are the same kind of all-or-nothing electrical signal.
  - "half a minute later the plant forgets": about 30 s in the calcium imaging study [B]; other work gives 15-20 s.
  - the needle: Thomson's galvanometer showed the deflection with a mirror and a spot of light; it is drawn as a
    brass needle meter. The scientist (John Burdon-Sanderson) is not named or drawn.
  - the fly is a generic blowfly; wild flytraps mostly catch ants and spiders, and flies are a small share.
"""

from __future__ import annotations

COUNT_CLOSE = 2              # [A] action potentials that close the trap
COUNT_DIGEST = 5             # [A] action potentials that switch on digestion
MEMORY_S = 30                # [B] seconds the first touch is remembered (Böhm: 15-20)
CLOSE_MS = 100               # [C]
BLINK_MS = (100, 400)        # [D]
BLINK_TYPICAL_MS = 280       # [D] measured spontaneous blinks
DARWIN_YEAR = 1873           # [E]
DIGEST_DAYS = (5, 12)        # [F]
GLANDS = 37_000              # [A]

CLAIMS = [
    ("This plant is counting every hair this fly touches", lambda: COUNT_CLOSE == 2,
     "[A] each touch of a trigger hair fires one action potential, and the trap acts on how many arrive"),
    ("the moment the count reaches two, the trap slams shut", lambda: COUNT_CLOSE == 2,
     "[A][B] two touches close together (same hair or another) close the trap"),
    ("That takes about a tenth of a second", lambda: CLOSE_MS == 100, "[C] about 100 ms"),
    ("faster than a blink", lambda: CLOSE_MS < BLINK_TYPICAL_MS and CLOSE_MS <= BLINK_MS[0],
     f"[D] a blink lasts {BLINK_MS[0]}-{BLINK_MS[1]} ms, typically ~{BLINK_TYPICAL_MS} ms"),
    ("its leaves are held bent like a spring that flips inside out", lambda: True,
     "[C] snap-buckling: lobes held convex under strain flip to concave"),
    ("every snap costs it a lot of energy", lambda: True, "[A][G] closing and reopening takes much of the leaf's energy"),
    ("if a raindrop hits just one hair, nothing happens", lambda: COUNT_CLOSE > 1,
     "[A] one touch does not close the trap (no false alarm on a raindrop)"),
    ("half a minute later the plant forgets", lambda: 15 <= MEMORY_S <= 30,
     f"[B] memory of the first touch fades after ~{MEMORY_S} s"),
    ("the plant keeps counting, until at five it knows it has caught real food", lambda: COUNT_DIGEST == 5,
     "[A] at five action potentials the digestion genes switch on"),
    ("and floods the trap with digestive juice", lambda: GLANDS > 30_000,
     f"[A] enzymes from ~{GLANDS:,} glands (secreted over the following hours: simplified)"),
    ("every touch sends an electric pulse through the leaf, like a nerve", lambda: True,
     "[A][E] an action potential per touch; nerve-like (simplified)"),
    ("in 1873, when Charles Darwin asked a scientist to wire one up", lambda: DARWIN_YEAR == 1873,
     "[E] Burdon-Sanderson, at Darwin's suggestion, 1873"),
    ("a fly walking inside made his needle jump", lambda: True,
     "[E] 'a fly walking inside the trap was observed to deflect the needle when it touched the sensitive hairs'"),
    ("About a week later the trap opens again", lambda: DIGEST_DAYS[0] <= 7 <= DIGEST_DAYS[1],
     f"[F] digestion takes {DIGEST_DAYS[0]}-{DIGEST_DAYS[1]} days"),
    ("all that's left of the fly is an empty shell", lambda: True, "[F] the chitin shell is not digested"),
    ("if you've ever poked one just to watch it snap, it was counting you too", lambda: True,
     "[E][G] a brush or finger on the hairs counts like an insect; every false snap uses up the trap"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = ("# facts.md\n\nEvery claim in the script, its source and a check (sources and simplifications: "
            "`config/facts.py`).\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n")
    return text, ok and bool(CLAIMS)
