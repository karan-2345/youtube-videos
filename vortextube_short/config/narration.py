"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. The film is a mystery with three clues: spin, pressure, friction. The second clue is the answer most people
stop at, and the film says why it isn't enough. The last line runs back into the hook: "still asks," -> "How can the same air ...".
"""

BEATS = [
    ("hook", "How can the same air produce both heat and cold?"),
    ("ends", "Room-temperature air goes into this tube, and it comes out freezing at one end and hotter than boiling water at the other, with no heater, no coolant, and no moving parts."),
    ("spin", "The first clue is spin, because compressed air is fired in from the side, so it whirls along the wall at up to a million turns a minute."),
    ("back", "At the far end, a cone lets only the outer air escape, while the rest is forced back through the middle, so now one whirl runs inside another."),
    ("expand", "The second clue is pressure, because spinning squeezes the air against the wall, so when some of it slips into the middle, it expands, and that makes it cold."),
    ("but", "But that can't be the whole answer, because air moving inwards also spins faster, like water round a drain, and once it slowed down, it would be just as warm as before."),
    ("rub", "So the last clue is friction, because the fast middle rubs against the air around it and drags it along, which passes its energy outwards, layer by layer, until the middle comes out cold and the outside comes out hot."),
    ("sum", "Nothing was created, and if you mixed both streams again, you'd be almost back at room temperature."),
    ("end", "Physicists still argue about the details, but with nothing moving that could wear out, it already cools cutting tools in factories, and everyone who sees it still asks,"),
]
