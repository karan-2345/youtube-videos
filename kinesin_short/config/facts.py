"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-12; web pages could not be fetched from the cloud session, so every source below was read
through search-engine summaries quoting it):
  [A]  Schnitzer & Block, "Kinesin hydrolyses one ATP per 8-nm step", Nature 388, 386 (1997); Svoboda et al., Nature
       365, 721 (1993); Duke kinesin lab, "Kinesin-1 motility": about 100 ATP turnovers a second and about 800 nm/s
       unloaded; a maximum of 904 nm/s at saturating ATP (Illinois PHYS475 review, Trends Cell Biol 2005).
  [B]  Yildiz et al., "Kinesin walks hand-over-hand", Science 303, 676 (2004): a dye on one head moves about 17 nm
       (16.6 predicted, twice the 8.3 nm step) and then 0 nm, alternately; Asbury, Curr Opin Cell Biol (2005): the rear
       head detaches, moves forward past the front head and binds again.
  [C]  Microtubules: rigid hollow tubes about 25 nm across, 13 protofilaments of alpha/beta tubulin (Cooper, The Cell,
       NCBI Bookshelf NBK9932); kinesin's 8 nm step is the spacing of adjacent tubulin dimers, one dimer per ATP
       (BioNumbers 112201; PNAS PMC43830; Asbury 2003); kinesins walk to the plus end, cytoplasmic dynein to the minus
       end; in axons the plus ends point away from the cell body.
  [D]  Cargo: kinesin-1 carries mitochondria (through Milton/TRAK and Miro), synaptic vesicle precursors and post-Golgi
       vesicles (reviews PMC3660831, PMC3086944; loss of kinesin-1 piles them up in the axon); axonal mitochondria are
       typically 1-3 um long (0.4-5 um); one kinesin-1 molecule is 40-60 nm long, 379 kDa (EM mass mapping, PMC46960).
  [E]  The longest axons run from the base of the spinal cord to the big toe, up to about 1 m (BioNumbers 104901;
       Lancaster University psychology glossary; Wikipedia "Axon"; BrainFacts "Motor neurons").
  [F]  Fast axonal transport: 100-400 mm a day, 1-5 um/s (Brady, review of axonal transport; Brown 2013); 250-400 mm a
       day in mammals; Sleigh et al., Nat Rev Neurol 2019, give 50-200 mm a day. Slow transport is under 8 mm a day.
  [G]  Dynein: the 1.4 MDa cytoplasmic dynein complex (heavy chain alone 530 kDa) carries cargo to the minus end, back
       to the cell body in axons (PMC4644480, PMC3972880); autophagosomes (the cell's bags of worn-out parts) are driven
       back to the cell body by dynein to be broken down (Cheng et al., J Cell Biol 209, 377, 2015; Maday et al., J
       Cell Biol 196, 407, 2012); turnover at the synapse needs transport back for recycling (Neuron 2014 review).
  [H]  Reid et al., Am J Hum Genet 71, 1189 (2002): a KIF5A kinesin mutation in hereditary spastic paraplegia (SPG10),
       with disrupted axonal transport suggested to degenerate the longest axons; HSP reviews (PMC5584382, PMC5584684,
       PubMed 29478605): a length-dependent distal axonopathy of the longest corticospinal axons (up to about 1 m), a
       slowly progressive stiffness and weakness of the legs; more than 50 genetic types of HSP.
  [I]  Walking step length 0.64-0.82 m (gait studies: older adults 64 cm, commuters 0.80-0.82 m); Earth's equatorial
       circumference 40,075 km.

Simplified (say so in the delivery, and on screen where it shows):
  - The walk is shown slowed down and tidied up: a real kinesin is jostled all the time in a crowded cell. The "legs"
    and "feet" are its two motor heads. One ATP per step holds at low load.
  - No single kinesin walks a whole metre: one takes about 100 steps before it lets go. Parcels are carried by teams of
    motors that let go and grab on again, and the comparison is about the steps.
  - "Much bigger than themselves": true of mitochondria (1-3 um against a 40-60 nm motor); the smallest vesicles are
    about the size of the kinesin.
  - "Twice around the Earth" uses a 1 m nerve, 8 nm steps and a 0.64-0.82 m human step.
  - "A few days" is for the fastest transport; mitochondria and slow transport take weeks or longer.
  - "When a kinesin gene is faulty": KIF5A (SPG10) is one rare cause among more than 50 genetic types of HSP, and how
    severe it gets varies a lot from person to person.
  - Molecules are drawn as simplified shapes in false colour, not to the exact atomic structure.
"""

from __future__ import annotations

STEP_NM = 8.0                    # [A][C] one step, one tubulin dimer
HEAD_MOVE_NM = 16.6              # [B] the rear head's move each step
V_TYPICAL_NM_S = 800             # [A]
V_MAX_NM_S = 904                 # [A]
ATP_PER_STEP = 1                 # [A]
KINESIN_LEN_NM = (40, 60)        # [D]
MITO_LEN_UM = (1, 3)             # [D]
AXON_M = 1.0                     # [E]
FAST_MM_DAY = (250, 400)         # [F] mammals; the fastest
HUMAN_STEP_M = (0.64, 0.82)      # [I]
EARTH_KM = 40_075                # [I]
DYNEIN_KDA, KINESIN_KDA = 1400, 379   # [G][D]


def laps(step_m: float) -> float:
    """Times round the Earth: the nerve's length in kinesin steps, walked with human steps."""
    return AXON_M / (STEP_NM * 1e-9) * step_m / 1000 / EARTH_KM


CLAIMS = [
    ("inside the cells of your body, tiny proteins are walking ... along tracks", lambda: True,
     "[B][C] kinesins walk along microtubules in your cells (not in red blood cells, which have no tracks)"),
    ("on two legs", lambda: HEAD_MOVE_NM / STEP_NM > 1.9,
     f"[B] two motor heads; each step one head moves {HEAD_MOVE_NM} nm, twice the {STEP_NM:.0f} nm step"),
    ("hauling parcels much bigger than themselves", lambda: MITO_LEN_UM[0] * 1000 / KINESIN_LEN_NM[1] > 10,
     f"[D] a mitochondrion is {MITO_LEN_UM[0]}-{MITO_LEN_UM[1]} um long, the kinesin {KINESIN_LEN_NM[0]}-"
     f"{KINESIN_LEN_NM[1]} nm: at least {MITO_LEN_UM[0] * 1000 / KINESIN_LEN_NM[1]:.0f} times longer"),
    ("at up to a hundred steps a second", lambda: 90 <= V_TYPICAL_NM_S / STEP_NM <= 115,
     f"[A] {V_TYPICAL_NM_S} nm/s / {STEP_NM:.0f} nm = {V_TYPICAL_NM_S / STEP_NM:.0f} steps/s "
     f"(max {V_MAX_NM_S / STEP_NM:.0f})"),
    ("the back foot swings past the front one, just like yours", lambda: True,
     "[B] hand-over-hand: the rear head detaches and passes the front head (not an inchworm)"),
    ("every step burns one molecule of fuel", lambda: ATP_PER_STEP == 1,
     "[A] one ATP per 8 nm step (at low load)"),
    ("and moves them one brick along the track", lambda: abs(STEP_NM - 8.0) < 0.5,
     "[C] the 8 nm step is the length of one tubulin dimer, the track's building block"),
    ("bubbles packed with fresh proteins", lambda: True,
     "[D] synaptic vesicle precursors and post-Golgi vesicles carrying newly made proteins"),
    ("or sometimes a whole mitochondrion, the power plant of the cell", lambda: True,
     "[D] kinesin-1 carries mitochondria through Milton/TRAK and Miro"),
    ("a single nerve cell can reach from your spine down to your toes", lambda: AXON_M >= 1.0,
     "[E] sciatic motor axons, base of the spinal cord to the big toe, up to about 1 m"),
    ("its far end depends on these deliveries", lambda: True,
     "[D][F] most of what the axon's end needs is made in the cell body and shipped (some is made locally)"),
    ("that trip is like you walking twice around the Earth", lambda: 1.9 <= laps(HUMAN_STEP_M[0]) and laps(HUMAN_STEP_M[1]) <= 2.7,
     f"[E][I] {AXON_M / (STEP_NM * 1e-9) / 1e6:.0f} million steps; with {HUMAN_STEP_M[0]}-{HUMAN_STEP_M[1]} m "
     f"steps that is {laps(HUMAN_STEP_M[0]):.1f}-{laps(HUMAN_STEP_M[1]):.1f} times round the Earth"),
    ("the fastest parcels make it in just a few days", lambda: 2 <= AXON_M * 1000 / FAST_MM_DAY[1] and AXON_M * 1000 / FAST_MM_DAY[0] <= 5,
     f"[F] 1 m at {FAST_MM_DAY[1]}-{FAST_MM_DAY[0]} mm a day: {AXON_M * 1000 / FAST_MM_DAY[1]:.1f}-"
     f"{AXON_M * 1000 / FAST_MM_DAY[0]:.0f} days"),
    ("a bigger motor called dynein walks the other way", lambda: DYNEIN_KDA > 3 * KINESIN_KDA,
     f"[G][C] dynein {DYNEIN_KDA} kDa against kinesin {KINESIN_KDA} kDa; it walks to the minus end, back to the cell body"),
    ("carrying worn-out parts back to be recycled", lambda: True,
     "[G] autophagosomes are taken back to the cell body by dynein and broken down"),
    ("when a kinesin gene is faulty, the longest nerves are the first to suffer", lambda: True,
     "[H] KIF5A mutations cause SPG10 hereditary spastic paraplegia, a length-dependent axonopathy"),
    ("it can slowly make walking harder and harder", lambda: True,
     "[H] slowly progressive stiffness and weakness of the legs (severity varies)"),
    ("every step you take is built on countless tinier steps", lambda: AXON_M / (STEP_NM * 1e-9) > 1e8,
     f"[A][E] {AXON_M / (STEP_NM * 1e-9) / 1e6:.0f} million kinesin steps for one metre of nerve"),
    ("on screen: 8 nm = eight millionths of a millimetre", lambda: abs(STEP_NM * 1e-6 - 8e-6) < 1e-12,
     "1 mm = 1,000,000 nm"),
    ("on screen: about 1 metre (spine to toe)", lambda: AXON_M == 1.0, "[E]"),
    ("on screen: 125 million steps", lambda: round(AXON_M / (STEP_NM * 1e-9) / 1e6) == 125, "[A][E] 1 m / 8 nm"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
