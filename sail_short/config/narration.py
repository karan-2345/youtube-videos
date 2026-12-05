"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
The hook is the user's, word for word.
"""

BEATS = [
    ("hook",
     "Lasers are supposed to push this sail to the stars. At 75% light speed, they start pulling it back."),
    ("plan",
     "The idea is real, because Breakthrough Starshot wants to beam a hundred gigawatts of laser light at a sail that "
     "weighs about a gram, to reach the nearest star in about twenty years."),
    ("redshift",
     "But the faster the sail flies away, the more each wave of light gets stretched, redder and weaker, so at 75% "
     "light speed the same lasers push seven times more gently."),
    ("scatter",
     "And that's not the strange part, because no sail is a perfect mirror, so a little light gets scattered off "
     "it in every direction, and that scattered light helps push it too."),
    ("sweep",
     "But near light speed, the scattered light gets swept forward, like a ball tossed sideways from a speeding "
     "train, so above 75% it leaves heading forward, and that gives the sail a small kick backward."),
    ("fight",
     "So the sail still speeds up, because the mirror part keeps winning, but the same beam is now pushing and "
     "pulling at once, and the light is fighting itself."),
    ("mirror",
     "That's why the best sail would be a perfect mirror, because then all of the light pushes, the way it's "
     "supposed to."),
]
