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
    # close and confidential, then the word "die" falls; the companies come in with disbelief; "kill" is dark
    "hook": [("This _light_ _bulb_", dict(rate=0.94, range=1.25)), ("is about to ~die~", dict(rate=0.90, range=1.2, pause=0.04)), ("*right* on time,", dict(rate=0.92, range=1.3, pitch=0.4, pause=0.02)),
             ("because in _1924,_", dict(rate=1.05, range=1.15, pitch=-0.3)), ("the *companies* that _made_ it", dict(rate=0.98, range=1.35, pitch=0.6)),
             ("agreed to ~kill~ it", dict(rate=0.90, range=1.1, pitch=-0.4)), ("after 1,000 *hours.*", dict(rate=0.90, range=1.25, pitch=-0.2, pause=0.10))],
    # easy, then a knowing smile
    "before": [("Until then,", dict(rate=1.0, range=1.2, pitch=0.3)), ("a bulb could burn for *2,000* hours,", dict(rate=1.02, range=1.35, pitch=0.6)),
               ("and *nobody* buys a new one", dict(rate=1.04, range=1.35, pitch=0.5)), ("while the _old_ one still ^works,^", dict(rate=1.0, range=1.3, pitch=0.2))],
    # it speeds up as things get worse, drops for the numbers, then a slow secret
    "deal": [("so when sales at _Osram_ *crashed*", dict(rate=1.04, range=1.3, pitch=0.5, loud=0.1)), ("from 63 _million_ bulbs", dict(rate=1.05, range=1.2, pitch=0.3)), ("to ~28~ million in *one* year,", dict(rate=0.98, range=1.3, pitch=-0.4, pause=0.02)),
             ("the world's _biggest_ bulb makers", dict(rate=1.05, range=1.25)), ("met in Geneva,", dict(rate=0.98, range=1.2, pitch=-0.2, pause=0.05)), ("and made a ~deal.~", dict(rate=0.86, range=1.15, pitch=-0.8, pause=0.12))],
    # outrage building to the fine
    "fine": [("*Every* factory had to send in its bulbs to be tested,", dict(rate=1.06, range=1.3, pitch=0.2)), ("and if they lived too *long,*", dict(rate=0.96, range=1.4, pitch=0.7, pause=0.05)), ("_you_ paid a *fine.*", dict(rate=0.90, range=1.35, pitch=0.2, pause=0.08))],
    "heat": [("So engineers who had spent _years_", dict(rate=1.05, range=1.2)), ("making bulbs last *longer*", dict(rate=1.02, range=1.35, pitch=0.5)), ("now made them die ~sooner,~", dict(rate=0.93, range=1.25, pitch=-0.5, pause=0.03)), ("by running them *hotter,*", dict(rate=0.95, range=1.35, pitch=0.3))],
    # the pace climbs with the heat, then holds its breath before the snap
    "snap": [("because the *hotter* the wire,", dict(rate=1.02, range=1.3, pitch=0.2)), ("the _faster_ its atoms fly off,", dict(rate=1.08, range=1.35, pitch=0.7, loud=0.1)), ("until it wears _thin_ in one spot,", dict(rate=0.95, range=1.2, pitch=0.2, pause=0.16)), ("and *snaps.*", dict(rate=0.88, range=1.4, pitch=0.6, loud=0.25, pause=0.18))],
    "result": [("Soon the average bulb had lost a *third* of its life,", dict(rate=1.03, range=1.3, pitch=-0.1)), ("and they were selling *85* _million_ *more*", dict(rate=1.0, range=1.4, pitch=0.6)), ("a year.", dict(rate=0.93, range=1.2, pitch=0.1, pause=0.06))],
    # fair and light, then leaning in, almost a whisper
    "mire": [("They said hotter bulbs give *more* light for your money,", dict(rate=1.06, range=1.3, pitch=0.5)), ("which _is_ true,", dict(rate=0.98, range=1.3, pitch=0.2, pause=0.06)), ("but in ~private,~", dict(rate=0.90, range=1.1, pitch=-1.2, loud=-0.35, pause=0.06)),
             ("one boss warned them *never* to sink back", dict(rate=0.96, range=1.25, pitch=-0.8, loud=-0.2)), ("into the ~mire~", dict(rate=0.86, range=1.15, pitch=-1.0, loud=-0.1)), ("of _long-life_ lamps.", dict(rate=0.90, range=1.2, pitch=-0.9, loud=-0.1, pause=0.12))],
    # warm wonder
    "escape": [("War broke up the club,", dict(rate=1.02, range=1.2, pitch=-0.3)), ("but a bulb switched on in _1901_", dict(rate=1.0, range=1.3, pitch=0.5)),
               ("is *still* glowing in _California,_", dict(rate=0.90, range=1.45, pitch=0.8, pause=0.06)),
               ("because it burns so _gently_", dict(rate=0.95, range=1.25, pitch=0.2, loud=-0.15)), ("that its wire _hardly_ wears away.", dict(rate=0.95, range=1.25, loud=-0.1, pause=0.06))],
    "end": [("~Yours~ never got that *chance,*", dict(rate=0.90, range=1.25, pitch=-0.3, pause=0.03)), ("^so^", dict(rate=0.90, range=1.1))],
}
