"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-09; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  Guinness World Records, "Tallest termite mound" (8 m, Nasutitermes triodiae; unverified 12.8 m Macrotermes
       bellicosus in Congo); Britannica, "Macrotermes natalensis": African Macrotermes mounds reach 8 to 9 m;
       Wikipedia, "Termite mound". Tall Macrotermes mounds of 4 to 9 m are common in the savanna.
  [B]  Wikipedia, "Macrotermes bellicosus": workers average 3.6 mm long, soldiers slightly larger; general termite
       texts: sterile castes 6 to 8 mm. Workers and soldiers are blind (only the king, queen and winged alates have
       working eyes). Large Macrotermes colonies: hundreds of thousands to several million termites.
  [C]  CTBUH Skyscraper Center: Burj Khalifa, 828 m, still the tallest completed building in 2026 (the Jeddah/JEC
       Tower, over 1 km, is under construction, target 2028).
  [D]  Stigmergy (P.-P. Grassé 1959); reviews in PMC6553597, PMC7423481; eLife 2023 (termite building responds to
       surface curvature / evaporation of fresh soil); Ladley & Bullock, J. Theor. Biol. 2005: workers add pellets
       where fresh building material already is, so piles become pillars, and pillars that grow close lean together
       and join into arches. Nobody directs the work; the queen only lays eggs. (Whether a "cement pheromone" is the
       cue is disputed, so the script says only "where fresh mud is already piling up".)
  [E]  H. King, S. Ocko, L. Mahadevan, "Termite mounds harness diurnal temperature oscillations for ventilation",
       PNAS 112(37):11589 (2015): the thin outer conduits heat faster by day and cool faster by night, so the air
       circulates and reverses daily, flushing CO2 out through the porous walls ("the mound as a lung").
  [F]  Aanen et al. PNAS 2002; Nobre et al. 2011; Rukwa Rift fossil fungus gardens: fungus farming by termites
       (Macrotermitinae + Termitomyces) began once, in Africa, about 31 million years ago (19-49 Ma). Workers bring
       in dry grass and wood; the fungus comb breaks the tough plant material (lignocellulose) down and its nodules
       feed the colony. Homo sapiens: about 300,000 years; the genus Homo: about 2.8 million years.
  [G]  Wikipedia, "Eastgate Centre, Harare" and "Mick Pearce"; Arup Journal 1997; Lonely Planet; IPS 1996: offices
       and shopping centre in Harare, Zimbabwe, opened 1996, designed by Mick Pearce with Arup after termite mounds,
       built to cool itself with no conventional air conditioning: fans draw cool night air through the floors and
       warm air leaves through tall chimneys on the roof; about 10% of the ventilation energy of comparable
       buildings. (Pindula: some tenants added air conditioning to their own offices.)
  [H]  Francis et al., Science of the Total Environment (2024), Stellenbosch University news release: inhabited
       heuweltjies (southern harvester termite, Microhodotermes viator) in Namaqualand, South Africa, radiocarbon
       dated up to 34,000 years (carbonate; organic carbon 13,000-19,000 years); the oldest inhabited termite mounds
       known (previous record about 4,000 years, Brazil).
  [I]  Woolly mammoths lived until about 4,000 years ago (Wrangel Island); 34,000 years ago they roamed Eurasia and
       North America (National Geographic, Smithsonian, Science News).

Simplified (say so in the delivery):
  - "taller than the tallest skyscraper": scaling the mound by the termite-to-human size ratio (see the check);
    the scene's mound is 6 m, a tall but ordinary African Macrotermes mound.
  - "the whole tower breathes like a lung": the King 2015 measurements were on Odontotermes mounds in India; the
    savanna mound in the picture is a Macrotermes-style cathedral mound. How mounds ventilate is still researched.
  - "too tough to eat": the termites can digest some of it; the fungus garden does most of the breaking down.
  - "cools itself ... instead of air conditioning": the building was designed with no conventional air
    conditioning; some tenants have added units to their offices since. The termite theory Pearce used (a steady
    chimney draft) was itself later revised by researchers.
  - "up to 34,000 years old": the oldest date is from carbonate in the mound soil; organic carbon gives 13,000 to
    19,000 years. Either way, from when mammoths roamed the Earth.
  - Termites are drawn as stylised models, not a particular species; the "mammoth" is a silhouette for the date.
"""

from __future__ import annotations

MOUND_M = 6.0                  # the mound in the scene [A] (tall Macrotermes mounds: 4-9 m)
WORKER_MM = (3.6, 5.0)         # [B] Macrotermes worker length (we use the larger, i.e. the less flattering)
HUMAN_M = 1.7
BURJ_M = 828                   # [C]
JEDDAH_M = 1000                # [C] under construction, "over 1 km"
FARM_MA = (19, 31, 49)         # [F] million years ago, range and best estimate
HOMO_MA = 2.8                  # [F] genus Homo
SAPIENS_MA = 0.3               # [F]
EASTGATE_OPENED = 1996         # [G]
HEUWELTJIE_YEARS = 34_000      # [H] carbonate
HEUWELTJIE_ORGANIC = (13_000, 19_000)  # [H]
MAMMOTH_LAST_YEARS_AGO = 4_000         # [I]


def at_our_size(mound_m: float, worker_mm: float) -> float:
    """The mound's height if a termite were as tall as a person is: scale by person / termite."""
    return mound_m * HUMAN_M / (worker_mm / 1000)


CLAIMS = [
    ("If termites were our size, this mound would be taller than the tallest skyscraper on Earth",
     lambda: at_our_size(MOUND_M, max(WORKER_MM)) > BURJ_M and at_our_size(MOUND_M, max(WORKER_MM)) > JEDDAH_M,
     f"[A][B][C] {MOUND_M:g} m x {HUMAN_M} m / {max(WORKER_MM)} mm = {at_our_size(MOUND_M, max(WORKER_MM)) / 1000:.1f} km "
     f"(with 3.6 mm workers {at_our_size(MOUND_M, min(WORKER_MM)) / 1000:.1f} km) > Burj Khalifa {BURJ_M} m, and > the "
     f"1 km Jeddah Tower still being built; even a 3 m mound is {at_our_size(3, 5) / 1000:.1f} km"),
    ("and they built it blind", lambda: True, "[B] Macrotermes workers and soldiers have no working eyes"),
    ("without a single plan or anyone in charge", lambda: True,
     "[D] stigmergy: each worker reacts to the building itself; the queen only lays eggs"),
    ("each worker just drops its ball of mud where fresh mud is already piling up, so tiny piles grow into pillars, "
     "and the pillars lean together into arches", lambda: True,
     "[D] Grassé 1959; models and experiments (Ladley & Bullock 2005; eLife 2023). The cue (scent, curvature, "
     "moisture) is debated, so the script names only fresh mud"),
    ("the whole tower breathes like a lung ... warm days and cool nights keep the air moving and flush out the stale air",
     lambda: True, "[E] King, Ocko & Mahadevan, PNAS 2015 (their words: the mound as a lung); daily flow reversal"),
    ("of millions", lambda: True, "[B] large colonies: up to several million termites"),
    ("the dry grass they bring home is too tough to eat, so they grow a fungus garden on it", lambda: True,
     "[F] the fungus comb breaks down lignocellulose and its nodules feed the colony (simplified: they digest some)"),
    ("they were farming for millions of years before humans even existed",
     lambda: FARM_MA[0] > 5 * HOMO_MA and FARM_MA[1] > 100 * SAPIENS_MA,
     f"[F] fungus farming ~{FARM_MA[1]} Ma (range {FARM_MA[0]}-{FARM_MA[2]}); genus Homo {HOMO_MA} Ma, our species "
     f"{SAPIENS_MA} Ma: at least {FARM_MA[0] - HOMO_MA:.0f} million years before"),
    ("an architect in Zimbabwe copied the idea, he built a huge office block that cools itself with night air and tall "
     "chimneys instead of air conditioning", lambda: EASTGATE_OPENED == 1996,
     "[G] Mick Pearce, Eastgate Centre, Harare (1996): no conventional air conditioning in the design; about 10% of "
     "the ventilation energy of similar buildings"),
    ("in South Africa termites still live in mounds that are up to 34,000 years old",
     lambda: HEUWELTJIE_YEARS == 34_000 and HEUWELTJIE_ORGANIC[0] > 3 * 4_000,
     "[H] Francis et al. 2024: up to 34,000 years (carbonate); organic carbon 13,000-19,000 years"),
    ("from when mammoths roamed the Earth", lambda: HEUWELTJIE_YEARS > MAMMOTH_LAST_YEARS_AGO,
     f"[I] mammoths lived until ~{MAMMOTH_LAST_YEARS_AGO:,} years ago, so 34,000 (and 13,000) years ago they roamed"),
    ("On screen: '≈ 2 KM' for the mound at our size", lambda: 1500 < at_our_size(MOUND_M, max(WORKER_MM)) < 3000,
     f"{at_our_size(MOUND_M, max(WORKER_MM)):.0f} m rounded (more with smaller workers)"),
    ("On screen: '≈ 31 MILLION YEARS' of farming", lambda: FARM_MA[1] == 31, "[F] best estimate"),
    ("On screen: Burj Khalifa at termite scale is about 2.4 m next to the 6 m mound",
     lambda: abs(BURJ_M * max(WORKER_MM) / 1000 / HUMAN_M - 2.44) < 0.05,
     f"[C] {BURJ_M} m x 5 mm / 1.7 m = {BURJ_M * max(WORKER_MM) / 1000 / HUMAN_M:.2f} m"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
