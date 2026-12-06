// LookTest -- the v2 quality test (no narration): the card on a studio floor (spotlight, soft shadow, glossy mirror
// floor, softbox reflections), kinetic hook text from frame 1, an exploded view, a dive onto the die with depth of
// field, and a macro shot of the worker robots standing on the cores, all moving together.
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';
import * as THREE from 'three';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, end = data.timing.duration;
  const st = V.studio(renderer, pal, { floorY: -1.6, reflect: true });
  const camera = G.makeCam(32);
  const card = G.makeCard(pal);
  const pivot = G.heroCard(card);
  const die = G.makeDie(pal);
  card.pkg.add(die.group);
  die.group.position.z = 0.03;
  V.shadows(card.group);
  st.scene.add(pivot);
  const pic = die.picture();

  // the robots: 8 rows of 32 (one warp per row) standing on the die, facing the camera side (-y on the die)
  const rows = 8, per = 32;
  const bots = V.makeBots(pal, rows * per);
  const botRoot = new THREE.Group();
  botRoot.rotation.x = Math.PI / 2;                    // robots stand up off the die face (+z)
  botRoot.position.z = 0.0072;
  die.group.add(botRoot);
  botRoot.add(bots.group);
  const BS = 0.0115, gap = 0.0118, rowGap = 0.03;

  // a tight shadow light for the macro shot
  const macro = new THREE.DirectionalLight(0xfff0e0, 2.2);
  macro.castShadow = true;
  macro.shadow.mapSize.set(2048, 2048);
  macro.shadow.camera.left = macro.shadow.camera.bottom = -0.35;
  macro.shadow.camera.right = macro.shadow.camera.top = 0.35;
  macro.shadow.camera.near = 0.01; macro.shadow.camera.far = 4;
  macro.shadow.bias = -0.0002; macro.shadow.radius = 3;
  st.scene.add(macro, macro.target);

  pivot.updateMatrixWorld(true);
  const W = (x, y, z) => die.group.localToWorld(G.vec(x, y, z));
  const dieC = W(0, 0, 0), dieN = W(0, 0, 1).sub(dieC).normalize(), dieUp = W(0, 1, 0).sub(dieC).normalize();
  macro.position.copy(W(-0.6, 0.5, 1.2)); macro.target.position.copy(dieC); macro.target.updateMatrixWorld();

  const tExp = [0.95, 1.9], tDive = [1.75, 2.85], tMacro = [2.85, 3.35];
  const kin = new V.Kinetic(overlay, [['What'], ['happens'], ['inside', 'acc'], ['your'], ['graphics'], ['card?']]);
  const starts = [-1, -1, 0.12, 0.32, 0.5, 0.7];

  const CAM_A = { p: G.vec(2.6, 0.9, 10.5), t: G.vec(0.1, -0.35, 0.0) };
  const CAM_B = { p: G.vec(1.9, 0.55, 8.6), t: G.vec(0.05, -0.25, 0.0) };
  const CAM_C = { p: G.vec(2.1, 0.8, 6.4), t: G.vec(0.0, 0.0, 0.3) };
  const CAM_D = { p: dieC.clone().addScaledVector(dieN, 0.75).addScaledVector(dieUp, -0.2), t: dieC.clone() };
  const CAM_E = { p: W(0.02, -0.2, 0.06), t: W(0.0, 0.02, 0.012) };     // macro: low across the rows
  const CAM_F = { p: W(-0.03, -0.17, 0.05), t: W(0.005, 0.03, 0.012) };

  return {
    scene: st.scene, camera, cues: [],
    post: { ss: 1.0, samples: 4, msaa: 4, bg: pal.bg, grain: 0.022, vignette: 0.3, exposure: 1.25, bloom: 0.5, bloomThreshold: 0.9,
            dof: true, grade: { sat: 1.06, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: () => 4,
    look(t) {
      const fHero = camera.position.distanceTo(G.vec(0, 0, 0.2));
      const fDie = camera.position.distanceTo(dieC);
      const fBots = camera.position.distanceTo(W(0, -0.06, 0.012));
      const u = ramp(t, tDive[0], tDive[1]), m = ramp(t, tMacro[0], tMacro[1]);
      return { focus: lerp(lerp(fHero, fDie, u), fBots, m), aperture: lerp(lerp(0.35, 0.6, u), 1.6, m), maxBlur: 22 };
    },
    update(t) {
      camera.up.copy(t < tDive[0] ? G.vec(0, 1, 0) : G.vec(0, 1, 0).lerp(dieUp, ramp(t, tDive[0], tDive[1])).normalize());
      const tgt = G.camPath(camera, t, [[0, CAM_A], [tExp[0], CAM_B, ease.out], [tDive[0], CAM_C], [tDive[1], CAM_D, ease.inOut],
                                        [tMacro[1], CAM_E, ease.inOut], [end, CAM_F]]);
      st.frame(camera, tgt);
      st.aim(G.vec(0, -0.2, 0));
      // the exploded view: the two halves of the cover fly apart toward the camera, fans whirring
      const ex = V.back(1.3)(clamp01((t - tExp[0]) / (tExp[1] - tExp[0])));
      card.set({ open: 0, spin: t * 6 });
      for (const [i, h] of card.doors.entries()) {
        const sd = i ? 1 : -1;
        h.position.set(sd * (G.CARD.L / 2 + 0.42 * ex), 0, 0.1 + 0.62 * ex);
        h.rotation.y = sd * 0.32 * ex;
        h.visible = t < tDive[0] + 0.45;
      }
      // the cores: a wave of light, then the game picture
      const r = ramp(t, tExp[1] - 0.2, tDive[1], ease.out) * 1.7;
      die.paint((i, x, y, c) => { c.lerp(pic[i], 0.85); return clamp01((r - Math.hypot(x, y)) * 5) * 0.9; });
      // the robots: idle, then all together, the arms up on the beat (a warp moves in lockstep)
      const beat = t - (tMacro[1] + 0.25);
      bots.set((i, s) => {
        const row = Math.floor(i / per), k = i % per;
        s.x = (k - (per - 1) / 2) * gap; s.z = (row - 2) * rowGap; s.y = 0; s.s = BS * ramp(t, tDive[0] + 0.3, tDive[1] + 0.2, ease.out);
        s.ry = 0;
        const ph = beat > 0 ? Math.sin(Math.PI * clamp01(beat / 0.45)) : 0;
        s.arm = 2.6 * ph;
        s.hop = 0.12 * ph;
        s.step = 0.25 * Math.sin(t * 7 + row * 0.6) * (1 - ph);
      });
      kin.show(540, 380, t, starts, tDive[0] - 0.1);
    },
  };
}
