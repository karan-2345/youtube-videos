"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
The hook's first sentence is the user's, word for word ("Imagine discovering an entire city hidden beneath your
feet"), carried on with "because" into the story.
"""

BEATS = [
    ("hook",
     "Imagine discovering an entire city hidden beneath your feet, because in 1963 a man in Turkey knocked down a "
     "wall in his basement and found a tunnel behind it that kept going down."),
    ("city",
     "It led into Derinkuyu, a city carved by hand out of soft volcanic rock, 85 metres deep, with room for 20,000 "
     "people and their animals."),
    ("why",
     "Because for centuries, whenever raiders swept across this land, the whole town could vanish underground and "
     "wait there until the danger had passed."),
    ("air",
     "But that many people need air, so they cut more than 50 shafts down from the surface to every floor, and some "
     "went so deep they reached water and became wells."),
    ("kitchen",
     "And the kitchens sat right under those shafts, so the smoke from the ovens rose up and out instead of choking "
     "everyone."),
    ("doors",
     "And if raiders found the way in, people rolled stone doors weighing up to half a tonne across the tunnels from "
     "the inside, and a long tunnel is said to lead all the way to another underground city."),
    ("end",
     "People used it until the 1920s, and then it was forgotten, so for 40 years a whole town walked over it without "
     "knowing it was there."),
]
