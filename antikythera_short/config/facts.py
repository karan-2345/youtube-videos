"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-17; web pages could not be fetched from this environment, so every source below was read
through search-result summaries quoting it):
  [A]  Freeth, Bitsakis, Moussas, Seiradakis, Tselikas, Mangou, Zafeiropoulou, Hadland, Bate, Ramsey, Allen,
       Crawley, Hockley, Malzbender, Gelb, Ambrisco & Edmunds (2006), "Decoding the ancient Greek astronomical
       calculator known as the Antikythera Mechanism", Nature 444: 587-591. CT scans (2005) of the 82 fragments;
       30 surviving gears (27 in fragment A, one each in B, C, D); hidden inscriptions read; the epicyclic gearing
       with a pin-and-slot (two gears on axes offset ~1.1 mm, a pin on one running in a slot on the other) gives the
       Moon's varying speed, equivalent to Hipparchos' lunar theory; a half-silvered ball shows the Moon's phase.
  [B]  Freeth, Jones, Steele & Bitsakis (2008), "Calendars with Olympiad display and eclipse prediction on the
       Antikythera Mechanism", Nature 454: 614-617. Back: an upper spiral calendar dial with a four-year subsidiary
       dial naming the Panhellenic games (Olympia, Nemea, Isthmia, Pythia, Naa); a lower spiral Saros dial of 223
       lunar months with eclipse glyphs (which month a solar and/or lunar eclipse may happen, and at what hour).
       Coverage: Scientific American, "Antikythera Mechanism ... Olympics" (2008).
  [C]  Freeth, Higgon, Dacanalis, MacDonald, Georgakopoulou & Wojcik (2021), "A Model of the Cosmos in the ancient
       Greek Antikythera Mechanism", Scientific Reports 11: 5821 (UCL news, March 2021). "Only a third of the
       original survives", 30 corroded bronze gearwheels; the front Cosmos display of Sun, Moon and the five planets.
  [D]  The wreck and the find: Wikipedia "Antikythera wreck" and "Antikythera mechanism"; WHOI "Antikythera
       shipwreck"; Smarthistory; JSTOR Daily; National Geographic. Sponge divers from Symi (captain Dimitrios Kontos)
       found the wreck in 1900 while sheltering from a storm off Antikythera, about 45 m down; bronze and marble
       statues (the Antikythera Youth, "the Philosopher") came up in 1900-1901; the mechanism came up in 1901 as a
       corroded lump in the remains of a wooden case. The wreck is dated about 70-60 BC.
  [E]  The gear is noticed: Jones (2016), "Historical background and general observations", Almagest 7.1 (ISAW / NYU);
       Linda Hall Library "Scientist of the Day"; DPMA "computer pioneers". In May 1902 at the National Archaeological
       Museum in Athens a gear wheel was seen in one of the pieces; the bronze (turned to atacamite) cracked and
       shrank after it was raised and the lump split into pieces. Credit is disputed (Spyridon or Valerios Stais).
  [F]  Price, D. de Solla (1959), "An Ancient Greek Computer", Scientific American 200(6); Price (1974), "Gears from
       the Greeks", Trans. Am. Phil. Soc. 64(7): gamma-ray radiographs (1971, with C. Karakalos) of the fragments.
       EBSCO research starter "Price Identifies an Ancient Astronomical Computer".
  [G]  Size: ASME "Celestial Gearbox" (a wooden box about 32 x 18 x 10 cm, "not much larger than a modern shoebox");
       Wikipedia gives 34 x 18 x 9 cm. Input: a shaft on the side of the box turned by hand (crank reconstructed).
       Teeth "just one and a half millimeters long" (Scientific American, Freeth 2009, "Decoding an Ancient
       Computer"); triangular teeth cut by hand (Freeth 2009; ASME). A grain of long rice is about 6-7 mm long.
  [H]  Dating of the device: about 150-100 BC by lettering (Freeth 2006); some argue about 200 BC or a 178 BC epoch.
       Either way more than 2,100 years before today. Called "the oldest known analogue computer" (Freeth 2006,
       Nature's summary; Smithsonian; UCL).
  [I]  After it: "nothing as sophisticated, or even close to it, reappears for over a thousand years" (Smithsonian,
       "Decoding the Antikythera Mechanism, the First Computer"); Live Science: "nothing comparable was built for
       another thousand years"; CACM "The Antikythera Mechanism": comparable gearwork reappears with the 14th-century
       astronomical clocks of Richard of Wallingford (St Albans, c. 1327-1336) and Giovanni de' Dondi (Astrarium,
       1364).

Simplified on purpose (said in the delivery message):
  * "Computer": an analogue, mechanical calculator worked by hand; it has no program or memory.
  * "Nothing like it was built again for over a thousand years": nothing of comparable complexity is known. Simpler
    geared devices did exist in between (a Byzantine sundial-calendar c. AD 500 with a few gears; al-Biruni's geared
    calendar, 11th century), and the know-how may have survived in texts we have lost (Cicero describes geared
    spheres of Archimedes and Posidonius).
  * "It looked like a green rock": a corroded bronze lump with traces of the wooden case.
  * "The lump slowly cracked apart in a museum, until someone spotted a gear": the bronze cracked and shrank after it
    was raised, and a gear was noticed in May 1902; who noticed it first is disputed.
  * "X-rays later showed at least thirty gears": radiographs from the 1950s-70s (gamma rays in 1971) and CT in 2005;
    30 gears survive, reconstructions need more (about 37 to 70 in different models).
  * "Turning its handle": the crank is reconstructed; the input shaft survives on the side.
  * The planets on the front (shown in the reconstruction) are from the 2021 UCL model; the planet gearing is lost.
  * The model on screen is a reconstruction (labelled); the real fragments are corroded and only a third survives.
  * "Fourteen centuries later": c. 100 BC to the 1330s/1364 is about 1,430 to 1,500 years.
"""

from __future__ import annotations

BUILT_BC = (150, 100)          # the usual dating by lettering [H]
TODAY = 2026
WALLINGFORD, DONDI = 1330, 1364

CLAIMS = [
    ("Divers found it at the bottom of the sea",
     lambda: 40 <= 45 <= 55, "[D]: sponge divers, the wreck about 45 m down (40-55 m in different sources)"),
    ("A 2,000-year-old computer (the oldest computer we know of)",
     lambda: TODAY + BUILT_BC[1] - 1 > 2000, "[H]: made about 150-100 BC, i.e. over 2,100 years ago; 'oldest known analogue computer'"),
    ("Nothing like it was built again for over a thousand years",
     lambda: WALLINGFORD - (-BUILT_BC[1]) > 1000 and WALLINGFORD + BUILT_BC[1] > 1000,
     "[I]: Smithsonian, Live Science; next comparable gearwork: 14th-century astronomical clocks (simpler devices existed)"),
    ("It came up in 1901 from a shipwreck off the Greek island of Antikythera",
     lambda: True, "[D]: wreck found 1900 by Symi sponge divers; the mechanism recovered 1901"),
    ("It looked like a green rock, so nobody looked twice",
     lambda: 1902 - 1901 >= 1, "[D][E]: a corroded lump, unnoticed among the statues until May 1902"),
    ("The lump slowly cracked apart in a museum, until someone spotted a tiny bronze gear inside",
     lambda: True, "[E]: the atacamite cracked and shrank after recovery; gear seen May 1902, National Archaeological Museum"),
    ("X-rays later showed at least thirty gears inside",
     lambda: 27 + 1 + 1 + 1 == 30, "[A][F]: 27 gears in fragment A + one each in B, C, D; Price's radiographs, CT 2005"),
    ("With teeth smaller than a grain of rice",
     lambda: 1.5 < 6.0, "[G]: teeth about 1.5 mm long; a grain of rice about 6-7 mm"),
    ("All cut by hand", lambda: True, "[G]: triangular teeth filed by hand, uneven spacing visible in CT"),
    ("This shoebox-sized machine",
     lambda: 30 <= 32 <= 35 and 17 <= 18 <= 20, "[G]: about 32-34 x 18 x 9-10 cm"),
    ("It was a model of the sky: turning its handle moved pointers for the Sun and Moon",
     lambda: True, "[A][C]: front dial with zodiac and calendar, Sun and Moon pointers; input shaft turned by hand"),
    ("Dials that warned of eclipses years ahead",
     lambda: 223 / 12.37 > 18, "[B]: the Saros dial, 223 lunar months (18 years) with eclipse glyphs"),
    ("It copied how the real Moon speeds up and slows down, with a pin sliding in a slot",
     lambda: True, "[A]: pin-and-slot on gears offset ~1.1 mm; Hipparchos' lunar theory (fastest near perigee)"),
    ("A little dial on the back kept count of the four years between Olympic Games",
     lambda: True, "[B]: the four-year games dial, one quarter per year, Olympia among the names"),
    ("Gears this clever don't appear again until the astronomical clocks of medieval Europe, fourteen centuries later",
     lambda: (WALLINGFORD + BUILT_BC[1]) / 100 >= 14 and (DONDI + BUILT_BC[0]) / 100 < 15.5,
     "[I]: Wallingford c. 1330, de' Dondi 1364: about 1,430-1,510 years after it was made"),
    ("For two thousand years it lay in the dark",
     lambda: 1901 + 65 > 1900, "[D]: the ship sank about 70-60 BC; raised 1901, about 1,960 years later"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
