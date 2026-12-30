"""
config/direction.py -- how the script is performed. Each beat is a list of phrases that together are the beat's text, word for word:

    ("words of the phrase", {rate, pitch, range, loud, pause})
        rate   pace (1 = Kokoro's own at style.VOICE_SPEED; 0.9 slower)      pitch  the whole phrase up or down, in semitones
        range  how far the melody swings (1 = its own)                      loud   energy (+0.5 is about +4 dB)
        pause  extra silence after the phrase, in seconds
    marks inside the words:   *word*  strong stress (higher, longer, louder)      _word_  light stress
                              ~word~  dark stress (lower, longer, louder)         ^word^  the voice rises on it and stays open

The long pauses belong to the music: the listener walks into the beam, out of it, and back.
"""

DIRECTION = {
    # plain and quick, then the odd one out; the music blooms in the pause
    "hook": [("At this *party,*", dict(rate=1.02, range=1.35, pitch=0.3)), ("only *one* person can _clearly_ hear the *music,*", dict(rate=0.97, range=1.45, pitch=0.5, pause=0.12)), ("even though *everyone* is standing in the _same_ room.", dict(rate=1.06, range=1.35, pitch=0.2, pause=0.55))],
    # as if telling her where to go; the music goes with her
    "step": [("And if she takes _one_ step to the *side,*", dict(rate=0.98, range=1.3, pitch=0.2, pause=0.30)), ("it _almost_ ~disappears.~", dict(rate=0.90, range=1.2, pitch=-0.8, loud=-0.2, pause=0.55))],
    # matter of fact; the sentence spreads like the sound
    "spread": [("An _ordinary_ speaker *can't* do that,", dict(rate=1.06, range=1.35, pitch=0.3)), ("because most of its waves are *longer* than the speaker is _wide,_", dict(rate=1.07, range=1.35, pitch=0.2)),
               ("so they *spread* out and fill the *room.*", dict(rate=1.00, range=1.3, pitch=0.1, pause=0.04))],
    "tiny": [("But *smaller* waves spread _less,_", dict(rate=0.99, range=1.4, pitch=0.5)), ("so this panel is packed with *tiny* discs", dict(rate=1.04, range=1.35, pitch=0.2)), ("that shake *40,000* times a second,", dict(rate=1.00, range=1.4, pitch=0.3)),
             ("and each wave is _smaller_ than a *fingernail.*", dict(rate=1.03, range=1.35, pitch=0.3, pause=0.04))],
    # building up, then the picture everybody knows
    "array": [("And because they all push *together,*", dict(rate=1.02, range=1.35, pitch=0.3)), ("the waves *add* up _straight_ ahead", dict(rate=1.00, range=1.4, pitch=0.4)), ("and ~cancel~ out at the sides,", dict(rate=1.02, range=1.25, pitch=-0.2)),
              ("like a *flashlight* made of _sound._", dict(rate=0.98, range=1.4, pitch=0.4, pause=0.05))],
    # the let-down, then real silence
    "silent": [("But it's far too *high* for human ears,", dict(rate=1.03, range=1.4, pitch=0.6)), ("so ~nobody~ hears a _thing._", dict(rate=0.92, range=1.2, pitch=-0.6, loud=-0.2, pause=0.50))],
    # leaning in with the trick
    "load": [("So a *circuit* turns this ultrasound *up* and ~down~", dict(rate=0.99, range=1.4, pitch=0.2)), ("in the _exact_ shape of the *song,*", dict(rate=1.00, range=1.35, pitch=0.2)), ("and the music *hides* _inside_ it.", dict(rate=0.98, range=1.3, pitch=0.0, pause=0.05))],
    # wonder; it gathers pace to the release
    "air": [("Then the *air* does something _strange,_", dict(rate=0.93, range=1.4, pitch=0.2, pause=0.04)), ("because in a wave _this_ strong,", dict(rate=1.06, range=1.25, pitch=-0.1)), ("the *peaks* move slightly _faster_ than the ~dips,~", dict(rate=0.98, range=1.4, pitch=0.3)),
            ("so the wave *bends* out of shape,", dict(rate=0.98, range=1.35, pitch=0.2, pause=0.05)), ("and the *music* comes back _out._", dict(rate=0.94, range=1.4, pitch=0.5, pause=0.70))],
    "where": [("So it isn't the *panel* that makes the music,", dict(rate=1.03, range=1.35, pitch=0.2)), ("it's the *air* _itself,_", dict(rate=0.93, range=1.45, pitch=0.5)), ("*all* the way along the beam.", dict(rate=0.98, range=1.3, pitch=0.1, pause=0.08))],
    "use": [("_Museums_ already *use* it,", dict(rate=1.0, range=1.3, pitch=0.2)), ("so _one_ exhibit can *talk* to you", dict(rate=1.02, range=1.35, pitch=0.4)), ("while the *next* one stays ~quiet.~", dict(rate=0.94, range=1.25, pitch=-0.4, loud=-0.1, pause=0.10))],
    # an honest question, left open
    "end": [("So why doesn't *every* _home_ have ^one?^", dict(rate=0.94, range=1.45, pitch=0.4, pause=0.85))],
}
