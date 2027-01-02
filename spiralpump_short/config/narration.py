"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook talks to the people who have watched the ram pump videos (the user's idea). Then the pump is built the way ram_short built its own:
one problem, one fix, and the fix makes the next problem. Four problems: a wheel lifts no higher than itself, one loop is too weak, the trapped
air shrinks, the pipe twists shut. The last line runs back into the hook: "so it's well worth a look," -> "If you've seen a hundred ...".
"""

BEATS = [
    ("hook", "If you've seen a hundred ram pump videos, this one is for you, because this pump sends water uphill with no motor, no valves and no bang, just by turning."),
    ("wheel", "A stream can turn a wheel of buckets, but they never lift water higher than the wheel itself."),
    ("mouth", "So in 1746 Andreas Wirtz swaps the buckets for a pipe, and on every turn its open mouth swallows some water, and then some air."),
    ("walk", "The water keeps running to the bottom of the loop, so the turning wheel walks it along the pipe."),
    ("weak", "But the water climbing the hill pushes back, and one loop can only hold it as high as the loop is tall, before it spills over backwards."),
    ("more", "So he winds another loop inside it, and another, and because the trapped air passes every push along, the little pushes add up."),
    ("small", "But the pressure squeezes that air smaller and smaller, so the loops have to shrink too, and the pipe becomes a spiral."),
    ("twist", "But the wheel spins and the hill doesn't, so the pipe would twist itself shut, until a sleeve on the axle lets it turn freely."),
    ("lift", "And even the air helps, because its bubbles make the climbing water lighter, so it rises higher still."),
    ("end", "The stream that fills it also turns it, and nearly three hundred years later, farmers use it to lift water up to twenty metres, so it's well worth a look,"),
]
