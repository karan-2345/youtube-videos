# facts.md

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

| | Claim | Source / check |
|---|---|---|
| PASS | the same air produces both heat and cold; room-temperature air goes in, freezing air comes out at one end and hot air at the other | [A][B][C]; [G] one inlet, one cold and one hot stream |
| PASS | it comes out freezing | [A] 54 F below 21 C = -9.0 C (16 F) |
| PASS | hotter than boiling water at the other | [A] 191 F above 21 C = 127.1 C (261 F). True of a tube set for about 80 % cold air at 7 bar (100 psi); other settings give a cooler hot end |
| PASS | no heater, no coolant, no moving parts | [A][B]. A compressor, somewhere else, does the work and needs power: said in upload.md. The valve cone is set by hand and stands still in use |
| PASS | compressed air is fired in from the side, so it whirls along the wall | [A][B] tangential nozzles; [G] six slots |
| PASS | at up to a million turns a minute | [B] 'up to 1,000,000 rpm', a maker's figure for small tubes. The film shows 1.1 turns a second, so it is slowed down 14,960 times ('more than 10,000 times' on screen) |
| PASS | a cone lets only the outer air escape, while the rest is forced back through the middle | [A] the control valve; [G] the air near the wall leaves round the cone, the inner air turns back |
| PASS | one whirl runs inside another | [A][D]; both turn the same way round, which the film shows |
| PASS | spinning squeezes the air against the wall | [G] 3.0 times the outside pressure at the wall, 1.47 in the middle |
| PASS | when some of it slips into the middle, it expands, and that makes it cold | a gas that expands without taking up heat cools: here by about 54 K |
| PASS | air moving inwards also spins faster, like water round a drain, and once it slowed down it would be just as warm as before | conservation of angular momentum and of total temperature: without friction or heat flow the energy per kilogram (heat, pressure work and motion) stays the same, so stopping the air brings the starting temperature back |
| PASS | the fast middle rubs against the air around it and drags it along, which passes its energy outwards | [D] shear work from the inner to the outer layers; [G] the more friction, the larger the gap: 69, 83 and 96 K. 'Faster' means turns per second: the middle takes less time for a turn. SIMPLIFIED: six clean layers, difference in speed exaggerated on screen (labelled) |
| PASS | the middle comes out cold and the outside comes out hot | [A][G] simulated: -19.2 K and +64.0 K, energy in against out 1.002. The numbers on screen are the maker's, not the simulation's |
| PASS | nothing was created; mixed again, almost back at room temperature | [A] 0.8 x (-54) + 0.2 x 191 = -5 F, so 18.2 C. The missing few degrees are the ordinary cooling of a real gas that expands (Joule-Thomson) |
| PASS | physicists still argue about the details | [E]; friction, pressure and sound waves are the three named on screen |
| PASS | nothing moving that could wear out; it already cools cutting tools in factories | [A][B] cold air guns for milling, drilling and grinding. SIMPLIFIED: no moving part; dirt can still harm a tube. It is far less efficient than a refrigerator: said in upload.md |

ALL PASS
