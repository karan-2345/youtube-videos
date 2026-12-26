"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (so, and, because, until, but); no fragments or mic-drop kickers; no maths to follow; the last line
runs into the first ("Yours never got that chance, so" -> "This light bulb is about to die right on time").
How each line is performed (pitch, stress, pace, pauses) is in config/direction.py.
"""

BEATS = [
    ("hook", "This light bulb is about to die right on time, because in 1924, the companies that made it agreed to kill it after 1,000 hours."),
    ("before", "Until then, a bulb could burn for 2,000 hours, and nobody buys a new one while the old one still works,"),
    ("deal", "so when sales at Osram crashed from 63 million bulbs to 28 million in one year, the world's biggest bulb makers met in Geneva, and made a deal."),
    ("fine", "Every factory had to send in its bulbs to be tested, and if they lived too long, you paid a fine."),
    ("heat", "So engineers who had spent years making bulbs last longer now made them die sooner, by running them hotter,"),
    ("snap", "because the hotter the wire, the faster its atoms fly off, until it wears thin in one spot, and snaps."),
    ("result", "Soon the average bulb had lost a third of its life, and they were selling 85 million more a year."),
    ("mire", "They said hotter bulbs give more light for your money, which is true, but in private, one boss warned them never to sink back into the mire of long-life lamps."),
    ("escape", "War broke up the club, but a bulb switched on in 1901 is still glowing in California, because it burns so gently that its wire hardly wears away."),
    ("end", "Yours never got that chance, so"),
]
