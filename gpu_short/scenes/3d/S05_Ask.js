// S05_Ask -- "So which graphics card are you using right now? Tell me in the comments, and send this to a friend who
// still thinks GPUs are just for gaming."
// Back to the card. WHICH GPU DO YOU HAVE? Comment bubbles float up with GPU names, then COMMENT, SHARE and LIKE icons pop
// on their words. In the last half second the hook comes back and the camera lands on the opening shot: the last
// frame is S00's first (the loop).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';

const ICON = {
  comment: 'M5 4h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-8l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z',
  share: 'M13.5 4.5l8 7-8 7v-4.2c-5.2 0-8.6 1.7-11 5.2 1-5.4 4-10.3 11-11.2z',
  like: 'M2 10.5h4v11H2z M8 21.5h9.6a2.2 2.2 0 0 0 2.2-1.8l1.6-7.6a2.2 2.2 0 0 0-2.2-2.6H14V5.6a3 3 0 0 0-3-3l-3 7.9z',
};
const svg = (d, fill) => `<svg viewBox="0 0 24 24"><path d="${d}" fill="${fill}"/></svg>`;

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration;
  const st = G.techStage(renderer, pal);
  const camera = G.makeCam();
  const card = G.makeCard(pal);
  const pivot = G.heroCard(card);
  const die = G.makeDie(pal);
  card.pkg.add(die.group);
  die.group.position.z = 0.03;
  st.scene.add(pivot);
  die.paint(() => 0);

  const ask = new C.Label(overlay, 'Which GPU do you have?', 'lab big acc');
  const names = [['RTX 3060', '#4fe3c6'], ['GTX 1650', '#ffd166'], ['RX 7800 XT', '#ff7a9a'], ['RTX 4090', '#8fd3ff'],
                 ['Laptop GPU', '#b48cff'], ['RTX 4070', '#f5a44a']];
  const bubbles = names.map(([n, c]) => {
    const el = overlay.el(n, 'bubble');
    el.style.setProperty('--av', c);
    return el;
  });
  const acts = [['comment', 'Comment', a.comments - 0.05], ['share', 'Share', a.send], ['like', 'Like', a.friend + 0.55]].map(([k, label, t0]) => {
    const el = overlay.el(`${svg(ICON[k], pal.ink_text)}<span>${label}</span>`, 'act');
    return { el, path: el.querySelector('path'), t0 };
  });
  const hook = new C.Label(overlay, '<span class="l1">More math than</span><span class="l2">8.2 billion people</span>', 'hook');
  const tClear = [a.vend - 0.05, a.vend + 0.35], tHook = [end - 0.75, end - 0.2];

  const cues = [[0.0, 'whoosh', -15], [0.0, 'hum', -19, end], ...names.map((_, i) => [0.55 + i * 0.38, 'pop', -14]),
                ...acts.map((ac) => [ac.t0, 'like', -9]), [tHook[0], 'whoosh', -16]];
  const K = [[0, { p: G.vec(1.7, 0.75, 5.2), t: G.vec(0.15, -0.05, 0) }], [end, G.CAM0]];

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 1, msaa: 4, bg: pal.bg, grain: 0.025, vignette: 0.32, exposure: 1.0, bloom: 0.55, bloomThreshold: 0.85 },
    blurSamples: () => 1,
    update(t) {
      const tau = t - end;                                // 0 on the last frame, as on S00's first
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      st.sweep(((tau * 0.22) % 1 + 1) % 1);
      card.set({ open: 0, spin: tau * 4.2 });

      const clear = 1 - ramp(t, ...tClear);
      ask.show(540, 300, C.env(t, a.which - 0.15, tClear[1], 0.25, 0.3));
      for (const [i, el] of bubbles.entries()) {
        const t0 = 0.5 + i * 0.38, u = clamp01((t - t0) / 3.2);
        const op = Math.min(ease.out(clamp01((t - t0) / 0.25)), 1 - ramp(t, t0 + 2.6, t0 + 3.1)) * clear;
        const x = i % 2 ? 470 : 110, y = lerp(1240, 520, ease.out(u));
        overlay.place(el, x + 30 * Math.sin(t * 1.5 + i), y, { anchor: 'l', opacity: Math.max(0, op) });
        el.style.transform += ` scale(${0.85 + 0.15 * ease.out(clamp01((t - t0) / 0.3))})`;
      }
      for (const [i, ac] of acts.entries()) {
        const pop = ease.out(clamp01((t - ac.t0) / 0.25));
        const bounce = 1 + 0.25 * Math.sin(Math.PI * clamp01((t - ac.t0) / 0.35));
        overlay.place(ac.el, 270 + i * 270, 1150, { anchor: 'c', opacity: pop * clear });
        ac.el.style.transform += ` scale(${(0.6 + 0.4 * pop) * bounce})`;
        ac.path.setAttribute('fill', t > ac.t0 + 0.05 && t < ac.t0 + 0.7 ? pal.accent : pal.ink_text);
      }
      hook.show(540, 360, ramp(t, ...tHook, ease.inOut));
    },
  };
}
