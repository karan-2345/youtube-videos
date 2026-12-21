"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "Nikola Tesla once shook a whole New York neighborhood with a machine small enough to fit in his pocket, and "
     "when the police came running, he was smashing it with a sledgehammer."),
    ("machine",
     "It was 1898, and the machine was a steam oscillator, a little piston beating back and forth at a perfectly "
     "steady pace, bolted to an iron beam in his lab."),
    ("swing",
     "And every building sways at a rhythm of its own, so if you push it in time, each small push adds to the "
     "last, like pushing a swing."),
    ("shake",
     "So as Tesla sped the piston up, its beat crept toward the building's, until the whole block shook and "
     "people ran out into the street."),
    ("smash",
     "That's when he grabbed the sledgehammer, and he told the police it must have been an earthquake."),
    ("claim",
     "Years later, he even claimed a machine like it could bring down the Empire State Building."),
    ("truth",
     "But that story comes only from Tesla, decades later, and when the MythBusters tuned a copy to a bridge in "
     "2006, people felt it far away, yet the bridge never cracked, because each push mostly turns into friction."),
    ("end",
     "So the machine was real, and resonance is real, but the earthquake may only live in the story of how"),
]
