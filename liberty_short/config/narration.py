"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Inside the Statue of Liberty there's a hidden iron tower, and it was designed by Gustave Eiffel, because her "
     "copper skin is thinner than two pennies and could never stand up on its own."),
    ("shell",
     "She's 151 feet tall, but she's really a hollow shell of more than 300 copper sheets, hammered by hand."),
    ("sand",
     "The first plan was to fill her with sand, until its engineer died in 1879, and the job went to Eiffel, years "
     "before his famous tower."),
    ("bones",
     "So Eiffel gave her a skeleton, an iron tower in the middle with thin iron bars that follow every fold of her "
     "robe."),
    ("straps",
     "And the skin isn't bolted on tight, because it hangs from about 1,500 copper straps, so in a strong wind she "
     "can sway up to three inches, and her torch up to six."),
    ("rust",
     "But iron touching copper in salty sea air slowly eats the iron away, so after a hundred years some bars had "
     "rusted to a third of their thickness."),
    ("fix",
     "So in the 1980s workers replaced them one by one with stainless steel."),
    ("close",
     "And Eiffel's tower still stands in there today, so next time you see her, remember what's hidden inside."),
]
