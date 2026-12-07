"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-06; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  The cement cast filmed for the documentary "Ants! Nature's Secret Power" (Wolfgang Thaler, 2004/2005), with
       Prof. Luiz Carlos Forti (Sao Paulo State University, UNESP, Botucatu) and Bert Hoelldobler, in Brazil's
       Cerrado: an abandoned nest of grass-cutting ants (genus Atta, the leaf-cutting ants) was filled with about
       10 tons of cement pumped in over three days, then dug out over several weeks; the cast was about 8 m deep
       and about 50 m2 (500 sq ft) across, with roughly 1,900 chambers. Reported by EarthSky ("Video: Giant ant
       hill excavation", 2013), The Kid Should See This, NTD, The Cool Down, LADbible. The 10-ton figure is from
       the film; a peer-reviewed cast of a comparable Atta capiguara nest used about 3.5 t ([B]), so the script
       says only "cement".
  [B]  Forti et al., "Discovering the Giant Nest Architecture of Grass-Cutting Ants, Atta capiguara", Insects 8(2):39
       (2017, PMC5492053): cement casts of whole nests (about 3,550 kg of cement for one complete cast).
  [C]  Moreira, Forti et al., "Nest architecture of Atta laevigata (F. Smith, 1858)", Studies on Neotropical Fauna and
       Environment (2004): three nests at Botucatu, 1,149 to 7,864 chambers, down to about 7 m; one nest cement-cast.
  [D]  Leaf-cutting ants and their fungus: Hoelldobler & Wilson, "The Leafcutter Ants" (2010); "Leafcutter ant" and
       "Leucoagaricus gongylophorus", Wikipedia; Schiott et al. / Moller et al. (PMC90928, PMC3053354): the workers cut
       plant material, chew it up and feed it to the fungus Leucoagaricus gongylophorus; the fungus digests the
       cellulose the ants cannot; the ants eat the fungus's nutrient-rich swellings (gongylidia); a mature colony
       has one queen and millions of workers (more than five million), all sterile females, her daughters; ants and
       fungus cannot live without each other. The garden is a grey, spongy mass filling each chamber.
  [E]  Waste: Bot, Currie, Hart & Boomsma, "Waste management in leaf-cutting ants", Ethology Ecology & Evolution
       13 (2001): the more dangerous waste tasks are done by older workers; Hart & Ratnieks, Behav. Ecol. Sociobiol.
       49 (2001) 387-392 (Atta cephalotes): waste is isolated by task partitioning and in separate nest chambers;
       Currie & Stuart, Proc. R. Soc. B (2001): the ants weed out parasitised garden (the mould Escovopsis).
  [F]  Ventilation: Kleineidam, Ernst & Roces, "Wind-induced ventilation of the giant nests of the leaf-cutting ant
       Atta vollenweideri", Naturwissenschaften 88 (2001) 301-305: surface wind draws air out of the central tunnels
       of the mound, and fresh air flows in through the tunnels at the edge (shown in a grass-cutting Atta).
  [G]  Schultz et al., "The coevolution of fungus-ant agriculture", Science 386 (2024) 105-110; Smithsonian press
       release "Ant agriculture began 66 million years ago in the aftermath of the asteroid that doomed the
       dinosaurs" (2024-10-03): dated family trees of 475 fungi and 276 ants put the start of ant farming at about
       66 million years ago, around the Chicxulub impact. Human farming began about 12,000 years ago.
  [H]  Foraging trails: Hoelldobler & Wilson (2010); "Leafcutter ant", Wikipedia: Atta workers clear and maintain
       trunk trails ("highways") from the nest out to the plants they cut, often for tens to hundreds of meters.

Simplified (say so in the delivery):
  - "as big as a house": the cast reached about 8 m down and spread over about 50 m2, the size of a small two-story
    house; it is a comparison, not a measurement of volume.
  - "leafcutter ants": the documentary nest was built by grass-cutting ants, which are leaf-cutting ants (genus Atta)
    that cut grass as well as leaves; the screen shows both.
  - "they don't eat the leaves": workers sip some plant sap while cutting, but the solid leaf goes to the fungus.
  - "the oldest ants work" in the dumps: shown for the older workers in general, not as a rule with no exceptions.
  - the wind ventilation was measured in Atta vollenweideri, a related grass-cutting ant, not in this nest.
  - "66 million years ago": an estimate from DNA family trees, not from fossils; it was the ancestors of today's
    leafcutters that started farming (leaf-cutting itself came later).
  - the nest, the ants and the fungus on screen are drawn, not a scan of the real cast; the ants are shown far
    larger than life whenever the camera is inside a chamber.
"""

from __future__ import annotations

CAST_DEPTH_M = 8            # [A]
CAST_AREA_M2 = 50           # [A] (500 sq ft = 46 m2 in other reports)
CAST_CHAMBERS = 1900        # [A]
LAEVIGATA_CHAMBERS = (1149, 7864)   # [C]
POUR_DAYS = 3               # [A]
DIG_WEEKS = (2, 8)          # [A] "several weeks"
COLONY_WORKERS = 5_000_000  # [D] "more than five million"
FARMING_MYA = 66            # [G]
HUMAN_FARMING_YA = 12_000   # [G]
HOUSE_FOOTPRINT_M2 = (40, 120)      # a small to ordinary house, for "as big as a house"
STORY_M = 3.0               # one story of a house


CLAIMS = [
    ("When scientists poured liquid cement into an abandoned ant nest in Brazil", lambda: POUR_DAYS >= 1,
     f"[A] Forti's team pumped cement into an abandoned Atta nest in the Brazilian Cerrado over {POUR_DAYS} days"),
    ("and dug away the earth around it", lambda: DIG_WEEKS[0] >= 1, "[A] several weeks of digging"),
    ("they found a buried city as big as a house",
     lambda: HOUSE_FOOTPRINT_M2[0] <= CAST_AREA_M2 <= HOUSE_FOOTPRINT_M2[1] and CAST_DEPTH_M >= 2 * STORY_M,
     f"[A] about {CAST_AREA_M2} m2 across and {CAST_DEPTH_M} m deep: a small house's floor and more than two stories "
     "(simplified)"),
    ("with highways, air shafts, rubbish dumps and gardens where the ants grow their own food", lambda: True,
     "[A] tunnels and roadways; [F] ventilation tunnels; [E] waste chambers; [D] fungus gardens"),
    ("The cement flowed for days", lambda: POUR_DAYS >= 2, f"[A] pumped in over {POUR_DAYS} days"),
    ("filling more than a thousand rooms",
     lambda: CAST_CHAMBERS > 1000 and LAEVIGATA_CHAMBERS[0] > 1000,
     f"[A] about {CAST_CHAMBERS:,} chambers; [C] Atta laevigata nests: {LAEVIGATA_CHAMBERS[0]:,} to "
     f"{LAEVIGATA_CHAMBERS[1]:,}"),
    ("some of them 8 meters underground", lambda: CAST_DEPTH_M == 8, "[A] about 8 m (26 ft) deep; [C] down to about 7 m"),
    ("It was built by millions of leafcutter ants", lambda: COLONY_WORKERS >= 2_000_000,
     "[D] a mature colony has millions of workers; [A] grass-cutting ants are leaf-cutting ants (genus Atta)"),
    ("all daughters of one queen", lambda: True, "[D] one queen; the workers are her sterile daughters"),
    ("who march out along cleared highways to cut leaves", lambda: True, "[H] cleared trunk trails"),
    ("But they don't eat the leaves, because they can't digest them", lambda: True,
     "[D] the fungus digests the cellulose; the ants eat the fungus (simplified: they sip some sap)"),
    ("so they chew them up to feed a fungus that grows in the rooms like a sponge", lambda: True,
     "[D] cut, chewed and planted in the garden; the garden is a spongy mass in each chamber"),
    ("and they eat the fungus", lambda: True, "[D] the gongylidia (nutrient-rich swellings) feed workers and larvae"),
    ("They weed that garden, too", lambda: True, "[E] Currie & Stuart 2001: weeding of parasitised garden"),
    ("and anything rotten goes to the rubbish dumps, where the oldest ants work, to keep disease away",
     lambda: True, "[E] waste kept in separate chambers; older workers do the dangerous waste work"),
    ("And the air shafts let the city breathe, because wind over the mound pulls stale air out of the middle "
     "while fresh air flows in at the sides", lambda: True,
     "[F] Kleineidam et al. 2001: wind-driven outflow from central tunnels, inflow at the edge"),
    ("Their ancestors started farming 66 million years ago, right after the asteroid that wiped out the dinosaurs",
     lambda: FARMING_MYA == 66, "[G] Schultz et al. 2024 (estimate from dated family trees)"),
    ("so ants were farmers long before us",
     lambda: FARMING_MYA * 1_000_000 / HUMAN_FARMING_YA > 1000,
     f"[G] {FARMING_MYA} million years vs about {HUMAN_FARMING_YA:,} years for human farming"),
    ("and hardly anyone has seen what their farms look like underground", lambda: True,
     "[A]/[B]/[C] whole-nest casts are rare, slow, costly digs; storytelling"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
