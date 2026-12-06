// S02_Pixels -- "And games need exactly that, because every frame is millions of pixels, and each pixel needs the same
// little bit of math, 60 times a second."
// A game frame on a monitor breaks into its pixels and they fan out in depth (8,294,400 PIXELS IN 4K). Every pixel
// flashes at the same moment, the same math for each (SAME MATH, EVERY PIXEL). They snap back and the frames tick by
// (x 60 EVERY SECOND).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = G.techStage(renderer, pal);
  const camera = G.makeCam();
  const scr = G.makeScreen(pal);
  st.scene.add(scr.group);
  scr.group.rotation.set(0, 0, 0);

  const tBurst = [a.frame - 0.05, a.millions + 0.5], tFlash = [a.same - 0.1, a.times - 0.2], tBack = [a.times - 0.3, a.times + 0.25];
  const lPx = new C.Label(overlay, `${F.px_4k.toLocaleString('en-US')} pixels<span class="sub">in one 4K frame</span>`, 'lab big');
  const lSame = new C.Label(overlay, 'Same math, every pixel', 'lab big acc');
  const lSixty = new C.Label(overlay, `x ${F.fps} every second`, 'lab big');
  const lFrame = new C.Label(overlay, 'Frame 1', 'lab dim');

  const cues = [[0.0, 'whoosh', -16], [tBurst[0], 'burst', -7], [tFlash[0], 'zap', -10], [tFlash[0] + 0.42, 'zap', -12], [tFlash[0] + 0.84, 'zap', -13],
                [tBack[0], 'whoosh', -12], [tBack[1], 'ticks', -16, end - tBack[1]]];
  const K = [[0, { p: G.vec(0, 0.05, 3.1), t: G.vec(0, 0.02, 0) }],
             [tBurst[0], { p: G.vec(0.1, 0.05, 2.9), t: G.vec(0, 0.02, 0) }],
             [tBurst[1] + 0.4, { p: G.vec(1.25, 0.45, 2.55), t: G.vec(0.05, 0.0, 0.3) }],
             [tBack[0], { p: G.vec(1.1, 0.4, 2.6), t: G.vec(0.05, 0.0, 0.3) }],
             [end, { p: G.vec(0.05, 0.04, 2.95), t: G.vec(0, 0.02, 0) }]];

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 1, msaa: 4, bg: pal.bg, grain: 0.025, vignette: 0.32, exposure: 1.0, bloom: 0.45, bloomThreshold: 0.9 },
    blurSamples: (t) => ((t > tBurst[0] && t < tBurst[1]) || (t > tBack[0] && t < tBack[1]) ? 2 : 1),
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      const burst = ease.inOut(ramp(t, ...tBurst)) * (1 - ease.inOut(ramp(t, ...tBack)));
      // the same math for every pixel: all of them flash on one beat
      const fl = t > tFlash[0] && t < tFlash[1] ? Math.exp(-((((t - tFlash[0]) * 2.4) % 1 + 1) % 1) * 5) : 0;
      // after they snap back: frames tick by, a quick shimmer each
      const fr = t > tBack[1] ? Math.exp(-((((t - tBack[1]) * 7.5) % 1 + 1) % 1) * 6) * 0.35 : 0;
      scr.set(burst, () => fl + fr);
      lPx.show(540, 330, C.env(t, a.millions - 0.15, tFlash[0], 0.25, 0.25));
      lSame.show(540, 330, C.env(t, a.same - 0.15, tBack[0], 0.25, 0.25));
      lSixty.show(540, 330, C.env(t, a.times - 0.2, end, 0.25, 0.2));
      const nf = Math.min(F.fps, 1 + Math.floor(Math.max(0, t - tBack[1]) * (F.fps - 1) / Math.max(0.3, end - tBack[1] - 0.25)));
      lFrame.el.textContent = `Frame ${nf}`;
      lFrame.show(540, 1250, C.env(t, tBack[1], end, 0.2, 0.2));
    },
  };
}
