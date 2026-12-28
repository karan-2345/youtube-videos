"""
config/captions.py -- how the narration is set on screen: short groups of 2 to 5 words, at most two lines ( | ), written by hand so that a phrase is never torn.
The words are the script's own, in order (tools/export.py checks it); the marks only say how a word is set and how it moves:
  *word*      a word that matters: larger, and it keeps its colour once it has been spoken
  WORD        capitals only where the script leans on the word
  word{fx}    its own movement, always the thing the word means: drop, rise, apart, press, step, flicker, wake, stay, fade, pop
  *word*{pos} / {neg}   the colour of positive (vermilion) or negative (sky blue) charge
A line may start with  @y=1400  (centre of the group) or  @tone=light  (type over a pale picture) or  @tone=orange  (over warm colours).
"""

CAPTIONS = {
    "hook": """
        This gear *BENDS*{press}
        to make *robots* move
        @tone=light with incredible | *precision.*{stay}
    """,
    "puzzle": """
        But *watch*{wake}
        the *white dot.*
        As the middle
        spins *clockwise,*
        @tone=orange the dot creeps | *backwards.*{step}
    """,
    "open": """
        To see why,
        take a
        @tone=orange *harmonic drive* | *apart.*{apart}
    """,
    "shell": """
        Inside a *rigid ring*
        sits a thin | *metal cup*{rise}
        @tone=orange with *teeth*{pop}
        around its rim.
    """,
    "push": """
        The motor turns
        an *oval*{press}
        inside the cup,
        @tone=orange *bending*{press} it until
        the teeth *mesh*{step}
        on *two* | opposite sides.
    """,
    "travel": """
        As the oval spins,
        those two | *contact points*
        @tone=orange *travel*{step} around
        the ring.
    """,
    "count": """
        Now *count* the teeth.
        The cup has *200,*{rise}
        but the ring | has *202.*{pop}
    """,
    "step": """
        So with the ring
        held *still,*{stay}
        *one turn* of the oval
        walks the cup *back*{step}
        @tone=light exactly *two teeth.*{step}
    """,
    "payoff": """
        That means
        the *motor* turns
        *100 times*{rise}
        for just *one turn*{pop}
        at the *joint.*
    """,
    "end": """
        And that's how
    """,
}
