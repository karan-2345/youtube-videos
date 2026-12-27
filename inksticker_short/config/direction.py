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
    # a magic trick, told quietly and with delight; "stays" is the word, "no battery" the puzzle
    "hook": [("Touch this *blank* sticker with a phone", dict(rate=1.11, range=1.3, pitch=0.2)), ("and a *picture* appears,", dict(rate=1.05, range=1.4, pitch=0.6, pause=0.04)),
             ("and when the phone _leaves,_", dict(rate=1.10, range=1.25)), ("the picture *stays,*", dict(rate=1.00, range=1.4, pitch=0.3, loud=0.1, pause=0.05)), ("even though there's *no* _battery_ inside.", dict(rate=1.04, range=1.4, pitch=0.2, pause=0.06))],
    "coil": [("The first ~problem~ is electricity,", dict(rate=1.11, range=1.25, pitch=-0.3)), ("so a coil of *copper*", dict(rate=1.07, range=1.35, pitch=0.4)), ("hides under the _edge_ as an *antenna.*", dict(rate=1.09, range=1.35, pitch=0.2, pause=0.04))],
    "field": [("The phone makes a _magnetic_ *field*", dict(rate=1.09, range=1.35, pitch=0.4)), ("that flips *millions* of times a second,", dict(rate=1.14, range=1.4, pitch=0.4)), ("which pushes _electrons_ through the copper", dict(rate=1.12, range=1.25)), ("and *wakes* a tiny chip.", dict(rate=1.03, range=1.4, pitch=0.4, pause=0.04))],
    "code": [("The picture arrives on that *same* field,", dict(rate=1.12, range=1.35, pitch=0.3)), ("because the phone makes it _flicker_ in *code.*", dict(rate=1.07, range=1.35, pitch=0.1, pause=0.05))],
    "glow": [("But that's far too ~little~ power", dict(rate=1.07, range=1.3, pitch=-0.4)), ("for a _glowing_ screen,", dict(rate=1.11, range=1.25)), ("so the sticker just *reflects* the light around it,", dict(rate=1.10, range=1.35, pitch=0.4)), ("like *paper.*", dict(rate=0.99, range=1.35, pitch=0.1, pause=0.05))],
    "caps": [("Its clear _skin_ covers *capsules*", dict(rate=1.09, range=1.35, pitch=0.4)), ("as wide as a _hair,_", dict(rate=1.10, range=1.3)), ("where *positive* white particles", dict(rate=1.09, range=1.35, pitch=0.3)), ("and *negative* black ones", dict(rate=1.10, range=1.35, pitch=-0.1)), ("float in _oil._", dict(rate=1.06, range=1.25, pitch=-0.1, pause=0.04))],
    "pull": [("Because opposites *attract,*", dict(rate=1.11, range=1.35, pitch=0.3)), ("a _negative_ electrode below", dict(rate=1.12, range=1.25)), ("pulls the *white* down", dict(rate=1.07, range=1.35, pitch=-0.2)), ("and pushes the *black* up,", dict(rate=1.07, range=1.4, pitch=0.5, pause=0.03)), ("and pixel by *pixel,* that draws the _picture._", dict(rate=1.11, range=1.35, pitch=0.3, pause=0.05))],
    # the last mystery: slower, leaning in
    "gone": [("But now the phone is ~gone,~", dict(rate=1.02, range=1.3, pitch=-0.5, pause=0.05)), ("so why don't the particles just drift ^apart?^", dict(rate=1.07, range=1.4, pitch=0.3, pause=0.08))],
    "chains": [("Because the oil hides long *polymer* chains", dict(rate=1.09, range=1.35, pitch=0.3)), ("that ~can't~ _fit_ between the particles,", dict(rate=1.07, range=1.3, pitch=0.1)), ("so they *press* them together", dict(rate=1.05, range=1.4, pitch=0.3, loud=0.15)), ("from _outside_", dict(rate=1.07, range=1.3, pitch=0.1, pause=0.03)), ("until a new _field_ pulls them away.", dict(rate=1.11, range=1.25, pitch=-0.1, pause=0.05))],
    "stable": [("So black and white *both* stay where they are,", dict(rate=1.09, range=1.35, pitch=0.3)), ("like a light _switch,_", dict(rate=1.04, range=1.3, pitch=0.2, pause=0.03)), ("and that's called *bistability.*", dict(rate=1.04, range=1.4, pitch=0.2, pause=0.06))],
    "end": [("Since only a *change* costs energy,", dict(rate=1.10, range=1.35, pitch=0.2)), ("one label can show a new _price,_", dict(rate=1.11, range=1.3, pitch=0.3)), ("a new _product,_", dict(rate=1.07, range=1.3, pitch=0.4)), ("or *nothing* at all,", dict(rate=1.04, range=1.35, pitch=-0.1, pause=0.04)), ("and all it needs", dict(rate=1.10, range=1.25, pitch=0.1)), ("is the *touch* of a _phone._", dict(rate=1.02, range=1.4, pitch=0.3, pause=0.02))],
}
