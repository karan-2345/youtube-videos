"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-20; web pages could not be fetched from this environment, so every source below was read
through search-result summaries quoting it):
  [A]  Wikipedia, "Derinkuyu underground city": an ancient multi-level underground city in Nevsehir Province, Turkey,
       "extending to a depth of approximately 85 metres" (archaeologists first excavated to about 40 m; the full depth
       is an estimate); "large enough to have sheltered as many as 20,000 people together with their livestock and
       food stores"; "could be closed from the inside with large stone doors. Each floor could be closed off
       separately"; a 55 m ventilation shaft "appears to have been used as a well" (citation needed); greatly
       expanded in the middle Byzantine period as a refuge from raids (Umayyad and Abbasid Arab armies); known to its
       Cappadocian Greek inhabitants as Malakopea "from Byzantine times through 1923"; rediscovered in 1963 when a
       resident renovating his house knocked down a wall; reportedly connected to Kaymakli by a long tunnel.
  [B]  History.com, "Derinkuyu" (2023): about 280 ft deep (popularly "18 storeys"), the 1963 discovery during a home
       renovation, raids as the reason for the refuge, ventilation shafts.
  [C]  Snopes, "Man unearths underground city in Turkey" (rated True), citing the BBC: in 1963 a man in Derinkuyu
       knocked down a wall in his basement and found a tunnel to the underground city. (The story that his chickens
       kept vanishing through a gap is a popular retelling, IFLScience calls it legend; not used.)
  [D]  Atlas Obscura, "Derinkuyu Underground City"; Turkish coverage (Turkiye Today, Greek City Times 2026-11-16):
       "more than fifty ventilation shafts brought in air from above, while thousands of smaller ducts distributed
       that air"; "over 50 shafts and chimneys ... dispersing smoke from the many underground kitchens"; about 13 C
       all year.
  [E]  Big Think, "Derinkuyu underground city" (Strange Maps): ventilation shafts doubled as wells; the people of the
       town above drew their water from them before the city was rediscovered.
  [F]  National Geographic (2015-03-25), on the new underground city found in Nevsehir: Cappadocians retreated
       underground, blocked the access tunnels with round stone doors and sealed themselves in with livestock and
       supplies until the threat passed; the cities were used as refuges into the 20th century.
  [G]  My Modern Met, "Derinkuyu underground city": round rolling stone doors "weighing up to 1,000 pounds" (450 kg),
       moved from the inside; other popular sources: 1-1.5 m across, 30-50 cm thick, up to 500 kg.
  [H]  Lonely Planet / Frommer's / Turkiye Today on Derinkuyu and Kaymakli: a tunnel of about 8-9 km "believed" to
       link the two underground cities; not open to visitors and not surveyed end to end.
  [I]  Wikipedia "Rock-cut architecture of Cappadocia"; EarthDate 429 "Lost underground city": the rock is tuff,
       volcanic ash from Erciyes, Hasan and other volcanoes, soft enough to dig with simple hand tools.
  [J]  Love Property, "Inside Derinkuyu" and Engineers Ireland: kitchens with traditional Anatolian floor ovens
       (tandir) placed under ventilation shafts, "remarkably effective at funnelling away smoke and smells";
       stables, wine and oil presses, storerooms, chapels, a cruciform church on the lowest level.

Simplified on purpose (said in the delivery message; the cutaway is labelled "SIMPLIFIED CUTAWAY" on screen):
  * The hook shows the city glowing and busy, as an imagined x-ray of its heyday; in 1963 it was empty and dark.
  * The cutaway is a compressed, simplified layout: the real city sprawls in every direction on many more rooms.
  * 85 m is the usual estimate of its full depth; visitors can go down to about 55-60 m (about 8 levels are open).
  * 20,000 is the usual estimate of how many it could shelter, with livestock; nobody counted them.
  * Who began it is unknown (perhaps Phrygians, 8th-7th century BC); it was greatly enlarged in Byzantine times.
  * Door weights in the sources range from about 450 to 500 kg, so "up to half a tonne".
  * The tunnel to Kaymakli is reported, not surveyed: the narration says "is said to".
  * "Without knowing it was there": the town drew water from some of its shafts, but the city itself had been
    forgotten, as the story is usually told.
"""

from __future__ import annotations

DEPTH_M = 85                 # [A] approximate full depth
CAPACITY = 20_000            # [A]
SHAFTS = 50                  # [D] "more than fifty"
WELL_SHAFT_M = 55            # [A]
DOOR_KG = (450, 500)         # [G]
FOUND, LEFT = 1963, 1923     # [A][C]

CLAIMS = [
    ("In 1963 a man in Turkey knocked down a wall in his basement and found a tunnel behind it",
     lambda: FOUND == 1963, "[A][C]: a Derinkuyu resident renovating his house in 1963; Snopes rates it True (BBC)"),
    ("The tunnel led into Derinkuyu, an underground city", lambda: True, "[A][B]"),
    ("It was carved by hand out of soft volcanic rock",
     lambda: True, "[I]: tuff (compacted volcanic ash), dug with simple hand tools"),
    ("85 metres deep", lambda: DEPTH_M == 85, "[A]: 'approximately 85 m' (an estimate; ~55-60 m open to visitors)"),
    ("Room for 20,000 people and their animals",
     lambda: CAPACITY == 20_000, "[A]: 'as many as 20,000 people together with their livestock and food stores'"),
    ("For centuries raiders swept across the land, and the town hid underground until the danger passed",
     lambda: True, "[A][F]: refuge from Arab raids in the Byzantine era and later raiders; sealed in until the threat passed"),
    ("More than 50 shafts were cut down from the surface, carrying air to every floor",
     lambda: SHAFTS >= 50, "[D]: 'more than fifty ventilation shafts', thousands of small ducts spread the air to all levels"),
    ("Some shafts went so deep they reached water and became wells",
     lambda: WELL_SHAFT_M >= 50, "[A][E]: a 55 m shaft used as a well; shafts doubled as wells for the town above"),
    ("The kitchens sat under the shafts, so the smoke from the ovens went up and out",
     lambda: True, "[D][J]: floor ovens under ventilation shafts that funnel smoke away"),
    ("If raiders found the way in, people rolled round stone doors across the tunnels from the inside",
     lambda: True, "[A][F][G]: closed from the inside with large rolling stone doors"),
    ("The doors weighed up to half a tonne",
     lambda: max(DOOR_KG) <= 500 and min(DOOR_KG) >= 400, "[G]: up to 1,000 lb (450 kg) to 500 kg"),
    ("Each floor could be sealed off on its own (shown, not said)", lambda: True, "[A]: 'each floor could be closed off separately'"),
    ("A long tunnel is said to lead to another underground city",
     lambda: True, "[A][H]: Kaymakli, about 8-9 km, believed connected; not open or surveyed"),
    ("People used it until the 1920s", lambda: LEFT == 1923, "[A][F]: Malakopea's Cappadocian Greeks until 1923"),
    ("Then it was forgotten for 40 years", lambda: FOUND - LEFT == 40, "1963 - 1923 = 40"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
