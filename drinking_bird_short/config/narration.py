"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's own line. The last line runs straight into it: "... and there's water in the glass," / "This little bird keeps drinking."
"""

BEATS = [
    ("hook", "This little bird keeps drinking. But what keeps it moving?"),
    ("sealed", "There's no motor and no battery, just a sealed glass body with a red liquid trapped inside."),
    ("wet", "The secret starts on the outside, because its head is wrapped in felt, and that felt is wet."),
    ("evap", "As the water evaporates, it carries heat away, so the head turns cooler than the body."),
    ("vapor", "Inside, the space above the liquid is full of its own vapor. In the cool head, some of that vapor condenses and the pressure drops, so the warmer vapor below pushes the liquid up the tube."),
    ("tip", "But as the liquid climbs, the bird's center of mass climbs with it, until the bird is top-heavy and tips over."),
    ("reset", "Now the bottom of the tube lifts out of the liquid, so vapor rushes up through it, the pressure evens out, and the liquid drains back down."),
    ("back", "That swings the bird upright, and because its beak just got wet, the cycle can start again."),
    ("engine", "So it's a tiny heat engine, powered by evaporation and the warmth of the room around it."),
    ("limits", "And it isn't perpetual motion, because if the head dries out, or the air gets too humid, the bird stops."),
    ("last", "But as long as the air is dry enough, and there's water in the glass,"),
]
