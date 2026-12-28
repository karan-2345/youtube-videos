"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-28). The pages themselves could not be opened from the cloud session (the network allows only
package hosts), so every source below was read through search summaries of it, not in full text:
  [A]  EXAIR (maker of vortex tubes), blog.exair.com, tags "cold air chiller" and "mist free cooling": at 100 psig and a cold share of
       80 %, the cold stream is 54 F below and the hot stream 191 F above the inlet; at a cold share of 20 %, -123 F and +26 F
  [B]  Vortec (maker), "Vortex tubes": air spinning at up to 1,000,000 rpm; no moving parts; no electricity or refrigerant at the tube
  [C]  Harvard Natural Sciences Lecture Demonstrations, "Hilsch vortex tube": one end hot, the other cold, from compressed air
  [D]  Study of counter-flow and uni-flow tubes, International Journal of Refrigeration 2020 (S0140700720304746): shear work passed
       from the inner to the outer layers is the major cause of the energy separation; Aljuwayhel, Nellis, Klein 2005 and Behera 2008 agree
  [E]  Hu et al. 2020, Thermal Science and Engineering Progress (review): friction, pressure gradient and acoustic streaming have all been
       proposed, and the understanding is "still far from complete"; Xue, thesis, University of Adelaide: no well-accepted explanation
  [F]  G. Ranque, J. Phys. Radium 1933, and US patent 1,952,281 (filed 1932); R. Hilsch, Rev. Sci. Instrum. 18, 108 (1947)
  [G]  This film's own simulation (tools/vt2d.py): compressible, swirling, axially symmetric flow with an eddy viscosity, tube ten radii
       long. Final values: cold share 0.762, cold stream -19.2 K, hot stream +64.0 K, energy in against out 1.0020
"""

from __future__ import annotations

T_IN_C = 21.0
COLD_F, HOT_F, SHARE = -54.0, 191.0, 0.80          # [A]
cold_c, hot_c = T_IN_C + COLD_F / 1.8, T_IN_C + HOT_F / 1.8
mixed_c = T_IN_C + (SHARE * COLD_F + (1 - SHARE) * HOT_F) / 1.8
SIM = {"share": 0.762, "cold": -19.2, "hot": 64.0, "balance": 1.0020}          # [G]
SIM_LESS, SIM_MORE = (-16.3, 52.3), (-22.2, 73.6)   # [G] the same tube with half the friction, and with two thirds more
P_WALL, P_MID = 3.0, 1.47                            # [G] pressure in the whirl, in units of the air outside
K_FILM, OM = 7.0, 1.0                                # the film's clock: flow time units per second; turning rate near the wall
turns_on_screen = K_FILM * OM / 6.2832               # turns a second as shown

CLAIMS = [
    ("the same air produces both heat and cold; room-temperature air goes in, freezing air comes out at one end and hot air at the other", lambda: True, "[A][B][C]; [G] one inlet, one cold and one hot stream"),
    ("it comes out freezing", lambda: round(cold_c) == -9 and cold_c < 0, f"[A] 54 F below 21 C = {cold_c:.1f} C ({cold_c * 1.8 + 32:.0f} F)"),
    ("hotter than boiling water at the other", lambda: round(hot_c) == 127 and hot_c > 100, f"[A] 191 F above 21 C = {hot_c:.1f} C ({hot_c * 1.8 + 32:.0f} F). True of a tube set for about 80 % cold air at 7 bar (100 psi); other settings give a cooler hot end"),
    ("no heater, no coolant, no moving parts", lambda: True, "[A][B]. A compressor, somewhere else, does the work and needs power: said in upload.md. The valve cone is set by hand and stands still in use"),
    ("compressed air is fired in from the side, so it whirls along the wall", lambda: True, "[A][B] tangential nozzles; [G] six slots"),
    ("at up to a million turns a minute", lambda: turns_on_screen * 60 * 10_000 < 1_000_000, f"[B] 'up to 1,000,000 rpm', a maker's figure for small tubes. The film shows {turns_on_screen:.1f} turns a second, so it is slowed down {1e6 / 60 / turns_on_screen:,.0f} times ('more than 10,000 times' on screen)"),
    ("a cone lets only the outer air escape, while the rest is forced back through the middle", lambda: True, "[A] the control valve; [G] the air near the wall leaves round the cone, the inner air turns back"),
    ("one whirl runs inside another", lambda: True, "[A][D]; both turn the same way round, which the film shows"),
    ("spinning squeezes the air against the wall", lambda: P_WALL > 1.5 * P_MID, f"[G] {P_WALL} times the outside pressure at the wall, {P_MID} in the middle"),
    ("when some of it slips into the middle, it expands, and that makes it cold", lambda: 294 * ((P_MID / P_WALL) ** (0.4 / 1.4) - 1) < -40, f"a gas that expands without taking up heat cools: here by about {-294 * ((P_MID / P_WALL) ** (0.4 / 1.4) - 1):.0f} K"),
    ("air moving inwards also spins faster, like water round a drain, and once it slowed down it would be just as warm as before", lambda: True,
     "conservation of angular momentum and of total temperature: without friction or heat flow the energy per kilogram (heat, pressure work and motion) stays the same, so stopping the air brings the starting temperature back"),
    ("the fast middle rubs against the air around it and drags it along, which passes its energy outwards", lambda: SIM_MORE[1] - SIM_MORE[0] > SIM["hot"] - SIM["cold"] > SIM_LESS[1] - SIM_LESS[0],
     f"[D] shear work from the inner to the outer layers; [G] the more friction, the larger the gap: {SIM_LESS[1] - SIM_LESS[0]:.0f}, {SIM['hot'] - SIM['cold']:.0f} and {SIM_MORE[1] - SIM_MORE[0]:.0f} K. 'Faster' means turns per second: the middle takes less time for a turn. SIMPLIFIED: six clean layers, difference in speed exaggerated on screen (labelled)"),
    ("the middle comes out cold and the outside comes out hot", lambda: SIM["cold"] < -10 and SIM["hot"] > 30 and abs(SIM["balance"] - 1) < .005, f"[A][G] simulated: {SIM['cold']} K and +{SIM['hot']} K, energy in against out {SIM['balance']}. The numbers on screen are the maker's, not the simulation's"),
    ("nothing was created; mixed again, almost back at room temperature", lambda: 16 < mixed_c < 20, f"[A] 0.8 x (-54) + 0.2 x 191 = {SHARE * COLD_F + (1 - SHARE) * HOT_F:.0f} F, so {mixed_c:.1f} C. The missing few degrees are the ordinary cooling of a real gas that expands (Joule-Thomson)"),
    ("physicists still argue about the details", lambda: True, "[E]; friction, pressure and sound waves are the three named on screen"),
    ("nothing moving that could wear out; it already cools cutting tools in factories", lambda: True, "[A][B] cold air guns for milling, drilling and grinding. SIMPLIFIED: no moving part; dirt can still harm a tube. It is far less efficient than a refrigerator: said in upload.md"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n" + __doc__.split("python3 build.py facts -> facts.md")[1].strip() + "\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text + ("\nALL PASS\n" if ok and CLAIMS else "\nSOMETHING FAILS\n"), ok and bool(CLAIMS)
