"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. Four engineering problems: nothing may spin, air has no charge, ions are few, every gram counts.
The last line runs back into the hook: "it did prove one thing:" -> "This plane can fly without a propeller ...".
"""

BEATS = [
    ("hook", "This plane can fly without a propeller or a conventional jet engine. So what's pushing it forward?"),
    ("air", "Normally, spinning blades throw air backwards, and that pushes the plane forwards, so the first problem is how to throw air when nothing spins. Electricity could do it, because it pulls on anything with a charge."),
    ("charge", "But air has no charge, and that's the second problem. So engineers at MIT put 40,000 volts between a thin wire and a wider strip, and the strong field at the wire slams electrons into air molecules, which knocks out more and leaves positive ions behind."),
    ("wind", "The third problem is how a few ions can move a plane. The strip is negative, so it pulls them across, and on the way each one bumps into air molecules millions of times, until all that air flows backwards. This is ionic wind, and it pushes the plane forwards."),
    ("light", "But it pushes no harder than a can of soda weighs, so the last problem is weight. The wings do the lifting, rows of electrodes hang below, and the nose holds only batteries and a converter that turns 200 volts into 40,000."),
    ("end", "And in 2018, it flew level for almost 60 metres, ten times. It would need far more thrust and efficiency to carry people, but it did prove one thing:"),
]
