// scenes/3d/lib/cloth.js -- the silk scarf as two meshes driven by the stored simulation (clothsim.js).
import * as THREE from 'three';
import { patch } from '/scenes/3d/lib/common.js';
import { simulateScarf } from '/scenes/3d/lib/clothsim.js';

export function silkMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x8E0B1A, roughness: 0.42, metalness: 0, side: THREE.DoubleSide,
    sheen: 1.0, sheenColor: new THREE.Color(0xFF5468), sheenRoughness: 0.32,
    anisotropy: 0.55, anisotropyRotation: 0, clearcoat: 0.0,
  });
  patch(mat, {
    vHead: 'varying vec2 vCuv;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vCuv = uv;' },
    fHead: 'varying vec2 vCuv; float gHem;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 c = vCuv;
        float e = min(min(c.x, 1. - c.x), min(c.y, 1. - c.y));
        gHem = smoothstep(0.024, 0.02, e) * smoothstep(0.004, 0.008, e) + smoothstep(0.036, 0.033, e) * smoothstep(0.03, 0.033, e);
        // a tone-on-tone damask motif woven into the silk
        vec2 p = (c - 0.5) * 22.;
        vec2 g = fract(p) - 0.5; vec2 id = floor(p);
        float r = length(g);
        float petal = cos(atan(g.y, g.x) * 4. + mod(id.x + id.y, 2.) * 0.785) * 0.12 + 0.3;
        float motif = smoothstep(0.03, 0.0, abs(r - petal)) + smoothstep(0.1, 0.05, r) * 0.6;
        // the weave: fine warp and weft threads
        float wv = 0.5 + 0.5 * sin(c.x * 1900.) * sin(c.y * 1900.);
        diffuseColor.rgb *= 0.9 + 0.22 * motif * smoothstep(0.06, 0.08, e) + 0.06 * wv;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.66, 0.25), gHem);`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.3, gHem);',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        // thin silk lets the back light through (a cheap translucency)
        totalEmissiveRadiance += diffuseColor.rgb * 0.035;`,
    },
  });
  return mat;
}

/** sim options as simulateScarf; returns { group, update(tau), sim } where tau is simulation time (s). */
export function buildScarf(opts) {
  const sim = simulateScarf(opts);
  const { N, r, C, nA, nP } = sim;
  const mat = silkMaterial();
  const mk = (rows, j0) => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(rows * C * 3), uv = new Float32Array(rows * C * 2), idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < C; i++) { uv[(j * C + i) * 2] = i / N; uv[(j * C + i) * 2 + 1] = (j0 + j) / N; }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < N; i++) { const a = j * C + i, b = a + 1, c = a + C, d = c + 1; idx.push(a, b, c, b, d, c); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };
  const gA = mk(r + 1, 0), gB = mk(N - r + 1, r);
  const mA = new THREE.Mesh(gA, mat), mB = new THREE.Mesh(gB, mat);
  for (const m of [mA, mB]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  const group = new THREE.Group(); group.add(mA, mB);
  function update(tau) {
    const pre = opts.pre ?? 1.2, v0 = opts.v0 ?? [0, -0.25, 0];
    const ok = tau >= -pre && tau <= (sim.nF - 1) / sim.fps;
    group.visible = ok;
    if (!ok) return;
    // before the release the scarf glides in at its starting speed (so it never pops into frame)
    const back = Math.min(tau, 0); tau = Math.max(tau, 0);
    const fx = tau * sim.fps, f0 = Math.floor(fx), f1 = Math.min(f0 + 1, sim.nF - 1), u = fx - f0;
    const F = sim.frames, o0 = f0 * nP * 3, o1 = f1 * nP * 3;
    const pA = gA.attributes.position.array, pB = gB.attributes.position.array;
    for (let k = 0; k < nP * 3; k++) {
      const v = F[o0 + k] + (F[o1 + k] - F[o0 + k]) * u + v0[k % 3] * back;
      if (k < nA * 3) pA[k] = v; else pB[k - nA * 3] = v;
    }
    gA.attributes.position.needsUpdate = true; gB.attributes.position.needsUpdate = true;
    gA.computeVertexNormals(); gB.computeVertexNormals();
    // while a seam column is still whole, share its normal across the two pieces (no crease)
    const nAa = gA.attributes.normal.array, nBa = gB.attributes.normal.array;
    for (let i = 0; i < C; i++) if (tau < sim.cut[i]) {
      const a = (r * C + i) * 3, b = i * 3;
      for (let c = 0; c < 3; c++) { const m = 0.5 * (nAa[a + c] + nBa[b + c]); nAa[a + c] = nBa[b + c] = m; }
    }
    gA.attributes.normal.needsUpdate = true; gB.attributes.normal.needsUpdate = true;
    gA.computeBoundingSphere(); gB.computeBoundingSphere();
  }
  return { group, update, sim, mat };
}
