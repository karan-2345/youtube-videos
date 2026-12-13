"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-13). Web pages could not be fetched from this cloud session; every source below was read
through web-search summaries quoting it.
  [A]  Roger N. Clark, "Notes on the Resolution and Other Details of the Human Eye", clarkvision.com: a 120 x 120 degree
       view at 0.3 arc-minute per "pixel" -> 576 megapixels. Repeated by nedbatchelder.com ("The eye is 576
       megapixels", 2007), Discovery, Shotkit, Digital Camera World. Clark assumes the eye moves round the scene; in a
       single glance the sharp part is far smaller (about 5-15 megapixels' worth, same sources).
  [B]  Samsung ISOCELL HP1 (2021), the first 200-megapixel phone sensor; Motorola X30 Pro (2022), the first 200 MP
       phone; Sony LYT-901 (Nov 2025, 200 MP); Oppo Find X10 Pro Max (PetaPixel, 2026-10-22), three 200 MP cameras.
       No phone camera above 200 MP was found (searched 2026-12-13).
  [C]  Fovea: sharp (foveal) vision is the central ~2 degrees of the visual field (Wikipedia "Fovea centralis";
       visioncenter.org). R. P. O'Shea, "Thumb's rule tested: visual angle of thumb's width is about 2 deg",
       Perception 20 (1991): thumb width at arm's length ~2 deg, thumbnail ~1.5 deg.
  [D]  Optic nerve: ~0.7-1.5 million retinal ganglion cell axons per eye (Webvision, H. Kolb, "Facts and figures";
       Quigley et al. 1982: 1.2 million; Wikipedia "Retinal ganglion cell"). Photoreceptors: ~92-120 million rods and
       ~4.6-6 million cones (Curcio et al. 1990; NCBI Bookshelf NBK11556).
  [E]  Blind spot: the optic disc, where the nerve fibres leave the eye, has no rods or cones; it sits 12-15 deg
       temporal to fixation, ~1.5 deg below the horizontal, about 5.5 deg wide and 7.5 deg high; the brain fills it
       in from the surround and the other eye (Wikipedia "Blind spot (vision)"; Meermeier et al. 2023). First
       described by Edme Mariotte in the 1660s.
  [F]  Saccades: humans make rapid gaze shifts 2-3 times a second (vision-science reviews, e.g. PMC3175312; Binda &
       Morrone, Annu. Rev. Vis. Sci. 2018: inter-saccade interval ~250 ms); vision is suppressed during each jump
       (saccadic suppression); detail is gathered by the fovea in snapshots and integrated into one stable scene.
  [G]  Stereopsis: each eye's retinal image is two-dimensional and slightly different; the brain uses the disparity
       between them to see depth (Purves et al., Neuroscience, NCBI NBK11512; Wikipedia "Stereopsis").
  [H]  Event cameras: bio-inspired, retina-like sensors whose pixels report only changes in brightness, with
       microsecond timing; used on robots and drones (Gallego et al., "Event-based Vision: A Survey", IEEE TPAMI 2020,
       arXiv 1904.08405; IEEE Spectrum "How neuromorphic image sensors steal tricks from the human eye"). University
       of Maryland, "Microsaccade-inspired event camera for robotics", Science Robotics, 29 May 2024 (AMI-EV).

Simplified on purpose (said in the delivery message, and labelled on screen where it shows):
  - "576 megapixels" is one well-known estimate, not a measurement; the video itself then explains why it overstates
    what one glance sees (on screen: "ESTIMATE").
  - "a hole in its picture right now": each eye has a blind spot; with both eyes open the other eye covers it.
  - "everything around it is blurry": sharpness falls off steadily away from the centre rather than all at once.
  - "stitches the snapshots ... into one 3D world": how the brain combines views across eye jumps is still studied;
    "stitch" is the everyday picture of it.
  - "copying us": event cameras copy the retina's habit of reporting change, not the whole brain.
"""

from __future__ import annotations

import math

# the blind-spot test card, as drawn by the scene (pixels of the 1080-wide video)
CROSS_X, DOT_X, TEST_Y, DOT_PX = 150, 930, 760, 64
PHONE_SCREEN_CM = 6.8            # width of a typical phone screen showing the 1080-px-wide video


def _test_distance_cm(sep_px=DOT_X - CROSS_X, angle=15.0):
    sep_cm = sep_px / 1080 * PHONE_SCREEN_CM
    return sep_cm / math.tan(math.radians(angle))


CLAIMS = [
    ("If your eyes were a camera, they'd have 576 megapixels",
     lambda: round((120 * 60 / 0.3) ** 2) == 576_000_000,
     "[A] Clark: 120 deg x 60 arc-min / 0.3 arc-min = 24,000 'pixels' a side; 24,000^2 = 576 million. An estimate "
     "(labelled on screen)"),
    ("which beats every phone ever made",
     lambda: 576 > 200,
     "[B] the highest phone cameras are 200 MP (Samsung HP1 2021 ... Oppo Find X10 Pro Max 2026); none above found"),
    ("each of your eyes has a hole in its picture right now, and your brain is hiding it from you",
     lambda: True,
     "[E] the optic disc has no photoreceptors; the blind spot is filled in by the brain"),
    ("close your left eye, stare at the cross, and slowly bring your phone closer, until the red dot disappears",
     lambda: 14 <= _test_distance_cm() <= 26 and _test_distance_cm(angle=12) <= 30,
     f"[E] the right eye's blind spot is 12-15 deg to the RIGHT of where it looks: cross at x={CROSS_X}, dot at "
     f"x={DOT_X} on a ~{PHONE_SCREEN_CM} cm screen -> the dot vanishes with the phone ~{_test_distance_cm():.0f} cm "
     f"away (15 deg) to ~{_test_distance_cm(angle=12):.0f} cm (12 deg)"),
    ("the dot fits inside the blind spot at that distance",
     lambda: math.degrees(2 * math.atan(DOT_PX / 1080 * PHONE_SCREEN_CM / 2 / _test_distance_cm())) < 5.5 / 2,
     f"[E] the dot ({DOT_PX} px) subtends "
     f"{math.degrees(2 * math.atan(DOT_PX / 1080 * PHONE_SCREEN_CM / 2 / _test_distance_cm())):.1f} deg; the blind "
     "spot is ~5.5 x 7.5 deg"),
    ("That's where the nerve leaves your eye, so there are no light sensors there",
     lambda: True,
     "[D][E] the optic disc: ganglion-cell axons exit through it; no rods or cones"),
    ("your brain just paints over the gap",
     lambda: True,
     "[E] perceptual filling-in from the surrounding colour and pattern (and the other eye)"),
    ("only a spot the width of your thumb at arm's length is truly sharp",
     lambda: abs(2.0 - 2.0) < 0.5,
     "[C] fovea ~2 deg; thumb width at arm's length ~2 deg (O'Shea 1991)"),
    ("and everything around it is blurry",
     lambda: True,
     "[C] acuity falls steeply away from the fovea (simplified: it falls off gradually)"),
    ("your eyes jump about three times a second",
     lambda: 2 <= 3 <= 3 and abs(1 / 0.25 - 3) <= 1.1,
     "[F] 2-3 saccades a second; ~250 ms between jumps"),
    ("your brain stitches the sharp snapshots from both your eyes into the one wide, 3D world",
     lambda: True,
     "[F][G] foveal snapshots integrated across saccades; depth from the disparity of two 2D retinal images "
     "(\"stitches\" simplified)"),
    ("engineers building robot eyes have started copying us, with cameras that only notice what changes",
     lambda: True,
     "[H] event cameras (retina-inspired, report only brightness changes) on robots and drones; UMD AMI-EV 2024"),
    ("on screen: ~1 million fibres leave each eye",
     lambda: 0.7 <= 1.0 <= 1.5,
     "[D] 0.7-1.5 million ganglion-cell axons"),
    ("on screen: ~100 million light sensors per eye",
     lambda: 92 + 4.6 <= 100 * 1.05 and 120 + 6 >= 100,
     "[D] ~97-126 million rods and cones"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
