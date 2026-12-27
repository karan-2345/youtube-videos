"""
config/captions.py -- how the narration is set on screen: short groups, at most two lines ( | ), written by hand so that a phrase is never torn.
The words are the script's own, in order (tools/export.py checks it); the marks only say how a word is set and how it moves:
  *word*      a word that matters: larger, and it keeps its colour once it has been spoken
  WORD        capitals only where the script leans on the word
  word{fx}    its own movement, always the thing the word means: drop, rise, apart, press, step, flicker, wake, stay, fade, pop
  *word*{pos} / {neg}   the colour of positive (vermilion) or negative (sky blue) charge
A line may start with  @y=1400  (centre of the group) or  @tone=light  (type over a pale picture) or  @tone=orange  (over warm colours).
"""

CAPTIONS = {
    "hook": """
        @tone=orange @y=1196  Touch this
        @tone=orange @y=1196  blank sticker
        @tone=orange @y=1206  with a phone
        @tone=orange @y=1206  and a *picture*
        @tone=orange @y=1206  appears,{step}
        @tone=orange @y=1206  and when the phone
        leaves,{fade}
        the picture | *stays,*{stay}
        even though there's
        *NO BATTERY* | inside.
    """,
    "coil": """
        The first problem | is *ELECTRICITY,*{wake}
        so a coil | of *copper*
        hides under | the edge
        @tone=orange  as an | *antenna.*
    """,
    "field": """
        The phone makes | a *magnetic field*
        that flips{flip} *MILLIONS* | of times a second,
        @tone=orange  which pushes | *electrons*{slosh}
        @tone=orange  through the copper
        and *wakes*{wake} | a tiny chip.
    """,
    "code": """
        The picture arrives
        on that same field,
        because the phone | makes it
        *flicker*{flicker} in code.
    """,
    "glow": """
        But that's far too | little *POWER*{fade}
        @tone=light  for a | glowing screen,
        so the sticker just
        *reflects* the light | around it,
        like *paper.*
    """,
    "caps": """
        Its clear skin | covers capsules
        as wide as | a *hair,*
        where *positive*{pos} | white *PARTICLES*
        and *negative*{neg} | black ones
        float in oil.
    """,
    "pull": """
        Because opposites | *attract,*{press}
        a *negative*{neg} | electrode below
        pulls the white | *down*{drop}
        and pushes the black | *up,*{rise}
        and pixel | by pixel,{step}
        that draws | the *picture.*
    """,
    "gone": """
        But now the phone | is gone,{fade}
        so why don't | the particles
        just *drift apart?*{apart}
    """,
    "chains": """
        Because the oil hides
        long | *polymer chains*
        that *can't fit* | between the particles,
        so they *press*{press} | them together
        from outside
        until a *new field* | pulls them away.
    """,
    "stable": """
        So black and white
        both *stay*{stay} | where they are,
        like a | light switch,
        and that's called | *BISTABILITY.*
    """,
    "end": """
        Since only a change | costs *ENERGY,*
        @tone=light @y=1500  one label can show
        @tone=light @y=1500  a new *price,*{pop}
        @tone=light @y=1500  a new *product,*{pop}
        @tone=light @y=1500  or *nothing*{fade} at all,
        and all it needs
        @tone=orange  is the *touch* | of a phone.
    """,
}
