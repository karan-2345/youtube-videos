"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Web pages could not be fetched from this cloud session (DNS blocked for every site); every source below was read
through WebSearch summaries of the page, checked on 2026-12-18. The primary papers are named so they can be read.

Sources:
  [V98] J. D. Verhoeven, A. H. Pendray, W. E. Dauksch, "The Key Role of Impurities in Ancient Damascus Steel Blades",
        JOM 50 (9), 1998 (tms.org/pubs/journals/jom/9809/verhoeven-9809.html). Last high-quality patterned blades
        "probably around 1750"; the pattern is "carbide banding ... produced by the microsegregation of minor amounts
        of carbide-forming elements"; "bands of clustered Fe3C particles can be produced ... by the addition of very
        small amounts (0.03% or less)"; patterned blades "may have been produced only from wootz ingots supplied from
        those regions of India having appropriate impurity-containing ore deposits"; vanadium and molybdenum are the
        most effective. The "art ... was lost long ago".
  [SA]  J. D. Verhoeven, "The Mystery of Damascus Blades", Scientific American 284 (1), Jan 2001, p. 74 ("the author
        and a blacksmith have found the answer").
  [CW]  Chemistry World, "Raiders of the lost steel": Verhoeven realised in 1996 the steel contained vanadium
        impurities; "levels down to 40 parts per million would form the Damascus pattern ... medieval blades almost
        always contained more vanadium than this"; last blades around 1750; after ten years Pendray and Verhoeven
        made the patterns regularly; blades "required one week's time of forging/cooling/heating cycles" (Paufler).
  [IA]  Iowa State MSE news (mse.iastate.edu/?p=6210): "Al called me in 1988 ... Al came to my lab in Ames, Iowa
        for 2 weeks in 1989" (Verhoeven, metallurgist, Iowa State; Alfred Pendray, bladesmith).
  [PU]  Purdue MSE, "Damascus Steel" (engineering.purdue.edu/MSE/aboutus/gotmaterials/History/horning.html):
        "the technique was not lost, it just stopped working".
  [WZ]  Wikipedia "Wootz steel" / "Crucible steel" / "Damascus steel" (via search): wootz is a crucible steel from
        southern India, 1-2% carbon; Damascus blades "were first manufactured in the Near East from ingots of wootz
        steel that were imported from Southern India"; tens of thousands of ingots shipped from the Coromandel coast
        to Persia in the late 1600s; carbon from "bamboo and leaves from plants such as Avarai", wood and leaves as
        carburisers; sealed clay crucibles in a charcoal furnace; legends of cutting a rifle barrel or a falling hair
        are not supported by surviving blades.
  [UCL] Archaeology paper (discovery.ucl.ac.uk/93627): a wootz ingot "probably weighed between 100g and 1kg".
  [KI]  H. Foell, Kiel University, "Iron, Steel and Swords" (tf.uni-kiel.de): forging wootz: "keep forging
        temperatures as low as possible"; etched, the matrix turns dark and the cementite particles stay light;
        Zschokke (1924): wootz Damascus is pearlite with about 1.5% carbon; the pattern is made visible by etching
        with a weak acid.  Also argues the "lost secret" is overstated (noted below).
  [OS]  Verhoeven et al., "Studies of Damascus steel blades" (osti.gov 6789664, 409671): the cementite bands form by
        selective coarsening of particles during the thermal cycling of forging; dissolving the cementite erases the
        pattern, further cycling brings it back; samples etched with ferric chloride.
  [FA]  Faraday to De La Rive, 26 June 1820 (epsilon.ac.uk Faraday0114): "artificial wootz", two years of work
        without fully reaching the goal; Faraday & Stodart alloy papers 1819-1822; Science Museum Group holds
        Faraday's "imitation Damascus steel" samples (1820-1824); they wrongly credited alumina/silica.
  [KSN] knifesteelnerds.com and National Geographic (2008): the silk-scarf story is a legend (knights who "could
        cleave a silk scarf floating to the ground").
  [SH]  Shamshir weights: Gladius journal table 642-741 g without scabbard; Royal Collection 472 g and 814 g;
        blades about 75-90 cm.
  [RI]  Rice: one grain of long-grain white rice is about 20-30 mg (about 25 mg).

Simplified or disputed (say so in the delivery message):
  * "Around 1750" is the date of the last high-quality patterned blades [V98, CW]; poorer patterned blades went on
    into the early 1800s, and some historians (Kiel) say there never was a single secret to lose.
  * That the right Indian ores ran out is the leading explanation [V98], not proven: disrupted trade is another.
    The script says "most likely".
  * "For two hundred years nobody could figure out why": from ~1750 to Verhoeven's vanadium insight (1996) is ~246
    years. Anosov (1838) and others made patterned crucible steel, but nobody named the trace-element cause.
  * "Hammered for days": [CW] quotes a week of forging/heating cycles; "a gentle heat" = forged as cold as possible.
  * "A grain of rice per sword": 40 ppm (the lowest level that still made bands) of a 0.65-0.8 kg sword is 26-32 mg,
    about one grain; most real blades had somewhat more.
  * "Crystals" = cementite (iron carbide) particles; "softer steel" = the pearlite matrix.
  * The silk scarf is a legend; it is said as "Legend says" and labelled LEGEND on screen.
"""

from __future__ import annotations

# ---------------------------------------------------------------- numbers used in the checks
LAST_GOOD_BLADES = 1750          # [V98, CW] "probably around 1750"
VANADIUM_INSIGHT = 1996          # [CW] Verhoeven realised the vanadium in 1996
PENDRAY_CALL = 1988              # [IA]
CARBON_PCT = (1.0, 2.0)          # [WZ, KI] wootz 1-2% carbon, Zschokke ~1.5%
EUTECTOID_PCT = 0.76             # ordinary steel tops out here before extra cementite forms
V_MIN_PPM = 40                   # [CW]
V_PAPER_MAX = 0.03               # [V98] % or less of carbide formers
SWORD_KG = (0.642, 0.814)        # [SH] museum shamshir weights
RICE_MG = (20, 30)               # [RI]
INGOT_KG = (0.1, 1.0)            # [UCL]
FARADAY_LETTER = 1820            # [FA]
FORGE_DAYS = 7                   # [CW] one week of cycles


def v_mass_mg(kg):
    return V_MIN_PPM * 1e-6 * kg * 1e6


CLAIMS = [
    ("Legend says these swords could slice a silk scarf in mid-air (a legend, labelled LEGEND)",
     lambda: True, "[KSN] the silk-scarf story is folklore; [WZ] surviving blades don't support the legends"),
    ("around 1750 the recipe that made them simply stopped working",
     lambda: LAST_GOOD_BLADES == 1750,
     "[V98, CW] last high-quality patterned blades 'probably around 1750'; [PU] 'not lost, it just stopped working'"),
    ("for two hundred years nobody could figure out why",
     lambda: VANADIUM_INSIGHT - LAST_GOOD_BLADES >= 200,
     f"1750 -> 1996 (Verhoeven's vanadium insight, [CW]) = {VANADIUM_INSIGHT - LAST_GOOD_BLADES} years"),
    ("It began in India, where smiths sealed iron and leaves in clay pots",
     lambda: True, "[WZ] wootz: crucible steel of southern India; sealed clay crucibles; bamboo, wood and leaves "
                   "as the carbon source"),
    ("and fired them until the iron drank up carbon and melted into cakes of steel",
     lambda: CARBON_PCT[0] > EUTECTOID_PCT and INGOT_KG[1] <= 1.0,
     "[WZ, KI] 1-2% carbon (Zschokke ~1.5%), far above ordinary steel's 0.76%; carbon lowers the melting point so "
     "the iron melts; [UCL] ingots 100 g-1 kg ('cakes')"),
    ("In Persia and Syria, swordsmiths hammered those cakes",
     lambda: True, "[WZ] Damascus blades were made in the Near East from wootz ingots imported from southern India; "
                   "tens of thousands of ingots shipped to Persia"),
    ("for days at a gentle heat",
     lambda: FORGE_DAYS >= 2, "[CW] 'one week's time of forging/cooling/heating cycles'; [KI] 'keep forging "
                              "temperatures as low as possible'"),
    ("when the blade was washed in acid, a pattern like flowing water appeared",
     lambda: True, "[KI, OS] the pattern shows after etching (a weak acid; ferric chloride today): the matrix "
                   "darkens, the carbide bands stay bright; called 'watered' steel"),
    ("Those ripples are bands of tiny hard crystals in softer steel",
     lambda: True, "[V98, KI] bands of clustered cementite (Fe3C, iron carbide) particles in a pearlite matrix"),
    ("which kept the edge sharp without making the blade brittle",
     lambda: True, "[WZ] blades tough and able to hold a sharp edge; ultra-high-carbon steel is normally brittle "
                   "when its carbide forms networks instead of separate particles [KI]"),
    ("even Michael Faraday failed",
     lambda: FARADAY_LETTER - 1818 == 2,
     "[FA] Faraday & Stodart, alloy work 1818-1822; June 1820 letter: 'artificial wootz', two years without "
     "fully reaching the goal; they wrongly credited alumina and silica"),
    ("in the 1990s a metallurgist and a blacksmith found the missing ingredient",
     lambda: 1990 <= VANADIUM_INSIGHT < 2000 and PENDRAY_CALL < VANADIUM_INSIGHT,
     "[IA, CW, V98, SA] John Verhoeven (metallurgist, Iowa State) and Al Pendray (bladesmith), from 1988; vanadium "
     "insight 1996; JOM paper 1998"),
    ("hiding in the Indian ore itself",
     lambda: True, "[V98] patterned blades 'may have been produced only from wootz ingots supplied from those "
                   "regions of India having appropriate impurity-containing ore deposits'"),
    ("a trace of a metal called vanadium",
     lambda: V_MIN_PPM * 1e-4 <= V_PAPER_MAX,
     f"[V98] 0.03% or less of carbide formers, vanadium most effective; [CW] down to {V_MIN_PPM} ppm "
     f"(= {V_MIN_PPM * 1e-4:.3f}%)"),
    ("as little as a grain of rice per sword",
     lambda: all(0.8 <= v_mass_mg(kg) / (sum(RICE_MG) / 2) <= 1.4 for kg in SWORD_KG),
     f"40 ppm of a {SWORD_KG[0]}-{SWORD_KG[1]} kg sword [SH] = {v_mass_mg(SWORD_KG[0]):.0f}-"
     f"{v_mass_mg(SWORD_KG[1]):.0f} mg; a rice grain is ~25 mg [RI]: about one grain (real blades often had more)"),
    ("every round of heating and hammering gathered the crystals into those watery bands",
     lambda: True, "[OS] bands form by selective coarsening of cementite during the thermal cycling of forging, "
                   "on the vanadium-rich layers left when the ingot froze [V98: microsegregation]"),
    ("when those mines most likely ran out, the smiths kept their recipe but lost a secret they never knew they had",
     lambda: True, "[V98] ore-source explanation (the leading hypothesis; trade disruption is another); the smiths "
                   "had no way to know about a 40 ppm impurity"),
    ("surviving swords still look like frozen water",
     lambda: True, "[WZ, KI] museum blades of the 16th-18th c. keep the 'watered' pattern"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
