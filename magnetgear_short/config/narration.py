"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. Every "but" is the next problem and every "so" is the part that solves it.
"""

BEATS = [
    ("hook", "These two gears never touch, yet one is turning the other through nothing but air."),
    ("teeth", "Normal gears push tooth against tooth, but all that rubbing makes heat, needs oil, and slowly grinds the metal away."),
    ("swap", "So we swap the teeth for magnets, and because opposite poles pull and matching poles push, one wheel drags the other without contact."),
    ("weak", "But only the few magnets next to the gap do any work, so the grip is weak."),
    ("inside", "So we put one wheel inside the other, and now every magnet pulls at once."),
    ("same", "The grip is strong, but now they're locked together, and a gearbox has to change the speed."),
    ("cancel", "So we try a few big magnets inside and many small ones outside, but every big magnet now pushes as much as it pulls, so the forces cancel, and the outer ring just sits there."),
    ("steel", "The trick is a ring of steel pieces that never moves, because steel carries magnetism far better than air, so the pull now flows mostly to the small magnets that help, not the ones that fight."),
    ("hop", "As the inside turns, that pull hops from piece to piece, and each hop nudges the outer ring a little, so five and a half quick turns become one slow, strong turn."),
    ("end", "And if you overload it, no tooth can snap, because the magnets just slip and catch hold again, as if nothing had happened."),
]
