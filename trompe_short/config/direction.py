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
    # a dare, told to one person: bright, quick, and it ends open
    "hook": [("What if I told you that *falling* water", dict(rate=1.06, range=1.45, pitch=0.4, loud=0.1)), ("can *compress* air", dict(rate=1.03, range=1.45, pitch=0.3, pause=0.03)), ("without a _motor_", dict(rate=1.05, range=1.35, pitch=0.2)),
             ("or a *single* moving ^part?^", dict(rate=1.0, range=1.5, pitch=0.4, pause=0.06))],
    "normal": [("Normally a _motor_ has to ~hammer~ a piston all day", dict(rate=1.08, range=1.35, pitch=-0.1)), ("to squeeze air,", dict(rate=1.06, range=1.3, pitch=0.0, pause=0.02)), ("so let's try it with a *river.*", dict(rate=1.02, range=1.5, pitch=0.4, pause=0.05))],
    "suck": [("When we *drop* the river down a _pipe,_", dict(rate=1.07, range=1.4, pitch=0.2)), ("the rushing water *sucks* air in", dict(rate=1.05, range=1.45, pitch=0.3)), ("through a ring of _small_ tubes,", dict(rate=1.07, range=1.35, pitch=0.2)),
             ("and it breaks into *bubbles.*", dict(rate=1.03, range=1.45, pitch=0.4, pause=0.05))],
    "float": [("But bubbles *always* float back ~up,~", dict(rate=1.05, range=1.4, pitch=-0.1, pause=0.03)), ("so we make the water fall *faster* than they can rise,", dict(rate=1.07, range=1.45, pitch=0.3)), ("and it ~drags~ them *down.*", dict(rate=0.99, range=1.45, pitch=-0.1, pause=0.05))],
    "squeeze": [("And the _deeper_ they sink,", dict(rate=1.04, range=1.35, pitch=-0.1)), ("the more water *presses* on them,", dict(rate=1.05, range=1.4, pitch=0.0)), ("so every bubble gets *squeezed*", dict(rate=1.03, range=1.45, pitch=0.3)), ("_smaller_ and ~smaller.~", dict(rate=0.96, range=1.45, pitch=0.0, pause=0.07))],
    "chamber": [("But the air is still ~stuck~ in the water,", dict(rate=1.05, range=1.35, pitch=-0.3, pause=0.02)), ("so _deep_ underground we carve out a *chamber,*", dict(rate=1.05, range=1.4, pitch=0.1)), ("where the water slows ~down,~", dict(rate=1.01, range=1.35, pitch=-0.1)),
                ("and the bubbles *float* up", dict(rate=1.06, range=1.45, pitch=0.4)), ("and gather under the _roof._", dict(rate=1.05, range=1.35, pitch=0.2, pause=0.05))],
    "riser": [("But the water needs a way ~out,~", dict(rate=1.05, range=1.35, pitch=-0.2, pause=0.02)), ("so a *second* shaft lets it climb back _up,_", dict(rate=1.06, range=1.45, pitch=0.4)), ("and its ~weight~ keeps the air *squeezed.*", dict(rate=1.01, range=1.45, pitch=0.0, pause=0.07))],
    "use": [("Open a *valve,*", dict(rate=1.03, range=1.45, pitch=0.4, pause=0.02)), ("and that air can drive a _rock_ *drill,*", dict(rate=1.05, range=1.4, pitch=0.3, pause=0.02)), ("and in _Canada,_", dict(rate=1.06, range=1.35, pitch=0.2)), ("*one* river ran whole silver mines this way", dict(rate=1.07, range=1.4, pitch=0.2)),
            ("for *seventy* years.", dict(rate=1.0, range=1.5, pitch=0.3, pause=0.06))],
    "energy": [("It isn't ~free~ energy,", dict(rate=1.05, range=1.4, pitch=-0.1, pause=0.01)), ("because the water comes out *lower* than it went in,", dict(rate=1.07, range=1.4, pitch=0.1)), ("and that _drop_ pays for *everything.*", dict(rate=1.03, range=1.45, pitch=0.2, pause=0.05))],
    "end": [("It takes a falling _river_ and a very *deep* shaft,", dict(rate=1.07, range=1.4, pitch=0.0)), ("so fewer than *twenty* big ones were ever built,", dict(rate=1.07, range=1.4, pitch=0.1)), ("but the next time somebody _switches_ on a compressor,", dict(rate=1.09, range=1.4, pitch=0.3)), ("*ask* ^them,^", dict(rate=1.0, range=1.5, pitch=0.5, pause=0.02))],
}
