"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow. The story is a mystery
in three problems: where the power comes from, how so little power draws a picture, and what holds the picture afterwards.
The last line ("the touch of a phone") runs straight back into the first ("Touch this blank sticker with a phone").
"""

BEATS = [
    ("hook", "Touch this blank sticker with a phone and a picture appears, and when the phone leaves, the picture stays, even though there's no battery inside."),
    ("coil", "The first problem is electricity, so a coil of copper hides under the edge as an antenna."),
    ("field", "The phone makes a magnetic field that flips millions of times a second, which pushes electrons through the copper and wakes a tiny chip."),
    ("code", "The picture arrives on that same field, because the phone makes it flicker in code."),
    ("glow", "But that's far too little power for a glowing screen, so the sticker just reflects the light around it, like paper."),
    ("caps", "Its clear skin covers capsules as wide as a hair, where positive white particles and negative black ones float in oil."),
    ("pull", "Because opposites attract, a negative electrode below pulls the white down and pushes the black up, and pixel by pixel, that draws the picture."),
    ("gone", "But now the phone is gone, so why don't the particles just drift apart?"),
    ("chains", "Because the oil hides long polymer chains that can't fit between the particles, so they press them together from outside until a new field pulls them away."),
    ("stable", "So black and white both stay where they are, like a light switch, and that's called bistability."),
    ("end", "Since only a change costs energy, one label can show a new price, a new product, or nothing at all, and all it needs is the touch of a phone."),
]
