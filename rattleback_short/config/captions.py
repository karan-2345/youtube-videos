"""
config/captions.py -- how the narration is set on screen: short groups of 2 to 6 words, at most two lines ( | ), written by hand so that a phrase is never torn.
The words are the script's own, in order (tools/export.py checks it).   *word*  a word that matters: it turns copper as it is spoken. Everything else
stays warm white, and nothing jumps: words only brighten when the voice reaches them.
"""

CAPTIONS = {
    "hook": """
        This stone can | *reverse* its own spin.
        Watch closely.
    """,
    "both": """
        Strangely, it only | does this when spun
        in *one* direction.
    """,
    "under": """
        The secret | is *underneath,*
        because its | curved base
        is *twisted* slightly | out of line
        with its *weight.*
    """,
    "touch": """
        So when it spins | the wrong way,
        *friction* at this | tiny contact point
        nudges it, | and the stone
        starts to *rock.*
    """,
    "drain": """
        As the rocking *grows,*
        it takes energy | from the spin,
        until the spin | runs *out.*
    """,
    "back": """
        But the stone | is *still* rocking,
        and the same twist
        turns that rocking | into *spin,*
        the other way.
    """,
    "name": """
        This is called | a *rattleback.*
        Even a gentle | rocking motion
        can make it *spin.*
    """,
}
