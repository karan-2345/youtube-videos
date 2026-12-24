"""Manual source review plus repeatable checks on figures and script wording."""
from config.narration import BEATS
b=dict(BEATS)
refs="""# Kailasa at Ellora

## Evidence

1. James Fergusson, [History of Indian and Eastern Architecture](https://www.gutenberg.org/ebooks/61178), pp. 334–339, figures 186–187 and 242. The plan, detached pavilion, bridges, sixteen columns, pit and solid base informed the model. Use for physical description only. The author's early attribution and speculative costs are superseded or uncertain.
2. [Encyclopædia Britannica, 11th ed., “Ellora”](https://www.gutenberg.org/files/35169/35169-h/35169-h.htm#ar80). Describes the sunken court and the mass left in the hillside's trap rock, attributes the temple to Krishna I in the eighth century. This entry draws on Fergusson. Both books were read in Project Gutenberg editions via GITenberg.
3. [Ellora Caves, Cave 16 field notes](https://github.com/sansynx/elloracaves/blob/main/index.html) and [excavation sequence](https://github.com/sansynx/elloracaves/blob/main/src/story/chapters.ts). Secondary reconstruction used for the Deccan basalt, working down from above, elephant frieze and possible trench sequence. Its dating differs slightly from the older sources and it notes uncertainty.
4. [Photographic reference set](https://github.com/ShvetPatel10/KailasaTemple/tree/main/resources/images). Aerial, gateway, pillars and reliefs studied alongside the historical drawings. No reference photographs appear in the film.

The original UNESCO web page was inaccessible in this environment. The checks below test the wording against the reviewed observations. They do not establish an exact date or chronology.
"""
def report():
    rows=[
      ("Ellora, India. Monolithic carving", "Ellora, in India" in b['place'] and "single mass of basalt" in b['time'], "1–3. The main rock-cut monument, distinct from later repairs or additions."),
      ("Work began over 1,200 years ago",2026-800>1200 and '1,200' in b['time'],"2–3. Even the end of the eighth century clears this threshold. No claim of completion in one reign."),
      ("A court cut around the rock", "around the rock" in b['cut'] and 'roof level' in b['pit'],"1–3. More of the outside becomes visible as material comes out. The roof-level viewpoint and reverse excavation are illustrations."),
      ("Bridge carved in place", "leave enough stone" in b["risk"] and "part of the hill" in b["under"],"1, 3. The span between the pavilion and hall illustrates the geometric constraint. A cut cannot restore the original continuous rock. Repairs are possible."),
      ("Sixteen pillars in the main hall", "sixteen pillars" in b['hall'] and 4*4==16,"1, p. 335 and plan 186. Columns stand in four groups of four."),
      ("Elephants at the base", "seem to carry" in b['herd'],"3–4. A visual impression of sculpted animals, distinct from the large freestanding pair."),
      ("No total tonnage or construction duration",not any(w in str(b) for w in ['tonnes','18 years','400,000']),"The exact order of the work, hill profile, tools, people, dress, ornament, colours and lighting are illustrative. The central mass stays fixed as the court deepens.")
    ]
    return refs+'\n|Check|Claim|Basis|\n|---|---|---|\n'+''.join(f'|{"PASS" if ok else "FAIL"}|{a}|{c}|\n' for a,ok,c in rows), all(r[1] for r in rows)
