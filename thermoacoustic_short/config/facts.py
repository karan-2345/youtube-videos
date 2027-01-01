"""Research ledger and checks on the signs and scales in the animation."""
from math import pi, sin, cos, isclose, sqrt
from statistics import mean

SOURCES = """
[A] M. E. H. Tijani, [Loudspeaker-driven thermo-acoustic refrigeration](https://doi.org/10.6100/IR547542), TU Eindhoven doctoral thesis, 2001. See Figs. 1.4, 1.6, 2.2–2.3, §2.5.1 and chs. 3 and 5 for phasing, heat exchangers, losses and electrical drive.

[B] G. W. Swift, [Thermoacoustic engines and refrigerators, a short course](https://www.osti.gov/servlets/purl/756947), Los Alamos, 1999. See ch. 2, especially Fig. 2.5 and the discussion following Eq. 2.24 on temperature in a half-wave resonator.

[C] S. L. Garrett and T. J. Hofler, [Thermoacoustic Refrigeration](https://ntrs.nasa.gov/search?q=N92-22720), Naval Postgraduate School, NASA N92-22720, pp. 400–401. The four-part idealization in Fig. 2, neighboring parcels and the extra energy rejected at the hot exchanger.

[D] T. Jin et al., [Thermoacoustic prime movers and refrigerators](https://doi.org/10.1016/j.energy.2015.09.005), Energy 93 (2015), 828–853. §§2.1.1 and 3.2.1, including the reversal of heat exchange in refrigeration below the critical gradient.

[E] [Half-wave lab apparatus, stack designs and raw measurements](https://github.com/benharmonics/Thermoacoustics/tree/39643cbc9420d24d4c44d5bb2a0bfcfd9685cc12). Supplementary bench example only. Its clear resonator and stack geometry inform the illustration. No performance claim about our model.

I consulted the papers themselves via the [archived technical collection](https://github.com/MattLYT/thermoacoustic-technical-materials/tree/0ed19c74c055d0106e8bbe86858bf418f9338bf7) and checked the lab description, cycle diagram and data separately. The checks below test the simplified model and the sign of the measured temperature difference. They cannot establish the performance of a particular machine.
"""
def temperature(p):
    return 293.15*p**(2/7)

def superposition(u,t):
    return .5*(cos(pi*u-t)+cos(pi*u+t))

def mode():
    return all(isclose(superposition(u,t),cos(pi*u)*cos(t),abs_tol=1e-8)
               for u in (0,.25,.5,.75,1) for t in (0,.4,1.4,2.7,3.1))

def direction():
    # x increases toward the sealed end. Displacement -sin(kx)cos(wt)
    # produces positive pressure at x > L/2 on the stroke toward the end.
    return all(-sin(pi*u)*cos(pi)>0 and superposition(u,pi)>0 for u in (.65,.74,.83))

def cycle(left=293., right=293.4):
    # An illustrative cycle per kg of dry air. [A, Fig. 2.3]
    # Fast isentropic strokes separated by two ideal isobaric contacts.
    cp = 1005.
    ratio = temperature(1.01)/temperature(.99)
    hot, cold = left*ratio, right/ratio
    take, give = cp*(left-cold), cp*(hot-right)
    # Net work on a mass of gas from the four separate integrals of -p dV.
    cv = cp/1.4
    gas_constant = cp-cv
    work = cv*((hot-left)+(cold-right)) - gas_constant*((right-hot)+(left-cold))
    return take, give, work

def relay():
    # Each hot contact is its neighbor's cold contact. A closed tour by
    # any one parcel has zero travel but positive heat pickup and release.
    sites = [293.+.4*j for j in range(8)]
    for a,b in zip(sites,sites[1:]):
        cold,hot,work = cycle(a,b)
        if not (hot>cold>0 and work>0 and isclose(hot,cold+work)):return False
    return True

def boundary_layers():
    # Room-air approximations, 165 Hz. Compare diffusive lengths with
    # the radius of the resonator tube in the air demonstration in [A].
    thermal = sqrt(2.18e-5/(pi*165))
    viscous = sqrt(1.51e-5/(pi*165))
    return 0<viscous<thermal<.021/50

take,give,work=cycle()

# First five parallel-plate rows of data/stack_shape.csv in [E], deg F.
runs = [(68.7,85.3),(67.6,88.9),(68.7,88.0),(66.0,86.0),(67.5,87.5)]
CLAIMS = [
  ("A powered loudspeaker can drive a refrigerator.", all(c<h for c,h in runs) and mean(h-c for c,h in runs)>0,
   "[A,C,E] The speaker diaphragm and attached coil move. A strong tuned drive and a stack are essential to this design."),
  ("A fast squeeze warms air. Expansion cools it. The swings alone do not pump heat.",
   temperature(1.01)>temperature(1)>temperature(.99) and isclose(temperature(1.01)*(1/1.01)**(2/7),293.15),
   "[A,B] Near-adiabatic ideal gas away from the walls. The return to the initial pressure reverses the first temperature change."),
  ("Reflections reinforce one tone and produce a standing pattern.",
   mode() and abs(superposition(.5,0))<1e-8 and abs(sin(pi))<1e-8,
   "[B,E] Ideal rigid-ended half wave. Pressure swings most near either end, motion most near the middle. A real driver replenishes losses."),
  ("This stack sits between the center and the sealed end.", direction(),
   "[A, Fig. 2.2] This side of the tube gives the depicted rightward hot stroke. The device can also be mounted upright."),
  ("A parcel beats the local wall temperature in opposite directions on its two strokes.", take>0 and give>0 and cycle(293,296)[0]<0,
   "[A,C,D] Four slowed stages under a subcritical gradient. Real heat exchange is continuous, with a thermal lag. The gaps give air time to exchange some heat."),
  ("Many short strokes relay heat from cold to hot.", relay(),
   "[C] The air at each location returns. Neighbors pick up heat via the same patch of wall. The moving arrows show heat, not long-distance bulk flow."),
  ("The cold exchanger takes heat from the compartment. The other rejects it plus input work.",
   work>0 and isclose(give,take+work), "[A,C] Illustrative energy balance at steady state. The heat sink must be able to shed heat."),
  ("Ordinary air can be the working gas. There are losses, including friction.", boundary_layers(),
   "[A, §§2.4–2.5.1, B] Air has a positive adiabatic temperature response and nonzero viscosity. Viscous dissipation in the channels and driver losses cost input power. Some real devices use compressed noble gases.")
]

def report():
    lines = ["# Thermoacoustic refrigeration", "", "| Check | Claim | Evidence |","|---|---|---|"]
    for claim,ok,evidence in CLAIMS:
        lines.append(f"| {'PASS' if ok else 'FAIL'} | {claim} | {evidence} |")
    lines += ["","## How to read the animation","",
              "Motion, temperature swings, channel spacing and stack size are enlarged. The buildup is accelerated, the acoustic cycle slowed, and the pressure curve represents pressure along the tube. The two indicators show a trend, not calibrated values. The acoustic demonstration tone is at a comfortable level. The drawing is not a construction plan.",
              "", "## Scope of the checks", "",
              "The temperature response is for ideal dry air. For the four-stage illustration the pressure swings by one percent either side of its mean, with two sites 0.4 K apart. Those are test inputs only. The check also increases the temperature difference until the model stops pumping heat uphill. Laboratory instruments would resolve continuous changes and losses. No predicted capacity or electrical efficiency is assigned to this apparatus.",
              "",
              "After exporting the timeline, `node tools/cyclecheck.mjs` checks the actual pressure line, tracer columns, contact sites, arrow endpoints, return stroke, gauges and exchanger directions at their spoken cues.",
              "", "## Research", SOURCES]
    return "\n".join(lines), all(x[1] for x in CLAIMS)
