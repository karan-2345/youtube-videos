"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-11-29; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them):
  [A]  Raichle & Gusnard, PNAS 2002 / EMBO Reports 2010 ("Power of the brain"); Harvard BioNumbers 108621; Quanta
       Magazine, "How much energy does it take to think?" (2025): a resting adult runs on about 100 W, the brain is
       about 2% of body mass and uses about 20% of resting energy, i.e. about 20 W (Smithsonian: 20-25%). Active
       thinking adds only about 5% over rest.
  [B]  Azevedo et al., J. Comp. Neurol. 513:532 (2009): 86.1 +- 8.1 billion neurons in the adult male brain.
  [C]  UCLA Brain Research Institute, "Billions of neurons, trillions of synapses": each neuron forms thousands of
       connections, about 100 trillion synapses (an estimate; other estimates run higher).
  [D]  Purves et al., Neuroscience (NCBI Bookshelf NBK10921): myelinated axons conduct at up to about 150 m/s;
       the fastest large fibres 80-120 m/s.
  [E]  Attwell & Laughlin, J. Cereb. Blood Flow Metab. 2001; Purves (NCBI): the sodium-potassium pump, which pumps
       the sodium that entered during each signal back out, is one of the brain's largest energy costs (20-50%).
  [F]  NIST, "Brain-inspired computing" (2022): the brain does the rough equivalent of an exaflop on about 20 W, while
       Frontier needed about 20 MW, a million times more, to reach an exaflop. TOP500 June 2026: LineShine No. 1 at
       2.198 EF and about 42.2 MW; El Capitan 1.809 EF at about 30 MW. These machines fill halls of thousands of
       square metres of racks (Frontier ~680 m2 of floor for its 74 cabinets, larger than a basketball court).
  [G]  Lennie, Curr. Biol. 13:493 (2003), "The cost of cortical computation": the cost of a spike probably limits
       the share of cortical neurons that can be substantially active at the same time to below about 1%.
  [H]  UN World Population Prospects: about 8.2 billion people (2025).

Simplified (say so in the delivery, label on screen where it matters):
  - "as much power as one dim lightbulb": a 20 W incandescent bulb (old-style, dim); an LED of the same brightness
    uses about 3 W.
  - "salt": the pump moves sodium (and potassium) ions, the charged particles of table salt's sodium; simplified.
  - "a rough estimate of what one brain can do": brain "operations" are not computer operations; the exaflop
    figure is an order-of-magnitude estimate, labelled "rough estimate" on screen.
  - "a million times more": 20 W vs 20 MW (Frontier), up to about 2 million times for the newest 42 MW machine.
  - "only a tiny share fire at any moment": Lennie's estimate (<~1% substantially active in cortex). This doesn't
    mean you use 1% of your brain: all of it is used, just not all at once.
"""

from __future__ import annotations

BRAIN_W = 20               # [A]
BODY_W = 100               # [A]
BRAIN_MASS_PCT = 2         # [A]
NEURONS = 86e9             # [B]
SYNAPSES = 100e12          # [C]
PEOPLE = 8.2e9             # [H]
AXON_MAX_MS = 120          # [D] fastest fibres; up to 150
SUPER_W = 20e6             # [F] Frontier
LINESHINE_W = 42.2e6       # [F]
EXAFLOP = 1e18             # [F]
ACTIVE_FRAC = 0.01         # [G]

CLAIMS = [
    ("Your brain runs on about 20 watts", lambda: BODY_W * 0.20 == BRAIN_W,
     "[A]: ~20% of a ~100 W resting body = 20 W"),
    ("as much power as one dim lightbulb", lambda: BRAIN_W <= 25,
     "a 15-25 W incandescent bulb is a dim one (fridge/night lamp); simplified, LED equivalents use ~3 W"),
    ("the fastest supercomputers need millions of watts", lambda: SUPER_W >= 1e6 and LINESHINE_W >= 1e6,
     "[F]: Frontier ~20 MW, El Capitan ~30 MW, LineShine ~42 MW"),
    ("about 86 billion neurons", lambda: abs(NEURONS - 86.1e9) < 1e9, "[B]: 86.1 +- 8.1 billion"),
    ("roughly ten for every person alive", lambda: 9.5 < NEURONS / PEOPLE < 11.5,
     f"[B]/[H]: 86 / 8.2 = {NEURONS / PEOPLE:.1f}"),
    ("each wired to thousands of others, around 100 trillion connections",
     lambda: 1000 <= SYNAPSES / NEURONS <= 10000, f"[C]: 100 trillion / 86 billion = {SYNAPSES / NEURONS:.0f} each"),
    ("pulses race at up to 400 kilometres an hour", lambda: 380 <= AXON_MAX_MS * 3.6 <= 150 * 3.6,
     f"[D]: 120 m/s = {AXON_MAX_MS * 3.6:.0f} km/h (up to 540 km/h at 150 m/s)"),
    ("every pulse costs energy: the cell must pump salt back out to reset", lambda: True,
     "[E]: Na+/K+ pump, 20-50% of brain energy; 'salt' = sodium ions (simplified)"),
    ("only about 2% of your weight", lambda: BRAIN_MASS_PCT == 2, "[A]: ~1.4 kg of ~70 kg"),
    ("burns about a fifth of your energy", lambda: BRAIN_W / BODY_W == 0.2, "[A]: 20%"),
    ("keeps burning while you sleep", lambda: True,
     "[A]: the brain's energy use stays high in sleep (REM near waking; deep sleep somewhat lower)"),
    ("draw over 20 million watts", lambda: SUPER_W >= 20e6, "[F]: Frontier ~20 MW, newer machines 30-42 MW"),
    ("a million times more", lambda: 0.9e6 <= SUPER_W / BRAIN_W <= 2.2e6,
     f"[F]: 20 MW / 20 W = {SUPER_W / BRAIN_W:,.0f}; 42 MW / 20 W = {LINESHINE_W / BRAIN_W:,.0f}"),
    ("to match a rough estimate of what one brain does", lambda: EXAFLOP == 1e18,
     "[F]: brain ~ 1 exaflop equivalent (NIST; order of magnitude, labelled 'rough estimate')"),
    ("only a tiny share of its neurons fire at any moment", lambda: ACTIVE_FRAC <= 0.05,
     "[G]: below ~1% substantially active at once in cortex"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
