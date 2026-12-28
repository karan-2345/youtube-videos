# Facts

Sources (checked 2026-12-28). The pages themselves could not be opened from the cloud session (arxiv.org, wikipedia.org and the university sites are
not on its network list), so every source below was read through search summaries of it, not in full text:
  [A]  Kondo, Nakanishi, "Rattleback dynamics and its reversal time of rotation", arXiv 1704.06717 (2017)
  [B]  Bondi, "The rigid body dynamics of unidirectional spin", Proc. R. Soc. Lond. A 405, 265-274 (1986), as described by Franti, arXiv 1202.6506, and
       by D. Darling's encyclopedia ("celt")
  [C]  Garcia, Hubbard, "Spin reversal of the rattleback: theory and experiment" (1988), as described in [A] and arXiv 1202.6506
  [D]  Wikipedia, "Rattleback"
  [E]  University demonstrations: North Carolina State ("press down, quickly release and it will spin counter clockwise"), Iowa 1M40.90 ("it will also turn
       in a counter-clockwise direction if you just start it rocking by tapping one end"), Wisconsin, Saint Mary's, Clarkson
  [G]  Linda Hall Library, "Scientist of the Day: Gilbert Walker"; Walker, "On a curious dynamical property of celts", Proc. Cambridge Phil. Soc. (1895), and
       "On a dynamical top", Quarterly J. Pure and Applied Math. 28, 175-184 (1896), as listed there and in [D]
  [H]  Iowa 1M40.90, "Celts or Rattle Backs": the odd behaviour was first noticed by archaeologists studying prehistoric axes and adzes, which they call celts;
       [D] says the same of 19th-century digs, but marks that sentence "citation needed"
  [I]  Rojo, "The chiral knife edge: a simplified rattleback to illustrate spin inversion", arXiv 2309.06154: the torque has one sign, whichever way the body tilts
  [F]  This film's own rigid-body simulation (tools/rattle.py; assets/sim; run "python3 tools/rattle.py check")

| Claim | Check | Source and numbers |
|---|---|---|
| spun clockwise, this stone stops, shakes and turns itself around | PASS | [A][B][D]; [F] spun clockwise at 7.5 rad/s it stands still after 2.95 s and then turns anticlockwise. Nothing in the simulation tells it to. 'Refuses' is a figure of speech: it does turn clockwise for those seconds. Which way a rattleback prefers depends on the stone [A]: a mirror-image one does the opposite ('check') |
| spun the other way, it just keeps going | PASS | [D] most rattlebacks reverse only from one direction, because friction stops them before the weak reversal can build up; [E]; [F] it only slows down. SIMPLIFIED: some rattlebacks reverse from both directions, one of them weakly |
| some prehistoric stone axes do the same thing | PASS | [G] Walker's title of 1895 is about celts, the archaeologists' word for such axe heads; [H]; [F] an axe-shaped stone of the film (heavier at its blade) turns back after 2.0 s |
| nobody could explain it until 1896, when a physicist found the secret underneath | PASS | [A][B][G] Walker's paper of 1896 is called the first mathematically satisfactory analysis; it puts the cause in the base, whose lines of curvature are turned against the axes of the weight. SIMPLIFIED: he first showed it in Cambridge in 1895, and better models followed (Bondi 1986, Garcia and Hubbard 1988) |
| a flat base just scrapes along and stops | PASS | [F] sliding friction (0.32) under the whole base stops it within 0.24 s, shown in slow motion |
| a round base balances on one small point, spins and rocks, but never turns back | PASS | [A] with the lines of the base and of the weight aligned there is no coupling of rocking and spin; [F] the same stone without the twist, rocking just as hard, only slows down |
| twisted by about five degrees, it no longer lines up with the weight | PASS | [A] 'the principal axes of inertia should be misaligned to the principal directions of curvature', and the angle is small in typical ones; [B] the same; [F] here 5.3 degrees, integrated from the solid's own shape, and drawn at its true size (the base is turned by 8 degrees, and the weight's own axis follows by 2.7) |
| each time the stone rocks, the table pushes it slightly sideways | PASS | [B] friction at the contact gives a torque that would average to nothing if the axes lined up; with the twist it does not; [F] the arrow is the sideways part of the simulated friction force |
| that push always turns it the same way | PASS | [I] the torque's direction does not depend on which way the body tilts; [F] in 17 half rocks from rest and 19 round the reversal, every single one turns the stone anticlockwise. SIMPLIFIED: rolling from side to side pushes weakly the other way [A], and wins in no shot of this film |
| spun the wrong way, every rock slows it down, and the energy it loses makes the rocking stronger | PASS | [A][D] an instability of the pitching motion; [F] the energy of rocking grows 387-fold until the stop; the two bars together only ever shrink, no energy is made |
| soon the spin is gone, but the stone is still rocking | PASS | [E] Wisconsin: rotation turns into an up-and-down rocking; [F] at the stop 61 % of the starting energy is rocking, the rest has gone into friction |
| the same pushes carry on and turn it around | PASS | [A][E][I]; [F] the new spin holds at most 38 % of the starting energy. The turning comes from outside, from the table |
| it's called a rattleback | PASS | [D] also celt or wobblestone |
| tap one end, and the rocking alone makes it turn, only ever one way | PASS | [E] tapping or pressing one end starts it turning in its preferred direction; [F] a 9 g copper bead falling 11 cm rocks it by about 5 degrees and it reaches 1.8 rad/s |

**ALL PASS**
