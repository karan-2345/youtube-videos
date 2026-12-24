"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-23; the pages could not be opened from the cloud session, so all were read through search
summaries):
  [G]  Guinness World Records, "Quietest place": Orfield Laboratories, Minneapolis, -24.9 dBA, 19 Nov 2021;
       guinnessworldrecords.com/world-records/quietest-place- and its 2024 news piece ("hear your blood pumping")
  [W]  Wikipedia, "Orfield Laboratories": six-sided double-walled steel box on springs inside a five-sided steel
       chamber, 12-inch concrete walls, fiberglass wedges, 99.9% of sound absorbed
  [T]  Wikipedia, "Absolute threshold of hearing"; American Hearing Research Foundation: 0 dB is about the quietest
       sound a young healthy ear detects at 1 kHz; about -9 dB at best, between 2 and 5 kHz
  [O]  Steven Orfield, quoted by Shure, Hyperallergic, Smithsonian: "you'll hear your heart beating, sometimes you can
       hear your lungs, hear your stomach gurgling loudly"; "In the anechoic chamber, you become the sound"
  [J]  PopSci / Gadget Review / Mental Floss on the Microsoft chamber: the grinding of your own joints
  [P]  Master Handbook of Acoustics (Everest), US patents 4477505 and 10510331: sound reflects between neighbouring
       wedge faces several times; friction of the moving air in the fibres turns it into heat
  [D]  Denys et al. 2022, Frontiers in Psychology 13:974718 (78 normal-hearing volunteers, 4 minutes in an anechoic
       room, 74% reported tinnitus-like sounds); it repeats Heller & Bergman 1953
  [C]  Auerbach et al. 2014, Frontiers in Neurology 5:206 (central gain: the brain amplifies when input drops); the
       idea is debated (Zeng 2013; "Tinnitus: Does Gain Explain?", 2019)
  [S]  Star Tribune (L. Yuen) and Smithsonian, 2022-24: a New York Times Magazine reporter stayed three hours; Vice and
       others repeat "no one lasts more than 45 minutes"
"""

from __future__ import annotations

ROOM_DBA = -24.9            # [G]
FAINTEST_DB = -9.0          # [T], the ear's best, 2 to 5 kHz
HEARD, PEOPLE = 0.74, 78    # [D]
STAY_MIN, LEGEND_MIN = 180, 45

CLAIMS = [
    ("You can hear your heartbeat and internal body sounds", lambda: True,
     "[O], [G]: heart, lungs, stomach, blood. Not everyone hears all of them, and it can take a while"),
    ("This chamber in Minneapolis is the quietest room on Earth", lambda: ROOM_DBA < -20.6,
     "[G]: -24.9 dBA (2021) beats Microsoft's -20.35 dBA (2015, also reported as -20.6). Record as listed by Guinness"),
    ("Far quieter than the faintest sound a human ear can pick up", lambda: ROOM_DBA < FAINTEST_DB - 10,
     "[T]: the best human threshold is about -9 dB, so the room is about 16 dB below even that"),
    ("In a normal room, steps bounce off the walls and come back as echoes you hardly notice", lambda: 2 * 4 / 343 < 0.05,
     "a wall 4 m away returns a step in 23 ms, too soon to hear as a separate echo, so the brain merges it"),
    ("The walls are covered in deep fiberglass wedges", lambda: True, "[W]; drawn about 1 m deep"),
    ("A sound bounces from side to side between wedges and gets weaker", lambda: 0.4 ** 5 < 0.02,
     "[P]: several reflections before it can leave; each one loses part of the energy to the fibres"),
    ("It ends up as a tiny bit of heat", lambda: True, "[P]: air rubbing on the fibres; far too little to feel"),
    ("The room hangs on springs behind thick concrete", lambda: 12 * 2.54 > 30,
     "[W]: a steel box suspended by springs inside another chamber; concrete walls 12 inches (30 cm) thick"),
    ("Heart thumps, lungs rush, stomach gurgles, joints creak", lambda: True, "[O], [J]: visitors' reports"),
    ("The brain seems to turn up its own volume", lambda: True, "[C]: a leading but debated idea, so the script says 'seems to'"),
    ("About three out of four people heard sounds that weren't there after only four minutes",
     lambda: abs(HEARD - 0.75) < 0.02 and PEOPLE >= 50, "[D]: 74% of 78 people, four minutes, in a different anechoic room"),
    ("People say nobody can last 45 minutes, but a reporter stayed three hours", lambda: STAY_MIN > LEGEND_MIN,
     "[S]: the same Minneapolis chamber"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    text += "\nSources: see the header of config/facts.py.\n"
    return text, ok and bool(CLAIMS)
