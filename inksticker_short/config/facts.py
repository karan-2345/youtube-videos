"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-26). The pages themselves could not be opened from the cloud session (the network allows only
package hosts), so every source below was read through search summaries of it, not in full text:
  [A]  E Ink, "Technology: what is e-paper" and "Benefits" (eink.com): microcapsules "about the diameter of a human hair", "positively
       charged white particles and negatively charged black particles suspended in a clear fluid"; "an image on an E Ink screen will be
       retained even when all power sources are removed"; displays "reflect the ambient light in a room, exactly like printed paper"
  [B]  US patent 7,170,670 (E Ink, R. M. Webber, 2007), "Electrophoretic medium and display with improved image stability": a high
       molecular weight polymer such as polyisobutylene, dissolved in the fluid but not absorbed onto the particles, is believed to cause
       a weak flocculation of the pigments, "depletion flocculation"; it lengthens the time a written image persists. Also US 7,679,814
  [C]  Toppan Printing with E Ink: a battery-less RFID/NFC tag with an e-paper display, rewritten from a smartphone or a reader with the
       energy of their radio field alone, more than 100,000 times (everythingRF, eeNews Europe)
  [D]  Faubel / IDCRAFT battery-free NFC e-paper logistics labels for reusable containers; Advantech and Waveshare NFC-powered e-paper
       (refreshed by an NFC smartphone; a 2.9 inch one takes about 2 s plus the transfer)
  [E]  Dementyev, Gummeson, Thrasher, Parks, Ganesan, Smith, Sample, "Wirelessly Powered Bistable Display Tags", UbiComp 2013, and
       NFC-WISP (2015): an NFC phone powers and rewrites a 2.7 inch e-paper tag
  [F]  NFC physical layer (ISO/IEC 14443 type A, ECMA-340; TI and NXP reader datasheets): 13.56 MHz inductive coupling; the reader sends by
       switching the field's amplitude (100 % ASK, modified Miller code) at 106 kbit/s
  [G]  Waveshare 2.13 inch e-paper specification: supply 3 V, pixel voltages of +15 V and -15 V made by a booster on the driver chip
  [H]  Capsule patents (US 7,576,903 and others): capsules of about 50 micrometres, preferred range 10 to 150; particles 0.1 to 10 micrometres
"""

from __future__ import annotations

FIELD_HZ = 13.56e6                         # [F]
CAPSULE_UM, HAIR_UM = 50.0, (17.0, 180.0)  # [H]; the usual range quoted for human hair, typically about 70
HARVEST_W, PHONE_SCREEN_W = 0.05, 0.5      # tens of milliwatts at best through NFC [E]; a phone screen at ordinary brightness takes most of a watt
BITS = 320 * 416                           # the picture in this film, one bit a pixel
SECONDS = BITS / 106e3                     # [F] at the slowest NFC rate, without overhead

CLAIMS = [
    ("touch a blank sticker with a phone and a picture appears, and when the phone leaves, the picture stays, with no battery inside", lambda: True,
     "[C][D][E] battery-free NFC e-paper tags on sale and in research; [A] the image stays when all power is removed. SIMPLIFIED: the phone must have NFC and an app that writes to the tag, "
     f"and real tags need a few seconds near the phone (sending this picture alone takes at least {SECONDS:.1f} s); the film shows it in about two"),
    ("a coil of copper hides under the edge as an antenna", lambda: True, "[E][F] an NFC tag's antenna is a flat loop of a few turns, usually round the edge, copper or aluminium"),
    ("the phone makes a magnetic field that flips millions of times a second", lambda: FIELD_HZ > 2e6, f"[F] {FIELD_HZ / 1e6} MHz: {FIELD_HZ / 1e6} million full cycles a second. Slowed down on screen, and labelled"),
    ("the field pushes electrons through the copper", lambda: True, "[F] induction: the changing field drives an alternating current in the coil. The electrons only slosh to and fro (and far less than drawn); the chip rectifies it"),
    ("it wakes a tiny chip", lambda: True, "[E][F] a passive tag's chip runs on the rectified current. [G] on it, or beside it, a booster makes the +15 V and -15 V that move the ink. SIMPLIFIED: one chip stands for two (radio and display driver)"),
    ("the picture arrives on the same field, because the phone makes it flicker in code", lambda: True, "[F] amplitude-shift keying: short pauses in the field spell the bits. The code on screen is slowed down and shortened"),
    ("that is far too little power for a glowing screen", lambda: HARVEST_W < PHONE_SCREEN_W / 5, f"about {HARVEST_W * 1e3:.0f} mW at the very best, against at least {PHONE_SCREEN_W * 1e3:.0f} mW for a phone's screen"),
    ("the sticker just reflects the light around it, like paper", lambda: True, "[A] in E Ink's own words"),
    ("its clear skin covers capsules as wide as a hair", lambda: HAIR_UM[0] <= CAPSULE_UM <= HAIR_UM[1], f"[A] 'about the diameter of a human hair'; [H] about {CAPSULE_UM:.0f} micrometres; hair is {HAIR_UM[0]:.0f} to {HAIR_UM[1]:.0f}"),
    ("positive white particles and negative black ones float in oil", lambda: True,
     "[A] 'positively charged white particles and negatively charged black particles suspended in a clear fluid' (a hydrocarbon oil, [H]). OTHER WAY ROUND in some products: E Ink's Carta page gives white negative, black positive. "
     "The particles are drawn far bigger and fewer than they are"),
    ("a negative electrode below pulls the white down and pushes the black up", lambda: (+1) * (-1) < 0 and (-1) * (-1) > 0, "opposite charges attract, like charges repel; with [A]'s charges, a negative back electrode shows black"),
    ("pixel by pixel, that draws the picture", lambda: True, "[G] one electrode a pixel. The picture is one bit a pixel, dithered, as on real tags [D]"),
    ("the particles don't drift apart because the oil hides long polymer chains that can't fit between them and press them together from outside", lambda: True,
     "[B] depletion flocculation: where two particles nearly touch, the coiled chains don't fit in the gap, so the crowd outside pushes the pair together. The patent says 'believed to', and it is one of several ways to do it; "
     "thick oil, particles sticking to each other and to the wall help too. SIMPLIFIED: the film names only the chains"),
    ("until a new field pulls them away", lambda: True, "[B] the flocculation is weak, so the next writing field breaks it"),
    ("black and white both stay where they are, like a light switch; bistability", lambda: True, "[A] 'All E Ink displays are bi-stable'"),
    ("only a change costs energy", lambda: True, "[A] 'they only consume power while the display is being updated'"),
    ("one label can show a new price, a new product or nothing at all", lambda: 100_000 > 1000, "[C] more than 100,000 rewrites; [D] reusable container labels"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
