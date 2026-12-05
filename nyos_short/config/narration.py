"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
The hook is the user's, word for word. Two questions ask for comments (the trigger nobody can explain; would you
sleep beside Lake Kivu), and the last question loops straight into "One night in 1986...".
"""

BEATS = [
    ("hook",
     "One night in 1986 a quiet lake in Cameroon let out a cloud of gas that nobody could see or smell, and because "
     "it was heavier than air, it rolled down into the valleys while the villages slept."),
    ("toll",
     "By morning, 1,746 people were dead, and yet every house was still standing, because the gas hadn't burned or "
     "broken anything, it had simply taken the place of the air."),
    ("gas",
     "It was carbon dioxide from magma deep under the lake, and for years it had piled up in the bottom water, held "
     "down by the weight of the lake, like the fizz in a sealed bottle."),
    ("stir",
     "Then something stirred the deep water, maybe a rockfall or a cold rain, and nobody knows for sure, so tell me "
     "your guess in the comments."),
    ("burst",
     "And once that water began to rise, the gas fizzed out all at once, like a shaken bottle, and blew a fountain a "
     "hundred metres high."),
    ("pipes",
     "Today, pipes reach down to the bottom, and the fizzy water fountains up through them by itself, letting the "
     "gas out a little at a time."),
    ("kivu",
     "But Lake Kivu is a thousand times bigger and full of the same gas, with millions of people living around it, "
     "so would you sleep beside it?"),
]
