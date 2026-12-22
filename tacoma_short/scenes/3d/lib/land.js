// scenes/3d/lib/land.js -- the Narrows: a fjord-like strait about 1.6 km wide with steep wooded bluffs on both sides
// (Tacoma at -x, Gig Harbor at +x), a gravel beach, a road cut down to each end of the bridge.
//   heightAt(x, z)   ground height in metres (negative under water), the same everywhere it is used
//   buildLand()      the ground (dense where the bluffs are), Douglas-firs as instances on the bluff tops, a
//                    shoreline texture for the water's shallows and foam
import * as THREE from 'three';
import { patch, mulberry, fbm as jfbm } from './common.js';
import { L, XA, Y0 } from './bridge.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function shoreX(z, s) {
  return s < 0 ? 560 + 40 * Math.sin(z * 0.0021 + 1.0) + 22 * Math.sin(z * 0.0061 + 0.4) + 10 * Math.sin(z * 0.017)
               : 575 + 45 * Math.sin(z * 0.0018 + 2.4) + 20 * Math.sin(z * 0.0053 + 1.7) + 9 * Math.sin(z * 0.019 + 1);
}
export function heightAt(x, z) {
  const s = x < 0 ? -1 : 1;
  const u = Math.abs(x) - shoreX(z, s);              // metres inland from the waterline
  if (u < 0) return Math.max(-55, u * 0.45) - 0.5;
  const bluff = 78 + 28 * (jfbm(z * 0.0025 + (s > 0 ? 7 : 0), 0.3) - 0.5) * 2 + 14 * Math.sin(z * 0.004 + s);
  let h = bluff * sm(4, 150, u) + 1.2 * sm(0, 4, u);
  h += 26 * sm(250, 900, u) * jfbm(x * 0.002, z * 0.002);
  // the approach road: a cut at deck level through the bluff, behind each anchorage
  const cut = sm(110, 14, Math.abs(z)) * sm(Math.abs(XA) - 330, Math.abs(XA) - 140, Math.abs(x));   // a broad saddle, not a slot
  h = h + (Y0 - 0.4 - h) * cut;
  return h;
}

export function buildLand({ trees = true, clear = [] } = {}) {
  const group = new THREE.Group();
  // ---------------------------------------------------------------- the ground grid (5 m across the bluffs)
  const xs = []; for (let x = -3000; x <= 3000;) { xs.push(x); const a = Math.abs(x); x += (a > 420 && a < 1000) ? 5 : (a > 300 && a < 1400 ? 12 : 40); }
  const zs = []; for (let z = -3200; z <= 3200;) { zs.push(z); const a = Math.abs(z); z += a < 500 ? 8 : (a < 1200 ? 16 : 50); }
  const nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pos[k] = xs[i]; pos[k + 1] = heightAt(xs[i], zs[j]); pos[k + 2] = zs[j]; }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    // skip cells wholly under deep water (the sea covers them)
    if (pos[a * 3 + 1] < -30 && pos[b * 3 + 1] < -30 && pos[c * 3 + 1] < -30 && pos[d * 3 + 1] < -30) continue;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), {
    vHead: 'varying vec3 vGW; varying vec3 vGN;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.)).xyz; vGN = normal;' },
    fHead: 'varying vec3 vGW; varying vec3 vGN; float gRough = 1.;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vGW; float slope = 1. - vGN.y;
          float n1 = fbm(p.xz * 0.045), n2 = vnoise(p.xz * 0.5), n3 = fbm(p.xz * 0.012 + 3.);
          // the canopy: dark Douglas-fir green, crowns as lumps, the odd paler alder / maple
          vec3 fir = mix(vec3(0.045, 0.075, 0.05), vec3(0.09, 0.13, 0.07), n1) * (0.6 + 0.6 * n2);
          fir = mix(fir, vec3(0.2, 0.2, 0.09), smoothstep(0.68, 0.8, n3) * 0.6);
          vec3 earth = mix(vec3(0.34, 0.29, 0.22), vec3(0.46, 0.4, 0.31), fbm(vec2(p.x + p.z, p.y * 3.) * 0.08)) * (0.8 + 0.3 * n2);
          vec3 beach = mix(vec3(0.38, 0.36, 0.33), vec3(0.52, 0.5, 0.46), vnoise(p.xz * 2.)) ;
          vec3 c = mix(fir, earth, smoothstep(0.55, 0.75, slope + 0.15 * (n1 - 0.5)));
          c = mix(beach, c, smoothstep(1.5, 4.5, p.y));
          c = mix(c, beach * 0.55, smoothstep(0.5, -1.5, p.y));
          // the road cuts and the toll plaza by each anchorage
          float road = smoothstep(14., 9., abs(p.z)) * smoothstep(${(XA - 300).toFixed(0)}., ${(XA - 200).toFixed(0)}., abs(p.x)) * smoothstep(${(Y0 - 4).toFixed(0)}., ${(Y0 - 1).toFixed(0)}., p.y);
          c = mix(c, vec3(0.3, 0.3, 0.3) * (0.85 + 0.2 * n2), road);
          diffuseColor.rgb = c; gRough = mix(0.95, 0.8, road); }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = gRough;',
    },
  }));
  ground.material.specularIntensity = 0.2;
  ground.receiveShadow = true; group.add(ground);

  // ---------------------------------------------------------------- Douglas-firs on the bluffs near the bridge
  if (trees) {
    const R = mulberry(11);
    const T = [];
    const trunk = new THREE.CylinderGeometry(0.25, 0.55, 30, 6).translate(0, 15, 0);
    T.push(trunk);
    for (let k = 0; k < 7; k++) {
      const y = 10 + k * 3.4, r = 5.2 * (1 - k / 7.5) + 0.8;
      const c = new THREE.ConeGeometry(r, 7.5, 9, 2).translate(0, y + 3, 0);
      const pa = c.attributes.position;
      for (let i = 0; i < pa.count; i++) { const a = Math.atan2(pa.getZ(i), pa.getX(i)); const w = 1 + 0.28 * Math.sin(a * 5 + k * 1.7) + 0.12 * Math.sin(a * 11 + k); pa.setX(i, pa.getX(i) * w); pa.setZ(i, pa.getZ(i) * w); pa.setY(i, pa.getY(i) - 0.9 * (w - 1) * 4); }
      c.computeVertexNormals(); T.push(c);
    }
    const merged = (() => {
      const arrs = T.map((q) => q.toNonIndexed()); let n = 0; for (const q of arrs) n += q.attributes.position.count;
      const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), lvl = new Float32Array(n); let o = 0;
      arrs.forEach((q, qi) => { p.set(q.attributes.position.array, o * 3); nn.set(q.attributes.normal.array, o * 3); lvl.fill(qi === 0 ? 0 : 1, o, o + q.attributes.position.count); o += q.attributes.position.count; });
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); out.setAttribute('aLeaf', new THREE.BufferAttribute(lvl, 1));
      return out;
    })();
    const M = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let n = 0; n < 9000 && M.length < 5200; n++) {
      const s = R() < 0.5 ? -1 : 1;
      const z = (R() - 0.5) * 1700;
      const u = 8 + Math.pow(R(), 1.4) * 520;
      const x = s * (shoreX(z, s) + u);
      if (Math.abs(z) < 34 && Math.abs(x) > XA - 320) continue;               // the road cut
      if (Math.abs(z) < 30 && Math.abs(x) > L / 2 && Math.abs(x) < XA + 40) continue;
      const y = heightAt(x, z); if (y < 3) continue;
      if (clear.some(([cx, cz, cr]) => (x - cx) * (x - cx) + (z - cz) * (z - cz) < cr * cr)) continue;
      const sc = 0.75 + R() * 0.7;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
      m4.compose(new THREE.Vector3(x, y - 1, z), q, new THREE.Vector3(sc * (0.85 + 0.3 * R()), sc, sc * (0.85 + 0.3 * R())));
      M.push(m4.clone());
    }
    const treeMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), {
      vHead: 'attribute float aLeaf; varying float vLeaf; varying vec3 vTW;',
      vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vLeaf = aLeaf; vTW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;' },
      fHead: 'varying float vLeaf; varying vec3 vTW;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        { float n = vnoise(vTW.xz * 1.7 + vTW.y * 1.3), m = fbm(vTW.xz * 0.02);
          vec3 leaf = mix(vec3(0.035, 0.065, 0.04), vec3(0.08, 0.12, 0.06), m) * (0.55 + 0.75 * n);
          diffuseColor.rgb = mix(vec3(0.16, 0.11, 0.08), leaf, vLeaf); }` },
    });
    treeMat.specularIntensity = 0.15;
    const inst = new THREE.InstancedMesh(merged, treeMat, M.length);
    M.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = false; inst.receiveShadow = true; group.add(inst);
  }

  // ---------------------------------------------------------------- the shoreline texture for the sea (depth)
  const S = 512, SIZE = 4400;
  const data = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i / (S - 1) - 0.5) * SIZE, z = (j / (S - 1) - 0.5) * SIZE;
    const depth = -heightAt(x, z);
    const v = Math.max(0, Math.min(255, Math.round((0.5 - depth / 120) * 255)));
    const k = (j * S + i) * 4; data[k] = data[k + 1] = data[k + 2] = v; data[k + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, S, S); tex.needsUpdate = true; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  return { group, ground, land: { tex, x0: 0, z0: 0, size: SIZE } };
}
