// scenes/3d/lib/lab.js -- the experiments. Seedlings of paper birch, Douglas-fir and ponderosa pine (each can glow with
// traceable carbon (violet) or with switched-on defences (green shimmer)); a clear labelling bag with a syringe of
// tagged CO2; a shade cloth on a frame; a nursery pot cut open to show the two seedlings' roots and the fungus through a
// mesh barrier; western spruce budworm caterpillars that crawl and chew; a greenhouse bench of pots.
import * as THREE from 'three';
import { patch, mulberry, vnoise as jvn } from './common.js';
import { taperTube, mergeGeos, needleSprayTexture } from './trees.js';
import { withSoil } from './soil.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAG = '#C77DFF', SHIELD = '#7CF29A';

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Glow uniforms shared by a plant's materials: uTag (violet tracer), uShield (defences), uChew (needles eaten). */
function plantGlow(mat, U, key) {
  patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vPW;', fHead: 'varying vec3 vPW; uniform float uTag, uShield, uChew, uTime, uNear; uniform vec3 uTagCol, uShieldCol;',
    vert: { '#include <project_vertex>': `#include <project_vertex>
      #ifdef USE_INSTANCING
        vPW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
      #else
        vPW = (modelMatrix * vec4(transformed, 1.)).xyz;
      #endif` },
    frag: {
      '#include <alphatest_fragment>': `#include <alphatest_fragment>
        if (uChew > 0.) { float k = vnoise(vPW.xz * 260. + vPW.y * 180.); if (k < uChew * 1.1 - 0.05) discard; }
        if (length(vViewPosition) < uNear) discard;          // a macro lens pushed through the sprays: clear what is right at the lens`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float pulse = 0.65 + 0.35 * sin(uTime * 5. - vPW.y * 30.);
          totalEmissiveRadiance += uTagCol * uTag * (0.6 + 0.6 * vnoise(vPW.xy * 60. + uTime)) * pulse;
          float hex = smoothstep(0.42, 0.5, abs(fract(vPW.y * 40. - uTime * 0.8) - 0.5)) ;
          totalEmissiveRadiance += uShieldCol * uShield * (0.35 + 0.9 * hex) * (0.7 + 0.3 * sin(uTime * 7.)); }`,
    },
  });
  mat.customProgramCacheKey = () => 'plant2-' + key;
  return mat;
}
export function plantUniforms() {
  return { uTag: { value: 0 }, uShield: { value: 0 }, uChew: { value: 0 }, uTime: { value: 0 }, uNear: { value: 0 },
    uTagCol: { value: new THREE.Color(TAG) }, uShieldCol: { value: new THREE.Color(SHIELD) } };
}

// ---------------------------------------------------------------- seedlings
function birchLeafTex() {
  return canvasTex(256, 256, (g, W, H) => {
    g.translate(W / 2, H * 0.92);
    const grd = g.createLinearGradient(0, 0, 0, -H * 0.85); grd.addColorStop(0, '#3f7a1c'); grd.addColorStop(1, '#78b03a');
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, 0);
    // ovate, pointed, doubly serrated
    const N = 40; const pts = [];
    for (let i = 0; i <= N; i++) { const u = i / N; const w = 0.42 * W * Math.sin(Math.PI * Math.pow(u, 0.75)) * (1 - 0.15 * u); const ser = (i % 2 ? 4 : 0) + (i % 4 === 1 ? 3 : 0); pts.push([w + ser, -u * H * 0.85]); }
    for (const [x, y] of pts) g.lineTo(x, y); for (const [x, y] of pts.reverse()) g.lineTo(-x, y);
    g.fill();
    g.strokeStyle = 'rgba(200,230,150,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -H * 0.82); g.stroke();
    g.lineWidth = 1.6;
    for (let i = 1; i < 9; i++) { const y = -i * H * 0.085; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, y); g.lineTo(s * W * 0.3 * Math.sin(Math.PI * i / 10), y - H * 0.08); g.stroke(); } }
  });
}
export function birchSeedling({ h = 0.46, seed = 3 } = {}) {
  const U = plantUniforms(), g = new THREE.Group(), R = mulberry(seed);
  const pts = [], radii = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(V3(0.012 * Math.sin(u * 4), u * h, 0.008 * Math.cos(u * 3))); radii.push(0.0055 * (1 - 0.75 * u) + 0.0008); }
  const stemMat = plantGlow(new THREE.MeshStandardMaterial({ color: 0x6a3426, roughness: 0.6 }), U, 'bstem');
  const stem = new THREE.Mesh(taperTube(pts, radii, { radial: 8, cap: true }), stemMat); stem.castShadow = true; g.add(stem);
  const leafGeo = new THREE.PlaneGeometry(1, 1, 4, 4); leafGeo.translate(0, 0.5, 0);
  { const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.25 * x * x - 0.12 * y * y); } leafGeo.computeVertexNormals(); }
  const leafMat = plantGlow(new THREE.MeshStandardMaterial({ map: birchLeafTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55 }), U, 'bleaf');
  const nL = 11, leaves = new THREE.InstancedMesh(leafGeo, leafMat, nL);
  for (let i = 0; i < nL; i++) {
    const u = 0.25 + 0.72 * i / nL, k = Math.floor(u * 16), p = pts[k];
    const az = i * 2.4, s = 0.055 + 0.03 * Math.sin(Math.PI * u) + 0.01 * R();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9 + 0.3 * R(), az, 0, 'YXZ'));
    leaves.setMatrixAt(i, new THREE.Matrix4().compose(p.clone().add(V3(Math.cos(az) * 0.006, 0, -Math.sin(az) * 0.006)), q, V3(s * 0.72, s, s)));
  }
  leaves.castShadow = true; g.add(leaves);
  return { group: g, U };
}

/** A flat, soft fir needle (base at the origin, along +y, 1 unit long), slightly keeled. */
export function needleGeo(lo = false) {
  const g = lo ? new THREE.CylinderGeometry(0.0006, 0.00085, 1, 3, 1, true) : new THREE.CylinderGeometry(0.0006, 0.00085, 1, 5, 4); g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), tip = Math.min(1, (1 - y) / 0.12); p.setX(i, p.getX(i) * 1.7 * (0.35 + 0.65 * tip)); p.setZ(i, p.getZ(i) * 0.55 * (0.35 + 0.65 * tip)); }
  g.computeVertexNormals();
  return g;
}
/** Twig and needle layout of a Douglas-fir seedling of height h: whorls of twigs (spr gets {y, az, L} per twig). */
export function firNeedleLayout({ h, R, spr = [], density = 1 }) {
  const twigs = [], needles = [];
  const clothe = (p0, d, len, k0) => {
    const n = Math.round(len / 0.0026 * density), side = V3(0, 1, 0).cross(d); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    const up = d.clone().cross(side).normalize();
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n, az = i * 2.39996 + R() * 0.3;
      const rad = side.clone().multiplyScalar(Math.cos(az)).addScaledVector(up, Math.sin(az));
      rad.addScaledVector(up, -rad.dot(up) * 0.55).normalize();                 // spread to the sides (two-ranked)
      const nd = d.clone().multiplyScalar(0.62 - 0.25 * s).add(rad).normalize();
      const L = (0.017 + 0.008 * R()) * (0.55 + 0.45 * Math.min(1, (1 - s) / 0.25 + 0.3));
      const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), nd);
      const tw = new THREE.Quaternion().setFromAxisAngle(nd, (R() - 0.5) * 0.6); q.premultiply(tw);
      needles.push({ m: new THREE.Matrix4().compose(p0.clone().addScaledVector(d, s * len), q, V3(1, L, 1)), k: Math.min(1, k0 + 0.6 * s) });
    }
  };
  // the leader (the stem above the first whorl) and its needles
  clothe(V3(0, h * 0.18, 0), V3(0, 1, 0), h * 0.82, 0.25);
  for (let w = 0; w < 5; w++) {
    const u = 0.24 + 0.15 * w, y = u * h, L = (0.13 * (1 - u) + 0.025) * (0.9 + 0.2 * R());
    const nk = 4 + (w < 3 ? 1 : 0);
    for (let k = 0; k < nk; k++) {
      const az = k * (Math.PI * 2 / nk) + w * 0.7 + R() * 0.3;
      const d = V3(-Math.sin(az) * 0.98, 0.199, -Math.cos(az) * 0.98).normalize();
      spr.push({ y, az, L });
      const pts = [V3(0, y, 0), V3(0, y, 0).addScaledVector(d, L * 0.5).add(V3(0, -0.004, 0)), V3(0, y, 0).addScaledVector(d, L).add(V3(0, -0.01 * L / 0.1, 0))];
      twigs.push({ pts, radii: [0.0016, 0.0011, 0.0006] });
      clothe(pts[0].clone().addScaledVector(d, 0.006), d, L, 0.05 + 0.12 * w);
    }
  }
  return { twigs, needles };
}
/** One merged geometry of a whole seedling (stem, twigs, needles) with vertex colours, for instancing on a bench. */
export function seedlingMergedGeo({ h = 0.3, seed = 7 } = {}) {
  const R = mulberry(seed), { twigs, needles } = firNeedleLayout({ h, R, density: 0.55 });
  const geos = [], ng = needleGeo(true), c = new THREE.Color();
  const sp = [], sr = []; for (let i = 0; i <= 8; i++) { const u = i / 8; sp.push(V3(0.003 * Math.sin(u * 5), u * h, 0)); sr.push(0.0055 * (1 - 0.8 * u) + 0.0008); }
  const paint = (g, col) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  geos.push(paint(taperTube(sp, sr, { radial: 6, cap: true }), new THREE.Color(0.25, 0.15, 0.08)));
  for (const t of twigs) geos.push(paint(taperTube(t.pts, t.radii, { radial: 4, cap: false }), new THREE.Color(0.28, 0.18, 0.1)));
  for (const n of needles) { const g = ng.clone(); g.applyMatrix4(n.m); c.setRGB(0.16 + 0.08 * n.k, 0.3 + 0.16 * n.k, 0.1 + 0.06 * n.k); geos.push(paint(g.toNonIndexed(), c)); }
  for (const g of geos) { if (g.index) continue; const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
  for (const g of geos) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return mergeGeos(geos);
}

export function firSeedling({ h = 0.36, seed = 4, pine = false } = {}) {
  const U = plantUniforms(), g = new THREE.Group(), R = mulberry(seed), spr = [];
  const pts = [], radii = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(V3(0.004 * Math.sin(u * 5), u * h, 0)); radii.push(0.006 * (1 - 0.8 * u) + 0.0008); }
  const stemMat = plantGlow(new THREE.MeshStandardMaterial({ color: pine ? 0x7a5a3a : 0x5a3a22, roughness: 0.8 }), U, (pine ? 'p' : 'f') + 'stem');
  const stem = new THREE.Mesh(taperTube(pts, radii, { radial: 8, cap: true }), stemMat); stem.castShadow = true; g.add(stem);
  if (!pine) {
    // little Douglas-fir: whorls of twigs, every twig and the leader clothed in flat soft needles (spiral, spreading
    // to two sides), the lower needles a darker older green
    const { twigs, needles: nl } = firNeedleLayout({ h, R, spr });
    const twigMat = plantGlow(new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.75 }), U, 'ftwig');
    const tw = new THREE.Mesh(mergeGeos(twigs.map((t) => taperTube(t.pts, t.radii, { radial: 5, cap: true }))), twigMat); tw.castShadow = true; g.add(tw);
    const ng = needleGeo();
    const mat = plantGlow(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, vertexColors: false }), U, 'fneedle');
    const needles = new THREE.InstancedMesh(ng, mat, nl.length), c = new THREE.Color();
    nl.forEach((n, i) => { needles.setMatrixAt(i, n.m); c.setRGB(0.16 + 0.08 * n.k, 0.3 + 0.16 * n.k, 0.1 + 0.06 * n.k); needles.setColorAt(i, c); });
    needles.castShadow = true; g.add(needles);
  } else {
    // ponderosa pine seedling: long needles in bundles, a tuft round the top
    const ng = new THREE.CylinderGeometry(0.0006, 0.0011, 1, 3, 1); ng.translate(0, 0.5, 0);
    const mat = plantGlow(new THREE.MeshStandardMaterial({ color: 0x4c7a2a, roughness: 0.5 }), U, 'pneedle');
    const list = [];
    for (let i = 0; i < 260; i++) {
      const u = 0.35 + 0.65 * Math.pow(R(), 0.6), y = u * h, az = R() * 6.3, up = 0.25 + 0.9 * u * R();
      const L = 0.09 + 0.06 * R();
      list.push(new THREE.Matrix4().compose(V3(0, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - up, az, 0, 'YXZ')), V3(1, L, 1)));
    }
    const needles = new THREE.InstancedMesh(ng, mat, list.length); list.forEach((m, i) => needles.setMatrixAt(i, m));
    needles.castShadow = true; g.add(needles);
  }
  return { group: g, U, spr };
}

/** Roots of a seedling (for the cutaways): thin wandering tubes from (0, 0, 0) downward; returns {mesh, tips}. */
export function seedlingRoots({ seed = 1, depth = 0.22, spread = 0.12, n = 7, mat = null, zMax = -0.006, r = 1 } = {}) {
  const R = mulberry(seed), geos = [], tips = [];
  for (let k = 0; k < n; k++) {
    const pts = [V3(0, 0, -0.01)], radii = [0.004 * r];
    const p = V3(0, -0.005, -0.01), d = V3(Math.cos(k * 2.3) * 0.6, -1, Math.sin(k * 2.3) * 0.6 - 0.2).normalize();
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      d.add(V3(R() - 0.5, (R() - 0.5) * 0.3, R() - 0.5).multiplyScalar(0.5)).normalize();
      p.addScaledVector(d, (depth * (0.6 + 0.6 * R())) / steps);
      p.x = Math.max(-spread * 1.4, Math.min(spread * 1.4, p.x)); if (p.z > zMax) p.z = zMax - (p.z - zMax);
      pts.push(p.clone()); radii.push((0.0035 * (1 - i / steps) + 0.0006) * r);
    }
    geos.push(taperTube(pts, radii, { radial: 5, cap: true }));
    tips.push({ p: p.clone(), ord: 3 }); tips.push({ p: pts[Math.floor(steps * 0.6)].clone(), ord: 3 });
  }
  const m = mat || withSoil(new THREE.MeshStandardMaterial({ color: 0xC8A27A, roughness: 0.7 }));
  return { mesh: new THREE.Mesh(mergeGeos(geos), m), tips };
}

// ---------------------------------------------------------------- labelling bag, syringe, gas
export function buildBag({ r = 0.15, h = 0.55 } = {}) {
  const g = new THREE.Group();
  const prof = []; for (let i = 0; i <= 24; i++) { const u = i / 24; prof.push(new THREE.Vector2(r * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 0.55 + 0.12))) * (u > 0.92 ? 1 - (u - 0.92) * 8 : 1) + 0.002, u * h)); }
  const geo = new THREE.LatheGeometry(prof, 48), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.06 * (jvn(Math.atan2(z, x) * 3 + 5, y * 9) - 0.5) + 0.03 * (jvn(Math.atan2(z, x) * 11, y * 30) - 0.5); p.setXYZ(i, x * k, y, z * k); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
  const bag = new THREE.Mesh(geo, mat); bag.renderOrder = 8; g.add(bag);
  // the tie at the base
  const tie = new THREE.Mesh(new THREE.TorusGeometry(r * 0.36, 0.004, 8, 32), new THREE.MeshStandardMaterial({ color: 0xE8C040, roughness: 0.5 })); tie.rotation.x = Math.PI / 2; tie.position.y = 0.02; g.add(tie);
  return { group: g, mat };
}
export function buildSyringe() {
  const g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  barrel.renderOrder = 9;
  const gas = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.1, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(TAG).multiplyScalar(1.6), transparent: true, opacity: 0.55, depthWrite: false }));
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4 }));
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 24), new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4 }));
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 1, roughness: 0.2 }));
  needle.position.y = -0.09; plunger.position.y = 0.1; head.position.y = 0.16;
  g.add(barrel, gas, plunger, head, needle);
  return { group: g, plunger, head, gas, set(k) { plunger.position.y = 0.1 - 0.09 * k; head.position.y = 0.16 - 0.09 * k; gas.scale.y = Math.max(0.02, 1 - k); gas.position.y = -0.05 * k; } };
}
export function gasParticles({ n = 260, r = 0.12, h = 0.5, seed = 9 } = {}) {
  const R = mulberry(seed), pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = R() * 6.3, rr = r * Math.sqrt(R()); pos.set([Math.cos(a) * rr, 0.05 + h * R(), Math.sin(a) * rr], i * 3); ph[i] = R(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  geo.boundingSphere = new THREE.Sphere(V3(), 100);
  const U = { uTime: { value: 0 }, uAmt: { value: 0 }, uPixH: { value: 1920 }, uSrc: { value: V3(0.1, 0.4, 0) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aPh; uniform float uTime, uAmt, uPixH; uniform vec3 uSrc; varying float vI;
      void main(){ float k = clamp(uAmt * 1.4 - aPh * 0.4, 0., 1.);
        vec3 p = mix(uSrc, position, k) + 0.01 * vec3(sin(uTime * 1.3 + aPh * 30.), sin(uTime * 1.1 + aPh * 17.), cos(uTime * 1.2 + aPh * 23.));
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.); vI = k * (0.6 + 0.4 * sin(uTime * 3. + aPh * 50.));
        gl_Position = projectionMatrix * mv; gl_PointSize = mv.z > -0.02 ? 0. : min(40., 0.006 * uPixH / -mv.z); }`,
    fragmentShader: `varying float vI; void main(){ vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 16.); gl_FragColor = vec4(vec3(0.78, 0.49, 1.0) * vI * a * 1.4, 1.); }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return { points: pts, U };
}

export function buildShadeCloth({ w = 0.5, d = 0.4, h = 0.55 } = {}) {
  const g = new THREE.Group();
  const tex = canvasTex(128, 128, (c, W, H) => { c.fillStyle = 'rgba(20,20,22,0.92)'; c.fillRect(0, 0, W, H); c.clearRect(0, 0, 0, 0);
    for (let i = 0; i < W; i += 8) for (let j = 0; j < H; j += 8) c.clearRect(i + 5, j + 5, 2, 2); });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 8);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 8, 8), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.9 }));
  cloth.rotation.x = -Math.PI / 2; cloth.position.y = h; cloth.castShadow = true;
  const sideCloth = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 0.8), cloth.material); sideCloth.position.set(0, h * 0.6, -d / 2); sideCloth.castShadow = true;
  g.add(cloth, sideCloth);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 });
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.012, h + 0.1, 0.012), postMat); post.position.set(x, (h + 0.1) / 2 - 0.05, z); post.castShadow = true; g.add(post);
  }
  return g;
}

// ---------------------------------------------------------------- caterpillars (western spruce budworm larvae, ~2.5 cm)
export function buildCaterpillar({ seed = 1 } = {}) {
  const g = new THREE.Group(), segs = [];
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  patch(bodyMat, {
    vHead: 'varying vec3 vCL;', fHead: 'varying vec3 vCL;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvCL = position;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float ang = atan(vCL.z, vCL.y);
      float spot = smoothstep(0.2, 0.12, length(vec2(abs(ang) - 0.55, vCL.x * 1.6))) ;
      vec3 c = mix(vec3(0.2, 0.1, 0.055), vec3(0.42, 0.24, 0.13), smoothstep(-0.6, 0.9, vCL.y));
      c = mix(c, vec3(0.62, 0.5, 0.3), smoothstep(-0.2, -0.9, vCL.y) * 0.5);         // paler belly
      c = mix(c, vec3(0.92, 0.86, 0.68), spot * 0.9);                                 // ivory tubercles
      diffuseColor.rgb *= c;` },
  });
  bodyMat.customProgramCacheKey = () => 'cater1';
  const headMat = new THREE.MeshStandardMaterial({ color: 0x2a160a, roughness: 0.25 });
  const sg = new THREE.SphereGeometry(1, 16, 12);
  for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(sg, i === 0 ? headMat : bodyMat); m.castShadow = true; g.add(m); segs.push(m); }
  const legs = [];
  const lg = new THREE.CylinderGeometry(0.0006, 0.0009, 0.002, 6);
  for (let i = 0; i < 16; i++) { const l = new THREE.Mesh(lg, bodyMat); g.add(l); legs.push(l); }
  const L = 0.024, r = 0.0022;
  return {
    group: g,
    /** crawl phase c (cycles), chew k (0..1 head bob): segments follow a travelling hump along -x */
    pose(c, k = 0) {
      for (let i = 0; i < segs.length; i++) {
        const u = i / (segs.length - 1);
        const hump = Math.max(0, Math.sin((u - c) * Math.PI * 2)) ** 2;
        const x = -u * L + 0.002 * Math.sin((u - c) * Math.PI * 2);
        const y = r + hump * 0.0025 + (i === 0 ? 0.0012 * Math.sin(k * Math.PI * 2) : 0);
        const rr = i === 0 ? r * 1.0 : r * (1.05 - 0.25 * Math.abs(u - 0.45));
        segs[i].position.set(x, y, 0); segs[i].scale.set(rr * 1.15, rr, rr);
      }
      legs.forEach((l, j) => { const s = segs[1 + (j >> 1) % 10]; l.position.set(s.position.x, 0.0008, (j & 1 ? 1 : -1) * r * 0.7); });
    },
  };
}

// ---------------------------------------------------------------- nursery pot (cut open toward +z), its soil, the mesh barrier
export function buildPot({ r = 0.11, h = 0.2, cut = true } = {}) {
  const g = new THREE.Group();
  const prof = [[r * 0.78, 0], [r * 0.95, h * 0.98], [r * 1.02, h], [r * 1.02, h * 1.05], [r * 0.97, h * 1.05], [r * 0.9, h * 0.98], [r * 0.73, 0.006], [0.001, 0.006]].map(([a, b]) => new THREE.Vector2(a, b));
  const phi0 = cut ? Math.PI * 0.0 : 0, phiL = cut ? Math.PI * 1.0 : Math.PI * 2;
  const potGeo = new THREE.LatheGeometry(prof.reverse(), 64, phi0 + Math.PI / 2, phiL);
  const potMat = withSoil(new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.45, side: THREE.DoubleSide }));
  const pot = new THREE.Mesh(potGeo, potMat); pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
  // ribbed rim highlight band
  return { group: g, pot };
}
export function buildMesh({ w = 0.2, h = 0.19 } = {}) {
  const tex = canvasTex(256, 256, (c, W, H) => { c.strokeStyle = 'rgba(210,210,200,0.9)'; c.lineWidth = 2; for (let i = 0; i <= W; i += 10) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.01, h), withSoil(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 })));
  m.rotation.y = Math.PI / 2; m.scale.x = w / 0.01;
  return m;
}

export function buildGreenhouse({ rows = 5, cols = 9, seed = 21, hole = [0, 4] } = {}) {
  const g = new THREE.Group(), R = mulberry(seed);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7a7a78, metalness: 0.6, roughness: 0.4 });
  const potG = new THREE.CylinderGeometry(0.11, 0.085, 0.2, 24); potG.translate(0, 0.1, 0);
  const soilG = new THREE.CylinderGeometry(0.105, 0.105, 0.01, 24); soilG.translate(0, 0.195, 0);
  const n = rows * cols * 2;
  const pots = new THREE.InstancedMesh(potG, new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.45 }), n);
  const soils = new THREE.InstancedMesh(soilG, new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 1 }), n);
  const seedGeos = [seedlingMergedGeo({ h: 0.27, seed: 31 }), seedlingMergedGeo({ h: 0.31, seed: 32 }), seedlingMergedGeo({ h: 0.24, seed: 33 })];
  const seedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const seedl = seedGeos.map((sg) => new THREE.InstancedMesh(sg, seedMat, n)); const sk = [0, 0, 0];
  let k = 0;
  for (let b = 0; b < 2; b++) {
    const bz = b === 0 ? 0 : -1.6;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(cols * 0.3 + 0.3, 0.04, rows * 0.28 + 0.2), benchMat); bench.position.set(0, -0.02, bz - rows * 0.14); bench.receiveShadow = bench.castShadow = true; g.add(bench);
    for (const lx of [-1, 1]) for (const lz of [0, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.8, 0.04), benchMat); leg.position.set(lx * (cols * 0.15), -0.42, bz - lz * rows * 0.28); leg.castShadow = true; g.add(leg); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      if (b === 0 && i === hole[0] && j === hole[1]) continue;
      const m = new THREE.Matrix4().compose(V3((j - (cols - 1) / 2) * 0.3, 0, bz - i * 0.28 - 0.1), new THREE.Quaternion(), V3(1, 1, 1));
      pots.setMatrixAt(k, m); soils.setMatrixAt(k, m);
      const s = 0.85 + 0.3 * R();
      const v = Math.floor(R() * 3); seedl[v].setMatrixAt(sk[v]++, new THREE.Matrix4().compose(V3((j - (cols - 1) / 2) * 0.3 + 0.02 * (R() - 0.5), 0.19, bz - i * 0.28 - 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6, 0)), V3(s, s, s)));
      k++;
    }
  }
  for (const o of [pots, soils]) { o.count = k; o.castShadow = true; o.receiveShadow = true; g.add(o); }
  seedl.forEach((o, v) => { o.count = sk[v]; o.castShadow = true; o.receiveShadow = true; g.add(o); });
  // the glasshouse frame: roof bars catching the light
  const barMat = new THREE.MeshStandardMaterial({ color: 0xe8ece8, metalness: 0.5, roughness: 0.3 });
  for (let i = -6; i <= 6; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 12), barMat); bar.position.set(i * 0.7, 2.6 + 0.4 * (1 - Math.abs(i) / 6), -3); g.add(bar); }
  for (let j = 0; j < 8; j++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(9, 0.03, 0.03), barMat); bar.position.set(0, 2.4, 2 - j * 1.4); g.add(bar); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.82; floor.receiveShadow = true; g.add(floor);
  return g;
}
