"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "In 1919 a giant tank burst in Boston, and a wave of sticky brown syrup taller than a house rolled through the "
     "streets faster than a person could run, so people who were caught in it couldn't escape."),
    ("tank",
     "The tank was as tall as a five-storey building, and it held more than two million gallons of molasses, a "
     "thick syrup used to make alcohol."),
    ("leak",
     "But it had leaked from the first day, so instead of fixing it, the company painted the tank brown, "
     "so nobody could see it running down the sides."),
    ("burst",
     "Then one January afternoon its rivets shot out like machine-gun fire, and the wave smashed houses, bent "
     "an elevated railway and knocked a fire station off its foundations."),
    ("trap",
     "And because molasses is so thick, the harder people fought, the deeper they sank, and as night fell "
     "it set like glue, so rescuers could hardly reach them, and twenty-one people died."),
    ("law",
     "So a court found the company guilty, and that's why engineers now have to sign the plans before "
     "anything that big is built."),
    ("end",
     "But for decades, people said the street still smelled sweet on hot summer days, as if the wave had "
     "just gone by."),
]
