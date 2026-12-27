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
    # wonder, told close to the ear; "nothing" is the word, and the question stays open
    "hook": [("This _ring_ is made of", dict(rate=1.0, range=1.25, pitch=0.2)), ("*nothing* but water,", dict(rate=0.92, range=1.4, pitch=0.4, loud=0.1, pause=0.05)), ("and it's _flying_ through *more* water,", dict(rate=1.03, range=1.35, pitch=0.3, pause=0.03)),
             ("so ^why^ doesn't it just", dict(rate=1.0, range=1.35, pitch=0.4)), ("fall *apart?*", dict(rate=0.92, range=1.45, pitch=0.5, pause=0.10))],
    "push": [("It starts with a _round_ opening", dict(rate=1.04, range=1.25)), ("and one quick *push,*", dict(rate=1.0, range=1.4, pitch=0.3, loud=0.15, pause=0.04)), ("which sends a _pulse_ of water", dict(rate=1.06, range=1.3, pitch=0.2)), ("into a _perfectly_ ~still~ tank.", dict(rate=0.98, range=1.3, pitch=-0.2, pause=0.05))],
    "edge": [("In the _middle_ that water *races* ahead,", dict(rate=1.05, range=1.35, pitch=0.4)), ("but at the *edge*", dict(rate=0.97, range=1.3, pitch=0.1)), ("it has to ~scrape~ past water that _isn't_ moving.", dict(rate=0.98, range=1.3, pitch=-0.2, pause=0.05))],
    # it slows down with the picture
    "roll": [("So when we _slice_ it open", dict(rate=1.02, range=1.3, pitch=0.3)), ("and ~slow~ it down,", dict(rate=0.93, range=1.3, pitch=-0.1, pause=0.04)), ("you can see the edge get _held_ back,", dict(rate=0.99, range=1.3, pitch=0.1)), ("curl *over,*", dict(rate=0.94, range=1.35, pitch=0.3, pause=0.02)),
             ("and roll *up,*", dict(rate=0.92, range=1.4, pitch=0.5, pause=0.04)), ("wrapping _still_ water in", dict(rate=1.02, range=1.25, pitch=0.1)), ("with *every* turn.", dict(rate=0.96, range=1.35, pitch=0.1, pause=0.05))],
    "ring": [("And because the opening is _round,_", dict(rate=1.04, range=1.25, pitch=0.1)), ("it curls *all* the way around,", dict(rate=1.0, range=1.4, pitch=0.5, pause=0.02)), ("so these _two_ whirls", dict(rate=1.0, range=1.3, pitch=0.2)), ("are really *one* spinning ring.", dict(rate=0.94, range=1.45, pitch=0.4, pause=0.06))],
    "drop": [("Follow _one_ drop of dye,", dict(rate=1.0, range=1.3, pitch=0.2, pause=0.02)), ("and it *dives* through the hole,", dict(rate=1.05, range=1.35, pitch=0.2)), ("swings _around_ the outside", dict(rate=1.05, range=1.35, pitch=0.4)), ("and comes _back,_", dict(rate=1.0, range=1.3, pitch=0.2, pause=0.02)), ("while the *whole* ring glides _forward._", dict(rate=0.97, range=1.35, pitch=0.2, pause=0.05))],
    "engine": [("The spin is also the *engine,*", dict(rate=0.99, range=1.4, pitch=0.4, pause=0.02)), ("because the whirl on _each_ side", dict(rate=1.05, range=1.25, pitch=0.1)), ("sweeps the *other* side along.", dict(rate=0.99, range=1.4, pitch=0.2, pause=0.05))],
    "wheel": [("And since the ring _rolls_ through the water", dict(rate=1.06, range=1.25, pitch=0.2)), ("like a *wheel,*", dict(rate=0.97, range=1.4, pitch=0.4)), ("instead of ~scraping~ through,", dict(rate=1.05, range=1.25, pitch=-0.2)), ("it can travel a *long* way.", dict(rate=0.95, range=1.35, pitch=0.2, pause=0.06))],
    # the mood drops, one step at a time
    "fade": [("But with every turn it _swallows_ more still water,", dict(rate=1.03, range=1.25, pitch=-0.2, pause=0.02)), ("so it _grows,_", dict(rate=0.97, range=1.3, pitch=0.1)), ("slows ~down,~", dict(rate=0.92, range=1.3, pitch=-0.3)), ("starts to *wobble,*", dict(rate=0.97, range=1.4, pitch=0.2)), ("and finally ~unravels.~", dict(rate=0.90, range=1.3, pitch=-0.4, pause=0.10))],
    "kin": [("Put _air_ in that spin", dict(rate=1.04, range=1.3, pitch=0.3)), ("and you get a *bubble* ring,", dict(rate=1.02, range=1.4, pitch=0.4, pause=0.02)), ("put _smoke_ in it", dict(rate=1.04, range=1.3, pitch=0.2)), ("and you get a *smoke* ring,", dict(rate=1.02, range=1.35, pitch=0.2, pause=0.02)), ("and Mount *Etna*", dict(rate=0.97, range=1.4, pitch=0.5)), ("even _blows_ them into the sky.", dict(rate=1.0, range=1.35, pitch=0.3, pause=0.06))],
    "end": [("So nothing _solid_ ever held it together,", dict(rate=1.0, range=1.3, pitch=0.1, pause=0.02)), ("only water that kept on *turning.*", dict(rate=0.94, range=1.4, pitch=0.2, pause=0.04))],
}
