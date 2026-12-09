"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

The last line ends on "because", and the loop carries it straight back into the hook ("...because if termites were
our size...").
"""

BEATS = [
    ("hook",
     "If termites were our size, this mound would be taller than the tallest skyscraper on Earth, and they built it "
     "blind, without a single plan or anyone in charge."),
    ("build",
     "Because each worker just drops its ball of mud where fresh mud is already piling up, so piles grow into "
     "pillars, and the pillars lean together into arches."),
    ("lung",
     "And the whole tower breathes like a lung, because its walls are full of tiny tunnels, so warm days and cool "
     "nights keep the air moving and flush out the stale air."),
    ("farm",
     "Deep inside, they even farm, because the dry grass they bring home is too tough to eat, so they grow a fungus "
     "garden on it, and they were farming millions of years before humans existed."),
    ("copy",
     "So when an architect in Zimbabwe copied the idea, he built a huge office block that cools itself with night air "
     "and tall chimneys instead of air conditioning."),
    ("guess",
     "Now guess in the comments how old a mound can get, because in South Africa termites still live in mounds "
     "up to 34,000 years old, from when mammoths roamed the Earth."),
    ("end",
     "So tap like for these tiny engineers, and send this to someone who thinks humans are the best "
     "builders, because"),
]
