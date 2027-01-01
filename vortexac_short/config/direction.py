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
    # a real question: the wonder first, then the catch
    "hook": [("If this *tiny* tube can produce ~freezing~ air", dict(rate=1.06, range=1.45, pitch=0.4)), ("without a *single* moving part,", dict(rate=1.08, range=1.4, pitch=0.3)),
             ("why aren't we _using_ it instead of *air* conditioners?", dict(rate=1.10, range=1.45, pitch=0.5, loud=0.1, pause=0.06))],
    # leaning in, following the hose
    "source": [("The first problem is at the *other* end of its _hose,_", dict(rate=1.09, range=1.35, pitch=0.1, pause=0.03)), ("because it leads back to a *compressor,*", dict(rate=1.07, range=1.4, pitch=0.3, pause=0.10)),
               ("and that's where all the *moving* parts", dict(rate=1.10, range=1.4, pitch=0.3)), ("and the *electricity* were ~hiding.~", dict(rate=1.06, range=1.35, pitch=-0.1, pause=0.06))],
    "jet": [("The second is that _cold_ isn't the same as *cooling,*", dict(rate=1.07, range=1.4, pitch=0.2, pause=0.03)), ("because this freezing jet is so *thin*", dict(rate=1.11, range=1.35, pitch=0.3)), ("that the room hardly ~notices~ it,", dict(rate=1.09, range=1.35, pitch=-0.2, pause=0.02)),
            ("while an air conditioner's breeze is _milder,_", dict(rate=1.13, range=1.3, pitch=0.1)), ("but there's *ten* times more of it.", dict(rate=1.06, range=1.45, pitch=0.5, pause=0.06))],
    "moves": [("And the third is the *bill,*", dict(rate=1.06, range=1.4, pitch=0.1, pause=0.03)), ("because an air conditioner doesn't _make_ cold,", dict(rate=1.10, range=1.35, pitch=0.2)), ("it only *moves* heat.", dict(rate=1.04, range=1.45, pitch=0.3, loud=0.1, pause=0.08))],
    "cycle": [("Indoors, a cold _liquid_ soaks up heat", dict(rate=1.10, range=1.35, pitch=0.1)), ("until it *boils,*", dict(rate=1.05, range=1.45, pitch=0.5, pause=0.04)), ("then a _small_ compressor pushes the vapour *outside,*", dict(rate=1.11, range=1.35, pitch=0.2)),
              ("where it gives that heat *away*", dict(rate=1.08, range=1.4, pitch=0.3)), ("and turns _liquid_ again.", dict(rate=1.07, range=1.3, pitch=-0.1, pause=0.06))],
    "bill": [("So it moves *three* times more energy than it _uses,_", dict(rate=1.08, range=1.4, pitch=0.3, pause=0.03)), ("but for the _same_ cooling,", dict(rate=1.07, range=1.35, pitch=-0.1)), ("the tube would need as much electricity", dict(rate=1.11, range=1.3, pitch=0.1)),
             ("as *thirty* air conditioners.", dict(rate=1.02, range=1.5, pitch=0.5, loud=0.15, pause=0.10))],
    "why": [("So why does the tube exist at ^all?^", dict(rate=1.06, range=1.45, pitch=0.3, pause=0.06)), ("Because factories _already_ have compressed air in their pipes,", dict(rate=1.13, range=1.35, pitch=0.2)), ("so it can chill a *cutting* tool,", dict(rate=1.10, range=1.35, pitch=0.3)),
            ("or a cabinet of hot _electronics,_", dict(rate=1.11, range=1.3, pitch=0.1)), ("right *where* it's needed,", dict(rate=1.07, range=1.35, pitch=0.2)), ("with *nothing* to wear out.", dict(rate=1.06, range=1.4, pitch=0.1, pause=0.07))],
    "end": [("So it isn't a _bad_ air conditioner,", dict(rate=1.10, range=1.35, pitch=0.0)), ("it's a *good* answer to a ~different~ problem,", dict(rate=1.06, range=1.4, pitch=0.2, pause=0.04)), ("and that's what to say when someone ^asks,^", dict(rate=1.07, range=1.4, pitch=0.3, pause=0.04))],
}
