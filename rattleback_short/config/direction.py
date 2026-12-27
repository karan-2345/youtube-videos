"""
config/direction.py -- how the script is performed. Each beat is a list of phrases that together are the beat's text, word for word:

    ("words of the phrase", {rate, pitch, range, loud, pause})
        rate   pace (1 = Kokoro's own at style.VOICE_SPEED; 0.9 slower)      pitch  the whole phrase up or down, in semitones
        range  how far the melody swings (1 = its own)                      loud   energy (+0.5 is about +4 dB)
        pause  extra silence after the phrase, in seconds
    marks inside the words:   *word*  strong stress (higher, longer, louder)      _word_  light stress
                              ~word~  dark stress (lower, longer, louder)         ^word^  the voice rises on it and stays open
A documentary voice: calm, close, curious. The pauses belong to the picture (the stop, the tap).
"""

DIRECTION = {
    "hook": [("This _stone_ can *reverse*", dict(rate=1.06, range=1.35, pitch=0.2)), ("its own _spin._", dict(rate=1.02, range=1.25, pause=0.10)), ("Watch *closely.*", dict(rate=0.98, range=1.3, pitch=-0.1, pause=1.05))],
    "both": [("Strangely,", dict(rate=1.0, range=1.35, pitch=0.3)), ("it only does this", dict(rate=1.08, range=1.2)), ("when spun in *one* _direction._", dict(rate=1.02, range=1.4, pitch=0.2, pause=0.95))],
    "under": [("The ~secret~ is _underneath,_", dict(rate=1.03, range=1.35, pitch=-0.2, pause=0.12)), ("because its *curved* base", dict(rate=1.05, range=1.3, pitch=0.3)), ("is *twisted* _slightly_ out of line", dict(rate=1.02, range=1.35, pitch=0.2)), ("with its *weight.*", dict(rate=1.0, range=1.3, pause=0.30))],
    "touch": [("So when it spins the ~wrong~ way,", dict(rate=1.06, range=1.35)), ("_friction_ at this *tiny* contact point", dict(rate=1.03, range=1.35, pitch=0.3)), ("*nudges* it,", dict(rate=1.0, range=1.35, pitch=0.3, pause=0.05)), ("and the stone starts to *rock.*", dict(rate=1.03, range=1.35, pause=0.18))],
    "drain": [("As the rocking *grows,*", dict(rate=1.03, range=1.35, pitch=0.3)), ("it takes *energy* from the _spin,_", dict(rate=1.04, range=1.35, pitch=0.2)), ("until the spin runs ~out.~", dict(rate=0.98, range=1.3, pitch=-0.4, pause=0.55))],
    "back": [("But the stone is *still* _rocking,_", dict(rate=1.03, range=1.4, pitch=0.3, pause=0.06)), ("and the _same_ twist", dict(rate=1.05, range=1.3, pitch=0.1)), ("turns that rocking into *spin,*", dict(rate=1.03, range=1.35, pitch=0.3, pause=0.06)), ("the *other* _way._", dict(rate=0.99, range=1.35, pitch=0.1, pause=1.15))],
    "name": [("This is called a *rattleback.*", dict(rate=0.98, range=1.35, pitch=0.1, pause=1.0)), ("Even a *gentle* rocking motion", dict(rate=1.02, range=1.35, pitch=0.3)), ("can make it _spin._", dict(rate=0.99, range=1.25, pitch=-0.1, pause=1.7))],
}
