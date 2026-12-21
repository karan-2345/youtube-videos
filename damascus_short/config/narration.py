"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Legend says these swords could slice a silk scarf in mid-air, but around 1750 the recipe that made them "
     "simply stopped working, and for two hundred years nobody knew why."),
    ("india",
     "It began in India, where smiths sealed iron and leaves in clay pots and fired them until the iron drank up "
     "carbon and melted into cakes of steel."),
    ("forge",
     "In Persia and Syria, swordsmiths hammered those cakes for days, and when the blade was washed in acid, a "
     "pattern like flowing water appeared."),
    ("why",
     "Those ripples are bands of tiny hard crystals in softer steel, which kept the edge sharp without making the "
     "blade brittle."),
    ("found",
     "Even Michael Faraday tried to copy it and failed, until in the 1990s a metallurgist and a blacksmith found "
     "the missing ingredient hiding in the Indian ore."),
    ("trace",
     "That ore held a trace of a metal called vanadium, as little as a grain of rice per sword, and every round of "
     "hammering gathered the crystals into bands."),
    ("mines",
     "So when those mines most likely ran out, the smiths kept their recipe but lost a secret they never knew they "
     "had."),
    ("finale",
     "That's why surviving swords still look like frozen water, and why the legend lives on."),
]
