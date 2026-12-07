"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "When scientists poured liquid cement into an abandoned ant nest in Brazil and dug away the earth around it, "
     "they found a buried city as big as a house, with highways, air shafts, rubbish dumps and gardens where the "
     "ants grow their own food."),
    ("pour",
     "The cement flowed for days, filling more than a thousand rooms, some of them 8 meters underground."),
    ("colony",
     "It was built by millions of leafcutter ants, all daughters of one queen, who march out along cleared highways "
     "to cut leaves."),
    ("farm",
     "But they don't eat the leaves, because they can't digest them, so they chew them up to feed a fungus that "
     "grows in the rooms like a sponge, and they eat the fungus."),
    ("waste",
     "They weed that garden, too, and anything rotten goes to the rubbish dumps, where the oldest ants work, to keep "
     "disease away."),
    ("air",
     "And the air shafts let the city breathe, because wind over the mound pulls stale air out of the middle while "
     "fresh air flows in at the sides."),
    ("end",
     "Their ancestors started farming 66 million years ago, right after the asteroid that wiped out the dinosaurs, "
     "so ants were farmers long before us, and hardly anyone has seen what their farms look like underground."),
]
