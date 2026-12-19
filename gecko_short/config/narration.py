"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "This tiny lizard can hang from a ceiling by a single toe without any glue or suction, because it's grabbing "
     "the ceiling's molecules with hairs too small to see."),
    ("zoom",
     "So zoom into its toes, and you'll find half a million hairs on every foot, each ten times thinner than one "
     "of yours."),
    ("tips",
     "Then each hair splits into hundreds of tinier tips, so soft that they hug every bump in the ceiling until "
     "they almost touch its molecules."),
    ("vdw",
     "And that close, their molecules pull on each other, because the electrons inside are always shifting around, "
     "and that gentle tug is called the van der Waals force."),
    ("sum",
     "One tip alone pulls almost nothing, but hundreds of millions add up, so if every hair grabbed at once, a "
     "gecko could hold 130 kilograms."),
    ("peel",
     "And to let go, it peels its toes up from the tips like a sticker, because each hair releases once it tilts "
     "past 30 degrees."),
    ("tech",
     "Those hairs even clean themselves as it walks, so engineers are copying them, and gecko grippers have already "
     "been tested in space."),
    ("end",
     "So the next time a gecko runs across your ceiling, remember it's hanging on by nothing but the pull between "
     "molecules."),
]
