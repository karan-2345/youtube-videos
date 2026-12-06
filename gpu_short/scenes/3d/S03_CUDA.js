// S03_CUDA -- "Then in 2006, Nvidia launched CUDA, which let programmers use those cores for any math, not just graphics.
// So you write one tiny function, and the GPU runs it on thousands of threads at once, in teams of 32 that move in
// lockstep."
// 2006 · CUDA over the die; the cores switch from the game picture to other math (ANY MATH, NOT JUST GRAPHICS). A real
// CUDA function types itself out, then thousands of threads appear in rows and step forward together, 32 to a row
// (1 WARP = 32 THREADS).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';

const CODE = [
  [['__global__', 'kw'], [' void ', 'ty'], ['add', 'fn'], ['(', ''], ['float', 'ty'], [' *a, ', ''], ['float', 'ty'], [' *b, ', ''], ['float', 'ty'], [' *c) {', '']],
  [['    int', 'ty'], [' i = blockIdx.x * blockDim.x + threadIdx.x;', '']],
  [['    c[i] = a[i] + b[i];', '']],
  [['}', '']],
  [['', '']],
  [['add', 'fn'], ['<<<', 'kw'], ['64', 'nb'], [', ', ''], ['256', 'nb'], ['>>>', 'kw'], ['(a, b, c);', '']],
  [['// 16,384 threads, one add each', 'cm']],
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function codeHTML(nChars, cursor) {
  let left = nChars, out = '';
  for (const [li, line] of CODE.entries()) {
    for (const [txt, cls] of line) {
      if (left <= 0) break;
      const part = txt.slice(0, left);
      left -= part.length;
      out += cls ? `<span class="${cls}">${esc(part)}</span>` : esc(part);
    }
    if (left <= 0) break;
    if (li < CODE.length - 1) { out += '\n'; left -= 1; }
  }
  return out + (cursor ? '<span class="cur"></span>' : '');
}
const CODE_LEN = CODE.reduce((n, l) => n + l.reduce((m, [t]) => m + t.length, 0) + 1, -1);

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration;
  const st = G.techStage(renderer, pal);
  const camera = G.makeCam();
  const die = G.makeDie(pal);
  const threads = G.makeThreads(pal, { rows: 28, per: 32 });
  st.scene.add(die.group, threads.mesh);
  die.group.position.set(0, 0.0, 0);
  threads.mesh.position.set(0, -0.55, 0.6);
  const pic = die.picture();

  const tYear = [a.year - 0.15, a.write - 0.3], tAny = [a.any - 0.3, a.write], tType = [a.write - 0.1, a.runs + 0.35];
  const tThreads = [a.runs + 0.2, a.threads + 0.6], tWarp = [a.teams - 0.1, end];
  const year = new C.Label(overlay, '2006', 'year');
  const cuda = new C.Label(overlay, 'CUDA', 'lab big acc');
  const any = new C.Label(overlay, 'Any math, not just graphics', 'lab big');
  const code = new C.Label(overlay, '', 'code');
  const lThreads = new C.Label(overlay, 'Thousands of threads at once', 'lab big');
  const lWarp = new C.Label(overlay, '1 warp = 32 threads<span class="sub">they move in lockstep</span>', 'lab big acc');
  const bracket = overlay.line('rgba(224,80,47,0.95)', 5);

  const cues = [[0.0, 'whoosh', -15], [a.year, 'hit', -8], [a.cuda, 'blip', -10], [tAny[0], 'sweep', -12],
                [tType[0], 'type', -13, tType[1] - tType[0] - 0.25], [tThreads[0], 'launch', -8],
                [tWarp[0] + 0.15, 'march', -12, end - tWarp[0] - 0.2]];
  const dieView = { p: G.vec(0, -0.02, 1.25), t: G.vec(0, -0.02, 0) };
  const codeView = { p: G.vec(0, -0.15, 1.6), t: G.vec(0, -0.3, 0) };
  const threadView = { p: G.vec(0.0, 0.25, 2.0), t: G.vec(0, -0.55, -0.7) };
  const warpView = { p: G.vec(0.35, 0.05, 1.45), t: G.vec(0, -0.55, 0.0) };
  const K = [[0, dieView], [tType[0], dieView], [tThreads[0], codeView], [tThreads[1], threadView], [tWarp[0] + 0.3, warpView], [end, warpView]];
  const px = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * 1080, y: (1 - p.y) / 2 * 1920 }; };

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 1, msaa: 4, bg: pal.bg, grain: 0.025, vignette: 0.34, exposure: 1.0, bloom: 0.55, bloomThreshold: 0.85 },
    blurSamples: () => 1,
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      // the die: the game picture, then "any math" (a moving interference pattern in many colours)
      const k = ramp(t, ...tAny);
      const fade = 1 - 0.75 * ramp(t, tType[0], tThreads[0] + 0.3);
      die.paint((i, x, y, c) => {
        c.copy(pic[i]);
        if (k > 0) {
          const v = 0.5 + 0.5 * Math.sin(9 * x + t * 2.2) * Math.sin(8 * y - t * 1.7) + 0.25 * Math.sin(14 * Math.hypot(x, y) - t * 3);
          const h = (0.48 + 0.4 * v + 0.1 * x) % 1;
          const m = c.clone().setHSL(h, 0.85, 0.5);
          c.lerp(m, k);
        }
        return 1.0 * fade;
      });
      // the threads: appear row by row, then the warps step forward together (each row on its own beat)
      const show = (r) => ease.out(clamp01((t - tThreads[0]) * 3.2 - r * 0.09));
      const stepOf = (r) => {
        if (t < tWarp[0]) return 0;
        const u = (t - tWarp[0]) * 1.6 + (r % 4) * 0.25;
        const n = Math.floor(u), f = u - n;
        return (n + ease.inOut(clamp01(f / 0.35))) * 0.06;
      };
      const hiRow = 1;
      threads.set({
        step: stepOf, show: (r) => show(r),
        glow: (r, kk) => {
          const base = 0.55 + 0.25 * Math.sin(t * 5 + r);
          if (t > tWarp[0] && r === hiRow) return 1.4;
          if (t > tWarp[0]) {
            const u = (t - tWarp[0]) * 1.6 + (r % 4) * 0.25;
            return base * 0.6 + 0.9 * Math.exp(-((u % 1) * 6));
          }
          return base;
        },
      });
      threads.mesh.visible = t > tThreads[0] - 0.05;

      year.show(540, 560, C.env(t, tYear[0], tYear[1], 0.2, 0.3));
      cuda.show(540, 730, C.env(t, a.cuda - 0.15, tYear[1], 0.2, 0.3));
      any.show(540, 1240, C.env(t, a.any - 0.1, tType[0] + 0.2, 0.25, 0.25));
      const nChars = Math.round(CODE_LEN * clamp01((t - tType[0]) / (tType[1] - tType[0] - 0.3)));
      code.el.innerHTML = codeHTML(nChars, Math.floor(t * 3) % 2 === 0);
      code.show(540, 470, C.env(t, tType[0], tWarp[0] + 0.1, 0.2, 0.3));
      lThreads.show(540, 1240, C.env(t, a.threads - 0.1, tWarp[0], 0.25, 0.25));
      lWarp.show(540, 360, C.env(t, a.teams - 0.05, end, 0.25, 0.2));
      // a bracket under the highlighted warp
      const op = C.env(t, a.teams, end, 0.3, 0.2);
      if (op > 0.01) {
        threads.mesh.updateMatrixWorld(true);
        const z = -hiRow * threads.rowGap + stepOf(hiRow);
        const l = px(threads.mesh.localToWorld(G.vec(-(threads.per - 1) / 2 * threads.gap, -0.04, z)));
        const r = px(threads.mesh.localToWorld(G.vec((threads.per - 1) / 2 * threads.gap, -0.04, z)));
        bracket.setAttribute('points', `${l.x},${l.y - 14} ${l.x},${l.y} ${r.x},${r.y} ${r.x},${r.y - 14}`);
      }
      bracket.setAttribute('opacity', op);
    },
  };
}
