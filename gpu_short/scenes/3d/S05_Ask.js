// S05_Ask (v2) -- "So which graphics card is in your computer? Tell me in the comments, and send this to the friend who
// thinks GPUs are just for gaming."
// The card on the mirror floor; one of the workers climbs onto its top edge and waves. WHICH GPU DO YOU HAVE? Comment
// bubbles float up with GPU names; COMMENT, SHARE and LIKE pop on their words. The robot hops back inside, the hook
// text returns and the camera lands on S00's first frame (the loop).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';
import * as THREE from 'three';

const ICON = {
  comment: 'M5 4h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-8l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z',
  share: 'M13.5 4.5l8 7-8 7v-4.2c-5.2 0-8.6 1.7-11 5.2 1-5.4 4-10.3 11-11.2z',
  like: 'M2 10.5h4v11H2z M8 21.5h9.6a2.2 2.2 0 0 0 2.2-1.8l1.6-7.6a2.2 2.2 0 0 0-2.2-2.6H14V5.6a3 3 0 0 0-3-3l-3 7.9z',
};
const svg = (d, fill) => `<svg viewBox="0 0 24 24"><path d="${d}" fill="${fill}"/></svg>`;

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration;
  const H = V.heroSet(renderer, pal);
  const { st, card, die, bots, pivot } = H;
  const camera = G.makeCam(32);
  // the robot on top of the card
  const buddy = V.makeBots(pal, 1);
  st.scene.add(buddy.group);
  pivot.updateMatrixWorld(true);
  const top = card.group.localToWorld(G.vec(G.CARD.L / 2 - 0.02, -0.12, 0.05));

  const ask = new C.Label(overlay, 'Which GPU do you have?', 'lab big acc');
  const names = [['RTX 3060', '#4fe3c6'], ['GTX 1650', '#ffd166'], ['RX 7800 XT', '#ff7a9a'], ['RTX 4090', '#8fd3ff'],
                 ['Laptop GPU', '#b48cff'], ['RTX 4070', '#f5a44a']];
  const bubbles = names.map(([n, c]) => { const el = overlay.el(n, 'bubble'); el.style.setProperty('--av', c); return el; });
  const acts = [['comment', 'Comment', a.comments - 0.05], ['share', 'Share', a.send], ['like', 'Like', a.friend + 0.55]].map(([k, label, t0]) => {
    const el = overlay.el(`${svg(ICON[k], pal.ink_text)}<span>${label}</span>`, 'act');
    return { el, path: el.querySelector('path'), t0 };
  });
  const kin = new V.Kinetic(overlay, [['What'], ['happens'], ['inside', 'acc'], ['your'], ['graphics'], ['card?']]);
  const tUp = [0.15, 0.6], tDown = [a.vend - 0.1, a.vend + 0.35], tClear = [a.vend - 0.1, a.vend + 0.3], tHook = [end - 0.7, end - 0.2];

  const cues = [[0.0, 'whoosh', -12], [0.0, 'hum', -19, end], [tUp[0] + 0.1, 'pop', -10], ...names.map((_, i) => [0.6 + i * 0.36, 'pop', -15]),
                ...acts.map((ac) => [ac.t0, 'like', -9]), [tDown[0], 'whoosh', -15]];
  const CAM_S = { p: G.vec(-1.4, 1.9, 7.6), t: G.vec(0.0, 0.75, 0.0) };
  const CAM_M = { p: G.vec(1.0, 1.7, 7.9), t: G.vec(0.05, 0.6, 0.0) };
  const K = [[0, CAM_S], [0.9, { p: G.vec(-0.5, 1.8, 7.9), t: G.vec(0.0, 0.7, 0) }, ease.out], [tDown[0], CAM_M], [end, V.CAM_A]];

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 2, msaa: 4, bg: pal.bg, grain: 0.022, vignette: 0.3, exposure: 1.25, bloom: 0.5, bloomThreshold: 0.9,
            dof: true, grade: { sat: 1.06, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: (t) => (t < 0.9 || t > end - 0.9 ? 3 : 2),
    look() { return { focus: camera.position.distanceTo(G.vec(0, 0, 0.2)), aperture: 0.15, maxBlur: 22 }; },
    update(t) {
      const tau = t - end;                                 // 0 on the last frame, as on S00's first
      camera.up.set(0, 1, 0);
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      st.aim(G.vec(0, -0.2, 0));
      card.set({ open: 0, spin: tau * 6 });
      die.paint(() => 0);
      bots.set((i, s) => { H.place(i, s); s.s = 1e-4; });
      // the buddy: climbs up, waves, hops back down inside
      const up = ease.out(ramp(t, ...tUp)), down = ease.in(ramp(t, ...tDown));
      buddy.set((i, s) => {
        s.x = top.x; s.z = top.z; s.y = top.y - 0.45 * (1 - up) - 0.6 * down; s.s = 0.42 * (1 - 0.9 * down);
        s.ry = -0.35;
        s.armR = 2.6 + 0.45 * Math.sin(t * 9);
        s.armL = 0.3;
        s.hop = 0.08 * Math.abs(Math.sin(t * 4.5)) * (1 - down);
        s.glow = 0.6;
      });
      const clear = 1 - ramp(t, ...tClear);
      ask.show(540, 300, C.env(t, a.which - 0.15, tClear[1], 0.25, 0.3));
      for (const [i, el] of bubbles.entries()) {
        const t0 = 0.6 + i * 0.36, u = clamp01((t - t0) / 3.0);
        const op = Math.min(ease.out(clamp01((t - t0) / 0.25)), 1 - ramp(t, t0 + 2.5, t0 + 3.0)) * clear;
        const x = i % 2 ? 480 : 100, y = lerp(1240, 520, u);   // steady, like a live chat: same-column bubbles stay 170 px apart
        overlay.place(el, x + 30 * Math.sin(t * 1.5 + i), y, { anchor: 'l', opacity: Math.max(0, op) });
        el.style.transform += ` scale(${0.8 + 0.2 * V.back(2.4)(clamp01((t - t0) / 0.3))})`;
      }
      for (const [i, ac] of acts.entries()) {
        const pop = clamp01((t - ac.t0) / 0.3);
        overlay.place(ac.el, 270 + i * 270, 1150, { anchor: 'c', opacity: Math.min(1, pop * 3) * clear });
        ac.el.style.transform += ` scale(${0.4 + 0.6 * V.back(2.6)(pop)})`;
        ac.path.setAttribute('fill', t > ac.t0 + 0.05 && t < ac.t0 + 0.7 ? pal.accent : pal.ink_text);
      }
      // the hook text, exactly as on S00's first frame
      kin.show(540, 380, tau, [-1, -1, 1e9, 1e9, 1e9, 1e9]);
      kin.el.style.opacity = ramp(t, ...tHook, ease.inOut);
    },
  };
}
