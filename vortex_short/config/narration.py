"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. The hook asks one question (why doesn't it fall apart?), every beat answers one part of it, and the
last line gives the answer.
"""

BEATS = [
    ("hook", "This ring is made of nothing but water, and it's flying through more water, so why doesn't it just fall apart?"),
    ("push", "It starts with a round opening and one quick push, which sends a pulse of water into a perfectly still tank."),
    ("edge", "In the middle that water races ahead, but at the edge it has to scrape past water that isn't moving."),
    ("roll", "So when we slice it open and slow it down, you can see the edge get held back, curl over, and roll up, wrapping still water in with every turn."),
    ("ring", "And because the opening is round, it curls all the way around, so these two whirls are really one spinning ring."),
    ("drop", "Follow one drop of dye, and it dives through the hole, swings around the outside and comes back, while the whole ring glides forward."),
    ("engine", "The spin is also the engine, because the whirl on each side sweeps the other side along."),
    ("wheel", "And since the ring rolls through the water like a wheel, instead of scraping through, it can travel a long way."),
    ("fade", "But with every turn it swallows more still water, so it grows, slows down, starts to wobble, and finally unravels."),
    ("kin", "Put air in that spin and you get a bubble ring, put smoke in it and you get a smoke ring, and Mount Etna even blows them into the sky."),
    ("end", "So nothing solid ever held it together, only water that kept on turning."),
]
