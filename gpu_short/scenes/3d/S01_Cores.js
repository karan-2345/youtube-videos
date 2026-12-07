// S01_Cores (v2) -- "Inside, 16 thousand tiny workers wake up at once. By contrast, your computer's main chip, the CPU,
// has only about 16, but they're geniuses that can do any job, one after another. Meanwhile, the graphics card's
// workers can only do simple math, but they all do it at the same time."
// Flying low over the robot rows on the GPU die (they jump up together: GPU · 16,384 WORKERS). A whip pan across the
// motherboard to the CPU: 16 big amber "genius" robots, each taking a different job, one after another
// (CPU · 16 GENIUSES). A whip back: the crowd stamps on one beat and a "+1" pops over every head (SIMPLE MATH, ALL AT
// ONCE). The camera cranes up (S02 goes on).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';
import * as V from './lib/gpu2.js';
import * as THREE from 'three';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = V.studio(renderer, pal, { spot: false });
  const camera = G.makeCam(32);
  // the motherboard
  const pcbTex = G.pcbTexture(pal, 7);
  pcbTex.wrapS = pcbTex.wrapT = THREE.RepeatWrapping;
  pcbTex.repeat.set(4, 4);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.55, metalness: 0.15 }));
  board.rotation.x = -Math.PI / 2;
  board.receiveShadow = true;
  st.scene.add(board);
  // the GPU die, flat, with its crowd
  const die = G.makeDie(pal);
  die.group.rotation.x = -Math.PI / 2;
  die.group.position.y = 0.012;
  st.scene.add(die.group);
  const pic = die.picture();
  const rows = 12, per = 32, BS = 0.0115, gap = 0.0118, rowGap = 0.024;
  const crowd = V.makeBots(pal, rows * per);
  crowd.group.position.y = 0.012 + 0.0072;
  st.scene.add(crowd.group);
  const pops = V.makePops(pal, rows * per);
  st.scene.add(pops.mesh);
  // the CPU die, flat, with 16 geniuses on its cores
  const CX = 1.25;
  const cpu = G.makeCPU(pal);
  cpu.group.rotation.x = -Math.PI / 2;
  cpu.group.position.set(CX, 0.012, 0);
  st.scene.add(cpu.group);
  const genius = V.makeBots(pal, 16, { visor: pal.cpu_core, shell: '#f3ead8' });
  st.scene.add(genius.group);
  cpu.group.updateMatrixWorld(true);
  const corePos = cpu.cores.map((c) => cpu.group.localToWorld(c.position.clone()));
  const jobs = V.makeJobs(pal, 16);
  st.scene.add(jobs.group);
  const jobGeos = jobs.meshes.slice(0, 5).map((m) => m.geometry), jobCols = ['#4fe3c6', '#ffd166', '#ff7a9a', '#8fd3ff', '#b48cff'].map((h) => new THREE.Color(h));
  // shadow lights, one per island
  const lightOver = (x) => {
    const l = new THREE.DirectionalLight(0xfff0e0, 2.4);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.camera.left = l.shadow.camera.bottom = -0.32;
    l.shadow.camera.right = l.shadow.camera.top = 0.32;
    l.shadow.camera.near = 0.05; l.shadow.camera.far = 3;
    l.shadow.bias = -0.0002; l.shadow.radius = 3;
    l.position.set(x - 0.5, 1.2, 0.6);
    l.target.position.set(x, 0, 0);
    st.scene.add(l, l.target);
    l.target.updateMatrixWorld();
  };
  lightOver(0);
  lightOver(CX);

  const tWhip1 = [a.contrast - 0.15, a.contrast + 0.4], tWhip2 = [a.meanwhile - 0.2, a.meanwhile + 0.35], tCrane = [a.vend - 0.1, end];
  const lGPU = new C.Label(overlay, `GPU <span style="opacity:.6">·</span> ${F.gpu_cores.toLocaleString('en-US')} workers`, 'lab big');
  const lCPU = new C.Label(overlay, `CPU <span style="opacity:.6">·</span> ${F.cpu_cores} geniuses`, 'lab big');
  const lAll = new C.Label(overlay, 'Simple math, all at once', 'lab big acc');
  const beat0 = a.simple - 0.6, BEAT = 0.6;

  const cues = [[0.0, 'whoosh', -15], [a.wake - 0.05, 'pop', -10], [a.wake, 'powerup', -13], [tWhip1[0], 'whoosh', -8],
                [a.cpu - 0.6, 'jobs', -16, tWhip2[0] - a.cpu + 0.6], [tWhip2[0], 'whoosh', -8],
                ...Array.from({ length: 8 }, (_, k) => [beat0 + k * BEAT + 0.18, 'march', -12, 0.2]).filter((r) => r[0] < end - 0.3),
                [tCrane[0], 'whoosh', -12]];
  const K = [
    [0, { p: G.vec(0, 0.045, 0.22), t: G.vec(0, 0.02, -0.12) }],
    [a.wake + 0.6, { p: G.vec(0.02, 0.09, 0.2), t: G.vec(0, 0.015, -0.04) }],
    [tWhip1[0], { p: G.vec(0.05, 0.11, 0.21), t: G.vec(0.02, 0.015, -0.03) }],
    [tWhip1[1], { p: G.vec(CX + 0.38, 0.1, 0.25), t: G.vec(CX - 0.06, 0.03, -0.03) }, ease.inOut],
    [tWhip2[0], { p: G.vec(CX + 0.3, 0.13, 0.31), t: G.vec(CX - 0.1, 0.03, 0.0) }],
    [tWhip2[1], { p: G.vec(-0.04, 0.1, 0.2), t: G.vec(0, 0.015, -0.03) }, ease.inOut],
    [tCrane[0], { p: G.vec(0.03, 0.13, 0.2), t: G.vec(0, 0.012, -0.04) }],
    [end, { p: G.vec(0.0, 0.32, 0.14), t: G.vec(0, 0.0, -0.06) }, ease.in],
  ];
  const q = new THREE.Quaternion(), tmp = new THREE.Vector3();

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 2, msaa: 4, bg: pal.bg, grain: 0.022, vignette: 0.3, exposure: 1.2, bloom: 0.5, bloomThreshold: 0.9,
            dof: true, grade: { sat: 1.06, contrast: 1.06, ca: 0.01, shadows: '#06121a', highlights: '#1c140a', split: 0.25 } },
    blurSamples: (t) => ((t > tWhip1[0] && t < tWhip1[1]) || (t > tWhip2[0] && t < tWhip2[1]) || t > tCrane[0] ? 4 : 2),
    look(t) {
      const onCPU = t > (tWhip1[0] + tWhip1[1]) / 2 && t < (tWhip2[0] + tWhip2[1]) / 2;
      const f = camera.position.distanceTo(onCPU ? G.vec(CX + 0.1, 0.03, 0.05) : G.vec(0, 0.02, 0.04));
      return { focus: f, aperture: onCPU ? 0.9 : 1.2, maxBlur: 20 };
    },
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      die.paint((i, x, y, c) => { c.lerp(pic[i], 0.85); return 0.9; });
      // the crowd: awake, jumping together on "wake up", then stamping on one beat
      const jump = Math.sin(Math.PI * clamp01((t - a.wake + 0.05) / 0.45));
      const bt = t - beat0, bu = bt > 0 ? (bt % BEAT) / BEAT : -1;
      const stamp = bu >= 0 ? Math.sin(Math.PI * clamp01(bu / 0.35)) : 0;
      camera.getWorldQuaternion(q);
      crowd.set((i, s) => {
        const row = Math.floor(i / per), k = i % per;
        s.x = (k - (per - 1) / 2) * gap; s.z = 0.12 - row * rowGap; s.s = BS;
        s.hop = 0.18 * jump + 0.05 * stamp;
        s.arm = 2.6 * jump + 2.2 * stamp;
        s.step = 0.2 * Math.sin(t * 6 + row * 0.7 + k * 0.3) * (1 - jump) * (bu < 0 ? 1 : 0);
        s.glow = 1;
        const pop = bu >= 0 ? Math.max(0, 1 - Math.abs(bu - 0.4) / 0.35) : 0;
        tmp.set(s.x, 0.012 + 0.0072 + BS * (1.25 + 0.6 * bu), s.z);
        pops.place(i, tmp, BS * 0.9, pop * ramp(t, a.simple - 0.3, a.simple), q);
      });
      pops.done();
      // the geniuses: each takes a job, works on it, sends it away, takes the next
      genius.set((i, s) => {
        const P = corePos[i];
        s.x = P.x; s.y = P.y + 0.007; s.z = P.z; s.s = 0.034; s.ry = 0;
        const u = (t - a.contrast) * 0.85 + (i * 0.37) % 1;
        const f = ((u % 1) + 1) % 1;
        s.arm = 1.2 + 0.5 * Math.sin(f * Math.PI * 6) * (f > 0.25 && f < 0.7 ? 1 : 0);
        s.glow = 1;
      });
      for (const [i, m] of jobs.meshes.entries()) {
        const P = corePos[i];
        const u = (t - a.contrast) * 0.85 + (i * 0.37) % 1;
        const n = Math.floor(u), f = u - n;
        const k = ((n + i) % 5 + 5) % 5;
        m.geometry = jobGeos[k];
        m.material.color.copy(jobCols[k]); m.material.emissive.copy(jobCols[f > 0.6 ? (k + 2) % 5 : k]);
        const hand = G.vec(P.x, P.y + 0.034 * 1.15, P.z + 0.012);
        if (f < 0.25) m.position.lerpVectors(G.vec(P.x - 0.05, P.y + 0.16, P.z + 0.03), hand, ease.out(f / 0.25));
        else if (f < 0.7) m.position.copy(hand);
        else m.position.lerpVectors(hand, G.vec(P.x + 0.06, P.y + 0.15, P.z - 0.02), ease.in((f - 0.7) / 0.3));
        m.rotation.set(t * 2 + i, t * 3 + i * 0.5, 0);
        m.scale.setScalar(0.011 * (f > 0.25 && f < 0.7 ? 1 + 0.15 * Math.sin(f * 40) : 1));
        m.visible = t > tWhip1[0];
      }
      lGPU.show(540, 330, C.env(t, a.workers - 0.15, tWhip1[0] + 0.1, 0.25, 0.25));
      lCPU.show(540, 330, C.env(t, a.cpu - 0.2, tWhip2[0] + 0.1, 0.25, 0.25));
      lAll.show(540, 330, C.env(t, a.simple - 0.15, end, 0.25, 0.2));
    },
  };
}
