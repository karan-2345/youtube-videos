"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

This one is built for retention and engagement: the hook makes two promises at once (a number that beats every phone,
and a hole in the viewer's own vision "right now"), and the second is paid off at once with a test the viewer does on
their own phone (the blind spot), which is also what we ask them to comment on and share.
"""

BEATS = [
    ("hook",
     "If your eyes were a camera, they'd have 576 megapixels, which beats every phone ever made, and yet each of your "
     "eyes has a hole in its picture right now, and your brain is hiding it from you."),
    ("test",
     "So close your left eye, stare at the cross, and slowly bring your phone closer, until the red dot disappears."),
    ("hole",
     "That's where the nerve leaves your eye, so there are no light sensors there, and your brain just paints over "
     "the gap."),
    ("cta",
     "If it vanished, leave a like, type gone in the comments, and send this to a friend who won't believe it."),
    ("fake",
     "And that's not even the biggest trick, because only a spot the width of your thumb at arm's length is truly "
     "sharp, and everything around it is blurry."),
    ("stitch",
     "So your eyes jump about three times a second, and your brain stitches the sharp snapshots from both your eyes "
     "into the one wide, 3D world you think you're seeing."),
    ("robots",
     "That's why engineers building robot eyes have started copying us, with cameras that only notice what changes, "
     "instead of just adding megapixels."),
    ("outro",
     "So the best camera you own is really your brain, which is what people forget when they tell you that"),
]

# extra silence after a beat (seconds): time for the viewer to try the test before the explanation starts
PAUSE_AFTER = {"test": 1.3}
