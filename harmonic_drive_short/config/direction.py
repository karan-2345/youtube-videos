"""
config/direction.py -- how the script is performed. Each beat is a list of phrases that together are the beat's text, word for word:

    ("words of the phrase", {rate, pitch, range, loud, pause})
        rate   pace (1 = Kokoro's own at style.VOICE_SPEED; 0.9 slower)      pitch  the whole phrase up or down, in semitones
        range  how far the melody swings (1 = its own)                      loud   energy (+0.5 is about +4 dB)
        pause  extra silence after the phrase, in seconds
    marks inside the words:   *word*  strong stress (higher, longer, louder)      _word_  light stress
                              ~word~  dark stress (lower, longer, louder)         ^word^  the voice rises on it and stays open
"""

# a beat that is not listed is read as Kokoro reads it by itself
DIRECTION = {
    "hook": [("This gear *bends*", dict(rate=1.01, pitch=-0.75, range=0.92, loud=-0.1)),
             ("to make _robots_ move", dict(rate=1.12, pitch=-0.45, range=0.88, loud=-0.06)),
             ("with incredible *precision.*", dict(rate=1.10, pitch=-0.94, range=0.84, loud=-0.1, pause=.056))],
    "puzzle": [("But *watch* the white _dot._", dict(rate=1.03, pitch=-0.76, range=0.89, loud=-0.12, pause=.075)),
               ("As the middle spins ^clockwise,^", dict(rate=1.12, pitch=-0.54, range=0.91, loud=-0.07)),
               ("the dot _creeps_ ~backwards.~", dict(rate=1.03, pitch=-0.88, range=0.85, loud=-0.1, pause=.087))],
    "open": [("To see ^why,^", dict(rate=1.06, pitch=-0.47, range=0.9, loud=-0.06)),
             ("take a _harmonic_ drive *apart.*", dict(rate=1.09, pitch=-0.8, range=0.88, loud=-0.08, pause=.038))],
    "shell": [("Inside a _rigid_ ring", dict(rate=1.11, pitch=-0.83, range=0.84, loud=-0.1)),
              ("sits a *thin* metal _cup_", dict(rate=1.04, pitch=-0.58, range=0.9, loud=-0.06)),
              ("with *teeth* around its rim.", dict(rate=1.12, pitch=-0.92, range=0.86, loud=-0.06))],
    "push": [("The motor turns an *oval* inside the cup,", dict(rate=1.1, pitch=-0.74, range=0.89, loud=-0.08)),
             ("_bending_ it until the teeth *mesh*", dict(rate=1.12, pitch=-0.46, range=0.9, loud=-0.07)),
             ("on *two* opposite _sides._", dict(rate=1.01, pitch=-0.79, range=0.84, loud=-0.09, pause=.045))],
    "travel": [("As the oval _spins,_", dict(rate=1.13, pitch=-0.8, range=0.86, loud=-0.08)),
               ("those two _contact_ points", dict(rate=1.11, pitch=-0.52, range=0.88, loud=-0.06)),
               ("*travel* around the ring.", dict(rate=1.10, pitch=-0.82, range=0.86, loud=-0.09, pause=.04))],
    "count": [("Now *count* the teeth.", dict(rate=1.04, pitch=-0.75, range=0.87, loud=-0.11, pause=.075)),
              ("The cup has _200,_", dict(rate=1.03, pitch=-0.51, range=0.91, loud=-0.07)),
              ("but the ring has *202.*", dict(rate=1.00, pitch=-0.68, range=0.89, loud=-0.08, pause=.081))],
    "step": [("So with the ring held _still,_", dict(rate=1.14, pitch=-0.83, range=0.85, loud=-0.1)),
             ("*one* turn of the oval", dict(rate=1.1, pitch=-0.51, range=0.91, loud=-0.08)),
             ("walks the cup ~back~", dict(rate=1.05, pitch=-0.87, range=0.86, loud=-0.08)),
             ("exactly *two* teeth.", dict(rate=1.03, pitch=-0.82, range=0.86, loud=-0.09, pause=.075))],
    "payoff": [("That means the motor turns", dict(rate=1.14, pitch=-0.76, range=0.85, loud=-0.1)),
               ("*100* times", dict(rate=.98, pitch=-0.48, range=0.92, loud=-0.06)),
               ("for just *one* turn", dict(rate=1.02, pitch=-0.75, range=0.87, loud=-0.08)),
               ("at the _joint._", dict(rate=1.06, pitch=-0.97, range=0.82, loud=-0.09, pause=.056))],
    "end": [("And that's ^how^", dict(rate=1.12, pitch=-0.61, range=0.89, loud=-0.09))],
}
