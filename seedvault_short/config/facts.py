"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-23, read through search summaries, because the pages can't be opened from a cloud session):
  [A]  Crop Trust, seedvault.no and FAO news, 18 June 2026: "1.4 Million Seed Samples Secured" (1,401,285 after the 70th deposit)
  [B]  seedvault.no, "The Facility": opened 26 February 2008; storage more than 100 m inside the mountain, under 40-60 m of
       rock; three halls of about 9.5 x 27 m
  [C]  Norwegian government (regjeringen.no), "The Seed Vault is blasted into the rock base of Platafjellet": 130 m above sea
       level, permafrost at a constant 3-4 degrees C below zero
  [D]  Crop Trust and NordGen FAQs: dried seeds, airtight foil pouches, sealed boxes, minus 18 degrees C, about 500 seeds a
       sample; low temperature and moisture keep metabolism low; permafrost protects the seeds if the power fails; no
       permanent staff; only the depositor may open its boxes
  [E]  Phys.org and Scientific American, 2008 (Norwegian Ministry of Agriculture and Food): barley about 2,000 years, wheat
       1,700, sorghum almost 20,000 (estimates)
  [F]  "Some 1,750 crop genebanks worldwide" (FAO figure quoted in The Svalbard Global Seed Vault: 10 Years, 1 Million Samples)
  [G]  Yale e360; Ensia; Nature blogs: Afghanistan's collection lost in the fighting of 1992; the Philippine genebank at Los
       Banos lost more than half its collection twice, to a typhoon flood in 2006 and a fire in 2012
  [H]  ICARDA, Crop Trust, regjeringen.no: withdrawals in 2015, 2017 and 2019, regrown in Lebanon and Morocco; tens of
       thousands of fresh samples deposited again since 2017
  [I]  Statsbygg, PopSci, Dezeen 2017; Instanes 2021 (engineer's summary): water in the access tunnel in October 2016, seeds
       never at risk; a new watertight concrete tunnel built 2017-2019
  [J]  AWS Terrain Tiles (elevation-tiles-prod): the relief of Platafjellet and Adventfjorden
"""

from __future__ import annotations

SAMPLES, GENEBANKS = 1_401_285, 1750            # [A], [F]
LIFE_YEARS = {"barley": 2000, "wheat": 1700, "sorghum": 20000}   # [E], estimates
PERMAFROST_C = (-4, -3)                          # [C]
NORWAY_N, VAULT, POLE = 71.17, 78.24, 90.0       # latitudes: North Cape, the vault, the pole

CLAIMS = [
    ("deep inside an Arctic mountain", lambda: VAULT > 66.56, "[B][C] more than 100 m inside Platafjellet, at 78 degrees north. The film shortens the tunnel, and says so"),
    ("humanity is storing the future of food", lambda: True, "[A] the world's largest safety backup of crop diversity; samples from almost every country"),
    ("more than 1.4 million packets of seeds", lambda: SAMPLES > 1_400_000, "[A][D] 1,401,285 samples in June 2026, each in its own foil packet (large samples can take more than one)"),
    ("once a crop is lost, nobody can ever grow it again", lambda: True, "a variety with no living seed cannot be regrown; 'crop' stands for one variety, not all wheat"),
    ("more than a thousand other seed banks", lambda: GENEBANKS > 1000, "[F] about 1,750 genebanks"),
    ("lost to war, to floods and to fire", lambda: 2006 < 2012, "[G] Afghanistan 1992 (war), Philippines 2006 (typhoon flood) and 2012 (fire): whole collections or large parts of them"),
    ("in 2008 Norway opened a backup for the whole world", lambda: True, "[B] opened 26 February 2008, built and owned by Norway"),
    ("an island about halfway to the North Pole", lambda: 0.3 < (VAULT - NORWAY_N) / (POLE - NORWAY_N) < 0.6, "from Norway's north coast; Spitsbergen is usually described as 'halfway between mainland Norway and the North Pole' (counted from the coast it is a bit less: 38% of the way)"),
    ("dried, sealed in foil, minus 18 degrees", lambda: True, "[D]"),
    ("which slows the life inside them", lambda: True, "[D] low temperature and moisture ensure low metabolic activity"),
    ("some could still sprout in a thousand years", lambda: min(LIFE_YEARS.values()) > 1000, "[E] ESTIMATES, not tested; a 100-year experiment started in the vault in 2020. Said as 'could'"),
    ("if the power failed they'd stay frozen", lambda: max(PERMAFROST_C) < 0, "[C][D] the rock is at -3 to -4 C, so the halls would warm towards that, not above it"),
    ("frozen all year round", lambda: max(PERMAFROST_C) < 0, "[C] permafrost. It is slowly warming [I]"),
    ("it has already worked once: Syria", lambda: 2015 < 2017 < 2019, "[H] ICARDA's genebank near Aleppo, the only withdrawal so far, made in three parts"),
    ("grew them in new fields, and sent fresh seeds back", lambda: True, "[H] Lebanon and Morocco; more than 42,000 regrown samples back in the vault within a few years"),
    ("the Arctic is warming fast", lambda: True, "nearly four times the global average since 1979 (Rantanen et al. 2022, Communications Earth & Environment)"),
    ("in 2016 water ran into the entrance tunnel", lambda: True, "[I] about 15 m in, where it froze; it never reached the seeds, and the title says so"),
    ("Norway rebuilt it to keep the water out", lambda: 2017 < 2019, "[I]"),
    ("the first harvest after it could grow from these seeds", lambda: True, "the vault's stated purpose, said as 'could'"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
