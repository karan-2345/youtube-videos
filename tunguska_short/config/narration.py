"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "In 1908, something exploded over Siberia with the power of about a thousand Hiroshima bombs, and it flattened "
     "eighty million trees, but it never left a crater."),
    ("porch",
     "A man sixty-five kilometers away saw the sky split in two, and the heat felt like his shirt was on "
     "fire, until the blast threw him off his porch."),
    ("glow",
     "For nights afterwards, the sky over Europe glowed so brightly that people in London could read a newspaper at "
     "midnight."),
    ("kulik",
     "But no scientist went there for nineteen years, and when Leonid Kulik finally did, the trees all pointed away "
     "from one spot, where there was no crater, only dead trees still standing."),
    ("theories",
     "So for decades people guessed, from a comet to a tiny black hole, or even an alien spaceship."),
    ("answer",
     "Now computer models show that a stony asteroid sixty meters wide hit the air so fast that it pushed back like a "
     "wall, and the rock burst apart eight kilometers up."),
    ("down",
     "So the blast came down from above, which is why the trees underneath stayed standing, and nothing reached the "
     "ground to make a crater."),
    ("finale",
     "And rocks like that are still out there, so one day the sky will split again, just like over Siberia."),
]
