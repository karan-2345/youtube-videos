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
    # quiet wonder: "never" is the word, "air" is the punch
    "hook": [("These two _gears_", dict(rate=0.98, range=1.25, pitch=0.2)), ("*never* touch,", dict(rate=0.92, range=1.45, pitch=0.5, loud=0.1, pause=0.05)), ("yet _one_ is turning the other", dict(rate=1.04, range=1.3, pitch=0.2)), ("through *nothing* but _air._", dict(rate=0.92, range=1.4, pitch=0.2, loud=0.05, pause=0.10))],
    # a little grim, faster and faster into the grinding
    "teeth": [("Normal gears push _tooth_ against _tooth,_", dict(rate=1.05, range=1.25, pitch=-0.1)), ("but all that ~rubbing~", dict(rate=1.0, range=1.3, pitch=-0.2)), ("makes *heat,*", dict(rate=1.0, range=1.35, pitch=0.4)), ("needs *oil,*", dict(rate=1.02, range=1.35, pitch=0.5)), ("and slowly ~grinds~ the metal _away._", dict(rate=0.93, range=1.3, pitch=-0.4, pause=0.05))],
    "swap": [("So we _swap_ the teeth for *magnets,*", dict(rate=1.02, range=1.4, pitch=0.5, pause=0.02)), ("and because _opposite_ poles *pull*", dict(rate=1.03, range=1.35, pitch=0.2)), ("and _matching_ poles *push,*", dict(rate=1.03, range=1.4, pitch=0.4)), ("one wheel *drags* the other", dict(rate=1.03, range=1.35, pitch=0.3)), ("without _contact._", dict(rate=0.95, range=1.3, pitch=-0.1, pause=0.04))],
    "weak": [("But only the _few_ magnets", dict(rate=1.03, range=1.3, pitch=-0.2)), ("next to the gap do any _work,_", dict(rate=1.05, range=1.25)), ("so the grip is ~weak.~", dict(rate=0.94, range=1.3, pitch=-0.5, pause=0.03))],
    "inside": [("So we put one wheel *inside* the other,", dict(rate=1.03, range=1.4, pitch=0.5, pause=0.02)), ("and now *every* magnet", dict(rate=1.0, range=1.45, pitch=0.6, loud=0.1)), ("pulls at _once._", dict(rate=0.98, range=1.3, pitch=0.1, pause=0.03))],
    "same": [("The grip is *strong,*", dict(rate=1.0, range=1.35, pitch=0.3)), ("but now they're ~locked~ together,", dict(rate=1.0, range=1.3, pitch=-0.4)), ("and a gearbox has to *change* the _speed._", dict(rate=1.02, range=1.35, pitch=0.3, pause=0.04))],
    # building up a hope, then it falls flat
    "cancel": [("So we try a few *big* magnets inside", dict(rate=1.03, range=1.4, pitch=0.3)), ("and many _small_ ones outside,", dict(rate=1.04, range=1.35, pitch=0.5, pause=0.02)), ("but every big magnet", dict(rate=1.08, range=1.2, pitch=-0.2)), ("now _pushes_ as much as it _pulls,_", dict(rate=1.05, range=1.35, pitch=0.2)), ("so the forces ~cancel,~", dict(rate=1.0, range=1.3, pitch=-0.3)), ("and the outer ring just *sits* there.", dict(rate=0.95, range=1.35, pitch=-0.3, pause=0.08))],
    # leaning in: this is the secret
    "steel": [("The *trick* is a ring of _steel_ pieces", dict(rate=0.98, range=1.4, pitch=0.4)), ("that *never* moves,", dict(rate=0.95, range=1.4, pitch=0.2, pause=0.04)), ("because steel carries magnetism", dict(rate=1.05, range=1.25)), ("far *better* than air,", dict(rate=1.02, range=1.35, pitch=0.3)), ("so the pull now flows", dict(rate=1.05, range=1.25, pitch=0.2)), ("mostly to the small magnets that *help,*", dict(rate=1.03, range=1.4, pitch=0.5)), ("not the ones that ~fight.~", dict(rate=0.98, range=1.3, pitch=-0.3, pause=0.05))],
    "hop": [("As the inside turns,", dict(rate=1.02, range=1.25)), ("that pull *hops* from piece to piece,", dict(rate=1.02, range=1.45, pitch=0.5)), ("and each _hop_ nudges the outer ring", dict(rate=1.05, range=1.3, pitch=0.2)), ("a _little,_", dict(rate=0.98, range=1.3, pitch=0.3, pause=0.03)), ("so five and a half *quick* turns", dict(rate=1.06, range=1.4, pitch=0.5)), ("become one ~slow,~ *strong* turn.", dict(rate=0.90, range=1.4, pitch=-0.1, loud=0.1, pause=0.08))],
    "end": [("And if you *overload* it,", dict(rate=1.02, range=1.35, pitch=0.2)), ("no tooth can *snap,*", dict(rate=0.98, range=1.35, pitch=0.2, pause=0.02)), ("because the magnets just ~slip~", dict(rate=1.03, range=1.3, pitch=-0.1)), ("and catch _hold_ again,", dict(rate=1.03, range=1.35, pitch=0.4)), ("as if *nothing* had happened.", dict(rate=0.95, range=1.35, pitch=0.1, pause=0.02))],
}
