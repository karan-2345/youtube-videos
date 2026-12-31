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
    # said to one person, with a smile: "a hundred" is the joke, "this one" is the promise
    "hook": [("If you've seen a *hundred* ram pump videos,", dict(rate=1.095, range=1.45, pitch=0.4, loud=0.1)), ("*this* one is for ^you,^", dict(rate=1.027, range=1.45, pitch=0.3, pause=0.02)),
             ("because this pump sends water *uphill*", dict(rate=1.095, range=1.4, pitch=0.3)), ("with no _motor,_", dict(rate=1.095, range=1.3, pitch=0.2)), ("no _valves_", dict(rate=1.095, range=1.3, pitch=0.3)), ("and no ~bang,~", dict(rate=1.037, range=1.4, pitch=-0.2, pause=0.02)),
             ("just by *turning.*", dict(rate=0.998, range=1.45, pitch=0.3, pause=0.05))],
    "wheel": [("A stream can turn a wheel of _buckets,_", dict(rate=1.095, range=1.3, pitch=0.1)), ("but they *never* lift water higher than the wheel ~itself.~", dict(rate=1.066, range=1.4, pitch=0.0, pause=0.05))],
    "mouth": [("So in _1746_", dict(rate=1.095, range=1.3, pitch=0.1)), ("Andreas _Wirtz_ swaps the buckets for a *pipe,*", dict(rate=1.076, range=1.4, pitch=0.3)), ("and on every turn its open mouth *swallows* some water,", dict(rate=1.086, range=1.4, pitch=0.3)),
              ("and then some *air.*", dict(rate=1.027, range=1.45, pitch=0.4, pause=0.05))],
    "walk": [("The water keeps running to the *bottom* of the loop,", dict(rate=1.095, range=1.35, pitch=0.1)), ("so the turning wheel *walks* it along the pipe.", dict(rate=1.056, range=1.45, pitch=0.3, pause=0.05))],
    # the trouble: lower, heavier
    "weak": [("But the water climbing the hill pushes ~back,~", dict(rate=1.066, range=1.35, pitch=-0.3, pause=0.02)), ("and *one* loop can only hold it as high as the _loop_ is tall,", dict(rate=1.095, range=1.35, pitch=0.1)),
             ("before it *spills* over ~backwards.~", dict(rate=1.046, range=1.4, pitch=-0.1, pause=0.06))],
    "more": [("So he winds *another* loop inside it,", dict(rate=1.076, range=1.4, pitch=0.3)), ("and ^another,^", dict(rate=1.037, range=1.4, pitch=0.5)), ("and because the trapped air passes every push *along,*", dict(rate=1.105, range=1.35, pitch=0.2)),
             ("the little pushes _add_ *up.*", dict(rate=1.000, range=1.45, pitch=0.5, loud=0.1, pause=0.30))],
    "small": [("But the pressure *squeezes* that air", dict(rate=1.076, range=1.4, pitch=0.0)), ("_smaller_ and ~smaller,~", dict(rate=1.037, range=1.35, pitch=-0.1)), ("so the loops have to _shrink_ too,", dict(rate=1.095, range=1.35, pitch=0.2)),
              ("and the pipe becomes a *spiral.*", dict(rate=1.027, range=1.5, pitch=0.4, pause=0.06))],
    "twist": [("But the _wheel_ spins and the _hill_ ~doesn't,~", dict(rate=1.066, range=1.4, pitch=-0.1)), ("so the pipe would *twist* itself shut,", dict(rate=1.066, range=1.4, pitch=0.0)), ("until a *sleeve* on the axle", dict(rate=1.086, range=1.35, pitch=0.3)),
              ("lets it turn _freely._", dict(rate=1.046, range=1.4, pitch=0.3, pause=0.05))],
    "lift": [("And even the *air* helps,", dict(rate=1.056, range=1.45, pitch=0.4)), ("because its _bubbles_ make the climbing water *lighter,*", dict(rate=1.086, range=1.4, pitch=0.3)), ("so it rises _higher_ ^still.^", dict(rate=1.027, range=1.45, pitch=0.5, pause=0.06))],
    "end": [("The stream that _fills_ it also *turns* it,", dict(rate=1.076, range=1.4, pitch=0.2)), ("and nearly *three* hundred years later,", dict(rate=1.095, range=1.35, pitch=0.1)), ("farmers use it to lift water up to *twenty* metres,", dict(rate=1.086, range=1.4, pitch=0.3, pause=0.02)),
            ("so it's well worth a ^look,^", dict(rate=1.037, range=1.4, pitch=0.3, pause=0.03))],
}
