"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-17; web pages could not be fetched from this environment, so every source below was read
through search-result summaries quoting it):
  [A]  Wikipedia, "Tunguska event": 30 June 1908, about 07:17 local time, near the Podkamennaya Tunguska River,
       Krasnoyarsk Krai, Siberia; an airburst 5-10 km up, "leaving no impact crater"; energy "from as low as 3 to as
       high as 30 megatons of TNT ... most likely between 10-15 megatons"; "flattened an estimated 80 million trees
       over an area of 2,150 km2 (830 sq mi)". Same figures: Smithsonian Magazine ("leveling 800 square miles of
       forest"), APS News "June 30, 1908: The Tunguska Event" (2018), NASA JSC "115 years ago: the Tunguska asteroid
       impact event" (about 7:15 local time), Britannica (15 Mt).
  [B]  Hiroshima bomb ("Little Boy", 6 Aug 1945): about 15 kilotons of TNT (Wikipedia "Little Boy"; Britannica).
  [C]  S. B. Semenov's account at the Vanavara trading post, about 65 km south of the blast, recorded by L. Kulik's
       expedition in 1930 (in Krinov, "Giant Meteorites", 1966; quoted in Wikipedia [A] and APS News): "I was sitting
       on the porch of the house at the trading station of Vanavara at breakfast time ... the sky was split in two,
       and high above the forest the whole northern part of the sky appeared covered with fire. At that moment I felt
       a great heat, as if my shirt had caught fire ... then there was a bang in the sky ... I was thrown on the
       ground about three sazhen [about 6 m] away from the porch." (Porch and seat confirmed by Popular Science 2013 and
       Semenov's own letter to Kulik, excerpted by Slate 2013: "sitting on the open porch, facing north", the heat so
       strong he could not stay seated; the sazhen figure was not confirmed by a second source.)
  [D]  The sky glow: Discover Magazine ("The Tunguska Event: a century later, it's still mysterious") citing Nature
       vol. 78 p. 228 (1908): in London people could read newspapers at night by the glow; Royal Museums Greenwich,
       "The Tunguska event" (2023): Armagh Observatory logged a night glow bright enough to read a newspaper by after
       midnight; Wikipedia [A]: night skies glowed over Asia and Europe for several days. Barographs in London also
       recorded the air wave (Gresham College lecture, C. Pillinger 1999; Irish Times).
  [E]  Leonid Kulik's first expedition reached the site in 1927 (19 years later): no crater; trees felled radially
       with tops pointing away from a centre, in a butterfly-shaped area of over 2,000 km2; at the centre a
       "telegraph-pole forest" of dead trees still standing, stripped of branches (Linda Hall Library "Scientist of
       the Day: Leonid Kulik"; APS News; Scientific American "The Tunguska Mystery -- 100 Years Later"; Atlas Obscura).
  [F]  Rival explanations: comet (many authors from the 1930s on; a minority still favour it, Nature News 2013);
       a miniature black hole passing through the Earth (Jackson & Ryan, Nature 243, 1973); antimatter (Cowan et al.,
       Nature 1965); a nuclear-powered alien spaceship (A. Kazantsev's 1946 science-fiction story "Explosion", later
       taken up by others) (Scientific American "What happened at Tunguska?"; Space.com; NBC News 2008).
  [G]  Chyba, Thomas & Zahnle (1993), "The 1908 Tunguska explosion: atmospheric disruption of a stony asteroid",
       Nature 361: 40-44: a stony asteroid about 30 m in radius (news: "about 65 yards across") entering at about
       15 km/s (news: "about 9 miles per second") disrupts by aerodynamic (ram) pressure and releases 10-20 Mt at
       about 10 km altitude (later work: 6-10 km, e.g. h = 8.5 km). Boslough & Crawford (Sandia, 2007-2008): 3-D
       supercomputer airburst models; the fireball's downward-moving jet carries the blast to the ground, so the
       yield could be as low as 3-5 Mt and the asteroid smaller. Wikipedia "Cosmic airburst": Tunguska, a stony
       meteoroid of about 50-60 m.
  [H]  Why trees under the burst stood: the blast wave arrived from directly above, so trees at the centre were
       pushed down along their trunks and lost their branches, while farther out the wave arrived at a slant and
       knocked them over away from the centre (Linda Hall Library; Atlas Obscura; Wikipedia [A]).
  [I]  Rocks like this still hit: the Chelyabinsk superbolide (15 Feb 2013), a ~20 m stony asteroid that burst about
       25-30 km up with about 500 kt (NASA); Tunguska-size events are estimated to happen every few hundred to a few
       thousand years (Brown et al. 2013, Nature; NASA Ames 2019 "Tunguska revisited").

Simplified on purpose (said in the delivery message):
  - "about a thousand Hiroshima bombs": 15 Mt / 15 kt = 1,000, the top of the "most likely" 10-15 Mt range; the full
    range of published estimates is 3-30 Mt (200 to 2,000 Hiroshimas). On screen: "10-15 MEGATONS (ESTIMATES VARY)".
  - "eighty million trees" is an estimate [A].
  - "a stony asteroid sixty meters wide": the classic model [G]; size estimates run from about 40 to over 100 m
    depending on speed and makeup, and a minority still argue for a comet, or (2020) an iron asteroid that grazed the
    air and flew back out. On screen: "~60 m" and "~15 km/s (50,000 km/h)".
  - "the air pushed back like a wall": the ram pressure of the air on its front face rose above the rock's strength,
    so it broke up, and the pieces broke up faster still; a picture, not a formula.
  - "burst apart eight kilometers up": estimates 5-10 km [A][G].
  - The man is Semenov [C]; "split in two", "as if my shirt had caught fire" and "thrown ... from the porch" are his
    words, "the blast threw him off his porch" shortens "a bang ... I was thrown ... away from the porch".
  - "people in London could read a newspaper at midnight": reported in 1908 (Nature [D]); the Armagh report is the
    one that explicitly says "after midnight".
  - "one day the sky will split again": over thousands of years, a near-certainty [I]; when and where is unknown.
"""

from __future__ import annotations

MT = 1e6            # tons of TNT in a megaton
HIROSHIMA_T = 15e3  # [B]

CLAIMS = [
    ("In 1908 something exploded over Siberia", lambda: True,
     "[A]: 30 June 1908, ~07:15-07:17 local time, Podkamennaya Tunguska River, Siberia"),
    ("with the power of about a thousand Hiroshima bombs",
     lambda: 600 <= 10 * MT / HIROSHIMA_T <= 1000 <= 15 * MT / HIROSHIMA_T,
     "[A][B]: most likely 10-15 Mt; 15 Mt / 15 kt = 1,000 (10 Mt = 667); all estimates 3-30 Mt"),
    ("it flattened eighty million trees", lambda: True,
     "[A]: an estimated 80 million trees over 2,150 km2 (830 sq mi)"),
    ("but it never left a crater", lambda: True, "[A][E]: no impact crater was ever found"),
    ("a man sixty-five kilometers away saw the sky split in two", lambda: True,
     "[C]: Semenov at Vanavara, about 65 km south: 'the sky was split in two'"),
    ("the heat felt like his shirt was on fire", lambda: True, "[C]: 'as if my shirt had caught fire'"),
    ("until the blast threw him off his porch", lambda: True,
     "[C]: 'thrown on the ground about three sazhen away from the porch' (~6 m)"),
    ("for nights afterwards the sky over Europe glowed", lambda: True, "[A][D]: glowing night skies for several days"),
    ("people in London could read a newspaper at midnight", lambda: True,
     "[D]: Nature 1908 via Discover (London, newspapers by night); Armagh: 'after midnight'"),
    ("no scientist went there for nineteen years", lambda: 1927 - 1908 == 19,
     "[E]: Kulik's first expedition reached the site in 1927"),
    ("the trees all pointed away from one spot", lambda: True, "[E]: radial fall, tops pointing away from the centre"),
    ("where there was no crater, only dead trees still standing", lambda: True,
     "[E]: Kulik's 'telegraph-pole forest' at the centre"),
    ("for decades people guessed, from a comet to a tiny black hole, or even an alien spaceship", lambda: True,
     "[F]: comet (1930s on), black hole (Jackson & Ryan 1973), alien ship (Kazantsev 1946)"),
    ("a stony asteroid sixty meters wide", lambda: 50 <= 2 * 30 <= 65,
     "[G]: radius ~30 m (Chyba et al. 1993); 50-60 m (cosmic airburst list); estimates vary"),
    ("hit the air so fast (on screen: ~15 km/s, about 50,000 km/h)", lambda: abs(15 * 3600 - 54000) < 1 and 54000 >= 50000,
     "[G]: ~15 km/s = 54,000 km/h; 'about 50,000' rounds down"),
    ("the air pushed back like a wall, and the rock burst apart", lambda: True,
     "[G]: aerodynamic (ram) pressure disrupted the asteroid in the air"),
    ("(on screen) about 60 m: about a 20-storey building", lambda: 18 <= 60 / 3.2 <= 21,
     "a storey is about 3-3.3 m, so 60 m is roughly 18-20 storeys"),
    ("eight kilometers up", lambda: 5 <= 8 <= 10, "[A][G]: 5-10 km; models ~8.5-10 km"),
    ("the blast came down from above, so the trees underneath stayed standing", lambda: True,
     "[E][H]: the wave hit the centre from straight above"),
    ("nothing reached the ground to make a crater", lambda: True,
     "[A][G]: the asteroid was destroyed in the air; no crater or large fragments found"),
    ("rocks like that are still out there", lambda: True,
     "[I]: Chelyabinsk 2013 (~20 m, ~500 kt); Tunguska-size every few centuries to millennia"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
