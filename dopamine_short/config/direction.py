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
    # close and secret, then the switch: bright and quick on "flies", heavy and slow on "stops"
    "hook": [("*Imagine* a _switch_", dict(rate=0.93, range=1.35, pitch=0.2)), ("inside your *head:*", dict(rate=0.92, range=1.35, pitch=0.1, pause=0.06)), ("flick it ^up^", dict(rate=1.0, range=1.3, pitch=0.6)), ("and time *flies,*", dict(rate=1.08, range=1.45, pitch=0.9, loud=0.1, pause=0.06)),
             ("flick it ~down~", dict(rate=0.92, range=1.2, pitch=-0.4)), ("and time _almost_ ~stops.~", dict(rate=0.80, range=1.25, pitch=-0.8, pause=0.12))],
    # the reveal: it is real, and it has a name
    "name": [("Scientists have *already* flicked it", dict(rate=1.03, range=1.4, pitch=0.5)), ("in _mice,_", dict(rate=0.98, range=1.25, pitch=0.2, pause=0.03)), ("and it runs on a chemical called", dict(rate=1.02, range=1.2, pitch=-0.1)), ("*dopamine.*", dict(rate=0.86, range=1.45, pitch=0.3, loud=0.1, pause=0.10))],
    "sense": [("You have *eyes* for light", dict(rate=1.03, range=1.35, pitch=0.3)), ("and *ears* for sound,", dict(rate=1.03, range=1.35, pitch=0.4)), ("but no _organ_ for ~time,~", dict(rate=0.93, range=1.3, pitch=-0.4, pause=0.05)), ("so your brain has to *guess.*", dict(rate=0.97, range=1.4, pitch=0.2, pause=0.06))],
    # it drags in the waiting room and runs away with the friend
    "guess": [("And the guess _slips,_", dict(rate=1.0, range=1.3)), ("because a minute ~crawls~", dict(rate=0.84, range=1.2, pitch=-0.7)), ("in a _waiting_ room,", dict(rate=0.88, range=1.2, pitch=-0.5, pause=0.05)), ("but *disappears*", dict(rate=1.08, range=1.45, pitch=0.9)), ("when you _laugh_ with a friend.", dict(rate=1.08, range=1.4, pitch=0.6, pause=0.06))],
    # going down into the dark
    "place": [("The _reason_ hides *deep* in your brain,", dict(rate=0.97, range=1.3, pitch=-0.2)), ("in *two* patches so ~dark~", dict(rate=0.95, range=1.3, pitch=-0.3)), ("that they are called the ~black~ _substance._", dict(rate=0.90, range=1.25, pitch=-0.7, loud=-0.1, pause=0.09))],
    "cell": [("Their cells make _dopamine,_", dict(rate=1.03, range=1.3, pitch=0.3)), ("and each one *branches* out", dict(rate=1.0, range=1.35, pitch=0.3)), ("into more than a *million* connections.", dict(rate=0.95, range=1.45, pitch=0.6, pause=0.07))],
    # the experiment: a storyteller's pace
    "test": [("So researchers in _Lisbon_", dict(rate=1.05, range=1.25, pitch=0.1)), ("taught mice to listen to *two* beeps,", dict(rate=1.03, range=1.4, pitch=0.5, pause=0.03)), ("and choose whether the gap was _short_ or ^long.^", dict(rate=1.02, range=1.35, pitch=0.2, pause=0.06))],
    "on": [("Then they made those cells *obey* light,", dict(rate=1.0, range=1.35, pitch=0.2, pause=0.03)), ("and when a _flash_ switched them *on,*", dict(rate=1.04, range=1.4, pitch=0.5, loud=0.1, pause=0.03)), ("the _same_ gap seemed *shorter,*", dict(rate=1.05, range=1.4, pitch=0.5)), ("as if time had _flown._", dict(rate=1.06, range=1.35, pitch=0.5, pause=0.06))],
    "off": [("But when the light ~silenced~ them,", dict(rate=0.95, range=1.25, pitch=-0.5, loud=-0.1, pause=0.04)), ("that gap seemed ~longer,~", dict(rate=0.88, range=1.25, pitch=-0.5)), ("because time was ~dragging.~", dict(rate=0.80, range=1.2, pitch=-0.9, pause=0.08))],
    # it is about us now
    "human": [("And when _patients_ judged time", dict(rate=1.03, range=1.3, pitch=0.2)), ("while *awake* during brain surgery,", dict(rate=1.0, range=1.45, pitch=0.5, pause=0.03)), ("moments with a quick _surge_ of dopamine", dict(rate=1.06, range=1.3, pitch=0.2)), ("seemed *shorter* ~too.~", dict(rate=0.94, range=1.35, pitch=0.1, pause=0.08))],
    # warm
    "fun": [("Dopamine *jumps*", dict(rate=1.0, range=1.45, pitch=0.7)), ("when life turns out _better_ than expected,", dict(rate=1.04, range=1.35, pitch=0.4, pause=0.02)), ("which _may_ be why the *best* evenings", dict(rate=1.0, range=1.35, pitch=0.3)), ("end too ~soon.~", dict(rate=0.86, range=1.25, pitch=-0.3, pause=0.10))],
    # a smile, then back to the beginning
    "end": [("So if _this_ minute flew by,", dict(rate=1.02, range=1.35, pitch=0.4)), ("don't blame the *clock,*", dict(rate=0.98, range=1.35, pitch=0.2, pause=0.04)), ("because the _switch_ was inside your ~head~", dict(rate=0.97, range=1.3, pitch=-0.1)), ("all _along._", dict(rate=0.90, range=1.3, pitch=-0.3, pause=0.05))],
}
