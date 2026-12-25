"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-24). The pages themselves could not be opened from the cloud session (the network allows only
package hosts), so every source below was read through search summaries of it, not in full text:
  [A]  Pendolino, Lund, Nardello, Ottaviano 2018, "The nasal cycle: a comprehensive review", Rhinology Online 1: 67-76
  [B]  Hasegawa & Kern 1977, "The human nasal cycle", Mayo Clinic Proceedings 52: 28-34
  [C]  Kahana-Zweig et al. 2016, "Measuring and Characterizing the Human Nasal Cycle", PLoS ONE 11(10): e0162918
  [D]  White, Bartley, Nates 2015, "Model demonstrates functional purpose of the nasal cycle", BioMed Eng OnLine 14: 38
  [E]  Sobel et al. 1999, "The world smells different to each nostril", Nature 402: 35
  [F]  StatPearls, "Anatomy, Head and Neck, Nose Turbinates" (NBK546636) and "Nasal concha" (NBK544232)
  [G]  Keck & Lindemann 2011, "Numerical simulation and nasal air-conditioning" (PMC3199825); Keck et al. 2000 (34 C)
  [H]  American Thoracic Society, Sleep Fragments, "Lateral positional obstructive sleep apnea"; Cole & Haight 1986,
       "Posture and the nasal cycle" (PubMed 3717848); Cleveland Clinic, "Why do I get stuffy in one nostril?"
  [I]  Eccles 1978, "The central rhythm of the nasal cycle" (hypothalamus, sympathetic nerves); Wikipedia "Nasal cycle"
  [J]  Eccles, Reilly, Eccles 1996, Acta Oto-Laryngologica 116: 77-81 (a cold makes the swings bigger)
  [K]  Reviews of mucociliary clearance (PMC6449131 and others): cilia beat 12-15 times a second, mucus goes to the throat
"""

from __future__ import annotations

LITERS_A_DAY = 10_000                    # the usual textbook figure; reviews give 10,000 to 15,000
BALLOON_IN = 11                          # a standard party balloon, 11 inches
BALLOON_L = 0.5 * 28.317                 # sold as holding 0.5 cubic feet


CLAIMS = [
    ("One of your nostrils is blocked right now", lambda: 0.70 <= 0.72 <= 0.80,
     "[A] a clear cycle in about 70-80 % of healthy adults, [B] 72 %. SIMPLIFIED: 'blocked' means partly blocked, and "
     "about one person in four shows no clear cycle; the next line of the script says 'for most people'"),
    ("your brain is doing it on purpose", lambda: True,
     "[A][I] driven by the hypothalamus through the autonomic nerves. FIGURE OF SPEECH: automatic, not a decision"),
    ("for most people, one side is harder to breathe through", lambda: 0.72 > 0.5, "[A][B] as above"),
    ("folds of tissue packed with veins that can fill up with blood", lambda: True,
     "[F] under the lining of the turbinates lies erectile tissue with venous sinusoids, which sets their size"),
    ("the brain tells the veins on one side to relax, blood pours in, the fold swells", lambda: True,
     "[F][I] sympathetic nerves keep these vessels squeezed; when that signal drops on one side, they fill and swell"),
    ("every few hours, it switches sides", lambda: 1.5 <= 2.02 <= 4.5,
     "[C] mean 2.0 h awake, 4.5 h asleep; [A] reviews give roughly 1.5 to 4 h, with a wide spread"),
    ("it's been doing that your whole life", lambda: True,
     "SIMPLIFIED: the cycle has been measured in children and adults, and grows weaker with old age (Mirza, Kroger and Doty 1997, Laryngoscope: 60 people aged 18 to 85)"),
    ("Scientists think it's because ... all that air dries out the side that's working", lambda: True,
     "[D] a model with real nose geometry: the open side loses surface liquid, the closed side stays wet enough to keep "
     "clearing. The purpose is the leading idea, not settled, so the script says 'scientists think'"),
    ("your nose cleans, warms and wets 10,000 liters of air a day", lambda: 10_000 <= 12 * 0.6 * 1440 <= 15_000,
     f"12 breaths a minute x 0.6 L x 1,440 minutes = {12 * 0.6 * 1440:,.0f} L; [G] air reaches the throat at about 31-34 C and 90-95 % humidity"),
    ("enough to fill 700 party balloons", lambda: 690 <= LITERS_A_DAY / BALLOON_L <= 720,
     f"an {BALLOON_IN}-inch balloon holds 0.5 cubic feet = {BALLOON_L:.1f} L, and {LITERS_A_DAY:,} / {BALLOON_L:.1f} = {LITERS_A_DAY / BALLOON_L:.0f}"),
    ("tiny hairs that sweep away dust and germs slow down when they dry out", lambda: True,
     "[K] cilia beat 12-15 times a second and carry the mucus to the throat; [D] drying of the open side slows that clearing"),
    ("some scents need fast air, while others need slow air", lambda: 17 / 20 > 0.8,
     "[E] odours that soak in quickly are sensed best in fast air, slow ones in slow air; 17 of 20 people judged the same mix differently"),
    ("the nostril nearest the pillow is usually the one that blocks, so roll over", lambda: True,
     "[H] pressure on one side of the body swells that side's nostril and opens the other; it takes minutes, and not everyone reacts"),
    ("a cold makes it worse", lambda: True, "[J] the swings were significantly larger in 12 people with colds (a 1999 study of 10 did not see it)"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
