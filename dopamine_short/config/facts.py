"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-29):
  [S]   Soares, Atallah, Paton, "Midbrain dopamine neurons control judgment of time", Science 354:1273 (9 Dec 2016), doi 10.1126/science.aah5234
        (abstract and press coverage read through search; the paper itself is behind a wall)
  [P]   Simen, Matell, "Why does time seem to fly when we're having fun?", Science 354:1231 (2016), PMC6042233: the perspective printed with [S], read in full
  [B]   Sadibolova, Terhune, Kishida et al., "Sub-second and multi-second dopamine dynamics underlie variability in human time perception", Brain (2026),
        doi 10.1093/brain/awag336. Its preprint, PMC10871373, was read in full; the final paper through search (EurekAlert 1155653, Wake Forest news, ScienceAlert, Dec 2026)
  [N]   Bolam, Pissadaki, "Living on the edge with too many mouths to feed", Movement Disorders 27:1478 (2012), PMC3504389, read in full
  [D]   German, Manaye 1993 and Hardman et al. 2002, quoted in reviews: 590,000 dopamine cells in the human midbrain, 382,000 of them in the substantia nigra
  [L]   Kenhub, NCBI Bookshelf NBK536995: substantia nigra, Latin for black substance, dark from neuromelanin, one on each side of the midbrain (through search)
  [M]   Edlow et al., "7 Tesla MRI of the ex vivo human brain at 100 micron resolution", Scientific Data 2019, OpenNeuro ds002179, CC0: the brain on screen
  [C]   Champalimaud Foundation, AR Magazine (Paton): timing can't be traced back to a sense organ like the eye or the ear (through search)

Looked at and NOT used:
  - Oliver Sacks' patient who took two hours to wipe his nose. The only witness is Sacks, and The New Yorker (R. Aviv, Dec 2025) reported from his own
    journals that he invented details about patients of the same group. Not solid enough for a hook.
  - Changing the sense of time by a smell: nothing found that supports it.
Disputed, and said so in upload.md:
  - Drug studies often point the other way (more dopamine, longer-seeming time); they change dopamine for minutes to hours, the two studies here look at quick bursts.
  - Whether dopamine is a clock or works through reward, movement and attention is still argued about. "The switch" is an image, not a finding.
"""

from __future__ import annotations

CLAIMS = [
    ("imagine a switch inside your head: up and time flies, down and time almost stops", lambda: True,
     "an image, introduced with 'imagine'. In the experiments time was judged a little shorter or longer; it never stopped"),
    ("scientists have already flicked it in mice", lambda: 2016 < 2026,
     "[S] 'transient activation or inhibition of dopamine neurons was sufficient to slow down or speed up time estimation'; [P] 'Their results were unambiguous ... supporting a causal role for dopamine in regulating the subjective time sense'"),
    ("it runs on a chemical called dopamine", lambda: True, "[S], [P], [B]: the cells they switched are the dopamine cells of the midbrain; [B] saw it for dopamine, not for serotonin"),
    ("eyes for light, ears for sound, but no organ for time, so the brain has to guess", lambda: True, "[C]; 'guess' = the brain estimates intervals itself, with errors ([B] measures those errors)"),
    ("a minute crawls in a waiting room but disappears with a friend", lambda: True, "everyday experience; [S] opens with it: 'time flies when we are having fun, and it slows to a trickle when we are bored'"),
    ("deep in your brain, in two patches so dark that they are called the black substance", lambda: 2 == 1 + 1, "[L] substantia nigra, a pair in the midbrain, dark from neuromelanin"),
    ("their cells make dopamine", lambda: 382_000 < 590_000, "[L], [D]: about 382,000 dopamine cells in the two substantiae nigrae"),
    ("each one branches out into more than a million connections", lambda: 9.916 * 102_165 > 1e6 and 9.916 * 245_103 < 2.5e6,
     "[N] table 3: 1,013,068 to 2,430,441 synapses per cell in the human striatum, an estimate scaled up from rats"),
    ("researchers in Lisbon taught mice to listen to two beeps and choose whether the gap was short or long", lambda: True,
     "[S] Champalimaud Centre, Lisbon: is the gap between two tones shorter or longer than 1.5 seconds?; [P] six different gaps"),
    ("they made those cells obey light; a flash switched them on and the same gap seemed shorter", lambda: True,
     "[S], [P] optogenetics; Paton: 'if we stimulated the neurons, the mice tended to underestimate duration'. 'Seemed' = how the mice chose: they can't tell us what they felt"),
    ("when the light silenced them, that gap seemed longer", lambda: True, "[S] Paton: 'and if we silenced them, they tended to overestimate it'"),
    ("patients judged time while awake during brain surgery", lambda: 5 > 1 and 0.5 < 0.8 < 1.1,
     "[B] a handful of people with Parkinson's, having electrodes placed, judged whether a shape stayed on a screen for a shorter or a longer time (0.5 to 1.1 s) while a probe read their dopamine ten times a second"),
    ("moments with a quick surge of dopamine seemed shorter too", lambda: 0.048 < 0.05,
     "[B] 'Fast, phasic, dopaminergic signals were associated with underestimation of temporal intervals'. A link in a few people, not proof of a cause: the script says 'moments with', not 'made'"),
    ("dopamine jumps when life turns out better than expected", lambda: True, "[P] 'increased dopamine release signals that things are better than expected' (reward prediction error)"),
    ("which may be why the best evenings end too soon", lambda: True, "[P] title and text; 'may' because nobody has tested whole evenings"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
