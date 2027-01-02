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
    # brisk and matter-of-fact, then the odd thing, then a real question
    "hook": [("To help power _Google's_ data centers,", dict(rate=1.08, range=1.35, pitch=0.3)), ("engineers drilled a *mile* and a half ~underground.~", dict(rate=1.04, range=1.45, pitch=0.2, pause=0.05)),
             ("Then they turned the drills *sideways.*", dict(rate=1.00, range=1.5, pitch=0.5, loud=0.1, pause=0.06)), ("But ^why?^", dict(rate=0.95, range=1.5, pitch=0.6, pause=0.10))],
    "heat": [("The _deeper_ you drill, the *hotter* the rock gets,", dict(rate=1.08, range=1.4, pitch=0.2)), ("and under the _Nevada_ desert,", dict(rate=1.08, range=1.3, pitch=0.0)),
             ("it's as hot as a *baking* _oven,_", dict(rate=1.02, range=1.45, pitch=0.3, pause=0.03)), ("day and _night._", dict(rate=1.00, range=1.3, pitch=-0.2, pause=0.05))],
    # hopeful: the easy idea
    "idea": [("So if water went down ~cold~ and came back up *hot,*", dict(rate=1.07, range=1.45, pitch=0.3, pause=0.02)), ("you'd have _power_ that *never* waits", dict(rate=1.07, range=1.4, pitch=0.3)), ("for the _sun_ or the _wind._", dict(rate=1.04, range=1.3, pitch=0.0, pause=0.07))],
    "solid": [("But this rock is ~solid,~", dict(rate=1.02, range=1.35, pitch=-0.3, loud=0.1, pause=0.03)), ("so the water has _nowhere_ to go,", dict(rate=1.06, range=1.3, pitch=0.0, pause=0.03)), ("until you pump it in *hard* enough to *crack* the rock,", dict(rate=1.05, range=1.5, pitch=0.4, loud=0.15, pause=0.03)),
              ("and send in _sand_ to hold the cracks *open.*", dict(rate=1.06, range=1.4, pitch=0.2, pause=0.07))],
    "straight": [("But a well that goes ~straight~ down", dict(rate=1.07, range=1.35, pitch=0.0)), ("only meets a _few_ of those cracks,", dict(rate=1.06, range=1.35, pitch=0.1, pause=0.02)), ("so the rock around them soon ~loses~ its heat.", dict(rate=1.03, range=1.3, pitch=-0.3, pause=0.09))],
    # the heart: the answer to the hook, leaning in
    "sideways": [("And *that's* why they turned *sideways,*", dict(rate=1.00, range=1.55, pitch=0.5, loud=0.1, pause=0.05)), ("because a well lying _flat_ in the hot rock", dict(rate=1.05, range=1.35, pitch=0.1)), ("can open _crack_ after *crack* after *crack,*", dict(rate=1.00, range=1.5, pitch=0.5, pause=0.03)),
                 ("like the fins of a *giant* _radiator._", dict(rate=1.02, range=1.45, pitch=0.3, pause=0.08))],
    "pair": [("Then a *second* well right _next_ to it", dict(rate=1.09, range=1.4, pitch=0.3)), ("catches the water once it has _squeezed_ through,", dict(rate=1.07, range=1.35, pitch=0.1)), ("and brings it up *hot.*", dict(rate=1.02, range=1.45, pitch=0.3, pause=0.07))],
    "turbine": [("That's still too ~cool~ for an ordinary steam turbine,", dict(rate=1.08, range=1.35, pitch=-0.1, pause=0.02)), ("so it heats a *second* liquid that boils more _easily,_", dict(rate=1.07, range=1.4, pitch=0.3)), ("and that vapor *spins* the turbine,", dict(rate=1.05, range=1.45, pitch=0.4, pause=0.02)),
                ("while the water goes back ~down.~", dict(rate=1.06, range=1.3, pitch=-0.2, pause=0.07))],
    "cool": [("But rock passes heat on ~slowly,~", dict(rate=1.03, range=1.3, pitch=-0.2, pause=0.02)), ("so _year_ after _year,_ the cracks cool ~down,~", dict(rate=1.05, range=1.3, pitch=-0.3, pause=0.05)), ("and that's why the _newest_ wells are *longer,*", dict(rate=1.07, range=1.45, pitch=0.4)),
             ("with *more* cracks and more *room* between them.", dict(rate=1.06, range=1.4, pitch=0.2, pause=0.07))],
    # does not land: it runs back into the hook
    "end": [("And they're drilling them in _Utah_ right *now,*", dict(rate=1.07, range=1.4, pitch=0.3, pause=0.02)), ("for the *very* same ^reason:^", dict(rate=1.04, range=1.35, pitch=0.3))],
}
