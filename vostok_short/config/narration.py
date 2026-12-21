"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

The loop: the last line ends on "because", and the film starts again on "This place on Earth once got colder than
Mars...".
"""

BEATS = [
    ("hook",
     "This place on Earth once got colder than Mars, when one winter night in 1983 the air outside a tiny station in "
     "Antarctica fell to −89.2 degrees, the coldest ever measured."),
    ("where",
     "It's called Vostok, and it sits on the very top of the ice sheet, three and a half kilometers up and more than "
     "a thousand kilometers from the sea, so warm air from the ocean almost never reaches it."),
    ("dark",
     "Then in winter the sun doesn't rise for almost four months, and the air is so dry and clear that the last "
     "warmth in the snow escapes straight up into space."),
    ("life",
     "So out here, boiling water thrown into the air bursts into a cloud of ice before it lands, diesel thickens "
     "like jelly and metal can crack, yet a small crew still lives here through the winter."),
    ("lake",
     "And the strangest part is underneath, because almost four kilometers below their feet, hidden under the ice "
     "for millions of years, lies a lake with more water than Lake Ontario, and it's still liquid."),
    ("loop",
     "So the coldest place on Earth sits on top of a hidden lake, and every winter the crew still watches the "
     "thermometer fall, because"),
]
