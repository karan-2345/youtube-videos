"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s. Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "There's a huge empty space inside the Great Pyramid that no one alive has ever seen, and we only know it's "
     "there because of tiny particles that fall from the sky and pass straight through solid rock."),
    ("muons",
     "They're called muons, and they're made when rays from deep space hit the air high above us, and about one "
     "passes through your hand every second."),
    ("xray",
     "Stone stops some of them on the way down, but empty space doesn't, so counting the ones that get through "
     "shows what's hidden inside, like an X-ray."),
    ("film",
     "So in 2015 scientists laid special film on the floor of the Queen's Chamber, and for months, millions of "
     "muons left tiny tracks in it."),
    ("found",
     "And above the Grand Gallery too many tracks got through, so two more teams checked with different detectors, "
     "and in 2017 they announced a hidden space at least thirty metres long."),
    ("corridor",
     "The same trick found a smaller corridor too, so in 2023 they slid a camera thinner than a pencil between the "
     "stones, and there it was, right where the muons said."),
    ("end",
     "But nobody has found a safe way into the big one yet, so its only visitors are the muons, falling through the "
     "dark, and through you."),
]
