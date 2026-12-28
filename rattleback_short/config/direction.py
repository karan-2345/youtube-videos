"""
config/direction.py -- how the script is performed. Each beat is a list of phrases that together are the beat's text, word for word:

    ("words of the phrase", {rate, pitch, range, loud, pause})
        rate   pace (1 = Kokoro's own at style.VOICE_SPEED; 0.9 slower)      pitch  the whole phrase up or down, in semitones
        range  how far the melody swings (1 = its own)                      loud   energy (+0.5 is about +4 dB)
        pause  extra silence after the phrase, in seconds
    marks inside the words:   *word*  strong stress (higher, longer, louder)      _word_  light stress
                              ~word~  dark stress (lower, longer, louder)         ^word^  the voice rises on it and stays open
A storyteller, not a list: phrases lean into the next one, the turn of each sentence (so, but, until, because) is heard, and the pauses are short.
"""

DIRECTION = {
    "hook": [("This _stone_ *refuses*", dict(rate=1.01, range=1.4, pitch=0.3, loud=0.1)), ("to spin *clockwise,*", dict(rate=1.01, range=1.4, pitch=0.1, pause=0.05)), ("so it ~stops,~", dict(rate=1.01, range=1.35, pitch=0.1, pause=0.03)), ("*shakes*", dict(rate=1.00, range=1.35, pitch=0.3)), ("and turns itself *around.*", dict(rate=1.01, range=1.4, pitch=0.2, pause=0.12))],
    "both": [("But if you spin it the *other* way,", dict(rate=1.04, range=1.4, pitch=0.3)), ("it just keeps _going,_", dict(rate=1.03, range=1.3, pitch=0.1)), ("like any *ordinary* stone.", dict(rate=1.04, range=1.3, pitch=-0.1, pause=0.14))],
    "axe": [("Some *prehistoric* stone _axes_", dict(rate=1.03, range=1.35, pitch=0.2)), ("do the *same* thing,", dict(rate=1.03, range=1.35, pitch=0.1)), ("and *nobody* could _explain_ it", dict(rate=1.04, range=1.4, pitch=0.2)), ("until *1896,*", dict(rate=1.04, range=1.3, pitch=0.1)), ("when a _physicist_ found the ~secret~", dict(rate=1.04, range=1.35, pitch=-0.1)), ("*underneath.*", dict(rate=0.98, range=1.35, pitch=-0.2, pause=0.16))],
    "flat": [("So let's *build* one", dict(rate=1.03, range=1.4, pitch=0.4)), ("from the _bottom_ up,", dict(rate=1.03, range=1.3, pitch=0.1)), ("starting with a *flat* base,", dict(rate=1.03, range=1.35, pitch=0.2)), ("which just ~scrapes~ along and _stops._", dict(rate=1.01, range=1.35, pitch=-0.3, pause=0.16))],
    "round": [("If we *round* that base,", dict(rate=1.03, range=1.4, pitch=0.3)), ("the stone _balances_ on one *small* point,", dict(rate=1.04, range=1.35, pitch=0.1)), ("so now it can *spin* and *rock,*", dict(rate=1.03, range=1.4, pitch=0.3)), ("but it still ~never~ turns _back._", dict(rate=1.01, range=1.35, pitch=-0.2, pause=0.16))],
    "twist": [("The *trick* is to *twist* the curve", dict(rate=1.03, range=1.4, pitch=0.3)), ("by about *five* degrees,", dict(rate=1.03, range=1.35, pitch=0.2)), ("so that it no longer lines _up_", dict(rate=1.04, range=1.3, pitch=0.1)), ("with the *weight* above it.", dict(rate=1.02, range=1.3, pitch=-0.1, pause=0.16))],
    "push": [("Now each time the stone *rocks,*", dict(rate=1.03, range=1.4, pitch=0.3)), ("the table *pushes* it slightly *sideways,*", dict(rate=1.03, range=1.35, pitch=0.1)), ("and that push *always* turns it", dict(rate=1.03, range=1.4, pitch=0.3)), ("the *same* way.", dict(rate=1.00, range=1.35, pitch=0.0, pause=0.16))],
    "fight": [("So when it spins the ~wrong~ way,", dict(rate=1.03, range=1.4, pitch=0.2)), ("every *rock* slows it _down,_", dict(rate=1.03, range=1.35, pitch=-0.1)), ("and the *energy* it loses", dict(rate=1.03, range=1.35, pitch=0.3)), ("makes the rocking even *stronger.*", dict(rate=1.02, range=1.4, pitch=0.4, loud=0.15, pause=0.16))],
    "back": [("Soon the spin is ~gone,~", dict(rate=1.00, range=1.35, pitch=-0.3, pause=0.05)), ("but the stone is *still* _rocking,_", dict(rate=1.03, range=1.4, pitch=0.3)), ("so the *same* pushes carry _on_", dict(rate=1.03, range=1.35, pitch=0.2)), ("and turn it *around.*", dict(rate=1.01, range=1.4, pitch=0.2, pause=0.22))],
    "name": [("It's called a *rattleback,*", dict(rate=1.00, range=1.4, pitch=0.1, pause=0.04)), ("and if you just *tap* one end,", dict(rate=1.03, range=1.35, pitch=0.2)), ("the rocking _alone_ will make it *turn,*", dict(rate=1.03, range=1.35, pitch=0.2)), ("but only ever *one* way,", dict(rate=1.01, range=1.35, pitch=-0.1)), ("^because^", dict(rate=0.98, range=1.3, pitch=0.2))],
}
