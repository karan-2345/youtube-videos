"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Right now, inside the cells of your body, tiny proteins are walking on two legs along tracks, and they're "
     "hauling parcels much bigger than themselves, at up to a hundred steps a second."),
    ("walk",
     "They're called kinesins, and they really do walk, because the back foot swings past the front one, just like "
     "yours, and every step burns one molecule of fuel and moves them one brick along the track."),
    ("cargo",
     "Those parcels are bubbles packed with fresh proteins, or sometimes a whole mitochondrion, the power plant of "
     "the cell."),
    ("nerve",
     "And it matters most in your nerves, because a single nerve cell can reach from your spine down to your "
     "toes, and its far end depends on these deliveries."),
    ("scale",
     "For a kinesin, that trip is like you walking twice around the Earth, and yet the fastest parcels make it in "
     "just a few days."),
    ("dynein",
     "Meanwhile, a bigger motor called dynein walks the other way, carrying worn-out parts back to be recycled."),
    ("broken",
     "And when a kinesin gene is faulty, the longest nerves are the first to suffer, which is why it can slowly make "
     "walking harder and harder."),
    ("end",
     "So every step you take is built on countless tinier steps that you'll never see."),
]
