"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-03; the web pages could not be fetched from the cloud session (DNS blocked), so these were
read through search-engine summaries quoting them):
  [A]  C. Shen and J. Li (Harbin Institute of Technology), "Relativistic Lightsail Propulsion Dynamics", arXiv:2606.04052
       (June 2026); covered by phys.org ("The hidden physics complicating interstellar lightsails", June 2026), Universe
       Today, and ScienceDaily ("Interstellar solar sails hit a strange problem at 75% of light speed", 2026). They split
       the light's push into three parts: the incident light, specular (mirror) reflection and diffuse scattering. The
       Doppler redshift weakens all three as the sail speeds up; "a critical velocity beta = 3/4 for the thrust from
       diffuse scattering. When beta < 3/4, diffuse scattering provides acceleration; beyond this point, it transforms
       into drag, although the net radiative force continues to accelerate the spacecraft" (the ground frame);
       relativistic aberration concentrates the scattered light forward. "Perfect specular reflection without any
       diffuse scattering" is the most efficient case. A preprint: radiative forces only (no gas or dust drag, no
       thermal limits); its high-speed results still await independent checks.
  [B]  Breakthrough Starshot (Wikipedia; Scientific American; MIT Technology Review; IEEE Spectrum): a ground laser
       array of up to 100 GW (about a square kilometre of 10 kW lasers) pushes gram-scale probes on metre-scale
       light sails to 20% of light speed, to reach Alpha Centauri (4.37 light-years) in about 20 years.
  [C]  K. Parkin, "The Breakthrough Starshot system model", Acta Astronautica 152 (2018), arXiv:1805.01306: laser
       wavelength 1.06 um (infrared, ytterbium fibre amplifiers), a sail about 4 m across accelerated for about 10
       minutes to 0.2 c; the architecture can ultimately scale to probes faster than 0.9 c.
  [D]  Special relativity (any textbook; Wikipedia "Relativistic Doppler effect", "Relativistic aberration"): light
       from a source you are flying away from arrives with its wavelength stretched by sqrt((1+b)/(1-b)); light sent
       out at angle th' in a moving body's own frame is seen at cos th = (cos th' + b) / (1 + b cos th') from the
       ground (swept toward the direction of motion, the "headlight" effect). The force of a laser on a perfect mirror
       flying away from it at speed b (in units of c) is (2P/c)(1-b)/(1+b) (e.g. Kipping 2017, AJ 153, 277; the
       light-sail overview arXiv:1403.6273).

Simplified (say so in the delivery):
  - "they start pulling it back": only the diffusely scattered part of the light turns into a drag above 0.75 c, and
    only in the ground (Earth) frame's accounting; the mirror part keeps pushing, so the net push stays forward [A].
    The drag is small: drawn much bigger than life on screen, and labelled.
  - The exact crossover depends on how the surface scatters: the paper's model gives 3/4 (checked below for a
    scattering law ~ cos^2); a plain Lambertian (matte) surface would cross over at 2/3 instead.
  - Starshot aims at 20% of light speed; 75% is a future, faster sail (Parkin: the design scales past 0.9 c) [C].
  - The real laser is infrared (1.06 um); the beam is drawn in visible colours, and its colour shift is exaggerated
    so it stays visible (labelled on screen).
  - "like a ball tossed sideways from a speeding train": an everyday picture of the same sweep (velocity addition);
    for light the speed stays c and only the direction tilts.
"""

from __future__ import annotations

import math

LASER_GW = 100             # [B]
SAIL_MASS_G = 1.0          # [B] "gram-scale"
SAIL_D_M = 4.1             # [C]
CRUISE = 0.20              # [B][C] fraction of c
ALPHA_CEN_LY = 4.37        # [B] (Alpha Centauri A and B; Proxima, the system's third star, is 4.24 ly)
ANNOUNCED = 2016           # [B] announced 12 April 2016 (Yuri Milner and Stephen Hawking)
LAMBDA_UM = 1.06           # [C]
B_CRIT_PAPER = 0.75        # [A]
B = 0.75                   # the hook's speed


def doppler_stretch(b: float) -> float:
    """Wavelength stretch of light from a source the sail flies away from [D]."""
    return math.sqrt((1 + b) / (1 - b))


def mirror_push(b: float) -> float:
    """Push on a perfect mirror, relative to the push at rest [D]."""
    return (1 - b) / (1 + b)


def seen_from_ground(th_deg: float, b: float) -> float:
    """Direction (degrees from the direction of motion) on the ground of light sent at th_deg in the sail's frame."""
    c = math.cos(math.radians(th_deg))
    return math.degrees(math.acos((c + b) / (1 + b * c)))


def scattered_momentum(b: float, n: int, steps: int = 20000) -> float:
    """Ground-frame forward momentum carried off by light scattered backward off the sail, per unit scattered energy
    in the sail's frame, for a scattering law ~ cos^n(angle from the sail's normal). Each photon sent at th' (sail
    frame) carries forward momentum gamma (cos th' + b) on the ground; the gamma cancels against time dilation when
    counted per ground second. Positive = the light leaves heading forward = its recoil drags the sail back."""
    num = den = 0.0
    for i in range(steps):
        mu = (i + 0.5) / steps                 # mu = -cos th' (sent backward)
        w = mu ** n                            # power per solid angle (dOmega ~ dmu)
        num += w * (b - mu)
        den += w
    return num / den


def crossover(n: int) -> float:
    lo, hi = 0.0, 0.999
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if scattered_momentum(mid, n) < 0 else (lo, mid)
    return (lo + hi) / 2


def ground_force(b: float, spec: float, diff: float, absorb: float, n: int = 2) -> dict:
    """Ground-frame force per unit laser power (units of P/c) on a sail moving away at b: the incident light, the
    mirror reflection, the diffuse scattering (law cos^n) and the absorbed light re-emitted as heat (isotropic)."""
    dop = (1 - b) / (1 + b)                    # received power in the sail frame per emitted power
    parts = {
        "incident": (1 - b) * (spec + diff + absorb),
        "mirror": spec * (1 - b) * dop,
        "diffuse": -diff * dop * scattered_momentum(b, n),
        "heat": -absorb * dop * b,
    }
    parts["net"] = sum(parts.values())
    return parts


def _model_sail(b):            # a good but imperfect sail: 90% mirror, 9.9% scattered, 0.1% absorbed
    return ground_force(b, 0.90, 0.099, 0.001)


CLAIMS = [
    ("Lasers are supposed to push this sail to the stars", lambda: LASER_GW == 100 and CRUISE == 0.2,
     "[B] Breakthrough Starshot: a 100 GW ground laser array pushing a light sail to 20% of light speed"),
    ("At 75% light speed, they start pulling it back",
     lambda: B_CRIT_PAPER == 0.75 and abs(crossover(2) - 0.75) < 1e-3 and _model_sail(0.8)["diffuse"] < 0 < _model_sail(0.7)["diffuse"],
     f"[A] the scattered part of the light becomes a drag above beta = 3/4 (ground frame); reproduced here for a "
     f"cos^2 scattering law: crossover {crossover(2):.3f} (a Lambertian surface: {crossover(1):.3f}). Simplified: "
     f"only the scattered part, the net push stays forward"),
    ("Breakthrough Starshot wants to beam a hundred gigawatts of laser light", lambda: LASER_GW == 100,
     "[B] up to 100 GW, about a square kilometre of 10 kW lasers"),
    ("at a sail that weighs about a gram", lambda: 0.5 <= SAIL_MASS_G <= 2,
     f"[B] gram-scale probe and sail; [C] sail about {SAIL_D_M} m across"),
    ("to reach the nearest star in about twenty years", lambda: 18 <= ALPHA_CEN_LY / CRUISE <= 23,
     f"[B] Alpha Centauri {ALPHA_CEN_LY} ly at {CRUISE:.0%} of c: {ALPHA_CEN_LY / CRUISE:.1f} years of flight"),
    ("the faster the sail flies away, the more each wave of light gets stretched, redder and weaker",
     lambda: doppler_stretch(0.2) < doppler_stretch(0.5) < doppler_stretch(B),
     f"[D] stretch {doppler_stretch(0.2):.2f}x at 20%, {doppler_stretch(0.5):.2f}x at 50%, {doppler_stretch(B):.2f}x at "
     f"75% (on screen: WAVES 2.6x LONGER)"),
    ("so at 75% light speed the same lasers push seven times more gently", lambda: abs(1 / mirror_push(B) - 7) < 1e-9,
     f"[D] perfect mirror: push x (1-b)/(1+b) = 1/{1 / mirror_push(B):.0f} at b = 0.75"),
    ("no sail is a perfect mirror, so a little light gets scattered off it in every direction", lambda: True,
     "[A] the push splits into incident light, mirror reflection and diffuse scattering; [B] Starshot's sail must "
     "absorb under 1 part in 100,000, and every real film scatters a little"),
    ("and that scattered light helps push it too", lambda: _model_sail(0.0)["diffuse"] > 0 and _model_sail(0.5)["diffuse"] > 0,
     "[A] below 3/4 c diffuse scattering adds to the push"),
    ("near light speed, the scattered light gets swept forward",
     lambda: seen_from_ground(90, B) < 45 and seen_from_ground(120, B) < 90,
     f"[D] aberration: light sent sideways (90 deg) off the sail is seen from Earth {seen_from_ground(90, B):.0f} deg "
     f"from straight ahead at 75%; light sent 120 deg back, at {seen_from_ground(120, B):.0f} deg"),
    ("like a ball tossed sideways from a speeding train", lambda: True,
     "analogy: a ball thrown sideways from a moving train moves forward over the ground (velocity addition)"),
    ("so above 75% it leaves heading forward, and that gives the sail a small kick backward",
     lambda: scattered_momentum(0.8, 2) > 0 > scattered_momentum(0.7, 2) and
     abs(_model_sail(0.9)["diffuse"]) < 0.05 * _model_sail(0.9)["net"],
     f"[A] ground frame; small: for a 90% mirror sail at 0.9 c the drag is "
     f"{abs(_model_sail(0.9)['diffuse']) / _model_sail(0.9)['net']:.1%} of the net push (arrows on screen not to scale)"),
    ("So the sail still speeds up, because the mirror part keeps winning",
     lambda: all(_model_sail(b / 100)["net"] > 0 for b in range(0, 100)),
     f"[A] the net radiative force keeps accelerating the sail; model sail net push at 0.75 c: "
     f"{_model_sail(0.75)['net']:.3f} P/c vs {_model_sail(0.0)['net']:.3f} P/c at rest"),
    ("the same beam is now pushing and pulling at once, and the light is fighting itself",
     lambda: _model_sail(0.9)["diffuse"] < 0 < _model_sail(0.9)["incident"], "[A] push from the incident and mirrored light, drag from the scattered light"),
    ("That's why the best sail would be a perfect mirror", lambda: True,
     "[A] perfect specular reflection without diffuse scattering is the most efficient case"),
    ("(on screen) the real laser is infrared; colours not to scale", lambda: LAMBDA_UM > 0.75,
     f"[C] {LAMBDA_UM} um (visible light ends near 0.75 um); at 75% the sail would see it at "
     f"{LAMBDA_UM * doppler_stretch(B):.1f} um"),
    ("(on screen) Breakthrough Starshot: a real plan, announced in 2016", lambda: ANNOUNCED == 2016, "[B] announced 12 April 2016"),
    ("(on screen) Alpha Centauri, the nearest star system, 4.37 light-years", lambda: ALPHA_CEN_LY == 4.37,
     "[B] Alpha Centauri A and B at 4.37 ly; its third star, Proxima, at 4.24 ly, is the nearest single star"),
    ("(on screen) a sail about 4 metres across, about 1 gram", lambda: 3.5 <= SAIL_D_M <= 4.5 and 0.5 <= SAIL_MASS_G <= 2, "[B], [C]"),
    ("(on screen) 75% is beyond Starshot's 20%", lambda: B > CRUISE,
     "[C] Parkin: the architecture can ultimately scale past 0.9 c"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
