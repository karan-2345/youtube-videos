// S00_Hook (v2) -- "This is what happens inside your graphics card every time you press play."
// Frame 1 moves: the card on a mirror floor rushes toward us with WHAT HAPPENS on screen. The cover bursts into its
// layers, the camera dives onto the die, and the cores turn out to be rows of little robots, asleep. On "press play"
// a play button pops and their visors light up in a wave. The camera starts to fly forward over the rows (S01 goes on).
// The first frame is also S05's last (the loop).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration;
  const H = V.heroSet(renderer, pal);
  const { st, card, die, pic, bots, W, dieC, dieN, dieUp } = H;
  const camera = G.makeCam(32);

  const tPush = [0, 0.95], tExp = [0.85, 1.7], tDive = [1.65, 2.75], tMacro = [2.75, 3.2], tWake = [a.play - 0.05, a.play + 0.5];
  const kin = new V.Kinetic(overlay, [['What'], ['happens'], ['inside', 'acc'], ['your'], ['graphics'], ['card?']]);
  const starts = [-1, -1, a.inside - 0.12, a.inside + 0.22, a.card - 0.12, a.card + 0.15];
  const play = V.playIcon(overlay);

  const cues = [[0.0, 'whoosh', -12], [0.0, 'hum', -18, tDive[1]], [tExp[0], 'burst', -9], [tDive[0], 'whoosh', -10],
                [a.play - 0.05, 'blip', -9], [a.play, 'powerup', -10], [end - 0.45, 'whoosh', -14]];

  const CAM_B = { p: G.vec(1.9, 0.55, 8.6), t: G.vec(0.05, -0.25, 0.0) };
  const CAM_C = { p: G.vec(2.1, 0.8, 6.4), t: G.vec(0.0, 0.0, 0.3) };
  const CAM_D = { p: dieC.clone().addScaledVector(dieN, 0.75).addScaledVector(dieUp, -0.2), t: dieC.clone() };
  const CAM_E = { p: W(0.02, -0.21, 0.06), t: W(0.0, 0.02, 0.012) };       // macro: low across the rows
  const CAM_F = { p: W(0.0, -0.16, 0.05), t: W(0.0, 0.06, 0.012) };
  const CAM_G = { p: W(0.0, -0.11, 0.048), t: W(0.0, 0.11, 0.012) };       // starting to fly forward

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 2, msaa: 4, bg: pal.bg, grain: 0.022, vignette: 0.3, exposure: 1.25, bloom: 0.5, bloomThreshold: 0.9,
            dof: true, grade: { sat: 1.06, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: (t) => (t < tPush[1] || (t > tExp[0] && t < tDive[1] + 0.2) || t > end - 0.5 ? 4 : 2),
    look(t) {
      const fHero = camera.position.distanceTo(G.vec(0, 0, 0.2));
      const fDie = camera.position.distanceTo(dieC);
      const fBots = camera.position.distanceTo(W(0, -0.05, 0.012));
      const u = ramp(t, tDive[0], tDive[1]), m = ramp(t, tMacro[0], tMacro[1]);
      return { focus: lerp(lerp(fHero, fDie, u), fBots, m), aperture: lerp(lerp(0.35, 0.6, u), 1.5, m), maxBlur: 22 };
    },
    update(t) {
      camera.up.copy(t < tDive[0] ? G.vec(0, 1, 0) : G.vec(0, 1, 0).lerp(dieUp, ramp(t, tDive[0], tDive[1])).normalize());
      const tgt = G.camPath(camera, t, [[0, V.CAM_A], [tPush[1], CAM_B, ease.out], [tDive[0], CAM_C], [tDive[1], CAM_D, ease.inOut],
                                        [tMacro[1], CAM_E, ease.inOut], [end - 0.5, CAM_F], [end, CAM_G, ease.in]]);
      st.frame(camera, tgt);
      st.aim(G.vec(0, -0.2, 0));
      // the cover bursts into its two halves, which fly apart toward the camera
      const ex = V.back(1.3)(clamp01((t - tExp[0]) / (tExp[1] - tExp[0])));
      card.set({ open: 0, spin: t * 6 });
      for (const [i, h] of card.doors.entries()) {
        const sd = i ? 1 : -1;
        h.position.set(sd * (G.CARD.L / 2 + 0.42 * ex), 0, 0.1 + 0.62 * ex);
        h.rotation.y = sd * 0.32 * ex;
        h.visible = t < tDive[0] + 0.45;
      }
      // the cores glow faintly under the sleeping robots, then brighten when they wake
      const wake = ramp(t, ...tWake);
      die.paint((i, x, y, c) => { c.lerp(pic[i], 0.85); return (0.25 + 0.65 * wake) * clamp01((ramp(t, tExp[1] - 0.2, tDive[1], ease.out) * 1.7 - Math.hypot(x, y)) * 5); });
      // the robots: asleep (heads bowed, visors dark); on "play" they wake from the front row back
      bots.set((i, s) => {
        const [row] = H.place(i, s);
        s.s *= ramp(t, tDive[0] + 0.3, tDive[1] + 0.2, ease.out);
        const w = clamp01((t - a.play - row * 0.04) / 0.3);
        s.glow = w;
        s.nod = 0.55 * (1 - ease.out(w));
        s.hop = 0.1 * Math.sin(Math.PI * w);
        s.arm = 0.3 * Math.sin(Math.PI * w);
      });
      kin.show(540, 380, t, starts, tDive[0] + 0.1);
      const pp = clamp01((t - (a.play - 0.1)) / 0.25);
      const po = pp * (1 - clamp01((t - a.play - 0.45) / 0.25));
      overlay.place(play, 540, 820, { anchor: 'c', opacity: po });
      play.style.transform += ` scale(${0.6 + 0.4 * V.back(2)(pp) + 0.25 * clamp01((t - a.play - 0.3) / 0.4)})`;
    },
  };
}
