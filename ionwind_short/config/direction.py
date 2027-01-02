"""
config/direction.py -- how the script is performed. Each beat is a list of phrases that together are the beat's text, word for word:

    ("words of the phrase", {rate, pitch, range, loud, pause})
        rate   pace (1 = Kokoro's own at style.VOICE_SPEED; 0.9 slower)      pitch  the whole phrase up or down, in semitones
        range  how far the melody swings (1 = its own)                      loud   energy (+0.5 is about +4 dB)
        pause  extra silence after the phrase, in seconds
    marks inside the words:   *word*  strong stress (higher, longer, louder)      _word_  light stress
                              ~word~  dark stress (lower, longer, louder)         ^word^  the voice rises on it and stays open
"""

DIRECTION = {
    # the wonder first, then a real question
    "hook": [("This plane can *fly*", dict(rate=1.089, range=1.45, pitch=0.4)), ("without a *propeller*", dict(rate=1.110, range=1.4, pitch=0.3)), ("or a conventional _jet_ engine.", dict(rate=1.150, range=1.35, pitch=0.0, pause=0.05)),
             ("So what's ^pushing^ it forward?", dict(rate=1.089, range=1.5, pitch=0.5, loud=0.1, pause=0.05))],
    "air": [("Normally, spinning blades _throw_ air *backwards,*", dict(rate=1.171, range=1.35, pitch=0.1)), ("and that pushes the plane *forwards,*", dict(rate=1.181, range=1.4, pitch=0.3, pause=0.03)),
            ("so the first problem is how to _throw_ air", dict(rate=1.191, range=1.3, pitch=0.0)), ("when ~nothing~ spins.", dict(rate=1.089, range=1.4, pitch=0.1, pause=0.05)),
            ("*Electricity* could do it,", dict(rate=1.171, range=1.45, pitch=0.5)), ("because it _pulls_ on anything with a *charge.*", dict(rate=1.181, range=1.35, pitch=0.2, pause=0.03))],
    "charge": [("But air has *no* charge,", dict(rate=1.110, range=1.45, pitch=0.2)), ("and that's the second ~problem.~", dict(rate=1.161, range=1.3, pitch=-0.2, pause=0.04)),
               ("So engineers at MIT put *40,000* volts", dict(rate=1.191, range=1.4, pitch=0.3)), ("between a _thin_ wire and a _wider_ strip,", dict(rate=1.191, range=1.35, pitch=0.1, pause=0.02)),
               ("and the *strong* field at the wire", dict(rate=1.171, range=1.4, pitch=0.3)), ("*slams* electrons into air molecules,", dict(rate=1.140, range=1.45, pitch=0.4, loud=0.1, pause=0.02)),
               ("which knocks out *more*", dict(rate=1.150, range=1.45, pitch=0.5)), ("and leaves positive _ions_ behind.", dict(rate=1.140, range=1.35, pitch=-0.1, pause=0.05))],
    "wind": [("The third problem is how a *few* ions can move a _plane._", dict(rate=1.161, range=1.35, pitch=0.1, pause=0.04)), ("The strip is *negative,* so it _pulls_ them across,", dict(rate=1.191, range=1.35, pitch=0.2)),
             ("and on the way each one *bumps* into air molecules", dict(rate=1.181, range=1.4, pitch=0.2)), ("*millions* of times,", dict(rate=1.059, range=1.5, pitch=0.5, loud=0.1, pause=0.03)),
             ("until *all* that air flows _backwards._", dict(rate=1.150, range=1.4, pitch=0.3, pause=0.05)), ("This is *ionic* ~wind,~", dict(rate=1.059, range=1.45, pitch=0.2, pause=0.02)), ("and it pushes the plane *forwards.*", dict(rate=1.140, range=1.4, pitch=0.3, pause=0.05))],
    "light": [("But it pushes no harder than a can of *soda* weighs,", dict(rate=1.171, range=1.45, pitch=0.3, pause=0.02)), ("so the last problem is ~weight.~", dict(rate=1.140, range=1.35, pitch=-0.1, pause=0.05)),
              ("The *wings* do the lifting,", dict(rate=1.150, range=1.4, pitch=0.3)), ("rows of _electrodes_ hang below,", dict(rate=1.171, range=1.3, pitch=0.0)),
              ("and the _nose_ holds only *batteries*", dict(rate=1.171, range=1.35, pitch=0.2)), ("and a *converter* that turns _200_ volts", dict(rate=1.181, range=1.35, pitch=0.2)), ("into *40,000.*", dict(rate=1.099, range=1.5, pitch=0.4, loud=0.1, pause=0.05))],
    "end": [("And in _2018,_", dict(rate=1.130, range=1.35, pitch=0.1)), ("it flew *level* for almost 60 *metres,*", dict(rate=1.150, range=1.4, pitch=0.3)), ("*ten* times.", dict(rate=1.099, range=1.45, pitch=0.3, pause=0.05)),
            ("It would need far more _thrust_ and _efficiency_ to carry *people,*", dict(rate=1.171, range=1.35, pitch=0.0, pause=0.02)), ("but it *did* prove one ^thing:^", dict(rate=1.110, range=1.45, pitch=0.3, pause=0.04))],
}
