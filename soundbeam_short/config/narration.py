"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

One story: an impossible demonstration at a small party, then the engineering, problem by problem: sound spreads (tiny waves
from many discs that push together make a beam), the beam can't be heard (a circuit presses the song onto it), and the air turns it back into music. The last line asks what the long video answers, and flows back into the hook.
"""

BEATS = [
    ("hook", "At this party, only one person can clearly hear the music, even though everyone is standing in the same room."),
    ("step", "And if she takes one step to the side, it almost disappears."),
    ("spread", "An ordinary speaker can't do that, because most of its waves are longer than the speaker is wide, so they spread out and fill the room."),
    ("tiny", "But smaller waves spread less, so this panel is packed with tiny discs that shake 40,000 times a second, and each wave is smaller than a fingernail."),
    ("array", "And because they all push together, the waves add up straight ahead and cancel out at the sides, like a flashlight made of sound."),
    ("silent", "But it's far too high for human ears, so nobody hears a thing."),
    ("load", "So a circuit turns this ultrasound up and down in the exact shape of the song, and the music hides inside it."),
    ("air", "Then the air does something strange, because in a wave this strong, the peaks move slightly faster than the dips, so the wave bends out of shape, and the music comes back out."),
    ("where", "So it isn't the panel that makes the music, it's the air itself, all the way along the beam."),
    ("use", "Museums already use it, so one exhibit can talk to you while the next one stays quiet."),
    ("end", "So why doesn't every home have one?"),
]
