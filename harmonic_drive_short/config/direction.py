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
    "hook": [("This gear *bends*", dict(rate=1.01, pitch=.45, range=1.35)),
             ("to make _robots_ move", dict(rate=1.12, pitch=.25, range=1.24)),
             ("with incredible *precision.*", dict(rate=1.10, range=1.30, pause=.05))],
    "puzzle": [("But *watch* the white _dot._", dict(rate=1.03, pitch=.38, range=1.25, pause=.075)),
               ("As the middle spins ^clockwise,^", dict(rate=1.12, pitch=.32, range=1.25)),
               ("the dot _creeps_ ~backwards.~", dict(rate=1.03, pitch=-.32, range=1.32, pause=.085))],
    "open": [("To see ^why,^", dict(rate=1.06, range=1.32)),
             ("take a _harmonic_ drive *apart.*", dict(rate=1.09, pitch=.18, range=1.26, pause=.04))],
    "shell": [("Inside a _rigid_ ring", dict(rate=1.11, range=1.18)),
              ("sits a *thin* metal _cup_", dict(rate=1.04, pitch=.31, range=1.28)),
              ("with *teeth* around its rim.", dict(rate=1.12, range=1.25))],
    "push": [("The motor turns an *oval* inside the cup,", dict(rate=1.1, pitch=.24, range=1.26)),
             ("_bending_ it until the teeth *mesh*", dict(rate=1.12, range=1.32)),
             ("on *two* opposite _sides._", dict(rate=1.01, pitch=-.16, range=1.22, pause=.045))],
    "travel": [("As the oval _spins,_", dict(rate=1.13, range=1.23)),
               ("those two _contact_ points", dict(rate=1.11, pitch=.28, range=1.18)),
               ("*travel* around the ring.", dict(rate=1.10, range=1.27, pause=.04))],
    "count": [("Now *count* the teeth.", dict(rate=1.04, pitch=.33, range=1.22, pause=.075)),
              ("The cup has _200,_", dict(rate=1.03, range=1.21)),
              ("but the ring has *202.*", dict(rate=1.00, pitch=.35, range=1.28, pause=.07))],
    "step": [("So with the ring held _still,_", dict(rate=1.14, range=1.17)),
             ("*one* turn of the oval", dict(rate=1.1, pitch=.25, range=1.3)),
             ("walks the cup ~back~", dict(rate=1.05, range=1.3)),
             ("exactly *two* teeth.", dict(rate=1.03, pitch=-.12, range=1.32, pause=.075))],
    "payoff": [("That means the motor turns", dict(rate=1.14, pitch=.32, range=1.19)),
               ("*100* times", dict(rate=.98, pitch=.43, range=1.3)),
               ("for just *one* turn", dict(rate=1.02, range=1.34)),
               ("at the _joint._", dict(rate=1.06, pitch=-.35, range=1.15, pause=.05))],
    "end": [("And that's ^how^", dict(rate=1.12, pitch=.17, range=1.17))],
}
