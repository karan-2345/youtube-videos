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
        This *little bird* | keeps *drinking.*
        But what | keeps it *moving?*
    """,
    "sealed": """
        There's *no motor* | and *no battery,*
        just a *sealed* | glass body
        with a *red liquid* | trapped inside.
    """,
    "wet": """
        The *secret* starts | on the outside,
        because its head | is wrapped in *felt,*
        and that felt | is *wet.*
    """,
    "evap": """
        As the water | *evaporates,*
        it carries | *heat* away,
        so the head | turns *cooler*
        than the body.
    """,
    "vapor": """
        Inside, the space | above the liquid
        is full of | its own *vapor.*
        In the *cool* head,
        some of | that vapor
        *condenses* and | the pressure *drops,*
        so the *warmer* | vapor below
        *pushes* the liquid | up the tube.
    """,
    "tip": """
        But as the | liquid *climbs,*
        the bird's | *center of mass*
        climbs *with it,*
        until the bird | is *top-heavy*
        and *tips over.*
    """,
    "reset": """
        Now the bottom | of the tube
        *lifts out* | of the liquid,
        so vapor *rushes* | up through it,
        the pressure | *evens out,*
        and the liquid | *drains* back down.
    """,
    "back": """
        That swings | the bird *upright,*
        and because its beak | just got *wet,*
        the cycle can | start *again.*
    """,
    "engine": """
        So it's a tiny | *heat engine,*
        powered by | *evaporation*
        and the *warmth* | of the room
        around it.
    """,
    "limits": """
        And it *isn't* | perpetual motion,
        because if the head | *dries out,*
        or the air gets | too *humid,*
        the bird *stops.*
    """,
    "last": """
        But as long | as the air
        is *dry* enough,
        and there's *water* | in the glass,
    """,
}
