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
    # a secret told with delight; "no" is the word; the race is quick and the fight is heavy
    "hook": [("_Tesla_ invented a valve", dict(rate=1.02, range=1.25, pitch=0.2)), ("with *no* moving parts,", dict(rate=0.94, range=1.4, pitch=0.5, loud=0.1, pause=0.03)),
             ("just _twisted_ loops", dict(rate=1.0, range=1.3, pitch=0.2)), ("that let water *race* one way", dict(rate=1.08, range=1.4, pitch=0.6)), ("and ~fight~ it the _other._", dict(rate=0.92, range=1.3, pitch=-0.4, loud=0.1, pause=0.08))],
    "flap": [("The first ~problem~ is", dict(rate=1.04, range=1.2, pitch=-0.3)), ("that a normal one-way valve has a *flap,*", dict(rate=1.06, range=1.3, pitch=0.3)), ("and it _slams_ shut", dict(rate=1.0, range=1.3, pitch=0.2, loud=0.1)),
             ("again and *again*", dict(rate=1.0, range=1.35, pitch=0.5, loud=0.1)), ("until it wears ~out~ and *leaks.*", dict(rate=0.95, range=1.3, pitch=-0.2, pause=0.04))],
    "pipe": [("So we _throw_ the flap ^away,^", dict(rate=1.06, range=1.3, pitch=0.5)), ("but an ~empty~ pipe", dict(rate=1.0, range=1.2, pitch=-0.3)), ("lets water run *backwards*", dict(rate=1.02, range=1.4, pitch=0.3)), ("just as _easily._", dict(rate=0.95, range=1.25, pitch=-0.2, pause=0.02))],
    "walls": [("If we put *walls* in its way,", dict(rate=1.02, range=1.3, pitch=0.3)), ("they slow it _down,_", dict(rate=0.98, range=1.25, pitch=0.2)), ("but they slow the *good* direction ~too.~", dict(rate=0.97, range=1.4, pitch=-0.1, pause=0.04))],
    # the idea dawns
    "loop": [("So we keep the _middle_ *open*", dict(rate=1.0, range=1.35, pitch=0.4)), ("and carve a *loop* into the side,", dict(rate=0.98, range=1.35, pitch=0.5, pause=0.03)), ("because water going _forward_", dict(rate=1.05, range=1.25)), ("slides *straight* past it.", dict(rate=1.0, range=1.35, pitch=0.3, pause=0.03))],
    # it gathers speed round the loop and hits the wall on "head-on"
    "back": [("But when it tries to come *back,*", dict(rate=1.0, range=1.3, pitch=-0.2, pause=0.04)), ("it _shoots_ into the loop,", dict(rate=1.08, range=1.35, pitch=0.3)), ("swings *around,*", dict(rate=1.04, range=1.4, pitch=0.7)), ("and *crashes* right back", dict(rate=0.95, range=1.35, pitch=0.3, loud=0.25)), ("into the water ~behind~ it.", dict(rate=0.98, range=1.2, pitch=-0.4, pause=0.06))],
    "chain": [("One loop is too ~weak,~ though,", dict(rate=1.04, range=1.25, pitch=-0.3)), ("so we add _another_ on the other side,", dict(rate=1.05, range=1.3, pitch=0.3)), ("and *another,*", dict(rate=1.0, range=1.4, pitch=0.7, pause=0.03)), ("until *eleven* loops", dict(rate=0.95, range=1.4, pitch=0.6)), ("keep throwing the water back at _itself._", dict(rate=1.04, range=1.3, pitch=0.1, pause=0.04))],
    # honest, leaning in
    "leak": [("It still ~leaks,~", dict(rate=0.93, range=1.25, pitch=-0.6, pause=0.04)), ("because with a _steady_ flow,", dict(rate=1.04, range=1.25)), ("going backwards is only about *twice* as hard", dict(rate=1.04, range=1.35, pitch=0.2)), ("as going forwards.", dict(rate=1.0, range=1.2, pitch=-0.3, pause=0.04))],
    "pulse": [("So we send the water in quick *pulses,*", dict(rate=1.02, range=1.35, pitch=0.5)), ("and now every _push_ slides ahead", dict(rate=1.06, range=1.3, pitch=0.3)), ("while every ~pull~ gets tangled up,", dict(rate=1.0, range=1.3, pitch=-0.3)), ("which turns a simple _shake_", dict(rate=1.02, range=1.25, pitch=0.2)), ("into a *pump.*", dict(rate=0.90, range=1.45, pitch=0.6, pause=0.06))],
    "end": [("Tesla _patented_ it in 1920,", dict(rate=1.04, range=1.25, pitch=0.1)), ("and a *century* later", dict(rate=1.0, range=1.35, pitch=0.4)), ("it was built into a *phone's* _cooling_ system,", dict(rate=1.04, range=1.3, pitch=0.4)), ("because when _only_ the *water* moves,", dict(rate=0.97, range=1.35, pitch=0.2)), ("there is *nothing* left to wear out.", dict(rate=0.95, range=1.35, pitch=0.1, pause=0.02))],
}
