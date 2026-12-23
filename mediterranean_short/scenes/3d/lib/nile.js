// scenes/3d/lib/nile.js -- a block cut out of Egypt: the river cuts a canyon down, sediments bury it, and Cairo stands on
// top today. 1 unit = 150 m of depth (the city is drawn far too big, and the screen says so).
import * as THREE from 'three';
import { NOISE, mulberry, tint } from './common.js';
import { mergeGeos } from './human.js';

export const BW = 26, BD = 17, BH = 15, DEEP = 10;          // width, depth, height; the canyon is 10 units = 1.5 km
export const NU = { uT: { value: 0 }, uCut: { value: 0 }, uFill: { value: 0 }, uNow: { value: 0 }, uEdge: { value: 0 }, uSun: { value: new THREE.Vector3(-0.50, 0.62, 0.60).normalize() }, uCamN: { value: new THREE.Vector3() } };
const PROF = `
  float mid(float z){ return 1.9 * sin(z * 0.30 + 0.4) + 0.7 * sin(z * 0.83); }
  // how deep the canyon is at (x, z), 0..1 of the full depth: steep walls with benches, side gullies
  float vee(vec2 p){ float n = fbm(p * 0.75) - 0.45, a = abs(p.x - mid(p.y) - n * 1.1); float gul = pow(1. - abs(vnoise(vec2(p.y * 0.62 + sign(p.x - mid(p.y)) * 9., 2.)) * 2. - 1.), 3.) * smoothstep(6.5, 1.0, a); a -= gul * 1.5; a = max(a, 0.);
    float u = clamp(1. - (a - 0.42) / 5.4, 0., 1.); float b = u * u * (1.6 - 0.6 * u); float st = floor(b * 6.) / 6. + smoothstep(0.25, 0.85, fract(b * 6.)) / 6.; return mix(b, st, 0.62); }
  float rockTop(vec2 p){ return 0.34 * (fbm(p * 0.42) - 0.45) + 0.10 * fbm(p * 2.2); }
  float canyon(vec2 p){ return min(rockTop(p), rockTop(p) - vee(p) * ${DEEP}. * uCut); }
  float fillY(vec2 p){ return -${DEEP}. + uFill * ${DEEP}. ; }
  float topY(vec2 p){ float c = canyon(p); float f = fillY(p); return max(c, min(f - 0.03, rockTop(p) + 0.02)); }`;
const LIT = `vec3 lit(vec3 a, vec3 n, float ao){ return a * (vec3(1.0, 0.84, 0.62) * max(dot(n, uSun), 0.) * 1.55 + vec3(0.46, 0.54, 0.64) * (0.6 + 0.4 * n.y) * 0.40 * ao); }`;
const STRATA = `
  vec3 host(vec2 q){ float w = fbm(vec2(q.x * 0.16, q.y * 0.5)) * 1.1; float y = q.y + w + 0.05 * q.x; float b = fract(y * 0.52), id = floor(y * 0.52); vec3 c = mix(vec3(0.40, 0.31, 0.20), vec3(0.57, 0.47, 0.33), h21(vec2(id, 3.))); c = mix(c, vec3(0.33, 0.215, 0.14), step(0.74, h21(vec2(id, 8.)))); c *= 0.86 + 0.18 * smoothstep(0., 0.12, b) ; c *= 0.86 + 0.24 * vnoise(vec2(q.x * 1.6, q.y * 15.)); c *= 0.90 + 0.2 * fbm(q * 5.); c *= 0.92 + 0.16 * fbm(vec2(q.x * 2.2 + q.y * 0.7, q.y * 5.)); c *= 1. - 0.13 * smoothstep(0.62, 0.85, vnoise(vec2(q.x * 0.9 + 0.8 * fbm(q * 1.7), y * 7.))); return c; }`;

export function buildNile() {
  const group = new THREE.Group(); group.name = 'nile';
  const plane = (w, h, a, b) => new THREE.PlaneGeometry(w, h, a, b);
  const V = 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }';
  const UN = 'uniform float uT, uCut, uFill, uNow, uEdge; uniform vec3 uSun, uCamN; varying vec3 vP;';
  // the top, walls and floor of the canyon
  const top = new THREE.Mesh(plane(BW, BD, 420, 280).rotateX(-Math.PI / 2).translate(0, 0, -BD / 2), new THREE.ShaderMaterial({ uniforms: NU,
    vertexShader: `uniform float uCut, uFill; varying vec3 vP; ${NOISE} ${PROF} void main(){ vP = position; vP.y = topY(position.xz); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `${UN} ${NOISE} ${PROF} ${LIT} ${STRATA} void main(){ vec2 p = vP.xz; float e = 0.05, h = topY(p); vec3 n = normalize(vec3(topY(p - vec2(e, 0.)) - topY(p + vec2(e, 0.)), 2. * e, topY(p - vec2(0., e)) - topY(p + vec2(0., e))));
      float filled = smoothstep(-0.12, 0.0, fillY(p) - canyon(p)); float fl = smoothstep(0.55, 0.9, n.y), nn = fbm(p * 3.), depth = rockTop(p) - h;
      vec3 sand = mix(vec3(0.56, 0.43, 0.27), vec3(0.70, 0.57, 0.39), nn); vec3 c = mix(host(vec2(p.x + p.y, h)), sand, fl * smoothstep(1.2, 0., depth)); c = mix(c, mix(vec3(0.36, 0.31, 0.22), vec3(0.50, 0.44, 0.32), nn), filled);
      float dr = abs(p.x - mid(p.y)); float farm = uNow * smoothstep(4.7, 3.6, dr + nn * 1.6); vec2 fq = floor(vec2(p.x * 1.7 + p.y * 0.3, p.y * 2.3)); vec3 crop = mix(vec3(0.085, 0.13, 0.035), vec3(0.20, 0.23, 0.07), h21(fq)); c = mix(c, crop * (0.8 + 0.4 * vnoise(p * 14.)), farm);
      // the river: at the bottom while it cuts, on top again today
      float rw = mix(0.40, 0.62, uNow), river = smoothstep(rw, rw - 0.10, dr + 0.05 * vnoise(p * 4.)) * max(smoothstep(0.02, 0.10, 1. - uFill * 8.), uNow); float ao = mix(1., clamp(1.05 - depth * 0.075 * (1. - filled), 0.28, 1.), 1.);
      vec3 o = lit(c, n, ao); { float dd = max(dot(n, uSun), 0.); float sh = 1.; for (int i = 1; i < 14; i++){ vec3 s = vec3(p.x, h, p.y) + uSun * float(i) * 0.75; if (s.y > 0.4) break; sh = min(sh, smoothstep(-0.05, -0.75, topY(s.xz) - s.y - 0.35)); } o = lit(c, n, ao) - c * vec3(1.0, 0.84, 0.62) * dd * 1.55 * (1. - sh) * 0.88; }
      float w = vnoise(vec2((p.x - mid(p.y)) * 9., p.y * 1.5 - uT * 1.6)) * 0.6 + vnoise(vec2((p.x - mid(p.y)) * 22., p.y * 4. - uT * 3.4)) * 0.4; vec3 wc = mix(vec3(0.030, 0.065, 0.060), vec3(0.13, 0.19, 0.165), w); wc = mix(wc, vec3(0.85, 0.80, 0.70), smoothstep(0.62, 0.85, w) * (1. - uNow) * 0.85 * smoothstep(0., 0.2, uCut)); o = mix(o, wc * 1.35, river);
      gl_FragColor = vec4(o, 1.); }` }));
  top.frustumCulled = false; group.add(top);
  // the cut face toward us: old rock, and the younger mud and sand that buried the canyon
  const face = new THREE.Mesh(plane(BW, BH + 2, 1, 1).translate(0, 1 - BH / 2, 0), new THREE.ShaderMaterial({ uniforms: NU, vertexShader: V,
    fragmentShader: `${UN} ${NOISE} ${PROF} ${LIT} ${STRATA} void main(){ vec2 p = vec2(vP.x, 0.); float t = topY(p), y = vP.y; if (y > t) discard; float cn = canyon(p); vec3 c = host(vP.xy);
      if (y > cn){ float sag = (vP.x - mid(0.)); float yy = y - 0.018 * sag * sag + 0.25 * fbm(vP.xy * vec2(0.5, 0.2)); float id = floor(yy * 1.35); vec3 f = mix(vec3(0.27, 0.245, 0.20), vec3(0.60, 0.50, 0.34), h21(vec2(id, 5.))); f = mix(f, vec3(0.20, 0.20, 0.185), step(0.72, h21(vec2(id, 2.)))); f *= 0.84 + 0.26 * vnoise(vec2(vP.x * 3., y * 22.)); f *= 0.80 + 0.2 * smoothstep(0., 0.1, fract(yy * 1.35)); f *= 0.86 + 0.3 * step(0.70, vnoise(vP.xy * 11.)) * smoothstep(-7., -10., y); c = f; }
      float eps = 0.02, gr = abs(canyon(vec2(vP.x + eps, 0.)) - canyon(vec2(vP.x - eps, 0.))) / (2. * eps); float dl = abs(y - cn) / sqrt(1. + gr * gr); vec3 o = lit(c, normalize(vec3(0.05, 0.12, 1.)), 1.) * 0.98; o *= 0.80 + 0.2 * smoothstep(0., 0.22, t - y + 0.05); o += vec3(1.0, 0.74, 0.40) * uEdge * (smoothstep(0.055, 0.02, dl) * 0.9 + exp(-dl * 5.) * 0.16) * smoothstep(0.02, 0.3, rockTop(p) - cn);
      o = mix(vec3(0.055, 0.043, 0.033), o, smoothstep(-${BH}. + 0.2, -${BH - 5}., y)); gl_FragColor = vec4(o, 1.); }` })); face.frustumCulled = false; group.add(face);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(plane(BD, BH + 1, 1, 1).rotateY(s * Math.PI / 2).translate(s * BW / 2, 0.5 - BH / 2, -BD / 2), new THREE.ShaderMaterial({ uniforms: NU, side: THREE.DoubleSide, vertexShader: V, fragmentShader: `${UN} ${NOISE} ${PROF} ${LIT} ${STRATA} void main(){ if (vP.y > topY(vP.xz)) discard; vec3 o = lit(host(vec2(vP.x - vP.z, vP.y)), vec3(${s}., 0.1, 0.), 1.); o = mix(vec3(0.055, 0.043, 0.033), o, smoothstep(-${BH}. + 0.2, -${BH - 5}., vP.y)); gl_FragColor = vec4(o, 1.); }` })); m.frustumCulled = false; group.add(m); }
  // ---------------------------------------------------------------- Cairo: flat-roofed blocks, minarets, palms; Giza on the desert edge
  const r = mulberry(31), L = [], midJ = (z) => 1.9 * Math.sin(z * 0.30 + 0.4) + 0.7 * Math.sin(z * 0.83);
  const cols = ['#C9B08A', '#B99B74', '#D8C4A0', '#A98B68', '#C2A27C', '#DCCBB0', '#B8A58C'];
  for (let i = 0; i < 900; i++) { const z = -0.35 - r() * (BD - 1), sd = r() < 0.72 ? 1 : -1, dd = 0.95 + (r() ** 0.8) * (sd > 0 ? 7.2 : 2.4), x = midJ(z) + sd * dd; if (Math.abs(x) > BW / 2 - 0.3) continue; const h = 0.14 + r() ** 2.5 * 0.55, w = 0.16 + r() * 0.24, d = 0.16 + r() * 0.24, c = cols[(r() * cols.length) | 0], a = Math.round(r() * 1) * 0.12;
    L.push(tint(new THREE.BoxGeometry(w, h, d).rotateY(a).translate(x, h / 2, z), c)); if (r() < 0.5) L.push(tint(new THREE.BoxGeometry(w * 0.4, 0.05, d * 0.4).rotateY(a).translate(x, h + 0.025, z), '#8F7A5E')); for (let k = 0; k < h / 0.11 - 1; k++) L.push(tint(new THREE.BoxGeometry(w * 1.004, 0.028, d * 1.004).rotateY(a).translate(x, 0.075 + k * 0.11, z), '#6B5844')); }
  for (let i = 0; i < 9; i++) { const z = -0.8 - r() * 11, x = midJ(z) + 1.5 + r() * 5, h = 1.0 + r() * 0.5; L.push(tint(new THREE.CylinderGeometry(0.035, 0.05, h, 12).translate(x, h / 2, z), '#E2D2B2'), tint(new THREE.CylinderGeometry(0.065, 0.045, 0.05, 12).translate(x, h * 0.72, z), '#CDB68E'), tint(new THREE.ConeGeometry(0.045, 0.16, 12).translate(x, h + 0.08, z), '#A88F66'), tint(new THREE.SphereGeometry(0.2, 20, 10, 0, 6.3, 0, 1.6).translate(x + 0.32, 0.36, z), '#CBB48C'), tint(new THREE.BoxGeometry(0.46, 0.36, 0.46).translate(x + 0.32, 0.18, z), '#D3BE98')); }
  for (const [x, z, s] of [[-7.3, -5.6, 1.5], [-9.4, -7.6, 1.42], [-10.9, -9.4, 0.8]]) { const st = 30; for (let k = 0; k < st; k++) { const w = 2 * s * (1 - k / st); L.push(tint(new THREE.BoxGeometry(w, s * 1.27 / st + 0.002, w).translate(x, s * 1.27 * (k + 0.5) / st, z), k % 3 ? '#C8A873' : '#B9975F')); } }
  const cg = mergeGeos(L.map((q) => q.index ? q.toNonIndexed() : q)); const city = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: NU, vertexShader: `attribute vec3 color; uniform float uNow, uFill, uCut; varying vec3 vP, vN, vC; ${NOISE} ${PROF} void main(){ vP = position; float k = smoothstep(0., 1., clamp(uNow * 1.9 - 0.9 * fract(floor(position.x) * 0.37 + floor(-position.z) * 0.21), 0., 1.)); vP.y = position.y * k * 1.15 - 0.12 * (1. - k) + rockTop(position.xz) * k - 0.02; vN = normal; vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `uniform float uNow; uniform vec3 uSun; varying vec3 vP, vN, vC; ${NOISE} ${LIT} void main(){ vec3 n = normalize(vN); gl_FragColor = vec4(lit(vC * (0.82 + 0.3 * vnoise3(vP * 9.)), n, 0.55 + 0.45 * smoothstep(0., 0.35, vP.y)), 1.); }` })); city.frustumCulled = false; group.add(city);
  // the backdrop: a warm evening haze
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ uniforms: NU, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `uniform float uT; varying vec3 vD; ${NOISE} void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(vec3(0.33, 0.265, 0.20), vec3(0.10, 0.135, 0.165), smoothstep(-0.12, 0.55, h)); c = mix(c, vec3(0.055, 0.043, 0.033), smoothstep(-0.02, -0.30, h)); c += vec3(0.10, 0.065, 0.03) * exp(-pow((h - 0.02) / 0.10, 2.)); gl_FragColor = vec4(c, 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -10; group.add(dome);
  return { group, city, midJ };
}
