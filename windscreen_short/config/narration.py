"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

British Airways Flight 5390, 10 June 1990, from the official report (AAIB Aircraft Accident Report 1/92). The hook is word
for word the one the user picked. No names and no airline in the voice: the people are real, the faces on screen are invented.
The last line runs into the first: "...which is hard to believe when you hear that | in 1990, a pilot was sucked..."
"""

BEATS = [
    ("hook", "In 1990, a pilot was sucked halfway out of his cockpit window at 17,000 feet, and he lived, because his crew held on to his legs."),
    ("bang", "The jet was still climbing when his windscreen blew off, and the air rushing out of the cabin hit him with over two tons of force."),
    ("roof", "It threw him onto the roof, into a freezing 300-mile-an-hour wind, where all he could do was focus on breathing, until he blacked out."),
    ("hold", "But his legs had caught under the controls, so a flight attendant ran in and grabbed him, and held on, even as his own arms got frostbite."),
    ("dead", "The crew were sure he was dead, but they didn't let go, and just before landing, his legs started to kick."),
    ("why", "So why did the window come off? Many airplane windows are fitted from the inside, so the air pressure pushes them tighter into the frame, but this one was fitted from the outside, so only its bolts held it in."),
    ("bolts", "And 27 hours earlier, a mechanic had matched the new bolts to an old one by eye, in bad light, so 84 of the 90 were too thin for the threads to grip."),
    ("end", "But the plane landed with him still outside, and he was flying again within five months, which is hard to believe when you hear that"),
]
