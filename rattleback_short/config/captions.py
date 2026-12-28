"""
config/captions.py -- how the narration is set on screen: short groups of 2 to 6 words, at most two lines ( | ), written by hand so that a phrase is never torn.
The words are the script's own, in order (tools/export.py checks it).

    *word*   a word that matters: bigger, and it keeps its colour        {fx}  right after a word: how it moves as it is spoken (scenes/3d/lib/type.js)
             stay  stands still      shake  trembles      rock  tips to and fro and settles      turn  comes round      twist  ends up five degrees askew
             drop  falls into place  slide  comes in from the side         pop  one beat bigger       fade  goes out
Every spoken word lights up in copper and grows a little as the voice reaches it.
"""

CAPTIONS = {
    "hook": """
        This stone | *refuses*{pop}
        to spin | *clockwise,*
        so it *stops,*{stay}
        *shakes*{shake}
        and turns | itself *around.*{turn}
    """,
    "both": """
        But if you | spin it
        the *other* way,
        it just | *keeps going,*{slide}
        like any | ordinary *stone.*
    """,
    "axe": """
        Some *prehistoric* | stone axes
        do the | *same thing,*{pop}
        and *nobody* | could explain it
        @tone=light until *1896,*
        when a physicist
        found the *secret* | *underneath.*{drop}
    """,
    "flat": """
        So let's | *build one*{pop}
        from the | bottom up,
        starting with | a *flat* base,
        which just | *scrapes*{slide} along
        and *stops.*{stay}
    """,
    "round": """
        If we *round*{rock} | that base,
        the stone balances
        on one | *small point,*{pop}
        so now it can | *spin*{turn} and *rock,*{rock}
        but it still
        *never* turns back.
    """,
    "twist": """
        The trick is
        to *twist*{twist} | the curve
        by about | *five degrees,*{pop}
        so that it | no longer
        *lines up*{twist}
        with the *weight* | above it.
    """,
    "push": """
        Now each time | the stone *rocks,*{rock}
        the table | *pushes*{slide} it
        slightly | *sideways,*{slide}
        and that push
        *always* turns it
        the *same way.*{turn}
    """,
    "fight": """
        So when it spins | the *wrong* way,
        every *rock*{rock} | slows it down,
        and the energy | it loses
        makes the *rocking*{rock}
        even | *stronger.*{pop}
    """,
    "back": """
        Soon the spin | is *gone,*{fade}
        but the stone | is *still rocking,*{rock}
        so the | same pushes
        carry on
        and turn it | *around.*{turn}
    """,
    "name": """
        It's called | a *rattleback,*{rock}
        and if you just | *tap*{drop} one end,
        the rocking alone
        will make | it *turn,*{turn}
        but only ever | *one way,*
        because
    """,
}
