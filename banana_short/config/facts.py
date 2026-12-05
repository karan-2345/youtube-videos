"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Web pages could not be fetched from the cloud session (DNS blocked); every source below was read through WebSearch
summaries that quote it (checked 2026-12-05).

Sources:
  [A]  FAO, Markets and trade, "Bananas: commodity in focus" -- the Cavendish "accounts for just under half of global
       production", about 50 million tonnes a year; Fusarium TR4 "a serious threat".
  [B]  Wikipedia, "Cavendish banana" -- 47 % of world production (1998-2000), "around 99 % of banana exports to developed
       countries"; "unable to reproduce sexually, instead being propagated via identical clones".
  [C]  Wikipedia, "Gros Michel" -- "Big Mike", the dominant export banana from the late 19th century; sterile, every
       new plant from cuttings of the same plant; replaced by the Cavendish after Panama disease; thick, bruise-resistant
       skin; still grown on uninfected land in places.
  [D]  R. C. Ploetz, "Panama disease: an old nemesis rears its ugly head, part 1", APSnet Features (2005) -- the export
       trade "was based on this cultivar until the 1950s when it collapsed due to devastation caused by race 1"; the
       switch to Cavendish began in the mid-1900s; losses over US$2 billion.
  [E]  Wikipedia, "Panama disease" -- Fusarium oxysporum f. sp. cubense; race 1 destroyed the Gros Michel plantations of
       Central America; Cavendish resistant to race 1; TR4 attacks Cavendish.
  [F]  Australian Government, Dept of Agriculture, and Queensland DAF, "Panama disease tropical race 4" -- spread in
       soil and water, on tools, machinery, vehicles, clothing and boots, by floods and infected suckers; survives in
       soil for decades; cannot be controlled with fungicides; older leaves yellow and collapse into a "skirt", the
       stem's water-conducting tissue turns yellow to red-brown.
  [G]  Wikipedia, "Banana" (and Science Insights, "Why don't bananas have seeds?") -- Cavendish is triploid (AAA) and
       sterile; the black specks in the middle are undeveloped ovules; plants are grown from suckers (pups) off the
       underground corm (today also from tissue-culture plantlets of the same clone).
  [H]  TR4 history: Ploetz (2006) -- "in the 1990s new plantations of Cavendish began to succumb ... tropical race 4
       became apparent"; first identified in Taiwan (1989/1990, sources differ); northern Australia 1997; Mozambique
       2013; Colombia, national emergency 8 August 2019 (National Geographic, Scientific American: first in the
       Americas); Peru 2021; Venezuela 2023.
  [I]  FreshPlaza / Fruitnet / IPPC pest alert -- Agrocalidad confirmed TR4 on a farm in El Oro province, Ecuador,
       announced 18 December 2025; Ecuador is the world's largest banana exporter, "more than one-quarter of globally
       traded bananas".
  [J]  Alliance Bioversity-CIAT, "Fusarium wilt of banana" -- countries with TR4 rose from 16 to 26 since 2018.
  [K]  Science Friday, "Why don't banana candies taste like real bananas?"; PBS Reactions -- tasters call the Gros Michel
       sweeter / "amplified" compared with the Cavendish (a matter of taste); the story that banana sweets were modelled
       on it is a myth (not used).
"""

from __future__ import annotations

from datetime import date

CAV_SHARE_PRODUCTION = 0.47          # [A] "just under half", [B] 47 %
CAV_SHARE_EXPORTS_RICH = 0.99        # [B]
GM_EXPORT_COLLAPSE = (1950, 1960)    # [D] collapsed in the 1950s; [C] switch completed about 1960
TR4_FIRST_SEEN = 1990                # [H] Taiwan 1989/1990, Asia in the 1990s
ECUADOR_CONFIRMED = date(2025, 12, 18)   # [I]
TR4_COUNTRIES = 26                   # [J]
ECUADOR_TRADE_SHARE = 0.25           # [I] "more than one-quarter"
TR4_SPREAD = {"Taiwan": 1990, "Australia": 1997, "Mozambique": 2013, "Colombia": 2019, "Peru": 2021,
              "Venezuela": 2023, "Ecuador": 2025}                                   # [H], [I]

CLAIMS = [
    ("The banana you ate this week is a clone of every other banana in the shop",
     lambda: CAV_SHARE_EXPORTS_RICH >= 0.95,
     "[B] ~99 % of bananas exported to rich countries are Cavendish, propagated as identical clones; [A] just under half "
     "of all bananas grown. SIMPLIFIED: true of supermarket bananas in Europe / North America; markets in India, "
     "Southeast Asia, Africa and Latin America also sell other kinds (the end asks viewers which ones they get)."),
    ("The banana your grandparents ate was wiped out by a fungus in the 1950s",
     lambda: GM_EXPORT_COLLAPSE[0] <= 1950 < GM_EXPORT_COLLAPSE[1],
     "[D] the Gros Michel export trade collapsed in the 1950s (race 1 of Panama disease); [C] replaced by Cavendish by "
     "about 1960. SIMPLIFIED (labelled on screen 'AS AN EXPORT CROP'): it was wiped out of the export plantations and "
     "the shops; a little is still grown on uninfected land."),
    ("It was called the Gros Michel",
     lambda: True, "[C] 'Big Mike', the dominant export banana from the late 1800s to the 1950s."),
    ("People who've tasted it say it was even sweeter",
     lambda: True, "[K] tasters describe it as sweeter, 'amplified'; flagged as an opinion ('people say')."),
    ("Bananas like these have no seeds that grow",
     lambda: True, "[G] triploid (AAA) and sterile; the black specks are undeveloped ovules, not seeds that grow. "
     "[C] the same for the Gros Michel."),
    ("Every new plant is a shoot cut from an old one, with the same genes",
     lambda: True, "[G] grown from suckers (pups) off the corm; [B] identical clones. Modern farms also plant "
     "tissue-culture plantlets, which are clones too (not shown)."),
    ("A soil fungus found that weakness: Panama disease spread on boots, tools and floodwater from farm to farm",
     lambda: True, "[E] Fusarium oxysporum f. sp. cubense, race 1; [F] spread in soil and water, on tools, boots, "
     "vehicles and by floods; survives decades in the soil; no fungicide controls it."),
    ("Growers switched to the Cavendish, which that fungus couldn't kill",
     lambda: True, "[E] Cavendish resists race 1; [D] the switch began in the mid-1900s and was finished in the 1960s."),
    ("It's now almost every banana shipped around the world",
     lambda: CAV_SHARE_EXPORTS_RICH >= 0.95 and CAV_SHARE_PRODUCTION < 0.5,
     "[B] ~99 % of exports to developed countries, 'the vast majority of bananas entering international trade'; "
     "[A] just under half of all bananas grown (the script says 'shipped', not 'grown')."),
    ("In the 1990s a new strain called Tropical Race 4 appeared in Asia, and it kills the Cavendish",
     lambda: 1989 <= TR4_FIRST_SEEN <= 1999,
     "[H] identified in Taiwan (1989/1990), Cavendish plantations in Indonesia and Malaysia failing in the 1990s."),
    ("In 2025 it reached Ecuador, the biggest banana exporter on Earth",
     lambda: ECUADOR_CONFIRMED.year == 2025 and ECUADOR_TRADE_SHARE >= 0.25,
     "[I] confirmed in El Oro, announced 18 Dec 2025; Ecuador ships more than a quarter of the world's traded bananas."),
    ("On screen: TR4 in 26 countries; dots for Taiwan 1990, Australia 1997, Mozambique 2013, Colombia 2019, Peru 2021, "
     "Venezuela 2023, Ecuador 2025",
     lambda: TR4_COUNTRIES == 26 and sorted(TR4_SPREAD.values()) == list(TR4_SPREAD.values()),
     "[J] 16 -> 26 countries since 2018; [H], [I] the years (Taiwan's is given as 1989 or 1990)."),
    ("On screen: '99% OF EXPORTS TO RICH COUNTRIES ARE CAVENDISH CLONES', 'NO CURE', '#1 BANANA EXPORTER', "
     "'“BIG MIKE”', 'FUSARIUM', 'WIPED OUT · AS AN EXPORT CROP'",
     lambda: CAV_SHARE_EXPORTS_RICH >= 0.99 and ECUADOR_TRADE_SHARE >= 0.25,
     "[B] 99 % of exports to developed countries; [F] no fungicide controls it ('no cure' = no treatment for an "
     "infected field); [I] the largest exporter; [C] 'Big Mike'; [E] Fusarium oxysporum f. sp. cubense; [D] the export "
     "trade collapsed. The copy counter in the hook (x2 ... x1019) counts the 3D copies on the stand, not real data."),
    ("On screen: the leaf 'skirt' and the red-brown stem of a sick plant",
     lambda: True, "[F] the classic symptoms of Fusarium wilt."),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
