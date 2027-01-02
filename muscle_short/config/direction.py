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
    # wonder, then the punch of the weight
    "hook": [("Pump *air* into this tube", dict(rate=1.03, range=1.4, pitch=0.4)), ("and it pulls itself *shorter,*", dict(rate=1.00, range=1.5, pitch=0.5, pause=0.04)), ("like a _muscle,_", dict(rate=0.98, range=1.35, pitch=0.1, pause=0.03)),
             ("hard enough to lift a *car* _engine._", dict(rate=1.00, range=1.45, pitch=0.3, loud=0.15, pause=0.10))],
    "why": [("Most robots move with _motors_ and _gears,_", dict(rate=1.08, range=1.3, pitch=0.0)), ("which are *strong,*", dict(rate=1.04, range=1.4, pitch=0.3)), ("but also ~stiff~ and ~heavy,~", dict(rate=1.02, range=1.3, pitch=-0.3, pause=0.04)),
            ("so engineers wanted something *soft*", dict(rate=1.06, range=1.4, pitch=0.3, loud=-0.1)), ("that pulls the way our _own_ muscles do.", dict(rate=1.05, range=1.35, pitch=0.1, pause=0.06))],
    # hopeful, then it deflates
    "tube": [("A rubber tube full of _air_ sounds like a *good* start,", dict(rate=1.08, range=1.4, pitch=0.4)), ("but it only *bulges* out like a ~balloon,~", dict(rate=1.03, range=1.4, pitch=0.1, pause=0.05)), ("and the load stays ~where~ it is.", dict(rate=1.02, range=1.25, pitch=-0.4, pause=0.06))],
    "mesh": [("So in the _1950s,_", dict(rate=1.07, range=1.25, pitch=-0.1)), ("Joseph _McKibben_ wraps the rubber", dict(rate=1.08, range=1.3, pitch=0.2)), ("in a sleeve of *strong* threads,", dict(rate=1.04, range=1.4, pitch=0.4, pause=0.02)), ("woven in *crossing* _spirals._", dict(rate=1.00, range=1.4, pitch=0.2, pause=0.08))],
    # the heart: slower, leaning in, a little wonder on every step
    "fibre": [("These threads *hardly* stretch,", dict(rate=1.00, range=1.4, pitch=0.2, pause=0.04)), ("so when the rubber pushes *outwards,*", dict(rate=1.03, range=1.4, pitch=0.3)), ("all they can do is *swing* round,", dict(rate=0.99, range=1.45, pitch=0.4, pause=0.06)),
              ("and every _little_ diamond between them", dict(rate=1.03, range=1.35, pitch=0.2)), ("gets *wider,*", dict(rate=0.96, range=1.5, pitch=0.6, pause=0.05)), ("but also ~shorter.~", dict(rate=0.92, range=1.35, pitch=-0.3, pause=0.10))],
    "pull": [("And because they *all* shorten together,", dict(rate=1.05, range=1.4, pitch=0.3)), ("the tube pulls in by up to a *quarter* of its length,", dict(rate=1.05, range=1.4, pitch=0.3, pause=0.03)), ("while the compressed _air_ does the *work.*", dict(rate=1.05, range=1.35, pitch=0.0, pause=0.07))],
    "arm": [("Now _bolt_ it to an arm,", dict(rate=1.08, range=1.3, pitch=0.1)), ("let the air *in,*", dict(rate=1.05, range=1.4, pitch=0.4)), ("and *up* comes the load,", dict(rate=1.02, range=1.5, pitch=0.6, loud=0.1, pause=0.04)),
            ("but let the air _out_ and the muscle just goes ~limp,~", dict(rate=1.05, range=1.35, pitch=-0.3, pause=0.03)), ("because it can *pull,*", dict(rate=1.03, range=1.4, pitch=0.3)), ("but it can *never* push.", dict(rate=0.99, range=1.4, pitch=0.0, pause=0.08))],
    "pair": [("So we add a *second* one on the other side,", dict(rate=1.08, range=1.4, pitch=0.3)), ("like your _biceps_ and _triceps,_", dict(rate=1.05, range=1.35, pitch=0.1, pause=0.02)), ("and while one *fills,*", dict(rate=1.03, range=1.45, pitch=0.5)), ("the other ~empties,~", dict(rate=1.02, range=1.3, pitch=-0.2)),
             ("and the joint moves *both* ways.", dict(rate=1.02, range=1.45, pitch=0.3, pause=0.08))],
    "end": [("Do that for *every* joint,", dict(rate=1.06, range=1.4, pitch=0.3)), ("and you get a robot arm that's *strong,*", dict(rate=1.06, range=1.4, pitch=0.3, loud=0.1)), ("yet _springy_ enough to give *way* when you _bump_ it,", dict(rate=1.07, range=1.4, pitch=0.3, pause=0.04)), ("and it all starts when ^you^", dict(rate=1.06, range=1.35, pitch=0.3))],
}
