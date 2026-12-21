"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Divers found a 2,000-year-old computer at the bottom of the sea, and it was so far ahead of its time that "
     "nothing like it was built again for over a thousand years."),
    ("find",
     "It came up in 1901 from a shipwreck off the Greek island of Antikythera, but it looked like a green rock, "
     "so nobody looked twice."),
    ("crack",
     "Then the lump slowly cracked apart in a museum, until one day someone spotted a tiny bronze gear "
     "inside."),
    ("xray",
     "And X-rays later showed at least thirty gears, with teeth smaller than a grain of rice, all cut by hand."),
    ("sky",
     "Because this shoebox-sized machine was a model of the sky, so turning its handle moved pointers for the Sun and "
     "Moon, and dials that warned of eclipses years ahead."),
    ("moon",
     "It even copied how the real Moon speeds up and slows down, with a pin sliding in a slot."),
    ("games",
     "And a little dial on the back kept count of the four years between Olympic Games."),
    ("lost",
     "But then the know-how vanished, and gears this clever don't appear again until the astronomical clocks of "
     "medieval Europe, fourteen centuries later."),
    ("fin",
     "So for two thousand years, the oldest computer we know of lay in the dark, waiting for someone to find it."),
]
