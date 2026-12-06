// S01_Cores -- "That's because a CPU has a few big, clever cores that race through jobs one at a time, while a GPU has
// thousands of tiny cores that all work at once."
// Split screen. Top: the CPU die, 16 big cores, each pulling jobs from its own queue one after another (CPU · 16 CORES).
// Bottom: the GPU die, every one of its 16,384 cores firing on the same beat (GPU · 16,384 CORES).
import { ramp, ease, lerp, clamp01 } from '/scenes/web/runtime.js';
import * as C from './lib/cut.js';
import * as G from './lib/gpu.js';
import * as THREE from 'three';

export async function setup({ renderer, data, overlay }) {
  const pal = data.palette, a = data.a, end = data.timing.duration, F = data.facts;
  const st = G.techStage(renderer, pal);
  const camera = G.makeCam();
  const cpu = G.makeCPU(pal);
  const gpu = G.makeDie(pal);
  cpu.group.position.set(0, 0.62, 0);
  gpu.group.position.set(0, 0.0, 0);
  for (const g of [cpu.group, gpu.group]) g.rotation.set(-0.16, 0.2, 0);
  st.scene.add(cpu.group, gpu.group);

  // the CPU's job queues: six little blocks beside each core, fed in one by one
  const Q = 3, jobs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 0.022),
    new THREE.MeshPhysicalMaterial({ color: new THREE.Color(pal.cpu_core), emissive: new THREE.Color(pal.cpu_core), emissiveIntensity: 1.6, roughness: 0.4 }), 16 * Q);
  jobs.frustumCulled = false;
  cpu.group.add(jobs);
  const m4 = new THREE.Matrix4();
  const coreXY = cpu.cores.map((c) => [c.position.x, c.position.y]);

  const tIn = [0.0, 0.7], tCPU = [a.few - 0.2, a.gpu - 0.2], tGPU = [a.thousands - 0.25, end];
  const lCPU = new C.Label(overlay, `CPU <span style="opacity:.6">·</span> ${F.cpu_cores} cores`, 'lab big');
  const lGPU = new C.Label(overlay, `GPU <span style="opacity:.6">·</span> ${F.gpu_cores.toLocaleString('en-US')} cores`, 'lab big acc');
  const rate = 3.2;                                   // jobs per second per CPU core

  const cues = [[0.0, 'whoosh', -16], [a.cpu, 'blip', -14], [tCPU[0] + 0.1, 'jobs', -15, tCPU[1] - tCPU[0]], [a.thousands, 'powerup', -10],
                [a.once - 0.05, 'zap', -8], [a.once + 0.42, 'zap', -12]];
  const K = [[0, { p: G.vec(0.22, 0.16, 4.2), t: G.vec(0, 0.085, 0) }], [end, { p: G.vec(0.1, 0.12, 3.95), t: G.vec(0, 0.085, 0) }]];

  return {
    scene: st.scene, camera, cues,
    post: { ss: 1.0, samples: 1, msaa: 4, bg: pal.bg, grain: 0.025, vignette: 0.32, exposure: 1.0, bloom: 0.5, bloomThreshold: 0.85 },
    blurSamples: () => 1,
    update(t) {
      const tgt = G.camPath(camera, t, K);
      st.frame(camera, tgt);
      const sIn = ease.out(ramp(t, ...tIn));
      cpu.group.scale.setScalar(Math.max(1e-3, sIn * 0.8));
      gpu.group.scale.setScalar(Math.max(1e-3, sIn));

      // CPU: each core takes one job at a time
      const on = ramp(t, tCPU[0], tCPU[0] + 0.3);
      const glows = [];
      for (let k = 0; k < 16; k++) {
        const ph = (k * 0.137) % 1;
        const u = (t - tCPU[0]) * rate + ph;
        const frac = ((u % 1) + 1) % 1;
        glows.push(on * (0.25 + 1.0 * Math.exp(-frac * 5)));
        const [cx, cy] = coreXY[k];
        const side = cy > 0 ? 1 : -1;
        for (let q = 0; q < Q; q++) {                 // a conveyor: each job slides in, the next one follows
          const off = (((q - u) % Q) + Q) % Q;
          const sc = on * Math.min(1, off / 0.35) + 1e-4;
          m4.makeScale(sc, sc, sc);
          m4.setPosition(cx, cy + side * (0.135 + off * 0.03), 0.03);
          jobs.setMatrixAt(k * Q + q, m4);
        }
      }
      jobs.instanceMatrix.needsUpdate = true;
      cpu.set(glows);

      // GPU: every core at once, on one beat
      const gOn = ramp(t, tGPU[0], tGPU[0] + 0.25);
      const beat = (tt) => Math.exp(-((((tt - a.once) * 2.4) % 1 + 1) % 1) * 4);
      gpu.paint(() => gOn * (0.45 + 0.75 * beat(t)));

      lCPU.show(540, 780, C.env(t, a.cpu - 0.1, end, 0.25, 0.2));
      lGPU.show(540, 1262, C.env(t, a.gpu - 0.05, end, 0.25, 0.2));
    },
  };
}
