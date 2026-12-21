// scenes/3d/lib/trees.js -- Douglas-firs for a British Columbia forest: furrowed red-brown bark, a high crown of
// drooping branch sprays, a flared base and a root system that spreads through the soil (its tips are where the
// fungus plugs in). Also: background trunks for the misty depth, and seedlings (fir, pine, birch) for the experiments.
import * as THREE from 'three';
import { patch, mulberry, vnoise as jvn, fbm as jfbm } from './common.js';
import { withSoil } from './soil.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- textures (canvas, generated once)
let sprayTex = null;
export function needleSprayTexture() {
  if (sprayTex) return sprayTex;
  const W = 256, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
  const R = mulberry(77);
  // a flat spray: a main twig up the middle, side twigs, short flat needles in two ranks (Douglas-fir)
  const needle = (x, y, ang, len, shade) => {
    g.strokeStyle = `rgb(${Math.round(60 + 70 * shade)},${Math.round(110 + 90 * shade)},${Math.round(40 + 40 * shade)})`;
    g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  };
  const twig = (x0, y0, ang, len, w, depth) => {
    const steps = Math.max(4, Math.round(len / 6));
    let x = x0, y = y0, a = ang;
    g.strokeStyle = '#3a2a1a';
    for (let i = 0; i < steps; i++) {
      const nx = x + Math.cos(a) * len / steps, ny = y + Math.sin(a) * len / steps;
      g.lineWidth = w * (1 - i / steps) + 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      const u = i / steps, nl = 14 + 6 * R() - 6 * u;
      for (const s of [-1, 1]) needle(nx, ny, a + s * (1.15 + 0.25 * R()), nl * (1 - 0.35 * u), 0.35 + 0.6 * R());
      if (depth > 0 && i % 2 === 1 && i < steps - 2) twig(nx, ny, a + (i % 4 === 1 ? 0.7 : -0.7) + 0.2 * (R() - 0.5), len * (0.42 - 0.25 * u), w * 0.5, depth - 1);
      x = nx; y = ny; a += (R() - 0.5) * 0.08;
    }
    for (let k = 0; k < 4; k++) needle(x, y, a + (k - 1.5) * 0.35, 12, 0.7 + 0.3 * R());
  };
  twig(W / 2, H - 6, -Math.PI / 2, H - 30, 7, 2);
  sprayTex = new THREE.CanvasTexture(cv);
  sprayTex.colorSpace = THREE.SRGBColorSpace; sprayTex.anisotropy = 8;
  return sprayTex;
}

// ---------------------------------------------------------------- bark
export function barkMaterial({ hue = 'fir', soil = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const fir = hue === 'fir';
  patch(mat, {
    // uTCut: a scan line sweeps the trunks away inside a capsule (C to E, radius R) to turn a plot into a map
    uniforms: { uMossSide: { value: new THREE.Vector2(-0.6, -0.8) }, uTCut: { value: 0 }, uTCutC: { value: new THREE.Vector3() }, uTCutE: { value: new THREE.Vector3() },
      uTCutR: { value: 0 }, uTCutCol: { value: new THREE.Color('#9FF3FF') } },
    vHead: 'varying vec3 vBW; varying vec3 vBL; varying vec3 vBN; varying vec3 vBI;',
    fHead: `varying vec3 vBW; varying vec3 vBL; varying vec3 vBN; varying vec3 vBI; uniform vec2 uMossSide; uniform float uTCut, uTCutR; uniform vec3 uTCutC, uTCutE, uTCutCol;
      float barkH(vec2 q){
        // ${fir ? 'thick corky ridges with deep, braided furrows (Douglas-fir)' : 'smooth papery bark with dark lenticels (birch)'}
        ${fir ? `float a = vnoise(vec2(q.x * 7.0, q.y * 0.9)), b = vnoise(vec2(q.x * 15.0 + 3., q.y * 2.2));
        float r = 1. - abs(a * 2. - 1.); r = pow(max(r, 0.), 0.6) * 0.75 + 0.25 * b;
        float cracks = smoothstep(0.62, 0.7, vnoise(vec2(q.x * 26., q.y * 5.)));
        return r - cracks * 0.25 * r;` : `float l = smoothstep(0.72, 0.8, vnoise(vec2(q.x * 3.0, q.y * 22.0)));
        return 1. - l * 0.6 + 0.08 * vnoise(q * 40.);`}
      }`,
    vert: { '#include <project_vertex>': `#include <project_vertex>
      vBW = (modelMatrix * vec4(transformed, 1.)).xyz; vBL = position; vBN = normalize(mat3(modelMatrix) * objectNormal);
      { vec4 bi = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        bi = instanceMatrix * bi;
      #endif
        vBI = (modelMatrix * bi).xyz; }` },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float tcEdge = 0.;
        if (uTCut > 0.) { vec2 pa = vBI.xz - uTCutC.xz, ba = uTCutE.xz - uTCutC.xz; float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.);
          float inC = step(length(pa - ba * hh), uTCutR), hc = mix(62., -0.6, uTCut) + 0.5 * vnoise(vBI.xz * 4. + vBI.y * 2.);
          if (inC > 0.5 && vBI.y > hc) discard;
          tcEdge = inC * smoothstep(1.4, 0., hc - vBI.y) * (1. - step(0.999, uTCut)); }
        float ang = atan(vBL.z, vBL.x);
        vec2 q = vec2(ang * 0.55 * ${fir ? '1.0' : '0.6'} + vBL.y * 0.02, vBL.y);
        float h = barkH(q);
        ${fir ? `vec3 ridge = mix(vec3(0.30, 0.17, 0.10), vec3(0.47, 0.30, 0.20), vnoise(q * vec2(4., 0.6)));
        ridge = mix(ridge, vec3(0.42, 0.38, 0.33), smoothstep(0.6, 0.85, vnoise(q * vec2(3., 0.4) + 7.)) * 0.5);
        vec3 furrow = vec3(0.05, 0.03, 0.02);
        vec3 bc = mix(furrow, ridge, smoothstep(0.18, 0.55, h));` :
        `vec3 bc = mix(vec3(0.08, 0.07, 0.06), vec3(0.86, 0.84, 0.80), h);
        bc = mix(bc, vec3(0.55, 0.45, 0.38), smoothstep(0.7, 0.9, vnoise(q * vec2(2., 0.5))) * 0.4);`}
        // moss and lichen climbing the shady side of the base
        float side = dot(normalize(vBN.xz + 1e-4), normalize(uMossSide)) * 0.5 + 0.5;
        float mossM = smoothstep(0.55, 0.85, side * (1.2 - smoothstep(0.2, 2.6, vBL.y)) + 0.35 * fbm(q * vec2(2., 1.)) - 0.25);
        bc = mix(bc, mix(vec3(0.10, 0.20, 0.03), vec3(0.28, 0.42, 0.07), vnoise(q * 30.)), mossM * smoothstep(-0.2, 0.05, vBW.y));
        float lich = smoothstep(0.8, 0.9, vnoise(q * vec2(5., 2.) + 21.)) * smoothstep(1., 4., vBL.y);
        bc = mix(bc, vec3(0.55, 0.6, 0.5), lich * 0.6);
        diffuseColor.rgb *= bc;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float e = 0.01; float ang = atan(vBL.z, vBL.x); vec2 q = vec2(ang * 0.55 * ${fir ? '1.0' : '0.6'} + vBL.y * 0.02, vBL.y);
          float h0 = barkH(q);
          vec3 vp = -vViewPosition; vec3 dpx = dFdx(vp), dpy = dFdy(vp);
          float dhx = dFdx(h0), dhy = dFdy(h0);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2) * ${fir ? '0.55' : '0.12'};
          normal = normalize(abs(det) * normal - grad); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = 0.82 + 0.15 * h;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += uTCutCol * tcEdge * 4.;`,
    },
  });
  mat.customProgramCacheKey = () => 'bark2-' + hue + (soil ? '-s' : '');
  return soil ? withSoil(mat) : mat;
}

// a tapered tube along a list of points with radii (for trunks, roots, branches)
export function taperTube(pts, radii, { radial = 10, cap = false, wobble = 0, seed = 1 } = {}) {
  const n = pts.length, pos = [], nor = [], uv = [], idx = [];
  const T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    T.push(b.clone().sub(a).normalize());
  }
  let nrm = Math.abs(T[0].y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
  nrm = nrm.sub(T[0].clone().multiplyScalar(nrm.dot(T[0]))).normalize();
  for (let i = 0; i < n; i++) {
    if (i > 0) { nrm = nrm.sub(T[i].clone().multiplyScalar(nrm.dot(T[i]))).normalize(); }
    N.push(nrm.clone()); B.push(T[i].clone().cross(nrm).normalize());
  }
  let len = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) len += pts[i].distanceTo(pts[i - 1]);
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const w = wobble ? 1 + wobble * (jvn(i * 0.35 + seed, j * 0.9) - 0.5) : 1;
      const r = radii[i] * w;
      const d = N[i].clone().multiplyScalar(c).add(B[i].clone().multiplyScalar(s));
      pos.push(pts[i].x + d.x * r, pts[i].y + d.y * r, pts[i].z + d.z * r);
      nor.push(d.x, d.y, d.z); uv.push(j / radial, len);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  if (cap) {
    const c0 = pos.length / 3; const p = pts[n - 1];
    pos.push(p.x, p.y, p.z); nor.push(T[n - 1].x, T[n - 1].y, T[n - 1].z); uv.push(0.5, len);
    for (let j = 0; j < radial; j++) idx.push((n - 1) * (radial + 1) + j, (n - 1) * (radial + 1) + j + 1, c0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function mergeGeos(geos) {
  let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
  const names = Object.keys(geos[0].attributes);
  const out = {}; for (const k of names) out[k] = new Float32Array(nv * geos[0].attributes[k].itemSize);
  const idx = new Uint32Array(ni); let vo = 0, io = 0;
  for (const g of geos) {
    for (const k of names) out[k].set(g.attributes[k].array, vo * g.attributes[k].itemSize);
    for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
    vo += g.attributes.position.count; io += g.index.count;
  }
  const m = new THREE.BufferGeometry();
  for (const k of names) m.setAttribute(k, new THREE.BufferAttribute(out[k], geos[0].attributes[k].itemSize));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}

// ---------------------------------------------------------------- one Douglas-fir: trunk geometry + crown branch list + roots
export function firTrunkGeo({ H = 32, R = 0.5, seed = 1, below = 0.5 }) {
  const pts = [], radii = [];
  const lean = V3(jvn(seed, 1) - 0.5, 0, jvn(seed, 2) - 0.5).multiplyScalar(0.012);
  for (let i = 0; i <= 64; i++) {
    const u = i / 64, y = -below + (H + below) * Math.pow(u, 1.6);
    const flare = R * 0.75 * Math.exp(-Math.max(y, 0) / 0.55) + (y < 0 ? R * 0.75 * (1 + -y * 0.4) - R * 0.75 : 0);
    const r = Math.max(0.02, R * Math.pow(Math.max(0, 1 - y / H), 0.85) + flare);
    pts.push(V3(lean.x * y * y * 0.02 + lean.x * y, y, lean.z * y)); radii.push(r);
  }
  return taperTube(pts, radii, { radial: 30, wobble: 0.12, seed });
}

/** Crown branches as instance matrices: [{m: Matrix4, len}] for a tree at (x, z). */
export function firCrown({ H = 32, R = 0.5, crownBase = 0.45, seed = 1, x = 0, z = 0, density = 1 }) {
  const Rn = mulberry(seed * 13 + 5), out = [];
  const yb = H * crownBase;
  for (let y = yb; y < H - 0.3; y += 0.42 / density) {
    const u = (y - yb) / (H - yb);
    const nW = 4 + Math.floor(Rn() * 2);
    const L = 0.7 + (H * 0.13) * Math.pow(1 - u, 0.9) * (0.75 + 0.5 * Rn());
    for (let k = 0; k < nW; k++) {
      const az = (k / nW) * Math.PI * 2 + y * 2.39 + Rn() * 0.6;
      const r0 = R * Math.pow(Math.max(0, 1 - y / H), 0.85);
      const pitch = -0.15 - 0.35 * (1 - u) * Rn();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -az, pitch, 'YXZ'));
      const roll = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), (Rn() - 0.5) * 0.8);
      q.multiply(roll);
      m.compose(V3(x + Math.cos(az) * r0, y, z + Math.sin(az) * r0), q, V3(L, L * 0.42 * (0.8 + 0.4 * Rn()), 1));
      out.push(m);
    }
  }
  return out;
}

/** The branch spray card: a bent quad (x: along the branch 0..1, y: across), drooping toward the tip. */
export function sprayGeo() {
  const nx = 8, ny = 3, pos = [], uv = [], idx = [], nor = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const u = i / nx, v = j / ny - 0.5;
    const droop = -0.28 * u * u, curl = 0.12 * v * v * 4 * u;
    pos.push(u, v, droop + curl); uv.push(v + 0.5, u); nor.push(0, 0, 1);
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = i * (ny + 1) + j, b = a + ny + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  // the card lies in the branch's horizontal plane: rotate so local y (across) is horizontal and z is up
  g.rotateX(-Math.PI / 2);
  return g;
}

export function sprayMaterial() {
  const mat = new THREE.MeshStandardMaterial({ map: needleSprayTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, color: 0xd8e8c8 });
  patch(mat, {
    vHead: 'varying float vTipU; varying vec3 vSW;', fHead: 'varying float vTipU; varying vec3 vSW; uniform float uTrans, uCut; uniform vec3 uCutC, uCutE; uniform float uCutR;',
    uniforms: { uTrans: { value: 0.6 }, uCut: { value: 0 }, uCutC: { value: new THREE.Vector3() }, uCutE: { value: new THREE.Vector3() }, uCutR: { value: 999 } },
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvTipU = uv.y;\nvSW = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        if (uCut > 0.) { vec2 pa = vSW.xz - uCutC.xz, ba = uCutE.xz - uCutC.xz; float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.);   // a capsule from C to E
          float cr = smoothstep(uCutR, uCutR - 5., length(pa - ba * hh)); if (vnoise(vSW.xz * 0.9 + vSW.y * 0.35) < uCut * cr * 1.1 - 0.05) discard; }
        diffuseColor.rgb *= mix(vec3(0.55, 0.7, 0.5), vec3(1.15, 1.2, 0.85), smoothstep(0.55, 1.0, vTipU));   // fresh green tips
        diffuseColor.rgb *= 0.8 + 0.4 * vnoise(vSW.xz * 0.7 + vSW.y * 0.3);`,
      // light through the needles when the sun is behind them
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          { vec3 L = directionalLights[0].direction; vec3 V = normalize(vViewPosition);
            float back = pow(max(dot(V, L), 0.), 6.) * uTrans;
            reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * back * vec3(0.9, 1.1, 0.5); }
        #endif`,
    },
  });
  mat.customProgramCacheKey = () => 'spray2';
  return mat;
}

// ---------------------------------------------------------------- roots
/** Root system of a tree at (x, z) with base radius R: tapered tubes, and the tips (where the fungus plugs in). */
export function rootSystem({ x = 0, z = -2, R = 0.5, seed = 1, reach = 5, n = 8, maxZ = -0.06 }) {
  const Rn = mulberry(seed * 31 + 7);
  const geos = [], tips = [], paths = [];
  const clampZ = (p) => { if (p.z > maxZ) p.z = maxZ - (p.z - maxZ) * 0.6; return p; };
  const grow = (start, dir, len, r0, depth, ord) => {
    const pts = [start.clone()], radii = [r0];
    const p = start.clone(), d = dir.clone().normalize();
    const steps = Math.max(4, Math.round(len / 0.12));
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      d.x += (Rn() - 0.5) * 0.35; d.z += (Rn() - 0.5) * 0.35; d.y += (Rn() - 0.5) * 0.12 - 0.02;
      if (p.y < -0.9 + ord * 0.1) d.y += 0.05;         // laterals stay in the top metre (where the fungi are)
      if (p.y > -0.06) d.y -= 0.12;
      d.normalize();
      p.addScaledVector(d, len / steps); clampZ(p);
      pts.push(p.clone()); radii.push(Math.max(0.004, r0 * Math.pow(1 - u, 1.25) + 0.004));
      if (ord < 2 && i > 2 && i < steps - 2 && Rn() < (ord === 0 ? 0.16 : 0.12)) {
        const side = V3(-d.z, 0, d.x).multiplyScalar(Rn() < 0.5 ? -1 : 1);
        const nd = d.clone().multiplyScalar(0.5).add(side).add(V3(0, -0.15 - 0.2 * Rn(), 0)).normalize();
        grow(p.clone(), nd, len * (1 - u) * (0.45 + 0.35 * Rn()), radii[i] * 0.7, depth + 1, ord + 1);
      }
    }
    geos.push(taperTube(pts, radii, { radial: ord === 0 ? 10 : 6, cap: true, wobble: 0.1, seed: seed + ord }));
    paths.push({ pts, radii, ord });
    tips.push({ p: p.clone(), ord, dir: d.clone() });
    // fine feeder roots near the end of each root: little tufts that get the fungal mantles
    for (let k = 0; k < (ord === 0 ? 3 : 2); k++) {
      const i = Math.floor(steps * (0.55 + 0.45 * Rn()));
      const q = pts[Math.min(i, pts.length - 1)].clone().add(V3((Rn() - 0.5) * 0.25, -0.05 * Rn(), (Rn() - 0.5) * 0.25));
      clampZ(q); tips.push({ p: q, ord: 3, dir: d.clone() });
    }
  };
  const base = V3(x, -0.12, z);
  for (let k = 0; k < n; k++) {
    const az = (k / n) * Math.PI * 2 + Rn() * 0.5;
    const dir = V3(Math.cos(az), -0.25 - 0.15 * Rn(), Math.sin(az));
    const st = base.clone().add(V3(Math.cos(az) * R * 0.8, -0.05, Math.sin(az) * R * 0.8)); clampZ(st);
    grow(st, dir, reach * (0.6 + 0.5 * Rn()), R * 0.42, 0, 0);
  }
  // two sinkers
  for (let k = 0; k < 2; k++) grow(base.clone().add(V3((Rn() - 0.5) * R, -0.2, (Rn() - 0.5) * R)), V3((Rn() - 0.5) * 0.3, -1, (Rn() - 0.5) * 0.3), 1.8, R * 0.3, 0, 1);
  return { geo: mergeGeos(geos), tips, paths };
}

export function rootMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  patch(mat, {
    uniforms: { uRootGlow: { value: 0 }, uRootGlowCol: { value: new THREE.Color('#FFC35A') }, uTreeGlow: { value: new Array(16).fill(0) }, uRootT: { value: 0 } },
    vHead: 'varying vec2 vRU; varying float vTG; attribute float aTree; uniform float uTreeGlow[16];',
    fHead: 'varying vec2 vRU; varying float vTG; uniform float uRootGlow, uRootT; uniform vec3 uRootGlowCol;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvRU = uv; vTG = uTreeGlow[int(aTree + 0.5)];' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float n = vnoise(vec2(vRU.x * 9., vRU.y * 3.)), f = vnoise(vec2(vRU.x * 30., vRU.y * 14.));
        diffuseColor.rgb *= mix(vec3(0.22, 0.13, 0.08), vec3(0.52, 0.36, 0.24), 0.45 * n + 0.35 * f);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += uRootGlowCol * (uRootGlow + vTG) * (0.8 + 0.2 * vnoise(vec2(vRU.x * 4., vRU.y * 2.))) * (0.75 + 0.5 * smoothstep(0.6, 1., fract(vRU.y * 0.6 - uRootT * 0.8)));`,
    },
  });
  mat.customProgramCacheKey = () => 'root1';
  return withSoil(mat);
}
