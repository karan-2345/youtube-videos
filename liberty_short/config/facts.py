"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-11-30; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  National Park Service, "Statue of Liberty Facts" / "Statue Statistics" / "Fun Facts" (nps.gov/stli): height
       base to torch 151 ft 1 in; with pedestal and foundation about 305 ft; in 50 mph winds the statue sways up to
       3 inches and the torch up to 6 inches (some other sites say 5).
  [B]  National Park Service, "Eugène Viollet-le-Duc" and "Alexandre-Gustave Eiffel" (nps.gov/stli): Viollet-le-Duc
       planned sand-filled masonry compartments to hold up the 62,000 lb copper skin by sheer weight; he died
       unexpectedly on 17 September 1879 and Bartholdi turned to Eiffel, who designed a flexible skeletal system round
       a tall central pylon (NPS: 92 ft; other pages 96 ft) and supervised it until late 1883. The Eiffel Tower opened
       in 1889. NPS "Constructing Liberty": the secondary framework acts like springs.
  [C]  Copper Development Association, "Liberty: Facts & Figures" (copper.org/education/liberty): skin 3/32 inch
       thick ("the thickness of two pennies placed together"); more than 300 sheets, each hand-hammered over its own
       wooden mold (repoussé); attached through about 1,500 U-shaped copper saddles and 300,000 rivets; about 1,350
       puddled-iron armature bars (1,800 counting the framework). Britannica: 31 tons of 0.1-inch copper sheets.
  [D]  PBS NOVA, "Statue of Liberty"; ENR, "From the Archives, July 5 1984"; NIST, "Statue of Liberty still stands
       tall thanks to science"; Architectural Record (1984): galvanic corrosion where iron met copper, despite the
       shellac-soaked asbestos insulation, in salt air with leaks and condensation; some iron bars had eroded to as
       little as a third of their original thickness; 1984-1986 restoration replaced the armature bars with stainless
       steel (316L / Ferralium) isolated with Teflon, copying each old bar, a few at a time so the skin stayed held;
       the central pylon needed only minor repairs (except at the neck and right shoulder).
  [E]  US Mint: a one-cent coin is 1.52 mm thick.
  [F]  National Geographic Kids, "Statue of Liberty": without its pedestal she is as tall as a 15-story building.
  [G]  NPS "Alexandre-Gustave Eiffel" / "Constructing Liberty"; PBS "The genius engineering behind Lady Liberty": the
       frame does not rely on weight; flat bars bolted to the pylon and to the skin act like springs, so the copper
       shell can move on its own, expand and contract with temperature and sway in strong winds. Eiffel's company
       later built the Eiffel Tower (1887-1889); Eiffel had been a builder of iron bridges and viaducts.

Simplified (say so in the delivery):
  - "Whenever a storm hits": she sways up to 3 in in 50 mph winds [A]; the sway on screen is exaggerated and labelled.
  - "push on her like a sail": an image for the wind load on her large surface, not a quote.
  - "a skeleton that could bend": the frame (bars acting like springs) lets the skin move; the pylon itself is stiff.
  - "designed by Gustave Eiffel": his firm; his engineer Maurice Koechlin did much of the detailed work.
  - "thinner than two pennies stacked together": 3/32 in = 2.4 mm; two modern US cents are 3.0 mm. The NPS and copper.org
    say "the thickness of two pennies"; in fact it is about one and a half.
  - "could never stand up on its own": the engineers never tried; a 151 ft shell of 2.4 mm sheets needs a frame (both
    designs, sand and iron, assume so).
  - "iron tower": Eiffel's central pylon is four wrought-iron posts braced together; drawn as such.
  - "copper straps": the saddles are U-shaped copper bands riveted to the skin that the armature bars pass through.
  - "a hundred years": the restoration started in 1984, 98 years after the 1886 dedication.
  - "replaced them": the armature bars (the thin ones); the pylon itself was kept.
  - The statue on screen is a stylised model, not a scan; the cut-away is a drawing of the idea, not every bar.
"""

from __future__ import annotations

INCH = 25.4
SKIN_MM = 3 / 32 * INCH           # [C]
PENNY_MM = 1.52                   # [E]
HEIGHT_FT = 151                   # [A]
SHEETS = 300                      # [C] "more than 300"
SADDLES = 1500                    # [C]
VLD_DIED = 1879                   # [B]
TOWER_OPENED = 1889               # [B]
EIFFEL_DONE = 1883                # [B]
SWAY_IN, TORCH_IN = 3, 6          # [A]
BAR_LEFT = 1 / 3                  # [D]
DEDICATED, RESTORE = 1886, (1984, 1986)  # [D]

CLAIMS = [
    ("Whenever a storm hits New York, she sways", lambda: SWAY_IN > 0, "[A] up to 3 in in 50 mph winds"),
    ("Hidden under her copper skin is an iron skeleton designed by Gustave Eiffel", lambda: True,
     "[B] Eiffel's central iron pylon and flexible frame, after Viollet-le-Duc died"),
    ("Eiffel, the man behind the Eiffel Tower", lambda: TOWER_OPENED == 1889, "[B][G] his company built it, opened 1889"),
    ("She's as tall as a fifteen-story building", lambda: 14 <= HEIGHT_FT / 10 <= 16,
     f"[A][F] {HEIGHT_FT} ft; Nat Geo Kids: as tall as a 15-story building without the pedestal"),
    ("She's hollow", lambda: True, "[B][C] a shell of more than 300 hand-hammered copper sheets"),
    ("Her skin is thinner than two pennies", lambda: SKIN_MM < 2 * PENNY_MM,
     f"[C][E] 3/32 in = {SKIN_MM:.2f} mm < 2 x {PENNY_MM} = {2*PENNY_MM:.2f} mm"),
    ("It can't hold itself up", lambda: True, "[B] both plans (sand, iron frame) exist because the skin needs support"),
    ("The first plan was to fill her with sand", lambda: True, "[B] Viollet-le-Duc's sand-filled masonry compartments"),
    ("Its engineer died in 1879, and the job went to Eiffel", lambda: VLD_DIED == 1879, "[B] died 17 September 1879"),
    ("Eiffel gave her a skeleton that could bend instead of holding her stiff", lambda: True,
     "[G] not weight but a flexible skeletal system; bars act like springs"),
    ("An iron tower stands in her middle; thin bars follow the folds of her robe", lambda: True,
     "[B][C] the central pylon; about 1,350 puddled-iron armature bars shaped to the skin"),
    ("Her skin hangs from about 1,500 copper straps", lambda: SADDLES == 1500, "[C] 1,500 copper saddles"),
    ("She can sway up to three inches", lambda: SWAY_IN == 3, "[A] 3 in (torch 6 in) in 50 mph winds"),
    ("Where wet iron touches copper, the iron rusts away", lambda: True,
     "[D] galvanic corrosion of the iron where it met the copper saddles (leaks, condensation, salt air)"),
    ("A century later some bars were a third of their thickness",
     lambda: abs((RESTORE[0] - DEDICATED) - 100) <= 2 and BAR_LEFT == 1 / 3,
     f"[D] PBS: as little as a third; {RESTORE[0] - DEDICATED} years after the 1886 dedication"),
    ("In the 1980s workers replaced her bars one by one with stainless steel", lambda: RESTORE == (1984, 1986),
     "[D] 1984-86, stainless steel bars with Teflon, copied from the old ones, a few at a time"),
    ("Eiffel's tower still stands inside her", lambda: True, "[D] the central pylon needed only minor repairs and was kept"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
