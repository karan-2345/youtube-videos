"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s.
"""

BEATS = [
    ("hook", "The bodies at Pompeii aren't statues, because the flesh inside them disappeared long ago and left hollow shapes in the hardened ash, until one man decided to fill them with plaster."),
    ("erupt", 'And it began when Vesuvius erupted in the year 79, and hot ash packed around the people who had fallen and set hard.'),
    ("rot", 'Then everything soft in those bodies rotted away, but the ash held, so holes shaped like people stayed underground for almost 1,800 years.'),
    ("dig", 'But nobody can dig up a hole, because clearing away the ash destroys the only thing holding its shape.'),
    ("pour", 'So in 1863, when workmen broke into one, archaeologist Giuseppe Fiorelli had them pour in liquid plaster, and once it hardened they cleared the ash and uncovered the shape of a person.'),
    ("bones", 'But many hollows still had bones inside, so the plaster set around what was left of the real person.'),
    ("dna", "And in 2024, DNA from those bones showed that one figure, often called a mother with a child on her lap, was a man who wasn't related to the child."),
    ("close", 'So the plaster gave those people back their shape, but it took their own bones to tell us who was inside it.'),
]
