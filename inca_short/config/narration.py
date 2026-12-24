"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s.
"""

BEATS = [
    # the user's hook, word for word
    ("hook", "These massive stones fit together so tightly that even a blade struggles to enter the gaps."),
    ("bare", "There's no cement between them, and yet they've stood around Cusco for more than 500 years, "
             "even though the biggest weigh over 100 tonnes."),
    ("twelve", "This one has twelve corners, and its neighbours were shaped to match every single one."),
    ("tools", "The Inca had no iron tools, so they picked up heavy river stones and pounded each block, chip by chip, "
              "until it took its shape."),
    ("fit", "Then they rested one block on another and lifted it off again, because wherever the dust was crushed flat, "
            "the stones were touching, so they pounded that spot a little deeper."),
    ("again", "And they did it again and again, until the top stone sat in the bottom one like an egg in its nest."),
    ("quake", "But this jigsaw does more than look beautiful, because when the ground shakes, square blocks can slide "
              "along their long straight joints, while these have no straight line to follow, so the stones grip each "
              "other and friction soaks up the shaking."),
    ("church", "And when an earthquake split open a church in 1950, the old Inca walls hidden inside it came out of "
               "the rubble still standing."),
    ("end", "So after five centuries of shaking ground, and without a drop of cement,"),
]
