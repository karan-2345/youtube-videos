// S04_AI -- "And it turns out AI is mostly one kind of math, multiplying giant grids of numbers. So in 2012, a neural
// network trained on two gaming GPUs crushed a famous image-recognition contest, and the AI boom took off. Today, GPUs
// even have special cores just for that."
// A x B = C, every cell of C lit at once (AI = MULTIPLYING GRIDS OF NUMBERS). 2012: two gaming cards and the contest's
// error bars (26.2% vs 15.3%). THE AI BOOM: a corridor of server racks. Then a TENSOR CORE multiplies a whole little
// grid in one flash.
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = G.techStage(renderer, pal);
  const camera = G.makeCam();
  // the grids
  const A = G.makeMatrix(pal, { n: 10, size: 0.5, seed: 1 }), B = G.makeMatrix(pal, { n: 10, size: 0.5, seed: 2 });
  const Cm = G.makeMatrix(pal, { n: 10, size: 0.7, seed: 3 });
  A.group.position.set(-0.29, 0.48, 0); B.group.position.set(0.29, 0.48, 0); Cm.group.position.set(0, -0.2, 0);
  st.scene.add(A.group, B.group, Cm.group);
  // 2012: two gaming cards
  const cards = [G.makeCard(pal, { lite: true }), G.makeCard(pal, { lite: true })];
  for (const [i, c] of cards.entries()) {
    c.group.scale.setScalar(0.26);
    c.group.position.set(i ? 0.24 : -0.24, 2.6, 0);
    c.group.rotation.set(-0.15, i ? -0.35 : 0.35, Math.PI / 2);
    st.scene.add(c.group);
  }
  // the AI boom: racks
  const racks = G.makeRacks(pal);
  racks.group.position.set(0, 6.8, 0);
  st.scene.add(racks.group);
  // the tensor core
  const tc = G.makeTensor(pal);
  tc.group.position.set(0, 10.5, 0);
  tc.group.rotation.set(-0.35, 0.55, 0);
  st.scene.add(tc.group);

  const tMul = [a.grids - 0.1, a.grids + 0.9], tCards = [a.year - 0.35, a.boom - 0.35], tBars = [a.crushed - 0.25, a.crushed + 0.75];
  const tBoom = [a.boom - 0.35, a.today - 0.3], tTensor = [a.today - 0.3, end];
  const lAI = new C.Label(overlay, 'AI = multiplying grids<span class="sub">of numbers</span>', 'lab big');
  const lYear = new C.Label(overlay, '2012', 'year');
  const lTwo = new C.Label(overlay, `${F.alexnet_gpus} gaming GPUs`, 'lab big');
  const bars = overlay.el(`<div class="ecol"><span class="eval">${F.err_second}%</span><div class="ebar" style="background:#6b7380;height:0px"></div><span>Best of the rest</span></div>
      <div class="ecol"><span class="eval" style="color:var(--accent)">${F.err_alexnet}%</span><div class="ebar" style="background:var(--accent);height:0px"></div><span>Neural network</span></div>`, 'ebars');
  const barEls = bars.querySelectorAll('.ebar');
  const lErr = new C.Label(overlay, 'Mistakes, ImageNet 2012<span class="sub">lower is better</span>', 'lab');
  const lBoom = new C.Label(overlay, 'The AI boom', 'lab big');
  const lTensor = new C.Label(overlay, 'Tensor core<span class="sub">a whole grid in one step</span>', 'lab big acc');
  const x = overlay.el('×', 'lab big');
  const eq = overlay.el('=', 'lab big');

  const cues = [[0.0, 'whoosh', -15], [tMul[0], 'zap', -9], [a.year, 'hit', -6], [tBars[0], 'rise', -11, 0.9],
                [a.crushed + 0.3, 'ding', -8], [tBoom[0], 'whoosh', -10], [tBoom[0] + 0.1, 'servers', -15, tBoom[1] - tBoom[0]],
                [tTensor[0] + 0.1, 'whoosh', -14], [a.special + 0.15, 'zap', -6]];
  const K = [
    [0, { p: G.vec(0, 0.15, 2.55), t: G.vec(0, 0.13, 0) }],
    [tCards[0] - 0.05, { p: G.vec(0, 0.12, 2.35), t: G.vec(0, 0.1, 0) }],
    [tCards[0] + 0.35, { p: G.vec(0.05, 2.45, 3.9), t: G.vec(0, 2.45, 0) }, ease.inOut],
    [tBoom[0] - 0.05, { p: G.vec(0.0, 2.43, 3.7), t: G.vec(0, 2.43, 0) }],
    [tBoom[0] + 0.35, { p: G.vec(0.0, 6.95, 1.6), t: G.vec(0, 6.85, -1.5) }, ease.inOut],
    [tTensor[0] - 0.05, { p: G.vec(0.0, 6.95, -1.2), t: G.vec(0, 6.85, -4.5) }],
    [tTensor[0] + 0.35, { p: G.vec(0.2, 10.65, 2.3), t: G.vec(0.05, 10.50, 0) }, ease.inOut],
    [end, { p: G.vec(0.15, 10.62, 2.1), t: G.vec(0.05, 10.50, 0) }],
  ];

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 1, msaa: 4, bg: pal.bg, grain: 0.025, vignette: 0.33, exposure: 1.0, bloom: 0.5, bloomThreshold: 0.85 },
    blurSamples: (t) => ((t > tCards[0] && t < tCards[0] + 0.35) || (t > tBoom[0] && t < tBoom[0] + 0.35) || (t > tTensor[0] && t < tTensor[0] + 0.35) ? 3 : 1),
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      // A x B = C: a row of A and a column of B sweep, then every cell of C lights at once
      const sweep = Math.floor(((t * 3) % 10 + 10) % 10);
      const mul = ramp(t, ...tMul);
      A.set((r) => (t > 1.0 && t < tMul[0] && r === sweep ? 1 : 0.0) + mul * 0.6);
      B.set((r, c) => (t > 1.0 && t < tMul[0] && c === sweep ? 1 : 0.0) + mul * 0.6);
      Cm.set((r, c) => {
        if (t < tMul[0]) return t > 1.0 && r === sweep && c === sweep ? 1 : 0;
        return mul * (0.6 + 0.4 * Math.sin(t * 6 + r * 0.7 + c * 0.5));
      });
      for (const c of cards) c.set({ spin: t * 4 });
      const up = ease.inOut(ramp(t, tBars[0] - 0.2, tBars[0] + 0.3));
      for (const [i, c] of cards.entries()) c.group.position.set((i ? 0.24 : -0.24) * (1 - 0.25 * up), 2.6 + 0.28 * up, 0);
      for (const c of cards) c.group.scale.setScalar(0.26 * (1 - 0.35 * up));
      racks.set(t, ramp(t, tBoom[0], tBoom[0] + 0.4));
      const tu = clamp01((t - (a.special - 0.55)) / 1.1);
      tc.set(tu, Math.exp(-Math.max(0, t - a.special - 0.1) * 4) * (t > a.special - 0.05 ? 1 : 0));
      tc.group.rotation.y = 0.55 + 0.15 * Math.sin(t * 0.8);

      // overlays
      const sMul = C.env(t, 0.3, tCards[0], 0.3, 0.2);
      lAI.show(540, 300, C.env(t, a.ai - 0.1, tCards[0], 0.25, 0.2));
      if (sMul > 0.01) {
        const p = (v) => { const q = v.clone().project(camera); return { x: (q.x + 1) / 2 * 1080, y: (1 - q.y) / 2 * 1920 }; };
        const px = p(G.vec(0, 0.48, 0)), pe = p(G.vec(0, 0.2, 0));
        overlay.place(x, px.x, px.y, { anchor: 'c', opacity: sMul });
        overlay.place(eq, pe.x, pe.y, { anchor: 'c', opacity: sMul });
      } else { x.style.opacity = 0; eq.style.opacity = 0; }
      lYear.show(540, 360, C.env(t, a.year - 0.15, tBars[0], 0.2, 0.25));
      lTwo.show(540, 1230, C.env(t, a.two - 0.2, tBars[0] + 0.1, 0.25, 0.25));
      const sb = C.env(t, tBars[0], tBoom[0] + 0.05, 0.25, 0.2);
      overlay.place(bars, 540, 1260, { anchor: 'b', opacity: sb });
      const rise = ease.out(clamp01((t - tBars[0]) / (tBars[1] - tBars[0])));
      barEls[0].style.height = `${Math.round(280 * rise)}px`;
      barEls[1].style.height = `${Math.round(280 * (F.err_alexnet / F.err_second) * rise)}px`;
      lErr.show(540, 300, sb);
      lBoom.show(540, 330, C.env(t, a.boom - 0.1, tTensor[0] + 0.05, 0.25, 0.2));
      lTensor.show(540, 330, C.env(t, a.special - 0.2, end, 0.25, 0.2));
    },
  };
}
