"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

This Short promotes the channel's long video on the same collapse: it busts the resonance myth and shows the twist,
names flutter, and leaves how flutter works for the long video. "FULL STORY ON THE CHANNEL ->" is on screen in the
last 2 s and is not spoken. The last line ("and yet, to this day,") runs on into the hook.
"""

BEATS = [
    ("hook",
     "Everyone says resonance tore this bridge apart, but the wind that morning had no rhythm at all."),
    ("open",
     "This was the Tacoma Narrows Bridge, and its deck was so thin and narrow that it bounced in the wind from the "
     "day it opened in 1940."),
    ("gertie",
     "So the workers called it Galloping Gertie, and for four months drivers crossed it anyway, until one windy "
     "morning that November."),
    ("twist",
     "That morning the deck stopped bouncing and began to twist, one side rising as the other side fell, and the "
     "twists grew bigger and bigger."),
    ("myth",
     "Now, resonance is like pushing a swing, which only goes higher when every push comes in time with it."),
    ("wind",
     "But the wind that day was steady, and the swirls of air peeling off the deck came about five times faster "
     "than the twist, so nothing kept time with it."),
    ("self",
     "Instead, the bridge was keeping time by itself, turning that steady wind into a fresh push on every twist."),
    ("fall",
     "About an hour later, the twisting tore it apart, and a long piece of road fell into the water, taking a car "
     "and a little dog called Tubby with it."),
    ("end",
     "Engineers call this flutter, and the new bridge got a deep, open truss that lets the wind blow "
     "through, and yet, to this day,"),
]
