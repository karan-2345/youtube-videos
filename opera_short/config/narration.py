"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
The hook is the user's, word for word. The last beat asks for a comment and a share (the user asked for both).
"""

BEATS = [
    ("hook",
     "The Sydney Opera House was meant to take four years and cost seven million dollars, but it took fourteen years "
     "and cost over a hundred million, because nobody on Earth knew how to build its roof."),
    ("sketch",
     "In 1957 a young Danish architect called Jørn Utzon won the contest with a few loose sketches of white "
     "sails, and Sydney started building before anyone knew how to hold them up."),
    ("fail",
     "Because every curve was different, each sail needed its own giant mould, so the engineers tried twelve shapes, "
     "and for years every one of them failed."),
    ("sphere",
     "Then Utzon realised that every shell could be cut from one and the same giant sphere, like pieces of peel from "
     "one orange."),
    ("build",
     "And because they all share one curve, the roof could be built from repeating pieces, cast on the "
     "ground, lifted into place and covered in over a million tiles."),
    ("quit",
     "But the bills kept growing, and in 1966, when a new government stopped paying him, Utzon quit, left Australia "
     "and never saw his masterpiece finished."),
    ("finale",
     "So was it worth fourteen years and a hundred million dollars? Tell me in the comments, and send this to someone "
     "who's never noticed the sphere."),
]
