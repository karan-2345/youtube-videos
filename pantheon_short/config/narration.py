"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "The dome of the Pantheon in Rome has stood for almost two thousand years, and it's still the biggest of its "
     "kind, because the Romans made the concrete lighter and thinner the higher the dome climbed."),
    ("wide",
     "It's 43 metres wide with not a single steel bar inside, so every part of it stays up only by pressing on the "
     "parts below."),
    ("base",
     "So at the bottom, where the walls take the weight, they packed the concrete with heavy stone and made it about "
     "6 metres thick."),
    ("layers",
     "Higher up they switched to lighter stone and broken bricks, and near the top they used pumice, a volcanic rock "
     "so light it floats."),
    ("coffers",
     "They also shaped 140 hollow panels into the ceiling to save even more weight, and near the top the shell is "
     "just over a metre thick."),
    ("oculus",
     "And at the very top, where it would be weakest, they left a round hole open to the sky, so even today the rain "
     "falls onto the floor."),
    ("proof",
     "Engineers worked out that with heavy stone all the way up, the dome would be squeezed almost twice as hard, and "
     "with no steel inside, nothing in it can rust."),
    ("end",
     "So if you ever stand under it while the rain falls through that hole, you'll know why."),
]
