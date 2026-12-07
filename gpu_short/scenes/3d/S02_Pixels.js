// S02_Pixels (v2) -- "And that's perfect for games, because every frame is millions of pixels, and each worker colors
// about 500 of them, 60 times a second."
// A stadium card stunt: the robots raise coloured tiles in a wave, the camera cranes up and the tiles make the game
// picture (8,294,400 PIXELS IN ONE 4K FRAME). One robot is singled out (ABOUT 500 PIXELS EACH). The picture starts to
// move, frame after frame (X 60 EVERY SECOND); the camera dives into it (S03 goes on).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';
import * as THREE from 'three';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = V.studio(renderer, pal, { spot: false });
  const camera = G.makeCam(32);
  const S = V.makeStadium(pal);
  st.scene.add(S.group);
  const key = new THREE.DirectionalLight(0xfff0e0, 2.0);
  key.position.set(-0.8, 2.5, 1.2);
  st.scene.add(key);

  const hero = 36 * 18 + 30;                       // the robot we single out (near the middle)
  const tWave = [0.25, 2.2], tCrane = [1.1, a.millions + 0.1], tDip = [a.each - 0.3, a.about + 0.2], tBack = [a.about + 0.5, a.times + 0.1];
  const tAnim = a.times - 0.35, tPush = [a.vend - 0.05, end];
  const lPx = new C.Label(overlay, `${F.px_4k.toLocaleString('en-US')} pixels<span class="sub">in one 4K frame</span>`, 'lab big');
  const lEach = new C.Label(overlay, `About ${F.px_per_core} pixels each`, 'lab big acc');
  const lSixty = new C.Label(overlay, `x ${F.fps} every second`, 'lab big');

  const cues = [[0.0, 'whoosh', -15], [tWave[0], 'jobs', -18, tWave[1] - tWave[0]], [tCrane[0], 'whoosh', -12], [a.millions, 'blip', -10],
                [tDip[0], 'whoosh', -14], [a.each, 'pop', -8], [tAnim, 'ticks', -15, tPush[0] - tAnim], [tPush[0], 'whoosh', -10]];
  // cameras: low over the front rows, then high above the whole picture (up = the far side)
  const low = { p: G.vec(0.0, 0.07, 0.42), t: G.vec(0, 0.02, 0.2) };
  const high = { p: G.vec(0.0, 3.35, 0.05), t: G.vec(0, 0, 0.0) };
  const hp = new THREE.Vector3();
  const K = () => {
    const s = {}; S.place(hero, s); hp.set(s.x, 0.03, s.z);
    return [[0, low], [tCrane[0], { p: G.vec(0.0, 0.16, 0.48), t: G.vec(0, 0.02, 0.15) }], [tCrane[1], high, ease.inOut], [tDip[0], high],
            [tDip[1], { p: hp.clone().add(G.vec(0.04, 0.18, 0.16)), t: hp.clone() }, ease.inOut], [tBack[1], high, ease.inOut],
            [tPush[0], { p: G.vec(0.0, 3.1, 0.04), t: G.vec(0, 0, 0) }], [end, { p: G.vec(0.0, 1.1, 0.02), t: G.vec(0, 0, 0) }, ease.in]];
  };
  const keys = K();
  const px = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * 1080, y: (1 - p.y) / 2 * 1920 }; };

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 2, msaa: 4, bg: pal.bg, grain: 0.02, vignette: 0.3, exposure: 1.2, bloom: 0.45, bloomThreshold: 0.95,
            dof: true, grade: { sat: 1.08, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: (t) => ((t > tCrane[0] && t < tCrane[1]) || (t > tDip[0] && t < tDip[1]) || (t > tBack[0] && t < tBack[1]) || t > tPush[0] ? 3 : 2),
    look(t) {
      const close = t < tCrane[0] + 0.6 || (t > tDip[0] + 0.3 && t < tBack[0] + 0.3);
      return { focus: camera.position.distanceTo(close && t > tDip[0] ? hp : G.vec(0, 0.02, close ? 0.2 : 0)), aperture: close ? (t > tDip[0] ? 0.3 : 0.8) : 0.05, maxBlur: 18 };
    },
    update(t) {
      camera.up.set(0, 1, 0);
      if (t > tCrane[0]) camera.up.set(0, 1, 0).lerp(G.vec(0, 0, -1), ramp(t, tCrane[0], tCrane[1])).normalize();
      const tgt = G.camPath(camera, t, keys);
      st.frame(camera, tgt);
      // which frame of the game is up: still until "60 times a second", then 15 new frames a second
      const fk = t < tAnim ? 0 : Math.floor((t - tAnim) * 15) % 8;
      const pix = S.frames[fk];
      S.bots.set((i, s) => {
        const [c, r] = S.place(i, s);
        const w = clamp01((t - tWave[0] - (S.m - 1 - r) * 0.04 - Math.abs(c - 32) * 0.004) / 0.35);
        s.tile = ease.out(w); s.tilt = Math.PI / 2 * ease.inOut(w) + 0.0;
        s.arm = 2.9 * ease.out(w);
        s.glow = 0.7 + 0.3 * w;
        s.hop = i === hero ? 0.25 * Math.sin(Math.PI * clamp01((t - a.each) / 0.4)) : 0;
        const flash = i === hero ? 0.8 * Math.sin(Math.PI * clamp01((t - a.each) / 0.6)) : 0;
        const col = pix[r * S.n + c];
        S.bots.setTile(i, flash > 0 ? col.clone().lerp(new THREE.Color(2, 2, 2), flash) : col, 0, 0);
      });
      S.bots.tilesDirty();
      lPx.show(540, 330, C.env(t, a.millions - 0.15, tDip[0] + 0.1, 0.25, 0.25));
      const hs = px(hp);
      lEach.show(540, 330, C.env(t, a.each - 0.1, tBack[0] + 0.2, 0.25, 0.25), camera, hp);
      lSixty.show(540, 330, C.env(t, a.times - 0.2, end, 0.25, 0.2));
      void hs;
    },
  };
}
