"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. "But why?" is answered one problem at a time: the rock is hot but solid, so it gets cracked; a straight well meets
only a few cracks, and that's why they turned sideways (the heart of the film); the water is too cool for a steam turbine, so it boils something else; the
cracks cool down, so the new wells are longer. The last line runs back into the hook: "... for the very same reason:" -> "To help power Google's data centers".
"""

BEATS = [
    ("hook", "To help power Google's data centers, engineers drilled a mile and a half underground. Then they turned the drills sideways. But why?"),
    ("heat", "The deeper you drill, the hotter the rock gets, and under the Nevada desert, it's as hot as a baking oven, day and night."),
    ("idea", "So if water went down cold and came back up hot, you'd have power that never waits for the sun or the wind."),
    ("solid", "But this rock is solid, so the water has nowhere to go, until you pump it in hard enough to crack the rock, and send in sand to hold the cracks open."),
    ("straight", "But a well that goes straight down only meets a few of those cracks, so the rock around them soon loses its heat."),
    ("sideways", "And that's why they turned sideways, because a well lying flat in the hot rock can open crack after crack after crack, like the fins of a giant radiator."),
    ("pair", "Then a second well right next to it catches the water once it has squeezed through, and brings it up hot."),
    ("turbine", "That's still too cool for an ordinary steam turbine, so it heats a second liquid that boils more easily, and that vapor spins the turbine, while the water goes back down."),
    ("cool", "But rock passes heat on slowly, so year after year, the cracks cool down, and that's why the newest wells are longer, with more cracks and more room between them."),
    ("end", "And they're drilling them in Utah right now, for the very same reason:"),
]
