"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. Every "but" is the next problem and every "so" is the part that solves it.
"""

BEATS = [
    ("hook", "This pump pushes water up a mountain with no motor, no fuel and no electricity, and it was built one problem at a time."),
    ("level", "The first problem is that water in a pipe never climbs higher than where it started."),
    ("run", "So we let a stream race down a long steel pipe, and then we slam the end shut."),
    ("bang", "The rushing water has nowhere to go, so the pressure shoots up, like the bang you hear in old pipes."),
    ("branch", "If we add a second pipe, that bang throws water upwards, but it falls straight back down."),
    ("check", "So we add a one-way valve that snaps shut behind it, and now every bang lifts the water higher."),
    ("dome", "But it climbs in violent jerks, so we trap air in an iron dome, which squeezes like a spring and smooths the flow."),
    ("tap", "Somebody still has to work that tap all day, so in 1796 the balloon pioneer Joseph Montgolfier adds a valve that the water itself slams shut, and when the pressure drops, it falls open again."),
    ("sip", "But water slowly carries the trapped air away, so a tiny hole sips in a fresh bubble on every beat."),
    ("end", "Most of the water spills out to pay for the climb, and about a tenth reaches the top, but with only two moving parts, some of these pumps have been beating for over a hundred years."),
]
