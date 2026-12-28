# Harmonic Drive · fact check

| Check | Claim | Evidence |
|---|---|---|
| PASS | This gear bends to make robots move with incredible precision. | [A, B] Reduction allows fine commanded steps. Actual precision also depends on sensing, load, stiffness and control. |
| PASS | A harmonic drive fits in a robot arm joint. | [A] Strain wave gearing is the general name. |
| PASS | A thin metal cup has teeth on the outside. The rigid ring stays put. | [A–C] One common mounting, with the cup as output. |
| PASS | A motor turns an oval inside the cup and bends its rim. | [A, B] The oval is the wave generator, including a thin bearing. |
| PASS | Teeth mesh on opposite sides and the two contact zones travel with the oval. | [B, C] Each zone spans a group of teeth. |
| PASS | This cup has 200 teeth and the ring has 202. | [B] A worked example, not a universal tooth count. |
| PASS | One input turn moves the cup two teeth in the opposite direction. | [B, C] In the rotating frame, 202 ring pitches pass 200 cup pitches per relative cup turn. Net movement is −2 cup pitches (−3.6°) per input turn. |
| PASS | It takes 100 motor turns for one output turn. A small motor step makes a much smaller joint step. | [B, C] 200 divided by the two-tooth difference gives 100 to 1 in the ideal fixed-ring arrangement. |

## Sources read

- [A] [Harvard Edge · Body, speaker notes on strain wave gearing](https://github.com/harvard-edge/cs249r_book/blob/077b37d65977b0cb1d9078d753ebc880b5d2c30c/slides/vol4/02_body/02_body.tex)
- [B] [Robot Hardware 03-1 · Harmonic Drive Reducers, structure and transmission error](https://github.com/dokkev/dokkev.github.io/blob/de123fa7f13d53697e723a40d40e807f0e857b86/content/blog/hardware/en/2025-12-04-hardware-03-01.md)
- [C] [Actuator Kinematics and Gear Math · §3, reduction and deflection](https://github.com/jagathsrujan/3d-printed-actuators/blob/main/docs/actuator_math.md)

## Simplifications

The coloured finishes distinguish parts. The bend is enlarged and labelled. Tooth flanks and bearing motion are schematic. Contact colour and the witness mark are tracking aids. The robot is illustrative. Elastic deflection, friction and controller errors are omitted.

**ALL PASS**
