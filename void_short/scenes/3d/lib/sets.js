// scenes/3d/lib/sets.js -- the smaller sets of the void Short:
//   shower     the upper air at night (1 unit = 20 m): a cosmic ray hits the air ~15 km up and showers into muons
//   hand       a hand held out, palm up (built from distance functions, meshed once)
//   chamber    props in the Queen's Chamber: emulsion film packs on the floor, work lamps, the KEK scintillator box;
//              the CEA gas detectors outside the north face
//   emulsion   a piece of nuclear emulsion film under a microscope: amber gel, silver grains, muon tracks
//   northface  real blocks round the entrance on the north face, the two pairs of chevron stones, the camera probe
//              (a 5 mm endoscope on its cable) and a pencil beside it for scale
//   corridor   the North Face Corridor as the probe saw it (gabled ceiling, rough walls, a cold LED)
import * as THREE from 'three';
import { NOISE, patch, mulberry } from './common.js';
import { meshSDF, capsule, ellipsoid, smin, roundCone } from './sdf.js';
import { halfAt } from './khufu.js';

// ================================================================== shower
export function buildShowerSet(P) {
  const g = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${NOISE}
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 c = mix(vec3(0.05, 0.08, 0.2), vec3(0.004, 0.006, 0.02), smoothstep(-0.05, 0.6, h));
        c += vec3(0.25, 0.45, 0.9) * exp(-abs(h + 0.02) * 30.) * 0.35;               // the airglow on the horizon
        vec3 q = d * 380.; vec3 cell = floor(q); float r = h31(cell);
        c += vec3(0.85, 0.9, 1.) * step(0.9962, r) * smoothstep(0.45, 0., length(fract(q) - .5)) * (0.5 + 1.5 * h31(cell + 3.)) * smoothstep(0.0, 0.2, h) * 2.;
        gl_FragColor = vec4(c, 1.); }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky);
  // the ground far below: dark desert with city lights (Cairo and the Nile valley)
  const groundMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vW; ${NOISE}
      void main(){ vec2 p = vW.xz;
        float n = fbm(p * 0.004);
        vec3 c = mix(vec3(0.03, 0.028, 0.03), vec3(0.07, 0.06, 0.055), n);
        // the Nile: a dark ribbon with fields, the city's warm haze
        float nile = exp(-pow((p.x - 260. - 90. * sin(p.y * 0.0021)) / 60., 2.));
        c = mix(c, vec3(0.015, 0.03, 0.025), nile * 0.8);
        float city = exp(-length(p - vec2(330., -180.)) / 260.);
        c += vec3(0.5, 0.28, 0.1) * city * 0.25;
        float fade = exp(-length(p) / 2600.);
        gl_FragColor = vec4(c * fade + vec3(0.05, 0.07, 0.14) * (1. - fade), 1.); }`,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(6000, 64), groundMat); ground.rotation.x = -Math.PI / 2; g.add(ground);
  const r = mulberry(5), N = 2600, pos = new Float32Array(N * 3), sz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let x, z;
    if (i < 1600) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * 380; x = 330 + Math.cos(a) * d * 1.3; z = -180 + Math.sin(a) * d; }
    else { z = (r() - 0.5) * 4000; x = 260 + 90 * Math.sin(z * 0.0021) + (r() - 0.5) * 120; }
    pos.set([x, 0.5, z], i * 3); sz[i] = 0.5 + r() * 1.5;
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
  const lights = new THREE.Points(lg, new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: 'attribute float aS; uniform float uScale; varying float vS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(aS * uScale * 900. / -mv.z, 1., 6.); vS = aS; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vS; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(1.0, 0.65, 0.3) * (1.5 + vS) * (1. - d), 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  lights.frustumCulled = false; g.add(lights);
  // two faint layers of air (the denser air the cosmic ray runs into)
  const airMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 1 } },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vW; uniform float uT, uOp; ${NOISE}
      void main(){ vec2 p = vW.xy; float n = fbm(p * 0.003 + vec2(uT * 0.01, 0.));
        float a = (0.05 + 0.1 * n) * exp(-length(p) / 2200.) * uOp;
        gl_FragColor = vec4(vec3(0.3, 0.5, 1.0) * a, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  for (const y of [520, 760]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), airMat); m.rotation.x = -Math.PI / 2; m.position.y = y; g.add(m); }
  // the impact flash
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float d = max(dot(vN, vV), 0.); float f = pow(d, 6.) * 3. + pow(d, 30.) * 6.; gl_FragColor = vec4(vec3(1.0, 0.86, 1.0) * uA * f, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  g.add(flash);
  return { group: g, airMat, flash, lights };
}

/** The cascade: a cosmic ray from above hits `I` at time `tHit`; secondaries branch downward, muons reach the
 *  ground. Returns streak lists { primary, cascade } in the shower set's local units. */
export function showerStreaks(I, tHit, { seed = 3, vFront = 620 } = {}) {
  const r = mulberry(seed), list = [];
  const dir0 = new THREE.Vector3(0.12, -1, 0.05).normalize();
  const primary = [{ a: I.clone().addScaledVector(dir0, -900), b: I.clone(), t0: tHit - 900 / 750, v: 750, tail: 380, stopped: false,
    color: [0.85, 0.6, 1.0], width: 4.5, bright: 2.4 }];
  function branch(p, d, t, gen, kind) {
    if (kind === 'muon') {
      // straight to the ground
      const s = (p.y - 2) / -d.y;
      list.push({ a: p.clone(), b: p.clone().addScaledVector(d, s), t0: t, v: vFront * (0.95 + 0.1 * r()), tail: 70, stopped: true,
        color: [0.7, 0.95, 1.0], width: 2.2, bright: 0.9 + 0.6 * r() });
      return;
    }
    if (kind === 'em') {
      const len = 30 + 70 * r();
      list.push({ a: p.clone(), b: p.clone().addScaledVector(d, len), t0: t, v: vFront, tail: 25, stopped: false, color: [1.0, 0.8, 0.5], width: 1.6, bright: 0.6 + 0.5 * r() });
      return;
    }
    const len = gen === 0 ? 60 + 30 * r() : 40 + 60 * r();
    const e = p.clone().addScaledVector(d, len);
    list.push({ a: p.clone(), b: e, t0: t, v: vFront, tail: 50, stopped: false, color: [1.0, 0.95, 0.8], width: gen === 0 ? 3.2 : 2.4, bright: 1.4 - gen * 0.2 });
    const t1 = t + len / vFront;
    const kids = gen === 0 ? 7 : gen === 1 ? 3 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2);
    for (let k = 0; k < kids; k++) {
      const spread = 0.22 + gen * 0.12;
      const nd = d.clone().add(new THREE.Vector3((r() - 0.5) * spread * 2, 0, (r() - 0.5) * spread * 2)).normalize();
      const u = r();
      const kind2 = gen >= 2 ? (u < 0.62 ? 'muon' : 'em') : (u < 0.2 ? 'em' : (u < 0.32 && gen >= 1 ? 'muon' : 'pion'));
      branch(e, nd, t1, gen + 1, kind2);
      if (kind2 === 'em') for (let q = 0; q < 2; q++) branch(e, d.clone().add(new THREE.Vector3((r() - 0.5) * 0.6, (r() - 0.5) * 0.2, (r() - 0.5) * 0.6)).normalize(), t1, gen + 1, 'em');
    }
  }
  branch(I.clone(), dir0.clone(), tHit, 0, 'pion');
  return { primary, cascade: list };
}

// ================================================================== hand (palm up; local frame: palm centre at the
// origin, fingers along -z, thumb toward +x, the palm facing +y). Size: an adult hand, ~19 cm.
export function buildHand(P) {
  // a relaxed adult right hand, palm up: palm 8.8 x 10.4 cm, fingers curled a little toward the palm (+y)
  const rbox = (c, b, r) => (x, y, z) => {
    const qx = Math.abs(x - c[0]) - b[0], qy = Math.abs(y - c[1]) - b[1], qz = Math.abs(z - c[2]) - b[2];
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
  const palm = rbox([0, 0, 0], [0.033, 0.005, 0.041], 0.011);
  const thenar = ellipsoid([0.024, 0.004, 0.018], [0.021, 0.013, 0.03]);
  const hypo = ellipsoid([-0.026, 0.003, 0.016], [0.015, 0.011, 0.03]);
  // the forearm: a little flatter than round
  const arm0 = roundCone([0, -0.003, 0.045], [0, -0.008, 0.26], 0.026, 0.033);
  const arm = (x, y, z) => arm0(x, (y + 0.005) * 1.45 - 0.005, z) * 0.75;
  const fingers = [];
  // [knuckle x, length, base radius, spread (rad), curl scale]
  for (const [x, L, rr, sp, cu] of [[0.029, 0.072, 0.0094, 0.07, 0.9], [0.0095, 0.08, 0.0097, 0.0, 1.0], [-0.0105, 0.075, 0.0092, -0.07, 1.05], [-0.0295, 0.059, 0.0082, -0.16, 1.15]]) {
    let p = [x, 0.001, -0.044], ang = 0.12 * cu, dir = sp;
    const seg = [0.45, 0.3, 0.25], bend = [0.2, 0.32, 0.22], rads = [rr, rr * 0.92, rr * 0.84, rr * 0.76];
    for (let k = 0; k < 3; k++) {
      ang += bend[k] * cu * (k === 0 ? 0.5 : 1);
      const l = L * seg[k];
      const q = [p[0] + Math.sin(dir) * Math.cos(ang) * l, p[1] + Math.sin(ang) * l, p[2] - Math.cos(dir) * Math.cos(ang) * l];
      fingers.push(roundCone(p, q, rads[k], rads[k + 1]));
      p = q;
    }
  }
  const thumb = [roundCone([0.03, -0.003, 0.028], [0.056, 0.003, -0.002], 0.0135, 0.0115),
    roundCone([0.056, 0.003, -0.002], [0.071, 0.011, -0.026], 0.0115, 0.0102),
    roundCone([0.071, 0.011, -0.026], [0.078, 0.02, -0.046], 0.0102, 0.0088)];
  const fn = (x, y, z) => {
    let d = smin(palm(x, y, z), thenar(x, y, z), 0.012);
    d = smin(d, hypo(x, y, z), 0.01);
    d = smin(d, arm(x, y, z), 0.022);
    let f = 1e9; for (const g of fingers) f = Math.min(f, g(x, y, z));
    d = smin(d, f, 0.0055);
    let t = 1e9; for (const g of thumb) t = Math.min(t, g(x, y, z));
    return smin(d, t, 0.011);
  };
  const geo = meshSDF(fn, [[-0.062, -0.045, -0.14], [0.1, 0.05, 0.2]], 0.0016);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(P.skin), roughness: 0.55, metalness: 0 });
  const U = { uHit: { value: new THREE.Vector3(0.004, 0.017, -0.012) }, uHitA: { value: 0 } };
  patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vL; varying vec3 vNl;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvL = position; vNl = normal;' },
    fHead: 'varying vec3 vL; varying vec3 vNl; uniform vec3 uHit; uniform float uHitA;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float n = vnoise(vL.xz * 900.) * 0.5 + vnoise(vL.xz * 260.) * 0.5;
        diffuseColor.rgb *= 0.92 + 0.12 * n;
        // palm creases
        float cr = exp(-abs(vL.z + 0.026 - 0.12 * vL.x + 0.006 * sin(vL.x * 70.)) / 0.0011) * step(-0.03, vL.x)
                 + exp(-abs(vL.z + 0.008 + 0.35 * vL.x) / 0.001) * step(-0.02, vL.x) * step(vL.x, 0.03)
                 + exp(-abs(length(vL.xz - vec2(0.045, 0.03)) - 0.032) / 0.0011) * step(vL.z, 0.035) * step(-0.012, vL.z);
        diffuseColor.rgb *= 1. - 0.22 * cr * step(0.008, vL.y) * step(-0.045, vL.z) * step(vL.z, 0.045);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.9, 0.86), smoothstep(0.012, 0.02, vL.y) * 0.5);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float d = length(vL - uHit); totalEmissiveRadiance += vec3(0.6, 0.95, 1.0) * uHitA * (exp(-d / 0.006) * 4. + exp(-d / 0.03) * 0.6);
          // a little light through the skin at the edges (translucency)
          totalEmissiveRadiance += vec3(0.9, 0.32, 0.2) * 0.06 * pow(1. - abs(dot(normalize(vNl), vec3(0., 1., 0.))), 3.);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1., 0.55, 0.4) * 0.05; }`,
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, U };
}

// ================================================================== the Queen's Chamber props and the detectors
export function buildFilms(P, { rows = 6, cols = 8, x0 = -2.35, x1 = -0.25, z0 = -2.5, z1 = 2.5, y = 21.7 } = {}) {
  const n = rows * cols;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#1D1F24'), roughness: 0.45, metalness: 0.1 });
  patch(mat, {
    uniforms: { uDots: { value: 0 } },
    vHead: 'varying vec3 vL; varying vec3 vNo;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvL = position; vNo = normal;' },
    fHead: 'varying vec3 vL; varying vec3 vNo; uniform float uDots;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        // a printed label strip and the black light-tight wrapping
        float lab = step(abs(vL.x), 0.38) * step(abs(vL.z - 0.3), 0.08) * step(0.4, vNo.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.72, 0.62), lab * 0.8);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { vec2 q = vL.xz * 14.; vec2 c = floor(q); float h = h21(c + floor(uDots * 7.));
          float dot1 = step(1. - 0.06 * uDots, h) * smoothstep(0.35, 0.0, length(fract(q) - .5)) * step(0.4, vNo.y);
          totalEmissiveRadiance += vec3(0.6, 0.95, 1.0) * dot1 * 1.6 * step(0.001, uDots); }`,
    },
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const slots = [];
  const r = mulberry(17);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x = x0 + (x1 - x0) * (i + 0.5) / rows, z = z0 + (z1 - z0) * (j + 0.5) / cols;
    slots.push({ x: x + (r() - 0.5) * 0.03, z: z + (r() - 0.5) * 0.03, yaw: (r() - 0.5) * 0.05, w: (x1 - x0) / rows * 0.86, d: (z1 - z0) / cols * 0.86, y });
  }
  // lay them in a spiral-ish order from the chamber's back wall outward
  slots.sort((a, b) => (a.x - b.x) * 0.6 + (Math.abs(a.z) - Math.abs(b.z)) * 0.2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
  function set(k, laid) {
    // laid: 0 (in the air, above) .. 1 (flat on the floor)
    for (let i = 0; i < n; i++) {
      const sl = slots[i];
      const u = Math.max(0, Math.min(1, laid * n - i * 0.85));
      const e = 1 - Math.pow(1 - u, 3);
      q.setFromEuler(new THREE.Euler(0.25 * (1 - e), sl.yaw, 0.15 * (1 - e)));
      v.set(sl.x, sl.y + 0.012 + 0.35 * (1 - e), sl.z);
      s.set(sl.w * (u > 0 ? 1 : 0.0001), 0.022, sl.d * (u > 0 ? 1 : 0.0001));
      m4.compose(v, q, s); mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  set(0, 1);
  return { mesh, set, mat };
}

/** A work lamp: a stand with a warm bulb (emissive), its light is the room's own glow. */
export function buildLamp() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#2B2B2E', roughness: 0.4, metalness: 0.7 });
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 8), metal); leg.position.y = 0.65; g.add(leg);
  for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 6), metal); f.position.set(Math.cos(k * 2.1) * 0.15, 0.2, Math.sin(k * 2.1) * 0.15); f.rotation.set(Math.sin(k * 2.1) * 0.7, 0, -Math.cos(k * 2.1) * 0.7); g.add(f); }
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.16, 16, 1, true), metal); head.position.y = 1.32; head.rotation.z = 0.5; g.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.2, 2.4) })); bulb.position.set(0.03, 1.29, 0); g.add(bulb);
  return g;
}

/** KEK's scintillator detector (a box of stacked plastic strips, blue light) and CEA's gas detectors (flat panels
 *  on a frame, outside the pyramid). */
export function buildDetectors(P) {
  const kek = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: '#C9CDD3', roughness: 0.35, metalness: 0.6 });
  const glow = new THREE.MeshStandardMaterial({ color: '#1B2433', emissive: new THREE.Color('#3E7BFF'), emissiveIntensity: 0, roughness: 0.3 });
  for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), glow); p.position.y = 0.15 + k * 0.22; kek.add(p); }
  for (const [x, z] of [[-0.47, -0.47], [0.47, -0.47], [-0.47, 0.47], [0.47, 0.47]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.04), frame); c.position.set(x, 0.47, z); kek.add(c); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: '#30343A', roughness: 0.5 })); box.position.set(0.7, 0.09, 0); kek.add(box);
  const cea = new THREE.Group();
  const panel = new THREE.MeshStandardMaterial({ color: '#2A3A2E', emissive: new THREE.Color('#41FF9A'), emissiveIntensity: 0, roughness: 0.4 });
  for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.03), panel); p.position.set(0, 0.5 + k * 0.18, k * 0.28); p.rotation.x = -0.45; cea.add(p); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.3), frame); rail.position.set(-0.3, 0.6, 0.42); rail.rotation.x = -0.45; cea.add(rail);
  const rail2 = rail.clone(); rail2.position.x = 0.3; cea.add(rail2);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), frame); leg.position.set(-0.3, 0.45, 0.0); cea.add(leg); const leg2 = leg.clone(); leg2.position.x = 0.3; cea.add(leg2);
  const tent = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 2.4), new THREE.MeshStandardMaterial({ color: '#D9D3C4', roughness: 0.9, transparent: true, opacity: 0.25 })); tent.position.set(0, 0.95, 0.4); cea.add(tent);
  return { kek, cea, kekGlow: glow, ceaGlow: panel };
}

// ================================================================== the emulsion under the microscope (1 unit = 10 um)
// The gel is a plane; every muon track is its own small quad (a chain of dark silver grains) that appears at its time.
export function buildEmulsion(P, { tracks = 1700, seed = 9 } = {}) {
  // bright-field microscope view of a developed emulsion film: pale gel with stray silver grains, and muon tracks as
  // lines of black grains. Muons arrive close to vertical, so seen from above most tracks are short dashes.
  const r = mulberry(seed);
  const g = new THREE.Group();
  const gel = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.ShaderMaterial({
    uniforms: { uFocus: { value: 0.5 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uFocus; ${NOISE}
      void main(){ vec2 p = vP;
        vec3 c = vec3(0.9, 0.86, 0.75) * (0.9 + 0.1 * fbm(p * 0.25));
        c *= 0.95 + 0.05 * vnoise(p * 3.1);
        // stray grains (the film's background fog), a few in focus, most soft
        vec2 q = p * 34.; vec2 cell = floor(q); vec2 f = fract(q) - 0.5;
        float h = h21(cell); vec2 o = vec2(h21(cell + 3.1), h21(cell + 7.7)) - 0.5;
        float dd = length(f - o * 0.6);
        float sharp = h21(cell + 11.3);
        float gr = step(0.965, h) * (1. - smoothstep(0.12, 0.12 + 0.25 * sharp + 0.05, dd));
        c *= 1. - 0.55 * gr * (0.4 + 0.6 * sharp);
        float vig = smoothstep(16., 5., length(p * vec2(1., 0.75)));
        gl_FragColor = vec4(c * (0.55 + 0.55 * vig), 1.); }`,
  }));
  g.add(gel);
  const base = new THREE.PlaneGeometry(1, 1);
  const ig = new THREE.InstancedBufferGeometry(); ig.index = base.index; ig.setAttribute('position', base.attributes.position); ig.setAttribute('uv', base.attributes.uv);
  const N = tracks, A = new Float32Array(N * 4), B = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const ct = Math.pow(r(), 1 / 4), tz = Math.sqrt(1 - ct * ct) / ct;   // zenith: cos^2 law
    const L = 0.2 + Math.min(4, tz * 2.6) + r() * 0.25, ang = r() * Math.PI * 2;
    A.set([(r() - 0.5) * 16, (r() - 0.5) * 24, ang, L], i * 4);
    B.set([i / N, r(), r() * 100, 0.024 + 0.012 * r()], i * 4);   // appear (0..1), depth, seed, grain radius
  }
  ig.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); ig.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  ig.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uShow: { value: 0 }, uFocus: { value: 0.5 } },
    vertexShader: `attribute vec4 aA, aB; uniform float uShow, uFocus; varying vec2 vUv; varying float vSeed, vBlur, vAge, vLen, vR;
      void main(){
        float ang = aA.z, L = aA.w; vec2 dir = vec2(cos(ang), sin(ang)), nrm = vec2(-dir.y, dir.x);
        float blur = abs(aB.y - uFocus) * 0.09;
        float w = aB.w * 2.2 + blur * 2.;
        vec2 p = aA.xy + dir * (position.x * (L + 2. * w)) + nrm * position.y * w * 2.;
        vUv = vec2(position.x * (L + 2. * w), position.y * w * 2.); vSeed = aB.z; vBlur = blur; vLen = L; vR = aB.w;
        vAge = clamp((uShow - aB.x) * 60., 0., 1.);
        gl_Position = vAge > 0. ? projectionMatrix * modelViewMatrix * vec4(p, 0.02 + aB.y * 0.01, 1.) : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying float vSeed, vBlur, vAge, vLen, vR; ${NOISE}
      void main(){
        // grains every ~2.4 radii along the track, a few missing, each a soft round dot
        float sp = vR * 2.4;
        float k = floor(vUv.x / sp); float fx = (fract(vUv.x / sp) - 0.5) * sp;
        float hk = h21(vec2(k, vSeed));
        float jit = (h21(vec2(k, vSeed + 4.)) - 0.5) * vR * 0.8;
        float d = length(vec2(fx, vUv.y - jit));
        float dot1 = (1. - smoothstep(vR * 0.6, vR + vBlur, d)) * step(0.22, hk);
        float ends = step(abs(vUv.x), vLen * 0.5);
        float a = dot1 * ends * vAge * (0.92 - min(vBlur * 4., 0.6));
        gl_FragColor = vec4(vec3(0.07, 0.06, 0.05), a);
      }`,
    transparent: true, depthWrite: false,
  });
  const trk = new THREE.Mesh(ig, mat); trk.frustumCulled = false; g.add(trk);
  return { group: g, mat, gel };
}

// ================================================================== the north face round the entrance (real blocks)
// The face plane: z = -halfAt(y); the outward normal leans north. Blocks are laid in courses, each stepped back.
export function buildNorthFace(P) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: new THREE.Color(P.lime), roughness: 0.92, metalness: 0 });
  patch(stone, {
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vW;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 w = vW;
        float n = vnoise3(w * 2.1) * 0.5 + vnoise3(w * 9.) * 0.3 + vnoise3(w * 41.) * 0.2;
        float pits = smoothstep(0.82, 0.93, vnoise3(w * 23.)) * 0.28 + smoothstep(0.84, 0.96, vnoise3(w * 140.)) * 0.25;
        float tone = vnoise3(floor(w * 0.6) + 0.3);
        diffuseColor.rgb *= (0.8 + 0.25 * tone) * (0.85 + 0.2 * n) * (1. - pits);
        float vPit = pits;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 w = vW; float e = 0.004;
          float h0 = vnoise3(w * 23.) + 0.4 * vnoise3(w * 140.);
          vec3 gr = vec3(vnoise3((w + vec3(e, 0, 0)) * 23.) + 0.4 * vnoise3((w + vec3(e, 0, 0)) * 140.) - h0,
                         vnoise3((w + vec3(0, e, 0)) * 23.) + 0.4 * vnoise3((w + vec3(0, e, 0)) * 140.) - h0,
                         vnoise3((w + vec3(0, 0, e)) * 23.) + 0.4 * vnoise3((w + vec3(0, 0, e)) * 140.) - h0) / e;
          normal = normalize(normal - (viewMatrix * vec4(gr * 0.0035, 0.)).xyz * 1.0); }`,
    },
  });
  const blocks = [];
  const r = mulberry(31);
  const yE = 16.3;                                  // entrance floor
  let y = 9.5;
  while (y < 31) {
    const h = 0.75 + r() * 0.5;
    const zf = -halfAt(y + h);                     // the step's front (this course's top edge on the face)
    let x = -13 + r() * 1.5;
    while (x < 13) {
      const L = 1.1 + r() * 1.6;
      // leave the entrance and the chevron area free
      const xc = x + L / 2;
      const inChev = Math.abs(xc) < 3.6 && y > yE - 0.3 && y < 24.5;
      if (!inChev) blocks.push({ x: xc, y: y + h / 2, z: zf + 0.55, sx: L - 0.03, sy: h - 0.02, sz: 1.1 + r() * 0.2, rot: (r() - 0.5) * 0.03 });
      x += L;
    }
    y += h;
  }
  const bg = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  // round the block edges a little (weathering)
  const bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(bp, i); const k = 1 - 0.06 * (Math.abs(v.x) > 0.49 && Math.abs(v.y) > 0.49 ? 1 : 0); bp.setXYZ(i, v.x * k, v.y, v.z); }
  bg.computeVertexNormals();
  const inst = new THREE.InstancedMesh(bg, stone, blocks.length);
  const m4 = new THREE.Matrix4();
  blocks.forEach((b, i) => { m4.compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.rot, 0)), new THREE.Vector3(b.sx, b.sy, b.sz)); inst.setMatrixAt(i, m4); });
  g.add(inst);
  // the entrance (a dark opening in a frame of big blocks) and the two pairs of chevron stones above it
  const zE = -halfAt(yE) + 0.1;
  const big = (w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
  const jamb1 = big(1.2, 1.5, 2.2); jamb1.position.set(-1.15, yE + 0.75, zE + 0.6); g.add(jamb1);
  const jamb2 = jamb1.clone(); jamb2.position.x = 1.15; g.add(jamb2);
  const lint = big(3.6, 1.0, 2.2); lint.position.set(0, yE + 1.85, zE + 0.4); g.add(lint);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshBasicMaterial({ color: '#050403' })); dark.position.set(0, yE + 0.7, zE + 0.2); dark.rotation.y = Math.PI; g.add(dark);
  const chev = [];
  for (const [lvl, w, yb] of [[0, 2.6, yE + 2.35], [1, 3.4, yE + 4.2]]) {
    for (const s of [-1, 1]) {
      const c = big(w, 0.85, 2.4 - lvl * 0.2);
      c.position.set(s * w * 0.42, yb + w * 0.32, zE + 0.2 + lvl * 0.9);
      c.rotation.set(0, 0, -s * 0.66);
      g.add(c); chev.push(c);
    }
  }
  // fill blocks around the chevrons
  for (const [x, yy, w, h] of [[-3.0, yE + 0.9, 1.6, 2.2], [3.0, yE + 0.9, 1.6, 2.2], [-3.3, yE + 3.4, 1.4, 2.6], [3.3, yE + 3.4, 1.4, 2.6], [0, yE + 7.6, 6.8, 1.2]]) {
    const b = big(w, h, 2); b.position.set(x, yy, -halfAt(yy) + 0.9); g.add(b);
  }
  // the probe: a 5 mm camera head on a black cable, sliding in through the joint between the upper chevrons
  const probe = new THREE.Group();
  const cableMat = new THREE.MeshStandardMaterial({ color: '#0E0F11', roughness: 0.35, metalness: 0.2 });
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 16), cableMat); cable.rotation.x = Math.PI / 2; probe.add(cable);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.012, 16), new THREE.MeshStandardMaterial({ color: '#B8BCC2', roughness: 0.25, metalness: 0.9 }));
  head.rotation.x = Math.PI / 2; probe.add(head);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.0018, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.5, 6) })); probe.add(led);
  g.add(probe);
  // a pencil (7 mm across the flats, yellow paint, ferrule, pink eraser), for scale
  const pencil = new THREE.Group();
  const pl = 0.16;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, pl, 6), new THREE.MeshStandardMaterial({ color: '#F2B71B', roughness: 0.35 })); body.rotation.x = Math.PI / 2; pencil.add(body);
  const wood = new THREE.Mesh(new THREE.ConeGeometry(0.0035, 0.018, 6), new THREE.MeshStandardMaterial({ color: '#E3C08F', roughness: 0.8 })); wood.rotation.x = -Math.PI / 2; wood.position.z = -pl / 2 - 0.009; pencil.add(wood);
  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.0011, 0.006, 8), new THREE.MeshStandardMaterial({ color: '#2A2A2C', roughness: 0.4, metalness: 0.3 })); lead.rotation.x = -Math.PI / 2; lead.position.z = -pl / 2 - 0.0185; pencil.add(lead);
  const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.0037, 0.0037, 0.012, 16), new THREE.MeshStandardMaterial({ color: '#C8CBD0', roughness: 0.25, metalness: 0.95 })); fer.rotation.x = Math.PI / 2; fer.position.z = pl / 2 + 0.006; pencil.add(fer);
  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.008, 16), new THREE.MeshStandardMaterial({ color: '#E88A8A', roughness: 0.8 })); eraser.rotation.x = Math.PI / 2; eraser.position.z = pl / 2 + 0.016; pencil.add(eraser);
  g.add(pencil);
  return { group: g, blocks: inst, chev, probe, cable, head, pencil, zE, yE, stone };
}

// ================================================================== the corridor seen through the probe
export function buildCorridor(P) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#BCAE96'), roughness: 0.95, side: THREE.BackSide });
  patch(mat, {
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vW;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 w = vW * 1.0;
        float n = vnoise3(w * 1.3) * 0.5 + vnoise3(w * 5.) * 0.3 + vnoise3(w * 17.) * 0.2;
        // block joints on the walls: courses of ~0.9 m, blocks 1.2-2 m
        float cy = w.y / 0.9; float row = floor(cy);
        float sx = (w.z) / (1.3 + 0.6 * h21(vec2(row, 1.))) + h21(vec2(row, 4.)) * 5.;
        float j = max(1. - smoothstep(0., 0.04, min(fract(cy), 1. - fract(cy))), 1. - smoothstep(0., 0.03, min(fract(sx), 1. - fract(sx))));
        diffuseColor.rgb *= (0.7 + 0.35 * n) * (1. - 0.55 * j) * (0.85 + 0.2 * vnoise3(floor(vec3(sx, row, 0.)) + 0.5));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 w = vW; float e = 0.01; float h0 = vnoise3(w * 6.);
          vec3 gr = vec3(vnoise3((w + vec3(e,0,0)) * 6.) - h0, vnoise3((w + vec3(0,e,0)) * 6.) - h0, vnoise3((w + vec3(0,0,e)) * 6.) - h0) / e;
          normal = normalize(normal - (viewMatrix * vec4(gr * 0.02, 0.)).xyz); }`,
    },
  });
  // cross-section: floor 2.1 wide, walls 1.6 high, a gabled roof to 2.6 (the corridor runs along +z for 9 m)
  const prof = [[-1.05, 0], [1.05, 0], [1.05, 1.6], [0, 2.6], [-1.05, 1.6]];
  const shape = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false, steps: 12 });
  // rough it up: jitter the vertices a little
  const p = geo.attributes.position, r = mulberry(4);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (r() - 0.5) * 0.04, p.getY(i) + (r() - 0.5) * 0.03, p.getZ(i));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat); g.add(mesh);
  // dust and rubble on the floor
  const rub = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#A89A82', roughness: 1 }), 60);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { const s = 0.03 + r() * 0.12; m4.compose(new THREE.Vector3((r() - 0.5) * 1.8, s * 0.4, 0.5 + r() * 8.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)), new THREE.Vector3(s, s * 0.6, s)); rub.setMatrixAt(i, m4); }
  g.add(rub);
  const led = new THREE.PointLight(new THREE.Color('#DDE8FF'), 6, 14, 1.6); g.add(led);
  const amb = new THREE.AmbientLight(new THREE.Color('#2A2E38'), 0.25); g.add(amb);
  return { group: g, led };
}
