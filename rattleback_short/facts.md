# Facts

Sources (checked 2026-12-27). The pages themselves could not be opened from the cloud session (arxiv.org, wikipedia.org and the university sites are
not on its network list), so every source below was read through search summaries of it, not in full text:
  [A]  Kondo, Nakanishi, "Rattleback dynamics and its reversal time of rotation", arXiv 1704.06717 (2017)
  [B]  Bondi, "The rigid body dynamics of unidirectional spin", Proc. R. Soc. Lond. A 405, 265-274 (1986), as described by Franti, arXiv 1202.6506, and
       by D. Darling's encyclopedia ("celt")
  [C]  Garcia, Hubbard, "Spin reversal of the rattleback: theory and experiment" (1988), as described in [A] and arXiv 1202.6506
  [D]  Wikipedia, "Rattleback"
  [E]  University demonstrations: North Carolina State ("press down, quickly release and it will spin counter clockwise"), Iowa 1M40.90 ("it will also turn
       in a counter-clockwise direction if you just start it rocking by tapping one end"), Wisconsin, Saint Mary's, Clarkson
  [F]  This film's own rigid-body simulation (tools/rattle.py; assets/sim; run "python3 tools/rattle.py check")

| Claim | Check | Source and numbers |
|---|---|---|
| this stone can reverse its own spin | PASS | [A][B][D]; [F] spun clockwise at 6.5 rad/s it stands still after 1.82 s and then turns anticlockwise. Nothing in the simulation tells it to |
| it only does this when spun in one direction | PASS | [D] most rattlebacks reverse only from their 'strong' direction, because friction stops them before the weak reversal can build up; [E]; [F] spun the other way it just slows down. SIMPLIFIED: some rattlebacks reverse from both directions, one of them weakly |
| which way it prefers depends on the stone | PASS | [A] the sign of the skew angle sets it; [F] the mirror-image stone reverses from the opposite spin ('check'). In the film: anticlockwise, seen from above. Not said in the narration; in upload.md |
| the curved base is twisted slightly out of line with the weight | PASS | [A] 'the principal axes of inertia should be misaligned to the principal directions of curvature', and the angle is small in typical ones; [B] the same; [F] here 5.3 degrees, integrated from the solid's own shape, and drawn at its true size. The same stone with an untwisted base does not reverse ('check') |
| friction at the contact point nudges it | PASS | [B] friction at the contact gives a torque that would average to nothing if the axes lined up; with the twist it does not; [F] the arrow is the simulated friction force (direction and size, very large ones drawn a little shorter) |
| the stone starts to rock, and the rocking grows | PASS | [A][D] an instability of the pitching motion; [F] the energy of rocking grows 387-fold until the stop |
| it takes energy from the spin until the spin runs out | PASS | [E] Wisconsin: rotation turns into an up-and-down rocking; [F] at the stop 61 % of the starting energy is rocking, the rest has gone into friction |
| the same twist turns the rocking into spin, the other way | PASS | [A][E]; [F] the new spin holds at most 38 % of the starting energy |
| no energy is made | PASS | [F] the two bars together only ever shrink. The narration never says that energy or angular momentum of the stone alone is kept: the slab pushes back on it (friction and the shifting support), and that outside torque is what turns it round |
| this is called a rattleback | PASS | [D] also celt or wobblestone |
| even a gentle rocking motion can make it spin | PASS | [E] tapping or pressing one end starts it turning in its preferred direction; [F] a 9 g copper bead falling 11 cm rocks it by about 5 degrees and it reaches 1.8 rad/s |

**ALL PASS**
