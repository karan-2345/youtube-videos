"""
config/narration.py -- the script, one paragraph per beat; the captions show it word for word.

One story, told the way the channel tells it: the stone does something it shouldn't, so we build one ourselves, step by step, and every sentence starts from
what the last one left open (flat stops, round never turns back, twisted does). The last line runs straight into the first.
"""

BEATS = [
    ("hook", "This stone refuses to spin clockwise, so it stops, shakes and turns itself around."),
    ("both", "But if you spin it the other way, it just keeps going, like any ordinary stone."),
    ("axe", "Some prehistoric stone axes do the same thing, and nobody could explain it until 1896, when a physicist found the secret underneath."),
    ("flat", "So let's build one from the bottom up, starting with a flat base, which just scrapes along and stops."),
    ("round", "If we round that base, the stone balances on one small point, so now it can spin and rock, but it still never turns back."),
    ("twist", "The trick is to twist the curve by about five degrees, so that it no longer lines up with the weight above it."),
    ("push", "Now each time the stone rocks, the table pushes it slightly sideways, and that push always turns it the same way."),
    ("fight", "So when it spins the wrong way, every rock slows it down, and the energy it loses makes the rocking even stronger."),
    ("back", "Soon the spin is gone, but the stone is still rocking, so the same pushes carry on and turn it around."),
    ("name", "It's called a rattleback, and if you just tap one end, the rocking alone will make it turn, but only ever one way, because"),
]
