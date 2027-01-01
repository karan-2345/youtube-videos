"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

The hook is the user's, word for word. This follows vortextube_short and answers its comments: three problems (the hidden compressor, cold is not
cooling, the electricity bill), then what the tube is really for. The last line runs back into the hook: "when someone asks," -> "If this tiny tube ...".
"""

BEATS = [
    ("hook", "If this tiny tube can produce freezing air without a single moving part, why aren't we using it instead of air conditioners?"),
    ("source", "The first problem is at the other end of its hose, because it leads back to a compressor, and that's where all the moving parts and the electricity were hiding."),
    ("jet", "The second is that cold isn't the same as cooling, because this freezing jet is so thin that the room hardly notices it, while an air conditioner's breeze is milder, but there's ten times more of it."),
    ("moves", "And the third is the bill, because an air conditioner doesn't make cold, it only moves heat."),
    ("cycle", "Indoors, a cold liquid soaks up heat until it boils, then a small compressor pushes the vapour outside, where it gives that heat away and turns liquid again."),
    ("bill", "So it moves three times more energy than it uses, but for the same cooling, the tube would need as much electricity as thirty air conditioners."),
    ("why", "So why does the tube exist at all? Because factories already have compressed air in their pipes, so it can chill a cutting tool, or a cabinet of hot electronics, right where it's needed, with nothing to wear out."),
    ("end", "So it isn't a bad air conditioner, it's a good answer to a different problem, and that's what to say when someone asks,"),
]
