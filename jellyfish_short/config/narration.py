"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. The last line has no full stop on purpose: it runs straight into the first words
("...can only grow older," -> "This tiny jellyfish can return to an earlier stage of its life.").
"""

BEATS = [
    ("hook",
     "This tiny jellyfish can return to an earlier stage of its life."),
    ("size",
     "It's smaller than the nail on your little finger, and when it is hurt, starving or growing old, it doesn't have "
     "to die, because it can start its life all over again."),
    ("wing",
     "It's as if a butterfly with a torn wing could fold itself up and turn back into a caterpillar."),
    ("normal",
     "Most jellyfish begin as a polyp, a tiny stalk on the sea floor, which buds off young jellyfish that swim away, "
     "grow up, breed and then die."),
    ("reverse",
     "But this one can run that story backwards, so it sinks to the sea floor, pulls in its tentacles and shrinks "
     "into a soft little ball, and within a few days, that ball grows roots and becomes a polyp again."),
    ("cells",
     "Inside the ball, its old cells seem to change jobs, so a cell that once worked as muscle could become a nerve, "
     "and scientists call this transdifferentiation."),
    ("lab",
     "The new polyp then buds off copies of the old jellyfish, and in a lab in Japan, one family line started over "
     "ten times in two years."),
    ("limit",
     "That doesn't make it truly immortal, because in the wild, most are eaten or fall ill before they get the chance."),
    ("end",
     "But while almost every other animal can only grow older,"),
]
