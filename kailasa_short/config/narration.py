"""Vertical bars mark caption changes. A slash is an editorial line break."""
LINES = [
 ("hook","The deeper they dug,|the taller/this temple got."),
 ("undo","Put back every chip/of stone,|and the whole thing/disappears|into a hillside."),
 ("place","This is Kailasa Temple|at Ellora, in India."),
 ("time","Over 1,200 years ago,|craftsmen began/carving it|from a single mass/of basalt."),
 ("pit","Imagine standing/on that hill.|You're already up/at roof level.|So where do you start?"),
 ("cut","You cut down/around the rock|you want to keep.|As the trenches/deepen,|the sides of the temple/begin to appear."),
 ("risk","But think about/this bridge.|Long before you cut/the passage underneath,|you have to leave/enough stone|to span the gap."),
 ("under","Walk under it,|and even the rock/above your head|is still part/of the hill."),
 ("strike","Chip too much away,|and you can't put/that stone back."),
 ("hall","Inside the hall,|they carved away/the space|between sixteen pillars."),
 ("herd","And down at the base,|they shaped a row/of elephants|that seem to carry|the temple/on their backs."),
 ("end","From the courtyard,|you'd swear they/built it up|from the ground.|But that ground/is the very thing|they took away.")
]
BEATS = [(n, s.replace("|"," ").replace("/"," ")) for n,s in LINES]
