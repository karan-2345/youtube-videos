# Thermoacoustic refrigeration

| Check | Claim | Evidence |
|---|---|---|
| PASS | A powered loudspeaker can drive a refrigerator. | [A,C,E] The speaker diaphragm and attached coil move. A strong tuned drive and a stack are essential to this design. |
| PASS | A fast squeeze warms air. Expansion cools it. The swings alone do not pump heat. | [A,B] Near-adiabatic ideal gas away from the walls. The return to the initial pressure reverses the first temperature change. |
| PASS | Reflections reinforce one tone and produce a standing pattern. | [B,E] Ideal rigid-ended half wave. Pressure swings most near either end, motion most near the middle. A real driver replenishes losses. |
| PASS | This stack sits between the center and the sealed end. | [A, Fig. 2.2] This side of the tube gives the depicted rightward hot stroke. The device can also be mounted upright. |
| PASS | A parcel beats the local wall temperature in opposite directions on its two strokes. | [A,C,D] Four slowed stages under a subcritical gradient. Real heat exchange is continuous, with a thermal lag. The gaps give air time to exchange some heat. |
| PASS | Many short strokes relay heat from cold to hot. | [C] The air at each location returns. Neighbors pick up heat via the same patch of wall. The moving arrows show heat, not long-distance bulk flow. |
| PASS | The cold exchanger takes heat from the compartment. The other rejects it plus input work. | [A,C] Illustrative energy balance at steady state. The heat sink must be able to shed heat. |
| PASS | Ordinary air can be the working gas. There are losses, including friction. | [A, §§2.4–2.5.1, B] Air has a positive adiabatic temperature response and nonzero viscosity. Viscous dissipation in the channels and driver losses cost input power. Some real devices use compressed noble gases. |

## How to read the animation

Motion, temperature swings, channel spacing and stack size are enlarged. The buildup is accelerated, the acoustic cycle slowed, and the pressure curve represents pressure along the tube. The two indicators show a trend, not calibrated values. The acoustic demonstration tone is at a comfortable level. The drawing is not a construction plan.

## Scope of the checks

The temperature response is for ideal dry air. For the four-stage illustration the pressure swings by one percent either side of its mean, with two sites 0.4 K apart. Those are test inputs only. The check also increases the temperature difference until the model stops pumping heat uphill. Laboratory instruments would resolve continuous changes and losses. No predicted capacity or electrical efficiency is assigned to this apparatus.

After exporting the timeline, `node tools/cyclecheck.mjs` checks the actual pressure line, tracer columns, contact sites, arrow endpoints, return stroke, gauges and exchanger directions at their spoken cues.

## Research

[A] M. E. H. Tijani, [Loudspeaker-driven thermo-acoustic refrigeration](https://doi.org/10.6100/IR547542), TU Eindhoven doctoral thesis, 2001. See Figs. 1.4, 1.6, 2.2–2.3, §2.5.1 and chs. 3 and 5 for phasing, heat exchangers, losses and electrical drive.

[B] G. W. Swift, [Thermoacoustic engines and refrigerators, a short course](https://www.osti.gov/servlets/purl/756947), Los Alamos, 1999. See ch. 2, especially Fig. 2.5 and the discussion following Eq. 2.24 on temperature in a half-wave resonator.

[C] S. L. Garrett and T. J. Hofler, [Thermoacoustic Refrigeration](https://ntrs.nasa.gov/search?q=N92-22720), Naval Postgraduate School, NASA N92-22720, pp. 400–401. The four-part idealization in Fig. 2, neighboring parcels and the extra energy rejected at the hot exchanger.

[D] T. Jin et al., [Thermoacoustic prime movers and refrigerators](https://doi.org/10.1016/j.energy.2015.09.005), Energy 93 (2015), 828–853. §§2.1.1 and 3.2.1, including the reversal of heat exchange in refrigeration below the critical gradient.

[E] [Half-wave lab apparatus, stack designs and raw measurements](https://github.com/benharmonics/Thermoacoustics/tree/39643cbc9420d24d4c44d5bb2a0bfcfd9685cc12). Supplementary bench example only. Its clear resonator and stack geometry inform the illustration. No performance claim about our model.

I consulted the papers themselves via the [archived technical collection](https://github.com/MattLYT/thermoacoustic-technical-materials/tree/0ed19c74c055d0106e8bbe86858bf418f9338bf7) and checked the lab description, cycle diagram and data separately. The checks below test the simplified model and the sign of the measured temperature difference. They cannot establish the performance of a particular machine.
