# context.md: how to make a premium long-form 3D explainer, from idea to upload

You are reading the working manual of a small animation studio that so far made vertical science Shorts (about 70 seconds each) and now wants
**long-form films: 16:9, 8 to 12 minutes, the same premium quality**. The Shorts that set the bar are the hydraulic ram pump, Tesla's valve, magnetic
gears, the water vortex ring, the battery-free E-ink sticker and the calm remake of the Hilsch vortex tube. You don't need to have seen them: this file
says what they do and how.

Everything here was learned by making those films, except where a line says **[new for long form]**: that is a design decision for the longer format,
reasoned from the Shorts, not yet proven on a finished 10-minute film.

**Contents**
1. How to use this file
2. What "premium" means here
3. From Short to long form: what stays, what changes
4. Topic, research, facts
5. Story
6. Script
7. Voice
8. Production design: machines, materials, colour
9. Solve the physics, then draw it
10. Cinematography
11. Editing
12. Lettering on screen
13. Sound effects, music, mix
14. The pipeline, step by step
15. Checks before anything is called finished
16. Lessons that cost hours
17. Upload package
18. Work order with gates, and prompts to paste
19. The engine: complete code

---

## 1. How to use this file

**You need** an assistant that can run commands and see pictures (a coding agent), a computer with Python 3.10+, Node 20+, ffmpeg and about 20 GB of free disk. A
real graphics card is a big help but not required. If you can only chat, use parts 2 to 13 and 17 for story, script and shot lists, and let the person run part 19.

**Start a project:** put this file in an empty folder and run

```bash
python3 - <<'EOP'
import re, pathlib
s = pathlib.Path("context.md").read_text(encoding="utf-8")
for p, body in re.findall(r"^#### FILE `([^`]+)`\n+```\w*\n(.*?)\n```$", s, re.S | re.M):
    f = pathlib.Path(p); f.parent.mkdir(parents=True, exist_ok=True); f.write_text(body + "\n", encoding="utf-8"); print(f)
EOP
bash setup.sh
```

That unpacks part 19 (voice, renderer, camera, studio, materials, fluid solver, effects, music, mix, checks and two tiny demonstration chapters) and installs
what it needs. Then follow part 14.

**Rules for you, the assistant**
- The person gives the topic and sometimes the hook. If they give a hook, use it word for word. A pasted brief gives the topic, not the script: write the script in the style of part 6 anyway.
- Work in the order of part 18 and stop at its gates. Never start a full render before the stills and the quick preview were looked at.
- **Look at your own pictures.** Render stills, open them, and say what is wrong before you say what is right. Judge at full size, not only on a contact sheet.
- When a claim can't be confirmed, say so and ask before building a film on it.
- Report honestly: what was checked by eye, what only by measurement, what was simplified.
- No sampled music, no stock footage, no generated video clips: every picture and every sound is made here, so there is nothing to license.

---

## 2. What "premium" means here

A viewer calls a film premium when nothing in it looks accidental. In these films that comes from ten habits.

1. **One idea per shot, and the picture proves the sentence.** When the voice says "it snaps shut behind it", the valve snaps shut on *snaps*.
2. **The motion is real.** Water, magnetic fields, vortex rings and rolling stones are solved first and then drawn. A viewer can't name the difference, but sees it.
3. **Machines are built like machines.** Every edge has a small bevel, parts fit, screws have heads, cut faces are hatched, and nothing floats.
4. **Quiet materials.** Matte to satin steel, cast iron, muted brass, copper, oak, plaster. Only glass, water and eyes may shine.
5. **Colour carries meaning.** A neutral dark stage and one or two signal colours, each standing for one thing through the whole film.
6. **The camera is always travelling, slowly, for a reason.** It leads the eye to the next thing the voice will name.
7. **Cuts are motivated.** Shots flow by movement, by matching shapes, or by a clean hard cut on a word.
8. **Light comes from big soft sources** and draws a bright line along edges, with a gentle pool behind the subject.
9. **Sound sits exactly on the picture**, because both read the same list of times.
10. **Every frame is checked**: by eye at full size, and by scripts that look for pops, flashes, frozen frames and flicker.

**What makes it look cheap, never do these**
- neon, indigo, cyan, purple gradients, glowing outlines, "futuristic" grids, particles for decoration
- glossy lacquer, mirror floors, polished gold, strong bloom, lens flares
- patterned or tinted floors, coloured props, a different colour for every part, too much brown
- boxes, plates, pills or cards behind text; text that bounces, spins or types itself; emoji and icons
- stick figures and ball-headed mannequins; people where none are needed
- a slideshow: one still picture per sentence with a slow zoom
- a script of separate punchy captions ("No motor. No fuel. Just water.") instead of joined sentences
- formulas, derivations and units a viewer has to work with

The user's own words on this, worth keeping in mind: "don't compromise with animations", "not black and white and nor extra colourful, specially in machine and
engineering related", "everything too much shine and glossy, don't make like this again", "don't break the line suddenly, use prepositions and conjunctions".

---

## 3. From Short to long form: what stays, what changes

| | Short (proven) | Long form **[new for long form]** |
|---|---|---|
| Frame | 1080 x 1920, 60 fps | **1920 x 1080, 30 fps** (60 fps or 4K if you have a graphics card) |
| Length | 65 to 72 s | **8 to 12 min**, in 6 to 9 chapters of 60 to 100 s |
| Words | 228 to 235, about 190 to 200 a minute | **about 1,450 to 1,650 for 10 min**, 150 to 165 a minute counted over the whole film |
| Shots | 25 to 30, about 2.6 s each | **110 to 150**, 4 to 7 s on average, anything from 2 to 20 s |
| Opening | one sentence, 4 to 8 s | **cold open of 15 to 20 s**, then the set-up, first problem by 1:00 |
| Ending | loops into the first frame | **no loop**: payoff, one wider thought, and 15 to 20 s that can carry the end screen |
| Silence | none | **a beat of 1.5 to 4 s without voice after every reveal** |
| Captions | burnt in, up to three words at a time | **a clean subtitle file**; on screen only titles, part names, counters, honest foot notes |
| Structure on screen | PROBLEM 1, 2, 3 | chapter cards, and PROBLEM n inside a chapter when it helps |
| Sets | a new set every few seconds | **6 to 10 sets, built deeper and revisited**, round one hero machine |
| Production | one scene file | **one folder per chapter**, built, timed and rendered alone, then joined and mastered as one film |

**What long form buys you.** In a Short the ram pump's air dome gets one sentence. In a long film it gets a minute: first the pressure trace jumps and a pipe shudders, then a dome of
air is squeezed on screen like a spring, then the jerks melt into a steady stream while nobody speaks. Use the time for *watching*, not for more facts.

**What long form punishes.** A Short's density is tiring after two minutes. Keep the voice slower, let each chapter have one quiet stretch, change the scale of the picture (whole
machine, one part, inside the part) at least every 30 seconds, and give the viewer a new question before the old one is fully closed.

**Don't stretch a Short.** A long film needs a topic with a chain of at least five real problems, or one mystery with at least four honest clues.

---

## 4. Topic, research, facts

**A topic works when** it can be asked as one sentence that sounds slightly impossible, the answer is *mechanical* (one thing causes the next, and all of it can be shown), the pictures are of
real objects with parts that move, and an ordinary person has met something like it. "How magnets work" is a subject. "These two gears never touch, yet one is turning the other" is a film.

**Test for long form [new for long form]:** write the chain of causes on one page as *but* and *so*. Five or more honest links, or four or more clues, carry 10 minutes. If the chain has
three links, it's a Short. Then check that at least one moment can be *watched* for ten seconds with no voice at all.

**Research rules**
- Every sentence that states something gets a line in `facts.md`: the claim, the source, and a check. Prefer patents, papers, manufacturers' data sheets, museums and engineering schools; use encyclopedias to find those.
- Do the arithmetic yourself. "About a tenth reaches the top" was checked as 70 % efficiency x 5 m fall / 35 m lift = 10 %.
- Note what is **simplified** or **exaggerated** next to the claim, and own up to it: on screen in a small foot note (SLOW MOTION, DRAWN THICKER, NOT TO SCALE) and in the description.
- If the famous number has no reliable source, don't use it. Tesla's patent speaks of 200 times the resistance backwards; measurements at steady flow say about twice. The film said "about twice" and made that the next problem, which was the better story anyway.
- When experts disagree, say so in the film. The vortex tube film ends on STILL DEBATED, and that honesty is one of its best moments.
- If a page couldn't be opened and you only read a search summary, write that down too.

A line of `facts.md` looks like this:

| | Claim in the script | Source and check | Simplified? |
|---|---|---|---|
| PASS | "in 1796 Montgolfier adds a valve that the water itself slams shut" | first self-acting ram, for his paper mill; some sources say 1797-98 | the order of the steps is a teaching order |

**Gate:** no storyboard until every claim says PASS, or the sentence has been changed.

---

## 5. Story

### Four shapes that worked in the Shorts
1. **The problem ladder** (ram pump, Tesla valve, magnetic gears). Build the machine from nothing. Each *but* is the next problem, each *so* is the part that solves it, and the solution
   itself causes the next problem. At the end the finished machine stands there and the viewer could have invented it.
2. **One question, answered in parts** (vortex ring). "It's made of nothing but water, so why doesn't it fall apart?" Every chapter answers one part, and the last line gives the whole answer in one breath.
3. **The mystery in questions** (E-ink sticker). Where does the power come from? How can so little power draw a picture? What holds the picture when the power is gone?
4. **The mystery in clues, with a false answer** (vortex tube). Clue 1: spin. Clue 2: pressure, where most explanations stop. The film *lets the viewer believe it*, then shows why it can't
   be the whole answer, and goes on to clue 3. A false answer that is fairly taken apart is the strongest middle a long film can have.

### The ram pump as a chain, so you see how tight it should be
> water never climbs higher than where it started -> **so** let it race, then slam the pipe shut -> **but** the pressure has nowhere to go -> **so** add a second pipe -> **but** the water falls back -> **so** add a one-way valve
> -> **but** it climbs in violent jerks -> **so** trap air in a dome -> **but** somebody has to work the tap all day -> **so** let the water slam the valve itself -> **but** the water slowly eats the air -> **so** a tiny hole sips in a new bubble on every beat.

### The shape of a 10-minute film **[new for long form]**

| Time | What | How it feels |
|---|---|---|
| 0:00 to 0:20 | **Cold open.** The impossible thing, already moving in the first frame, and the one question the film will answer. It shows exactly what title and thumbnail promise | wonder |
| 0:20 to 0:55 | **Set-up.** Why the obvious explanation or the ordinary machine fails. What is at stake, in everyday words | "that should be easy" |
| 0:55 to 2:15 | **Chapter 1.** The first problem and its fix, as simple as possible. The viewer learns how this film works | "I get it" |
| 2:15 to 3:45 | **Chapter 2.** The fix causes a new problem | momentum |
| 3:45 to 5:15 | **Chapter 3.** The deepest look: inside, slice, slow motion. The film's most beautiful minute sits here, near the middle, where viewers tire | awe |
| 5:15 to 6:45 | **Chapter 4.** The false answer falls, or the machine fails badly. The low point | "oh no" |
| 6:45 to 8:15 | **Chapter 5.** The key idea, the one the whole film was built to make understandable | "of course!" |
| 8:15 to 9:15 | **Payoff.** Everything runs together, long takes, little voice; then the real world: where it is used, what it can't do | satisfaction |
| 9:15 to 9:45 | **One wider thought** that a viewer repeats to a friend, and the answer to the opening question in one plain sentence | calm |
| 9:45 to 10:00 | **End screen** over the hero machine in a wide, quiet shot with free space on the right | rest |

### Keeping people watching, without tricks
- **The first 30 seconds** must match title and thumbnail. No channel intro, no "in this video", no greeting, no logo sting.
- **Open the next question before closing the last one.** The final sentence of a chapter is the problem of the next: "And that would be the end of it, if the air stayed where it is."
- **Change something big every 20 to 40 seconds**: scale, side of the machine, light, speed of time, or silence.
- **Put a small reward in every chapter**: a satisfying mechanical moment that would work as a clip on its own.
- **Remind, don't recap.** After 5 minutes one picture (the machine as built so far, one slow turn) and half a sentence are enough.
- **Call back.** Something odd from the cold open gets its explanation at the end.
- Ask for nothing before the payoff. One short line about the channel at the end is enough.

### Outline template: fill this in before writing a word of script
```
PROMISE (one sentence, slightly impossible):
QUESTION the film answers:                     ANSWER in one plain sentence:
HERO MACHINE / OBJECT (what is on screen most):
SIGNAL COLOURS: red = ...    blue = ...
CHAPTER n  title | problem | fix or finding | what we WATCH (the silent beat) | set | what must be simulated | last line (the next question)
FALSE ANSWER, and what takes it apart:
CALLBACK (planted in the cold open, paid off at the end):
SIMPLIFIED OR EXAGGERATED (and how the film says so):
```

---

## 6. Script

**The one rule that matters most: sentences flow into each other.** The first rattleback film followed its brief word for word in short separate captions, and the user called it "AI slop, not
connection between sentences". Join thoughts with *so, but, and, because, when, until, since, which, while, although, even though*. Read it aloud: if you could shuffle the sentences, it isn't a story yet.

| Don't | Do |
|---|---|
| "The pressure spikes. Nowhere to go. Bang." | "The rushing water has nowhere to go, so the pressure shoots up, like the bang you hear in old pipes." |
| "Enter: the check valve. Simple. Brilliant." | "So we add a one-way valve that snaps shut behind it, and now every bang lifts the water higher." |
| "It's not a pump. It's a heartbeat." | "With only two moving parts, some of these pumps have been beating for over a hundred years." |
| "Here's where it gets interesting." | (say the interesting thing) |

More rules
- **For everyone, not only science people.** No formulas, no unexplained terms. Name a part *after* the viewer has seen what it does. A number appears only if it surprises, and then with something to compare it to.
- **Say why, not only what.** Every step has a *because*.
- **Speak to the picture.** If a sentence can't be shown, cut it or change it. Verbs beat adjectives: slams, hops, curls, sips, drags, lets go.
- **We and you** are allowed: "we slam the end shut", "follow one drop of dye".
- No rhetorical stacks, no "but wait", no "what if I told you", no lists of three for rhythm, no dashes for drama. Real questions only when the film answers them.
- Contractions are fine. Sentences of 12 to 28 words with one turn in them are the sweet spot for this voice. One short sentence after two long ones lands well.
- **Leave holes.** Mark silent beats in the script as numbers of seconds. Write the sentence *before* a silence so that it makes the viewer look: "and if you follow just one ball,".

**Openings that worked**
- "This pump pushes water up a mountain with no motor, no fuel and no electricity, and it was built one problem at a time."
- "These two gears never touch, yet one is turning the other through nothing but air."
- "This ring is made of nothing but water, and it's flying through more water, so why doesn't it just fall apart?"
- "Touch this blank sticker with a phone and a picture appears, and when the phone leaves, the picture stays, even though there's no battery inside."

Pattern: **the thing** (this pump, these two gears), **the impossible fact**, joined by *yet, with no, even though, so why*. In a long film the next two sentences make it worse, then ask.

**How one Short beat grows into a chapter.** The Short said: "But it climbs in violent jerks, so we trap air in an iron dome, which squeezes like a spring and smooths the flow." As a long-form chapter:

> But there's something wrong with the way it climbs. Every bang throws a slug of water up the pipe, and then that slug stops dead until the next one arrives, so the whole column has to be shoved into motion again and again. *(2.5 s: we watch the pipe jump in its brackets)*
> You can feel why that's a problem if you've ever pushed a car that keeps stopping, because starting it is the hard part, and keeping it rolling is easy. So what the pump needs is something that keeps pushing while the valve is shut.
> And the thing they used was ordinary air. If we put a hollow iron dome beside the valve, the water that rushes in squeezes the air at the top like a spring, and when the bang is over, that spring pushes back. *(4 s: the jerks melt into a steady stream)*
> So now the pump beats, but the water simply flows, and it would keep flowing for years if the air stayed where it is.

Same facts, but there's a feeling of the problem, a comparison from daily life, two moments to watch, and a last line that opens the next chapter.

**Length:** 1,450 to 1,650 words for 10 minutes, and count before you record. At this file's setting (`VOICE_SPEED` 0.87) the voice reads about 205 words a minute *inside* a paragraph, so the 150 to 165 of the whole film come from
pauses between sentences, silent beats, the cold open and the end. If a chapter feels rushed, cut words or add a silent beat before you slow the voice further.

**Read-through test** before going on: (1) cover the pictures, does it hold as a radio piece? (2) cover the words, do the pictures tell it? (3) does each chapter's last line make you want the next? (4) is every claim in `facts.md`?

---

## 7. Voice

The voice is **Kokoro, `af_heart`**, a free, open text-to-speech model that runs on an ordinary computer (a chapter takes well under a minute on 4 CPU cores). Straight out of the box it is pleasant but even. What makes it perform is **direction**: the
engine (`tools/voice.py`) cuts the model in two and changes the length, pitch and energy it planned for every sound *before* the sound is made. Nothing is stretched afterwards, so it never sounds processed, and the exact time of every word falls out for free.

A beat is a list of phrases with settings:
```python
("dome", [("But it climbs in *violent* jerks,", dict(rate=1.03, range=1.35, pitch=.3)),
          ("so we trap _air_ in an iron dome,",  dict(rate=.98, range=1.3, pause=.05)),
          ("which squeezes like a ~spring~",     dict(rate=.95, range=1.35)),
          ("and smooths the flow.",              dict(rate=.93, range=1.2, pitch=-.3))]),
```

| Setting | Meaning | Useful range |
|---|---|---|
| `rate` | pace of the phrase, 1 = normal | .90 (weight, wonder) to 1.08 (rushing, listing) |
| `pitch` | the whole phrase up or down, in semitones | -.6 to +.6 |
| `range` | how far the melody swings | 1.2 to 1.45; below 1.1 sounds bored |
| `loud` | energy | 0 to .15, rarely |
| `pause` | extra silence after the phrase, in seconds | .03 to .3 |
| `*word*` | strong stress: higher, longer, louder | one or two a sentence |
| `_word_` | light stress | the second most important word |
| `~word~` | dark stress: lower, longer | weight, failure, a secret |
| `^word^` | rises and stays open: the sentence goes on | before a comma that holds something back |

**Directing by feeling, not by rule**
- Decide what the sentence *is*: a worry, a discovery, a secret, a shrug. Problems sit a little lower and slower, fixes a little higher and quicker, the key idea slow and close.
- Stress the word that is **new**, not the noun that was said before.
- Build a hope and let it fall: a list that climbs in pitch, then the last phrase drops.
- Vary neighbouring phrases by .03 to .08 in rate and .2 to .5 in pitch. The same settings three times in a row is what "robotic" means.
- In long form use **less** of everything than in a Short. Save `*strong*` for words the picture also hits.

**Pronunciation:** run `python3 tools/voice.py <chapter> --phonemes` and read every name and number. Years and large numbers go wrong ("1796"): put the spoken form in `SAY`, and odd names in `IPA`. Subtitles keep the digits.

If you use another voice (a person, or another service), keep the contract: `build/<chapter>/voice.wav` (mono) and `timings.json` with the start and end of every word, for example from forced alignment. Everything after that stays the same.

---

## 8. Production design: machines, materials, colour

### One hero machine **[new for long form]**
Pick one object that carries the film and spend a third of the building time on it. It appears in every chapter, more complete each time. Around it build 6 to 10 sets, each used for several shots:
the hero in the studio, the hero cut open, one part in macro, the inside of a channel or a field, a side-by-side comparison, one real place where it is used, and one everyday object for the comparison.

### How to build a machine that looks real
- **Work from drawings**: patents, exploded views, data sheets. Decide the real size of ten parts first, then derive the rest. Write the numbers once, and let picture, simulation and sound read them.
- **Bevel everything.** A 1 to 2 % chamfer catches a line of light. A sharp edge looks like a toy.
- **Turned parts** come from a profile spun round an axis (`turnedZ`), **plates** from an outline with holes (`extrude`, `plateGeo`), **castings** from one signed-distance function that gives the outside, the hatched cut face and the water's channel, so they always fit.
- **Details that sell it**: cap screws with a hex socket, washers, a groove where two parts meet, a gasket, tool marks that run the way the tool ran, pole letters on magnets, a paint line that stops at the machined face.
- **Everything is held by something.** Look at every joint from outside at full size. A valve once floated 4 cm above its foot, in the first shot.
- **Cut-aways**: show a clean plane, hatch it, draw the cut face the moment it starts to open, and label it if it isn't obvious.
- **Exploded views**: parts leave along the axis they are assembled on, in assembly order, wait half a second, and fly home with a small overshoot (`land()`), each with its own click. This is the most loved shot of every film.

### Materials: matte to satin
| Material (name in `materials.js`) | Colour | Metalness, roughness | For |
|---|---|---|---|
| `turned`, `brushed`, `shaft` steel | `#b4b9bd`, `#aeb3b7`, `#c4c8ca` | 1, .30 to .38, highlights drawn out along the tool marks | rings, plates, shafts |
| `cast` iron, `plate` | `#23272a`, `#2a2f33` | .35 to .5, .52 to .62 with fine grain | bodies, stands |
| `brass`, `copper` | `#b9a88a`, `#b58a72`: dull, never yellow or pink | 1, .42 to .44 | one or two fittings |
| `signal(colour)` | crimson `#8E0D18`, blue `#143A6E` | painted, satin | only parts that mean something |
| glass | clear, edges slightly darker | thin highlights only | tubes, windows |

Satin metal shows its **surroundings**, so it needs something to reflect: big soft light cards, one dark band, a warm strip behind. That lives in `buildEnv()` in `studio.js`. Metal that looks like grey plastic is a missing environment, not a wrong colour. Metal that looks black faces a dark wall: move the camera or a card.
`calm(scene)` at the end of every set keeps stray materials inside these limits.

### Colour with a meaning
1. Stage: neutral blue-grey, dark, plain floor. No pattern, no tint.
2. Machine: its real metals.
3. **One or two signal colours**, each with one meaning for the whole film. Red and blue have been north and south, hot and cold, pressure and ordinary water, dyed and still water. Say it once in the picture and never break it.
4. Nature keeps its own colours, never pushed; water is deep natural blue, never turquoise.
5. Red fading over blue makes purple: let the blue go grey first.
6. Measure it: on a machine film about 10 % of the picture has a clear colour. `check.py` warns above 35 %.

The first vortex tube film had a green workshop, a patterned floor and glossy metal, and the user rejected it: "even colour the floor man". The remake kept every cut, every word and every sound, and only took colour and gloss *out*: a grey-blue studio, dark iron, clear glass, and colour on nothing but the air, where it means heat. That version is the standard.

### Light
- A big soft key from upper left and slightly in front, a cooler rim from behind right, a weak fill, and a soft pool of light on the backdrop behind the subject so its outline reads.
- Contact shadows under everything. The shadow map should hug what the camera sees.
- Expose for the metal: highlights on steel close to white but not burnt, blacks not crushed.

### People
Most engineering films need none. If you need them, never use ball-headed figures. A believable face takes a textured skin, strand hair, wet eyes, and eyelids that sit right; that is a project of its own, so first ask whether a hand, a silhouette, a portrait or the machine alone would do.

---

## 9. Solve the physics, then draw it

This is the habit that sets these films apart: **where something flows, turns, bends, attracts or breaks, compute it with a small honest solver, record it, and play the recording back in the renderer.** Viewers have watched water all their lives.

| Phenomenon | Solver that worked | How it was drawn |
|---|---|---|
| water in a channel, a valve, round a post | 2D lattice Boltzmann, a few hundred cells across, minutes to run (`tools/fluid.py` below) | dye threads and particles on a plane behind glass, in a milled steel block |
| vortex ring | axisymmetric Navier-Stokes, then 3D spectral for the breakup | the dye's own outline carried by the flow; ray-marched volume |
| magnetic field of wheels | 2D magnetostatics solved **once per harmonic**, then summed for any angle | contour lines of the vector potential = field lines, with running pulses |
| field of a coil | Biot-Savart sum | lines followed through the real field |
| hot and cold air in a tube | 2D swirling compressible flow with energy | a few hundred streaks and about six strong streamlines, coloured by heat |
| rocking stone, falling blocks | rigid body with contact and friction; half the time step as a check | played back; the same contact forces also make the sound |
| cloth, chains, tentacles | position based, node after node, with velocity correction | skinned mesh |
| pressure in a pipe | a clock with stages: rush, slam, spike, throw, recoil | a coloured front that travels |

**Rules**
- Run it once, save frames, and never simulate inside the renderer: every frame must be a pure function of time, or it can't be rendered in pieces.
- Keep the fastest cell under .2 (lattice Boltzmann). Halve the step and see whether the answer changes. Check one number against a source.
- **Measure the change per frame of every recording.** A stopped clock once left a whole scene of water standing still, and no still picture showed it.
- Dye tells the story: thin threads show curling, dashes show speed. Dye washed evenly grey shows nothing. Let it in gradually, never along a hard edge.
- Slow motion interpolates **between** recorded steps along the velocity, or it stutters (`record.js` does this).
- A fine repeating pattern that moves about half its spacing per frame strobes and seems to run backwards. Slow the shot, space the lines wider, or thin them out as it speeds up. At 30 fps this bites twice as early as at 60.
- If a phenomenon can't be solved in reasonable time, use a formula that has the right behaviour and say so in the notes. Never pass a guess off as a simulation.
- The label says what it is: SIMULATED FLOW, SLOWED DOWN, SPEEDS EXAGGERATED.

---

## 10. Cinematography

Think like someone who has one good camera, a slider and a macro lens, in a quiet dark studio.

### The shot vocabulary
| Shot | Use | Length in long form | Lens (vertical angle) |
|---|---|---|---|
| **Hero wide**, slow quarter orbit | start of a chapter, payoff | 6 to 12 s | 24 degrees |
| **Push in** to the part that matters | just before the voice names it | 4 to 7 s | 24 |
| **Macro** with shallow focus | contact, texture, the exact place where it fails | 3 to 6 s | 18 to 20 |
| **Cut-away** or slice | what happens inside | 6 to 15 s | 20 |
| **Exploded view** | "it's made of only five parts" | 6 to 10 s | 24 |
| **Side by side**, same angle, same light | "with" and "without", forwards and backwards | 5 to 9 s | 20 |
| **Top-down plan** | layouts, fields, cross sections | 5 to 10 s | 15 to 20 |
| **Follow** one ball, one drop, one tooth | cause and effect over time | 5 to 10 s | 20 |
| **Dive**: outside to inside in one move | the deep look in the middle of the film | 4 to 6 s | 24 |
| **The held frame** | the silent beat; nothing moves but the subject | 3 to 6 s | any |
| **Real place** | why it matters | 5 to 10 s | 28 to 35 |

### The camera table
A shot is written as **what it looks at, how much height is in frame, from where, through which lens**:
```js
case 'macro': return key(t, [C(a, x, y, z, viewHeight, azimuth, elevation, lens), C(b, ...)]);
```
Two keys give a slow move that is **still travelling at both cuts**, which is what makes a sequence feel continuous. Three or more give a smooth curve.

### Rules of the eye
- **Long lenses.** 18 to 24 degrees keeps machines noble. Wide angles make toys.
- **Small moves.** In 6 seconds change the height in frame by 10 to 25 %, or the azimuth by .15 to .4 radians. Not both at full strength.
- **Direction carries meaning.** Pushing in: this matters. Pulling out: here is the whole. Sideways: and then. Rising: result. Keep forwards going the same way across the screen in every shot (in the valve film forwards was always up).
- **Compose for 16:9.** Subject on the right third, titles and labels in the calm left, or the other way round, and stay with one choice for a sequence. Wide frames tempt you to centre everything: don't.
- **Leave a calm area** for every title before you animate: plain backdrop, never across bright steel or a busy edge.
- **Depth of field tells the eye where to look.** Focus on the exact contact point; only the macro shots get a shallow field.
- **Match neighbours.** Two shots with nearly the same framing look like a mistake. Change the size by at least a third or the angle by at least 30 degrees, or join them into one move.
- **A camera that arrives settles one way.** Drifting back before the cut reads as a bounce. Ease the speed of a ride-along in, not its angle.
- **Motion blur** half a frame (180 degree shutter), with 2 samples when calm and up to 12 in a fast pass (`samplesFor`).
- Never fly through walls, stands or a hand. Check the whole path, not only the two ends.
- At 30 fps **slow every pan down**: nothing important should cross the frame in less than about 4 seconds, or it judders.

### A chapter's rhythm of sizes
wide -> medium -> macro -> **inside** -> *held frame* -> comparison -> wide. Reading the sizes of ten shots in a row should look like a wave, not a line.

---

## 11. Editing

- **Cut on words.** The shot changes .2 to .35 s *before* the word that names the new thing, so the eye has arrived when the ear gets there. Actions land exactly on their word: the anchor is the word's measured start.
- **Rhythm:** explaining shots 4 to 7 s, a problem can speed up to 2 to 3 s, the deep look and the payoff get 10 to 20 s. After three quick cuts give a long one.
- **Transitions**, in order of preference: a cut that continues a movement; a match cut (round valve to round moon, pipe to tunnel); a plain hard cut on a strong word; a camera move that carries on; a dissolve only when time passes or one body turns into another; black only between big parts. No wipes, zoom blurs, glitches or light leaks.
- **Sound leads.** Let the next chapter's first sound start .3 to .6 s before its picture (a cue with a negative time), and let the music's tail ring over the cut.
- **What the words promise finishes on screen** before the cut and stays for about half a second.
- **Silent beats:** after a reveal stop talking for 1.5 to 4 s. The music comes up by itself, because the mix ducks only under speech. One longer one (6 to 8 s) near the middle or in the payoff.
- **Reuse with a change.** When a set returns, something must be new: one more part, another light, a cut-away, the same shot in slow motion.
- First and last frame of every shot go onto one sheet (`look.py <chapter> out.png mids .03 .97`). Most editing mistakes are visible there.

---

## 12. Lettering on screen

- **Gelasio Bold, white, with a dark edge and a soft shadow. No box, plate, card or pill behind anything.** It fades in over a quarter of a second and rises a few pixels. Nothing else moves.
- Sizes for 1920 x 1080: chapter name 104 px, title in CAPITALS 68 px (two short lines at most), part names 36 px, foot notes 26 px capitals with wide spacing, counters 150 px.
- **Kinds of lettering, and nothing else:**
  1. **Chapter card**: small PART TWO, large name, over a slow live shot with room on the left. 3 to 4 s. Never on black.
  2. **Title**: two to five words that say the finding (NOTHING SLIDES, IT EATS ITS OWN AIR). One per shot at most, and only in about a third of the shots.
  3. **Problem tag**: small PROBLEM 2 above a title when the film climbs a ladder.
  4. **Part name** with a thin line that draws itself to the part and follows it.
  5. **Counter** for a number that changes while we watch.
  6. **Foot note**: SLOW MOTION, DRAWN THICKER, a source.
- **Never print what the voice is saying word for word.** The subtitle file does that. On screen goes what the ear can't hold: a name, a number, the finding.
- Keep a 5 % margin on all sides. Keep the lowest 15 % free (subtitles and the player's bar), and the right half free during the last 20 s (end screen).
- A label that states a number appears only after the counter has passed it. It stays readable for at least 1.2 s plus .3 s a word.
- Lettering is rendered as its own transparent layer, so wording can change in minutes without touching the picture.

---

## 13. Sound effects, music, mix

**Three layers, all synthesized, all driven by `scene.json`.**

**1. The voice** is the reference. Everything else is set against its loudness.

**2. Effects** make objects physical.
- Every contact has a sound: a part that seats (`click`), something heavy (`thud`), a struck ring (`ting`), balls in a race (`roll`), stick and slip (`drag`), water, air, a hum.
- Effects read the **same clock** as the picture. If a wheel's angle comes from a function, its tooth clicks come from the same function. A simulated object can play itself: slide from its contact speed, knocks from its load.
- Camera moves get a quiet `whoosh` only when something really passes the lens. A `rise` leads into a cut, a `boom` marks a reveal. Two or three of each in a film, not in every shot.
- **Room tone never stops.** Digital silence sounds like a fault.
- A chapter can bring its own: `def sfx_slam(seed=1): return array` in its `script.py`.

**3. Music** is a quiet bed that knows the story.
- Give the film one key, one tempo family (66 to 84 beats a minute) and one small tune of 4 to 6 notes that returns at the payoff.
- **Let the arrangement tell the structure:** a layer joins with every solved problem (ram pump); two voices never sound together until the two gears finally mesh (magnetic gears); the tune runs backwards when the stone turns back (rattleback); the beat drops out when the ring starts to wobble (vortex ring).
- Choose instruments by material: glass and celesta for magnets and cold, wood and plucked strings for mechanical things, cello for weight, felt piano for wonder.
- Leave the bar before a reveal nearly empty. That does more than any riser.
- In a long film give the bed a rest: one stretch of 20 to 40 s in every three minutes with only effects and room tone. **[new for long form]**

**Mix**
| | Setting |
|---|---|
| Effects | 9 LU under the voice (8 in the Shorts), another 4 dB down while it speaks |
| Music | 14 LU under the voice (12 in the Shorts), another 5 dB down while it speaks, back up within .8 s |
| Master | -14 LUFS integrated, true peak below -1 dBTP; one linear gain, a limiter only for stray peaks; no pumping loudness correction |
| Check | the printed table of every shot: voice near -21 to -25 dB, effects 8 to 16 below, music 12 to 20 below |

If you can't listen, say so. Numbers catch a wrong balance, not an ugly sound. Ask the person to listen to the first chapter on a phone and on headphones before mixing the rest.

---

## 14. The pipeline, step by step

```
film.py                      title, order of chapters, size, voice, palette, loudness
chapters/c01_name/script.py  words + direction, silent beats, ANCHORS, shots(), cues(), data(), fluids(), MUSIC, SS
chapters/c01_name/scene.js   setup() -> { scene, camera, update(t), look(t), blurSamples(t) }
build/c01_name/              voice.wav, timings.json, scene.json, rec/, stills/, quick.mp4, pieces/
build/c01_name/chapter.mp4   the finished picture of one chapter
build/final/                 film.mp4, film.srt, chapters.txt, stems/
```

**The idea:** the voice is made first, and the exact time of every word drives everything. `ANCHORS` gives names to words, `shots()` places the cuts, `cues()` places the sounds, and all of it is written into one file,
`scene.json`, that picture and sound both read. If the voice changes, everything moves with it.

| Step | Command | Takes (4 CPU cores) | Look at |
|---|---|---|---|
| 1. voice | `python3 tools/voice.py c01_name` (`--phonemes` first) | seconds | words a minute, names, numbers |
| 2. times | `python3 tools/export.py c01_name` | instant | shot lengths |
| 3. physics | `python3 tools/fluid.py c02_flow` (only if used) | 1 to 7 min a recording, about 13 MB of disk per second of film | fastest cell under .28 |
| 4. stills | `python3 tools/look.py c01_name out.png 0.8 5 9` | about 4 s a still | composition, light, errors in shaders |
| 5. every shot's start, middle, end | `python3 tools/look.py c01_name out.png mids .03 .5 .97` | 1 to 3 min | cuts, things poking through |
| 6. moving preview | `python3 tools/look.py c01_name quick 5` | a few minutes a chapter | timing against the voice |
| 7. scan the preview | `python3 tools/check.py build/c01_name/quick.mp4 c01_name` | under a minute | pops, black frames, flashes |
| 8. the sound alone | `python3 tools/assemble.py sound` | about a minute | the balance table, then listen |
| 9. cost | `node tools/capture.js cost c01_name` | a minute | seconds a frame in every shot |
| 10. the real render | `nohup python3 tools/render.py > build/render.log 2>&1 &` | **hours**, see below | the first pieces while it runs |
| 11. film | `python3 tools/assemble.py` | about an hour for 10 min of film the first time; later only the chapters that changed | |
| 12. check | `python3 tools/check.py` | a few minutes | every line OK, or meant |

Useful: `node tools/capture.js eval c01_name 7.8 "dbg.cam(7.8)"` shows the scene's state, `... eval c01_name 7.8 "shaderErrors()"` lists shaders that failed. `Q="ss=1&samples=1"` before a command makes fast pictures.
`python3 tools/render.py redo c02_push:gap` renders one shot again, and `redo c02_push:type` only the lettering.

### Writing a chapter's `script.py`
```python
TITLE = "It eats its own air"
BEATS = [("open", 1.6),                                                    # a number: a silent beat, in seconds
         ("jerks", [("But it climbs in *violent* jerks,", dict(rate=1.03))]),    # phrases with direction
         ("why", "Plain text works too, without any direction.")]
ANCHORS = [("jerk", "jerks", "violent jerks")]                             # A["jerk"] = start of "violent", A["jerk_e"] = end of "jerks"
def shots(A, D):       return [["wide", 0], ["macro", A["jerk"] - .3]]     # D: the chapter's length
def data(A, st, en):   return {"slams": [A["jerk"]]}                       # numbers both picture and sound need
def cues(A, st, en):   return [(A["jerk"], "thud", -6, dict(f=58))]        # (time, sound, dB, options); negative times lead in from the chapter before
MUSIC = dict(bpm=72, chords="Em C G D".split(), layers=dict(pad="6677", bell="2023"))      # a digit a bar, 0 to 9
SS = {"macro": 1.6}                                                        # more supersampling where there are fine lines
```
An anchor must not share its name with a beat. If a phrase occurs twice in a beat, anchor a longer phrase.

### Writing a chapter's `scene.js`
Copy the first demonstration and keep its order: set, machine, clock, camera table, lettering, `update`.
- `update(t, { frameT })` poses everything for time `t`. **`t` runs through the open shutter, `frameT` is the frame's own time.** Motion uses `t`. The choice of shot, focus, light, lettering and colour changes use `frameT`, or the frame next to a cut is half blurred.
- **Every pixel is a pure function of time.** No `Math.random()`, no `deltaTime`, no state carried from the frame before. Use `hsh(i)` or `mulberry(seed)`. Otherwise two render workers draw two different films.
- `update` may be `async`, so a set can be built the first time a shot needs it.
- `look(t)` returns `{ exposure, bloom, fade, dof: { focus, range, max }, mix: { m, dof } }`. `mix` with a second camera (`camera2`) and `select(k)` dissolves between two whole pictures.
- Put shared machines into `web/lib/`, for example `web/lib/pump.js`, when more than one chapter uses them. **[new for long form]**

### How long a render takes, honestly
Measured on the Shorts, on 4 CPU cores **without a graphics card**: a 72 s film of about 4,300 frames took 70 to 200 minutes, so about **1 to 2.8 s of waiting per frame** with four workers. The demonstration chapters here measured 5 to 6 s a frame per worker, about 1.8 s of waiting. 1920 x 1080 has the same number of pixels as 1080 x 1920.

| 10-minute film | Frames | On 4 cores, no graphics card (estimate) |
|---|---|---|
| 1080p, 30 fps | 18,000 | 5 to 14 hours |
| 1080p, 60 fps | 36,000 | 10 to 28 hours |
| 4K, 30 fps | 18,000 (four times the pixels) | 20 to 56 hours |

So: 1080p30 as the default, chapter by chapter, overnight. The queue survives any stop, because finished pieces are kept. With a real graphics card set `GL_ARGS`, for example `GL_ARGS="--use-angle=metal"` (Mac), `d3d11` (Windows) or `vulkan` / `gl` (Linux), and it should be many times
faster. **That path was not tested here.** Run `capture.js cost` first, and compare one still from each path.
More browsers than cores doesn't help. Get the cost down in this order: never draw what is hidden, merge static parts, 2 blur samples where the picture is calm, supersampling 1.25 and more only where fine lines need it.

---

## 15. Checks before anything is called finished

**By eye, always in this order**
1. One still per shot at **full size (1:1)**. Contact sheets hide dotted lines, bands, speckles and gaps between parts.
2. First and last frame of every shot, side by side.
3. The moving preview with the voice: does every action land on its word? Is there one place where you got bored?
4. Four neighbouring frames of anything that swings, bends, lands or appears.
5. The first finished pieces, while the rest still renders.

**By script** (`tools/check.py`): number of frames; black and frozen frames; jumps that aren't cuts; small things that pop in or out in a single frame; flashing (never more than a quarter of the picture more than three times a second); how much of the picture is
coloured; shot lengths; loudness and true peak; subtitles word for word against the script. A line that says LOOK is either a mistake or something you meant: check each one, don't wave it through.

**Before delivery, ask**
- Do the first 20 seconds show what the title promises, and is something moving in frame 0?
- With the sound off, can I follow the story? With the picture off?
- Does each signal colour mean only one thing?
- Is every simplification owned up to?
- Which shot is the weakest? Fix that one. There is always one.

---

## 16. Lessons that cost hours

**Timing**
- A missing anchor gives `NaN` in JavaScript, and `NaN` gives a black frame.
- `sm(t, a, b)` with a > b jumps to 1. Check every ramp whose ends come from two different words.
- Something that repeats all film long runs on one clock that picture, effects and music all read.
- Everything that glows, points or highlights rises from nothing over a few frames. A wheel has a run-up and a slow-down (`spin()`).
- Something that drops into a shot exists only from the top of its fall, or the parabola runs backwards and throws it up out of nowhere.

**Picture**
- Never switch a large object on or off mid-shot: fade it, move it out, or cut.
- Two shots with nearly the same framing read as a hiccup: make them one move.
- A reveal needs the whole object in frame, and a swinging thing needs at least two full swings.
- Thin lines narrower than a pixel vanish: draw them wider in wide shots and say so on screen.
- Fade every fine texture by its size against the pixel, or it shimmers when the camera moves.
- Small bright points far out of focus become clusters of dots: cap their brightness or use less blur.
- A close dive into a black-and-white pattern can fail the flash check: aim it at a calm area and lower the contrast on the way in.
- A few hundred streaks and about six strong lines read as a whirl. Five thousand streaks read as fog.
- Glass needs a stand-in that writes only depth, a hair *wider* than the glass, or the lens blur smears what is inside.
- Steam and smoke: small noise billows that fade fast and reach zero inside their card, never soft white sprites.
- Red turns salmon when it gets too bright after exposure: keep it under about .8.
- If a true colour contradicts the spoken sentence, show what the sentence is about, not everything that is true at once.

**three.js and shaders**
- A shader that fails to compile draws nothing and says little: always ask `shaderErrors()` after stills.
- `half`, `flat` and `sample` are reserved words in GLSL. `pow` of a negative number is NaN: write `x * x`, or `max(x, 0.)`.
- One NaN pixel becomes a black hole in the glow. The runtime clamps it; don't remove that line.
- Never feed an interpolated value into a hash: round it first, or it speckles.
- A texture made by numpy as (row, column) needs `flipY = false` and the right orientation: test with a picture of an arrow.
- three.js draws opaque things before transparent ones whatever the `renderOrder`.
- Flat steel shows a coarse environment map as squares: blur the map or tilt the face slightly.
- Replacing a piece of a built-in shader can silently match nothing: `patch()` throws instead.
- Dotted scratches on a flat face mean that its normals were smoothed into the bevel: keep the crease angle under the first bevel facet's.
- Geometry that looks thin or washed out may be inside out.
- A floor made of two huge triangles can flip for one frame when a corner passes the camera: cut it into tiles or use a disc with many segments.
- Keep every set near the origin; far coordinates break noise.
- Things that write no depth can't be focused on. Focus on a real surface.

**Rendering**
- Measure the cost of every shot before the full render. One shot often costs as much as ten others.
- Render in short pieces named after shot and frames, so a stop or a change costs only itself.
- Render the lettering separately.
- Judge the first pieces while the rest renders. Stop early rather than finish something wrong.

**Files**
- Never put `-r` in front of an ffmpeg concat list: it scrambled the times and gave a film three times too long, mostly black, although every piece was fine. Count the frames of the finished file.
- Film grain eats bits: without a ceiling, 1080p came out at over 50 Mbit/s.
- Finish each chapter's picture on its own, then join the chapters without encoding them again.

**Sound**
- A limiter with look-ahead delays the sound by a few milliseconds: compensate (`latency=1`).
- Check that no cue is louder than the word it sits under.

**Working**
- Fix the thing that was criticised everywhere, not only in the shot that was named. "Too colourful" about the floor means the whole stage.
- When a first version is rejected for its look, keep script, voice, cuts and sound, and change only the look. That is how the vortex tube film was saved.

---

## 17. Upload package

Deliver a folder with `film.mp4`, `film.srt`, `thumbnail.png` and `upload.md`.

- **Video:** H.264 High, 1080p, AAC 384 kbit/s stereo at 48 kHz, index at the front of the file. YouTube recommends about 8 Mbit/s for 1080p30, 12 for 1080p60, 35 to 45 for 4K30. This engine encodes by quality with a ceiling (`MBIT` in `film.py`, 16 Mbit/s), which is above that and keeps 10 minutes near 1 GB.
- **Title:** the impossible fact in under about 60 characters, without a lie and without capitals for shouting. Offer five. "How a 1796 pump lifts water with no power" beats "The GENIUS of the ram pump".
- **Thumbnail:** 1280 x 720, under 2 MB. One object from the film, large, on the calm stage, from an angle that shows the impossible part. Two to four words at most, in the same white serif, or none. It must still read at the size of a stamp, and must not repeat the title. Render it from the scene (`capture.js stills`), don't paste it together.
- **Description:** first two lines say what the film shows. Then the chapter list (`build/final/chapters.txt`: first line 0:00, at least three chapters, each at least 10 s), then sources with links, then **"What we simplified"**, then the tools (computer-generated pictures and voice, made from our own simulations).
- **Subtitles:** upload `film.srt` as English.
- **Pinned comment:** one extra fact that didn't fit, and one honest question to the viewers.
- **End screen:** the last 15 to 20 s leave the right half calm for one video and the subscribe button.
- **A Short from the film:** the chapter with the best silent beat, re-framed to 9:16 from the 3D scene (not cropped), with burnt-in captions. **[new for long form]**
- After a few days read the retention curve: the share still watching at 0:30 judges the cold open, a dip shows a chapter that needed its question earlier, a bump shows the shot people rewatch. Write both into the notes for the next film.

*(Not confirmed while writing this file, so check YouTube's current help pages: end screens of 5 to 20 s on videos of at least 25 s, mid-roll adverts from 8 minutes, and the policy on mass-produced or repetitive content. Original scripts, own simulations and named sources are the best answer to that policy.)*

---

## 18. Work order with gates, and prompts to paste

| # | Stage | Result | Gate: go on only when |
|---|---|---|---|
| 1 | Topic | promise, question, answer in one sentence each | the chain has five real links, and something can be watched for 10 s |
| 2 | Facts | `facts.md` | every claim PASS, simplifications listed |
| 3 | Outline | the template of part 5 | **the person says yes** |
| 4 | Script | all chapters, with silent beats | passes the read-through test; the person has read it |
| 5 | Shot list | for each shot: what we see, move, size, lens, what lands on which word, sound | no two neighbours alike; hero shots named |
| 6 | Look | hero machine in the studio: wide, macro, cut-away, as finished stills | they look like photographs of a real thing. **Show the person** |
| 7 | Voice | every chapter directed and timed | names right, total length right |
| 8 | **Pilot chapter** | one chapter finished completely, with sound | the person likes it. Change the style now, not later |
| 9 | Physics | recordings for all chapters | numbers plausible, motion measured |
| 10 | Build | chapter after chapter: stills, preview, scan | each preview is right before the next chapter starts |
| 11 | Render | overnight, in pieces | first pieces checked |
| 12 | Sound and master | mix table, listened to | -14 LUFS, voice clear on a phone |
| 13 | Checks | `check.py`, 1:1 stills | all OK or meant |
| 14 | Package | film, subtitles, thumbnail, `upload.md` | what is simplified is written down |

**A shot list line looks like this**
```
c04 / dome-squeeze | cut-away, 20 deg, height 1.6 -> 1.2, slow push | water rushes in, the air shrinks on *squeezes*, white line marks its level | 6.5 s | thud on the slam, creak, music drops to one note | from: match cut on the round dome
```

**Prompts the person can paste**
1. *Start:* "Read context.md completely. Unpack part 19 and run the two demonstration chapters as stills only. Tell me what works on this computer and how many seconds a frame costs. Don't write any script yet."
2. *Topic:* "Topic: ____. Give me the chain of causes as but and so, the promise, the question, the honest answer, and tell me if it's strong enough for 10 minutes. If it isn't, say so and offer three that are."
3. *Facts and outline:* "Research it, write facts.md, then fill in the outline template from part 5. Stop there and show me."
4. *Script:* "Write the full script in the style of part 6, with silent beats marked. Then run the read-through test on it and fix what fails."
5. *Look:* "Build the hero machine and show me three finished stills: wide, macro, cut-away. Compare them with part 2 and part 8 and tell me what is still not good enough."
6. *Pilot:* "Finish chapter 2 completely with voice, sound and music. I'll judge the whole style by it."
7. *The rest:* "Build the other chapters one by one. After each: stills at the start, middle and end of every shot, a quick preview, and your own list of the three weakest things."
8. *Finish:* "Render, assemble, run every check, then give me the upload package and a plain list of what was simplified and what you could not check."

**If your context is small:** keep parts 2, 5, 6, 8, 10 and 11 in view while creating, and open the code only when you need it. It is on disk after unpacking.

**If you have access to the studio's repository** (`youtube-videos`), these folders hold richer pieces than the engine below: `ram_short` (castings that can be cut anywhere, water in pipes, alpine landscape), `valve_short` (fluid recordings, milled block), `magnetgear_short` (live magnetic field lines, gears, exploded view),
`vortex_short` (vortex ring in 2D and 3D, ray-marched dye), `inksticker_short` (layers, electronics, microscopic views), `vortextube_short` (air in glass, compressible flow; take the calm remake, not the colourful first version). They are vertical, so camera tables and lettering must be redone for 16:9.

---

## 19. The engine: complete code

About 1,150 dense lines, written for this file and based on the Shorts' tools. **What was tested:** see the table at the end of this part. Files are separated by headings that the unpacking command in part 1 looks for, so don't change the headings' form.

| File | What it does |
|---|---|
| `setup.sh` | installs Python packages, the Kokoro voice, three.js, the typeface and a headless browser |
| `film.py` | the settings all chapters share |
| `tools/voice.py`, `tools/export.py` | directed voice with exact word times; anchors, cuts and cues -> `scene.json` |
| `tools/fluid.py`, `web/lib/record.js` | solves and records real water; plays it back in any shader |
| `tools/capture.js`, `tools/look.py`, `tools/render.py` | frames from the browser; stills, sheets, previews; the full render in pieces |
| `tools/sfx.py`, `tools/music.py`, `tools/assemble.py`, `tools/check.py` | effects, score, mix, master, subtitles, chapter list, film; all checks |
| `web/runtime.js`, `web/player.html`, `web/type.css` | supersampling, motion blur, depth of field, glow, tone map, grain, lettering layer |
| `web/lib/*.js` | time helpers, camera table, machine parts, materials, studio, lettering |
| `chapters/c01_demo`, `chapters/c02_flow` | two short demonstrations: a ball bearing, and water round a post |

#### FILE `setup.sh`

```bash
#!/bin/bash
# Installs everything once. Needs: Python 3.10+, Node 20+, ffmpeg. Run from the project root.
set -e
python3 -m pip install -q kokoro-onnx onnx soundfile scipy numpy numba pillow
mkdir -p models web && cd models
for f in kokoro-v1.0.onnx voices-v1.0.bin; do [ -s "$f" ] || curl -sSL -o "$f" "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f"; done
cd ../web && [ -f package.json ] || echo '{"private":true}' > package.json
npm install --silent --no-audit --no-fund three@0.186.1 @fontsource/gelasio
cd .. && node -e "require('playwright')" 2>/dev/null || { npm install --silent --no-audit --no-fund playwright && npx playwright install chromium; }
echo "setup: ok"
```

#### FILE `film.py`

```python
"""film.py -- the settings every chapter shares: size, voice, palette, sound, and the order of the chapters."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TITLE = "Untitled film"
CHAPTERS = ["c01_demo", "c02_flow"]                              # folders in chapters/, in film order
W, H, FPS = 1920, 1080, int(os.environ.get("FPS", 30))
MBIT = 16                                            # ceiling for the finished film, in Mbit/s (10 minutes = 1.2 GB at most); film grain would eat far more. 24 for 60 fps, 50 for 4K
WORKERS = int(os.environ.get("WORKERS", 4))          # one browser per CPU core; more does not help

VOICE, VOICE_LANG, VOICE_SPEED = "af_heart", "en-us", 0.87      # long form is calmer than a Short (0.95)
MODELS = Path(os.environ.get("KOKORO_MODELS", ROOT / "models"))
HEAD, TAIL = 0.6, 1.0                                # seconds of picture before the first word and after the last word of a chapter
COMMA_GAP, SENTENCE_GAP, BEAT_GAP = 0.28, 0.42, 0.75
IPA = {}                                             # {"Montgolfier": "mɔntɡˈɔlfieɪ"}: names the phonemizer gets wrong
SAY = {}                                             # {"1796": "seventeen ninety-six"}: spoken form; subtitles keep the digits

SR, LUFS, PEAK = 48_000, -14.0, -1.0
SFX_UNDER, MUSIC_UNDER = 9.0, 14.0                   # LU below the voice, before ducking
PALETTE = {"bg": "#0C0E10", "ink": "#FFFFFF", "accent": "#8E0D18", "accent2": "#143A6E"}     # two signal colours: each one means one thing in the whole film


def build(ch):
    p = ROOT / "build" / ch
    p.mkdir(parents=True, exist_ok=True)
    return p


def script(ch):
    """the chapter's script.py as a module"""
    import importlib.util
    s = importlib.util.spec_from_file_location("script_" + ch, ROOT / "chapters" / ch / "script.py")
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m
```

#### FILE `tools/voice.py`

```python
"""tools/voice.py -- performs a chapter with Kokoro, directed phrase by phrase, and measures the exact time of every word.

    python3 tools/voice.py c01_demo             -> build/c01_demo/voice.wav, timings.json
    python3 tools/voice.py c01_demo --phonemes  what the voice will say (IPA): check every name and number

Kokoro first predicts how long every sound lasts, a pitch curve (F0) and an energy curve (N), then turns them into sound. The model file is cut in
two here, so those three can be changed in between. Nothing is stretched or pitch-shifted afterwards, and word times come from the model itself."""
import json, re, sys
from difflib import SequenceMatcher
from pathlib import Path
import numpy as np
import soundfile as sf
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film

SR, HOP = 24_000, 600                                # one duration unit is 25 ms; F0 and N have two values in it
DUR_RAW, DUR, F0, N = "/encoder/Div_output_0", "/encoder/Clip_output_0", "/encoder/Reshape_output_0", "/encoder/Reshape_1_output_0"
MARK = {"*": "strong", "_": "light", "~": "dark", "^": "open"}
VOWEL = set("aeiouæɑɐəɚɛɜɝɪɔʊʌᵻ")
_IPA = re.compile(r"\b(" + "|".join(map(re.escape, film.IPA)) + r")('s)?\b") if film.IPA else None


def sessions(path):
    import onnx, onnxruntime as ort
    from onnx import TensorProto, helper
    f, files = TensorProto.FLOAT, [path.with_name(path.stem + x) for x in ("-plan.onnx", "-speak.onnx")]
    if not all(p.exists() for p in files):
        for out in files:
            m = onnx.load(str(path)); g = m.graph; nodes = list(g.node); plan = out == files[0]
            if plan:                                                       # keep only what the three curves need
                prod, need, todo = {o: n for n in nodes for o in n.output}, set(), [DUR, F0, N]
                while todo:
                    n = prod.get(todo.pop())
                    if n is not None and n.name not in need: need.add(n.name); todo += list(n.input)
                nodes = [n for n in nodes if n.name in need]
            keep = []
            for n in nodes:
                if n.name == "/encoder/Round":                             # durations * dur_mul, before they are rounded
                    keep.append(helper.make_node("Mul", [DUR_RAW, "dur_mul"], ["dur_directed"], name="directed_dur")); n.input[0] = "dur_directed"
                if n.name.startswith("/decoder"):
                    for i, x in enumerate(n.input): n.input[i] = {F0: "f0_in", N: "n_in"}.get(x, x)
                keep.append(n)
            del g.node[:]; g.node.extend(keep); g.input.append(helper.make_tensor_value_info("dur_mul", f, [1, "sequence_length"]))
            if plan:
                del g.output[:]; g.output.extend([helper.make_tensor_value_info(x, f, None) for x in (DUR, F0, N)])
                used = {i for n in g.node for i in n.input}; left = [i for i in g.initializer if i.name in used]; del g.initializer[:]; g.initializer.extend(left)
            else:
                g.input.extend([helper.make_tensor_value_info(x, f, [1, "t2"]) for x in ("f0_in", "n_in")])
            onnx.save(m, str(out))
    return [ort.InferenceSession(str(p), providers=["CPUExecutionProvider"]) for p in files]


class Voice:
    def __init__(self):
        from kokoro_onnx import Kokoro
        k = Kokoro(str(film.MODELS / "kokoro-v1.0.onnx"), str(film.MODELS / "voices-v1.0.bin"))
        self.tok, self.style = k.tokenizer, k.get_voice_style(film.VOICE)
        self.p, self.s = sessions(film.MODELS / "kokoro-v1.0.onnx")

    def feed(self, ids, mul, **curves):
        st = self.style[min(max(len(ids) - 2, 0), len(self.style) - 1)]
        return {"tokens": np.array([ids], np.int64), "style": np.asarray(st, np.float32).reshape(1, 256), "speed": np.array([film.VOICE_SPEED], np.float32),
                "dur_mul": np.asarray(mul, np.float32).reshape(1, -1), **{k: np.asarray(v, np.float32).reshape(1, -1) for k, v in curves.items()}}

    def phonemes(self, text):
        for k, v in film.SAY.items(): text = text.replace(k, v)
        out, pos, say = [], 0, lambda s: out.append(self.tok.phonemize(s.strip(), film.VOICE_LANG)) if s.strip() else None
        for m in (_IPA.finditer(text) if _IPA else ()):
            say(text[pos:m.start()]); out.append(film.IPA[m.group(1)] + ("z" if m.group(2) else "")); pos = m.end()
        say(text[pos:])
        return re.sub(r" ([,.?!])", r"\1", " ".join(x.strip() for x in out if x.strip()))

    def line(self, words):
        """one sentence: [{w, mark, o: phrase options, pause}] -> audio, [(start, end)] of every word"""
        ph = "".join(c for c in self.phonemes(" ".join(w["w"] for w in words)) if c in self.tok.vocab)
        ids = [0] + [self.tok.vocab[c] for c in ph] + [0]; nt = len(ids)
        if nt > 500: raise ValueError("sentence too long for one breath: " + " ".join(w["w"] for w in words))
        # which sounds belong to which word: match every word's own phonemes along the sentence's
        strip = lambda s: re.sub(r"[ˈˌ\s,.?!;:—…\"“”]", "", s)
        whole = [(i, c) for i, c in enumerate(ph) if strip(c)]
        parts = [strip(self.phonemes(re.sub(r"[^\w'.,-]", "", w["w"]).strip(".,"))) if w["w"].lower() != "a" else "ɐ" for w in words]
        to = {a + k: b + k for a, b, n in SequenceMatcher(None, "".join(parts), "".join(c for _, c in whole), autojunk=False).get_matching_blocks() for k in range(n)}
        starts, c = [], 0
        for p in parts:
            hit = next((to[k] - (k - c) for k in range(c, c + len(p)) if k in to), None); starts.append(None if hit is None else max(0, hit)); c += len(p)
        for k in range(len(starts) - 2, 0, -1):                            # a slurred word sits right before the next one
            if starts[k] is None and starts[k + 1] is not None: starts[k] = starts[k + 1] - len(parts[k])
        if any(s is None for s in starts) or any(b <= a for a, b in zip(starts, starts[1:])):
            raise ValueError(f"words and sounds do not line up (put the odd word in film.SAY or film.IPA): {ph} {list(zip([w['w'] for w in words], starts))}")
        first = [whole[s][0] for s in starts]
        for k, f in enumerate(first):                                      # a stress mark belongs to the word it opens
            while f > 0 and ph[f - 1] in "ˈˌ": f -= 1
            first[k] = f
        span = [(first[k] + 1, (first[k + 1] if k + 1 < len(first) else len(ph)) + 1) for k in range(len(first))]
        mul, stress = np.ones(nt, np.float32), []
        for (a, b), w in zip(span, words):                                 # length
            m = w["mark"]; mul[a:b] = 1 / w["o"].get("rate", 1.0)
            v = [i for i in range(a, b) if ph[i - 1] in VOWEL or ph[i - 1] == "ː"]; prim = [i for i in range(a, b) if ph[i - 1] == "ˈ"]
            s0 = prim[-1] + 1 if prim else (v[0] if v else a); vs = [i for i in v if i >= s0 and i - s0 < 4]; stress.append((s0, (vs[-1] if vs else s0) + 1))
            for i in range(max(a, s0 - 1), stress[-1][1]): mul[i] *= {"strong": 1.30, "dark": 1.42, "light": 1.10, "open": 1.22}.get(m, 1.0)
            if m in ("strong", "dark"): mul[a:s0] *= 1.12
        dur, f0, n = self.p.run([DUR, F0, N], self.feed(ids, mul)); dur, f0, n = dur.reshape(-1).astype(int), f0.reshape(-1), n.reshape(-1)
        t = np.concatenate([[0], np.cumsum(dur)]); x = np.arange(len(f0)) / 2.0; voiced = f0 > 55
        lf = np.log2(np.maximum(f0, 55)); mean = np.median(lf[voiced]); shift, rng, loud, acc = (np.zeros(len(f0)) for _ in range(4)); rng += 1
        for (a, b), w, (s0, s1) in zip(span, words, stress):               # pitch and energy
            o, m, i = w["o"], w["mark"], (x >= t[a]) & (x < t[b]); shift[i], rng[i], loud[i] = o.get("pitch", 0), o.get("range", 1), o.get("loud", 0)
            mid, wid = (t[s0] + t[s1]) / 2, max(2.6, (t[s1] - t[s0]) * 0.62); bump = np.exp(-(((x - mid) / wid) ** 2))
            hi, e = {"strong": (2.5, 0.42), "light": (1.2, 0.18), "dark": (-1.7, 0.40), "open": (1.3, 0.1)}.get(m, (0, 0)); acc += hi * bump; loud += e * bump
            if m == "open": acc += 1.8 * np.clip((x - mid) / wid, 0, 1) * (x < t[b])          # it rises and stays up: the sentence goes on
        soft = lambda y: np.convolve(np.pad(y, 8, "edge"), np.hanning(17) / np.hanning(17).sum(), "same")[8:-8]
        lf2, top = mean + (lf - mean) * soft(rng) + (soft(shift) + acc) / 12, mean + 12.5 / 12
        lf2 = np.where(lf2 > top - 0.25, top - 0.25 + 0.25 * np.tanh((lf2 - top + 0.25) / 0.25), lf2)      # a soft ceiling, so stressed words never squeal
        f0 = np.where(voiced, np.clip(2 ** lf2, 105, 460), f0); n = n + np.where(n > 0, soft(loud), 0)
        au = self.s.run(["audio"], self.feed(ids, mul, f0_in=f0, n_in=n))[0].reshape(-1)
        times = []
        for a, b in span:
            e = b
            while e - 1 > a and ph[e - 2] in " ,.?!": e -= 1
            times.append([t[a] * HOP / SR, t[e] * HOP / SR])
        for q in times:                                                    # end a word where the voice does, not where the comma's silence does
            i0, i1 = int(q[0] * SR), int(q[1] * SR); env = np.sqrt(np.convolve(au[i0:i1] ** 2, np.ones(480) / 480, "same") + 1e-12); on = np.flatnonzero(env > 0.02 * np.abs(au).max())
            if on.size: q[1] = min(q[1], q[0] + (on[-1] + 240) / SR)

        def splice(i0, i1, gap, k, d):                                     # cut i0..i1 out, put `gap` seconds of silence in, move the words from k on by d
            nonlocal au
            l, r = au[:i0].copy(), au[i1:].copy(); w = min(240, len(l), len(r))
            if w: l[-w:] *= np.linspace(1, 0, w); r[:w] *= np.linspace(0, 1, w)
            au = np.concatenate([l, np.zeros(int(gap * SR), au.dtype), r])
            for q in range(k, len(times)): times[q] = [times[q][0] + d, times[q][1] + d]
        for k in range(len(times) - 1, 0, -1):                             # Kokoro's own comma gaps run to half a second: cap them
            g0, g1 = times[k - 1][1], times[k][0]; over = g1 - g0 - film.COMMA_GAP
            if over > 0.03: i0 = int((g0 + g1 - over) / 2 * SR); splice(i0, i0 + int(over * SR), 0, k, -over)
        for k in range(len(words) - 1, -1, -1):                            # directed pauses, put into the quietest moment after the word
            p = words[k]["pause"]
            if p and k + 1 < len(words):
                i0, i1 = int(times[k][1] * SR), max(int(times[k][1] * SR) + 240, int((times[k + 1][0] + .02) * SR)); seg = np.convolve(np.pad(au[i0:i1] ** 2, 240, "edge"), np.ones(480) / 480, "same")[240:-240]
                c = i0 + int(np.argmin(seg)); splice(c, c, p, k + 1, p)
        return au, times


def words_of(bid, beat):
    """a beat is one string, or a list of ("phrase with *marks*", {rate, pitch, range, loud, pause})"""
    out = []
    for phrase, o in ([(beat, {})] if isinstance(beat, str) else [(p, {}) if isinstance(p, str) else p for p in beat]):
        ws = phrase.split()
        for i, w in enumerate(ws):
            out.append({"w": re.sub(r"[*_~^]", "", w), "mark": MARK.get(w[0]), "o": o, "beat": bid, "pause": o.get("pause", 0) if i == len(ws) - 1 else 0})
    return out


def run(ch, say=False):
    S, v, out = film.script(ch), Voice(), film.build(ch)
    if say:
        for bid, b in S.BEATS:
            if not isinstance(b, (int, float)): print(bid, "|", v.phonemes(" ".join(w["w"] for w in words_of(bid, b))))
        return
    A, t, beats = [np.zeros(int(film.HEAD * SR), np.float32)], film.HEAD, {}
    def quiet(s):
        nonlocal t
        A.append(np.zeros(int(s * SR), np.float32)); t += int(s * SR) / SR
    for bid, b in S.BEATS:
        if isinstance(b, (int, float)):                                    # a silent beat: only picture, sound and music
            beats[bid] = {"start": round(t, 3), "end": round(t + b, 3), "words": []}; quiet(b); continue
        ws, L, cur = words_of(bid, b), [], []
        for w in ws:
            cur.append(w)
            if w["w"][-1] in ".?!": L.append(cur); cur = []
        if cur: L.append(cur)
        got = []
        for k, line in enumerate(L):
            au, times = v.line(line); on = np.flatnonzero(np.abs(au) > 0.012 * np.abs(au).max()); lead = max(0.0, min(times[0][0] - .04, on[0] / SR)); last = min(len(au), max(on[-1] + int(.05 * SR), int(times[-1][1] * SR)))
            got += [[w["w"], round(t + a - lead, 3), round(t + e - lead, 3)] for w, (a, e) in zip(line, times)]; au = au[int(lead * SR):last].astype(np.float32); A.append(au); t += len(au) / SR
            quiet((film.SENTENCE_GAP if k + 1 < len(L) else film.BEAT_GAP) + line[-1]["pause"])
        beats[bid] = {"start": got[0][1], "end": got[-1][2], "words": got}
    quiet(film.TAIL); au = np.concatenate(A); frames = int(np.ceil(len(au) / SR * film.FPS)); au = np.pad(au, (0, max(0, round(frames / film.FPS * SR) - len(au))))
    sf.write(out / "voice.wav", au, SR); (out / "timings.json").write_text(json.dumps({"duration": frames / film.FPS, "frames": frames, "beats": beats}, indent=1))
    n = sum(len(b["words"]) for b in beats.values()); print(f"  {ch}: {frames / film.FPS:.2f} s, {n} words, {n / (frames / film.FPS) * 60:.0f} words a minute")
    for k, b in beats.items(): print(f"    {k:12s} {b['start']:7.2f} - {b['end']:7.2f}")


if __name__ == "__main__":
    for c in [a for a in sys.argv[1:] if a[0] != "-"] or film.CHAPTERS: run(c, "--phonemes" in sys.argv)
```

#### FILE `tools/export.py`

```python
"""tools/export.py -- word times -> anchors, shots, sound cues -> build/<chapter>/scene.json, the one file picture and sound both read.
    python3 tools/export.py [chapter ...]"""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film

norm = lambda w: re.sub(r"[^\w']", "", w.lower())


def run(ch):
    S, out = film.script(ch), film.build(ch); T = json.loads((out / "timings.json").read_text()); D, A = T["duration"], {}
    for b, x in T["beats"].items(): A[b], A[b + "_e"] = x["start"], x["end"]
    for name, beat, phrase in S.ANCHORS:                                   # the start of the phrase's first word, and name_e: the end of its last
        assert name not in A, f"anchor {name} has the name of a beat or of another anchor"
        ws, want = T["beats"][beat]["words"], [norm(w) for w in phrase.split()]
        i = next((i for i in range(len(ws)) if [norm(w[0]) for w in ws[i:i + len(want)]] == want), None)
        if i is None: raise SystemExit(f"{ch}: {phrase!r} is not in beat {beat!r}")
        A[name], A[name + "_e"] = ws[i][1], ws[i + len(want) - 1][2]
    cuts = [[n, round(t * film.FPS) / film.FPS] for n, t in S.shots(A, D)]                      # cuts sit exactly on frames
    assert cuts[0][1] == 0 and all(b[1] - a[1] >= .5 for a, b in zip(cuts, cuts[1:])), cuts; assert len({n for n, _ in cuts}) == len(cuts), "two shots share a name"
    st = dict(cuts); en = {n: (cuts[i + 1][1] if i + 1 < len(cuts) else D) for i, (n, _) in enumerate(cuts)}
    d = {"chapter": ch, "size": [film.W, film.H], "fps": film.FPS, "frames": T["frames"], "duration": D, "palette": film.PALETTE, "anchors": A, "cuts": cuts,
         "words": [w for b in T["beats"].values() for w in b["words"]], "cues": sorted(S.cues(A, st, en), key=lambda c: c[0]), "data": getattr(S, "data", lambda *a: {})(A, st, en)}
    (out / "scene.json").write_text(json.dumps(d)); L = [en[n] - st[n] for n in st]
    print(f"  {ch}: {D:.1f} s, {len(cuts)} shots ({min(L):.1f} to {max(L):.1f} s, mean {sum(L) / len(L):.1f}), {len(S.ANCHORS)} anchors, {len(d['cues'])} cues")


if __name__ == "__main__":
    for c in sys.argv[1:] or film.CHAPTERS: run(c)
```

#### FILE `tools/fluid.py`

```python
"""tools/fluid.py -- real water for a cut-away: solve it once, record it, play the recording back (web/lib/record.js). The picture then never has to invent a motion.
    python3 tools/fluid.py c02_flow            runs every recording the chapter's  fluids(A, D)  asks for -> build/<chapter>/rec/<name>/
A recording is dict(solid=mask (across, along), speed=.1, nu=.02, warm=12000, per_frame=24, seconds=D, threads=[...]): water enters on the left at `speed` (cells a step; keep
the fastest cell under .2), flows along the second axis, and carries thin threads of white dye let in as dashes at the rows `threads`. Reynolds number = speed * size / nu.
Two-dimensional lattice Boltzmann (D2Q9, regularised, Smagorinsky). Each frame keeps dye, spin and both velocities, so the player can move the water BETWEEN two frames."""
import json, sys, time, zlib
from pathlib import Path
import numpy as np
from numba import njit, prange
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film
W = np.array([4 / 9] + [1 / 9] * 4 + [1 / 36] * 4, np.float32); CX, CY = np.array([0, 1, 0, -1, 0, 1, -1, -1, 1]), np.array([0, 0, 1, 0, -1, 1, 1, -1, -1])


@njit(parallel=True, fastmath=True, cache=True)
def step(f, g, solid, rho, ux, uy, fy, tau0, cs):
    """one stream (pull) and collide step: f -> g. fy: force per row (y)"""
    ny, nx = solid.shape
    for j in prange(ny):
        jm, jp = (j - 1) % ny, (j + 1) % ny
        F = fy[j]
        for i in range(1, nx - 1):
            if solid[j, i]:
                continue
            im, ip = i - 1, i + 1
            f0 = f[0, j, i]
            f1 = f[1, j, im] if not solid[j, im] else f[3, j, i]
            f2 = f[2, jm, i] if not solid[jm, i] else f[4, j, i]
            f3 = f[3, j, ip] if not solid[j, ip] else f[1, j, i]
            f4 = f[4, jp, i] if not solid[jp, i] else f[2, j, i]
            f5 = f[5, jm, im] if not solid[jm, im] else f[7, j, i]
            f6 = f[6, jm, ip] if not solid[jm, ip] else f[8, j, i]
            f7 = f[7, jp, ip] if not solid[jp, ip] else f[5, j, i]
            f8 = f[8, jp, im] if not solid[jp, im] else f[6, j, i]
            r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8
            u = (f1 + f5 + f8 - f3 - f6 - f7) / r
            v = (f2 + f5 + f6 - f4 - f7 - f8 + 0.5 * F) / r
            q = u * u + v * v
            if q > 0.09:                                     # a speed limit: keeps the solver sound in the rare spike
                k = 0.3 / np.sqrt(q)
                u *= k
                v *= k
            usq = 1.5 * (u * u + v * v)
            # the off-equilibrium stress
            c3, c9 = np.float32(1 / 3), np.float32(1 / 9)
            pxx = (f1 + f3 + f5 + f6 + f7 + f8) - r * (c3 + u * u)
            pyy = (f2 + f4 + f5 + f6 + f7 + f8) - r * (c3 + v * v)
            pxy = (f5 + f7 - f6 - f8) - r * u * v
            s = np.sqrt(2 * (pxx * pxx + pyy * pyy + 2 * pxy * pxy))
            tau = 0.5 * (tau0 + np.sqrt(tau0 * tau0 + 18 * 1.4142 * cs * cs * s / r))
            om = 1 - 1 / tau
            ff = (1 - 0.5 / tau) * F * 3
            # regularised: rebuild every population from density, velocity and stress
            a1, a2 = r * np.float32(1 / 9), r * np.float32(1 / 36)
            px, py_ = pxx * om * 4.5, pyy * om * 4.5
            pq = pxy * om * 9.0
            t0, t1, t2 = np.float32(4 / 9), c9, np.float32(1 / 36)
            iso = c3 * (px + py_)
            g[0, j, i] = r * t0 * (1 - usq) + t0 * (-iso) + t0 * ff * (-v)
            g[1, j, i] = a1 * (1 + 3 * u + 4.5 * u * u - usq) + t1 * (px - iso) + t1 * ff * (-v)
            g[3, j, i] = a1 * (1 - 3 * u + 4.5 * u * u - usq) + t1 * (px - iso) + t1 * ff * (-v)
            g[2, j, i] = a1 * (1 + 3 * v + 4.5 * v * v - usq) + t1 * (py_ - iso) + t1 * ff * (1 - v + 3 * v)
            g[4, j, i] = a1 * (1 - 3 * v + 4.5 * v * v - usq) + t1 * (py_ - iso) + t1 * ff * (-1 - v + 3 * v)
            w = u + v
            g[5, j, i] = a2 * (1 + 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso + pq) + t2 * ff * (1 - v + 3 * w)
            g[7, j, i] = a2 * (1 - 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso + pq) + t2 * ff * (-1 - v + 3 * w)
            w = v - u
            g[6, j, i] = a2 * (1 + 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso - pq) + t2 * ff * (1 - v + 3 * w)
            g[8, j, i] = a2 * (1 - 3 * w + 4.5 * w * w - usq) + t2 * (px + py_ - iso - pq) + t2 * ff * (-1 - v + 3 * w)
            rho[j, i], ux[j, i], uy[j, i] = r, u, v


def equilibrium(r, u, v): return np.stack([w * r * (1 + 3 * (a * u + b * v) + 4.5 * (a * u + b * v) ** 2 - 1.5 * (u * u + v * v)) for w, a, b in zip(W, CX, CY)]).astype(np.float32)


@njit(parallel=True, fastmath=True, cache=True)
def carry(d, out, ux, uy, solid, dt):
    """moves the dye (twice as fine as the water) by dt steps: look back along the flow, read there with a sharp cubic filter, never beyond its neighbours' values"""
    n, m = d.shape
    for j in prange(n):
        for i in range(m):
            J, I = j // 2, i // 2
            if solid[J, I]: out[j, i] = d[j, i]; continue
            y, x = min(max(j - 2 * dt * uy[J, I], 1.), n - 3.), min(max(i - 2 * dt * ux[J, I], 1.), m - 3.); b, a = int(y), int(x); fy, fx = y - b, x - a; s = 0.
            for p in range(4):
                wy = (-.5 * fy * (1 - fy) ** 2, 1 + fy * fy * (1.5 * fy - 2.5), fy * (.5 + fy * (2 - 1.5 * fy)), .5 * fy * fy * (fy - 1))[p]
                for q in range(4): s += wy * (-.5 * fx * (1 - fx) ** 2, 1 + fx * fx * (1.5 * fx - 2.5), fx * (.5 + fx * (2 - 1.5 * fx)), .5 * fx * fx * (fx - 1))[q] * d[b + p - 1, a + q - 1]
            c = (d[b, a], d[b, a + 1], d[b + 1, a], d[b + 1, a + 1]); out[j, i] = min(max(s, min(c)), max(c))


def record(ch, name, solid, seconds, speed=.1, nu=.02, warm=12000, per_frame=24, threads=(), width=2.2, dash=22, seed=1):
    out = film.build(ch) / "rec" / name; out.mkdir(parents=True, exist_ok=True); t0 = time.time(); S = solid.astype(np.uint8).T.copy(); S[:, 0] = S[:, -1] = 1      # inside, the water runs along the first axis
    ny, nx = S.shape; f = np.empty((9, ny, nx), np.float32); x = (np.arange(nx) - .5) / (nx - 2); prof = np.where(S[0], 0, speed * 1.18 * (1 - np.abs(2 * x - 1) ** 6)).astype(np.float32); f[:] = equilibrium(np.ones((ny, nx)), np.zeros((ny, nx)), np.broadcast_to(prof, (ny, nx)))
    g = f.copy(); rho, ux, uy = (np.zeros((ny, nx), np.float32) for _ in range(3)); fy, tau = np.zeros(ny, np.float32), np.float32(3 * nu + .5); k = 24; soft = (np.sin(np.pi * (np.arange(k) + .5) / k) ** 2 * .3)[None, :, None].astype(np.float32); inlet = equilibrium(np.ones((k, nx)), np.zeros((k, nx)), np.broadcast_to(prof, (k, nx)))
    def go(n):                                           # the first rows are turned back into calm, even water: the wake that leaves never comes round again
        nonlocal f, g
        for _ in range(n): step(f, g, S, rho, ux, uy, fy, tau, np.float32(.12)); f, g = g, f; f[:, :k] += soft * (inlet - f[:, :k])
    f[:, ny // 4:ny // 3, :nx // 2] *= 1.01; go(warm)     # a small unevenness, so that a wake starts to swing
    d, e = np.zeros((ny * 2, nx * 2), np.float32), np.zeros((ny * 2, nx * 2), np.float32); X = np.arange(nx * 2) / 2; r = np.random.default_rng(seed); ph = r.uniform(0, 1, len(threads)); n = int(np.ceil(seconds * film.FPS)) + 2; sub = max(1, per_frame // 8); lead = int(1.3 * ny / speed / per_frame); top = 2.5 * speed; age = 0; fr = lambda a: np.uint8(np.clip(a, 0, 1) * 255 + .5); peak = 0
    for i in range(-lead, n):                            # lead: long enough for the threads to reach the far end before the first frame
        for _ in range(per_frame // sub):
            go(sub); age += sub; carry(d, e, ux, uy, S, sub); d, e = e, d
            pat = sum((np.exp(-((X - y) / width) ** 2) * (.5 + .5 * np.tanh(3 * np.sin(2 * np.pi * (age * speed / dash / 4 + p)) + 1.2)) for y, p in zip(threads, ph)), np.zeros(nx * 2)); d[:2 * k] += (pat - d[:2 * k]) * .35       # replaced gradually, never along a hard edge
        if i >= 0:
            spin = np.gradient(uy, axis=1) - np.gradient(ux, axis=0); up = lambda a: a.repeat(2, 0).repeat(2, 1); sm = lambda a: (a + np.roll(a, 1, 0) + np.roll(a, 1, 1) + np.roll(np.roll(a, 1, 0), 1, 1)) / 4
            q = np.stack([fr(d), fr(sm(up(spin)) / speed * 4 + .5), fr(sm(up(uy)) / top * .5 + .5), fr(sm(up(ux)) / top * .5 + .5)], -1).transpose(1, 0, 2); (out / f"{i:05d}.z").write_bytes(zlib.compress(q.tobytes(), 3)); peak = max(peak, float(np.hypot(ux, uy).max()))
    (out / "meta.json").write_text(json.dumps({"w": ny * 2, "h": nx * 2, "n": n, "fps": film.FPS, "move": [top * per_frame / ny, top * per_frame / nx]})); print(f"  {ch}/{name}: {n} frames, {time.time() - t0:.0f} s, fastest cell {peak:.2f} a step{'  TOO FAST: lower speed' if peak > .28 else ''}")


if __name__ == "__main__":
    ch = sys.argv[1]; T = json.loads((film.build(ch) / "scene.json").read_text())
    for name, o in film.script(ch).fluids(T["anchors"], T["duration"]).items():
        if len(sys.argv) < 3 or name in sys.argv[2:]: record(ch, name, **o)
```

#### FILE `tools/capture.js`

```js
// tools/capture.js -- frames out of headless Chromium.   node tools/capture.js <command> <chapter> ...
//   stills c01 0 3.5 20          PNGs -> build/c01/stills/<PFX>0003.50.png, and every shader that failed to compile
//   range c01 f0 f1 out.mp4      a piece of picture (x264 crf 12)        type c01 f0 f1 out.mov    the lettering alone, with transparency
//   cost c01                     seconds a frame in every shot, and what the whole chapter will take
//   eval c01 7.8 "dbg.cam(7.8)"  look at the scene's state
// Q="ss=1&samples=1": fast. GL_ARGS="--use-angle=metal" (or d3d11, vulkan, gl): draw on a real graphics card.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), [cmd, CH, ...a] = process.argv.slice(2), S = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', CH, 'scene.json'))), [W, H] = S.size, FPS = S.fps;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const serve = () => new Promise((res) => { const s = http.createServer((q, r) => fs.readFile(path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0]))), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); })); s.listen(0, '127.0.0.1', () => res(s)); });
async function open(extra = '') {
  const srv = await serve(), gl = process.env.GL_ARGS ? process.env.GL_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({ args: [...gl, '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars'] }), page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|too many errors/.test(m.text())) console.log(`    [page ${m.type()}] ${m.text()}`); }); page.on('pageerror', (e) => console.log(`    [page exception] ${e}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/web/player.html?ch=${CH}&${process.env.Q || ''}${extra}`); await page.waitForFunction('window.ready || window.bootError', null, { timeout: 300000 });
  const err = await page.evaluate('window.bootError'); if (err) throw new Error('the scene did not start:\n' + err);
  const cdp = await page.context().newCDPSession(page); return { page, shot: async (t) => { await page.evaluate(`window.setTime(${t})`); return Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64'); }, cdp, close: async () => { await browser.close(); srv.close(); } };
}
async function pipe(b, f0, f1, args) { const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-f', 'image2pipe', '-i', '-', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let f = f0; f < f1; f++) if (!ff.stdin.write(await b.shot(f / FPS))) await new Promise((r) => ff.stdin.once('drain', r)); ff.stdin.end(); const code = await new Promise((r) => ff.on('close', r)); await b.close(); if (code) throw new Error('ffmpeg failed'); }
(async () => {
  if (cmd === 'stills') { const b = await open(), dir = path.join(ROOT, process.env.STILLS || `build/${CH}/stills`); fs.mkdirSync(dir, { recursive: true }); for (const t of a.map(Number)) fs.writeFileSync(path.join(dir, `${process.env.PFX || ''}${t.toFixed(2).padStart(7, '0')}.png`), await b.shot(t)); const bad = await b.page.evaluate('window.shaderErrors()'); if (bad.length) console.log('  SHADER ERRORS\n' + bad.join('\n')); await b.close(); }
  else if (cmd === 'range') await pipe(await open(), +a[0], +a[1], ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', a[2]]);
  else if (cmd === 'type') { const b = await open('&type=only'); await b.cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await pipe(b, +a[0], +a[1], ['-c:v', 'qtrle', '-pix_fmt', 'argb', a[2]]); }
  else if (cmd === 'cost') { const WK = +(process.env.WORKERS || 4), L = S.cuts.map(([n, t], i) => [n, t, i + 1 < S.cuts.length ? S.cuts[i + 1][1] : S.duration]), todo = [...L]; let all = 0;
    await Promise.all(Array.from({ length: Math.min(WK, L.length) }, async () => { const b = await open(); for (let c; (c = todo.shift());) { const t = (c[1] + c[2]) / 2; await b.shot(t); const t0 = Date.now(); await b.shot(t + 1 / FPS); const s = (Date.now() - t0) / 1000; all += s * (c[2] - c[1]) * FPS / WK; console.log(`  ${c[0].padEnd(14)} ${s.toFixed(1)} s a frame`); } await b.close(); })); console.log(`  ${CH}: about ${(all / 60).toFixed(0)} min with ${WK} workers`); }
  else if (cmd === 'eval') { const b = await open(); await b.shot(+a[0]); console.log(JSON.stringify(await b.page.evaluate(a[1]), null, 1)); await b.close(); }
  else throw new Error('stills | range | type | cost | eval');
})().catch((e) => { console.error(e); process.exit(1); });
```

#### FILE `tools/look.py`

```python
"""tools/look.py -- see the film before it is rendered.
    python3 tools/look.py c01 out.png 0.5 3.2 ...        stills on one sheet, in parallel        (Q="ss=1&samples=1" for fast ones, COLS=4, TW=480)
    python3 tools/look.py c01 out.png mids .03 .5 .97    the start, middle and end of every shot
    python3 tools/look.py c01 quick 5                    every 5th frame, small, with the voice -> build/c01/quick.mp4"""
import glob, json, os, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film

ch, out, args = sys.argv[1], sys.argv[2], sys.argv[3:]; B = film.build(ch); S = json.loads((B / "scene.json").read_text()); n = film.WORKERS


def shoot(ts, folder, q):
    ts = sorted(set(ts)); k = -(-len(ts) // n); P = [subprocess.Popen(["node", "tools/capture.js", "stills", ch, *[f"{t:.4f}" for t in ts[i:i + k]]], cwd=film.ROOT, env={**os.environ, "Q": os.environ.get("Q", q), "STILLS": str((B / folder).relative_to(film.ROOT))}) for i in range(0, len(ts), k)]
    if any([p.wait() for p in P]): sys.exit("  a browser failed")


if out == "quick":
    step = int(args[0]) if args else 5; (B / "q").mkdir(exist_ok=True); [os.unlink(f) for f in glob.glob(str(B / "q/*.png"))]
    shoot([f / film.FPS for f in range(0, S["frames"], step)], "q", "ss=0.5&samples=1")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(film.FPS / step), "-pattern_type", "glob", "-i", str(B / "q/*.png"), "-i", str(B / "voice.wav"), "-vf", "scale=960:-2", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", str(B / "quick.mp4")], check=True); print(B / "quick.mp4")
else:
    if args[0] == "mids": e = [c[1] for c in S["cuts"][1:]] + [S["duration"]]; T = [round(a + (b - a) * float(f), 2) for (_, a), b in zip(S["cuts"], e) for f in args[1:]]
    else: T = [float(x) for x in args]
    shoot(T, "stills", "ss=1&samples=2"); c, w = min(len(T), int(os.environ.get("COLS", 4))), int(os.environ.get("TW", 480)); h = w * film.H // film.W; sheet = Image.new("RGB", (c * (w + 4), -(-len(T) // c) * (h + 4)), "white")
    for i, t in enumerate(T):
        im = Image.open(B / "stills" / f"{t:07.2f}.png").convert("RGB").resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(im); s = [x[0] for x in S["cuts"] if x[1] <= t + 1e-6][-1]; d.rectangle([0, 0, 130, 13], fill="black"); d.text((3, 1), f"{t:.2f} {s}", fill="white"); sheet.paste(im, (i % c * (w + 4), i // c * (h + 4)))
    sheet.save(out); print(out)
```

#### FILE `tools/render.py`

```python
"""tools/render.py -- the full render: every shot of every chapter as short pieces in one queue, so a night's work survives any stop and a changed shot costs only itself.
    nohup python3 tools/render.py > build/render.log 2>&1 &       everything that is missing, then the lettering
    python3 tools/render.py c02_push                              one chapter        python3 tools/render.py redo c02_push:gap c03:wide     these shots again
A piece is named after its shot AND its frame range: when the voice changes and a cut moves, the pieces that no longer fit are made anew by themselves.
After a change to a scene's CODE or to its type, say which shots (or `redo c02_push:type`)."""
import glob, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film

PIECE = 90                                               # frames; short enough to redo, long enough to pay for the browser's start


def pieces(ch):
    S = json.loads((film.build(ch) / "scene.json").read_text()); E = [round(c[1] * S["fps"]) for c in S["cuts"]] + [S["frames"]]; d = film.build(ch) / "pieces"; d.mkdir(exist_ok=True); ss = getattr(film.script(ch), "SS", {}); out = []
    for i, (n, _) in enumerate(S["cuts"]):
        a, b = E[i], E[i + 1]; k = max(1, round((b - a) / PIECE)); out += [(ch, n, a + (b - a) * j // k, a + (b - a) * (j + 1) // k, ss.get(n, 1.25)) for j in range(k)]
    return [(*p, d / f"{p[1]}_{p[2]:06d}-{p[3]:06d}.mp4") for p in out]


def one(p):
    ch, n, a, b, ss, f = p
    if f.exists(): return True
    t0, tmp, kind = time.time(), f.with_name("tmp_" + f.name), "type" if n == "type" else "range"
    r = subprocess.run(["node", "tools/capture.js", kind, ch, str(a), str(b), str(tmp)], cwd=film.ROOT, env={**os.environ, "Q": f"ss={ss}&type=none" if kind == "range" else ""}, capture_output=True, text=True)
    if r.returncode or not tmp.exists(): print(f"  FAILED {ch} {f.stem}: {(r.stdout + r.stderr)[-600:]}", flush=True); return False
    if r.stdout.strip(): print(f"  {ch} {f.stem} says: {r.stdout.strip()[:300]}", flush=True)
    tmp.rename(f); print(f"  {ch} {f.stem}  {time.time() - t0:.0f} s", flush=True); return True


def letters(ch):
    n = json.loads((film.build(ch) / "scene.json").read_text())["frames"]; d = film.build(ch) / "pieces"; k = max(1, round(n / 600)); return [(ch, "type", n * j // k, n * (j + 1) // k, 1, d / f"type_{n * j // k:06d}-{n * (j + 1) // k:06d}.mov") for j in range(k)]


if __name__ == "__main__":
    a = sys.argv[1:]; todo = film.CHAPTERS
    if a and a[0] == "redo":
        for x in a[1:]:
            c, n = x.split(":"); [os.unlink(f) for f in glob.glob(str(film.build(c) / "pieces" / f"{n}_[0-9]*-*.m*"))]
    elif a: todo = a
    P = [p for c in todo for p in pieces(c) + letters(c)]; keep = {p[5] for p in P}
    for c in todo:                                       # pieces of an older timing
        for f in (film.build(c) / "pieces").glob("*.m*"):
            if f not in keep: f.unlink()
    t0 = time.time()
    with ThreadPoolExecutor(film.WORKERS) as ex: ok = list(ex.map(one, P))
    print(f"  {sum(ok)} of {len(P)} pieces, {(time.time() - t0) / 60:.1f} min", flush=True); sys.exit(not all(ok))
```

#### FILE `tools/sfx.py`

```python
"""tools/sfx.py -- every effect is synthesized (no samples, no licences) and placed by the chapter's cues() on the same word times and clocks the picture uses.
A sound is a function (seed, **options) -> mono float array, peak about .5.      python3 tools/sfx.py out.wav thud whoosh ...   to hear some in a row"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film
SR = film.SR


def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], btype="band", fs=SR, output="sos"), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)
def T(d): return np.arange(int(d * SR)) / SR
def noise(seed, n): return np.random.default_rng(seed).normal(0, 1, n)
def done(x, peak=.5, fade=.02):
    k = min(len(x), int(fade * SR)); x = x.copy(); x[-k:] *= np.linspace(1, 0, k); return (x / (np.abs(x).max() + 1e-9) * peak).astype(np.float32)
def sweep(x, f0, f1, width=.6, steps=24):
    """noise through a band that moves from f0 to f1: overlapping short pieces, each filtered once"""
    n, out = len(x), np.zeros(len(x)); h = n // steps + 1; w = np.hanning(2 * h)
    for k in range(steps + 1):
        a = (k - 1) * h; f = f0 * (f1 / f0) ** (k / steps); s = slice(max(0, a), min(n, a + 2 * h))
        if s.stop > s.start: out[s] += bp(x, f * (1 - width / 2), min(f * (1 + width / 2), SR * .45))[s] * w[s.start - a:s.stop - a]
    return out


def whoosh(seed=1, d=.9, lo=250, hi=1800): t = T(d); return done(sweep(noise(seed, len(t)), lo, hi) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2)                        # a camera move, a part that flies in
def thud(seed=1, f=62, d=.55): t = T(d); return done(np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * np.exp(-t / .02))) / SR) * np.exp(-t / .13) + lp(noise(seed, len(t)), 700) * np.exp(-t / .02) * .5)       # something heavy lands
def boom(seed=1, f=41, d=2.6): t = T(d); return done(np.sin(2 * np.pi * np.cumsum(f * (1 + .6 * np.exp(-t / .05))) / SR) * np.exp(-t / .7) + lp(noise(seed, len(t)), 220) * np.exp(-t / .5) * .6)          # a reveal, a chapter's start
def click(seed=1, f=2600, d=.09): t = T(d); return done((np.sin(2 * np.pi * f * t) * .5 + bp(noise(seed, len(t)), 1800, 9000)) * np.exp(-t / .006))                                       # steel seats on steel
def ting(seed=1, f=1240, d=1.4): t = T(d); return done(sum(g * np.sin(2 * np.pi * f * r * t + seed) * np.exp(-t / q) for r, g, q in ((1, 1, .38), (2.76, .5, .2), (5.40, .3, .09), (8.93, .16, .04))) * np.minimum(1, t / .001))      # a struck ring
def roll(seed=1, d=3., f=170, rate=9., grit=.5): t = T(d); wob = .75 + .25 * np.sin(2 * np.pi * rate * t); return done((bp(noise(seed, len(t)), f * .6, f * 3) + grit * bp(noise(seed + 1, len(t)), 1500, 5200) * .35) * wob * np.minimum(1, np.minimum(t / .3, (d - t) / .4)))       # steel balls in a race: rate = balls a second that pass
def drag(seed=1, d=2.): t = T(d); g = lp(np.abs(noise(seed, len(t))), 14) ; return done(bp(noise(seed + 1, len(t)), 160, 1900) * (g / g.max()) ** 2 * np.minimum(1, np.minimum(t / .15, (d - t) / .2)))                      # stick and slip
def hum(seed=1, d=4., f=55): t = T(d); return done((sum(np.sin(2 * np.pi * f * k * t + k * seed) / k ** 1.4 for k in range(1, 8)) + lp(noise(seed, len(t)), 300) * .5) * np.minimum(1, np.minimum(t / .5, (d - t) / .6)))
def rise(seed=1, d=2.2): t = T(d); return done(sweep(noise(seed, len(t)), 300, 5200, .5) * (t / d) ** 2.2, fade=.03)                                                           # leads into a cut
def _bubbles(seed, d, rate=45):
    r, x = np.random.default_rng(seed), np.zeros(int(d * SR))
    for t0 in r.uniform(0, d - .1, int(rate * d)): t = T(r.uniform(.03, .08)); f = r.uniform(350, 1500); s = np.sin(2 * np.pi * np.cumsum(f * (1 + 4 * t)) / SR) * np.exp(-t / .018) * r.uniform(.2, 1); i = int(t0 * SR); x[i:i + len(s)] += s[:len(x) - i]
    return x
def water(seed=1, d=3.): t = T(d); return done((_bubbles(seed, d) + bp(noise(seed, len(t)), 350, 2600) * .3) * np.minimum(1, np.minimum(t / .3, (d - t) / .4)))      # a stream: hiss and many small bubbles
def air(seed=1, d=4.): t = T(d); g = 1 + .4 * np.sin(2 * np.pi * .23 * t + seed); return done(bp(noise(seed, len(t)), 90, 700) * g * np.minimum(1, np.minimum(t / .8, (d - t) / .8)))                              # room tone: never leave a silent beat digitally empty


def track(ch, scene):
    """(first sample's time, mono) : cues may start before 0 (they lead into the chapter from the one before) and ring past its end"""
    cues, pre, D = scene["cues"], 4.0, scene["duration"]; x = np.zeros(int((pre + D + 8) * SR), np.float32); mem = {}; own = {k: v for k, v in vars(film.script(ch)).items() if callable(v)}
    for c in cues:
        t, name, db, *o = c; o = o[0] if o else {}; k = json.dumps([name, o], sort_keys=True)
        if k not in mem: mem[k] = np.asarray((own.get("sfx_" + name) or globals()[name])(**o), np.float32)       # a chapter can bring its own: def sfx_slam(seed=1): ...
        i = int(round((t + pre) * SR)); s = mem[k][:max(0, len(x) - i)]; x[i:i + len(s)] += s * 10 ** (db / 20)
    return -pre, x


if __name__ == "__main__":
    import soundfile as sf
    sf.write(sys.argv[1], np.concatenate([np.pad(globals()[n](), (0, SR // 3)) for n in sys.argv[2:]]), SR)
```

#### FILE `tools/music.py`

```python
"""tools/music.py -- a generated score (no samples, no licences). A chapter's MUSIC says what it plays, and its bars are stretched a little so that they end exactly with the chapter:
    MUSIC = dict(bpm=76, chords="Em C G D".split(), layers=dict(pad="7777", pulse="0357", bass="0079", strings="0035", bell="2004", kick="0006", tune={2: "B4/2 G4/2"}))
A layer is one digit a bar (0 silent, 9 full), repeated to the end; tune: {bar: "note/beats note/beats ..."}. The digits ARE the drama: leave bars empty before a reveal."""
import re, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film
SR = film.SR
N = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}; N.update({"Db": 1, "Eb": 3, "Gb": 6, "Ab": 8, "Bb": 10})
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def midi(s): n, o = re.fullmatch(r"([A-G][#b]?)(\d)", s).groups(); return N[n] + 12 * (int(o) + 1)
def chord(s):
    n, q = re.fullmatch(r"([A-G][#b]?)(.*)", s).groups(); return N[n], {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11), "sus4": (0, 5, 7), "add9": (0, 4, 7, 14)}[q]
def T(d): return np.arange(int(d * SR)) / SR
def lp(x, f, o=2): return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x, axis=0)
def one(x): return x / (np.abs(x).max() + 1e-9)


def felt(m, d=2.4):                                     # a soft piano: a few partials, the high ones die first, a little hammer
    t, f = T(d), hz(m); x = sum(np.sin(2 * np.pi * f * k * (1 + 3e-4 * k * k) * t) * np.exp(-t * (1.1 + .55 * k)) / k ** 1.5 for k in range(1, 8)); h = lp(np.random.default_rng(m).normal(0, 1, len(t)), 900) * np.exp(-t / .012) * .12
    return one((x + h) * np.minimum(1, t / .004) * np.minimum(1, (d - t) / .2))
def mallet(m, d=.8): t, f = T(d), hz(m); return one((np.sin(2 * np.pi * f * t) * np.exp(-t / .18) + .32 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / .05)) * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .05))
def low(m, d): t, f = T(d), hz(m); return one(np.tanh(1.2 * (np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t) * np.exp(-t / .5) + .15 * np.sin(6 * np.pi * f * t) * np.exp(-t / .2))) * np.exp(-t / (.9 * d)) * np.minimum(1, t / .008) * np.minimum(1, (d - t) / .08))
def saws(ms, d, a, cut, seed):                          # pad and strings: three slightly different saws a note, spread left to right
    r, t, x = np.random.default_rng(seed), T(d), 0
    for m in ms:
        for det, pan in ((-.06, .15), (0, .5), (.07, .85)): s = 2 * ((hz(m + det) * t + r.uniform()) % 1) - 1; x = x + np.stack([s * (1 - pan), s * pan], 1)
    return one(lp(x, cut) * (np.minimum(1, t / a) * np.minimum(1, (d - t) / a))[:, None])
def kick(): t = T(.45); return np.sin(2 * np.pi * np.cumsum(45 + 65 * np.exp(-t / .022)) / SR) * np.exp(-t / .16) * np.minimum(1, t / .002)


def bed(M, D, tail=5.0):
    """stereo, D + tail seconds; what rings past the end lies under the next chapter's start"""
    beats = M.get("beats", 4); bars = max(1, round(D / (60 / M["bpm"] * beats))); bar = D / bars; b_ = bar / beats; n = int((D + tail) * SR); dry, wet = np.zeros((n, 2)), np.zeros((n, 2)); mem = {}; r = np.random.default_rng(3)
    def put(key, fn, t0, g, pan=.5, send=.3):
        if key not in mem: mem[key] = fn()
        x, i = mem[key], int(max(0, t0) * SR); x = x[:n - i]; x = x if x.ndim == 2 else np.stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)], 1) * 1.414; dry[i:i + len(x)] += x * g; wet[i:i + len(x)] += x * g * send
    amt = lambda k, i: int(M["layers"][k][i % len(M["layers"][k])]) / 9 if k in M["layers"] else 0
    for i in range(bars):
        t0 = i * bar; root, iv = chord(M["chords"][i % len(M["chords"])]); ms = sorted(60 + (root + v) % 12 - (12 if (root + v) % 12 > 7 else 0) for v in iv); arp = ms + [ms[0] + 12, ms[1] + 12]
        if g := amt("pad", i): put(("p", *ms), lambda: saws(ms, bar + 1.6, .8, 900, sum(ms)), t0 - .4, .15 * g, send=.6)
        if g := amt("strings", i): [put(("s", *ms), lambda: saws([m + 12 for m in ms], b_ * .55, .03, 2400, 7), t0 + k * b_ / 2, .055 * g * (1 if k % 4 == 0 else .6), send=.4) for k in range(beats * 2)]
        if g := amt("pulse", i): [put(("m", arp[q]), lambda: mallet(arp[q]), t0 + k * b_ / 2 + r.normal(0, .003), .10 * g * (1 if k % 4 == 0 else .7), .3 + .4 * (k % 2)) for k in range(beats * 2) for q in [(0, 2, 1, 3, 2, 4, 1, 3)[k % 8] % len(arp)]]
        if g := amt("bell", i): [put(("f", arp[q] + 12), lambda: felt(arp[q] + 12), t0 + k * b_, .12 * g, .35 + .1 * q, .7) for k, q in ((0, 3), (beats / 2, 1))]
        if g := amt("bass", i): m = 36 + root - (12 if root > 7 else 0) ; m = m if m >= 28 else m + 12; put(("b", m), lambda: low(m, bar * .98), t0, .26 * g, send=.05)
        if g := amt("kick", i): [put("k", kick, t0 + k * b_, .24 * g, send=.05) for k in range(0, beats, 2)]
        t = 0
        for w in str(M["layers"].get("tune", {}).get(i, "")).split():
            nm, ln = w.split("/")
            if nm != "-": put(("t", nm), lambda: felt(midi(nm), 3.2), t0 + t * b_, .20, .5, .6)
            t += float(ln)
    m = int(2.2 * SR)                                    # a quiet hall
    for c in range(2): ir = np.random.default_rng(90 + c).normal(0, 1, m) * np.exp(-np.arange(m) / (.5 * SR)); ir = lp(ir, 5000) - lp(ir, 220); dry[:, c] += oaconvolve(wet[:, c], ir / np.sqrt((ir ** 2).sum()))[:n]
    k = int(1.5 * SR); dry[-k:] *= np.linspace(1, 0, k)[:, None]; return (np.tanh(lp(dry, 12000) * 1.4) * .5).astype(np.float32)
```

#### FILE `tools/assemble.py`

```python
"""tools/assemble.py -- pieces + lettering + voice + effects + music -> build/final/: film.mp4, film.srt, chapters.txt, stems/.
    python3 tools/assemble.py          python3 tools/assemble.py sound      only the sound (a minute), to judge the mix before the picture is there"""
import json, re, subprocess, sys, textwrap
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film
from tools import music, sfx
SR, OUT = film.SR, film.ROOT / "build" / "final"; STEMS = OUT / "stems"
def ff(*a): return subprocess.run(["ffmpeg", "-y", "-hide_banner", "-nostats", *map(str, a)], capture_output=True, text=True, check=True).stderr


def lufs(x):
    f = OUT / "_l.wav"; sf.write(f, x, SR, subtype="FLOAT"); e = ff("-i", f, "-af", "ebur128", "-f", "null", "-"); f.unlink(); return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1])


def duck(x, voice, db, attack=.05, release=.8, hz=200):
    """x steps back while the voice speaks, and comes up again when it has been quiet for a moment (this is what makes a silent beat bloom)"""
    h = SR // hz; k = len(voice) // h; on = (np.sqrt((voice[:k * h].reshape(k, h) ** 2).mean(1)) > .01).astype(float); g, s, a, r = np.empty(k), 0., np.exp(-1 / (attack * hz)), np.exp(-1 / (release * hz))
    on = np.maximum.reduce([np.roll(on, -i) for i in range(0, int(.12 * hz), 4)])      # starts a moment before the word
    for i, v in enumerate(on): s = (a if v > s else r) * s + (1 - (a if v > s else r)) * v; g[i] = s
    return x * (10 ** (-db * np.interp(np.arange(len(x)) / h, np.arange(k) + .5, g) / 20))[:, None].astype(np.float32)


def sound(S):
    STEMS.mkdir(parents=True, exist_ok=True); total = sum(s["frames"] for s in S) / film.FPS; n = round(total * SR); v, e, m = np.zeros(n, np.float32), np.zeros((n, 2), np.float32), np.zeros((n, 2), np.float32); t0 = 0.
    def lay(dst, x, t):
        i = round(t * SR); x = x[max(0, -i):]; i = max(0, i); x = x[:max(0, len(dst) - i)]; dst[i:i + len(x)] += x if x.ndim == dst.ndim else x[:, None]
    for s in S:
        ch, D = s["chapter"], s["frames"] / film.FPS; x, r = sf.read(film.build(ch) / "voice.wav", dtype="float32"); lay(v, resample_poly(x, SR // 8000, r // 8000).astype(np.float32), t0)
        a, x = sfx.track(ch, s); lay(e, x, t0 + a); M = getattr(film.script(ch), "MUSIC", None)
        if M: lay(m, music.bed(M, D), t0)
        t0 += D
    lv = lufs(v); e *= 10 ** ((lv - film.SFX_UNDER - lufs(e)) / 20); m *= 10 ** ((lv - film.MUSIC_UNDER - lufs(m)) / 20); e, m = duck(e, v, 4.), duck(m, v, 5.); v2 = np.stack([v, v], 1); k = int(2.5 * SR); m[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
    for name, x in (("voice", v2), ("sfx", e), ("music", m)): sf.write(STEMS / f"{name}.wav", x, SR, subtype="PCM_24")
    # master: one linear gain to -14 LUFS; only peaks that would pass the ceiling are caught first by a limiter
    pre, lim, out = OUT / "_pre.wav", OUT / "_lim.wav", STEMS / "master.wav"; sf.write(pre, v2 + e + m, SR, subtype="FLOAT"); tgt = f"I={film.LUFS}:TP={film.PEAK}:LRA=11"
    probe = lambda f: json.loads(re.findall(r"{[^{}]*}", ff("-i", f, "-af", f"loudnorm={tgt}:print_format=json", "-f", "null", "-"))[-1]); q = probe(pre); ceil = min(0., film.PEAK - (film.LUFS - float(q["input_i"])) - 3.)
    ff("-i", pre, "-af", f"alimiter=limit={10 ** (ceil / 20):.5f}:attack=5:release=60:level=0:latency=1", "-c:a", "pcm_f32le", lim); q = probe(lim)
    ff("-i", lim, "-af", f"loudnorm={tgt}:measured_I={q['input_i']}:measured_TP={q['input_tp']}:measured_LRA={q['input_lra']}:measured_thresh={q['input_thresh']}:offset={q['target_offset']}:linear=true,aresample={SR}", "-c:a", "pcm_s24le", out); pre.unlink(); lim.unlink()
    db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); t0 = 0
    for s in S:                                          # the balance, shot by shot, in numbers
        E = [c[1] for c in s["cuts"][1:]] + [s["duration"]]
        for (c, a), b in zip(s["cuts"], E): i, j = int((t0 + a) * SR), int((t0 + b) * SR); print(f"    {s['chapter'][:12]:12s} {c:14s} voice {db(v[i:j]):6.1f}  sfx {db(e[i:j]):6.1f}  music {db(m[i:j]):6.1f}")
        t0 += s["duration"]
    return out


def ts(t): ms = round(t * 1000); return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def words(S):
    """subtitles from the measured words, two lines of 42 at most, broken at commas and full stops; and the chapter list for the description"""
    srt, chap, t0 = [], [], 0.
    for s in S:
        chap.append(f"{int(t0 // 60)}:{int(t0 % 60):02d} {film.script(s['chapter']).TITLE}"); cur = []
        for i, w in enumerate(s["words"]):
            cur.append(w); txt = " ".join(x[0] for x in cur); nx = s["words"][i + 1] if i + 1 < len(s["words"]) else None; ln = len(txt)
            if nx is None or w[0][-1] in ".?!" or (w[0][-1] in ",;:" and ln > 38) or len(textwrap.wrap(txt + " " + nx[0], 42)) > 2 or nx[1] - w[2] > .8:
                srt.append((t0 + cur[0][1], t0 + max(w[2] + .15, cur[0][1] + 1.), "\n".join(textwrap.wrap(txt, 42)))); cur = []
        t0 += s["duration"]
    srt = [(a, min(b, srt[i + 1][0]) if i + 1 < len(srt) else b, x) for i, (a, b, x) in enumerate(srt)]
    (OUT / "film.srt").write_text("\n".join(f"{i + 1}\n{ts(a)} --> {ts(b)}\n{x}\n" for i, (a, b, x) in enumerate(srt)), encoding="utf-8"); (OUT / "chapters.txt").write_text("\n".join(chap) + "\n", encoding="utf-8")


def chapter(s):
    """a chapter's picture with its lettering laid over it -> build/<chapter>/chapter.mp4; made again only when one of its pieces has changed"""
    from tools.render import letters, pieces
    ch = s["chapter"]; d = film.build(ch); L = [[p[5] for p in f(ch)] for f in (pieces, letters)]; out, note = d / "chapter.mp4", d / "chapter.txt"; key = json.dumps([[x.name, x.stat().st_mtime_ns] for q in L for x in q] + [film.MBIT])
    if out.exists() and note.exists() and note.read_text() == key: return out
    for k, q in zip(("picture", "letters"), L): (d / f"{k}.txt").write_text("".join(f"file 'pieces/{x.name}'\n" for x in q))
    ff("-f", "concat", "-safe", "0", "-i", d / "picture.txt", "-f", "concat", "-safe", "0", "-i", d / "letters.txt", "-filter_complex",               # never put -r in front of these two: it scrambles the times
       f"[0:v]scale=in_range=tv:out_range=tv,format=yuv444p[p];[1:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva444p[t];[p][t]overlay=format=yuv444:shortest=1,settb=1/{film.FPS},setpts=N,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[v]", "-map", "[v]",
       "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-maxrate", f"{film.MBIT}M", "-bufsize", f"{2 * film.MBIT}M", "-profile:v", "high", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-r", film.FPS, "-video_track_timescale", film.FPS * 512, d / "tmp_chapter.mp4")
    (d / "tmp_chapter.mp4").rename(out); note.write_text(key); return out


def picture(S, snd):
    from tools.render import letters, pieces
    miss = [f"{s['chapter']}:{p[5].stem}" for s in S for f in (pieces, letters) for p in f(s["chapter"]) if not p[5].exists()]
    if miss: sys.exit(f"  not rendered yet: {miss[:8]}")
    with ThreadPoolExecutor(2) as ex: V = list(ex.map(chapter, S))
    (OUT / "film.txt").write_text("".join(f"file '{v}'\n" for v in V)); ff("-f", "concat", "-safe", "0", "-i", OUT / "film.txt", "-i", snd, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "384k", "-ar", SR, "-movflags", "+faststart", OUT / "film.mp4")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True); S = [json.loads((film.build(c) / "scene.json").read_text()) for c in film.CHAPTERS]; snd = sound(S); words(S); print((OUT / "chapters.txt").read_text().rstrip())
    if "sound" not in sys.argv: picture(S, snd); print(f"  build/final/film.mp4  {(OUT / 'film.mp4').stat().st_size / 1e6:.0f} MB")
```

#### FILE `tools/check.py`

```python
"""tools/check.py -- looks at every frame of the film for what the eye misses on a contact sheet. Every line must say OK, or be a thing you meant.
    python3 tools/check.py [video] [chapter]          the finished film, or a chapter's quick.mp4 (python3 tools/check.py build/c01/quick.mp4 c01)"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import film
W, H = 384, 216


def main():
    vid = sys.argv[1] if len(sys.argv) > 1 else str(film.ROOT / "build/final/film.mp4"); chs = sys.argv[2:] or film.CHAPTERS; S = [json.loads((film.build(c) / "scene.json").read_text()) for c in chs]; bad = []
    def say(ok, s): bad.append(s) if not ok else None; print(f"  {'OK   ' if ok else 'LOOK '} {s}", flush=True)
    st = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-of", "json", vid], capture_output=True, text=True).stdout)["streams"]; v = next(s for s in st if s["codec_type"] == "video"); a, b = map(int, v["r_frame_rate"].split("/")); fps = a / b; final = abs(fps - film.FPS) < .01
    cuts, t0 = [], 0.
    for s in S: cuts += [(t0 + t, f"{s['chapter']}:{n}") for n, t in s["cuts"]]; t0 += s["duration"]
    name = lambda t: [n for c, n in cuts if c <= t + 1e-6][-1]; near = lambda t: any(abs(t - c) < 1.6 / fps for c, _ in cuts)
    p = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-i", vid, "-vf", f"scale={W}:{H}:flags=area", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    mean, step, jump, lum, col, q = [], [], [], [], [], []; blk = lambda x: x.reshape(H // 24, 24, W // 24, 24).mean((1, 3))
    while len(d := p.stdout.read(W * H * 3)) == W * H * 3:
        f = np.frombuffer(d, np.uint8).reshape(H, W, 3); g = f.mean(2, dtype=np.float32); mean.append(g.mean()); l = np.where((x := f[::4, ::4] / 255.) <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]; lum.append(l.reshape(9, 6, 8, 12).mean((1, 3)).ravel())
        if len(mean) % 15 == 1: mx, mn = f.max(2).astype(int), f.min(2).astype(int); col.append(((mx - mn) > 46).mean())        # how much of the picture has a clear colour
        q.append(g)
        if len(q) >= 2: step.append(np.abs(q[-1] - q[-2]).mean())
        if len(q) == 4: s0, s1, s2 = (np.abs(q[i + 1] - q[i]) for i in range(3)); jump.append(blk(np.maximum(s1 - 2 * np.maximum(s0, s2) - 3, 0)).max()); q.pop(0)
    n, step, jump, L = len(mean), np.array(step), np.array(jump), np.array(lum); want = sum(s["frames"] for s in S)
    if final: say(n == want and (v["width"], v["height"]) == (film.W, film.H), f"{n} frames of {want}, {v['width']} x {v['height']}, {n / fps / 60:.2f} min")
    dark = [i / fps for i in range(n) if mean[i] < 4]; say(not dark, f"nearly black frames: {len(dark)}" + (f", first {dark[0]:.2f} s ({name(dark[0])}): a fade you meant?" if dark else ""))
    froz = [i / fps for i in range(len(step)) if step[i] < .02]; say(len(froz) < fps * .1, f"frames that do not move at all: {len(froz)}" + (f", first {froz[0]:.2f} s ({name(froz[0])})" if froz else ""))
    us = lambda x, i: np.median(x[max(0, i - 10):i + 11])
    big = [(i + 1) / fps for i in range(len(step)) if step[i] > 3 * us(step, i) + 2 and not near((i + 1) / fps)]; say(not big, "jumps that are not cuts: " + (", ".join(f"{t:.2f} s ({name(t)})" for t in big[:12]) or "none"))
    pop = [(i + 2) / fps for i in range(len(jump)) if jump[i] > 2.5 * us(jump, i) + .8 and not near((i + 2) / fps)]; say(not pop, "small things that jump in one frame: " + (", ".join(f"{t:.2f} s ({name(t)})" for t in pop[:16]) or "none"))
    ev, ext, way, R = np.zeros(L.shape, bool), L[0].copy(), np.zeros(L.shape[1]), round(fps)          # flash safety (WCAG 2.3.1)
    for i in range(1, n):
        x = L[i]; k = np.minimum(x, ext) < .8; up, dn = (x - ext >= .1) & k & (way <= 0), (ext - x >= .1) & k & (way >= 0); ev[i], way = up | dn, np.where(up, 1, np.where(dn, -1, way)); ext = np.where(up | dn, x, np.where(way > 0, np.maximum(ext, x), np.where(way < 0, np.minimum(ext, x), ext)))
    c = np.vstack([np.zeros((1, L.shape[1]), int), ev.cumsum(0)]); sh = [((c[min(i + R, n)] - c[i]) > 6).mean() for i in range(n)]; i = int(np.argmax(sh)); say(sh[i] < .25, f"flashing: at worst {100 * sh[i]:.0f} % of the picture more than 3 times a second (limit 25 %)" + (f", {i / fps:.1f} s" if sh[i] else ""))
    say(np.mean(col) < .35, f"coloured: {100 * np.mean(col):.0f} % of the picture on average (over 35 % on a machine film: take colour out of the stage first)")
    lens = np.diff([c for c, _ in cuts] + [t0]); say(lens.max() <= 20, f"{len(cuts)} shots, mean {lens.mean():.1f} s, longest {lens.max():.1f} s ({cuts[int(lens.argmax())][1]})")
    if final:
        e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", vid, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; I, tp = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1]); say(abs(I - film.LUFS) < .6 and tp <= film.PEAK, f"sound: {I:.1f} LUFS, true peak {tp:.1f} dBTP")
        srt = " ".join(l for l in (film.ROOT / "build/final/film.srt").read_text().splitlines() if l and "-->" not in l and not l.isdigit()); say(srt.split() == [w[0] for s in S for w in s["words"]], "the subtitles say exactly what the voice says")
    print("  ALL OK" if not bad else f"  {len(bad)} to look at"); sys.exit(bool(bad))


if __name__ == "__main__": main()
```

#### FILE `web/player.html`

```html
<!doctype html>
<html><head><meta charset="utf-8"><link rel="stylesheet" href="/web/type.css">
<script type="importmap">{ "imports": { "three": "/web/node_modules/three/build/three.module.js", "three/addons/": "/web/node_modules/three/examples/jsm/" } }</script></head>
<body><canvas id="gl"></canvas><div id="overlay"><svg id="lines"></svg></div>
<script type="module">import { boot } from '/web/runtime.js'; boot().catch((e) => { window.bootError = String(e.stack || e); });</script></body></html>
```

#### FILE `web/runtime.js`

```js
// web/runtime.js -- turns a chapter's scene into finished frames. window.setTime(t) draws the exact picture of time t: every pixel is a pure function of t.
// A chapter's scene.js exports  async setup({ renderer, data, overlay }) -> { scene, camera, update(t, { frameT, typeOnly }), look(t), blurSamples(t), post }
//   look(t) -> { exposure, bloom, fade (to black 0..1), dof: { focus, range, max }, mix: { m, dof } }   with mix also return camera2 and select(k): a dissolve of two sets
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
function makePost(renderer, cfg, W, H) {
  const ss = cfg.ss, w = Math.round(W * ss), h = Math.round(H * ss), HF = THREE.HalfFloatType, V2 = (x, y) => new THREE.Vector2(x, y);
  const rt = (a, b) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), { type: HF, depthBuffer: false });
  const sub = new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: true, stencilBuffer: true, samples: cfg.msaa ?? 0 });
  sub.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type); sub.depthTexture.format = THREE.DepthStencilFormat;
  const acc = rt(w, h), dofRT = rt(w / 2, h / 2), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (uniforms, fragmentShader, add = false) => { const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...(add ? { blending: THREE.AdditiveBlending, transparent: true } : {}) }), s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return { u: uniforms, to(target) { renderer.setRenderTarget(target); renderer.render(s, cam); } }; };
  const D = { dep: { value: sub.depthTexture }, near: { value: .1 }, far: { value: 100 }, focus: { value: 1 }, range: { value: 1 }, maxR: { value: 0 } };
  const COC = `uniform sampler2D dep; uniform float near, far, focus, range, maxR; float linZ(vec2 uv){ float d = texture2D(dep, uv).r; return near * far / (far - d * (far - near)); }
    float cocOf(float z){ return clamp(abs(z - focus) / (range * max(z, 1e-6) / max(focus, 1e-6)), 0., 1.) * maxR; }`;
  // depth of field: a half-size disc gather; every blur sample turns the pattern
  const dof = pass({ ...D, src: { value: sub.texture }, texel: { value: V2(2 / w, 2 / h) }, turn: { value: 0 } }, `uniform sampler2D src; uniform vec2 texel; uniform float turn; ${COC} varying vec2 vUv;
    void main(){ float zc = linZ(vUv), cc = cocOf(zc), ws = .05, fg = 0.; vec3 a = texture2D(src, vUv).rgb * .05;
      for (int i = 0; i < 44; i++) { float r = sqrt((float(i) + .5) / 44.) * maxR, an = float(i) * 2.39996 + turn; vec2 uv = vUv + vec2(cos(an), sin(an)) * r * texel; float zs = linZ(uv), cs = cocOf(zs); if (zs > zc) cs = min(cs, cc * 2.);
        float m = smoothstep(r - 1.5, r + .5, cs); if (zs < zc) fg = max(fg, m * cs); vec3 c = min(texture2D(src, uv).rgb, vec3(12.)); float bw = m * (1. + 2.5 * smoothstep(1.2, 4., dot(c, vec3(.3, .6, .1)))); a += c * bw; ws += bw; }
      gl_FragColor = vec4(a / ws, max(cc, fg)); }`);
  const add = pass({ ...D, src: { value: sub.texture }, blur: { value: dofRT.texture }, on: { value: 0 }, wgt: { value: 1 } }, `uniform sampler2D src, blur; uniform float on, wgt; ${COC} varying vec2 vUv;
    void main(){ vec3 c = texture2D(src, vUv).rgb; if (on > .5) { vec4 b = texture2D(blur, vUv); c = mix(c, b.rgb, smoothstep(.4, 2., max(cocOf(linZ(vUv)), b.a))); } gl_FragColor = vec4(c * wgt, 1.); }`, true);
  // bloom: a mip chain of the linear picture with a soft knee, so only what is brighter than white glows
  const L = Array.from({ length: 6 }, (_, i) => rt(w / 2 ** (i + 1), h / 2 ** (i + 1)));
  const down = pass({ src: { value: null }, texel: { value: V2() }, pre: { value: 0 } }, `uniform sampler2D src; uniform vec2 texel; uniform float pre; varying vec2 vUv;
    vec3 f(vec2 o){ vec3 c = texture2D(src, vUv + texel * o).rgb; if (pre < .5) return c; float b = max(c.r, max(c.g, c.b)), s = clamp(b - .5, 0., 1.); s = s * s * .5; return c * max(s, b - 1.) / max(b, 1e-4); }
    void main(){ gl_FragColor = vec4(min((f(vec2(0.)) * 4. + f(vec2(-1.)) + f(vec2(1.)) + f(vec2(1., -1.)) + f(vec2(-1., 1.))) / 8., vec3(64.)), 1.); }`);
  const up = pass({ src: { value: null }, texel: { value: V2() } }, `uniform sampler2D src; uniform vec2 texel; varying vec2 vUv; vec3 f(float x, float y){ return texture2D(src, vUv + texel * vec2(x, y)).rgb; }
    void main(){ gl_FragColor = vec4((f(-2., 0.) + f(2., 0.) + f(0., -2.) + f(0., 2.) + 2. * (f(-1., -1.) + f(1., -1.) + f(-1., 1.) + f(1., 1.))) / 12., 1.); }`, true);
  // the film pass: bloom, neutral tone map (keeps a material's own colour), vignette, contrast, grain, fade
  const film = pass({ src: { value: acc.texture }, glow: { value: L[0].texture }, texel: { value: V2(1 / w, 1 / h) }, size: { value: V2(W, H) }, seed: { value: 0 }, bloom: { value: 0 }, exposure: { value: 1 }, grain: { value: cfg.grain }, vignette: { value: cfg.vignette }, contrast: { value: cfg.contrast }, fade: { value: 0 } }, `
    uniform sampler2D src, glow; uniform vec2 texel, size; uniform float seed, bloom, exposure, grain, vignette, contrast, fade; varying vec2 vUv;
    vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o * .75; float p = max(c.r, max(c.g, c.b)); const float S = .70; if (p < S) return max(c, 0.); float d = 1. - S, np = 1. - d * d / (p + d - S); c *= np / p; return max(mix(c, vec3(np), 1. - 1. / (.15 * (p - np) + 1.)), 0.); }
    void main(){ vec3 c = .25 * (texture2D(src, vUv + texel * vec2(-.5)).rgb + texture2D(src, vUv + texel * vec2(.5)).rgb + texture2D(src, vUv + texel * vec2(.5, -.5)).rgb + texture2D(src, vUv + texel * vec2(-.5, .5)).rgb);
      c = neutral((c + texture2D(glow, vUv).rgb * bloom) * exposure); vec2 q = vUv - .5; c *= 1. - vignette * dot(q, q) * 2.2;
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); vec3 k = clamp(c, 0., 1.); c = mix(c, k * k * (3. - 2. * k), contrast);
      c += (fract(sin(dot(vUv * size, vec2(12.9898, 78.233)) + seed) * 43758.5453) - .5) * grain; gl_FragColor = vec4(mix(c, vec3(0.), fade), 1.); }`);
  return {
    sample(scene, camera, k, K, look, weight = 1, keep = false) {
      renderer.autoClear = false; renderer.setRenderTarget(sub); renderer.setClearColor(cfg.bg, 1); renderer.clear(true, true, true); renderer.render(scene, camera);
      const f = look.dof, on = f && f.max > .3; add.u.on.value = on ? 1 : 0;
      if (on) { D.near.value = camera.near; D.far.value = camera.far; D.focus.value = f.focus; D.range.value = f.range; D.maxR.value = f.max * ss * .8; dof.u.turn.value = k * 1.2566; dof.to(dofRT); }
      renderer.setRenderTarget(acc); if (!k && !keep) { renderer.setClearColor(0, 0); renderer.clear(); } add.u.wgt.value = weight / K; add.to(acc);
    },
    finish(t, fps, look) {
      const u = film.u; u.seed.value = (Math.round(t * fps) % 997) * 1.37; u.exposure.value = look.exposure ?? 1; u.bloom.value = look.bloom ?? cfg.bloom; u.fade.value = look.fade ?? 0; u.grain.value = look.grain ?? cfg.grain;
      if (u.bloom.value > 0) { let s = acc; L.forEach((l, i) => { down.u.src.value = s.texture; down.u.texel.value.set(1 / s.width, 1 / s.height); down.u.pre.value = i ? 0 : 1; down.to(l); s = l; }); for (let i = L.length - 2; i >= 0; i--) { up.u.src.value = L[i + 1].texture; up.u.texel.value.set(1 / L[i + 1].width, 1 / L[i + 1].height); up.to(L[i]); } }
      film.to(null);
    } };
}

export class Overlay {                                     // the lettering: DOM elements placed by the frame's time
  constructor(W, H) { this.root = document.getElementById('overlay'); this.svg = document.getElementById('lines'); this.svg.setAttribute('width', W); this.svg.setAttribute('height', H); }
  el(html, cls = '') { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; d.style.opacity = 0; this.root.appendChild(d); return d; }
  svgEl(tag, attrs) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); this.svg.appendChild(e); return e; }
  /** ax, ay: which point of the box sits at (x, y): 0 left/top, .5 middle, 1 right/bottom */
  place(d, x, y, opacity = 1, ax = .5, ay = .5) { d.style.transform = `translate(${(x - ax * d.offsetWidth).toFixed(1)}px, ${(y - ay * d.offsetHeight).toFixed(1)}px)`; d.style.opacity = opacity; }
}

export async function boot() {
  const Q = new URLSearchParams(location.search), data = await (await fetch(`/build/${Q.get('ch')}/scene.json`)).json(), [W, H] = data.size, type = Q.get('type'), gl = document.getElementById('gl');
  for (const [k, v] of Object.entries(data.palette)) document.documentElement.style.setProperty('--' + k, v);
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oL = outgoingLight; if (any(isnan(oL))) oL = vec3(0.); gl_FragColor = vec4(clamp(oL, vec3(0.), vec3(48.)), diffuseColor.a);');      // no NaN or Inf pixel ever reaches the glow
  const sc = await (await import(`/chapters/${data.chapter}/scene.js`)).setup({ renderer, data, overlay: new Overlay(W, H), Q });
  await Promise.all(['700 80px Gelasio'].map((f) => document.fonts.load(f))); await document.fonts.ready;
  if (type === 'none') document.getElementById('overlay').style.display = 'none';
  if (type === 'only') { gl.style.display = 'none'; document.documentElement.style.background = document.body.style.background = 'transparent'; }
  const cfg = { ss: 1.25, samples: 2, shutter: .5, grain: .018, vignette: .20, contrast: .22, bloom: .05, bg: data.palette.bg, ...sc.post }; for (const k of ['ss', 'samples']) if (Q.has(k)) cfg[k] = +Q.get(k);
  const post = type === 'only' ? null : makePost(renderer, cfg, W, H), look = (t, o) => sc.look?.(t, o) ?? {};
  window.setTime = async (t) => {
    if (!post) { await sc.update(t, { frameT: t, typeOnly: true }); return; }
    const K = Q.has('samples') ? cfg.samples : sc.blurSamples?.(t) ?? cfg.samples;
    for (let k = 0; k < K; k++) {                          // motion blur: K sub-frames over an open shutter of half a frame, averaged as light
      const tk = K > 1 ? t + ((k + .5) / K - .5) * cfg.shutter / data.fps : t; await sc.update(tk, { frameT: t }); const lk = look(tk, { frameT: t }), m = lk.mix?.m ?? 0;
      renderer.shadowMap.autoUpdate = false; if (!k || m > .002) renderer.shadowMap.needsUpdate = true;                                  // one set of shadow maps a frame
      const jit = (c) => { if (K > 1) c.setViewOffset(W, H, (k + .5) / K - .5, ((k * .618034 + .31) % 1) - .5, W, H); };                // each sub-frame looks through its own part of the pixel: smooth edges for free
      if (m > .002 && sc.camera2) { if (m < .998) { sc.select(0); jit(sc.camera); post.sample(sc.scene, sc.camera, k, K, lk, 1 - m); renderer.shadowMap.needsUpdate = true; } sc.select(1); jit(sc.camera2); post.sample(sc.scene, sc.camera2, k, K, { dof: lk.mix.dof }, m, m < .998); sc.camera2.clearViewOffset(); sc.select(-1); }
      else { jit(sc.camera); post.sample(sc.scene, sc.camera, k, K, lk); }
      sc.camera.clearViewOffset();
    }
    await sc.update(t, { frameT: t }); post.finish(t, data.fps, look(t, { frameT: t }));
  };
  await window.setTime(0); await window.setTime(0);        // warm-up: compiles the shaders, builds the environment
  window.dbg = sc.dbg; window.shaderErrors = () => renderer.info.programs.filter((p) => p.diagnostics && !p.diagnostics.runnable).map((p) => p.name + ': ' + (p.diagnostics.fragmentShader?.log || p.diagnostics.vertexShader?.log || p.diagnostics.programLog || '').slice(0, 400));
  window.gpu = renderer.getContext().getParameter(renderer.getContext().RENDERER); window.ready = true;
}
```

#### FILE `web/type.css`

```css
@font-face { font-family: 'Gelasio'; font-weight: 700; src: url('/web/node_modules/@fontsource/gelasio/files/gelasio-latin-700-normal.woff2'); }
html, body { margin: 0; overflow: hidden; background: var(--bg); }
#gl { position: absolute; inset: 0; } #overlay { position: absolute; inset: 0; color: var(--ink); } #lines { position: absolute; inset: 0; overflow: visible; }
.t { position: absolute; left: 0; top: 0; white-space: nowrap; font-family: 'Gelasio'; font-weight: 700; font-feature-settings: 'lnum' 1; -webkit-text-stroke: 9px var(--bg); paint-order: stroke fill; stroke-linejoin: round; text-shadow: 0 3px 10px rgba(6, 8, 10, .45); }
.card { font-size: 104px; line-height: 1.04; }                                             /* a chapter's name, large and alone */
.num  { font-size: 34px; letter-spacing: .14em; -webkit-text-stroke-width: 6px; }          /* PART 2, PROBLEM 3 */
.ttl  { font-size: 68px; line-height: 1.08; }                                              /* a title in capitals, one or two lines */
.lab  { font-size: 36px; -webkit-text-stroke-width: 6px; }                                 /* the name of a part, with a thin line to it */
.foot { font-size: 26px; letter-spacing: .10em; -webkit-text-stroke-width: 5px; }          /* SLOW MOTION, DRAWN BIGGER, a source */
.cnt  { font-size: 38px; text-align: center; -webkit-text-stroke-width: 6px; } .cnt b { display: block; font-size: 150px; line-height: .95; font-variant-numeric: lining-nums tabular-nums; -webkit-text-stroke-width: 10px; }
```

#### FILE `web/lib/common.js`

```js
// web/lib/common.js -- time helpers, repeatable chance, GLSL noise, and a safe way to patch three.js materials.
import * as THREE from 'three';
export const PI = Math.PI, TAU = PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const cl = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, u) => a + (b - a) * u, lin = (t, a, b) => cl((t - a) / (b - a));     // lin: constant speed
export const sm = (t, a, b) => { const u = lin(t, a, b); return u * u * (3 - 2 * u); }, out3 = (u) => 1 - (1 - cl(u)) ** 3;             // sm: eased at both ends (a must be < b)
export const fadeWin = (t, a, b, f = .2) => Math.min(sm(t, a, a + f), 1 - sm(t, b - f, b)), decay = (t, t0, k) => (t < t0 ? 0 : Math.exp(-(t - t0) * k));   // decay: a hit that rings out
export const land = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < .72 ? (u / .72) ** 3 : 1 - .055 * Math.sin((u - .72) / .28 * PI) * (1 - (u - .72) / .28));        // a part that flies home and seats
export const hsh = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };                 // the same "random" number every time
export const mulberry = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const mesh = (g, m, cast = true, recv = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = recv; return q; };
/** a run-up, a steady speed and a slow-down, integrated: the angle at time t of a wheel that turns at w (radians a second) from a to b */
export const spin = (t, a, b, w, up = .6, dn = .6) => { const u = cl((t - a) / (b - a)) * (b - a), T = b - a, x = Math.min(u, up), y = Math.max(0, u - (T - dn)); return w * (x * x / (2 * up) + Math.max(0, Math.min(u, T - dn) - up) + y - y * y / (2 * dn)); };

export const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0, 1);
    return mix(mix(mix(h31(i), h31(i + o.yxx), f.x), mix(h31(i + o.xyx), h31(i + o.yyx), f.x), f.y), mix(mix(h31(i + o.xxy), h31(i + o.yxy), f.x), mix(h31(i + o.xyy), h31(i + o.yyy), f.x), f.y), f.z); }`;
let id = 0;
/** patch(material, { uniforms, vHead, fHead, vert: { '#include <chunk>': code }, frag: {...} }): throws when a chunk is not there, instead of silently doing nothing */
export function patch(mat, { uniforms = {}, vHead = '', fHead = '', vert = {}, frag = {} }) {
  const swap = (src, L) => { for (const [k, v] of Object.entries(L)) { if (!src.includes(k)) throw new Error('patch: no ' + k); src = src.replace(k, v); } return src; };
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uniforms); sh.vertexShader = swap(sh.vertexShader, { '#include <common>': `#include <common>\n${vHead}`, ...vert }); sh.fragmentShader = swap(sh.fragmentShader, { '#include <common>': `#include <common>\n${NOISE}\n${fHead}`, ...frag }); };
  const key = 'patch' + ++id; mat.customProgramCacheKey = () => key; return mat;
}
```

#### FILE `web/lib/camera.js`

```js
// web/lib/camera.js -- the camera as a cinematographer writes it: what it looks at, how much of the world's height is in frame, from where, through which lens.
import * as THREE from 'three';
import { sm, V3 } from './common.js';
/** C(time, target x, y, z, view height, azimuth, elevation, lens (vertical field of view, degrees), roll) */
export const C = (t, x, y, z, v, az, el, f = 24, r = 0) => ({ t, x, y, z, v, az, el, f, r });
const K = ['x', 'y', 'z', 'v', 'az', 'el', 'f', 'r'];
/** two keys: one slow move, half constant speed and half eased, so it is still travelling at both cuts. Three or more: a smooth curve through them. v moves in log scale */
export function key(t, L) {
  if (t <= L[0].t) return L[0]; const n = L.length;
  for (let i = 0; i + 1 < n; i++) if (t <= L[i + 1].t) { const a = L[i], b = L[i + 1], p = L[i - 1], q = L[i + 2], h = b.t - a.t, u = (t - a.t) / h, w = u * u, c = w * u, r = {};
    for (const k of K) { const f = k === 'v' ? Math.log : (x) => x, A = f(a[k]), B = f(b[k]), m0 = p ? (B - f(p[k])) / (b.t - p.t) * h : 0, m1 = q ? (f(q[k]) - A) / (q.t - a.t) * h : 0; const y = n === 2 ? A + (B - A) * (u * .55 + .45 * w * (3 - 2 * u)) : (2 * c - 3 * w + 1) * A + (c - 2 * w + u) * m0 + (3 * w - 2 * c) * B + (c - w) * m1; r[k] = k === 'v' ? Math.exp(y) : y; } return r; }
  return L[n - 1];
}
/** puts a THREE camera there. drift: a slow breathing of the frame, as a share of its height (.002 is alive, .006 is hand-held) */
export function aim(cam, c, { t = 0, drift = 0, shake = 0 } = {}) {
  const d = c.v / 2 / Math.tan(c.f * Math.PI / 360), s = c.v * drift, dx = s * (Math.sin(t * .9) + .5 * Math.sin(t * 1.7 + 1)), dy = s * (Math.sin(t * .7 + 2) + .5 * Math.sin(t * 1.5)), T = V3(c.x + dx, c.y + dy, c.z);
  cam.position.set(T.x + Math.sin(c.az) * Math.cos(c.el) * d, T.y + Math.sin(c.el) * d + shake * c.v, T.z + Math.cos(c.az) * Math.cos(c.el) * d); cam.up.set(Math.sin(c.r), Math.cos(c.r), 0); cam.lookAt(T); cam.fov = c.f; cam.near = Math.max(.02, d * .08); cam.far = d + 140; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return d;
}
/** how many blur samples a frame needs: 2 while the picture is calm, up to `most` in a fast move. move: pixels a frame the fastest thing in the shot travels */
const P = new THREE.PerspectiveCamera(), Q = V3();
export function samplesFor(camAt, t, { fps, W, H, move = 0, most = 12 }) {
  const at = (q) => { P.aspect = W / H; const c = camAt(q); aim(P, c); return c; }, c = at(t), pts = [[-.7, -.4], [.7, -.4], [0, 0], [-.7, .4], [.7, .4]].map(([x, y]) => V3(c.x, c.y, c.z).add(V3(x * c.v * W / H * .5 * Math.cos(c.az), y * c.v, -x * c.v * W / H * .5 * Math.sin(c.az))));
  const scr = (q) => { at(q); return pts.map((p) => { Q.copy(p).project(P); return [Q.x * W / 2, Q.y * H / 2]; }); }, a = scr(t - .25 / fps), b = scr(t + .25 / fps); const px = Math.max(move * .5, ...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
  return Math.min(most, Math.max(2, Math.ceil(px / 3)));
}
export { sm };
```

#### FILE `web/lib/geo.js`

```js
// web/lib/geo.js -- machine parts as geometry. A machine turns about z and shows its face to +z. Every edge has a small chamfer: that line of light is what makes it look machined.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const TAU = Math.PI * 2;
export const merge = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
export const rbox = (w, h, d, r = .03, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);
/** a turned part: profile points [r, z] with the solid on their left (up the outside, inwards along the front). a0, aL: only a part of the turn, for a cut-open machine */
export function turnedZ(pts, n = 128, a0 = 0, aL = TAU) {
  const L = []; for (let i = 0; i + 1 < pts.length; i++) { const [[r0, z0], [r1, z1]] = [pts[i], pts[i + 1]], l = Math.sqrt((r1 - r0) ** 2 + (z1 - z0) ** 2); if (l < 1e-6) continue; const nr = (z1 - z0) / l, nz = -(r1 - r0) / l, P = [], N = [], I = [], U = [];
    for (let k = 0; k <= n; k++) { const a = a0 + aL * k / n, c = Math.cos(a), s = Math.sin(a); P.push(c * r0, s * r0, z0, c * r1, s * r1, z1); N.push(c * nr, s * nr, nz, c * nr, s * nr, nz); U.push(k / n, 0, k / n, 1); if (k < n) { const q = k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); L.push(g); }
  return merge(L);
}
/** a ring r0..r1, z0..z1 with small chamfers */
export const ringZ = (r0, r1, z0, z1, c = .012, n = 128) => turnedZ([[r0 + c, z0], [r1 - c, z0], [r1, z0 + c], [r1, z1 - c], [r1 - c, z1], [r0 + c, z1], [r0, z1 - c], [r0, z0 + c], [r0 + c, z0]], n);
/** any outline (THREE.Shape), T thick, bevelled */
export const extrude = (s, T, b = .008, cs = 32) => { const g = new THREE.ExtrudeGeometry(s, { depth: T - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: cs }); g.translate(0, 0, -T / 2 + b); return toCreasedNormals(g, .33); };      // .33: under the first bevel facet, or flat faces shade like curved ones
/** a disc r0..r1 with round holes [[x, y, r], ...] */
export function plateGeo(r0, r1, T, holes = [], b = .008) { const s = new THREE.Shape(); s.moveTo(r1, 0); s.absarc(0, 0, r1, 0, TAU, false); for (const [x, y, r] of r0 > 0 ? [[0, 0, r0], ...holes] : holes) { const h = new THREE.Path(); h.moveTo(x + r, y); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); } return extrude(s, T, b, 48); }
export const circle = (n, R, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i * TAU / n) * R, Math.sin(a0 + i * TAU / n) * R]);
/** a cap screw standing on z = 0 */
export const screwGeo = (r = .03) => merge([turnedZ([[0, 0], [r, 0], [r, r * 1.05], [r * .86, r * 1.22], [r * .56, r * 1.22], [r * .56, r * .6]], 24), new THREE.CircleGeometry(r * .56, 6).translate(0, 0, r * .62)]);
```

#### FILE `web/lib/materials.js`

```js
// web/lib/materials.js -- the house materials: real things in their own quiet tones, matte to satin.
// Steel has a broad soft highlight that follows the tool marks, never a mirror; nothing is lacquered. `signal` is for the one or two parts whose colour
// means something. calm(set) keeps any other material to the same rule.
import * as THREE from 'three';
import { NOISE } from './common.js';

let id = 0;
const HEAD = `varying vec3 vOP, vON, vG; varying vec4 vFx;`;
/** kind: 'turn' (grooves run round the axis: 'y' or 'z'), 'brush' (grooves along x), '' (none); ext: GLSL that may change diffuseColor, roughnessFactor and metalnessFactor; hgt: the height h of the bump */
export function metal(o, { tex, k = 1.4, rough = .12, bump = .02, dirt = .06, kind = '', rings = 0, low = .26, fx = false, uniforms = {}, vHead = '', vert = '', fHead = '', col = '', emit = '', nrm = '', ext = '', hgt = '', axis = 'z' } = {}) {
  const an = kind && (o.anisotropy ?? .72), m = an ? new THREE.MeshPhysicalMaterial({ metalness: 1, ...o, anisotropy: an }) : (o.clearcoat ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { tG: { value: tex } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\n${fx ? 'attribute vec4 aFx;' : ''}\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP = position; vON = normal; vFx = ${fx ? 'aFx' : 'vec4(0., 0., 0., 1.)'};\n { vec3 g = ${kind === 'brush' ? 'vec3(1., .0001, 0.)' : `cross(vec3(${axis === 'y' ? '0., 1., 0.' : '0., 0., 1.'}), position + vec3(1e-5, 2e-5, 3e-5))`};\n #ifdef USE_INSTANCING\n g = mat3(instanceMatrix) * g;\n #endif\n vG = normalMatrix * g; }\n ${vert}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${HEAD}\n uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }\n${fHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n gT = tri(vOP * ${k.toFixed(3)}); diffuseColor.rgb *= (1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}) * vFx.w;\n ${col}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${(rough * 2).toFixed(3)}, ${low.toFixed(2)}, 1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n ${ext}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${bump ? `{ float h = gT.b * .6 + gT.a * .4; ${hgt} vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(5)}); }` : ''}
        ${rings ? `{ float r = length(vOP.${axis === 'y' ? 'xz' : 'xy'}), fw = length(vec2(dFdx(r), dFdy(r))); float w = smoothstep(.0045, .0010, fw) * step(.9, abs(vON.${axis})); vec3 rd = normalize(cross(vG, normal)); normal = normalize(normal + rd * w * ${rings.toFixed(3)} * (vnoise(vec2(r * 420., 3.)) + .5 * vnoise(vec2(r * 1100., 7.)) - .75)); }` : ''}\n ${nrm}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vFx.rgb;\n ${emit}`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.1);');
    if (an) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { vec3 gd = normalize(vG); material.anisotropyB = gd; material.anisotropyT = normalize(cross(gd, normal) + vec3(1e-5)); }');
    sh.fragmentShader = f;
  };
  const key = 'metal' + (++id); m.customProgramCacheKey = () => key; return m;
}

/** the set: G is grainTex() from studio.js */
export function buildMats(G) {
  const T = { tex: G }, paint = (color, o = {}, x = {}) => metal({ color, metalness: 0, roughness: .62, envMapIntensity: .7, ...o }, { ...T, k: 1.2, rough: .08, bump: 0, dirt: .06, low: .5, ...x });
  return { G,
    turned: metal({ color: '#b4b9bd', roughness: .36 }, { ...T, k: 3, kind: 'turn', rings: .08, rough: .018, dirt: .012, bump: 0 }), turnedDark: metal({ color: '#4c5257', roughness: .42 }, { ...T, k: 3, kind: 'turn', rings: .08, rough: .02, dirt: .02, bump: 0 }),
    brushed: metal({ color: '#aeb3b7', roughness: .38 }, { ...T, kind: 'brush', k: 2.4, rough: .02, dirt: .02, bump: 0 }), shaft: metal({ color: '#c4c8ca', roughness: .30, anisotropy: .6 }, { ...T, kind: 'turn', dirt: .02, rough: .04, bump: 0 }),
    cast: metal({ color: '#23272a', metalness: .35, roughness: .62 }, { ...T, k: 5, rough: .10, bump: .012, dirt: .10 }), plate: metal({ color: '#2a2f33', metalness: .5, roughness: .52 }, { ...T, k: .9, rough: .05, bump: 0, dirt: .06 }),
    screw: metal({ color: '#8d9296', roughness: .40 }, { ...T, k: 3 }), brass: metal({ color: '#b9a88a', roughness: .42 }, { ...T, kind: 'turn', dirt: .04, rough: .03, bump: 0 }), copper: metal({ color: '#b58a72', roughness: .44 }, { ...T, k: 3, dirt: .06, rough: .04, bump: 0 }),
    rubber: paint('#17191b', { roughness: .86 }), plaster: paint('#cfcbc3', { roughness: .92 }, { bump: .01, k: 3 }), dark: new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .85 }),
    /** satin enamel for a part whose colour means something: signal(data.palette.accent) */
    signal: (color) => paint(color, { metalness: .15, roughness: .52, envMapIntensity: .6 }, { low: .42 }), paint };
}

/** run over every set before its first frame: no lacquer, no mirrors. A thing that really is wet or glass says so itself: material.userData.wet = true */
export function calm(root, { metalLow = .30, low = .50 } = {}) {
  root.traverse((o) => { for (const m of [o.material].flat()) { if (!m || m.userData.wet || m.roughness === undefined) continue; if (m.clearcoat) m.clearcoat = 0; m.roughness = Math.max(m.roughness, m.metalness > .5 ? metalLow : low); if (m.sheen) m.sheen = Math.min(m.sheen, .3); } });
  return root;
}
```

#### FILE `web/lib/studio.js`

```js
// web/lib/studio.js -- the house studio: a plain neutral backdrop with a soft pool of light, a plain matte
// floor in the same grey, and the big softboxes that satin steel reflects. No patterns, no coloured props: colour belongs to the parts that mean something.
import * as THREE from 'three';
import { mulberry } from './common.js';

const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
export function buildEnv(renderer) {
  const s = new THREE.Scene(), add = (w, h, d, x, y, z, m, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.z = rz; s.add(q); return q; };
  // the wall behind the camera is what every front face reflects: a big soft gradient card with a dark band through it
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 24, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = vP.y / 12.; vec3 c = mix(vec3(.022, .025, .029), vec3(.10, .112, .125), smoothstep(-.9, 1., h));
      if (vP.z > 14.9) { float x = vP.x / 15., g = smoothstep(-.75, .95, h * .85 - x * .45); c = mix(vec3(.022, .025, .030), vec3(.50, .52, .55), g * g); c *= 1. - .80 * smoothstep(.16, .0, abs(h * .9 - x * .5 - .12)); }
      if (vP.y < -11.9) c = vec3(.030, .032, .036); gl_FragColor = vec4(c, 1.); }` })));
  add(.1, 15, 7, -14.6, 2.5, 2, basic('#f4f8ff', 8)); add(.1, 17, 1.5, 14.6, 1, -5, basic('#fff4e8', 11)); add(.1, 9, 2.6, 14.6, 2.5, 6, basic('#f6f8ff', 3.4));   // key box, a warm strip behind right, fill
  add(12, .1, 5, -1, 11.8, 2, basic('#ffffff', 6)); add(2.2, 13, .1, 8.0, 1.5, 14.6, basic('#ffffff', 4.6), .16); add(9, 1.1, .1, -6, 8.5, 14.6, basic('#ffffff', 5), .10);
  add(1.0, 14, .1, -8, 2, -14.6, basic('#e8f0ff', 6)); add(1.0, 14, .1, 7, 2, -14.6, basic('#e8f0ff', 5));
  const g = new THREE.PMREMGenerator(renderer), env = g.fromScene(s, .030, .1, 100).texture; g.dispose(); return env;
}

export function grainTex(seed = 4, n = 256, oct = [6, 14, 40, 96]) {
  const R = mulberry(seed), a = new Uint8Array(n * n * 4), L = oct.map((m) => { const g = Float32Array.from({ length: m * m }, R); return (x, y) => { const fx = x * m, fy = y * m, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[(r % m) * m + p % m]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, x = i / n, y = j / n; for (let c = 0; c < 4; c++) a[k + c] = 255 * L[c](x, y); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const BACK = `vec3 back(vec3 d){ float h = d.y; vec3 c = mix(vec3(.0150, .0172, .0198), vec3(.0050, .0060, .0072), smoothstep(-.02, .75, h)); float az = atan(d.x, -d.z);
    c += vec3(.044, .051, .058) * exp(-pow(abs(az + .10) / .85, 2.) - pow(abs(h - .10) / .42, 2.));                       // the pool of light behind the machine
    for (int i = 0; i < 6; i++) { float a = -1.55 + .66 * float(i) + .12 * sin(float(i) * 2.4), w = .055 + .02 * sin(float(i) * 1.7), q = smoothstep(w + .05, w - .03, abs(az - a)) * smoothstep(-.06, .08, h) * smoothstep(.74, .52, h); c += vec3(.060, .068, .076) * q * (.55 + .45 * sin(float(i) * 3.1 + 1.)); }
    return c; }`;
export function buildStudio(G) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP; ${BACK} void main(){ gl_FragColor = vec4(back(normalize(vP)), 1.); }` })); dome.renderOrder = -10; g.add(dome);
  // the floor: plain, matte, and it dissolves into the backdrop
  const m = new THREE.MeshStandardMaterial({ color: '#15181a', roughness: .78, metalness: .0, envMapIntensity: .55 }); m.onBeforeCompile = (sh) => { sh.uniforms.tG = { value: G }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tG; ${BACK}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor += (texture2D(tG, vW.xz * .12).g - .5) * .16 + (texture2D(tG, vW.xz * .5).b - .5) * .08;')
      .replace('#include <opaque_fragment>', '{ float d = length(vW.xz); vec3 v = normalize(vW - cameraPosition); outgoingLight = mix(outgoingLight * .85, back(normalize(vec3(v.x, .004, v.z))), smoothstep(4., 17., d)); }\n#include <opaque_fragment>'); };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(58, 64).rotateX(-Math.PI / 2), m); floor.receiveShadow = true; g.add(floor);
  return { group: g, floor, dome };
}
```

#### FILE `web/lib/type.js`

```js
// web/lib/type.js -- lettering for a wide frame, as a pure function of time: chapter cards, titles, part names with a line, foot notes, counters. White, a dark edge, no boxes.
import { fadeWin, out3, mix, cl } from './common.js';
export function buildType(ov, data, camera) {
  const [W, H] = data.size, M = .055 * W, all = [], el = (h, c) => { const d = ov.el(h, 't ' + c); all.push(d); return d; };           // M: the title-safe margin
  const lines = Array.from({ length: 8 }, () => ({ l: ov.svgEl('polyline', { fill: 'none', stroke: '#fff', 'stroke-width': 3, opacity: 0 }), c: ov.svgEl('circle', { r: 5.5, fill: '#fff', opacity: 0 }) })); let used = 0;
  for (const q of lines) for (const e of [q.l, q.c]) e.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))';
  const show = (e, t, a, b, x, y, ax = 0, ay = .5, f = .25) => { const o = fadeWin(t, a, b, f); if (o < .004) return 0; ov.place(e, x, y + 14 * (1 - out3((t - a) / .5)), o, ax, ay); return o; };
  return {
    make: { card: (n, h) => [el(n, 'num'), el(h, 'card')], ttl: (h) => el(h, 'ttl'), num: (h) => el(h, 'num'), lab: (h) => el(h, 'lab'), foot: (h) => el(h, 'foot'), cnt: (h) => el(`${h}<b>0</b>`, 'cnt') },
    begin() { used = 0; for (const e of all) e.style.opacity = 0; for (const q of lines) { q.l.setAttribute('opacity', 0); q.c.setAttribute('opacity', 0); } },
    /** the chapter's name, over a slow shot with room on the left */
    card([n, h], t, a, b) { show(h, t, a, b, M, H * .52, 0, .5, .5); show(n, t, a, b, M + 4, H * .52 - h.offsetHeight / 2 - 34, 0, .5, .5); },
    /** a title in the upper left; tag: a small PROBLEM 2 over it */
    title(e, t, a, b, { tag = null, x = M, y = H * .16, ax = 0 } = {}) { show(e, t, a, b, x, y, ax, 0); if (tag) show(tag, t, a, b, x + 2, y - 26, ax); },
    /** the name of a part at (x, y) with a line that draws itself to a point of the scene; it follows the camera */
    label(e, t, a, b, x, y, p) { const o = show(e, t, a, b, x, y, .5, .5); if (!o || used >= lines.length) return; const q = p.clone().project(camera), X = (q.x + 1) / 2 * W, Y = (1 - q.y) / 2 * H, w = e.offsetWidth / 2 + 14, sx = X > x + w ? 1 : X < x - w ? -1 : 0, x0 = x + sx * w, y0 = sx ? y : y + Math.sign(Y - y) * (e.offsetHeight / 2 + 8), u = out3((t - a - .15) / .5), L = lines[used++];
      L.l.setAttribute('points', `${x0},${y0} ${mix(x0, X, u).toFixed(1)},${mix(y0, Y, u).toFixed(1)}`); L.l.setAttribute('opacity', o); L.c.setAttribute('cx', X.toFixed(1)); L.c.setAttribute('cy', Y.toFixed(1)); L.c.setAttribute('opacity', o * cl((u - .8) * 5)); },
    /** SLOW MOTION, DRAWN BIGGER: owning up, lower left, clear of YouTube's bar and of the subtitles */
    foot(e, t, a, b) { show(e, t, a, b, M, H * .80); },
    count(e, t, a, b, v, x, y) { e.querySelector('b').textContent = String(v); show(e, t, a, b, x, y, .5); } };
}
```

#### FILE `web/lib/record.js`

```js
// web/lib/record.js -- plays a recording made by tools/fluid.py inside any shader.   const water = await record('/build/c02_flow/rec/post');   await water.at(t) in update()
// GLSL: vec4 q = rec(uv)  ->  r dye 0..1, g spin (.5 = none), ba velocity (.5 = still). Between two frames the water is moved along its own velocity, so slow motion and blur stay clean.
import * as THREE from 'three';
export const REC = `uniform sampler2D r0, r1; uniform float rk; uniform vec2 rv;
  vec4 rec(vec2 uv){ vec2 v = (mix(texture2D(r0, uv), texture2D(r1, uv), rk).ba * 2. - 1.) * rv; return mix(texture2D(r0, uv - v * rk), texture2D(r1, uv + v * (1. - rk)), rk); }`;
export async function record(url) {
  const m = await (await fetch(url + '/meta.json')).json(), tex = () => { const t = new THREE.DataTexture(new Uint8Array(m.w * m.h * 4), m.w, m.h); t.minFilter = t.magFilter = THREE.LinearFilter; return t; }, a = tex(), b = tex(), cur = [-1, -1], mem = new Map();
  const get = async (i) => { if (!mem.has(i)) { mem.set(i, new Uint8Array(await new Response((await fetch(`${url}/${String(i).padStart(5, '0')}.z`)).body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())); if (mem.size > 6) mem.delete(mem.keys().next().value); } return mem.get(i); };
  const uniforms = { r0: { value: a }, r1: { value: b }, rk: { value: 0 }, rv: { value: new THREE.Vector2(...m.move) } };
  return { meta: m, uniforms, async at(t) { const x = Math.min(m.n - 1.001, Math.max(0, t * m.fps)), i = Math.floor(x); uniforms.rk.value = x - i; for (const [k, tx] of [[0, a], [1, b]]) if (cur[k] !== i + k) { tx.image.data = await get(i + k); tx.needsUpdate = true; cur[k] = i + k; } } };
}
```

#### FILE `chapters/c01_demo/script.py`

```python
"""chapters/c01_demo/script.py -- one chapter: what is said and how, when things happen, what is heard. (A 25-second demonstration of the engine.)"""
TITLE = "Why a wheel needs balls"
Q = dict

# a phrase is (words, how): rate (1 = normal), pitch (semitones), range (how far the melody swings), loud, pause (seconds after it)
# marks: *strong*  _light_  ~dark~  ^open, goes on^         a number instead of phrases = a silent beat of that many seconds
BEATS = [
    ("open", 1.6),
    ("weight", [("This shaft carries a _heavy_ load,", Q(rate=.96, range=1.25)), ("and yet you can turn it with *one* finger.", Q(rate=.95, range=1.4, pitch=.3, pause=.1))]),
    ("why", [("That works because nothing in here _slides,_", Q(rate=.98, range=1.3)), ("since every steel ball *rolls* between the two rings.", Q(rate=.96, range=1.4, pitch=.3))]),
    ("watch", 2.4),
    ("slow", [("And if you follow just one ~ball,~", Q(rate=.95, range=1.3, pitch=-.2, pause=.05)), ("you can see that it travels *less* than half as fast as the shaft.", Q(rate=.98, range=1.35, pitch=.2))]),
]
# (name, beat, phrase): the picture and the sound hit these words. name = its first word's start, name_e = the last word's end
ANCHORS = [("finger", "weight", "one finger"), ("slides", "why", "slides"), ("rolls", "why", "rolls"), ("oneball", "slow", "one ball"), ("less", "slow", "less than half")]


def shots(A, D):
    return [["hero", 0], ["macro", A["why"] - .25], ["follow", A["slow"] - .30]]


def data(A, st, en):
    """numbers both picture and sound need: the shaft's speed in every shot, in turns a second"""
    return {"turn": {"hero": .22, "macro": .10, "follow": .16}}


def cues(A, st, en):
    D = en["follow"]
    return [(-.8, "rise", -16, Q(d=1.4)), (.15, "boom", -10, {}), (0, "roll", -10, Q(d=st["macro"] + .3, rate=6)), (st["macro"] - .35, "whoosh", -10, Q(d=.8)), (st["macro"], "roll", -5, Q(d=st["follow"] - st["macro"], rate=4, seed=5)),
            (A["rolls"], "ting", -18, Q(f=1650)), (st["follow"], "roll", -8, Q(d=D - st["follow"], rate=4, seed=9)), (A["oneball"], "ting", -14, Q(f=1240)), (0, "air", -22, Q(d=D))]


MUSIC = Q(bpm=72, chords="Em C G D".split(), layers=Q(pad="6677", pulse="0345", bass="0467", bell="3022", strings="0003", tune={0: "-/2 B4/1 E5/1", 4: "G4/2 F#4/2", 5: "E4/4"}))
SS = {"macro": 1.4}                                      # more supersampling where there are fine lines (1.25 elsewhere)
```

#### FILE `chapters/c01_demo/scene.js`

```js
// chapters/c01_demo/scene.js -- a ball bearing in the house studio. Everything is a pure function of t.
import * as THREE from 'three';
import { PI, TAU, V3, mesh, mix, sm, lin, land, fadeWin } from '/web/lib/common.js';
import { C, key, aim, samplesFor } from '/web/lib/camera.js';
import { ringZ, turnedZ, rbox, merge, circle, screwGeo, plateGeo } from '/web/lib/geo.js';
import { buildEnv, buildStudio, grainTex } from '/web/lib/studio.js';
import { buildMats, calm } from '/web/lib/materials.js';
import { buildType } from '/web/lib/type.js';

export async function setup({ renderer, data, overlay }) {
  const A = data.anchors, D = data.duration, CUTS = data.cuts, [W, H] = data.size, fps = data.fps, P = data.palette;
  const st = (n) => CUTS.find((c) => c[0] === n)[1], en = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, W / H, .05, 150); scene.environment = buildEnv(renderer); scene.background = new THREE.Color(P.bg); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), m = buildMats(G), studio = buildStudio(G), key_ = new THREE.DirectionalLight('#fff6ec', 2), rim = new THREE.DirectionalLight('#dfe9ff', 1.4); studio.floor.position.y = -1.62; scene.add(studio.group, key_, key_.target, rim, rim.target);
  key_.castShadow = true; key_.shadow.mapSize.set(2048, 2048); key_.shadow.bias = -.0004;

  // ---- the machine. Ri, Ro: the radii the balls roll on; the outer ring stands still
  const N = 9, Ri = .52, Ro = .84, rb = (Ro - Ri) / 2, Rc = (Ri + Ro) / 2, groove = (r0, r1, s) => { const p = []; for (let i = 0; i <= 16; i++) { const z = -.13 + .26 * i / 16; p.push([Rc + s * (Math.sqrt(Math.max(0, (rb * 1.04) ** 2 - z * z))), z]); } return p; };
  const oG = [...groove(0, 0, 1)].reverse(), outer = mesh(turnedZ([[1.10, -.22], [1.12, -.20], [1.12, .20], [1.10, .22], [.79, .22], [.78, .20], ...oG, [.78, -.20], [.79, -.22], [1.10, -.22]], 160), m.turned);
  const iG = groove(0, 0, -1), inner = mesh(turnedZ([[.36, -.22], [.575, -.22], [.585, -.20], ...iG, [.585, .20], [.575, .22], [.36, .22], [.35, .20], [.35, -.20], [.36, -.22]], 160), m.turned);
  const ballMat = m.shaft.clone(); const balls = Array.from({ length: N }, (_, i) => { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(rb, 64, 48), i === 0 ? m.signal(P.accent) : new THREE.MeshStandardMaterial({ color: '#c9cdd0', metalness: 1, roughness: .42 }))); scene.add(g); return g; });
  const cage = mesh(merge([ringZ(Rc - .045, Rc + .045, .150, .175, .006, 160), ...circle(N, Rc, PI / N).map(([x, y]) => screwGeo(.018).translate(x, y, .172))]), m.brass);
  const shaft = new THREE.Group(); shaft.add(mesh(turnedZ([[0, -1.6], [.35, -1.6], [.35, .66], [.33, .68], [.05, .68], [0, .665]], 128), m.shaft), mesh(rbox(.07, .20, .012, .004).translate(0, .22, .684), m.signal(P.accent)));
  const stand = new THREE.Group(); stand.add(mesh(ringZ(1.12, 1.30, -.26, .18, .02, 160), m.cast), mesh(rbox(1.5, .5, .42, .03).translate(0, -1.32, -.04), m.cast), mesh(rbox(3.0, .10, 1.2, .02).translate(0, -1.57, -.04), m.plate), mesh(merge(circle(8, 1.21, PI / 8).map(([x, y]) => screwGeo(.036).translate(x, y, .18))), m.screw));
  scene.add(outer, inner, cage, shaft, stand); calm(scene);

  // ---- one clock: the shaft's angle; everything else follows from rolling without sliding
  const ang = (t, s) => TAU * data.data.turn[s] * (t - st(s)), orbit = (a) => a * Ri / (Ri + Ro), roll = (a) => -a * (Ri * Ro) / ((Ri + Ro) * rb);
  // ---- the camera, a line a shot: C(time, x, y, z, view height, azimuth, elevation, lens, roll)
  const cam = (t, s = shotAt(t)) => { const a = st(s), b = en(s); switch (s) {
    case 'hero': return key(t, [C(a, -.95, -.05, 0, 4.3, .62, .16, 24), C(b, -.55, -.06, 0, 3.5, .40, .11, 24)]);
    case 'macro': return key(t, [C(a, -.62, .62, .1, 1.50, -.50, .20, 20), C(b, -.52, .66, .1, 1.24, -.16, .08, 20)]);
    case 'follow': return key(t, [C(a, -.55, 0, 0, 3.0, .10, .05, 24), C(b, -.60, 0, 0, 2.7, -.04, .02, 24)]);
  } };
  const type = buildType(overlay, data, camera), X = { card: type.make.card('PART ONE', 'Why a wheel<br>needs balls'), rolls: type.make.ttl('NOTHING<br>SLIDES'), ball: type.make.lab('one ball'), slow: type.make.foot('SLOW MOTION') };
  let now = 'hero', dist = 5;
  function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = (now = shotAt(frameT)), c = cam(t, s); dist = aim(camera, c, { t, drift: .0015 });
    if (!typeOnly) {
      const a = ang(t, s), o = orbit(a); shaft.rotation.z = inner.rotation.z = a; cage.rotation.z = o;
      balls.forEach((g, i) => { const q = o + i * TAU / N + PI / 2; g.position.set(Math.cos(q) * Rc, Math.sin(q) * Rc, 0); g.rotation.z = roll(a); });
      balls[0].children[0].material.color.set(s === 'follow' ? P.accent : '#c9cdd0'); balls[0].children[0].material.metalness = s === 'follow' ? .15 : 1; balls[0].children[0].material.roughness = s === 'follow' ? .5 : .42;
      const half = Math.max(.8, Math.min(3, c.v * .8)), S = key_.shadow.camera; S.left = S.bottom = -half; S.right = S.top = half; S.near = 1; S.far = 26; S.updateProjectionMatrix(); key_.shadow.normalBias = half * .0024;      // the shadow map hugs what the camera sees
      const T = V3(c.x, c.y, 0); key_.target.position.copy(T); key_.position.copy(T).add(V3(-.62, .66, .74).normalize().multiplyScalar(13)); rim.target.position.copy(T); rim.position.copy(T).add(V3(6.8, 3.4, -5));
    }
    scene.updateMatrixWorld(true); type.begin(); const f = frameT;
    type.card(X.card, f, .5, A.weight - .1 + 1.6); type.title(X.rolls, f, A.slides - .1, en('macro') - .1); type.foot(X.slow, f, st('macro') + .3, D - .4);
    const b = orbit(ang(f, s)) + PI / 2; if (s === 'follow') type.label(X.ball, f, A.oneball - .1, D - .4, W * .18, H * .30, V3(Math.cos(b) * Rc, Math.sin(b) * Rc, rb));
  }
  return { scene, camera, update, blurSamples: (t) => samplesFor((q) => cam(q, shotAt(t)), t, { fps, W, H, move: 6 }), dbg: { cam, ang },
    look: (t, { frameT = t } = {}) => ({ exposure: 1.3, fade: sm(frameT, D - .5, D), dof: shotAt(frameT) === 'macro' ? { focus: dist - .1, range: .9, max: 9 } : { focus: dist, range: 5, max: 3 } }) };
}
```

#### FILE `chapters/c02_flow/script.py`

```python
"""chapters/c02_flow/script.py -- a cut-away with real, simulated water. (The second demonstration.)"""
import numpy as np
TITLE = "Why the water lets go"
Q = dict

BEATS = [
    ("post", [("Water runs _smoothly_ round the front of this post,", Q(rate=.98, range=1.3)), ("but it *can't* follow the curve at the back,", Q(rate=.97, range=1.4, pitch=.3)), ("so it lets ~go~ of the steel.", Q(rate=.94, range=1.3, pitch=-.3))]),
    ("turns", [("And since the two sides keep _disturbing_ each other,", Q(rate=1., range=1.3)), ("the whirls peel off in *turn,*", Q(rate=.96, range=1.4, pitch=.4)), ("first on *one* side and then on the _other._", Q(rate=.96, range=1.35))]),
    ("watch", 1.6),
]
ANCHORS = [("letgo", "post", "lets go"), ("one", "turns", "one side"), ("other", "turns", "the other")]
ACROSS, ALONG, POST, R = 140, 420, (120, 70), 17          # the channel in cells, the post's centre and radius: solver, steel and camera all read these


def fluids(A, D):
    y, x = np.mgrid[:ACROSS, :ALONG]
    return {"post": Q(solid=(x - POST[0]) ** 2 + (y - POST[1]) ** 2 < R * R, seconds=D, speed=.1, nu=.02, per_frame=22, threads=[34, 50, 62, 70, 78, 90, 106])}      # Reynolds number .1 * 34 / .02 = 170


def shots(A, D):
    return [["wide", 0], ["wake", A["turns"] - .3]]


def data(A, st, en):
    return {"across": ACROSS, "along": ALONG, "post": POST, "r": R}


def cues(A, st, en):
    return [(0, "water", -8, Q(d=en["wake"])), (A["letgo"], "drag", -20, Q(d=1.2)), (st["wake"] - .4, "whoosh", -12, Q(d=.8))]


MUSIC = Q(bpm=72, chords="Em C G D".split(), layers=Q(pad="6677", pulse="4455", bass="6666", bell="2023"))
```

#### FILE `chapters/c02_flow/scene.js`

```js
// chapters/c02_flow/scene.js -- a steel block with a channel milled into it, and simulated water in the channel.
import * as THREE from 'three';
import { C, key, aim, samplesFor } from '/web/lib/camera.js';
import { mesh, sm } from '/web/lib/common.js';
import { extrude, turnedZ, screwGeo, merge } from '/web/lib/geo.js';
import { buildEnv, buildStudio, grainTex } from '/web/lib/studio.js';
import { buildMats, calm } from '/web/lib/materials.js';
import { buildType } from '/web/lib/type.js';
import { record, REC } from '/web/lib/record.js';

export async function setup({ renderer, data, overlay }) {
  const A = data.anchors, D = data.duration, CUTS = data.cuts, [W, H] = data.size, P = data.palette, S = data.data, k = .012;                    // k: a cell of the solver in world units
  const st = (n) => CUTS.find((c) => c[0] === n)[1], shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, W / H, .05, 150); scene.environment = buildEnv(renderer); scene.background = new THREE.Color(P.bg); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), m = buildMats(G), studio = buildStudio(G), sun = new THREE.DirectionalLight('#fff6ec', 2.2); studio.floor.position.y = -2; sun.position.set(-3, 6, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .006; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3, near: 1, far: 20 }); scene.add(studio.group, sun);
  const LX = S.along * k, LY = S.across * k, px = (S.post[0] - S.along / 2) * k, py = (S.post[1] - S.across / 2) * k, water = await record(`/build/${data.chapter}/rec/post`);
  const s = new THREE.Shape(); s.moveTo(-6, -1.5); s.lineTo(6, -1.5); s.lineTo(6, 1.5); s.lineTo(-6, 1.5); const h = new THREE.Path(); h.moveTo(-5.9, -LY / 2); h.lineTo(-5.9, LY / 2); h.lineTo(5.9, LY / 2); h.lineTo(5.9, -LY / 2); s.holes.push(h);
  scene.add(mesh(extrude(s, .5, .012).translate(0, 0, -.25), m.plate), mesh(turnedZ([[S.r * k, -.4], [S.r * k, -.012], [S.r * k - .012, 0], [0, 0]], 96).translate(px, py, 0), m.turned), mesh(merge([-2.4, -1.2, 0, 1.2, 2.4].flatMap((x) => [-1.25, 1.25].map((y) => screwGeo(.05).translate(x, y, 0)))), m.screw));
  const W_ = mesh(new THREE.PlaneGeometry(LX, LY).translate(0, 0, -.22), new THREE.ShaderMaterial({ uniforms: water.uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; ${REC} void main(){ vec4 q = rec(vUv); float v = length(q.ba * 2. - 1.), e = min(vUv.y, 1. - vUv.y); vec3 c = vec3(.009, .030, .072) * (.55 + 1.5 * v) + vec3(.02, .04, .07) * abs(q.g - .5) * 1.4;      // deep natural blue, lighter where it is fast or turning
      c = mix(c, vec3(.62, .66, .70), smoothstep(.08, .85, q.r) * .92); c *= .35 + .65 * smoothstep(0., .10, e) * (.8 + .2 * smoothstep(1., .6, vUv.y)); gl_FragColor = vec4(c, 1.); }` }), false, false); scene.add(W_); calm(scene);
  const cam = (t, n = shotAt(t)) => (n === 'wide' ? key(t, [C(0, -.22, .10, 0, 2.70, -.36, .18, 24), C(st('wake'), -.35, .16, 0, 2.35, -.12, .07, 24)]) : key(t, [C(st('wake'), -.45, 0, 0, 1.62, .06, .03, 20), C(D, .35, 0, 0, 1.70, .10, .03, 20)]));
  const type = buildType(overlay, data, camera), X = { t: type.make.ttl('IT LETS GO'), f: type.make.foot('SIMULATED FLOW, IN SLOW MOTION') }; let dist = 5;
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    dist = aim(camera, cam(t, shotAt(frameT)), { t, drift: .001 }); if (!typeOnly) await water.at(t); scene.updateMatrixWorld(true); type.begin();
    type.title(X.t, frameT, A.letgo - .1, st('wake'), { y: H * .05 }); type.foot(X.f, frameT, .4, st('wake'));
  }
  return { scene, camera, update, blurSamples: (t) => samplesFor((q) => cam(q, shotAt(t)), t, { fps: data.fps, W, H, move: 5 }), look: (t, { frameT = t } = {}) => ({ exposure: 1.3, fade: sm(frameT, D - .6, D), dof: { focus: dist, range: 6, max: 3 } }) };
}
```

### What was tested, and what wasn't

The code above was written out from this file into an empty folder with the command of part 1 and run there, on 4 CPU cores under Linux without a graphics card.

| Part | State |
|---|---|
| unpacking, `setup.sh` (with the voice model and the browser already on the machine), directed voice, word times, export | ran; every sentence lined up with its words |
| fluid solver and player | ran; whirls leave the post in turn, fastest cell .20 |
| stills at full quality, shader check, `quick` preview | ran and looked at; no shader errors |
| dissolve between two cameras, exploded view with `land()`, counter, a chapter's own sound effect | tried in a throw-away chapter (stills only); not in the two demonstrations |
| render in pieces, lettering layer, joining two chapters, mix, master, subtitles, chapter list | ran on both demonstrations, but as a **fast test: 10 frames a second, low supersampling, one blur sample** |
| `check.py` | ran: right number of frames, -13.9 LUFS, true peak -2.9 dBTP, subtitles equal to the script. What it flagged were fades and labels that take only two or three frames at 10 frames a second |
| a full-quality render at 30 frames a second | **not run**; cost measured at 5 to 6 s a frame per worker |
| a real graphics card (`GL_ARGS`), 60 fps, 4K, Mac or Windows, downloading Playwright's browser | **not tested** |
| a complete 10-minute film | **not made yet**: the long-form numbers in part 3 are a plan |
| the sound by ear | **not judged**: only measured |

So begin with the first prompt of part 18, and treat the pilot chapter as the real test.
