"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "This tiny animal survived ten days in outer space with no suit, and when scientists brought it back to Earth "
     "and gave it a drop of water, it woke up and laid eggs."),
    ("who",
     "It's called a tardigrade, or water bear, and it's only half a millimeter long, but there are probably some in "
     "the moss outside your door."),
    ("tun",
     "And when its moss dries out, it pulls in its head and legs, lets almost all its water go and shrinks into a dry "
     "little ball called a tun."),
    ("glass",
     "Then special proteins turn its insides into a kind of glass, and its body slows to 0.01% of normal, so it's "
     "barely alive at all."),
    ("tests",
     "And like that it has survived boiling heat, the cold of almost absolute zero, pressure beyond the deepest ocean "
     "and a thousand times the radiation that would kill you."),
    ("wake",
     "Then a drop of water brings it back, and in Japan, water bears frozen for thirty years woke up and had babies."),
    ("catch",
     "But it isn't really the animal that can't die, because awake it's soft and fragile, so its real superpower is "
     "knowing when to stop living for a while."),
    ("end",
     "And that's how a tiny water bear became nature's toughest astronaut."),
]
