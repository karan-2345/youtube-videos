"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise (the user's hook, word for word);
sentences flow on conjunctions (And, Because, So, But, Until); no fragments; no maths; the last line (the ask to
comment and share) flows back into the hook. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "The banana you ate this week is a clone of every other banana in the shop, and that already went wrong once, "
     "because the banana your grandparents ate was wiped out by a fungus in the 1950s."),
    ("michel",
     "It was called the Gros Michel, and people who've tasted it say it was even sweeter, and now the same thing is "
     "happening again."),
    ("seeds",
     "Because bananas like these have no seeds that grow, so every new plant is a shoot cut from an old one, with the "
     "same genes and the same weakness."),
    ("disease",
     "So when a soil fungus found that weakness, Panama disease spread on boots, tools and floodwater from farm to "
     "farm, until the plantations died."),
    ("switch",
     "So growers switched to the Cavendish, which that fungus couldn't kill, but they planted it the same way, and now "
     "it's almost every banana shipped around the world."),
    ("tr4",
     "But in the 1990s a new strain called Tropical Race 4 appeared in Asia, and this one kills the Cavendish, and in "
     "2025 it reached Ecuador, the biggest banana exporter on Earth."),
    ("ask",
     "So tell me in the comments which bananas you get where you live, and send this to someone who eats one every "
     "day."),
]
