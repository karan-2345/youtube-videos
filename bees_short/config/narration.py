"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Bees build their honeycomb out of almost perfect hexagons without a ruler or a plan, and it took mathematicians "
     "two thousand years to prove that no engineer could have picked a better shape."),
    ("wax",
     "And wax is expensive, because a bee makes it in flakes so tiny that a thousand weigh about a "
     "gram, and every gram costs the colony about eight grams of honey."),
    ("shapes",
     "So every wall counts, and circles leave gaps, while triangles and squares need more wall, but hexagons hold the "
     "most honey with the least wax."),
    ("strong",
     "And those walls are about as thin as a hair, yet a comb can hold more than twenty times its own weight in honey."),
    ("myth",
     "Some scientists thought the bees' body heat melted round cells into hexagons, but when others filmed "
     "them with heat cameras, the wax never got warm enough to flow, and the bees were shaping the walls themselves."),
    ("tech",
     "That's why engineers keep coming back to the same shape, from the honeycomb inside airplane floors to the "
     "eighteen golden hexagons of the James Webb Space Telescope's mirror."),
    ("close",
     "So some of our best engineering was hanging in a hollow tree long before anyone could draw it."),
]
