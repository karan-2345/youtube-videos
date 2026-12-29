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
    # a real question, asked with wonder: "same" carries it, "heat" and "cold" are set against each other
    "hook": [("How can the *same* air", dict(rate=1.02, range=1.45, pitch=0.4)), ("produce both *heat* and ~cold?~", dict(rate=1.00, range=1.45, pitch=0.2, loud=0.1, pause=0.06))],
    "ends": [("Room-temperature air goes into this _tube,_", dict(rate=1.12, range=1.3, pitch=0.1)), ("and it comes out ~freezing~ at one end", dict(rate=1.07, range=1.35, pitch=-0.3)),
             ("and *hotter* than boiling water at the other,", dict(rate=1.10, range=1.45, pitch=0.6, pause=0.03)), ("with no _heater,_", dict(rate=1.10, range=1.25, pitch=0.2)), ("no _coolant,_", dict(rate=1.10, range=1.25, pitch=0.3)), ("and *no* moving parts.", dict(rate=1.06, range=1.35, pitch=0.1, pause=0.05))],
    "spin": [("The first clue is *spin,*", dict(rate=1.07, range=1.35, pitch=0.2, pause=0.02)), ("because compressed air is _fired_ in from the *side,*", dict(rate=1.13, range=1.35, pitch=0.3)), ("so it _whirls_ along the wall", dict(rate=1.12, range=1.35, pitch=0.3)),
             ("at up to a *million* turns a minute.", dict(rate=1.08, range=1.45, pitch=0.5, pause=0.04))],
    "back": [("At the far end, a _cone_ lets only the *outer* air escape,", dict(rate=1.12, range=1.35, pitch=0.2)), ("while the rest is forced *back* through the middle,", dict(rate=1.12, range=1.35, pitch=0.0)), ("so now one _whirl_ runs inside ^another.^", dict(rate=1.09, range=1.35, pitch=0.3, pause=0.04))],
    "expand": [("The second clue is *pressure,*", dict(rate=1.09, range=1.35, pitch=0.2, pause=0.02)), ("because spinning _squeezes_ the air against the wall,", dict(rate=1.13, range=1.3, pitch=0.2)), ("so when some of it slips into the _middle,_", dict(rate=1.13, range=1.3, pitch=0.2)),
               ("it *expands,*", dict(rate=1.04, range=1.4, pitch=0.4)), ("and that makes it ~cold.~", dict(rate=1.07, range=1.35, pitch=-0.2, pause=0.07))],
    # the turn: lower, leaning in
    "but": [("But that ~can't~ be the _whole_ answer,", dict(rate=1.05, range=1.4, pitch=-0.4, pause=0.03)), ("because air moving inwards also spins *faster,*", dict(rate=1.13, range=1.4, pitch=0.4)), ("like water round a _drain,_", dict(rate=1.11, range=1.3, pitch=0.2)),
            ("and once it slowed _down,_", dict(rate=1.09, range=1.3, pitch=-0.1)), ("it would be just as *warm* as before.", dict(rate=1.09, range=1.4, pitch=0.1, pause=0.07))],
    "rub": [("So the last clue is *friction,*", dict(rate=1.05, range=1.4, pitch=0.3, loud=0.1, pause=0.03)), ("because the fast middle _rubs_ against the air around it", dict(rate=1.13, range=1.35, pitch=0.2)), ("and *drags* it along,", dict(rate=1.08, range=1.35, pitch=0.1)),
            ("which passes its _energy_ *outwards,*", dict(rate=1.11, range=1.4, pitch=0.3)), ("layer by _layer,_", dict(rate=1.05, range=1.3, pitch=0.3)), ("until the middle comes out ~cold~", dict(rate=1.10, range=1.35, pitch=-0.2)), ("and the outside comes out *hot.*", dict(rate=1.07, range=1.45, pitch=0.5, pause=0.08))],
    "sum": [("Nothing was *created,*", dict(rate=1.06, range=1.35, pitch=0.0, pause=0.02)), ("and if you _mixed_ both streams again,", dict(rate=1.13, range=1.3, pitch=0.2)), ("you'd be almost *back* at room temperature.", dict(rate=1.10, range=1.35, pitch=0.1, pause=0.06))],
    "end": [("Physicists still *argue* about the details,", dict(rate=1.10, range=1.35, pitch=0.2)), ("but with nothing _moving_ that could wear out,", dict(rate=1.13, range=1.3, pitch=0.1)), ("it already cools *cutting* tools in factories,", dict(rate=1.12, range=1.35, pitch=0.2, pause=0.02)),
            ("and everyone who sees it still ^asks,^", dict(rate=1.06, range=1.4, pitch=0.3, pause=0.04))],
}
