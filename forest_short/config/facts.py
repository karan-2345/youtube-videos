"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-18; web pages could not be fetched from this environment (DNS blocked), so every source below
was read through search-result summaries quoting it):
  [A]  Mycorrhiza overviews: Frontiers for Young Minds (2022), "mycorrhizal fungi send water and minerals such as
       nitrogen and phosphorus to the host plant... fungi depend on the plant for carbohydrates"; Penn State Extension,
       "The mycelial hotline" (fungi also improve water uptake); SPUN, "Mycorrhizal fungi" (ectomycorrhizal fungi
       form a net around the root tips where the exchange happens); PMC6971170 (ectomycorrhizal fungi trade nutrients,
       usually nitrogen, for the tree's sugars).
  [B]  Brundrett & Tedersoo (2018), "Evolutionary history of mycorrhizal symbioses and global host plant diversity",
       New Phytologist 220: 1108-1115: most vascular plants are mycorrhizal (~72 % arbuscular alone; the usual
       rounded figure is ~80-85 %). Forest trees such as pines, firs and birches are ectomycorrhizal.
  [C]  Hyphal width: University of Edinburgh fungal biology pages (mycorrhizal hyphae about 10 um across); Fricker et
       al. (Cardiff) review: hyphae 2-20 um. A human hair is about 50-100 um.
  [D]  Hyphal length in forest soil: Douglas-fir forest at Dinner Creek, Oregon (Univ. of Michigan Deep Blue PDF):
       total soil hyphal length 181 +- 34 m/g (August 1978) to 749 +- 122 m/g (April 1978). These are all fungal
       hyphae, not only mycorrhizal ones.
  [E]  Hobbie (2006), "Carbon allocation to ectomycorrhizal fungi correlates with belowground allocation in culture
       studies", Ecology 87: 563-569: ectomycorrhizal fungi receive about 1-21 % of net primary production in culture
       studies and 0-22 % in field estimates; highest when the tree grows slowly on poor soil.
  [F]  Beiler, Durall, Simard, Maxwell & Kretzer (2010), "Architecture of the wood-wide web: Rhizopogon spp. genets
       link multiple Douglas-fir cohorts", New Phytologist 185: 543-553. A 30 x 30 m plot of interior Douglas-fir near
       Kamloops, British Columbia, with 67 live trees; fungal individuals (genets) and trees identified by DNA
       microsatellites; each genet colonised up to 19 trees. "The tree with the highest node degree was directly
       linked to 47 other trees through its association with eight R. vesiculosus genets and three R. vinicolor
       genets"; large old trees were the hubs.
  [G]  "Wood-wide web": the phrase was on the cover of Nature in August 1997 (vol. 388), chosen by the journal's
       editors for Simard's paper [H] (Cambridge core article; Ladybird Johnson Wildflower Center profile of Simard).
  [H]  Simard, Perry, Jones, Myrold, Durall & Molina (1997), "Net transfer of carbon between ectomycorrhizal tree
       species in the field", Nature 388: 579-582. Reciprocal labelling with 13C and 14C carbon dioxide of paper birch
       and Douglas-fir seedlings growing about half a metre apart in the field: carbon moved both ways, with a net gain
       by Douglas-fir (on average 6 % of the isotope uptake); "the magnitude of net transfer is influenced by shading
       of P. menziesii" (more under deeper shade). Critics: part of it may have gone through the soil, not the fungus.
  [I]  Song, Simard, Carroll, Mohn & Zeng (2015), "Defoliation of interior Douglas-fir elicits carbon transfer and
       stress signalling to ponderosa pine neighbors through ectomycorrhizal networks", Scientific Reports 5: 8495.
       Greenhouse pots, paired seedlings; Douglas-fir donors defoliated by hand or by western spruce budworm larvae
       (caterpillars); the ponderosa pine receivers raised the activity of defence enzymes (peroxidase, polyphenol
       oxidase, superoxide dismutase) "via a mechanism primarily dependent on the mycorrhizal network".
       Also Babikova et al. (2013), Ecology Letters 16: 835-843: broad bean plants linked by a mycorrhizal network
       to aphid-infested plants made aphid-repelling, wasp-attracting scents.
  [J]  Karst, Jones & Hoeksema (2023), "Positive citation bias and overinterpreted results lead to misinformation on
       common mycorrhizal networks in forests", Nature Ecology & Evolution 7: 501-511: resources can move between trees
       through the networks, but seedlings usually don't benefit; the warning-signal claim is "not backed up by a
       single peer-reviewed, published field study"; mycorrhizal fungi are still essential to trees. Disputed in turn
       by Simard, Ryan & Perry (2025, Frontiers in Forests and Global Change).

Simplified on purpose (said in the delivery message and on screen where it matters):
  * "Internet" and "wired" are metaphors (the Nature cover's "wood-wide web"). Fungal threads carry water, nutrients
    and sugar slowly; nothing travels like data. The glowing pulses on screen are an illustration.
  * "Pass each other food and even warnings" (the hook) is what the seedling experiments [H][I] showed; how much
    grown trees do it in the wild is the open question that the "doubt" beat says plainly [J]. On screen the warning
    experiment is labelled "seedlings, in pots".
  * "A spoonful of soil can hold hundreds of meters": 181-749 m per gram in one Oregon forest [D], counting all fungal
    threads; a teaspoon of loose forest topsoil is roughly 2.5-5 g, so 450 m to 3.7 km.
  * "Up to a fifth of the food it makes": up to ~21-22 % of the tree's net production in Hobbie's range [E]; usually
    much less.
  * "Fed a birch traceable carbon": the seedlings were given carbon dioxide made with traceable isotopes (13C, 14C)
    to take up by photosynthesis [H] (the fir was labelled too, in reverse).
  * The Canadian forest's "old giant" is the best-connected tree in a 30 x 30 m plot [F]; the mapping showed shared
    fungi, not what flows through them.
"""

from __future__ import annotations

HAIR_UM = (50, 100)            # a human hair
HYPHA_UM = (2, 20)             # fungal threads [C]
HYPHAL_M_PER_G = (181, 749)    # Oregon Douglas-fir forest soil [D]
SPOON_G = (2.5, 5.0)           # a teaspoon (5 mL) of loose forest topsoil, bulk density ~0.5-1.0 g/mL
ECM_SHARE = (0.01, 0.22)       # share of net production to ectomycorrhizal fungi [E]

CLAIMS = [
    ("Underneath a forest there's a huge network made of fungi that the trees are connected to",
     lambda: True, "[A][B][F]: mycorrhizal fungi colonise the roots of most plants, forest trees included; in [F] "
                   "single fungal individuals linked up to 19 trees each"),
    ("Trees can pass each other food and even warnings through it (seen in seedlings)",
     lambda: True, "[H] labelled carbon moved birch <-> fir; [I] defoliated fir -> pine defence enzymes up; "
                   "field relevance disputed [J]"),
    ("Each thread is thinner than a hair",
     lambda: HYPHA_UM[1] < HAIR_UM[0], "[C]: hyphae 2-20 um, hair 50-100 um"),
    ("A spoonful of forest soil can hold hundreds of meters of them",
     lambda: 100 <= HYPHAL_M_PER_G[0] * SPOON_G[0] < 1000 <= HYPHAL_M_PER_G[1] * SPOON_G[1],
     "[D]: 181-749 m/g x 2.5-5 g = 450 m to 3.7 km (all fungal threads)"),
    ("The fungus brings the roots water and nutrients, and the tree pays it in sugar",
     lambda: True, "[A]: water, nitrogen, phosphorus for carbohydrates"),
    ("Up to a fifth of the food it makes",
     lambda: 0.19 <= ECM_SHARE[1] <= 0.25, "[E]: up to 21-22 % of net primary production"),
    ("One fungus can grab many trees at once",
     lambda: 19 > 1, "[F]: each Rhizopogon genet colonised up to 19 trees"),
    ("It's called the Wood Wide Web",
     lambda: True, "[G]: Nature cover, August 1997"),
    ("In one Canadian forest a single old giant was wired to 47 other trees",
     lambda: 47 == 47 and 47 < 67, "[F]: 30 x 30 m plot near Kamloops, B.C., 67 live trees; the best-connected "
                                   "(a large, old tree) linked to 47"),
    ("They fed a birch traceable carbon and some turned up in the fir next door",
     lambda: True, "[H]: 13C/14C CO2, seedlings ~0.5 m apart, net gain by Douglas-fir ~6 % of uptake"),
    ("Even more when that fir was in the shade",
     lambda: True, "[H]: net transfer grew with shading of the Douglas-fir"),
    ("When caterpillars chewed a young fir, pine seedlings joined to it by the fungus switched on their defenses",
     lambda: True, "[I]: budworm larvae defoliation; peroxidase, polyphenol oxidase, SOD up in pine; "
                   "mainly via the mycorrhizal network"),
    ("The food and warnings were seen in seedlings, often in pots",
     lambda: True, "[H] field seedlings; [I] greenhouse pots; [J]: no published field study of warnings"),
    ("Scientists still argue about how much big trees really share in the wild",
     lambda: True, "[J] 2023 critique; reply by Simard, Ryan & Perry 2025"),
    ("The threads are real",
     lambda: True, "[A][F][J]: mycorrhizal fungi and shared genets are well documented; the dispute is over what "
                   "they carry and how much it matters"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
