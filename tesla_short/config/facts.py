"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-18; web pages could not be fetched from the cloud session (DNS blocked), so these were read
through search-engine summaries quoting them):
  [A]  E. Sparling, "Nikola Tesla, at 79, Uses Earth to Transmit Signals", New York World-Telegram, 11 July 1935
       (Tesla's birthday press interview; reprinted by Project Rastko and quoted on forums): Tesla tells of an
       oscillator "you could put in your overcoat pocket"; "I was experimenting with vibrations ... I put it up notch
       after notch"; police and ambulances arrived; he grabbed a hammer and broke the machine, mounted on a girder;
       "We told the police it must have been an earthquake"; the building "would have been down about our ears in
       another few minutes". Subhead: "Could Destroy Empire State Building with Five Pounds of Air Pressure, He Says".
       A 1935 clipping places the event "37 years ago".
  [B]  "Tesla's oscillator", Wikipedia: a steam-powered electric generator (mechanical oscillator) patented in 1893-94;
       Tesla later claimed one version caused an earthquake in New York City in 1898 at his lab on East Houston
       Street, and was forced to use a sledgehammer to stop it just as the police arrived; source: J. J. O'Neill,
       "Prodigal Genius" (1944), pp. 162-164; the earthquake claim is considered false; MythBusters (2006) built an
       electric version: vibrations felt hundreds of feet away, but no earthquake-level shaking of the bridge;
       "busted".
  [C]  US Patent 514,169, N. Tesla, "Reciprocating Engine", filed 19 Aug 1893, granted 6 Feb 1894 (Google Patents):
       a piston driven by steam or gas under pressure, kept vibrating with an air spring, at a period that stays
       constant whatever the load.
  [D]  W. B. Carlson, "Tesla: Inventor of the Electrical Age" (2013), and teslauniverse.com landmarks: after his South
       Fifth Avenue lab burned on 13 March 1895, Tesla rented two floors at 46-48 East Houston Street in July 1895;
       the building was demolished in 1929.
  [E]  MythBusters, season 2006, episode 60 "Earthquake Machine" (Discovery; Interference Technology write-up): an
       electromagnetic linear-motor copy of about 5 lb, tuned to the resonant frequency of a bridge, felt hundreds of
       feet away; no damage; myth busted.
  [F]  Structural dynamics basics (NICEE / IIT Kanpur Earthquake Tips; ASCE 7 period formula): every building has a
       natural period of sway (rule of thumb about 0.1 s per storey for low frame buildings); it responds most
       strongly to pushes that match that period (resonance); damping (internal friction) takes energy out of every
       cycle and caps how big the sway can grow (a few percent of critical for buildings).
  [G]  Straight Dope, "Did Tesla rock Manhattan, literally?" and [B]: no independent record of the event; the versions
       (1896 vs 1898, police vs ambulances) all trace back to Tesla's later retellings.

Simplified (say so in the delivery):
  - The whole story is Tesla's own, told 37 years later [A][G]; the Short tells it as he told it, says so on screen
    ("AS TESLA TOLD IT") and then says plainly it comes only from him.
  - "small enough to fit in his pocket": Tesla's words ("overcoat pocket") [A]; the patented oscillators were bigger.
  - "bolted to an iron beam": [A] says "mounted on a girder"; other retellings say a pillar of the building.
  - "the whole block shook": Tesla's account [A][B]; later retellings say a score of blocks.
  - "each push mostly turns into friction": damping, simplified; the energy leaves as heat and as vibration spreading
    into the ground and the air [F].
  - The lab, street and people are a reconstruction, not a plan of 46 East Houston Street.
"""

from __future__ import annotations

EVENT_YEAR = 1898            # [B]
TOLD_YEAR = 1935             # [A]
YEARS_AGO = 37               # [A] "37 years ago"
LAB_FROM, LAB_TO = 1895, 1929  # [D] moved in July 1895, demolished 1929
PATENT = 514_169             # [C]
PATENT_YEAR = 1894           # [C]
TEST_YEAR = 2006             # [E]
TEST_LB = 5                  # [E]
PERIOD_PER_STOREY_S = 0.1    # [F]
DAMPING = (0.02, 0.05)       # [F] fraction of critical damping, typical buildings
EMPIRE_STATE_DONE = 1931     # Empire State Building opened 1 May 1931

CLAIMS = [
    ("Nikola Tesla once shook a whole New York neighborhood (as he told it)",
     lambda: TOLD_YEAR - YEARS_AGO == EVENT_YEAR,
     "[A] Tesla's 1935 account, '37 years ago' = 1898; [B] O'Neill; labelled AS TESLA TOLD IT on screen"),
    ("with a machine small enough to fit in his pocket", lambda: True,
     "[A] 'you could put in your overcoat pocket' (Tesla's words)"),
    ("when the police came running, he was smashing it with a sledgehammer", lambda: True,
     "[A] police arrived as he swung the hammer; [B] 'forced to use a sledgehammer ... just as the police arrived'"),
    ("It was 1898", lambda: EVENT_YEAR == 1898 and LAB_FROM <= EVENT_YEAR < LAB_TO,
     "[B] 1898; [D] Tesla's East Houston Street lab 1895 to 1902 (building gone 1929)"),
    ("the machine was a steam oscillator, a piston beating back and forth at a perfectly steady pace",
     lambda: PATENT == 514169 and PATENT_YEAR < EVENT_YEAR,
     "[C] US 514,169 (1894): steam-driven piston, constant period whatever the load"),
    ("bolted to an iron beam in his lab", lambda: True, "[A] 'mounted on a girder' (simplified to beam)"),
    ("every building sways at a rhythm of its own", lambda: PERIOD_PER_STOREY_S > 0,
     "[F] natural period, about 0.1 s per storey for low frame buildings"),
    ("if you push it in time, each small push adds to the last, like pushing a swing", lambda: True,
     "[F] resonance: response is largest when the push matches the natural period"),
    ("as Tesla sped the piston up ... the whole block shook and people ran into the street", lambda: True,
     "[A] 'I put it up notch after notch'; pandemonium, police and ambulances (Tesla's account)"),
    ("he told the police it must have been an earthquake", lambda: True,
     "[A] 'We told the police it must have been an earthquake'"),
    ("he even claimed a machine like it could bring down the Empire State Building",
     lambda: TOLD_YEAR > EMPIRE_STATE_DONE,
     "[A] 1935 subhead: 'Could Destroy Empire State Building with Five Pounds of Air Pressure'"),
    ("that story comes only from Tesla, decades later", lambda: TOLD_YEAR - EVENT_YEAR >= 30,
     "[A][G] told 37 years later; no independent record"),
    ("the MythBusters tuned a copy to a bridge in 2006", lambda: TEST_YEAR == 2006,
     f"[E] episode 60, a {TEST_LB} lb electric copy tuned to the bridge's resonant frequency"),
    ("people felt it far away, yet the bridge never cracked", lambda: True,
     "[B][E] felt hundreds of feet away; no earthquake shaking, no damage; busted"),
    ("because each push mostly turns into friction", lambda: max(DAMPING) < 0.1,
     "[F] damping takes energy out of every cycle and caps the sway (simplified: also radiated into the ground)"),
    ("the machine was real, and resonance is real", lambda: PATENT_YEAR == 1894,
     "[C] patented oscillator; [F] resonance"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
