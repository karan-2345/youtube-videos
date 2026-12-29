"""
tools/people.py -- who is in the film. Nobody's likeness: every face is mixed from the CC0 MakeHuman targets.
    PERSON=woman python3 -m tools.human     (the one whose head opens)          PERSON=man python3 -m tools.human     (her friend; 'patient' is an old face on the same mesh)
"""
import os

import numpy as np

from tools import mh

_LR = lambda n, w: [(n.replace("*", q), w) for q in "lr"]
CA = (("caucasian", 1.0),)
WHO = {
    "woman": dict(sex="female", mix=(("caucasian", .42), ("african", .30), ("asian", .28)), people={},
        details=[("head/head-oval", .55), ("head/head-scale-vert-incr", .10), ("chin/chin-triangle", .25), ("chin/chin-width-decr", .15), ("chin/chin-prominent-incr", .15), ("nose/nose-width2-decr", .35), ("nose/nose-volume-decr", .30), ("nose/nose-point-up", .30), ("nose/nose-scale-horiz-decr", .15), ("nose/nose-hump-incr", .08),
                 ("mouth/mouth-lowerlip-volume-incr", .26), ("mouth/mouth-upperlip-volume-incr", .24), ("mouth/mouth-cupidsbow-incr", .45), ("mouth/mouth-scale-horiz-decr", .22), ("eyebrows/eyebrows-angle-up", .15), ("eyebrows/eyebrows-trans-up", .15),
                 *_LR("cheek/*-cheek-bones-incr", .45), *_LR("eyes/*-eye-scale-incr", .90), *_LR("eyes/*-eye-height2-incr", .60), *_LR("eyes/*-eye-corner2-up", .25)],
        paint=dict(mel=.84, var=1.15, hb=.58, beard=0., fuzz=0., brow=.42, browW=.46, browA=.86, browY=.08, lip=(.66, .33, .31), lipmix=.60, hair=(.030, .020, .017), lines=.35, freckle=.5, dark=.8, scalp=.70, base=(.925, .825, .785)), style="bun", hairline=-.75, hl=[5.75, 5.70, 5.35, 4.75, 3.75, 2.3, .8, -1.4, -1.9, 1.0, 1.35, .7, -.9, -3.0, -4.6, -5.5, -6.0, -6.1]),
    "man": dict(sex="male", mix=(("caucasian", .60), ("asian", .40)),
        people={"patient": (CA, {}, [("nose/nose-hump-incr", .45), ("nose/nose-volume-incr", .35), ("nose/nose-point-down", .25), ("nose/nose-scale-vert-incr", .2), ("head/head-rectangular", .45), ("head/head-fat-decr", .2), ("chin/chin-width-incr", .25), ("chin/chin-prominent-incr", .2), ("mouth/mouth-upperlip-volume-decr", .35), ("mouth/mouth-lowerlip-volume-decr", .1),
                                     ("eyebrows/eyebrows-trans-down", .25), *_LR("eyes/*-eye-bag-incr", .6), *_LR("eyes/*-eye-scale-incr", .35), *_LR("eyes/*-eye-height2-incr", .3), *_LR("cheek/*-cheek-inner-decr", .3), *_LR("cheek/*-cheek-bones-incr", .35)], .82)},
        details=[("nose/nose-width2-decr", .15), ("nose/nose-point-up", .1), ("nose/nose-flaring-incr", .15), ("nose/nose-nostrils-width-incr", .15), ("head/head-diamond", .35), ("head/head-scale-vert-incr", .15), ("chin/chin-prominent-incr", .3), ("chin/chin-width-incr", .2), ("chin/chin-jaw-drop-decr", .15),
                 ("mouth/mouth-lowerlip-volume-incr", .3), ("mouth/mouth-upperlip-volume-incr", .15), ("mouth/mouth-scale-horiz-incr", .3), ("mouth/mouth-dimples-in", .4), ("eyebrows/eyebrows-trans-down", .2), ("neck/neck-scale-horiz-incr", .2),
                 *_LR("cheek/*-cheek-bones-incr", .4), *_LR("eyes/*-eye-scale-incr", .35), *_LR("eyes/*-eye-height2-incr", .4), *_LR("ears/*-ear-wing-incr", .2)],
        paint=dict(mel=.34, var=1., hb=.72, beard=.62, fuzz=1., brow=.40, browW=.48, browA=.66, browY=0., lip=(.74, .43, .39), lipmix=.68, hair=(.045, .032, .028), lines=1., freckle=.6, dark=1., scalp=.74, base=(.95, .80, .715)), style="swept", hairline=0.),
}
NAME = os.environ.get("PERSON", "woman")
ME = WHO[NAME]
EYE_Y, EYE_Z = 81.42, 12.80            # both people have their eyes at the same place, so one shader fits both


def base(V):
    """the person's whole body, moved so that the eyes sit at (EYE_Y, EYE_Z)"""
    H = mh.person(V, sex=ME["sex"], mix=ME["mix"], details=ME["details"]); e = np.concatenate([H[14598:14670], H[14670:14742]]).mean(0)
    return H + [0, EYE_Y - e[1], EYE_Z - e[2]]
