"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no maths to follow; the last line loops back into the hook. 185-210
words for 60-70 s. Every claim is checked in config/facts.py (facts.md).

This Short is told with more expression (the user asked for it): a question, two exclamations, and each sentence has
its own pace (PACE) and the pause after it (PAUSE_AFTER), like a person telling a story with energy.
"""

BEATS = [
    ("hook",
     "ChatGPT runs on video game chips, and the trick that turned them into AI brains is called CUDA."),
    ("why",
     "So why a game chip? Because every frame is millions of pixels that need the same little calculation, so "
     "instead of a few big cores, it has thousands of tiny ones working at once."),
    ("hack",
     "Scientists wanted that power so badly that they started disguising their maths as pictures, and the chip "
     "solved it, thinking it was just drawing a game!"),
    ("cuda",
     "That changed in 2007 when NVIDIA released CUDA, so programmers could finally talk to those cores in plain "
     "code."),
    ("kernel",
     "You write one small function, called a kernel, and CUDA runs it on thousands of threads at once, in squads of "
     "thirty-two that march in perfect step."),
    ("alexnet",
     "Then in 2012, a student trained an AI on two gaming cards in his bedroom, and it crushed every rival at "
     "recognising photos, kicking off the AI boom."),
    ("today",
     "Today the biggest gaming card has 21,760 cores, so if everyone on Earth did one sum a second, we'd need over "
     "three hours to match one second of it!"),
    ("outro",
     "So hit like, comment which graphics card you've got, and send this to a friend who thinks they're just for "
     "games."),
]

# Speed per sentence (default style.VOICE_SPEED = 0.95), keyed by the sentence's first words. The hook stays clear;
# the question is slower and playful; the hack and the big number run with energy.
PACE = {
    "ChatGPT runs": 1.0,
    "So why": 0.90,
    "Because every": 1.02,
    "Scientists wanted": 1.05,
    "That changed": 1.03,
    "You write": 1.03,
    "Then in 2012": 1.04,
    "Today the": 1.02,
    "So hit like": 1.03,
}
# Extra silence after a sentence (s), on top of the usual gaps: a beat to let a question or a reveal land.
PAUSE_AFTER = {
    "So why": 0.15,
}
