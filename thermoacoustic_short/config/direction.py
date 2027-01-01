"""Read a thought across each breath. Give the two wall contacts extra time."""
def say(s,r=1.08,p=.15,k=1.33,pause=0):
    return s,dict(rate=r*.977,pitch=p,range=k,pause=pause)

DIRECTION = {
 "hook":[say("This *speaker* isn't playing ~music.~",1.02,.32,1.38,.06)],
 "build":[say("It's being used to build a *refrigerator.*",1.05,.18,1.35,.06)],
 "ask":[say("But ^how^ can *sound* make things _cold?_",1.02,.35,1.48,.07)],
 "push":[say("When the _cone_ pushes ^forward,^"),say("it *squeezes* the air,"),say("which _warms_ up.",1.05,.37)],
 "pull":[say("As it pulls _back,_"),say("the air expands and ~cools.~",1.04,-.18)],
 "cancel":[say("But the _next_ squeeze warms it *right* back up.",1.09,-.22)],
 "tube":[say("So we attach a _tube_"),say("and play *one* powerful ~tone.~",1.025,.24,1.38,.11)],
 "tune":[say("At just the _right_ ^pitch,^"),say("the reflections *reinforce* the sound,",1.095),say("building a _standing_ wave.",1.045,.25)],
 "rock":[say("Now the air swings _back_ and ^forth,^"),say("but how do we move *heat* just _one_ way?",1.065,.28,1.41)],
 "insert":[say("We slide in a _stack_ of plates"),say("with *tiny* gaps between them.",1.06,.33)],
 "follow":[say("*Watch* this little patch of _air._",1.01,-.32,1.28,.07)],
 "hot":[say("As it moves _right,_"),say("it gets *squeezed,*"),say("grows _hotter_ than the wall",1.075,.24),say("and *gives* it heat.",1.035,.1,1.36,.03)],
 "cold":[say("On the way _back,_"),say("it ^expands,^"),say("gets _colder_ than the wall",1.075,-.25),say("and *picks* up heat farther _left._",1.045,.14,1.4,.03)],
 "relay":[say("So the _air_ ends up where it ^started,^",1.10,.12),say("but the *heat* has moved _one_ step to the right.",1.06,.28,1.42)],
 "chain":[say("And the *next* patch takes it another _step._",1.065,.42)],
 "split":[say("As that repeats,",1.08),say("one end ~cools~ down",1.06,-.3),say("while the other *heats* up.",1.07,.25)],
 "use":[say("With _two_ heat exchangers,",1.095),say("one end *absorbs* heat from the fridge",1.10,.20),say("and the other _releases_ it into the room.",1.095,-.12)],
 "end":[say("This _thermoacoustic_ refrigerator has _few_ moving parts",1.08,.21),say("and uses *plain* air,",1.1,.23),say("but _friction_ wastes some of the electrical power",1.10,-.22),say("driving that _speaker._",1.05,.03,1.38)]
}
