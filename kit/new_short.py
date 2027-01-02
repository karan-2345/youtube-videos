"""
kit/new_short.py -- start a new Short from the best current pipeline.

    python3 kit/new_short.py <name>_short [--from taj_short] [--scene Name]

Copies the shared machinery (runtime with bloom and motion blur, capture, TTS, word alignment, assemble, contact sheets, .gitignore), lays the house
look over it (kit/look: captions, titles, palette, matte studio and materials, cover, the colour check) and writes clean starting points for what every
Short writes itself: the script, the facts, the anchors, the scene, the sound and the music. Then follow .claude/skills/new-short/SKILL.md.
"""

from __future__ import annotations

import argparse
import re
import shutil
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
SHARED = ["build.py", "config/__init__.py", "tools/__init__.py", "tools/tts.py", "tools/align.py",
          "tools/assemble.py", "tools/capture.js", "tools/render.sh", "tools/render_shots.py", "tools/scan.py", "tools/pops.py", "tools/glint.py", "tools/patch_frames.py", "tools/sheet.py", "tools/quickview.py", "tools/framesheet.py", "tools/look.py", "tools/look.sh", "tools/mids.py", "tools/verify.py", "tools/music.py", "tools/sfx.py",
          "tools/director.py", "tools/shots.sh", "tools/errs.sh", "tools/mixcheck.py", "tools/flash.py", "tools/typelayer.py", "tools/refs.py",
          "scenes/web/runtime.js", "scenes/web/player.html", "scenes/web/package.json",
          "scenes/web/package-lock.json", "scenes/3d/lib/common.js", "scenes/3d/lib/geo.js"]
# the house look, copied last, over everything (the user's settings of 2026-12-29; change it there and every new Short has it):
#   config/style.py       a quiet palette, Gelasio Bold, one or two signal colours
#   tools/captions.py     the magnetic gears film's captions, to the pixel (groups for export.py, burnt in by assemble.py)
#   scenes/web/overlay.css, scenes/3d/lib/type.js   titles, labels, counters in the same type, with no box behind them (typelayer.py renders them as a layer)
#   scenes/3d/lib/studio.js, materials.js   a plain matte studio and satin materials; calm(set) takes lacquer and mirrors off anything else
#   tools/colours.py      measures whether the film is too colourful        tools/cover.py   the cover in the film's own type
#   sample.jpg            what it looks like
LOOK = REPO / "kit" / "look"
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
#   export.py, capture.js, runtime.js, typelayer.py   inksticker_short   `type=none` / `type=only` render picture and lettering apart, typelayer.py makes the titles a
#                                   transparent layer and assemble.py lays it over the picture; runtime.js also has a neutral tone map that keeps colours true
#   geo.js, fonts  magnetgear_short  turned, chamfered and drilled machine parts, involute gears; Gelasio Bold
#   tts.py, director.py  valve_short (from lightbulb_short)  af_heart directed word by word from config/direction.py; exact word times (align.py is no longer needed)
#   render_shots.py  trompe_short (same supersampling as its patch_frames.py)  the full render shot by shot (redo / skip / only a shot): ss 1.25 with jitter, and FAST (ss 1.0) for shots that get 4 or more blur samples anyway; shots.sh (stills in 4 browsers on one sheet), errs.sh (shaders
#                                   and anchors in every shot), mixcheck.py (levels in every shot), faces.sh (close-ups of the face), flash.py (flash safety)
#   export.py    geothermal_short   inksticker_short's, and an anchor can name the second of two equal words: "crack after |crack"
# When a new Short improves a shared file, point its entry here at that Short.
INK = "inksticker_short"
BEST = {"tools/assemble.py": "muscle_short", "tools/glint.py": "vortextube_short", "tools/patch_frames.py": "trompe_short", "scenes/web/runtime.js": INK, "scenes/3d/lib/common.js": INK, "tools/typelayer.py": INK, "tools/refs.py": INK, "tools/export.py": "geothermal_short", "tools/verify.py": INK, "tools/render.sh": "taj_short", "tools/render_shots.py": "trompe_short", "tools/tts.py": "spiralpump_short", "tools/director.py": "valve_short", "tools/shots.sh": "valve_short", "tools/errs.sh": "valve_short",
        "tools/mixcheck.py": "valve_short", "tools/flash.py": INK, "tools/scan.py": "seedvault_short", "tools/pops.py": "quiet_short",
        "tools/capture.js": INK, "tools/quickview.py": "inksticker_short", "tools/framesheet.py": "ram_short", "tools/look.sh": "ionwind_short", "tools/look.py": "jellyfish_short", "tools/mids.py": "magnetgear_short", "scenes/3d/lib/geo.js": "magnetgear_short", "assets/fonts": "magnetgear_short"}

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
// The look is the house's: plain matte studio, quiet real materials, colour (data.palette.accent, accent2) only on the parts that mean something.
import * as THREE from 'three';
import {{ mesh }} from './lib/common.js';
import {{ buildType }} from './lib/type.js';
import {{ buildEnv, buildStudio, grainTex }} from './lib/studio.js';
import {{ buildMats, calm }} from './lib/materials.js';
import {{ ringZ }} from './lib/geo.js';

export async function setup({{ renderer, data, overlay: ov }}) {{
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => {{ const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }};      // a shot's start and end
  const shotAt = (t) => {{ let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; }};
  const Q = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.01, 300);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');      // no NaN or Inf pixels
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; scene.background = new THREE.Color(data.palette.bg); scene.environment = buildEnv(renderer);
  const G = grainTex(), m = buildMats(G), studio = buildStudio(G), sun = new THREE.DirectionalLight('#fff6ec', 1.7), rim = new THREE.DirectionalLight('#e6ecf6', 1.1); scene.add(studio.group, sun, sun.target, rim, rim.target);
  sun.position.set(-3, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, {{ left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 }}); rim.position.set(4, 3, -4);
  const scr = (x, y, z) => {{ const p = new THREE.Vector3(x, y, z).project(camera); return [540 + 540 * p.x, 960 - 960 * p.y]; }};      // a point of the scene on the screen, for labels
  const type = buildType({{ ov, data, A, st, en, D, scr }});                    // titles, labels, counters (the captions are tools/captions.py)
  // TODO: build the world out of `m` (steel, cast iron, brass, copper, rubber, plaster, paint) and m.signal(data.palette.accent); everything is a pure function of t
  const part = mesh(ringZ(.34, .80, -.16, .16, .02), m.turned); part.position.y = 1.0; scene.add(part);
  calm(scene);                                                                 // again for every set that is built later
  function update(t, {{ frameT = t, typeOnly = false }} = {{}}) {{
    const s = shotAt(frameT);
    camera.position.set(.8, 1.5, 6.4); camera.lookAt(0, 1, 0); camera.updateMatrixWorld(true);
    if (typeOnly) {{ type.draw(t, s); return; }}                               // the lettering alone: only the camera has to be right (for labels that point at things)
    if (Q.get('type') !== 'none') type.draw(t, s);
  }}
  return {{ scene, camera, update, post: {{ ss: +(Q.get('ss') || 1.25), msaa: 0, grain: .018, vignette: .24, bloom: .05, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true }},
           look: (t) => ({{ exposure: 1.3 }}) }};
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
    fonts = REPO / BEST["assets/fonts"] / "assets" / "fonts"
    shutil.copytree(fonts if fonts.exists() else src / "assets" / "fonts", dst / "assets" / "fonts")
    (dst / ".gitignore").write_text((src / ".gitignore").read_text().replace(a.src, name))
    for d in ("scenes/3d/lib", "renders/final", "audio"):
        (dst / d).mkdir(parents=True, exist_ok=True)
    (dst / "config" / "narration.py").write_text(NARRATION)
    (dst / "config" / "direction.py").write_text(DIRECTION)
    (dst / "config" / "facts.py").write_text(FACTS)
    (dst / "scenes" / "3d" / f"{scene}.js").write_text(SCENE.format(scene=scene))
    shutil.copytree(LOOK, dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns("sample.jpg", "__pycache__"))
    # names and per-Short settings back to neutral
    sub = lambda rel, pat, rep: (dst / rel).write_text(re.sub(pat, rep, (dst / rel).read_text(), flags=re.S))
    sub("tools/assemble.py", r'NAME = "[a-z0-9_]+"', f'NAME = "{name}"')
    sub("tools/assemble.py", r"\b[a-z]+_short(?:_v2)?(?![a-z])", name)
    sub("tools/assemble.py", r", version 2: ", ": ")
    sub("tools/assemble.py", r" \(the first version, [^\n]*", "")
    sub("tools/assemble.py", r"stems_v2", "stems")
    sub("tools/assemble.py", r"lv - 6\.5 - ls\) / 20\)[^\n]*", "lv - 8.0 - ls) / 20)              # SFX 8 LU under the voice (6.5 where water, air or machines are the star)")
    sub("tools/verify.py", r' \+ "_v2"', ""); sub("tools/verify.py", r"_v2\b", "")
    sub("tools/verify.py", r"    v1 = run\(.*?\n    say\(not v1[^\n]*\n", "")
    # assemble.py: the titles are a layer, the captions are burnt in by tools/captions.py
    must = lambda rel, old, new: (dst / rel).write_text((dst / rel).read_text().replace(old, new)) if old in (dst / rel).read_text() else (_ for _ in ()).throw(SystemExit(f"{rel} has changed, fix kit/new_short.py: {old[:70]!r} is not in it"))
    if "captions.video_filter" not in (dst / "tools/assemble.py").read_text():
        must("tools/assemble.py", "captions and titles laid over the picture (renders/type, made by tools/typelayer.py)", "titles (renders/type, made by tools/typelayer.py) and captions (tools/captions.py)")
        must("tools/assemble.py", "from tools import music, sfx  # noqa: E402", "from tools import captions, music, sfx  # noqa: E402")
        must("tools/assemble.py", "    srt = write_captions(timing)\n", "    srt = write_captions(timing)\n    captions.write_ass(json.loads((ROOT / \"renders/cache/scene.json\").read_text())[\"caps\"])\n")
        must("tools/assemble.py", "{letters(2)}[t];{letters(3)}[c];[p][t]overlay=format=yuv444[q];[q][c]overlay=format=yuv444,{end}", "{letters(2)}[t];[p][t]overlay=format=yuv444,format=yuv444p,{captions.video_filter()},{end}")
        must("tools/assemble.py", '("", both, ["titles", "caps"])', '("", both, ["titles"])')
        must("tools/typelayer.py", 'layers=("caps", "titles")', 'layers=("titles",)'); must("tools/typelayer.py", 'or ("caps", "titles")', 'or ("titles",)')
        must("tools/typelayer.py", "captions and titles, every frame", "titles, labels and counters, every frame"); must("tools/typelayer.py", "# both layers, 4 browsers", "# 4 browsers")
        must("tools/typelayer.py", "    python3 -m tools.typelayer caps          # one of them\n", ""); must("tools/typelayer.py", ", and a version without captions costs nothing. -> renders/type/caps.mov, titles.mov (tools/assemble.py lays them over the picture)", ". -> renders/type/titles.mov (tools/assemble.py lays it over the picture and burns the captions in)")
    sub("tools/assemble.py", r"    (?:cuts = [^\n]*\n    )?drums = \[.*?\n    hush = \[.*?\n",
        '    drums = [(A["hook_end"], A["end"])]                    # TODO: where the beat plays\n    hush = []\n')
    sub("tools/assemble.py", r"    snap, cut = .*?\n    mus = music\.bed\(.*?\n",
        '    drums = [(A["hook_end"], A["end"])]                    # TODO: where the beat plays\n    hush = []\n'
        '    mus = music.bed(total, drums_on=drums, hush=hush)[:n]\n')
    sub("tools/assemble.py", r"    (?:box|full) = \[[^\n]*\n", "")          # seedvault_short's extra music spans
    sub("tools/assemble.py", r", box=box, full=full", "")
    sub("config/style.py", r'SCENE = "[A-Za-z]+"', f'SCENE = "{scene}"')
    sub("tools/tts.py", r"IPA_FIXES: dict\[str, str\] = \{.*?\}\n", "IPA_FIXES: dict[str, str] = {}\n")
    sub("tools/render_shots.py", r'FAST = \{.*?\} +#', "FAST = set()      #")
    sub("tools/render_shots.py", r'SPLIT = 110, \{.*?\}', "SPLIT = 110, {}")
    sub("tools/tts.py", r"SAY(?:: dict\[str, str\])? = \{.*?\}\n", "SAY: dict[str, str] = {}     # e.g. {\"1990\": \"nineteen ninety\"}\n")
    # export.py: keep the machinery, empty the anchors and the Short's own clocks
    ex = (REPO / BEST["tools/export.py"] / "tools" / "export.py").read_text()
    ex = re.sub(r"ANCHORS = \[.*?\n\]\n", "ANCHORS = [\n    # (\"name\", \"beat\", \"phrase\"),   TODO\n]\n", ex, flags=re.S)
    ex = re.sub(r"def regular\(.*?(?=def cues)", "", ex, flags=re.S)
    ex = re.sub(r"def crack_times\(.*?(?=def cues)", "", ex, flags=re.S).replace(' "cracks": crack_times(A),', "")
    ex = ex.replace('        "breath": breath_cycles(A, tm["duration"]), "jog": jog(A),\n', "")
    ex = re.sub(r'        "facts": \{.*?\},\n', '        "facts": {},\n', ex, flags=re.S)
    ex = re.sub(r"(def shots\(.*?\n    \"\"\".*?\"\"\"\n)    cut = \[.*?\]\]\n(?:    assert [^\n]*\n)?", r'\1    cut = [["hook", 0.0]]                # TODO: one [name, start] per shot, e.g. ["map", A["across"] - 0.3]\n',
                ex, flags=re.S)
    if "captions.groups" not in ex:                        # the caption groups make themselves (tools/captions.py)
        ex, k = re.subn(r'_PLAIN = re\.compile\([^\n]*\n\n\ndef caption_groups\(.*?(?=def export\(\))', "", ex, flags=re.S)
        ex = ex.replace("from config import captions, facts, style  # noqa: E402\n", "from config import style  # noqa: E402\nfrom tools import captions  # noqa: E402\n").replace("caption_groups(data[\"words\"])", "captions.groups(data[\"words\"])")
        assert k == 1 and "captions.groups" in ex, "export.py has changed, fix kit/new_short.py"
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
