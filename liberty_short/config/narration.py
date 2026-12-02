"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

The story (v2): a mystery (she sways, on purpose) -> the problem (hollow, skin thinner than two pennies) -> the plan
that died with its engineer -> Eiffel's idea (don't hold her stiff, let her bend) -> how it works -> the hidden flaw
(iron and copper) -> the rescue -> back to the storm, which loops into the hook.
"""

BEATS = [
    ("hook",
     "Whenever a storm hits New York, the Statue of Liberty sways, and she's built to, because hidden under her copper "
     "skin is an iron skeleton designed by Gustave Eiffel, the man behind the Eiffel Tower."),
    ("problem",
     "She's as tall as a fifteen-story building, but she's hollow, and her skin is thinner than two pennies, so it "
     "can't hold itself up."),
    ("sand",
     "The first plan was to fill her with sand, until its engineer died in 1879, and the job went to Eiffel."),
    ("idea",
     "And Eiffel knew the harbor wind would push on her like a sail, so instead of holding her stiff, he gave her a "
     "skeleton that could bend."),
    ("how",
     "An iron tower stands in her middle, thin bars follow the folds of her robe, and her skin hangs from about 1,500 "
     "copper straps, so she can sway up to three inches."),
    ("flaw",
     "But his design had one flaw, because where wet iron touches copper, the iron rusts away, and a century later "
     "some bars were a third of their thickness."),
    ("rescue",
     "So in the 1980s, workers replaced her bars one by one with stainless steel."),
    ("close",
     "And Eiffel's tower still stands inside her, so she'll sway again the next time a storm rolls in."),
]
