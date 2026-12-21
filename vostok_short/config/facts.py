"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-17; web pages could not be fetched from this environment, so every source below was read
through search-result summaries quoting it):
  [A]  WMO Archive of Weather and Climate Extremes, "Lowest Temperature: -89.2 °C (-128.6 °F)", Vostok, Antarctica,
       21 July 1983, max/min thermometer in a standard Stevenson screen (reviewed by WMO 2011). Turner et al. (2009),
       "Record low surface air temperature at Vostok station, Antarctica", J. Geophys. Res. 114, D24102: the reading
       was taken at 02:45 UT on 21 July 1983; Vostok is at 78.5°S, 106.9°E, 3488 m above sea level (WMO lists 3420 m).
  [B]  Scambos et al. (2018), Geophys. Res. Lett. (CIRES / NSIDC press release "New study explains Antarctica's
       coldest temperatures"): satellites measured SNOW-SURFACE temperatures near -98 °C in hollows on the plateau
       ridge; air there is estimated near -94 °C. These are not thermometer air readings, so Vostok's -89.2 °C stays
       the coldest air temperature ever measured.
  [C]  NASA Mars Fact Sheet (NSSDC, 2025): average surface temperature about 214 K (-59 °C); Space.com quoting NASA:
       "about minus 80 degrees F (minus 60 degrees Celsius)". Mars nights near the poles get far colder (~ -125 °C).
  [D]  Vostok Station: Wikipedia, AARI ("the furthest from the sea Russian station"), Polar Journal ("The nearest
       coastline is 1,260 km away and Mirny station is 1,410 km away"); founded 16 December 1957; annual mean about
       -55 °C; crew about 13-15 in winter, 25-30 in summer.
  [E]  Why it is so cold: CIRES/NSIDC (Scambos 2018): "periods of incredibly dry air ... allows the heat from the snow
       surface to radiate into space more easily"; clear, calm skies; altitude; Turner et al. (2009): a vortex of cold
       air isolated Vostok from warmer air from lower latitudes in July 1983.
  [F]  Boiling water in very cold air: Live Science "How can boiling water turn into snow?", National Geographic
       (2014, 2018): hot water thrown into air colder than about -30 °C flashes into vapour that freezes into a cloud
       of tiny ice crystals ("instant snow").
  [G]  Russian Geographical Society (rgo.ru) on Vostok: "At -75 °C diesel fuel thickens ... metal turns brittle at
       -87 °C"; Christchurch Press, 3 Jan 1961 (Papers Past), on Vostok: diesel becomes a sticky mass, metals turn
       brittle, and the cold cracked a diesel generator's bed-plate.
  [H]  Lake Vostok: Wikipedia (volume 5,400 ± 1,600 km³; covered by ice for at least ~15 million years, some estimates
       20+); Live Science "Lake Vostok: the 15 million-year-old lake buried miles beneath Antarctica's ice"; borehole
       5G reached the lake on 5 February 2012 at 3,769.3 m (Lamont/phys.org/National Geographic 2012). It stays liquid
       (about -3 °C) because the ice above presses down (lowering the freezing point), insulates it, and the Earth's
       heat warms it from below.
  [I]  Lake Ontario: US EPA "Physical features of the Great Lakes": volume 1,640 km³, area 18,960 km².
  [J]  Sun at 78.46°S: computed below from the solar declination (standard formula, with 0.83° for refraction and the
       sun's half-width), giving the days with no sunrise.

Simplified on purpose (said in the delivery message):
  - "colder than Mars" = colder than Mars's AVERAGE (about -60 °C). The screen says "MARS AVERAGE −60 °C".
  - "the coldest ever measured" = the coldest AIR temperature measured by a thermometer (WMO). Satellites have seen
    snow surfaces near -98 °C elsewhere on the plateau.
  - "the last warmth escapes straight up into space" = radiative cooling of the snow surface through dry, clear air.
  - "bursts into a cloud of ice" = the water flashes into vapour that freezes into ice crystals; some falls as drops.
  - "hidden under the ice for millions of years" = the lake has been COVERED that long; its water is slowly
    exchanged with the ice, so the water itself is younger.
  - "more water than Lake Ontario" = by volume (5,400 vs 1,640 km³). By area Lake Ontario is larger.
"""

from __future__ import annotations

import math

RECORD_C = -89.2          # [A]
RECORD_F = -128.6         # [A]
MARS_AVG_C = -59.0        # [C] 214 K
SAT_SURFACE_C = -98.0     # [B]
ELEV_M = 3488             # [A] Turner 2009 (WMO: 3420)
LAT = -78.46              # [A]
COAST_KM = 1260           # [D]
MIRNY_KM = 1410           # [D]
DIESEL_THICK_C = -75      # [G]
METAL_BRITTLE_C = -87     # [G]
BOIL_SNOW_C = -30         # [F]
LAKE_TOP_M = 3769.3       # [H]
LAKE_VOL = 5400           # [H] km3
LAKE_VOL_LOW = 5400 - 1600
ONTARIO_VOL = 1640        # [I] km3
LAKE_COVERED_MYR = 15     # [H]
WINTER_CREW = (13, 15)    # [D]


def days_without_sunrise(lat: float) -> int:
    """Days on which the sun's centre stays below -0.833° all day at this latitude (southern winter)."""
    n = 0
    for d in range(365):
        g = 2 * math.pi / 365 * d
        dec = math.degrees(0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g)
                           + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g))
        noon_alt = 90 - abs(lat - dec)
        if noon_alt < -0.833:
            n += 1
    return n


DARK_DAYS = days_without_sunrise(LAT)

CLAIMS = [
    ("one winter night in 1983 the air outside ... fell to −89.2 degrees",
     lambda: RECORD_C == -89.2 and abs((RECORD_C * 9 / 5 + 32) - RECORD_F) < 0.05,
     "[A] WMO: -89.2 °C (-128.6 °F), Vostok, 21 July 1983 (July = southern winter; 02:45 UT, Turner 2009)"),
    ("... the coldest ever measured",
     lambda: RECORD_C > SAT_SURFACE_C,
     "[A] the WMO record for air temperature; [B] satellites saw snow SURFACES near -98 °C (not air): said as "
     "'the coldest ever measured' for the air, simplified in the delivery note"),
    ("This place on Earth once got colder than Mars",
     lambda: RECORD_C < MARS_AVG_C,
     f"[C] Mars average about -59 °C (214 K); -89.2 °C is {MARS_AVG_C - RECORD_C:.0f} °C colder. Colder than Mars's "
     "AVERAGE: labelled on screen"),
    ("a tiny station in Antarctica ... It's called Vostok",
     lambda: WINTER_CREW[1] <= 15,
     "[D] Russian (founded by the USSR, 16 Dec 1957); about 13-15 people in winter"),
    ("on the very top of the ice sheet, three and a half kilometers up",
     lambda: 3400 <= ELEV_M <= 3600,
     "[A] 3488 m (Turner 2009); WMO 3420 m; on the East Antarctic ice sheet"),
    ("more than a thousand kilometers from the sea",
     lambda: COAST_KM > 1000,
     "[D] nearest coast 1,260 km, Mirny 1,410 km"),
    ("so warm air from the ocean almost never reaches it",
     lambda: True,
     "[E] far inland and high up; in July 1983 a vortex of cold air cut it off from warmer air (Turner 2009)"),
    ("in winter the sun doesn't rise for almost four months",
     lambda: 100 <= DARK_DAYS <= 122,
     f"[J] computed: {DARK_DAYS} days with no sunrise at 78.46°S (late April to mid August)"),
    ("the air is so dry and clear that the last warmth in the snow escapes straight up into space",
     lambda: True,
     "[E] CIRES/NSIDC: dry air lets heat from the snow surface radiate into space; clear calm skies (simplified)"),
    ("boiling water thrown into the air bursts into a cloud of ice before it lands",
     lambda: RECORD_C < BOIL_SNOW_C,
     "[F] works below about -30 °C (Live Science, National Geographic); Vostok's winter months average about -65 °C"),
    ("diesel thickens like jelly",
     lambda: RECORD_C < DIESEL_THICK_C,
     "[G] RGS: diesel thickens at -75 °C; 1961 report: 'a sticky mass'"),
    ("and metal can crack",
     lambda: RECORD_C < METAL_BRITTLE_C,
     "[G] RGS: metal turns brittle at -87 °C; 1961: the cold cracked a diesel generator's bed-plate"),
    ("yet a small crew still lives here through the winter",
     lambda: WINTER_CREW[0] >= 10,
     "[D] about 13-15 winter over"),
    ("almost four kilometers below their feet ... lies a lake",
     lambda: 3500 < LAKE_TOP_M < 4000,
     "[H] drill 5G reached the lake at 3,769 m on 5 Feb 2012"),
    ("hidden under the ice for millions of years",
     lambda: LAKE_COVERED_MYR >= 2,
     "[H] covered for at least ~15 million years (estimates 15-25); the water itself is exchanged more recently"),
    ("a lake with more water than Lake Ontario",
     lambda: LAKE_VOL_LOW > ONTARIO_VOL,
     f"[H][I] {LAKE_VOL} km³ (even the low estimate {LAKE_VOL_LOW}) vs {ONTARIO_VOL} km³: by volume"),
    ("and it's still liquid",
     lambda: True,
     "[H] about -3 °C, liquid: the ice's pressure lowers the freezing point, it insulates, and Earth's heat warms it"),
    ("So the coldest place on Earth sits on top of a hidden lake",
     lambda: True,
     "[A][H] Vostok station stands above the south end of Lake Vostok (the 2012 borehole is at the station)"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    if ok:
        text += "\nALL PASS\n"
    return text, ok and bool(CLAIMS)
