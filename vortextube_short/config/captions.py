"""
config/captions.py -- how the narration is set on screen: short groups of 2 to 5 words, at most two lines ( | ), written by hand so that a phrase is never torn.
The words are the script's own, in order (tools/export.py checks it); the marks only say how a word is set and how it moves:
  *word*      a word that matters: larger, and it keeps its colour once it has been spoken
  WORD        capitals only where the script leans on the word
  word{fx}    its own movement, always the thing the word means: drop, rise, apart, press, step, flicker, wake, stay, fade, pop, spin, out, slow
  *word*{hot} / {cold}   the colour of heat (vermilion) or cold (sky blue)
A line may start with  @y=1400  (centre of the group) or  @tone=light  (type over a pale picture) or  @tone=orange  (over warm colours).
"""

CAPTIONS = {
    "hook": """
        How can | the *SAME* air
        produce both
        *HEAT*{hot} | and *COLD?*{cold}
    """,
    "ends": """
        Room-temperature | air goes
        into this tube,
        and it comes out
        *freezing*{cold} | at one end
        and *hotter*{hot} | than boiling water
        at the other,
        with no *heater,*
        no *coolant,*
        and no | *moving parts.*
    """,
    "spin": """
        The first clue | is *SPIN,*{spin}
        because | compressed air
        is *fired* in | from the side,
        so it *whirls*{spin} | along the wall
        at up to a *MILLION*
        turns | a minute.
    """,
    "back": """
        At the far end, | a *cone*
        lets only the *outer* | air escape,
        while the rest | is forced
        *BACK*{drop} | through the middle,
        so now one whirl
        runs *inside* | another.
    """,
    "expand": """
        The second clue | is *PRESSURE,*{press}
        because spinning | squeezes{press} the air
        against the wall,
        so when some of it
        slips into | the middle,
        it *EXPANDS,*{apart}
        and that makes | it *cold.*{cold}
    """,
    "but": """
        But that *CAN'T* be | the whole answer,
        because air | moving inwards
        also spins | *FASTER,*{spin}
        like water | round a drain,
        and once it | slowed{slow} down,
        it would be just | as *warm*{hot}
        as before.
    """,
    "rub": """
        So the last clue | is *FRICTION,*
        because the | *fast* middle
        *rubs* against the air | around it
        and *drags* it along,
        which passes its | *ENERGY* outwards,{out}
        layer by layer,{step}
        until the middle | comes out *COLD*{cold}
        and the outside | comes out *HOT.*{hot}
    """,
    "sum": """
        Nothing | was *created,*
        and if you *mixed* | both streams again,
        you'd be almost back
        at *room* | *temperature.*
    """,
    "end": """
        Physicists | still *ARGUE*
        about the details,
        but with nothing moving
        that could | wear out,
        it already cools
        *cutting tools* | in factories,
        and everyone | who sees it
        still *asks,*
    """,
}
