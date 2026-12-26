# facts.md

Sources (checked 2026-12-26). The pages could not be opened from the cloud session, so [A] to [H] were read through search summaries,
not in full text; [S] is this film's own solved flow, measured by tools/measure.py (assets/ring_facts.json):
  [A]  Gharib, Rambod & Shariff, "A universal time scale for vortex ring formation", J. Fluid Mech. 360, 121 (1998): a piston pushes
       water out of a tube; up to a stroke of about 4 tube diameters all of it goes into one ring
  [B]  Studies of ring formation (arXiv 2009.05811; Phys. Rev. Fluids 2018): the sheared layer that leaves the edge rolls up
  [C]  Wikipedia, "Vortex ring" (closed ring; it moves itself; the comparison with a rolling wheel; smoke rings)
  [D]  Maxworthy, "The structure and stability of vortex rings", J. Fluid Mech. 51, 15 (1972); Dabiri & Gharib, "Fluid entrainment by
       isolated vortex rings", J. Fluid Mech. 511, 311 (2004): the ring takes in still water, grows and slows
  [E]  Archer, Thomas & Coleman, "Direct numerical simulation of vortex ring evolution from the laminar to the early turbulent
       regime", J. Fluid Mech. 598, 201 (2008): waves grow round the ring, then it breaks down
  [F]  Marten, Shariff, Psarakos & White, "Ring Bubbles of Dolphins", Scientific American, Aug 1996 (NASA NTRS 20020041256)
  [G]  Mount Etna's rings: Smithsonian Magazine and Live Science, April 2024 (B. Behncke, INGV: mostly water vapour)
  [H]  Pulvirenti, Scollo, Ferlito & Schwandner, "Dynamics of volcanic vortex rings", Scientific Reports 13 (2023): a fast puff of
       gas through a vent of regular shape; seen above Etna since 1724
  [S]  tools/ring2d.py (the push, the roll-up, the travelling ring; axisymmetric Navier-Stokes) and tools/ring3d.py (the breakup, full 3D)

| | Claim | Source / check |
|---|---|---|
| PASS | this ring is nothing but water, flying through more water | [A][S] dyed water in clear water; the dye only marks where the pushed water went |
| PASS | a round opening and one quick push send a pulse of water into a still tank | [A] a piston in a round tube is the standard way to make one; the film's stroke is 2.15 tube diameters, under the limit of about 4, so a single ring forms |
| PASS | in the middle the water races ahead, at the edge it scrapes past water that isn't moving | [B][S] just above the opening: 1.10 in the middle, 0.11 outside the edge. SIMPLIFIED: the water outside creeps a little; the arrows show that |
| PASS | the edge gets held back, curls over and rolls up, wrapping still water in with every turn | [B][S] a spiral of pushed and still water; early on 27 % of the water that travels with the ring was never in the tube |
| PASS | the opening is round, so it curls all the way around: two whirls are one spinning ring | [A][C] the two whirls of a cross-section are one closed loop |
| PASS | a drop dives through the hole, swings round the outside and comes back, while the ring glides forward | [C][S] a marked drop followed in the solved flow: 0.4 turns for every tube diameter the piston moved |
| PASS | the spin is the engine: the whirl on each side sweeps the other side along | [C] the ring moves by the flow its own spin makes; [S] 0.41 of the piston's speed. SIMPLIFIED: every piece of the ring pushes every other piece; the film shows two |
| PASS | the ring rolls through the water like a wheel, instead of scraping through, so it can travel a long way | [C] the comparison with a wheel: the turning water moves with the still water at the rim, so there is little rubbing. An analogy, and only 'little', not 'none' |
| PASS | with every turn it swallows more still water, so it grows and slows down | [D][S] from moment 6 to 22 the water that travels along grows by 22 %, its share from the tube falls from 73 to 61 %, and the speed falls by 18 % |
| PASS | it starts to wobble, and finally unravels | [E][S] waves grow round the ring until it breaks up. SIMPLIFIED: this happens to thin or fast rings; a slow one just fades. The film's ring is given a small unevenness, and the breakup is computed at a somewhat higher speed |
| PASS | put air in that spin and you get a bubble ring | [F] air sits in the core because the pressure is lowest there; the ring gets wider and thinner as it rises |
| PASS | put smoke in it and you get a smoke ring | [C] air moving through air, with smoke as the dye |
| PASS | Mount Etna even blows them into the sky | [G][H] rings of steam and gas from a round vent, recorded since 1724, many in April 2024. The mountain is real relief data; the vent is modelled and the rings are drawn larger than life |
| PASS | nothing solid ever held it together, only water that kept on turning | [C][S] the spin outlives the push: it loses only 9 % from moment 6 to 22 |
