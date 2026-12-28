"""
kit/new_short.py -- start a new Short from the best current pipeline.

    python3 kit/new_short.py <name>_short [--from taj_short] [--scene Name]

Copies the shared machinery (runtime with bloom and motion blur, capture, TTS, word alignment, assemble, cover, contact
sheets, fonts, .gitignore, and the caption and title layer of inksticker_short) and writes clean starting points for what every
Short writes itself: the script, how the captions are set, the facts, the anchors, the scene, the sound and the music. Then follow .claude/skills/new-short/SKILL.md.
"""

from __future__ import annotations

import argparse
import re
import shutil
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
SHARED = ["build.py", "config/__init__.py", "config/style.py", "tools/__init__.py", "tools/tts.py", "tools/align.py",
          "tools/assemble.py", "tools/capture.js", "tools/render.sh", "tools/render_shots.py", "tools/scan.py", "tools/pops.py", "tools/glint.py", "tools/patch_frames.py", "tools/cover.py", "tools/sheet.py", "tools/quickview.py", "tools/framesheet.py", "tools/look.py", "tools/look.sh", "tools/mids.py", "tools/verify.py", "tools/music.py", "tools/sfx.py",
          "tools/director.py", "tools/shots.sh", "tools/errs.sh", "tools/mixcheck.py", "tools/flash.py", "tools/typelayer.py", "tools/refs.py",
          "scenes/web/runtime.js", "scenes/web/player.html", "scenes/web/overlay.css", "scenes/web/package.json",
          "scenes/web/package-lock.json", "scenes/3d/lib/common.js", "scenes/3d/lib/type.js"]
# the best version of a shared file, where one Short improved it (everything else comes from --from):
#   assemble.py  vortextube_short   more bits for the last frames, or the picture snaps sharp at the loop; on top of inksticker_short's: the master is made from the wrapped loop and the limiter's delay is cut off (no click at the seam); on top of valve_short's: crf 18, or two passes aimed at 92 MB when that is too big (GitHub's limit is 100 MB)
#   runtime.js   ram_short          `shaderErrors()` in every scene (stills print it), and inca_short's look.umber (yellow towards brown) and
#                                   stage timing (window.PROF), on top of nostril_short's `post.jitter` (blur samples also smooth edges: ss 1.25 looks like ss 2) and `post.shadowOnce`,
#                                   on top of jellyfish_short's `post.dofTaps`, seedvault_short's ambient occlusion
#                                   (look.ao) and async update(t), taj_short's stencil buffer,
#                                   gecko_short's cross-dissolve and depth of field, and tacoma_short's sepia grade
#   scan.py      seedvault_short    looks at every rendered frame for black or frozen frames, pops and the loop seam
#   pops.py      quiet_short        the finer scan: lists every small thing that jumps in a single frame (one object, a stutter)
#   render.sh    taj_short          the full render as a queue of short ranges (balanced, restartable chunk by chunk)
#   capture.js   ram_short          prints shader errors after every stills run; `cost`: seconds a frame in every shot, before the full render; serves .webp too, on top of STILLS=<dir> and PFX=<prefix> for side-by-side stills runs
#   quickview.py inksticker_short   (ram_short's; makes its own folder) a fast whole-film preview in 4 processes; framesheet.py lays its frames out while it still renders;
#                                   look.sh: stills at any times in 4 processes on one sheet with the caption band; look.py: stills side by side
#   look.sh, mids.py  magnetgear_short  neighbouring times share a worker (half the time), a time limit instead of a hang, failures reported;
#                                   mids.py prints times inside every shot for it
#   glint.py, patch_frames.py  vortextube_short  thin lines that exist for one frame only, and single frames rendered again into a finished piece
#   verify.py    magnetgear_short   one check of the finished files (frames, loudness, captions, loop, sizes)
#   style.py, export.py, capture.js, runtime.js, overlay.css, typelayer.py, lib/type.js, fonts   inksticker_short (its version 2)
#                                   captions and titles as moving type without boxes (Barlow): config/captions.py sets the groups, export.py gives them the
#                                   measured word times, type.js draws them, `type=none` / `type=only` render picture and lettering apart, typelayer.py makes the
#                                   transparent layers and assemble.py lays them over the picture; runtime.js also has a neutral tone map that keeps colours true.
#                                   These belong together: point all of them at one Short
#   tts.py, director.py  valve_short (from lightbulb_short)  af_heart directed word by word from config/direction.py; exact word times (align.py is no longer needed)
#   render_shots.py  valve_short (from lightbulb_short)  the full render shot by shot (redo / skip / only a shot): ss 1.25 with jitter, and FINE for shots with thin lines; shots.sh (stills in 4 browsers on one sheet), errs.sh (shaders
#                                   and anchors in every shot), mixcheck.py (levels in every shot), faces.sh (close-ups of the face), flash.py (flash safety)
# When a new Short improves a shared file, point its entry here at that Short.
INK = "inksticker_short"
BEST = {"tools/assemble.py": "vortextube_short", "tools/glint.py": "vortextube_short", "tools/patch_frames.py": "vortextube_short", "scenes/web/overlay.css": INK, "scenes/web/runtime.js": INK, "scenes/3d/lib/common.js": INK, "scenes/3d/lib/type.js": INK, "tools/typelayer.py": INK, "tools/refs.py": INK, "config/style.py": INK, "tools/export.py": INK, "tools/verify.py": INK, "tools/render.sh": "taj_short", "tools/render_shots.py": INK, "tools/tts.py": "valve_short", "tools/director.py": "valve_short", "tools/shots.sh": "valve_short", "tools/errs.sh": "valve_short",
        "tools/mixcheck.py": "valve_short", "tools/flash.py": INK, "tools/scan.py": "seedvault_short", "tools/pops.py": "quiet_short",
        "tools/capture.js": INK, "tools/quickview.py": "inksticker_short", "tools/framesheet.py": "ram_short", "tools/look.sh": INK, "tools/look.py": "jellyfish_short", "tools/mids.py": "magnetgear_short", "tools/cover.py": INK, "assets/fonts": INK}

NARRATION = '''"""
config/narration.py -- the script, one entry per beat (a paragraph). Captions show this text verbatim.

House rules: the hook lands in the first sentence and carries the whole promise; sentences flow on conjunctions and
prepositions (And, Because, Then, So, But, When); no fragments or mic-drop kickers; no maths to follow; the last line
loops back into the hook. 185-210 words for 60-70 s.
"""

BEATS = [
    ("hook", "TODO: the hook, word for word if the user gave one."),
    ("end", "TODO: the last line, which flows back into the hook."),
]
'''

CAPTIONS = '''"""
config/captions.py -- how the narration is set on screen: short groups of 2 to 5 words, at most two lines ( | ), written by hand so that a phrase is never torn.
The words are the script's own, in order (tools/export.py checks it); the marks only say how a word is set and how it moves:
  *word*      a word that matters: larger, and it keeps its colour once it has been spoken
  WORD        capitals only where the script leans on the word
  word{fx}    its own movement, always the thing the word means: drop, rise, apart, press, step, flicker, wake, stay, fade, pop
  *word*{pos} / {neg}   the colour of positive (vermilion) or negative (sky blue) charge
A line may start with  @y=1400  (centre of the group) or  @tone=light  (type over a pale picture) or  @tone=orange  (over warm colours).
"""

CAPTIONS = {
    "hook": """
        TODO: the *hook,* | word for word
        if the user | gave one.
    """,
    "end": """
        TODO: the last line,
        which flows back | into the hook.
    """,
}
'''

DIRECTION = '''"""
config/direction.py -- how the script is performed. Each beat is a list of phrases that together are the beat's text, word for word:

    ("words of the phrase", {rate, pitch, range, loud, pause})
        rate   pace (1 = Kokoro's own at style.VOICE_SPEED; 0.9 slower)      pitch  the whole phrase up or down, in semitones
        range  how far the melody swings (1 = its own)                      loud   energy (+0.5 is about +4 dB)
        pause  extra silence after the phrase, in seconds
    marks inside the words:   *word*  strong stress (higher, longer, louder)      _word_  light stress
                              ~word~  dark stress (lower, longer, louder)         ^word^  the voice rises on it and stays open
"""

# a beat that is not listed is read as Kokoro reads it by itself
DIRECTION = {
    # "hook": [("TODO the first _phrase_", dict(rate=0.95, range=1.25)), ("and the *next,*", dict(rate=1.0, pitch=0.3, pause=0.05))],
}
'''

FACTS = '''"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked YYYY-MM-DD):
  [A]  ...
"""

from __future__ import annotations

CLAIMS = [
    # ("the claim as said", lambda: <check>, "[A]: the quote or the arithmetic"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\\n\\n| | Claim | Source / check |\\n|---|---|---|\\n" + "\\n".join(rows) + "\\n"
    return text, ok and bool(CLAIMS)
'''

SCENE = '''// scenes/3d/{scene}.js -- the Short's one continuous scene. setup(ctx) -> {{ scene, camera, update(t), post, look }}
import * as THREE from 'three';
import {{ buildType }} from './lib/type.js';

export async function setup({{ renderer, data, overlay: ov }}) {{
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => {{ const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }};      // a shot's start and end
  const shotAt = (t) => {{ let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; }};
  const Q = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.01, 300);
  const type = buildType({{ ov, data, A, st, en, D }});                         // captions (config/captions.py) and titles
  // TODO: build the world; everything is a pure function of t (deterministic capture)
  function update(t, {{ frameT = t, typeOnly = false }} = {{}}) {{
    const s = shotAt(frameT);
    camera.position.set(0, 1.5, 4); camera.lookAt(0, 1, 0);
    if (typeOnly) {{ type.draw(t, s); return; }}                               // the lettering alone: only the camera has to be right (for labels that point at things)
    if (Q.get('type') !== 'none') type.draw(t, s);
  }}
  return {{ scene, camera, update, post: {{ ss: +(Q.get('ss') || 1.25), msaa: 0, grain: .018, vignette: .16, bloom: .07, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true }},
           look: (t) => ({{}}) }};
}}
'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("--from", dest="src", default="taj_short")
    ap.add_argument("--scene", default=None)
    ap.add_argument("--dest", default=str(REPO))
    a = ap.parse_args()
    name = a.name if a.name.endswith("_short") else a.name + "_short"
    scene = a.scene or "".join(p.capitalize() for p in name[:-6].split("_"))
    src, dst = REPO / a.src, Path(a.dest) / name
    if dst.exists():
        raise SystemExit(f"{dst} already exists")
    for rel in SHARED:
        (dst / rel).parent.mkdir(parents=True, exist_ok=True)
        best = REPO / BEST[rel] if rel in BEST and (REPO / BEST[rel] / rel).exists() else src
        shutil.copy2(best / rel, dst / rel)
    if not (REPO / INK).exists():
        raise SystemExit(f"{INK} is missing: the caption layer comes from it")
    fonts = REPO / BEST["assets/fonts"] / "assets" / "fonts"
    shutil.copytree(fonts if fonts.exists() else src / "assets" / "fonts", dst / "assets" / "fonts")
    (dst / ".gitignore").write_text((src / ".gitignore").read_text().replace(a.src, name))
    for d in ("scenes/3d/lib", "renders/final", "audio"):
        (dst / d).mkdir(parents=True, exist_ok=True)
    (dst / "config" / "narration.py").write_text(NARRATION)
    (dst / "config" / "direction.py").write_text(DIRECTION)
    (dst / "config" / "captions.py").write_text(CAPTIONS)
    (dst / "config" / "facts.py").write_text(FACTS)
    (dst / "scenes" / "3d" / f"{scene}.js").write_text(SCENE.format(scene=scene))
    # names and per-Short settings back to neutral
    sub = lambda rel, pat, rep: (dst / rel).write_text(re.sub(pat, rep, (dst / rel).read_text(), flags=re.S))
    sub("tools/assemble.py", r'NAME = "[a-z0-9_]+"', f'NAME = "{name}"')
    sub("tools/assemble.py", r"\b[a-z]+_short(?:_v2)?(?![a-z])", name)
    sub("tools/assemble.py", r", version 2: ", ": ")
    sub("tools/assemble.py", r" \(the first version, [^\n]*", "")
    sub("tools/assemble.py", r"stems_v2", "stems")
    sub("tools/verify.py", r' \+ "_v2"', ""); sub("tools/verify.py", r"_v2\b", "")
    sub("tools/verify.py", r"    v1 = run\(.*?\n    say\(not v1[^\n]*\n", "")
    sub("tools/cover.py", r"cover_v2", "cover")
    # type.js: keep the caption engine and the title helpers, leave one title as an example, drop this Short's own
    sub("scenes/3d/lib/type.js", r"export function buildType\(\{[^}]*\}\)", "export function buildType({ ov, data, A, st, en, D, bitAt = (t) => Math.floor(t * 11) % 2 })")
    sub("scenes/3d/lib/type.js", r"bitAt\(t \+ i \* \.182, A\.samefield\)", "bitAt(t + i * .182)")
    sub("scenes/3d/lib/type.js", r"  const T = \{\n.*?\n  const N = ", "  const T = { q1: title([['What is', 104], ['the problem?', 190, P.accent]]) };                     // TODO: the film's titles, [text, px, colour, letter by letter]\n  const N = ")
    sub("scenes/3d/lib/type.js", r"  const LB = \{.*?\n  const FT = \{[^\n]*\n  const code = [^\n]*\n", "  const LB = {}, FT = {};                       // TODO: labels, e.g. coil: S('lbl', 'the <b>coil</b>'), and foot notes, e.g. slow: S('foot', 'slowed down')\n")
    sub("scenes/3d/lib/type.js", r"const E_ = [^\n]*\n.*?\n  \}\n  return \{ draw", "const E_ = (n) => en(n) - .015;\n    // TODO, e.g.  problem(0, T.q1, t, A.problem - .3, A.problem + 2);   reveal(T.x, t, a, b, 96, 262);   label(LB.coil, t, a, b, 540, 330);   foot(FT.slow, t, a, b);\n  }\n  return { draw")
    sub("tools/assemble.py", r"    (?:cuts = [^\n]*\n    )?drums = \[.*?\n    hush = \[.*?\n",
        '    drums = [(A["hook_end"], A["end"])]                    # TODO: where the beat plays\n    hush = []\n')
    sub("tools/assemble.py", r"    snap, cut = .*?\n    mus = music\.bed\(.*?\n",
        '    drums = [(A["hook_end"], A["end"])]                    # TODO: where the beat plays\n    hush = []\n'
        '    mus = music.bed(total, drums_on=drums, hush=hush)[:n]\n')
    sub("tools/assemble.py", r"    (?:box|full) = \[[^\n]*\n", "")          # seedvault_short's extra music spans
    sub("tools/assemble.py", r", box=box, full=full", "")
    sub("config/style.py", r'SCENE = "[A-Za-z]+"', f'SCENE = "{scene}"')
    sub("tools/tts.py", r"IPA_FIXES: dict\[str, str\] = \{.*?\}\n", "IPA_FIXES: dict[str, str] = {}\n")
    sub("tools/render_shots.py", r"FINE = \{.*?\}", "FINE = set()")
    sub("tools/render_shots.py", r'SPLIT = 110, \{.*?\}', "SPLIT = 110, {}")
    sub("tools/tts.py", r"SAY(?:: dict\[str, str\])? = \{.*?\}\n", "SAY: dict[str, str] = {}     # e.g. {\"1990\": \"nineteen ninety\"}\n")
    # export.py: keep the machinery, empty the anchors and the Short's own clocks
    ex = (REPO / BEST["tools/export.py"] / "tools" / "export.py").read_text()
    ex = re.sub(r"ANCHORS = \[.*?\n\]\n", "ANCHORS = [\n    # (\"name\", \"beat\", \"phrase\"),   TODO\n]\n", ex, flags=re.S)
    ex = re.sub(r"def regular\(.*?(?=def cues)", "", ex, flags=re.S)
    ex = ex.replace('        "breath": breath_cycles(A, tm["duration"]), "jog": jog(A),\n', "")
    ex = re.sub(r'        "facts": \{.*?\},\n', '        "facts": {},\n', ex, flags=re.S)
    ex = re.sub(r"(def shots\(.*?\n    \"\"\".*?\"\"\"\n)    cut = \[.*?\]\]\n(?:    assert [^\n]*\n)?", r'\1    cut = [["hook", 0.0]]                # TODO: one [name, start] per shot, e.g. ["map", A["across"] - 0.3]\n',
                ex, flags=re.S)
    (dst / "tools" / "export.py").write_text(ex)
    # three.js: link the first installed copy
    nm = dst / "scenes" / "web" / "node_modules"
    for cand in sorted(REPO.glob("*_short/scenes/web/node_modules")):
        if (cand.resolve() / "three").exists():
            nm.symlink_to(Path("../../..") / cand.resolve().relative_to(REPO))
            break
    print(f"new Short: {dst.relative_to(REPO) if dst.is_relative_to(REPO) else dst}  (scene {scene}.js)")
    print("next: config/narration.py, config/facts.py, then follow .claude/skills/new-short/SKILL.md")


if __name__ == "__main__":
    main()
