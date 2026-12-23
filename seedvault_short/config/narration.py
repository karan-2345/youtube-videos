"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. The last line has no full stop on purpose: it runs straight into the first words
("...grow from the seeds that are waiting" -> "Deep inside an Arctic mountain...").
"""

BEATS = [
    ("hook",
     "Deep inside an Arctic mountain, humanity is storing the future of food."),
    ("vault",
     "This is the Doomsday Vault, and it holds more than 1.4 million packets of seeds, because once a crop is lost, "
     "nobody can ever grow it again."),
    ("lost",
     "There are more than a thousand other seed banks, but some have already been lost to war, to floods and to fire."),
    ("where",
     "So in 2008, Norway opened a backup for the whole world, on an island about halfway to the North Pole."),
    ("seal",
     "The seeds are dried, sealed in foil and kept at minus 18 degrees, which slows the life inside them so much that "
     "some could still sprout in a thousand years."),
    ("power",
     "And if the power ever failed, they'd still stay frozen, because the mountain around them is frozen all year "
     "round."),
    ("syria",
     "It has already worked once, because when war cut scientists off from their seed bank in Syria, they took their "
     "copies out of the vault, grew them in new fields, and sent fresh seeds back."),
    ("water",
     "But the Arctic is warming fast, and in 2016 water ran into the entrance tunnel, so Norway rebuilt it to keep "
     "the water out."),
    ("end",
     "And if the worst day ever comes, the first harvest after it could grow from the seeds that are waiting"),
]
