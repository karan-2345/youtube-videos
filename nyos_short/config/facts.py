"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-05; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  "Lake Nyos disaster", Wikipedia; Britannica, "Lake Nyos disaster"; History.com, "Gas cloud kills Cameroon
       villagers"; Guinness World Records, "Deadliest lake": on 21 August 1986 Lake Nyos, in the North West of
       Cameroon, released a cloud of carbon dioxide that killed 1,746 people (Britannica: 1,700 to 1,800) and about
       3,500 livestock within 25 km of the lake, in the villages of Nyos, Kam, Cha and Subum; heavier than air, the gas
       flowed down the valleys north of the lake as a layer about 50 m thick.
  [B]  Scientific American blog, "August 21, 1986: The Lake Nyos Catastrophe": around 9:30 p.m. a sound like a
       distant explosion, then people and animals collapsed; Time (1986), "Cameroon: the Lake of Death": all huts
       and buildings remained intact; Britannica: the dead showed no trauma and died where they were.
  [C]  Wikipedia, "Lake Nyos"; NASA Earth Observatory, "Lake Nyos, Cameroon": a crater lake (maar) on an old
       volcanic field, about 1.58 km2 and 208 m deep; CO2 from magma far below seeps up with groundwater into the
       lake bed and builds up in the cold bottom water, which rarely mixes with the warm water on top; the bottom
       water recharged with CO2 again in the years after 1986 (Eos, "Cameroon's Lake Nyos gas burst: 30 years later").
       The weight of the water above keeps the gas dissolved, "like a sealed soda bottle" (EGU GeoLog; UConn
       Earth Sciences, "Deadly lake defanged", 2021).
  [D]  Trigger: Britannica (a landslide, a small eruption under the lake or a minor earthquake); Wikipedia, "Limnic
       eruption" (most suspect a landslide; a third idea is cold rain falling on one side of the lake); EGU GeoLog: the
       exact trigger is still studied (a rockfall from the crater wall is a leading candidate).
  [E]  Wikipedia, "Lake Nyos": scientists inferred a column of water and foam about 100 m high and a wave of at least
       25 m on one shore; the normally blue lake turned deep red (USGS Open-File Report 87-97: "a rusty-red color")
       because iron-rich deep water rose and oxidised.
  [F]  Degassing: Wikipedia, "Lake Nyos" and "Limnic eruption"; USGS, "Exploding lakes in West Africa"; VOA: a
       French-Cameroonian team installed a pipe in January 2001 (intake near the bottom, about 200 m down), and two more
       were added in 2011; once started, the rising, bubbling water drives the fountain itself, with no pump.
  [G]  Lake Kivu: Wikipedia, "Lake Kivu" (about 2,700 km2, up to 480 m deep, between Rwanda and the DR Congo; its deep
       water holds large amounts of dissolved CO2 and methane); Live Science, "Lake Kivu: the ticking time bomb";
       Tedesco et al. (2015): about 2.5 million people live along its shores; PLOS One (2020): gas levels close to a
       steady state; experts disagree on how likely an eruption is.
  [H]  Physics (any textbook): CO2 is about 1.5 times as dense as air (1.98 vs 1.29 kg/m3 at 0 C, 1 atm); it has no
       colour and no smell at the concentrations that matter here.

Simplified (say so in the delivery):
  - "nobody could see or smell" (the user's hook): CO2 has no colour or smell, but some survivors reported a smell of
    rotten eggs or gunpowder (trace sulphur gases, or a sensation caused by the CO2 itself). On screen the label says
    what is strictly true: "CO2: NO COLOUR, NO SMELL".
  - "while the villages slept": it was about 9:30 p.m.; many were asleep or indoors, not all.
  - "it had simply taken the place of the air": the cloud pushed the air aside; at those concentrations CO2 itself
    makes people pass out within breaths. Not burned or crushed, as said.
  - the invisible gas is SHOWN as a soft fog so it can be seen; the screen says so ("SHOWN AS FOG").
  - the terrain, villages and houses are a generic reconstruction of the crater and the valleys to the north, not a
    survey; the cutaway is not to scale (the label says so).
  - "a thousand times bigger": by surface area Kivu is about 1,700 times Nyos (rounded down).
  - "would you sleep beside it?" is a question, not a forecast: scientists disagree on Kivu's risk; methane is being
    extracted from it today.
"""

from __future__ import annotations

YEAR = 1986                     # [A]
DEATHS = 1746                   # [A] (Britannica 1,700-1,800)
LIVESTOCK = 3500                # [A]
REACH_KM = 25                   # [A]
LAYER_M = 50                    # [A]
TIME_PM = 21.5                  # [B] about 9:30 p.m.
NYOS_KM2, NYOS_DEPTH_M = 1.58, 208   # [C]
FOUNTAIN_M = 100                # [E]
WAVE_M = 25                     # [E]
PIPE_YEARS = (2001, 2011)       # [F]
KIVU_KM2, KIVU_DEPTH_M = 2700, 480   # [G]
KIVU_PEOPLE = 2_500_000         # [G]
RHO_CO2, RHO_AIR = 1.98, 1.29   # [H] kg/m3 at 0 C


CLAIMS = [
    ("One night in 1986 a quiet lake in Cameroon", lambda: YEAR == 1986 and 18 <= TIME_PM <= 24,
     "[A][B] Lake Nyos, North West Cameroon, 21 August 1986, about 9:30 p.m."),
    ("let out a cloud of gas that nobody could see or smell", lambda: True,
     "[A][H] carbon dioxide has no colour or smell (simplified: some survivors reported a rotten-egg or gunpowder "
     "smell; see notes)"),
    ("because it was heavier than air", lambda: RHO_CO2 / RHO_AIR > 1.4,
     f"[H] CO2 {RHO_CO2} vs air {RHO_AIR} kg/m3: {RHO_CO2 / RHO_AIR:.2f} times as dense"),
    ("it rolled down into the valleys while the villages slept", lambda: REACH_KM >= 20,
     f"[A] down the valleys to the north, a layer about {LAYER_M} m thick, deaths up to {REACH_KM} km away; [B] at "
     "about 9:30 p.m. (many, not all, asleep)"),
    ("By morning, 1,746 people were dead", lambda: DEATHS == 1746 and 1700 <= DEATHS <= 1800,
     f"[A] {DEATHS:,} people (Britannica: 1,700-1,800) and about {LIVESTOCK:,} cattle"),
    ("and yet every house was still standing", lambda: True,
     "[B] Time 1986: all huts and buildings remained intact"),
    ("the gas hadn't burned or broken anything, it had simply taken the place of the air", lambda: True,
     "[B] no trauma, no fire; [A] the CO2 layer displaced the air (simplified: at those levels CO2 itself knocks "
     "people out)"),
    ("It was carbon dioxide from magma deep under the lake", lambda: True,
     "[C] CO2 from magma far below seeps up into the lake bed"),
    ("and for years it had piled up in the bottom water", lambda: True,
     "[C] built up in the cold bottom layer that rarely mixes; it recharged again in the years after 1986"),
    ("held down by the weight of the lake, like the fizz in a sealed bottle", lambda: NYOS_DEPTH_M > 150,
     f"[C] about {NYOS_DEPTH_M} m of water above the bottom ({1 + NYOS_DEPTH_M / 10.3:.0f} atmospheres) keeps the gas "
     "dissolved; the soda-bottle comparison is the sources' own"),
    ("Then something stirred the deep water, maybe a rockfall or a cold rain, and nobody knows for sure",
     lambda: True, "[D] landslide/rockfall, cold rain, wind, a small eruption or quake: still debated"),
    ("the gas fizzed out all at once ... and blew a fountain a hundred metres high", lambda: 80 <= FOUNTAIN_M <= 120,
     f"[E] a column of water and foam about {FOUNTAIN_M} m high, a wave of at least {WAVE_M} m"),
    ("(on screen) the lake turned rusty red", lambda: True, "[E] iron-rich deep water oxidised at the surface"),
    ("Today, pipes reach down to the bottom", lambda: PIPE_YEARS == (2001, 2011),
     "[F] one pipe from 2001 (intake about 200 m down, near the bottom), two more in 2011"),
    ("and the fizzy water fountains up through them by itself, letting the gas out a little at a time", lambda: True,
     "[F] self-siphoning: once started, the gas bubbles lift the water, no pump"),
    ("But Lake Kivu is a thousand times bigger", lambda: KIVU_KM2 / NYOS_KM2 >= 1000,
     f"[G][C] {KIVU_KM2:,} km2 vs {NYOS_KM2} km2: {KIVU_KM2 / NYOS_KM2:,.0f} times the area"),
    ("and full of the same gas", lambda: True, "[G] its deep water holds dissolved CO2 (and methane)"),
    ("with millions of people living around it", lambda: KIVU_PEOPLE >= 2_000_000,
     f"[G] about {KIVU_PEOPLE / 1e6:.1f} million along the shores"),
    ("(on screen) THIS LAKE KILLED 1,746 PEOPLE IN ONE NIGHT", lambda: DEATHS == 1746, "[A] see above; one night, 21-22 August 1986"),
    ("(on screen) CO2 GAS: NO COLOUR, NO SMELL (SHOWN HERE AS FOG)", lambda: True, "[H] see notes on the smell reports"),
    ("(on screen) 1.5x HEAVIER THAN AIR", lambda: 1.45 <= RHO_CO2 / RHO_AIR <= 1.6, f"[H] {RHO_CO2 / RHO_AIR:.2f}"),
    ("(on screen) 1,746 PEOPLE DEAD AND 3,500 FARM ANIMALS", lambda: LIVESTOCK == 3500, "[A] about 3,500 livestock"),
    ("(on screen) A LAYER OF CO2 ABOUT 50 M DEEP", lambda: LAYER_M == 50, "[A] a layer about 50 m thick"),
    ("(on screen) 208 M OF WATER PRESSING DOWN", lambda: NYOS_DEPTH_M == 208, "[C] maximum depth 208 m"),
    ("(on screen) 100 M = ABOUT 30 STOREYS", lambda: 28 <= FOUNTAIN_M / 3.3 <= 32, f"a storey is about 3.3 m: {FOUNTAIN_M / 3.3:.0f}"),
    ("(on screen) NO PUMP: THE GAS LIFTS THE WATER", lambda: True, "[F] self-siphoning gas lift"),
    ("(on screen) SINCE 2001", lambda: PIPE_YEARS[0] == 2001, "[F] first pipe 2001"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    simplified = __doc__.split("Simplified (say so in the delivery):")[1].strip()
    text = ("# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n\n"
            "## Sources\n\n```\n" + __doc__.split("Sources")[1].split("Simplified")[0].strip() + "\n```\n\n"
            "## Simplified\n\n" + simplified + "\n\n" + ("ALL PASS\n" if ok else "FAIL\n"))
    return text, ok and bool(CLAIMS)
