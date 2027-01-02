"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

Four problems, and every fix makes the next one: motors are stiff, a rubber tube only swells, swelling has to become pulling (the woven sleeve, the
heart of the film), and a muscle can't push. The last line runs back into the hook: "and it all starts when you" -> "Pump air into this tube ...".
"""

BEATS = [
    ("hook", "Pump air into this tube and it pulls itself shorter, like a muscle, hard enough to lift a car engine."),
    ("why", "Most robots move with motors and gears, which are strong, but also stiff and heavy, so engineers wanted something soft that pulls the way our own muscles do."),
    ("tube", "A rubber tube full of air sounds like a good start, but it only bulges out like a balloon, and the load stays where it is."),
    ("mesh", "So in the 1950s, Joseph McKibben wraps the rubber in a sleeve of strong threads, woven in crossing spirals."),
    ("fibre", "These threads hardly stretch, so when the rubber pushes outwards, all they can do is swing round, and every little diamond between them gets wider, but also shorter."),
    ("pull", "And because they all shorten together, the tube pulls in by up to a quarter of its length, while the compressed air does the work."),
    ("arm", "Now bolt it to an arm, let the air in, and up comes the load, but let the air out and the muscle just goes limp, because it can pull, but it can never push."),
    ("pair", "So we add a second one on the other side, like your biceps and triceps, and while one fills, the other empties, and the joint moves both ways."),
    ("end", "Do that for every joint, and you get a robot arm that's strong, yet springy enough to give way when you bump it, and it all starts when you"),
]
