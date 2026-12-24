"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's own line, word for word. The last line has no full stop on purpose: it runs straight into the
first words ("...turn off the light and listen, because" -> "It's so quiet that you can hear your heartbeat...").
Every claim is checked in config/facts.py (facts.md).
"""

BEATS = [
    ("hook",
     "It's so quiet that you can hear your heartbeat and even internal body sounds."),
    ("room",
     "This chamber in Minneapolis is the quietest room on Earth, far quieter than the faintest sound a human ear can "
     "pick up."),
    ("echo",
     "In a normal room, every step you take bounces off the walls and comes back to you, even though you hardly "
     "ever notice."),
    ("wedge",
     "But these walls are covered in deep fiberglass wedges, so when a sound slips in between them, it bounces from "
     "side to side, weaker and weaker, until it ends up as a tiny bit of heat."),
    ("float",
     "And because the whole room hangs on springs behind thick concrete, the noise of the city can't get in."),
    ("body",
     "So with nothing left to hear outside, you start to hear inside, as your heart thumps, your lungs rush like "
     "wind, your stomach gurgles and even your joints creak."),
    ("brain",
     "Then your brain seems to turn up its own volume, and in one experiment, about three out of four people heard "
     "sounds that weren't there, after only four minutes."),
    ("myth",
     "It feels so strange that people say nobody can last 45 minutes, but a reporter once stayed for three hours."),
    ("end",
     "So if you ever get the chance, sit down, turn off the light and listen, because"),
]
