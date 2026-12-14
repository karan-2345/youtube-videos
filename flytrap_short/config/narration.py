"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

The hook: the plant is already counting in frame 0 (a fly's foot bends a trigger hair, "1" lights up), and the
promise ("the moment the count reaches two, the trap slams shut") pays off on screen within five seconds.
The last beat asks for a comment and a share (the user's request), then flows back to a fly landing (frame 0).
"""

BEATS = [
    ("hook",
     "This plant is counting every hair this fly touches, and the moment the count reaches two, the trap slams "
     "shut."),
    ("snap",
     "That takes about a tenth of a second, faster than a blink, because its leaves are held bent like a spring that "
     "flips inside out."),
    ("why",
     "And it waits for two because every snap costs it a lot of energy, so if a raindrop hits just one hair, nothing "
     "happens, and half a minute later the plant forgets."),
    ("five",
     "But this fly is alive, so it keeps kicking, and the plant keeps counting, until at five it knows it has caught "
     "real food and floods the trap with digestive juice."),
    ("nerve",
     "And it does all this without a brain, because every touch sends an electric pulse through the leaf, like a "
     "nerve, and in 1873, when Charles Darwin asked a scientist to wire one up, a fly walking inside made his needle "
     "jump."),
    ("digest",
     "About a week later the trap opens again, and all that's left of the fly is an empty shell."),
    ("end",
     "So if you've ever poked one just to watch it snap, it was counting you too, so tell me in the comments, and "
     "send this to the friend who still does it."),
]
