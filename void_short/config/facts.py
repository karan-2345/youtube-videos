"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-13; web pages could not be fetched from the cloud session, so these were read through
search-engine summaries quoting them, the Nature paper through its arXiv and CERN-hosted copies' summaries):
  [A]  K. Morishima et al., "Discovery of a big void in Khufu's Pyramid by observation of cosmic-ray muons", Nature
       552, 386-390 (published 2 November 2017), arXiv:1711.01576: a void "above the Grand Gallery", with "a
       cross-section similar to the Grand Gallery and a minimum length of 30 m"; "the first major inner structure
       found in the Great Pyramid since the 19th century". First observed with nuclear emulsion films installed in
       the Queen's chamber (Nagoya University; observation launched December 2015, films replaced periodically, each
       usable for 2-3 months at the chamber's 25 C), then confirmed with scintillator hodoscopes (KEK, also in the
       Queen's chamber) and gas detectors outside the pyramid (CEA): three detector technologies, three teams.
  [B]  Japan Government, "Highlighting Japan", February 2018 ("Exploring the pyramids with muons"): the emulsion films
       covered up to 8 m2 of the Queen's Chamber floor; one analysis used about 11 million recorded muons.
  [C]  S. Procureur et al., "Precise characterization of a corridor-shaped structure in Khufu's Pyramid by
       observation of cosmic-ray muons", Nature Communications 14, 1144 (2 March 2023); Archaeology magazine and
       National Geographic, March 2023: the North Face Corridor, about 9 m long and 2 m wide, behind the chevron
       blocks a few metres above the entrance; muon imaging located it to within centimetres, and a 5 mm endoscope
       was pushed through a joint between the chevron stones to film it (footage released 2 March 2023).
  [D]  Muons: PDG review of cosmic rays and HyperPhysics, "Atmospheric muons": made when cosmic rays (fast atomic
       nuclei, mostly protons, from space) hit the upper atmosphere, about 15 km up; at sea level about 1 muon per cm2
       per minute (a rule of thumb; it varies with altitude, latitude and the Sun). Big Think ("Starts With A Bang")
       and MIT OCW 8.20: "about one muon travels through your hand every second" (Geneseo's outreach pages say two or
       three for a flat, horizontal hand). Stone absorbs muons in proportion to the amount of material crossed; air
       barely does (NOVA / PBS, 2017: lower-density regions show a higher-than-expected muon flux).
  [E]  Arab News, "Egyptian team begins new phase of research into hidden void in Great Pyramid" (late November 2026);
       Daily Galaxy (April 2026): ScanPyramids with Cairo University and TU Munich measuring by sound from the outside,
       "no excavation, no removal of stones"; "no physical access to the Big Void has been made".
  [F]  The Great Pyramid (Khufu), c. 2560 BC (Smarthistory c. 2551-2528 BC); Grand Gallery about 47 m long, 8.6 m
       high, 2 m wide (PBS NOVA: 154 ft long, 29 ft high, 7 ft wide). Pencil: about 7 mm across (a standard
       hexagonal pencil).
  [G]  For the description only: L. Alvarez et al., "Search for Hidden Chambers in the Pyramids", Science 167, 832
       (1970): spark chambers under Khafre's pyramid, 19% surveyed, no hidden chamber found.

Simplified (say so in the delivery):
  - "a huge empty space": its shape, exact size and purpose are unknown (one space or two; flat or sloping); only that
    it is at least 30 m long with a cross-section like the Grand Gallery's.
  - "no one alive has ever seen": nobody has been inside or filmed it; it has only been detected.
  - "particles that fall from the sky": muons are made in the air by cosmic rays from space, not in space itself.
  - "about one passes through your hand every second": a rule of thumb (one to three, depending on how you hold it).
  - "special film": nuclear emulsion film, a photographic film made for particle tracks.
  - "too many tracks got through": more muons than solid stone would allow came from that direction.
  - "right where the muons said": the muon images placed it; radar and ultrasound found the joint for the camera.
  - The cut-away pyramid is a simplified model (passages and chambers placed after the published plans, not to the
    centimetre); the void is drawn as a box the shape of the Grand Gallery with a question mark, since its real shape
    is unknown. The muon tracks are drawn far fewer and far slower than real ones.
  - Drawn for clarity, not to scale: in the "stone stops some" shot far more muons stop in the stone than really do
    (most go through tens of metres of rock); the cosmic-ray shower is drawn wider and simpler than a real one; the
    fans of lines from the three detectors are schematic, and the detectors' places are approximate; the hand is a
    generic hand. The month counter stops at 3 (one set of films; sets were replaced over about two years).
"""

from __future__ import annotations

VOID_MIN_LEN_M = 30            # [A]
YEAR_FILM = 2015               # [A] films installed December 2015
YEAR_ANNOUNCE = 2017           # [A]
YEAR_CAMERA = 2023             # [C]
TEAMS = ("Nagoya (emulsion film)", "KEK (scintillators)", "CEA (gas detectors)")   # [A]
FILM_MONTHS_EACH = (2, 3)      # [A]
TRACKS_ONE_ANALYSIS = 11e6     # [B]
FLUX_PER_CM2_MIN = 1.0         # [D]
HAND_CM2 = 9 * 9               # a palm, about 9 cm x 9 cm
CORRIDOR = {"len_m": 9, "wid_m": 2}   # [C]
ENDOSCOPE_MM, PENCIL_MM = 5, 7        # [C], [F]
GALLERY = {"len_m": 47, "h_m": 8.6, "w_m": 2.06}   # [F]
BUILT_BC = 2560                # [F]
NOW = 2026
ALT_KM = 15                    # [D]


CLAIMS = [
    ("There's a huge empty space inside the Great Pyramid", lambda: VOID_MIN_LEN_M >= 30 and GALLERY["h_m"] > 8,
     f"[A] at least {VOID_MIN_LEN_M} m long, cross-section like the Grand Gallery (~{GALLERY['h_m']} m high)"),
    ("that no one alive has ever seen", lambda: True,
     "[E] 'no physical access to the Big Void has been made'; it has only been detected"),
    ("we only know it's there because of tiny particles", lambda: len(TEAMS) == 3,
     "[A] found and confirmed only by muon detectors (3 teams); the 2026 sound survey has published nothing yet [E]"),
    ("that fall from the sky and pass straight through solid rock", lambda: True,
     "[D] cosmic-ray muons rain down from the atmosphere and cross tens to hundreds of metres of rock"),
    ("They're called muons, and they're made when rays from deep space hit the air high above us",
     lambda: 10 <= ALT_KM <= 20, f"[D] cosmic rays (mostly protons) hit the upper atmosphere, ~{ALT_KM} km up"),
    ("about one passes through your hand every second", lambda: 0.5 <= FLUX_PER_CM2_MIN * HAND_CM2 / 60 <= 3,
     f"[D] 1 per cm2 per minute x a {HAND_CM2} cm2 palm = {FLUX_PER_CM2_MIN * HAND_CM2 / 60:.1f} per second"),
    ("Stone stops some of them on the way down, but empty space doesn't", lambda: True,
     "[D] absorption grows with the material crossed; a void lets more through (an excess of muons)"),
    ("so counting the ones that get through shows what's hidden inside, like an X-ray", lambda: True,
     "[A] muon radiography: the density map from the count in every direction"),
    ("So in 2015 scientists laid special film on the floor of the Queen's Chamber", lambda: YEAR_FILM == 2015,
     "[A] nuclear emulsion films installed in the Queen's chamber, December 2015; [B] up to 8 m2 of its floor"),
    ("and for months, millions of muons left tiny tracks in it",
     lambda: FILM_MONTHS_EACH[1] >= 2 and TRACKS_ONE_ANALYSIS >= 2e6,
     f"[A] 2-3 months per set of films, replaced over about two years; [B] ~{TRACKS_ONE_ANALYSIS / 1e6:.0f} million tracks"),
    ("And above the Grand Gallery too many tracks got through", lambda: True,
     "[A] an excess of muons from a region above the Grand Gallery"),
    ("so two more teams checked with different detectors", lambda: len(TEAMS) - 1 == 2,
     "[A] KEK scintillator hodoscopes and CEA gas detectors confirmed the Nagoya films"),
    ("and in 2017 they announced a hidden space at least thirty metres long",
     lambda: YEAR_ANNOUNCE == 2017 and VOID_MIN_LEN_M == 30, "[A] Nature, 2 November 2017: 'a minimum length of 30 m'"),
    ("The same trick found a smaller corridor too", lambda: CORRIDOR["len_m"] < VOID_MIN_LEN_M,
     f"[C] the North Face Corridor, ~{CORRIDOR['len_m']} m x {CORRIDOR['wid_m']} m, found and measured with muons"),
    ("so in 2023 they slid a camera thinner than a pencil between the stones",
     lambda: YEAR_CAMERA == 2023 and ENDOSCOPE_MM < PENCIL_MM,
     f"[C] a {ENDOSCOPE_MM} mm endoscope through a joint between the chevron stones; a pencil is ~{PENCIL_MM} mm"),
    ("and there it was, right where the muons said", lambda: True,
     "[C] muon imaging had placed it to within centimetres (radar and ultrasound found the joint)"),
    ("But nobody has found a safe way into the big one yet", lambda: NOW == 2026,
     "[E] November 2026: still surveyed from outside by sound, 'no excavation, no removal of stones'"),
    ("so its only visitors are the muons, falling through the dark, and through you", lambda: True,
     "[D] muons fall everywhere, through the pyramid and through people, all the time"),
    ("(on screen) KHUFU, ~2560 BC; 4,500 YEARS", lambda: 4400 <= NOW + BUILT_BC <= 4650,
     f"[F] built c. {BUILT_BC} BC: {NOW + BUILT_BC} years ago"),
    ("(on screen) GRAND GALLERY 47 m", lambda: 46 <= GALLERY["len_m"] <= 48, "[F] PBS NOVA: 154 ft"),
    ("(on screen) ~1 PER SECOND", lambda: round(FLUX_PER_CM2_MIN * HAND_CM2 / 60) == 1, "[D] as above"),
    ("(on screen) 3 TEAMS, 3 DETECTORS", lambda: len(TEAMS) == 3, "[A] " + ", ".join(TEAMS)),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
