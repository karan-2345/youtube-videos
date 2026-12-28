"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. This edit targets 35-45 s.
"""

BEATS = [
    ("hook", "This gear bends to make robots move with incredible precision."),
    ("puzzle", "But watch the white dot. As the middle spins clockwise, the dot creeps backwards."),
    ("open", "To see why, take a harmonic drive apart."),
    ("shell", "Inside a rigid ring sits a thin metal cup with teeth around its rim."),
    ("push", "The motor turns an oval inside the cup, bending it until the teeth mesh on two opposite sides."),
    ("travel", "As the oval spins, those two contact points travel around the ring."),
    ("count", "Now count the teeth. The cup has 200, but the ring has 202."),
    ("step", "So with the ring held still, one turn of the oval walks the cup back exactly two teeth."),
    ("payoff", "That means the motor turns 100 times for just one turn at the joint."),
    ("end", "And that's how"),
]
