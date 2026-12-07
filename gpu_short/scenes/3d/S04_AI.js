// S04_AI (v2) -- "And AI turned out to be exactly that kind of math, multiplying huge grids of numbers. So in 2012,
// researchers trained a neural network on two gaming cards and crushed a famous image contest. Now the biggest AIs train
// on tens of thousands of these chips at once."
// Grids A x B = C over a mirror floor, every cell of C lit at once (AI = MULTIPLYING GRIDS). A whip to 2012: two gaming
// cards on the floor, then the contest bars (26.2% vs 15.3%). A whip into a data-centre hall: down an aisle of glowing
// racks, then up above them all (24,576 GPUs, ONE AI CLUSTER).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';
import * as THREE from 'three';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = V.studio(renderer, pal, { floorY: 0, reflect: true });
  const camera = G.makeCam(32);
  // the grids
  const A = G.makeMatrix(pal, { n: 10, size: 0.5, seed: 1 }), B = G.makeMatrix(pal, { n: 10, size: 0.5, seed: 2 });
  const Cm = G.makeMatrix(pal, { n: 10, size: 0.72, seed: 3 });
  A.group.position.set(-0.3, 1.28, 0); B.group.position.set(0.3, 1.28, 0); Cm.group.position.set(0, 0.55, 0);
  st.scene.add(A.group, B.group, Cm.group);
  // 2012: two gaming cards standing on the floor
  const CXC = 5;
  const cards = [G.makeCard(pal, { lite: true }), G.makeCard(pal, { lite: true })];
  for (const [i, c] of cards.entries()) {
    c.group.scale.setScalar(0.3);
    c.group.position.set(CXC + (i ? 0.3 : -0.3), 0.46, 0);
    c.group.rotation.set(0, i ? -0.35 : 0.35, Math.PI / 2);
    V.shadows(c.group);
    st.scene.add(c.group);
  }
  // the hall
  const HX = 12;
  const hall = V.makeHall(pal, { rows: 7, perRow: 16 });
  hall.group.position.set(HX, 0, 0.5);
  st.scene.add(hall.group);

  const tMul = [a.grids - 0.1, a.grids + 0.9], tW1 = [a.year - 0.45, a.year - 0.05], tBars = [a.crushed - 0.25, a.crushed + 0.75];
  const tW2 = [a.now - 0.4, a.now + 0.05], tUp = [a.tens - 0.5, a.tens + 0.9], tOut = [a.vend - 0.05, end];
  const lAI = new C.Label(overlay, 'AI = multiplying grids<span class="sub">of numbers</span>', 'lab big');
  const lYear = new C.Label(overlay, '2012', 'year');
  const lTwo = new C.Label(overlay, `${F.alexnet_gpus} gaming cards`, 'lab big');
  const bars = overlay.el(`<div class="ecol"><span class="eval">${F.err_second}%</span><div class="ebar" style="background:#6b7380;height:0px"></div><span>Best of the rest</span></div>
      <div class="ecol"><span class="eval" style="color:var(--accent)">${F.err_alexnet}%</span><div class="ebar" style="background:var(--accent);height:0px"></div><span>Neural network</span></div>`, 'ebars');
  const barEls = bars.querySelectorAll('.ebar');
  const lErr = new C.Label(overlay, 'Mistakes, ImageNet 2012<span class="sub">lower is better</span>', 'lab');
  const lHall = new C.Label(overlay, `${F.cluster.toLocaleString('en-US')} GPUs<span class="sub">one AI cluster</span>`, 'lab big acc');
  const x = overlay.el('×', 'lab big');
  const eq = overlay.el('=', 'lab big');

  const cues = [[0.0, 'whoosh', -15], [tMul[0], 'zap', -9], [tW1[0], 'whoosh', -8], [a.year, 'hit', -6], [tBars[0], 'rise', -11, 0.9],
                [a.crushed + 0.3, 'ding', -8], [tW2[0], 'whoosh', -8], [tW2[1], 'servers', -15, tOut[0] - tW2[1]], [tUp[0], 'whoosh', -12],
                [tOut[0], 'whoosh', -10]];
  const K = [
    [0, { p: G.vec(0.3, 1.0, 4.8), t: G.vec(0, 0.7, 0) }],                 // the grids whole, above the caption band
    [tW1[0], { p: G.vec(-0.12, 0.95, 4.5), t: G.vec(0, 0.72, 0) }],
    [tW1[1], { p: G.vec(CXC + 0.3, 0.55, 5.4), t: G.vec(CXC, 0.04, 0) }, ease.inOut],   // both cards whole, high in frame
    [tBars[0] + 0.2, { p: G.vec(CXC + 0.1, 0.5, 5.2), t: G.vec(CXC, 0.02, 0) }],
    [tW2[0], { p: G.vec(CXC - 0.1, 0.5, 5.0), t: G.vec(CXC, 0.02, 0) }],
    [tW2[1], { p: G.vec(HX + 0.85, 1.05, 2.4), t: G.vec(HX + 0.85, 1.0, -4) }, ease.inOut],
    [tUp[0], { p: G.vec(HX + 0.85, 1.05, -2.6), t: G.vec(HX + 0.85, 1.0, -8) }],
    [tUp[1], { p: G.vec(HX + 2.5, 7.0, 4.5), t: G.vec(HX, 0.5, -4.5) }, ease.inOut],
    [tOut[0], { p: G.vec(HX + 2.2, 7.4, 4.0), t: G.vec(HX, 0.5, -4.5) }],
    [end, { p: G.vec(HX + 1.5, 9.5, 2.0), t: G.vec(HX, 0.5, -5.5) }, ease.in],
  ];
  const proj = (v) => { const q = v.clone().project(camera); return { x: (q.x + 1) / 2 * 1080, y: (1 - q.y) / 2 * 1920 }; };

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 2, msaa: 4, bg: pal.bg, grain: 0.022, vignette: 0.3, exposure: 1.2, bloom: 0.5, bloomThreshold: 0.9,
            dof: true, grade: { sat: 1.06, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: (t) => ((t > tW1[0] && t < tW1[1]) || (t > tW2[0] && t < tW2[1]) || (t > tUp[0] && t < tUp[1]) || t > tOut[0] ? 4 : 2),
    look(t) {
      const seg = t < (tW1[0] + tW1[1]) / 2 ? 0 : t < (tW2[0] + tW2[1]) / 2 ? 1 : 2;
      const fp = [G.vec(0, 0.85, 0), G.vec(CXC, 0.5, 0), t < tUp[0] ? G.vec(HX + 0.85, 1.0, -3) : G.vec(HX, 0.5, -4.5)][seg];
      return { focus: camera.position.distanceTo(fp), aperture: seg === 2 && t > tUp[0] ? 0.05 : 0.45, maxBlur: 18 };
    },
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      st.aim(seg(t) === 1 ? G.vec(CXC, 0.4, 0) : G.vec(0, 0.6, 0));
      st.key.position.set(seg(t) === 1 ? CXC - 3.2 : -3.2, 6.5, 5.5);
      // A x B = C: a row and a column sweep, then every cell of C at once
      const sweep = Math.floor(((t * 3) % 10 + 10) % 10);
      const mul = ramp(t, ...tMul);
      A.set((r) => (t > 0.6 && t < tMul[0] && r === sweep ? 1 : 0) + mul * 0.6);
      B.set((r, c) => (t > 0.6 && t < tMul[0] && c === sweep ? 1 : 0) + mul * 0.6);
      Cm.set((r, c) => (t < tMul[0] ? (t > 0.6 && r === sweep && c === sweep ? 1 : 0) : mul * (0.6 + 0.4 * Math.sin(t * 6 + r * 0.7 + c * 0.5))));
      for (const c of cards) c.set({ spin: t * 5 });
      hall.set(t, ramp(t, tW2[0], tW2[1] + 0.3));

      const sMul = C.env(t, 0.25, tW1[0] + 0.05, 0.3, 0.2);
      lAI.show(540, 300, C.env(t, a.ai - 0.1, tW1[0] + 0.05, 0.25, 0.2));
      if (sMul > 0.01) {
        const px = proj(G.vec(0, 1.28, 0)), pe = proj(G.vec(0, 0.96, 0));
        overlay.place(x, px.x, px.y, { anchor: 'c', opacity: sMul });
        overlay.place(eq, pe.x, pe.y, { anchor: 'c', opacity: sMul });
      } else { x.style.opacity = 0; eq.style.opacity = 0; }
      lYear.show(540, 300, C.env(t, a.year - 0.15, tBars[0], 0.2, 0.25));
      lTwo.show(540, 1240, C.env(t, a.two - 0.25, tBars[0] + 0.1, 0.25, 0.25));
      const sb = C.env(t, tBars[0], tW2[0] + 0.05, 0.25, 0.2);
      overlay.place(bars, 540, 1290, { anchor: 'b', opacity: sb });
      const rise = ease.out(clamp01((t - tBars[0]) / (tBars[1] - tBars[0])));
      barEls[0].style.height = `${Math.round(200 * rise)}px`;
      barEls[1].style.height = `${Math.round(200 * (F.err_alexnet / F.err_second) * rise)}px`;
      lErr.show(540, 300, sb);
      lHall.show(540, 330, C.env(t, a.tens - 0.15, end, 0.25, 0.2));
    },
  };
  function seg(t) { return t < (tW1[0] + tW1[1]) / 2 ? 0 : t < (tW2[0] + tW2[1]) / 2 ? 1 : 2; }
}
