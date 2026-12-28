"""Source excerpts checked 2026-12-28. All speeds are ideal, with the ring fixed."""
from fractions import Fraction

CUP, RING = 200, 202
LOBES, FIXED = 2, "ring"
TRAVEL = Fraction(CUP - RING, CUP)

# Short verbatim evidence strings, with links to the sections read.
SOURCES = {
    "A": ("Harvard Edge · Body, speaker notes on strain wave gearing",
          "https://github.com/harvard-edge/cs249r_book/blob/077b37d65977b0cb1d9078d753ebc880b5d2c30c/slides/vol4/02_body/02_body.tex",
          "Arm joints often get their high ratio from the device at the left, a strain wave gear, also sold as the Harmonic Drive. An oval part, the wave generator, turns inside a thin toothed cup and presses it against a rigid ring."),
    "B": ("Robot Hardware 03-1 · Harmonic Drive Reducers, structure and transmission error",
          "https://github.com/dokkev/dokkev.github.io/blob/de123fa7f13d53697e723a40d40e807f0e857b86/content/blog/hardware/en/2025-12-04-hardware-03-01.md",
          "precision robot arms / an elliptical cam fitted with a thin bearing / a thin, cup-shaped metal gear with external teeth / a rigid ring gear with internal teeth / the two ends of the ellipse's major axis / the mesh location rotates with the input / shifts in the opposite direction by the tooth difference / Z_{fs}=200 / Z_{cs}=202 / N=100"),
    "C": ("Actuator Kinematics and Gear Math · §3, reduction and deflection",
          "https://github.com/jagathsrujan/3d-printed-actuators/blob/main/docs/actuator_math.md",
          "2-lobe elliptical wave generator, fixed rigid circular spline / flexible output cup flexspline / R = \\frac{Z_f}{Z_c - Z_f}"),
}

def cites(source, *terms):
    return all(s in SOURCES[source][2] for s in terms)

CLAIMS = [
    ("This gear bends to make robots move with incredible precision.",
     lambda: cites("A", "Arm joints", "high ratio", "thin toothed cup") and cites("B", "precision robot arms") and abs(TRAVEL) < 1,
     "[A, B] Reduction allows fine commanded steps. Actual precision also depends on sensing, load, stiffness and control."),
    ("A harmonic drive fits in a robot arm joint.",
     lambda: cites("A", "Arm joints", "Harmonic Drive"), "[A] Strain wave gearing is the general name."),
    ("A thin metal cup has teeth on the outside. The rigid ring stays put.",
     lambda: cites("B", "metal gear with external teeth", "ring gear with internal teeth") and cites("C", "fixed rigid circular spline") and FIXED == "ring",
     "[A–C] One common mounting, with the cup as output."),
    ("A motor turns an oval inside the cup and bends its rim.",
     lambda: cites("A", "wave generator", "turns inside", "presses") and cites("B", "elliptical cam", "bearing"),
     "[A, B] The oval is the wave generator, including a thin bearing."),
    ("Teeth mesh on opposite sides and the two contact zones travel with the oval.",
     lambda: cites("B", "two ends", "mesh location rotates with the input") and cites("C", "2-lobe") and LOBES == 2,
     "[B, C] Each zone spans a group of teeth."),
    ("This cup has 200 teeth and the ring has 202.",
     lambda: cites("B", f"Z_{{fs}}={CUP}", f"Z_{{cs}}={RING}") and RING - CUP == LOBES,
     "[B] A worked example, not a universal tooth count."),
    ("One input turn moves the cup two teeth in the opposite direction.",
     lambda: cites("B", "opposite direction") and TRAVEL * CUP == -2,
     "[B, C] In the rotating frame, 202 ring pitches pass 200 cup pitches per relative cup turn. Net movement is −2 cup pitches (−3.6°) per input turn."),
    ("It takes 100 motor turns for one output turn. A small motor step makes a much smaller joint step.",
     lambda: cites("B", "N=100") and TRAVEL * 100 == -1 and cites("C", "Z_c - Z_f"),
     "[B, C] 200 divided by the two-tooth difference gives 100 to 1 in the ideal fixed-ring arrangement."),
]


def report():
    rows = ["# Harmonic Drive · fact check", "", "| Check | Claim | Evidence |", "|---|---|---|"]
    ok = True
    for claim, test, note in CLAIMS:
        good = bool(test())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    rows += ["", "## Sources read", ""]
    rows += [f"- [{key}] [{name}]({url})" for key, (name, url, _) in SOURCES.items()]
    rows += ["", "## Simplifications", "",
             "The coloured finishes distinguish parts. The bend is enlarged and labelled. Tooth flanks and bearing motion are schematic. "
             "Contact colour and the witness mark are tracking aids. The robot is illustrative. Elastic deflection, friction and controller errors are omitted.",
             "", "**ALL PASS**" if ok and CLAIMS else "**FAIL**"]
    return "\n".join(rows) + "\n", ok and bool(CLAIMS)
