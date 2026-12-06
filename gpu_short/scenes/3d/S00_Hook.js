// S00_Hook -- "This chip does more math than every person on Earth combined, and it was built for video games."
// Frame 1 is already moving: the graphics card, fans spinning, a light sweep, and the hook on screen (MORE MATH THAN
// 8.2 BILLION PEOPLE). The cover opens like two doors and the camera dives onto the die: 16,384 cores ignite from the
// centre while a counter races to 82.6 TRILLION a second. On "video games" the lit cores turn into a game picture.
// The first frame is also S05's last (the loop).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = G.techStage(renderer, pal);
  const camera = G.makeCam();
  const card = G.makeCard(pal);
  const pivot = G.heroCard(card);
  const die = G.makeDie(pal);
  card.pkg.add(die.group);
  die.group.position.z = 0.03;
  st.scene.add(pivot);
  const pic = die.picture();

  const tOpen = [0.78, 1.42], tDive = [0.72, 1.75], tIgnite = [1.55, 2.6], tCount = [1.6, 2.75], tPic = [a.built - 0.1, a.games + 0.1];
  const hook = new C.Label(overlay, '<span class="l1">More math than</span><span class="l2">8.2 billion people</span>', 'hook');
  const count = new C.Label(overlay, '<span class="big">0</span><span class="unit">calculations every second</span><span class="fine">if every person did 1 sum a second</span>', 'count');
  const big = count.el.querySelector('.big');
  const games = new C.Label(overlay, 'Built for games', 'lab big');

  const cues = [[0, 'hum', -16, tDive[1]], [tOpen[0] - 0.05, 'whoosh', -8], [tIgnite[0], 'powerup', -9], [tCount[0], 'ticks', -18, tCount[1] - tCount[0]],
                [tCount[1], 'blip', -12], [tPic[0], 'sweep', -11], [a.games, 'blip', -14]];

  // the die's centre in world space, for the dive
  pivot.updateMatrixWorld(true);
  const dieC = die.group.localToWorld(G.vec(0, 0, 0));
  const dieN = die.group.localToWorld(G.vec(0, 0, 1)).sub(dieC).normalize();
  const dieUp = die.group.localToWorld(G.vec(0, 1, 0)).sub(dieC).normalize();
  const close = { p: dieC.clone().addScaledVector(dieN, 1.32).addScaledVector(dieUp, -0.04), t: dieC.clone().addScaledVector(dieUp, -0.04) };
  const closer = { p: dieC.clone().addScaledVector(dieN, 1.18).addScaledVector(dieUp, -0.03), t: dieC.clone().addScaledVector(dieUp, -0.03) };
  const push = { p: G.CAM0.p.clone().lerp(dieC, 0.12), t: G.CAM0.t.clone().lerp(dieC, 0.3) };

  const fmtT = (v) => (v >= 1e12 ? `${(v / 1e12).toFixed(1)} trillion` : v >= 1e9 ? `${Math.round(v / 1e9)} billion` : `${Math.round(v / 1e6)} million`);

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 1, msaa: 4, bg: pal.bg, grain: 0.025, vignette: 0.32, exposure: 1.0, bloom: 0.55, bloomThreshold: 0.85 },
    blurSamples: (t) => (t > tDive[0] && t < tDive[1] ? 3 : 1),
    update(t) {
      camera.up.copy(t < tDive[0] ? G.vec(0, 1, 0) : G.vec(0, 1, 0).lerp(dieUp, ramp(t, ...tDive)).normalize());
      const tgt = G.camPath(camera, t, [[0, G.CAM0], [tDive[0], push], [tDive[1], close, ease.inOut], [end, closer]]);
      st.frame(camera, tgt);
      st.sweep(((t * 0.22) % 1 + 1) % 1);
      card.set({ open: ramp(t, ...tOpen), spin: t * 4.2 });

      // the cores: dark, then a wave of light from the centre, then the game picture
      const r = ramp(t, ...tIgnite, ease.out) * 1.6;
      const pu = clamp01((t - tPic[0]) / (tPic[1] - tPic[0]));
      die.paint((i, x, y, c) => {
        const d = Math.hypot(x, y);
        let g = clamp01((r - d) * 6) * (0.85 + 0.35 * Math.sin(t * 9 + i * 0.37));
        const front = 1 - y * 0.5 - 0.5;                    // 0 at the top, 1 at the bottom
        const k = clamp01((pu * 1.4 - front) * 5);
        if (k > 0) { c.lerp(pic[i], k); g = lerp(g, 1.05, k); }
        return g;
      });

      hook.show(540, 360, C.env(t, -1, a.games + 0.2, 0.01, 0.35));
      const cu = ease.inOut(clamp01((t - tCount[0]) / (tCount[1] - tCount[0])));
      big.textContent = fmtT(Math.max(1e6, F.tflops * 1e12 * cu * cu));
      count.show(540, 1170, C.env(t, tCount[0] - 0.1, tPic[0] + 0.15, 0.2, 0.25));
      games.show(540, 1200, C.env(t, a.built + 0.1, end, 0.25, 0.2));
    },
  };
}
