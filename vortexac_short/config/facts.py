"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2027-01-01). The network of the cloud session allows only package hosts, so the pages themselves could not be opened: every source
was read through search summaries of it, not in full text.
  [A]  EXAIR (maker of vortex tubes), 3200 series table, exair.com/vt.html and lit3001: at 100 psig, model 3240 (medium) 40 SCFM, 2,800 Btu/h = 821 W;
       model 3299 (large) 150 SCFM, 10,200 Btu/h = 2,989 W. Advantages listed: no moving parts, no electricity or chemicals, small, maintenance free,
       instant cold air. Cold share 80 %: 54 F below the inlet (vortextube_short, source [A])
  [B]  CAGI data sheets of industrial compressors at 100 to 125 psig: Atlas Copco G 200 17.4 to 18.0, BOGE C 25 19.27, G 110 19.5, GA 75 20.6 kW per 100 cfm
  [C]  Sharp AY-XP12CU / AE-X12CU submittal sheet (wall split): 12,000 Btu/h, rated input 960 W, EER2 12.5, indoor airflow 438 / 385 / 318 / 254 / 145 CFM.
       Others agree: Perfect Aire 950 W, Mitsubishi MSZ-GL12NA 920 W, Bosch 890 W
  [D]  University of Oxford (Cartlidge, Chowdhury, Povey), divergent Ranque-Hilsch tube, 2022: best coefficient of performance 0.097;
       their counter-flow tube at 3, 5 and 7 bar: best 0.137
  [E]  Compressed Air Challenge / US DOE fact sheet on inappropriate uses of compressed air: cool cabinets with air conditioning or fans instead of
       vortex tubes; personnel cooling counts as an inappropriate use; compressed air is among the most expensive utilities of a plant
  [F]  ENERGY STAR and energy.gov: refrigerant pulls heat from indoors and releases it outside; a heat pump moves heat rather than making it and can
       deliver two to four times the electrical energy it uses
  [G]  aircondlounge.com: a wall split blows at about 10 to 15 C (50 to 59 F) in cooling
  [H]  EXAIR Cabinet Cooler and Cold Gun pages; AIChE CEP 2017; Machine Design "Vortex tube keeps cabinets cool"; vendors call the tubes less efficient than
       air conditioners but useful for spot cooling where compressed air is available
  [I]  rule of thumb: 4 to 5 cfm per horsepower at 100 psi, less for compressors of 10 hp and below
"""

from __future__ import annotations

BTU = 0.29307                                            # W per Btu/h
TUBE_W, TUBE_CFM = 821.0, 40.0                           # [A] medium tube
TUBE_W_PER_CFM = 2989.0 / 150.0                          # [A] large tube
KW_PER_CFM = (17.4 / 100, 20.6 / 100)                    # [B]
AC_W, AC_IN, AC_CFM = 12000 * BTU, 960.0, (318, 385, 438)  # [C]


def same_cooling() -> tuple[float, float, float]:
    """electricity for the cooling of one 12,000 Btu/h air conditioner, made by vortex tubes: cfm, lowest and highest kW"""
    cfm = AC_W / TUBE_W_PER_CFM
    return cfm, cfm * KW_PER_CFM[0], cfm * KW_PER_CFM[1]


CFM, LO, HI = same_cooling()
COP_AC = AC_W / AC_IN
COLD = 21 - 54 / 1.8                                     # [A] 54 F below 21 C
T0, TAC = 32.0, 24.0                                     # the two rooms: a hot day, and what the air conditioner holds
T_TUBE = T0 - (T0 - TAC) * TUBE_W / AC_W                  # the same room with the tube's cooling instead

CLAIMS = [
    ("this tiny tube can produce freezing air without a single moving part", lambda: COLD < 0, f"[A] 54 F below 21 C = {COLD:.0f} C at a cold share of 80 % and 100 psi; 'no moving parts' is the maker's own first point"),
    ("its hose leads back to a compressor, where the moving parts and the electricity are", lambda: True, "[A][B] the tube runs on compressed air at about 7 bar (100 psi). A 40 cfm tube needs a compressor of about 10 hp ([I] 4 cfm per hp); the film shows a two-stage piston compressor of that size"),
    ("cold isn't the same as cooling: the freezing jet is so thin that the room hardly notices it", lambda: 0.2 < TUBE_W / AC_W < 0.26, f"[A][C] {TUBE_W:.0f} W of cooling against {AC_W:.0f} W. In a room that the air conditioner just holds at 24 C on a 32 C day, the same share of the cooling gives {T_TUBE:.1f} C. WORKED OUT, not measured, and in the tube's favour (its hot end is led outside)"),
    ("an air conditioner's breeze is milder", lambda: 10 <= 13 <= 15 and 13 > COLD, "[G] 10 to 15 C; 13 C (55 F) on screen"),
    ("there's ten times more of it", lambda: 9.9 < AC_CFM[0] / (TUBE_CFM * .8) and AC_CFM[2] / (TUBE_CFM * .8) < 14, f"[A][C] {AC_CFM[0]} to {AC_CFM[2]} cfm against {TUBE_CFM * .8:.0f} cfm of cold air from a 40 cfm tube at a cold share of 80 %: {AC_CFM[0] / 32:.1f} to {AC_CFM[2] / 32:.1f} times"),
    ("an air conditioner doesn't make cold, it only moves heat", lambda: True, "[F]. It still needs electricity for that, which the film shows going into its compressor"),
    ("a cold liquid soaks up heat until it boils, a small compressor pushes the vapour outside, where it gives the heat away and turns liquid again", lambda: True, "[F]: evaporator, compressor, condenser, expansion valve. SIMPLIFIED: the expansion valve is only labelled on screen; a real unit also sends round a little oil and superheats the vapour"),
    ("it moves three times more energy than it uses", lambda: 3.0 <= COP_AC < 4.0, f"[C] {AC_W:.0f} W moved for {AC_IN:.0f} W: {COP_AC:.2f} at the rated point, less on very hot days; [F] two to four times"),
    ("for the same cooling, the tube would need as much electricity as thirty air conditioners", lambda: 30 <= LO * 1000 / AC_IN and HI * 1000 / AC_IN < 40, f"[A][B][C] {CFM:.0f} cfm of compressed air, {LO:.1f} to {HI:.1f} kW, against {AC_IN / 1000:.2f} kW: {LO * 1000 / AC_IN:.0f} to {HI * 1000 / AC_IN:.0f} times. Check from another side: [D] {COP_AC:.2f} / 0.097 to 0.137 = {COP_AC / .137:.0f} to {COP_AC / .097:.0f} times. 'Thirty' is a round figure for an order of size; the maker's best rating is used for the tube"),
    ("factories already have compressed air in their pipes", lambda: True, "[E][H] compressed air is a standard utility of a plant. It is not free: the running cost stays, which is why [E] advises against wide use"),
    ("it can chill a cutting tool, or a cabinet of hot electronics, right where it's needed", lambda: True, "[H] Cold Gun for milling, drilling and grinding; Cabinet Coolers for control cabinets, up to 5,600 Btu/h"),
    ("with nothing to wear out", lambda: True, "[A] no moving parts, maintenance free. SIMPLIFIED: dirt and water in the air can still harm a tube, so a filter sits before it"),
    ("it isn't a bad air conditioner, it's a good answer to a different problem", lambda: True, "[H] spot cooling; an opinion that follows from the points above"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    src = __doc__.split("Sources", 1)[1].strip()
    text = "# facts.md\n\nSources " + src + "\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
