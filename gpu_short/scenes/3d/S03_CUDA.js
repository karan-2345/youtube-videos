// S03_CUDA (v2) -- "Then in 2006, Nvidia released CUDA, so programmers could hand those workers any math at all."
// The stadium from a low three-quarter angle, tiles up (the game picture). 2006 · CUDA. A short real CUDA function
// prints on a glowing card; a wave of light runs through the crowd and every tile flips from a colour to a number
// (ANY MATH). The camera rises toward the grids of S04.
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';
import * as THREE from 'three';

const CODE = [
  [['__global__', 'kw'], [' void ', 'ty'], ['work', 'fn'], ['(', ''], ['float', 'ty'], [' *x) {', '']],
  [['  int', 'ty'], [' i = threadIdx.x + blockIdx.x * blockDim.x;', '']],
  [['  x[i] = x[i] * ', ''], ['2', 'nb'], [' + ', ''], ['1', 'nb'], [';', ''], ['   // every worker, at once', 'cm']],
  [['}', '']],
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
  const st = V.studio(renderer, pal, { spot: false });
  const camera = G.makeCam(32);
  const S = V.makeStadium(pal);
  st.scene.add(S.group);
  const key = new THREE.DirectionalLight(0xfff0e0, 2.0);
  key.position.set(-0.8, 2.5, 1.2);
  st.scene.add(key);
  const R = (() => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  const digits = Array.from({ length: S.n * S.m }, () => Math.floor(R() * 10));

  const tType = [a.cuda - 0.2, a.hand + 0.1], tWave = [a.hand - 0.05, a.any + 0.45], tRise = [a.vend - 0.15, end];
  const year = new C.Label(overlay, '2006', 'year');
  const cuda = new C.Label(overlay, 'CUDA', 'lab big acc');
  const any = new C.Label(overlay, 'Any math', 'lab big acc');
  const code = new C.Label(overlay, '', 'code');
  code.el.style.fontSize = '27px';

  const cues = [[0.0, 'whoosh', -15], [a.year, 'hit', -7], [a.cuda, 'blip', -10], [tType[0], 'type', -13, tType[1] - tType[0]],
                [tWave[0], 'sweep', -9], [tWave[0] + 0.1, 'powerup', -14], [tRise[0], 'whoosh', -11]];
  const K = [[0, { p: G.vec(0.55, 0.32, 0.75), t: G.vec(0.0, 0.0, -0.05) }],
             [tRise[0], { p: G.vec(0.38, 0.4, 0.66), t: G.vec(0.0, 0.0, -0.08) }],
             [end, { p: G.vec(0.1, 1.1, 0.35), t: G.vec(0.0, 0.0, -0.1) }, ease.in]];

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 2, msaa: 4, bg: pal.bg, grain: 0.02, vignette: 0.3, exposure: 1.2, bloom: 0.5, bloomThreshold: 0.9,
            dof: true, grade: { sat: 1.08, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: (t) => (t > tRise[0] || t < 0.3 ? 3 : 2),
    look() { return { focus: camera.position.distanceTo(G.vec(0, 0, 0.05)), aperture: 0.55, maxBlur: 16 }; },
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      // the wave of CUDA runs from the far side (where the code is) to the near side, flipping colours to numbers
      const wv = ramp(t, ...tWave, ease.inOut) * (S.m + 10) - 5;
      const pix = S.frames[0];
      S.bots.set((i, s) => {
        const [c, r] = S.place(i, s);
        s.tile = 1; s.tilt = Math.PI / 2; s.arm = 2.9;
        const k = clamp01(wv - r);
        const flip = Math.sin(Math.PI * k);
        s.hop = 0.25 * flip; s.glow = 0.75 + 0.25 * k + 0.5 * flip;
        S.bots.setTile(i, pix[r * S.n + c], digits[i], k > 0.5 ? 1 : 0);
      });
      S.bots.tilesDirty();
      year.show(540, 470, C.env(t, a.year - 0.2, tType[0] + 0.35, 0.2, 0.3));
      cuda.show(540, 640, C.env(t, a.cuda - 0.15, a.any - 0.1, 0.2, 0.3));   // stays under the code card until ANY MATH
      const nChars = Math.round(CODE_LEN * clamp01((t - tType[0]) / (tType[1] - tType[0])));
      code.el.innerHTML = codeHTML(nChars, Math.floor(t * 3) % 2 === 0);
      code.show(540, 420, C.env(t, tType[0], tRise[0] + 0.1, 0.2, 0.3));
      any.show(540, 1240, C.env(t, a.any - 0.15, end, 0.25, 0.2));
    },
  };
}
