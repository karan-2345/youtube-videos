"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

The hook is the user's own caption line ("Underneath every step you take in a forest, there's a massive 'internet'
made of fungi"), turned round so that "internet" lands in the first second (1.1 s), and carried on into the promise.
The last line ends on "remember that", which runs straight back into "there's a massive internet made of fungi...".
"""

BEATS = [
    ("hook",
     "There's a massive internet made of fungi under every step you take in a forest, and the trees are wired into "
     "it, so they can pass each other food and even warnings."),
    ("threads",
     "Each of those threads is thinner than a hair, but a spoonful of forest soil can hold hundreds of meters of "
     "them."),
    ("trade",
     "And it's all a trade, because the fungus brings the roots water and nutrients, and the tree pays it in sugar, "
     "up to a fifth of the food it makes."),
    ("web",
     "And one fungus can grab many trees at once, linking them into a Wood Wide Web, and in one Canadian forest, "
     "a single old giant was wired to 47 other trees."),
    ("carbon",
     "When scientists fed a birch traceable carbon, some turned up in the fir next door, and even more when that fir was "
     "in the shade."),
    ("warn",
     "And when caterpillars chewed a young fir, the pine seedlings joined to it by the fungus switched on their "
     "defenses, as if they'd been warned."),
    ("doubt",
     "But the food and warnings were seen in seedlings, often in pots, so scientists still argue about how much big "
     "trees really share in the wild."),
    ("end",
     "Still, the threads are real, so the next time you walk in the woods, remember that"),
]
