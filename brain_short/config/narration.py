"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Your brain is running on about 20 watts right now, which is as much power as one dim lightbulb, and with that "
     "trickle it does work the fastest supercomputers need millions of watts to match."),
    ("inside",
     "Because inside your head are about 86 billion neurons, roughly ten for every person alive, and each is "
     "wired to thousands of others, making around 100 trillion connections."),
    ("spark",
     "When you hear these words, electric pulses race along those wires at up to 400 kilometres an hour, and every "
     "pulse costs energy, because the cell must pump salt back out to reset."),
    ("hungry",
     "So your brain is only about 2% of your weight, but it burns about a fifth of your energy, and it keeps burning "
     "while you sleep."),
    ("super",
     "Meanwhile the fastest supercomputers fill whole halls and draw over 20 million watts, a million times "
     "more, to match a rough estimate of what one brain does."),
    ("secret",
     "And the trick is that your brain is thrifty, because only a tiny share of its neurons fire at any moment, "
     "while the rest wait quietly for their turn."),
    ("end",
     "So next time you see a dim lightbulb glowing, remember what that same trickle is doing behind your "
     "eyes."),
]
