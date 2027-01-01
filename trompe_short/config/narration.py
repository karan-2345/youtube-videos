"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. Then the trompe is invented one problem at a time, like ram_short: air won't squeeze itself, bubbles float back up,
the air is stuck in the water, the water has no way out. Every "but" is the next problem and every "so" is the part that solves it.
The last words run back into the hook: "... ask them," -> "What if I told you that falling water can compress air ..."
"""

BEATS = [
    ("hook", "What if I told you that falling water can compress air without a motor or a single moving part?"),
    ("normal", "Normally a motor has to hammer a piston all day to squeeze air, so let's try it with a river."),
    ("suck", "When we drop the river down a pipe, the rushing water sucks air in through a ring of small tubes, and it breaks into bubbles."),
    ("float", "But bubbles always float back up, so we make the water fall faster than they can rise, and it drags them down."),
    ("squeeze", "And the deeper they sink, the more water presses on them, so every bubble gets squeezed smaller and smaller."),
    ("chamber", "But the air is still stuck in the water, so deep underground we carve out a chamber, where the water slows down, and the bubbles float up and gather under the roof."),
    ("riser", "But the water needs a way out, so a second shaft lets it climb back up, and its weight keeps the air squeezed."),
    ("use", "Open a valve, and that air can drive a rock drill, and in Canada, one river ran whole silver mines this way for seventy years."),
    ("energy", "It isn't free energy, because the water comes out lower than it went in, and that drop pays for everything."),
    ("end", "It takes a falling river and a very deep shaft, so fewer than twenty big ones were ever built, but the next time somebody switches on a compressor, ask them,"),
]
