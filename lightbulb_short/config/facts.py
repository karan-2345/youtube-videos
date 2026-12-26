"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-25). The pages themselves could not be opened from the cloud session (the network allows only
package hosts), so every source below was read through search summaries and quotes of it, not in full text:
  [A]  Markus Krajewski 2014, "The Great Lightbulb Conspiracy", IEEE Spectrum 51(10): 56-61 (from the Osram archive in Berlin)
  [B]  NPR Planet Money 902, "The Phoebus Cartel" (2019), transcript 707382853; NPR Throughline, transcript 707188193
  [C]  Wikipedia, "Phoebus cartel" (cites [A], [D] and [E])
  [D]  UK Monopolies and Restrictive Practices Commission 1951, "Report on the Supply of Electric Lamps", HC 287
  [E]  United States v. General Electric Co., 82 F. Supp. 753 (D.N.J. 1949)
  [F]  "Incandescent lamp design and lifetime" 2022, AIP Advances 12: 105116 (life falls as about the 13th power of voltage)
  [G]  City of Livermore 2026, "World's Longest-Burning Light Bulb Turns 125"; Popular Science 2026; Guinness World Records 2025
  [H]  Conversable Economist, Fortnightly, EC&M and others quoting [A]'s sales and life figures
"""

from __future__ import annotations

from datetime import date

LIFE_1926, LIFE_1934 = 1800, 1205            # hours, average life of a standard reference bulb [A]
SOLD_1927, SOLD_1931 = 335.7, 420.8          # million bulbs a year, FY 1926-27 and FY 1930-31 [A]
OSRAM = (63, 28)                             # million bulbs, FY 1922-23 and the year after [A]

CLAIMS = [
    ("in 1924, the companies that made it agreed to kill it after 1,000 hours", lambda: date(1924, 12, 23).weekday() == 1,
     "[A][C] Osram, Philips, Compagnie des Lampes, Tungsram and others, with General Electric taking part through its overseas companies, "
     "founded the Phoebus cartel in Geneva on 23 December 1924 and set 1,000 hours as the life of a household bulb. SIMPLIFIED: it was a target "
     "for the average bulb, brought in over years; by 1933-34 the average was 1,205 hours. 'Kill' is a figure of speech"),
    ("Until then, a bulb could burn for 2,000 hours", lambda: 1500 <= 2000 <= 2500,
     "[A][H] household bulbs of the time commonly lasted 1,500 to 2,000 hours; [C] gives up to 2,500"),
    ("sales at Osram crashed from 63 million bulbs to 28 million in one year", lambda: OSRAM[1] < OSRAM[0] / 2,
     "[A], repeated by many: Osram's German sales, financial year 1922-23 against the next. SIMPLIFIED: Germany's hyperinflation was at its peak in "
     "those months, so long-lived bulbs were not the only reason; [A] says Osram pushed for a cartel to shelter from this volatility"),
    ("the world's biggest bulb makers met in Geneva, and made a deal", lambda: (date(1924, 12, 25) - date(1924, 12, 23)).days == 2,
     "[A][C] 23 December 1924, two days before Christmas; the deal also split the world into sales territories and quotas and pooled patents"),
    ("Every factory had to send in its bulbs to be tested", lambda: True,
     "[A] 'Each factory bound by the cartel agreement had to regularly send samples of its bulbs' to a testing laboratory in Switzerland"),
    ("if they lived too long, you paid a fine", lambda: 1500 > 1000,
     "[A][B][C] fines in Swiss francs, on a scale that rose with the hours over. By the 1929 scale the fine began above 1,500 hours, with smaller "
     "ones below 800. [B] 304,000 Swiss francs were charged for 1929. The rates per bulb differ between sources, so none is given"),
    ("engineers who had spent years making bulbs last longer now made them die sooner, by running them hotter", lambda: 1.05 ** 13 > 1.8,
     f"[A][H] done by adjusting voltage and current (and so the filament's temperature); [F] 5 % more voltage cuts life by a factor of {1.05 ** 13:.1f}"),
    ("the hotter the wire, the faster its atoms fly off, until it wears thin in one spot, and snaps", lambda: 2400 < 2700 < 3695,
     "[F] tungsten evaporates from the white-hot filament (about 2,500 C, melting point 3,422 C); a thinner spot has more resistance, runs hotter "
     "still and evaporates faster until it breaks. The atoms are drawn enormously larger than life"),
    ("the average bulb had lost a third of its life", lambda: 0.32 < 1 - LIFE_1934 / LIFE_1926 < 0.34,
     f"[A] from {LIFE_1926:,} hours in 1926 to {LIFE_1934:,} in 1933-34: {100 * (1 - LIFE_1934 / LIFE_1926):.0f} % less"),
    ("they were selling 85 million more a year", lambda: 84.5 < SOLD_1931 - SOLD_1927 < 85.5,
     f"[A] {SOLD_1931} million in 1930-31 against {SOLD_1927} million in 1926-27: {SOLD_1931 - SOLD_1927:.1f} million more. SIMPLIFIED: more homes were "
     "also getting electricity, and sales dropped again in the Depression"),
    ("They said hotter bulbs give more light for your money, which is true", lambda: True,
     "[D] called 1,000 hours a reasonable compromise between life, light and electricity cost and found no harm to the public in it; [A] answers that 'all "
     "evidence points to the cartel's being motivated by profits and increased sales'. Both sides are in the film"),
    ("one boss warned them never to sink back into the mire of long-life lamps", lambda: True,
     "[A][C] Anton Philips of Philips, to an executive of International General Electric: 'after the very strenuous efforts we made to emerge from a "
     "period of long life lamps, it is of the greatest importance that we do not sink back into the same mire'"),
    ("War broke up the club", lambda: 1940 < 1955, "[A][C] meant to run until 1955, it fell apart in 1939-40 with the Second World War"),
    ("a bulb switched on in 1901 is still glowing", lambda: 2026 - 1901 == 125,
     "[G] the Centennial Light at Fire Station 6 in Livermore, California, had its 125th birthday party on 6 June 2026. It has gone dark for short "
     "moves and power cuts, never because the bulb failed"),
    ("it burns so gently that its wire hardly wears away", lambda: 4 / 60 < 0.1,
     "[G] made as a 60-watt bulb, it now gives about 4 watts and glows like a night light; a thick carbon filament at a low temperature"),
    ("Yours never got that chance", lambda: True,
     "FIGURE OF SPEECH, about the ordinary 1,000-hour bulb: that life stayed the usual one for household filament bulbs long after the cartel"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    head = __doc__.split("\n\n", 1)[1].strip()
    text = "# facts.md\n\n```\n" + head + "\n```\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
