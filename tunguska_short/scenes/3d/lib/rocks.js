// scenes/3d/lib/rocks.js -- the stony asteroid (craggy, cratered, heating on its front face, cracking and breaking up),
// the glowing cap of air it pushes ahead of itself, and the "theories": an icy comet, a tiny black hole, an alien ship.
//   buildAsteroid({ R, seed }) -> { group, mesh, frags[], U, set({ heat, crack, flat, burst }) }
//   buildAirCap() -> { mesh, U }       buildComet() / buildBlackHole() / buildShip() -> { group, U?, set(t) }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

function rockGeo(R, seed, detail = 5) {
  const g = new THREE.SphereGeometry(R, 24 * detail, 16 * detail);
  const p = g.attributes.position, r = mulberry(seed);
  const craters = Array.from({ length: 14 }, () => [new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.12 + 0.25 * r(), 0.04 + 0.06 * r()]);
  const lobes = Array.from({ length: 5 }, () => [new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.1 + 0.15 * r()]);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let k = 1;
    for (const [d, a] of lobes) k += a * Math.pow(Math.max(0, v.dot(d)), 3);
    k += 0.06 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8) * Math.sin(v.z * 10 + 1) + 0.03 * Math.sin(v.x * 23) * Math.sin(v.y * 27 + 2) * Math.sin(v.z * 25);
    for (const [d, rad, depth] of craters) { const a = Math.acos(Math.min(1, v.dot(d))) / rad; if (a < 1.3) k += a < 1 ? -depth * (1 - a * a) : depth * 0.6 * Math.sin((a - 1) / 0.3 * Math.PI); }
    v.multiplyScalar(R * k); v.x *= 1.12; v.y *= 0.86;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildAsteroid({ R = 3, seed = 7 } = {}) {
  const group = new THREE.Group();
  const U = { uHeat: { value: 0 }, uCrack: { value: 0 }, uFront: { value: new THREE.Vector3(0, 0, 1) }, uT: { value: 0 }, uWire: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: '#8A7E70', roughness: 0.95, metalness: 0.02 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vWN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}
      uniform float uHeat, uCrack, uT, uWire; uniform vec3 uFront; varying vec3 vOP; varying vec3 vWN;
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.07 + 7.1; a *= .5; } return s; }
      vec3 glowC = vec3(0.);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n = fbm3(vOP * 1.6), n2 = vnoise3(vOP * 9.), n3 = vnoise3(vOP * 30.);
          vec3 rock = mix(vec3(0.24, 0.21, 0.18), vec3(0.5, 0.45, 0.38), n) * (0.75 + 0.35 * n2) * (0.85 + 0.25 * n3);
          rock = mix(rock, vec3(0.12, 0.1, 0.09), smoothstep(0.62, 0.75, n2) * 0.6);          // dark chondrules and veins
          diffuseColor.rgb = rock;
          // the front face melts: orange-white, flowing back as streaks
          float front = max(dot(normalize(vWN), normalize(uFront)), 0.);
          float melt = smoothstep(0.2, 0.9, front + 0.25 * (n - 0.5)) * uHeat;
          glowC = mix(vec3(1.2, 0.3, 0.05), vec3(3.5, 2.6, 1.6), melt * melt) * melt * 3.5 * (0.6 + 0.6 * vnoise3(vOP * 4. + vec3(0., 0., uT * 3.)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.05, 0.02), melt * 0.8);
          // glowing cracks
          float cr = abs(vnoise3(vOP * 2.2) - 0.5) + abs(vnoise3(vOP * 5.3 + 3.) - 0.5) * 0.5;
          glowC += vec3(4.5, 1.6, 0.4) * smoothstep(0.06 * uCrack, 0.0, cr) * uCrack * 2.5;
          // the computer-model look: a glowing wire grid
          float gx = abs(fract(vOP.x * 1.2) - 0.5), gy = abs(fract(vOP.y * 1.2) - 0.5), gz = abs(fract(vOP.z * 1.2) - 0.5);
          float grid = smoothstep(0.06, 0.0, min(gx, min(gy, gz)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.05, 0.07), uWire * 0.85);
          glowC += vec3(0.3, 1.6, 2.2) * grid * uWire;
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += glowC;');
  };
  mat.customProgramCacheKey = () => 'asteroid';
  const geo = rockGeo(R, seed, 6);
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; group.add(mesh);
  // fragments: the same rock cut into chunks around a few seed points (a cheap Voronoi split), for the break-up
  const nonIdx = geo.toNonIndexed(); const P = nonIdx.attributes.position, N = nonIdx.attributes.normal;
  const r = mulberry(seed * 3), seeds = Array.from({ length: 22 }, () => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2 * R));
  const buckets = seeds.map(() => []);
  const c = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(new THREE.Vector3().fromBufferAttribute(P, i + j)); c.multiplyScalar(1 / 3);
    let best = 0, bd = 1e9; seeds.forEach((s, k) => { const d = s.distanceToSquared(c); if (d < bd) { bd = d; best = k; } });
    for (let j = 0; j < 3; j++) buckets[best].push(P.getX(i + j), P.getY(i + j), P.getZ(i + j), N.getX(i + j), N.getY(i + j), N.getZ(i + j));
  }
  const frags = [];
  buckets.forEach((b, k) => {
    if (!b.length) return;
    const pos = [], nor = [];
    // pull the shell piece towards its seed a little and close it with a cap towards the centre (so it looks solid)
    const ctr = seeds[k].clone().multiplyScalar(0.45);
    for (let i = 0; i < b.length; i += 6) { pos.push(b[i] - ctr.x, b[i + 1] - ctr.y, b[i + 2] - ctr.z); nor.push(b[i + 3], b[i + 4], b[i + 5]); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const m = new THREE.Mesh(fg, mat); m.userData = { ctr, dir: ctr.clone().normalize(), spin: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(8), sp: 0.6 + r() };
    m.position.copy(ctr); m.visible = false; group.add(m); frags.push(m);
  });
  return {
    group, mesh, frags, U,
    set({ heat = 0, crack = 0, flat = 0, burst = -1, t = 0, wire = 0, front = null }) {
      U.uHeat.value = heat; U.uCrack.value = crack; U.uT.value = t; U.uWire.value = wire;
      if (front) U.uFront.value.copy(front);
      mesh.visible = burst < 0;
      mesh.scale.set(1 + 0.25 * flat, 1 + 0.25 * flat, 1 - 0.45 * flat);     // flattened along its flight (local z)
      for (const f of frags) {
        f.visible = burst >= 0;
        if (burst >= 0) {
          const k = burst;
          f.position.copy(f.userData.ctr).addScaledVector(f.userData.dir, R * (2.2 * k + 1.5 * k * k) * f.userData.sp);
          f.position.z -= R * 2.5 * k * k;                                       // the pieces flatten into a sheet
          f.rotation.set(f.userData.spin.x * k, f.userData.spin.y * k, f.userData.spin.z * k);
          f.scale.setScalar(Math.max(0.001, 1 - 0.55 * k));
        }
      }
    },
  };
}

/** The air in front of the rock, squeezed and glowing: a bright paraboloid cap and a trail of hot gas behind. */
export function buildAirCap() {
  const U = { uI: { value: 0 }, uT: { value: 0 } };
  const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y * 0.55 - (1 - y) * 0.9); }
  g.computeVertexNormals(); g.rotateX(Math.PI / 2);                     // opens towards -z, its nose at +z
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vW, vO; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uI, uT; varying vec3 vN, vW, vO; ${NOISE}
      void main(){ vec3 V = normalize(cameraPosition - vW); float rim = 1. - abs(dot(normalize(vN), V));
        float nose = smoothstep(-1.0, 0.6, vO.z);
        float n = vnoise3(vO * 6. + vec3(0., 0., -uT * 8.));
        float a = (pow(rim, 2.) * 0.8 + 0.35) * nose * (0.6 + 0.6 * n);
        vec3 c = mix(vec3(1.0, 0.45, 0.15), vec3(1.0, 0.95, 0.9), nose * nose);
        gl_FragColor = vec4(c * a * uI, 1.); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6;
  return { mesh, U };
}

/** An icy comet: a dark dusty nucleus, a glowing coma and a long blue-white tail (all slightly ghostly: a "maybe"). */
export function buildComet() {
  const group = new THREE.Group();
  const nuc = new THREE.Mesh(rockGeo(1, 3, 2), new THREE.MeshStandardMaterial({ color: '#B8C4CC', roughness: 0.6, emissive: '#3A5A70', emissiveIntensity: 0.4 }));
  group.add(nuc);
  const tailM = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT, uA; varying vec2 vUv; ${NOISE}
      void main(){ float x = vUv.x, y = abs(vUv.y - 0.5) * 2.; float w = 0.15 + 0.85 * x;
        float a = exp(-y * y / (w * w) * 3.) * (1. - x) * (0.6 + 0.4 * vnoise(vec2(x * 8. - uT * 2., vUv.y * 6.)));
        gl_FragColor = vec4(vec3(0.6, 0.85, 1.4) * a * uA * 2., 1.); }`,
  });
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(40, 8, 24, 4), tailM); tail.geometry.translate(20, 0, 0);
  const tail2 = tail.clone(); tail2.rotation.x = Math.PI / 2;
  group.add(tail, tail2);
  const coma = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 16), new THREE.ShaderMaterial({ uniforms: { uA: tailM.uniforms.uA }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float uA; varying vec3 vN, vW; void main(){ float mu = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(0.7, 0.9, 1.2) * pow(mu, 3.) * 1.4 * uA, 1.); }' }));
  group.add(coma);
  return { group, U: tailM.uniforms, nuc };
}

/** A tiny black hole: a black sphere, a bright lensed ring and a thin glowing accretion swirl. */
export function buildBlackHole() {
  const group = new THREE.Group();
  const U = { uT: { value: 0 }, uA: { value: 1 } };
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true }));
  group.add(core);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uT, uA; varying vec2 vUv; ${NOISE}
      void main(){ float r = length(vUv) * 4.5; float a = atan(vUv.y, vUv.x);
        float photon = exp(-pow((r - 1.35) / 0.08, 2.)) * 3.;
        float disk = exp(-pow(vUv.y * 4.5 / (0.25 + 0.05 * r), 2.)) * smoothstep(1.4, 1.8, r) * (1. - smoothstep(2.5, 4.3, r));
        float swirl = 0.6 + 0.4 * vnoise(vec2(a * 4. - uT * 3., r * 3.));
        vec3 c = vec3(1.0, 0.75, 0.45) * photon + vec3(1.2, 0.55, 0.25) * disk * swirl * 2.;
        c *= step(1.0, r);
        gl_FragColor = vec4(c * uA, 1.); }`,
  }));
  ring.renderOrder = 3; group.add(ring);
  return { group, U, core };
}

/** A sci-fi ship (the 1946 science-fiction story's nuclear-powered spacecraft, drawn as a generic craft). */
export function buildShip() {
  const group = new THREE.Group();
  const hullM = new THREE.MeshStandardMaterial({ color: '#9AA4AE', roughness: 0.3, metalness: 0.85 });
  const prof = [[0.01, 0.0], [2.2, 0.05], [3.6, 0.25], [3.9, 0.45], [3.2, 0.7], [1.6, 1.05], [0.9, 1.5], [0.01, 1.6]].map(([x, y]) => new THREE.Vector2(x, y - 0.6));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), hullM); group.add(hull);
  const lightsM = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#7FE0FF', emissiveIntensity: 5 });
  for (let k = 0; k < 16; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lightsM); const a = k / 16 * Math.PI * 2; l.position.set(Math.cos(a) * 3.7, -0.2, Math.sin(a) * 3.7); group.add(l); }
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 0.3, 32), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FF9A50', emissiveIntensity: 4 }));
  engine.position.y = -0.62; group.add(engine);
  return { group };
}
