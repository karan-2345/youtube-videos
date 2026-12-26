"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. Every "but" is the next problem and every "so" is the part that solves it.
The first words are the user's own caption line: "Tesla invented a valve with NO moving parts".
"""

BEATS = [
    ("hook", "Tesla invented a valve with no moving parts, just twisted loops that let water race one way and fight it the other."),
    ("flap", "The first problem is that a normal one-way valve has a flap, and it slams shut again and again until it wears out and leaks."),
    ("pipe", "So we throw the flap away, but an empty pipe lets water run backwards just as easily."),
    ("walls", "If we put walls in its way, they slow it down, but they slow the good direction too."),
    ("loop", "So we keep the middle open and carve a loop into the side, because water going forward slides straight past it."),
    ("back", "But when it tries to come back, it shoots into the loop, swings around, and crashes right back into the water behind it."),
    ("chain", "One loop is too weak, though, so we add another on the other side, and another, until eleven loops keep throwing the water back at itself."),
    ("leak", "It still leaks, because with a steady flow, going backwards is only about twice as hard as going forwards."),
    ("pulse", "So we send the water in quick pulses, and now every push slides ahead while every pull gets tangled up, which turns a simple shake into a pump."),
    ("end", "Tesla patented it in 1920, and a century later it was built into a phone's cooling system, because when only the water moves, there is nothing left to wear out."),
]
