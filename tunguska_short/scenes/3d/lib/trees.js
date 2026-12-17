// scenes/3d/lib/trees.js -- the taiga as instanced trees that the blast wave knocks down.
//   Species: spruce / Siberian pine (dark cones), larch (lighter, ragged), birch (white bark, round crown), and a cheap
//   "far" cone for the middle distance. Every tree knows where it stands; the shader works out when the blast front
//   reaches it (from the burst height and the front's expansion law) and then bends it, tears off its branches, snaps
//   it or lays it flat pointing away from the centre. Branch stubs show on the stripped "telegraph poles".
//   buildForest() -> { U, patch({ ... }) -> InstancedMesh, mats }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { fogged, heightAt, riverDist, RIVER_W, fallRadius, R_POLES, R_BURN } from './world.js';

// the blast front: the shock's radius from the burst point grows like K * t^EXP (a strong blast slows as it spreads)
export const FRONT = { EXP: 0.55 };
export function frontRadius(dt, K, Hb) {       // ground radius reached dt seconds after the burst
  if (dt <= 0) return -1;
  const R = K * Math.pow(dt, FRONT.EXP);
  return R > Hb ? Math.sqrt(R * R - Hb * Hb) : -1;
}
export function arrivalTime(r, K, Hb) { return Math.pow(Math.sqrt(r * r + Hb * Hb) / K, 1 / FRONT.EXP); }

function jag(geo, amt, seed) {
  const r = mulberry(seed), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    const d = Math.sqrt(x * x + z * z);
    if (d < 1e-4) continue;
    const k = 1 + amt * (r() - 0.5) * 2;
    p.setXYZ(i, x * k, y + amt * 0.25 * (r() - 0.5), z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
function attrs(geo, color, crown, textured = false) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3), k = new Float32Array(n), uv = new Float32Array(n * 2).fill(-1);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; k[i] = crown; }
  if (textured) uv.set(geo.attributes.uv.array);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.setAttribute('aCrown', new THREE.BufferAttribute(k, 1));
  geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  return geo.index ? geo.toNonIndexed() : geo;
}
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aCrown', 1], ['aUv', 2]]) {
    const a = new Float32Array(n * size); let o = 0;
    for (const g of list) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
}
// a tree is about 2.2 units (22 m) tall at scale 1
function spruce(seed, { tiers = 7, w = 0.62, h = 2.35, crownBase = 0.45, col = '#1D3A22', segs = 9 } = {}) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.022, 0.045, h, 6, 3); trunk.translate(0, h / 2, 0);
  parts.push(attrs(trunk, '#4A3B2E', 0));
  const r = mulberry(seed);
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers;
    const y0 = crownBase + (h - crownBase) * u * 0.92;
    const rad = w * (1 - u) * (0.85 + 0.3 * r()) + 0.05;
    const ch = (h - crownBase) / tiers * 1.9;
    const cone = new THREE.ConeGeometry(rad, ch, segs, 2, true); cone.translate(0, y0 + ch / 2, 0);
    jag(cone, 0.22, seed * 31 + i);
    const g = new THREE.Color(col).offsetHSL(0.01 * (r() - 0.5), 0, 0.04 * u);
    parts.push(attrs(cone, '#' + g.getHexString(), 1));
  }
  // branch stubs (only shown once the crown is torn off)
  for (let i = 0; i < 9; i++) {
    const y = crownBase + (h - crownBase) * (i / 9) * 0.9;
    const L = 0.12 + 0.18 * (1 - i / 9) * r();
    const b = new THREE.CylinderGeometry(0.006, 0.012, L, 4); b.translate(0, L / 2, 0); b.rotateZ(1.1 + 0.3 * r()); b.rotateY(r() * 6.28); b.translate(0, y, 0);
    parts.push(attrs(b, '#3A2E24', 2));
  }
  return merge(parts);
}
function larch(seed) {
  const r = mulberry(seed), parts = [];
  const h = 2.6;
  const trunk = new THREE.CylinderGeometry(0.02, 0.05, h, 6, 3); trunk.translate(0, h / 2, 0);
  parts.push(attrs(trunk, '#5A4636', 0));
  for (let i = 0; i < 9; i++) {
    const u = i / 9, y = 0.7 + (h - 0.8) * u;
    const rad = 0.42 * (1 - u * 0.85) * (0.6 + 0.6 * r());
    const blob = new THREE.IcosahedronGeometry(rad, 1); blob.scale(1, 0.55, 1);
    blob.translate((r() - 0.5) * 0.25, y, (r() - 0.5) * 0.25);
    jag(blob, 0.3, seed * 17 + i);
    parts.push(attrs(blob, ['#4E6B2A', '#5E7A30', '#46612A'][i % 3], 1));
  }
  for (let i = 0; i < 8; i++) {
    const y = 0.8 + (h - 0.9) * (i / 8);
    const L = 0.15 + 0.15 * r();
    const b = new THREE.CylinderGeometry(0.006, 0.012, L, 4); b.translate(0, L / 2, 0); b.rotateZ(1.2 + 0.3 * r()); b.rotateY(r() * 6.28); b.translate(0, y, 0);
    parts.push(attrs(b, '#3A2E24', 2));
  }
  return merge(parts);
}
function birch(seed) {
  const r = mulberry(seed), parts = [];
  const h = 1.9;
  const trunk = new THREE.CylinderGeometry(0.018, 0.035, h, 6, 3); trunk.translate(0, h / 2, 0);
  parts.push(attrs(trunk, '#D8D4C8', 0));
  for (let i = 0; i < 6; i++) {
    const blob = new THREE.IcosahedronGeometry(0.28 + 0.12 * r(), 1); blob.scale(1, 0.8, 1);
    blob.translate((r() - 0.5) * 0.4, 1.15 + 0.7 * r(), (r() - 0.5) * 0.4);
    jag(blob, 0.25, seed * 13 + i);
    parts.push(attrs(blob, ['#6E8A36', '#7E9A3E', '#5E7A30'][i % 3], 1));
  }
  for (let i = 0; i < 5; i++) {
    const L = 0.2 + 0.1 * r();
    const b = new THREE.CylinderGeometry(0.005, 0.01, L, 4); b.translate(0, L / 2, 0); b.rotateZ(0.9 + 0.3 * r()); b.rotateY(r() * 6.28); b.translate(0, 1.0 + 0.8 * (i / 5), 0);
    parts.push(attrs(b, '#BDB8AC', 2));
  }
  return merge(parts);
}
function farCone(seed) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.03, 0.05, 2.3, 4, 1); trunk.translate(0, 1.15, 0);
  parts.push(attrs(trunk, '#4A3B2E', 0));
  const c = new THREE.ConeGeometry(0.5, 2.0, 6, 1, true); c.translate(0, 1.35, 0); jag(c, 0.2, seed);
  parts.push(attrs(c, '#1F3A22', 1));
  return merge(parts);
}


// a needle texture: a twig with needles along it, tapering to the tip (alpha-tested cards)
function needleTexture() {
  const W = 256, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const r = mulberry(77);
  g.clearRect(0, 0, W, H);
  for (let k = 0; k < 3; k++) {                      // a main twig and two side shoots
    const y0 = H / 2 + (k ? (k === 1 ? -1 : 1) * 18 : 0), x0 = k ? 60 + 40 * k : 0, len = k ? 120 : W - 6;
    const ang = k ? (k === 1 ? -0.35 : 0.35) : 0;
    for (let i = 0; i < 520; i++) {
      const u = r(), x = x0 + u * len * Math.cos(ang), y = y0 + u * len * Math.sin(ang);
      const taper = 1 - 0.75 * u;
      const half = (k ? 16 : 30) * taper * (0.6 + 0.5 * r());
      const side = r() < 0.5 ? -1 : 1;
      const a = side * (0.9 + 0.5 * r()) + ang;
      const l = half;
      const shade = 0.55 + 0.45 * r() * (0.6 + 0.4 * u);
      g.strokeStyle = `rgba(${Math.round(255 * shade * 0.5)},${Math.round(255 * shade)},${Math.round(255 * shade * 0.45)},1)`;
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l); g.stroke();
    }
    g.strokeStyle = 'rgba(70,52,36,1)'; g.lineWidth = k ? 2 : 3.2;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + len * Math.cos(ang), y0 + len * Math.sin(ang)); g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
  return tex;
}
/** A conifer made of branch cards around a trunk, tier by tier, with a dark inner cone so it never looks hollow. */
function conifer(seed, { h = 2.4, base = 0.35, tiers = 13, per = 8, len = 0.62, droop = 0.35, col = '#2E5A30', core = '#0E1E10', top = 0.05, open = 1, lo = false } = {}) {
  const r = mulberry(seed), parts = [];
  const trunk = new THREE.CylinderGeometry(0.012, 0.05, h * 0.86, lo ? 5 : 7, lo ? 2 : 4); trunk.translate(0, h * 0.43, 0);
  parts.push(attrs(trunk, '#4A3B2E', 0));
  // tiered skirts with a star-shaped, drooping rim: the classic spruce silhouette
  const sk = lo ? 4 : Math.max(4, Math.round(tiers * 0.5));
  for (let i = 0; i < sk; i++) {
    const u = i / sk;
    const y0 = base + (h - base) * u * 0.93;
    const R = (len * 0.95 * Math.pow(1 - u, 0.9 * open) + top * 0.6) * (0.9 + 0.2 * r());
    const hh = (h - base) / sk * 1.75 + 0.05;
    const g = new THREE.ConeGeometry(R, hh, lo ? 10 : 14, lo ? 1 : 2, true); g.translate(0, y0 + hh / 2, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), yy = p.getY(k);
      const d = Math.sqrt(x * x + z * z); if (d < 1e-4) continue;
      const a = Math.atan2(z, x);
      const rim = 1 - (yy - y0) / hh;                       // 1 at the bottom ring
      const star = 1 + rim * (0.28 * Math.cos(a * 9 + i * 1.7 + seed) + 0.12 * (r() - 0.5));
      p.setXYZ(k, x * star, yy - rim * 0.08 * Math.max(0, Math.cos(a * 9 + i * 1.7 + seed)), z * star);
    }
    g.computeVertexNormals();
    const c = new THREE.Color(core).lerp(new THREE.Color(col), 0.55 + 0.25 * r());
    parts.push(attrs(g, '#' + c.getHexString(), 1));
  }
  for (let i = 0; i < (lo ? 0 : tiers); i++) {
    const u = i / tiers;
    const y = base + (h - base - 0.1) * u;
    const L = (len * 1.05 * Math.pow(1 - u, 0.9 * open) + top) * (0.8 + 0.4 * r());
    const nb = Math.max(3, Math.round(per * 0.6 * (1 - 0.45 * u)));
    for (let j = 0; j < nb; j++) {
      const az = (j + 0.5 * (i % 2) + 0.3 * r()) / nb * Math.PI * 2;
      const w = 0.2 + 0.34 * L;
      const card = new THREE.PlaneGeometry(L, w, 2, 1);
      card.translate(L / 2, 0, 0);
      // droop: the outer half bends down
      const p = card.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setY(k, p.getY(k) - droop * x * x / L * (0.7 + 0.6 * r())); }
      card.rotateX(Math.PI / 2 + (j % 2 ? 0.4 : -0.4) + 0.3 * (r() - 0.5));   // lie mostly flat, tilted alternately
      card.rotateZ(-0.12 - 0.25 * u + 0.1 * r());                                    // angle up a touch near the top
      card.rotateY(az);
      card.translate(0, y, 0);
      card.computeVertexNormals();
      const c = new THREE.Color(col).offsetHSL(0.015 * (r() - 0.5), 0.05 * (r() - 0.5), 0.05 * u + 0.04 * (r() - 0.5));
      parts.push(attrs(card, '#' + c.getHexString(), 1, true));
    }
  }
  for (let i = 0; i < (lo ? 6 : 10); i++) {
    const y = base + (h - base) * (i / 10) * 0.9;
    const L = 0.12 + 0.2 * (1 - i / 10) * r();
    const b = new THREE.CylinderGeometry(0.006, 0.012, L, 4); b.translate(0, L / 2, 0); b.rotateZ(1.1 + 0.3 * r()); b.rotateY(r() * 6.28); b.translate(0, y, 0);
    parts.push(attrs(b, '#3A2E24', 2));
  }
  return merge(parts);
}

const TREE_GLSL = `
  attribute vec4 iP;      // x, y, z, scale
  attribute vec4 iF;      // r (distance from the centre), fall direction (angle), mode, seed
  attribute float aCrown; attribute vec2 aUv; varying vec2 vUvN;
  uniform float uNow, uK, uHb, uAge, uLie, uWind, uT, uBare;
  varying float vCrown, vChar, vMode, vSeed, vTorn;
  vec3 rotAxis(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
  void treeX(inout vec3 p, inout vec3 n){
    float r = iF.x, phi = iF.y, mode = iF.z, seed = iF.w;
    vMode = mode; vSeed = seed; vCrown = aCrown; vUvN = aUv;
    float tArr = pow(sqrt(r * r + uHb * uHb) / uK, 1. / 0.55);
    float tau = max(uNow - tArr, -1.) + uLie * 1000.;
    vec3 dir = vec3(cos(phi), 0., sin(phi));
    vec3 k = normalize(vec3(dir.z, 0., -dir.x));
    float hgt = p.y;
    // wind sway before the blast (and for the survivors)
    float sway = uWind * (0.015 + 0.01 * sin(seed * 7.)) * sin(uT * (1.3 + 0.4 * fract(seed * 3.1)) + seed * 20.) * hgt * hgt;
    p.x += sway * 0.7; p.z += sway * 0.5;
    float hit = step(0., tau);
    // the shove: the crown whips away from the centre, then comes back a little (survivors) or goes over
    float sh = hit * exp(-max(tau, 0.) * 3.) * sin(min(max(tau, 0.) * 9., 3.14159)) * 0.35;
    // torn branches: the crown is ripped off (fully for the poles at the centre, partly elsewhere)
    float tearAmt = mode > 1.5 && mode < 2.5 ? 1. : (mode < 1.5 ? 0.55 : 0.12);
    float torn = max(hit * smoothstep(0., 0.25, tau) * tearAmt, uBare * step(mode, 2.5));
    vTorn = torn;
    if (aCrown > 0.5 && aCrown < 1.5) {
      vec3 c = vec3(0., p.y, 0.);
      float full = (mode > 1.5 && mode < 2.5) || uBare > 0.5 ? 1. : 0.6 + 0.4 * fract(seed * 13.);
      p = mix(p, c + (p - c) * 0.03 + dir * 0.6 * torn * hgt * 0.3 * (1. - uBare), torn * full);
    }
    if (aCrown > 1.5) { float show = mode > 1.5 && mode < 2.5 ? 1. : torn; p = mix(vec3(0., p.y, 0.), p, step(0.5, show)); }
    // fall: accelerate over ~0.9 s and settle with a small bounce, pointing away from the centre
    float fallA = 0.;
    if (mode < 1.5) {
      float u = clamp(max(tau - 0.04, 0.) / (0.75 + 0.35 * fract(seed * 5.3)), 0., 1.);
      fallA = 1.53 * u * u;
      float b = max(tau - 0.04 - (0.75 + 0.35 * fract(seed * 5.3)), 0.);
      fallA -= 0.06 * exp(-b * 6.) * sin(b * 18.) * step(0.001, b);
    }
    float bend = sh * (mode > 2.5 ? 1. : 0.6);
    if (mode < 0.5 || mode > 1.5) {
      // whole tree: bend (shear by height^2) then rotate about the base
      p += dir * bend * hgt * hgt * 0.12;
      p = rotAxis(p, k, fallA); n = rotAxis(n, k, fallA);
    } else {
      // snapped: the top rotates about a break point, the stump leans a little
      float hs = 0.5 + 0.35 * fract(seed * 9.1);
      if (hgt > hs) { vec3 q = p - vec3(0., hs, 0.); q = rotAxis(q, k, fallA * 1.0); p = vec3(0., hs, 0.) + q; n = rotAxis(n, k, fallA); }
      p = rotAxis(p, k, 0.18 * hit * smoothstep(0., 0.3, tau)); n = rotAxis(n, k, 0.18 * hit);
    }
    // a fallen trunk rests on the ground: lift it a little so it does not sink on slopes
    p.y += 0.06 * fallA;
    vChar = (1. - smoothstep(${R_BURN.toFixed(1)} * 0.4, ${R_BURN.toFixed(1)}, r)) * hit;
  }`;

export function buildForest() {
  const U = {
    uBare: { value: 0 }, uNow: { value: -10 }, uK: { value: 900 }, uHb: { value: 800 }, uAge: { value: 0 }, uLie: { value: 0 }, uWind: { value: 1 }, uT: { value: 0 },
    uSnowT: { value: 0 }, uFlashL: { value: 0 }, uNeedle: { value: needleTexture() },
  };
  const mat = fogged(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }), {
    instanced: true,
    uniforms: U,
    vHead: TREE_GLSL + 'varying vec3 vLP;',
    vert: {
      '#include <beginnormal_vertex>': 'vec3 objectNormal = normal; vec3 fallP = position * vec3(1., 1. + 0.12 * sin(iF.w * 31.), 1.); treeX(fallP, objectNormal); vLP = position;',
      '#include <begin_vertex>': 'vec3 transformed = fallP;',
    },
    fHead: `uniform sampler2D uNeedle; varying vec2 vUvN; uniform float uAge, uSnowT; varying float vCrown, vChar, vMode, vSeed, vTorn; varying vec3 vLP;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        {
          if (vUvN.x >= 0.) { vec4 tx = texture2D(uNeedle, vUvN); if (tx.a < 0.45) discard; diffuseColor.rgb *= mix(vec3(0.5), tx.rgb, 0.6) * 1.5; }
          float n = vnoise3(vLP * vec3(18., 6., 18.) + vSeed * 40.);
          if (vCrown < 0.5 || vCrown > 1.5) {
            // bark: vertical furrows; grey and bleached by 1927
            float f = vnoise3(vLP * vec3(60., 3., 60.) + vSeed * 9.);
            diffuseColor.rgb *= 0.65 + 0.55 * f;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37) * (0.7 + 0.5 * f), uAge * 0.85);
          } else {
            // needles: clumps with light tips, darker inside the crown
            float tip = smoothstep(0.3, 0.9, n);
            diffuseColor.rgb *= 0.55 + 0.75 * tip;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.2, 0.08) * (0.6 + 0.5 * n), vTorn * 0.4);
          }
          // scorched near the centre
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.18, 0.15, 0.13), vChar * (1. - uAge * 0.5));
        }`,
    },
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + TREE_GLSL)
      .replace('#include <begin_vertex>', 'vec3 transformed = position * vec3(1., 1. + 0.12 * sin(iF.w * 31.), 1.); vec3 dn = vec3(0., 1., 0.); treeX(transformed, dn);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNeedle; varying vec2 vUvN;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vUvN.x >= 0. && texture2D(uNeedle, vUvN).a < 0.45) discard;');
  };
  depth.customProgramCacheKey = () => 'treeDepth';

  const SP = { h: 2.35, tiers: 14, per: 10, len: 0.58, droop: 0.32, col: '#2C5232', core: '#0F2414' };
  const PI = { h: 2.6, base: 1.2, tiers: 10, per: 9, len: 0.62, droop: 0.12, col: '#3A6534', open: 0.45, top: 0.12, core: '#13230F' };
  const LA = { h: 2.7, base: 0.7, tiers: 12, per: 8, len: 0.5, droop: 0.2, col: '#6E9A40', open: 0.8, core: '#22361A' };
  const GEOS = {
    spruce: [0, 1, 2].map((s) => conifer(11 + s, { ...SP, h: 2.35 + 0.2 * s })),
    pine: [0, 1].map((s) => conifer(41 + s, PI)),
    larch: [0, 1].map((s) => conifer(71 + s, LA)),
    spruceLo: [0, 1].map((s) => conifer(11 + s, { ...SP, h: 2.35 + 0.2 * s, lo: true })),
    pineLo: [conifer(41, { ...PI, lo: true })],
    larchLo: [conifer(71, { ...LA, lo: true })],
    birch: [birch(91)],
    far: [farCone(5)],
  };
  /** Scatter trees: in a ring rIn..rOut around (cx, cz), optionally only inside an angular sector [a0, a1] seen from
   *  (cx, cz); density per unit^2. kinds: 'near' (all species) or 'far' (cheap cones). */
  function makePatch({ cx = 0, cz = 0, rIn = 0, rOut = 50, density = 1, a0 = -Math.PI, a1 = Math.PI, kinds = 'near', seed = 1,
    keep = null, scale = 1, flat = false, poleR = null, fallR = null, poleOnly = false, lodR = 1e9, shadows = true }) {
    const r = mulberry(seed);
    const area = 0.5 * (a1 - a0) * (rOut * rOut - rIn * rIn);
    const n = Math.round(area * density);
    const buckets = {};
    const add = (k, v) => { (buckets[k] = buckets[k] || []).push(v); };
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * r();
      const rr = Math.sqrt(rIn * rIn + (rOut * rOut - rIn * rIn) * r());
      // clumping: thin out where a low-frequency noise says "bog"
      const x = cx + rr * Math.cos(a), z = cz + rr * Math.sin(a);
      if (riverDist(x, z) < RIVER_W * 1.6) continue;
      const bog = Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027 + 0.4) + 0.5 * Math.sin(x * 0.11 + z * 0.07);
      if (bog > 0.9 && r() < 0.7) continue;
      if (keep && !keep(x, z)) continue;
      const y = flat ? 0 : heightAt(x, z);
      const R0 = Math.sqrt(x * x + z * z), th = Math.atan2(z, x);
      const fr = fallR ?? fallRadius(th);
      let mode;
      if (R0 < (poleR ?? R_POLES) * (0.85 + 0.35 * r())) mode = 2;
      else if (R0 < fr * (0.9 + 0.12 * r())) mode = r() < 0.22 ? 1 : 0;
      else mode = r() < Math.max(0, 1 - (R0 - fr) / 300) * 0.5 ? 0 : 3;
      const phi = th + (r() - 0.5) * 0.35;
      const s = scale * (0.7 + 0.5 * r()) * (R0 < 400 && !flat ? 0.85 : 1);
      const v = [x, y - 0.02, z, s, R0, phi, mode, r()];
      if (kinds === 'far') add('far0', v);
      else {
        const p = r();
        let sp = p < 0.45 ? 'spruce' : p < 0.7 ? 'pine' : 'larch';
        if (rr > lodR) sp += 'Lo';
        add(sp + Math.floor(r() * GEOS[sp].length), v);
      }
    }
    const group = new THREE.Group();
    for (const [key, list] of Object.entries(buckets)) {
      const sp = key.replace(/\d+$/, ''), gi = Number(key.match(/\d+$/)[0]);
      const geo = GEOS[sp][gi].clone();
      const P = new Float32Array(list.length * 4), F = new Float32Array(list.length * 4);
      list.forEach((v, i) => { P.set(v.slice(0, 4), i * 4); F.set(v.slice(4, 8), i * 4); });
      geo.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4));
      geo.setAttribute('iF', new THREE.InstancedBufferAttribute(F, 4));
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      const M = new THREE.Matrix4();
      list.forEach((v, i) => { M.makeScale(v[3], v[3], v[3]); M.setPosition(v[0], v[1], v[2]); m.setMatrixAt(i, M); });
      m.instanceMatrix.needsUpdate = true;
      m.castShadow = shadows && !/Lo$|far/.test(sp); m.receiveShadow = true;
      m.customDepthMaterial = depth;
      m.computeBoundingSphere();
      m.boundingSphere.radius += 4;
      group.add(m);
    }
    group.userData.count = Object.values(buckets).reduce((a, b) => a + b.length, 0);
    return group;
  }
  return { U, mat, depth, makePatch };
}
