"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2027-01-02). The network of the cloud session allows only package hosts, so the pages themselves could not be opened: every source
was read through search summaries of it, not in full text. The user's own pictures (the paper's figure 1, AFP's graphic "Source: Nature") were seen directly.
  [A]  H. Xu, Y. He, K. Strobel, C. Gilmore, S. Kelley, C. Hennick, T. Sebastian, M. Woolston, D. Perreault, S. Barrett, "Flight of an aeroplane with
       solid-state propulsion", Nature 563, 532-535 (2018), doi 10.1038/s41586-018-0707-9: abstract (five-metre wingspan, flown ten times, steady-level
       flight, batteries on board), extended data (40.3 kV held in flight), and its figure 1: 160-225 V Li-Po packs, a full-bridge series-parallel
       resonant inverter, a 1:15 transformer, a six-stage full-wave Cockcroft-Walton multiplier, and the shape of the aeroplane with a 1 m scale bar
  [B]  MIT News, 21 Nov 2018, "MIT engineers fly first-ever plane with no moving parts" (also EurekAlert, nanowerk, WEF): "the first-ever sustained flight of a
       plane with no moving parts in the propulsion system"; about 5 pounds, 5 m wingspan; flown across the gym of the duPont Athletic Center, 60 m, ten times
  [C]  Scientific American / Physics World, Nov 2018: front electrodes at +20,000 V, back ones at -20,000 V; nitrogen molecules near the front wire lose an
       electron; Barrett: "On each collision it transfers energies to those molecules, and creates a wind of neutral air"
  [D]  AFP graphic (source: Nature), seen: wingspan 5 m, weight 2.5 kg, flew 55 m at 4.8 m/s. Boston Globe quotes the paper: 55 m and 12 s.
       Natureasia's summary: 2.45 kg, a supply of about 500 W, a 60 m hall
  [E]  Nature Electronics 2018, s41928-018-0184-z: overall efficiency around 2.56 %, thrust-to-power 5 N/kW
  [F]  Smithsonian Air & Space: Barrett puts the lift-to-drag ratio at about 10
  [G]  Forbes, 30 Nov 2018: about 2.6 % of the electricity became propulsion; thrust density some 300 times smaller than an airliner's. Barrett: thrust density
       is the main problem. N. Gomez-Vega, MIT thesis 2023: about 3 % overall, an order of magnitude below conventional propulsion
  [H]  Corona discharge (Wikipedia and arXiv 1306.6578, 2002.11662): free electrons in the strong field near a positive wire gain enough energy to knock
       electrons out of molecules, an avalanche towards the wire; positive ions are driven away from it; ionisation where the field passes about 3 MV/m;
       the ions drift far faster than the air; momentum passes to the neutral air by collisions in the drift region
  [I]  Ion mobility in air at 1 atm: 1.6 to 2.5 cm2/Vs (N2+, O2+; Positive-Ion Mobilities in Dry Air, 1968; IEEJ 121-11: 1.95)
  [J]  A full 12 oz can of soda: 368 to 401 g (several pages); a diet one about 370 g with the can
"""

from __future__ import annotations

G0 = 9.81
MASS, V = 2.45, 4.8                                       # kg, m/s  [D]
THRUST = {"5 N/kW x 500 W": 5 * .5, "5 N/kW x 600 W": 5 * .6, "2.56 % of 600 W at 4.8 m/s": .0256 * 600 / V, "weight / (lift to drag 10)": MASS * G0 / 10}
CAN = (.360 * G0, .401 * G0)                              # N  [J]
GAP, U = .07, 40e3                                        # m (taken from the picture's scale: 5 to 10 cm), V
MU = 1.95e-4                                              # m2/Vs [I]
DRIFT = MU * U / GAP                                      # m/s
E_CH, M_N2 = 1.602e-19, 4.65e-26
NU = E_CH / (M_N2 * MU)                                   # momentum-transfer collisions a second, from the mobility
HITS = NU * GAP / DRIFT
ION_N = 500 / U / (3.0 * .5) / (E_CH * DRIFT)             # ions a cubic metre: 500 W at 40 kV through about 3 m x 0.5 m of electrodes
SHARE = ION_N / 2.5e25

CLAIMS = [
    ("this plane can fly without a propeller or a conventional jet engine", lambda: True, "[A][B] 'no moving parts in the propulsion system'. It does have moving control surfaces, so the film never says 'no moving parts' of the whole plane"),
    ("spinning blades normally throw air backwards, and that pushes the plane forwards", lambda: True, "Newton's third law; the blades of a propeller or of a jet engine's fan and compressor. Rockets and gliders are the exceptions, hence 'normally'"),
    ("electricity pulls on anything with a charge", lambda: True, "the force on a charge in an electric field (it pulls or pushes, by the sign)"),
    ("air has no charge", lambda: SHARE < 1e-9, f"its molecules are neutral; even between the electrodes only about 1 in {1 / SHARE:.0e} is charged"),
    ("engineers at MIT put 40,000 volts between a thin wire and a wider strip", lambda: 20e3 + 20e3 == U, "[A] 40.3 kV held in flight; [C] +20,000 V on the wire in front, -20,000 V on the strip behind (a small aerofoil covered in metal)"),
    ("the strong field at the wire slams electrons into air molecules, which knocks out more and leaves positive ions behind", lambda: True, "[H] electron avalanche in a positive corona. SIMPLIFIED: the first ions (N2+, O2+) turn into other ions within microseconds; the film only shows a molecule that has lost an electron"),
    ("the strip is negative, so it pulls them across", lambda: DRIFT > 50, f"[C][I] drift of about {DRIFT:.0f} m/s across the gap, far faster than the wind itself (a few m/s)"),
    ("each one bumps into air molecules millions of times", lambda: 2e6 < HITS < 1e8, f"WORKED OUT from the mobility [I]: {NU:.0e} collisions a second for {GAP / DRIFT * 1000:.1f} ms = {HITS:.0e}; with a gas-kinetic rate of 5e9 a second it is still {5e9 * GAP / DRIFT:.0e}"),
    ("until all that air flows backwards: this is ionic wind", lambda: True, "[C] 'creates a wind of neutral air'; [H]. The whole stream between the electrodes moves, not every molecule: on screen they keep their random motion and drift"),
    ("and it pushes the plane forwards", lambda: True, "the electrodes feel the opposite of the push that the air gets"),
    ("it pushes no harder than a can of soda weighs", lambda: max(THRUST.values()) < CAN[0], "[D][E][F][J] WORKED OUT three ways: " + ", ".join(f"{k} = {v:.1f} N" for k, v in THRUST.items()) + f"; a full can weighs {CAN[0]:.1f} to {CAN[1]:.1f} N"),
    ("the wings do the lifting", lambda: max(THRUST.values()) < MASS * G0 / 6, f"[A] a fixed-wing aeroplane: it weighs {MASS * G0:.0f} N, seven to ten times its thrust"),
    ("rows of electrodes hang below", lambda: True, "[A] figure 1, seen: four rows, two sets one behind the other, under the middle of the wing"),
    ("the nose holds only batteries and a converter that turns 200 volts into 40,000", lambda: 160 <= 200 <= 225, "[A] figure 1, seen: 160-225 V Li-Po packs; inverter, 1:15 transformer, six-stage multiplier. 'Only' leaves out the radio and the servos of the controls. The layout inside the pod is OURS, its real one isn't known to us"),
    ("in 2018, it flew level for almost 60 metres, ten times", lambda: 50 < 55 < 60, "[A] ten flights, steady-level flight; [D] 55 m, [B] 60 m (the length of the hall; the first metres were on the launcher, which explains the two figures). Launched by a bungee"),
    ("it would need far more thrust and efficiency to carry people", lambda: True, "[E][G] 2.6 % overall, thrust for its size some 300 times smaller than an airliner's; Barrett himself speaks of quiet drones first"),
    ("it did prove one thing: this plane can fly without a propeller or a conventional jet engine", lambda: True, "[A][B] the first sustained flight of this kind by an aeroplane that carries its own power supply"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    src = "\n".join(l for l in (__doc__ or "").splitlines()[2:])
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n\n" + src + "\n"
    return text, ok and bool(CLAIMS)
