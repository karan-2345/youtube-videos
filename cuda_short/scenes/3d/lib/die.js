// scenes/3d/lib/die.js -- inside the chip: a silicon die seen like a city at night. 170 SMs (streaming
// multiprocessors) of 128 cores each = 21,760 cores, as in the biggest gaming card; an L2 cache strip down the middle,
// memory interfaces round the edges, data pulses running along the streets, the package substrate with 16 memory
// chips around it.
//   buildDie() -> { group, U (core uniforms), coreCount, smCenters[], pulses, setPulse(t, k), toWorld(x, z) }
// Core light is driven in the shader: U.uBase (all dim), U.uWave (radial wave radius), U.uFire (neuron-like random
// firing), U.uCount (cores lit in index order, 0..1), U.uFlash, U.uTime, U.uHot (one SM highlighted), U.uRows.
import * as THREE from 'three';
import { canvasTex, mulberry, NOISE } from './common.js';

export const DIE = { W: 12.6, D: 12.6, COLS: 10, ROWS: 17, SMW: 1.0, SMD: 0.6, GAPX: 0.16, GAPZ: 0.07, L2: 0.7 };

function dieTex() {
  const r = mulberry(17);
  return canvasTex(2048, 2048, (g, w, h) => {
    // silicon: deep blue-violet with faint diagonal grain
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#141A2A'); gr.addColorStop(0.5, '#0E1322'); gr.addColorStop(1, '#171D30');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // fine routing: thin orthogonal traces everywhere
    for (let i = 0; i < 6000; i++) {
      const x = r() * w, y = r() * h, len = 8 + r() * 90, horiz = r() < 0.5;
      g.strokeStyle = `rgba(${120 + r() * 80},${140 + r() * 60},${200},${0.06 + r() * 0.1})`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(horiz ? x + len : x, horiz ? y : y + len); g.stroke();
    }
    // memory interface (PHY) teeth along all four edges
    g.fillStyle = 'rgba(200,170,110,0.55)';
    for (let k = 0; k < 64; k++) {
      const p = 60 + k * (w - 120) / 64;
      g.fillRect(p, 10, 14, 40); g.fillRect(p, h - 50, 14, 40); g.fillRect(10, p, 40, 14); g.fillRect(w - 50, p, 40, 14);
    }
    // the L2 cache strip down the middle: dense regular SRAM banks
    const cx = w / 2, sw = w * 0.05;
    for (let y = 70; y < h - 70; y += 6) { g.fillStyle = (Math.floor(y / 6) % 2) ? 'rgba(110,130,190,0.35)' : 'rgba(60,70,110,0.35)'; g.fillRect(cx - sw / 2, y, sw, 4); }
    for (let y = 70; y < h - 70; y += 96) { g.fillStyle = 'rgba(180,200,255,0.25)'; g.fillRect(cx - sw / 2, y, sw, 3); }
  });
}

export function buildDie() {
  const { COLS, ROWS, SMW, SMD, GAPX, GAPZ, L2 } = DIE;
  const group = new THREE.Group();
  const gridW = COLS * SMW + (COLS - 1) * GAPX + L2, gridD = ROWS * SMD + (ROWS - 1) * GAPZ;
  // ---- package substrate and memory chips
  const subM = new THREE.MeshStandardMaterial({ color: '#0D1411', roughness: 0.6, metalness: 0.2 });
  const sub = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 34), subM); sub.position.y = -0.62; sub.receiveShadow = true; group.add(sub);
  const memM = new THREE.MeshPhysicalMaterial({ color: '#141518', roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
  const memTex = canvasTex(256, 256, (g, w) => { g.fillStyle = '#16171B'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(220,220,230,0.25)'; g.font = '600 26px Inter'; g.fillText('GDDR7', 60, 120); g.fillText('16Gb', 84, 160); g.beginPath(); g.arc(30, 30, 8, 0, 6.3); g.fill(); });
  memM.map = memTex;
  const memG = new THREE.BoxGeometry(2.4, 0.22, 2.0);
  for (let k = 0; k < 16; k++) {
    const side = Math.floor(k / 4), i = k % 4, off = -5.4 + i * 3.6;
    const m = new THREE.Mesh(memG, memM);
    if (side === 0) m.position.set(off, -0.2, -10.2); else if (side === 1) m.position.set(off, -0.2, 10.2);
    else if (side === 2) { m.position.set(-10.2, -0.2, off); m.rotation.y = Math.PI / 2; } else { m.position.set(10.2, -0.2, off); m.rotation.y = Math.PI / 2; }
    m.castShadow = true; group.add(m);
  }
  // SMD capacitors scattered on the substrate
  const capG = new THREE.BoxGeometry(0.22, 0.12, 0.12);
  const capM = new THREE.MeshStandardMaterial({ color: '#7A5A36', roughness: 0.5, metalness: 0.3 });
  const caps = new THREE.InstancedMesh(capG, capM, 260); const r = mulberry(4); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 260; i++) {
    let x, z; do { x = (r() - 0.5) * 32; z = (r() - 0.5) * 32; } while (Math.max(Math.abs(x), Math.abs(z)) < 7.6 || (Math.max(Math.abs(x), Math.abs(z)) > 8.6 && Math.max(Math.abs(x), Math.abs(z)) < 11.6));
    m4.makeRotationY(r() < 0.5 ? 0 : Math.PI / 2).setPosition(x, -0.26, z); caps.setMatrixAt(i, m4);
  }
  group.add(caps);
  // ---- the die: silicon with an iridescent film
  const dieM = new THREE.MeshPhysicalMaterial({ color: '#B9C6E8', map: dieTex(), roughness: 0.28, metalness: 0.55, iridescence: 1.0, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 620], clearcoat: 0.6 });
  const dieW = gridW + 1.0, dieD = gridD + 1.0;
  const die = new THREE.Mesh(new THREE.BoxGeometry(dieW, 0.3, dieD), dieM); die.position.y = -0.15; die.receiveShadow = true; group.add(die);
  // ---- SM pads (raised dark-metal blocks) with a glossy register file in each
  const smCenters = [];
  const padM = new THREE.MeshStandardMaterial({ color: '#232838', roughness: 0.4, metalness: 0.7 });
  const regM = new THREE.MeshPhysicalMaterial({ color: '#3A4258', roughness: 0.2, metalness: 0.8, clearcoat: 1 });
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(SMW, 0.05, SMD), padM, COLS * ROWS);
  const regs = new THREE.InstancedMesh(new THREE.BoxGeometry(SMW * 0.18, 0.09, SMD * 0.7), regM, COLS * ROWS);
  let n = 0;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const x = -gridW / 2 + SMW / 2 + i * (SMW + GAPX) + (i >= COLS / 2 ? L2 : 0);
    const z = -gridD / 2 + SMD / 2 + j * (SMD + GAPZ);
    smCenters.push(new THREE.Vector3(x, 0, z));
    m4.makeTranslation(x, 0.025, z); pads.setMatrixAt(n, m4);
    m4.makeTranslation(x, 0.045, z); regs.setMatrixAt(n, m4);
    n++;
  }
  pads.receiveShadow = true; regs.castShadow = true; group.add(pads, regs);
  // ---- the cores: 128 per SM in four partitions of 4 x 8
  const coreCount = COLS * ROWS * 128;
  const coreG = new THREE.BoxGeometry(0.072, 0.05, 0.042);
  const U = {
    uBase: { value: 0.06 }, uWave: { value: -1 }, uFire: { value: 0 }, uCount: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 },
    uHot: { value: -1 }, uRain: { value: 0 }, uMarch: { value: 0 }, uTint: { value: new THREE.Color('#9BFF3C') }, uTint2: { value: new THREE.Color('#38D6FF') },
  };
  const coreM = new THREE.MeshStandardMaterial({ color: '#2C364C', roughness: 0.34, metalness: 0.6 });
  coreM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCore; varying vec4 vCore;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCore = aCore;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${NOISE}
      uniform float uBase, uWave, uFire, uCount, uFlash, uTime, uHot, uRain, uMarch; uniform vec3 uTint, uTint2; varying vec4 vCore;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float idx = vCore.x;                       // core index 0..21759
        float sm = floor(idx / 128.);
        vec2 p = vCore.zw;                         // position on the die
        float rnd = h21(vec2(idx * 0.013, sm * 0.37));
        float d = length(p);
        float k = uBase * (0.6 + 0.4 * rnd);
        k += 1.6 * smoothstep(0.6, 0.0, abs(d - uWave)) * step(0., uWave);
        k += 0.03 * smoothstep(-0.2, 0.3, uWave - d) * step(0., uWave);
        // neuron-like firing: SMs blink at random, in clusters
        float fire = step(1. - uFire * 0.22, h21(vec2(sm * 0.71, floor(uTime * 7. + rnd * 3.))));
        k += fire * 1.3 * uFire;
        k += 1.05 * step(idx, uCount * 21760.) * step(uCount, 0.999) * step(0.001, uCount);
        k += 0.85 * step(0.999, uCount);
        k += uFlash * 2.5;
        k += 2.2 * step(abs(sm - uHot), 0.5);
        k += uRain * (0.15 + 1.6 * step(0.72, h21(vec2(sm, floor(uTime * 12. + idx * 0.01)))));
        vec3 tint = mix(uTint, uTint2, smoothstep(0.3, 1.0, rnd) * 0.6);
        totalEmissiveRadiance += tint * k;`);
  };
  coreM.customProgramCacheKey = () => 'cores';
  const cores = new THREE.InstancedMesh(coreG, coreM, coreCount);
  const aCore = new Float32Array(coreCount * 4);
  let c = 0;
  smCenters.forEach((sc, s) => {
    for (let q = 0; q < 4; q++) {
      const qx = (q % 2 ? 1 : -1) * SMW * 0.27, qz = (q < 2 ? -1 : 1) * SMD * 0.24;
      for (let a = 0; a < 8; a++) for (let b = 0; b < 4; b++) {
        const x = sc.x + qx + (a - 3.5) * 0.047, z = sc.z + qz + (b - 1.5) * 0.06;
        m4.makeTranslation(x, 0.075, z); cores.setMatrixAt(c, m4);
        aCore.set([c, s, x, z], c * 4);
        c++;
      }
    }
  });
  cores.geometry.setAttribute('aCore', new THREE.InstancedBufferAttribute(aCore, 4));
  group.add(cores);
  // ---- data pulses on the streets between the SMs (periodic: each loops its street a whole number of times)
  const NP = 220;
  const pulseM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38D6FF').multiplyScalar(3), toneMapped: false });
  const pulses = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.02, 0.025), pulseM, NP);
  const pr = mulberry(31);
  const pdat = Array.from({ length: NP }, () => {
    const horiz = pr() < 0.6;
    const lane = horiz ? Math.floor(pr() * (ROWS - 1)) : Math.floor(pr() * (COLS - 1));
    return { horiz, lane, ph: pr(), sp: (pr() < 0.5 ? -1 : 1) * (1 + Math.floor(pr() * 3)) };
  });
  function setPulse(t, D, k = 1) {
    const L = Math.max(gridW, gridD) + 2;
    pdat.forEach((p, i) => {
      const u = ((p.ph + p.sp * Math.round(D * 0.12) * t / D) % 1 + 1) % 1;       // whole laps over the film
      const s = -L / 2 + u * L;
      let x, z;
      if (p.horiz) { z = -gridD / 2 + (p.lane + 1) * (SMD + GAPZ) - GAPZ / 2; x = s; m4.makeTranslation(x, 0.03, z); }
      else { const i0 = p.lane + 1; x = -gridW / 2 + i0 * (SMW + GAPX) - GAPX / 2 + (i0 >= COLS / 2 ? L2 : 0); z = s; m4.makeRotationY(Math.PI / 2).setPosition(x, 0.03, z); }
      if (Math.abs(x) > dieW / 2 - 0.3 || Math.abs(z) > dieD / 2 - 0.3) m4.makeScale(0, 0, 0);
      pulses.setMatrixAt(i, m4);
    });
    pulses.instanceMatrix.needsUpdate = true;
    pulseM.color.set('#38D6FF').multiplyScalar(3 * k);
  }
  group.add(pulses);
  return { group, U, cores, coreCount, smCenters, setPulse, dieW, dieD, gridW, gridD, pulseM };
}
