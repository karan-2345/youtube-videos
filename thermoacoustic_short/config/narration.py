"""One continuous narrated take, synchronized through the measured word times."""
BEATS = [
    ("hook", "This speaker isn't playing music."),
    ("build", "It's being used to build a refrigerator."),
    ("ask", "But how can sound make things cold?"),
    ("push", "When the cone pushes forward, it squeezes the air, which warms up."),
    ("pull", "As it pulls back, the air expands and cools."),
    ("cancel", "But the next squeeze warms it right back up."),
    ("tube", "So we attach a tube and play one powerful tone."),
    ("tune", "At just the right pitch, the reflections reinforce the sound, building a standing wave."),
    ("rock", "Now the air swings back and forth, but how do we move heat just one way?"),
    ("insert", "We slide in a stack of plates with tiny gaps between them."),
    ("follow", "Watch this little patch of air."),
    ("hot", "As it moves right, it gets squeezed, grows hotter than the wall and gives it heat."),
    ("cold", "On the way back, it expands, gets colder than the wall and picks up heat farther left."),
    ("relay", "So the air ends up where it started, but the heat has moved one step to the right."),
    ("chain", "And the next patch takes it another step."),
    ("split", "As that repeats, one end cools down while the other heats up."),
    ("use", "With two heat exchangers, one end absorbs heat from the fridge and the other releases it into the room."),
    ("end", "This thermoacoustic refrigerator has few moving parts and uses plain air, but friction wastes some of the electrical power driving that speaker."),
]

# Word at the end of each line in each optional upload subtitle. The spoken
# text and the house three-word, burned-in captions come from BEATS above.
SRT_LINES = {
    'push': [(5,12)], 'pull': [(4,9)], 'cancel': [(4,9)], 'tube': [(5,10)],
    'tune': [(5,10), (14,)], 'rock': [(7,16)], 'insert': [(7,12)],
    'hot': [(7,), (12,16)], 'cold': [(6,), (11,17)],
    'relay': [(8,), (13,18)], 'split': [(7,12)],
    'use': [(4,), (11,), (19,)], 'end': [(3,11), (17,22)],
}
