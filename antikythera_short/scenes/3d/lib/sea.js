// scenes/3d/lib/sea.js -- the wreck site 45 m down off Antikythera (metres), and the view up to the surface.
//   buildSeabed({ D }) -> { group, update(t, cam), lamp, setLamp(...), surface, diver, basket, ... }
// Sand with ripples and looping caustics, rocks with weed, amphorae lying in the sand, the black ribs of the ship,
// fluted marble drums; god rays from the surface, marine snow, bubble streams; a backdrop that brightens towards the
// surface; a 1901 hard-hat diver (copper helmet, canvas suit, lead boots) as a silhouette; the surface seen from
// below (Snell's window, ripples) with the hull of the sponge boat; a rope basket. Everything that moves is periodic
// over the film (the caustics and the snow loop), so the last frame flows into the first.
import * as THREE from 'three';
import { patch, mulberry, vnoise, fbm, NOISE } from './common.js';

const TAU = Math.PI * 2;
export const WATER = new THREE.Color('#073240');

/** Caustics (looping): integer speeds, phase a = 2 pi * k * t / D. */
export const CAUSTIC = `
  uniform float uA, uCaus;
  float caustic(vec2 p){
    p *= 2.2; vec2 i = p; float c = 1.0; float inten = 0.005;
    for (int n = 0; n < 4; n++) {
      float sp = n == 0 ? -2. : n == 1 ? -1. : n == 2 ? 1. : 2.;
      float t = uA * sp;
      i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
    }
    c /= 4.; c = 1.17 - pow(c, 1.4);
    return pow(abs(c), 8.0);
  }`;

/** Add looping caustics from above to a standard material (light on upward faces, fading with depth below 0). */
export function withCaustics(mat, U) {
  return patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vWc; varying vec3 vNc;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWc = (modelMatrix * vec4(transformed, 1.)).xyz; vNc = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWc; varying vec3 vNc;' + CAUSTIC,
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float cz = caustic(vWc.xz * 0.9) * 0.7 + caustic(vWc.xz * 0.37 + 3.1) * 0.5;
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.7, 0.95, 1.0) * cz * uCaus * max(vNc.y, 0.) * 0.9;` },
  });
}

function sandMat(U) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#77735E'), roughness: 0.95 });
  return patch(withCaustics(m, U), {
    uniforms: U,
    vHead: 'varying vec3 vWs;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWs = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWs;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float g = vnoise(vWs.xz * 38.) * 0.5 + vnoise(vWs.xz * 9.) * 0.5;
      float dark = smoothstep(0.55, 0.8, fbm(vWs.xz * 0.35));
      diffuseColor.rgb *= 0.72 + 0.4 * g;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.62, 0.5), dark * 0.6);
      float shell = smoothstep(0.9, 0.93, vnoise(vWs.xz * 22. + 3.)) * smoothstep(0.5, 0.7, vnoise(vWs.xz * 1.3));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.68, 0.6), shell * 0.35);` },
  });
}

function sandGeometry() {
  const S = 70, N = 260;
  const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const dist = Math.sqrt(x * x + z * z);
    // ripples (wave-formed, wavelength ~12 cm, bending), dunes, and a dip around the wreck
    const rip = Math.sin(x * 48 + z * 14 + 2.2 * fbm(x * 0.6, z * 0.6)) * 0.012 * (0.6 + 0.4 * vnoise(x * 0.4, z * 0.4));
    const dune = (fbm(x * 0.12 + 5, z * 0.12, 4) - 0.5) * 1.1 + (fbm(x * 0.5, z * 0.5 + 9, 3) - 0.5) * 0.18;
    const far = Math.min(1, dist / 25) * (fbm(x * 0.05, z * 0.05 + 2, 3) - 0.4) * 3.0;
    p.setY(i, rip + dune * Math.min(1, 0.25 + dist / 6) + far - 0.05);
  }
  g.computeVertexNormals();
  return g;
}
export function sandHeight(x, z) {
  const dist = Math.sqrt(x * x + z * z);
  const rip = Math.sin(x * 48 + z * 14 + 2.2 * fbm(x * 0.6, z * 0.6)) * 0.012 * (0.6 + 0.4 * vnoise(x * 0.4, z * 0.4));
  const dune = (fbm(x * 0.12 + 5, z * 0.12, 4) - 0.5) * 1.1 + (fbm(x * 0.5, z * 0.5 + 9, 3) - 0.5) * 0.18;
  const far = Math.min(1, dist / 25) * (fbm(x * 0.05, z * 0.05 + 2, 3) - 0.4) * 3.0;
  return rip + dune * Math.min(1, 0.25 + dist / 6) + far - 0.05;
}

function rockGeo(seed, r) {
  const g = new THREE.IcosahedronGeometry(r, 5);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 2.2 / r + seed, v.y * 2.2 / r + v.z * 1.7 / r, 4);
    v.multiplyScalar(0.75 + n * 0.6); v.y *= 0.6;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function amphoraGeo() {
  // a Koan/Rhodian style wine jar: pointed toe, ovoid body, long neck, rolled rim (metres, ~0.8 m tall)
  const pts = [[0.0, 0.0], [0.035, 0.01], [0.04, 0.05], [0.07, 0.12], [0.13, 0.22], [0.165, 0.33], [0.17, 0.42], [0.155, 0.5],
    [0.11, 0.57], [0.065, 0.61], [0.055, 0.66], [0.052, 0.76], [0.06, 0.79], [0.064, 0.8], [0.05, 0.81], [0.045, 0.79]];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  // handles: two loops from the neck to the shoulder
  const hs = [];
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.05, 0.74, 0), new THREE.Vector3(s * 0.11, 0.75, 0), new THREE.Vector3(s * 0.12, 0.66, 0), new THREE.Vector3(s * 0.13, 0.55, 0)]);
    hs.push(new THREE.TubeGeometry(c, 12, 0.016, 8, false));
  }
  const all = [g, ...hs].map((x) => x.toNonIndexed());
  let n = 0; for (const x of all) n += x.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const x of all) { x.computeVertexNormals(); pos.set(x.attributes.position.array, o * 3); nor.set(x.attributes.normal.array, o * 3); o += x.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

function encrusted(base, U, { lime = 0.5, scale = 6 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(base), roughness: 0.9 });
  return patch(withCaustics(m, U), {
    uniforms: Object.assign({ uLime: { value: lime }, uSc: { value: scale } }, U),
    vHead: 'varying vec3 vWe; varying vec3 vNe;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWe = (modelMatrix * vec4(transformed, 1.)).xyz; vNe = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWe; varying vec3 vNe; uniform float uLime, uSc;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 q = vWe * uSc;
      float a = vnoise3(q), b = vnoise3(q * 3.1 + 4.), c = vnoise3(q * 0.4 + 9.);
      diffuseColor.rgb *= 0.7 + 0.45 * b;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.52, 0.45), smoothstep(0.58, 0.72, a) * uLime);         // lime crust
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.32, 0.16), smoothstep(0.5, 0.8, c) * max(vNe.y, 0.) * 0.8); // weed on top
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.14, 0.16), smoothstep(0.84, 0.88, b) * 0.35);          // red algae spots` },
  });
}

function timberMat(U) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#2A2018'), roughness: 0.95 });
  return patch(withCaustics(m, U), {
    uniforms: U,
    vHead: 'varying vec3 vLt;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLt = position;' },
    fHead: 'varying vec3 vLt;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float gr = vnoise(vec2(vLt.x * 3. + vLt.z * 2., vLt.y * 60.)) * 0.5 + vnoise3(vLt * 7.) * 0.5;
      diffuseColor.rgb *= 0.6 + 0.6 * gr;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.26, 0.16), smoothstep(0.55, 0.8, vnoise3(vLt * 2.)) * 0.6);` },
  });
}

/** God rays: tall additive cones from the surface, swaying (periodic). */
function rays(n, seed) {
  const r = mulberry(seed);
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uK: { value: 1 }, uCol: { value: new THREE.Color('#8FE3F0') } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE} uniform float uA, uK; uniform vec3 uCol; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        float along = clamp(-vP.y / 30., 0., 1.);
        float side = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        float flick = 0.65 + 0.35 * sin(uA * 3. + vW.x * 1.7) * sin(uA * 2. - vW.z * 1.3 + 1.);
        float a = side * (1. - along) * (1. - along) * flick * (0.6 + 0.4 * vnoise(vec2(atan(vP.x, vP.z) * 3., vP.y * 0.1)));
        float near = smoothstep(0.5, 3.0, length(vW - cameraPosition));
        gl_FragColor = vec4(uCol * a * 0.06 * uK * near, 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const list = [];
  for (let i = 0; i < n; i++) {
    const rad = 0.3 + r() * 1.0;
    const g = new THREE.CylinderGeometry(rad * 0.6, rad * 1.8, 30, 16, 1, true); g.translate(0, -15, 0);
    const m = new THREE.Mesh(g, mat); m.renderOrder = 6;
    const base = new THREE.Vector3((r() - 0.5) * 16, 24, -2 - r() * 14);
    m.position.copy(base); list.push({ m, base, ph: r() * TAU, tilt: 0.12 + r() * 0.08 }); group.add(m);
  }
  return { group, list, mat };
}

/** Marine snow: drifting specks that fall slowly and loop over the film. */
function snow(n, D, box) {
  const r = mulberry(3);
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([box[0] + r() * (box[3] - box[0]), box[1] + r() * (box[4] - box[1]), box[2] + r() * (box[5] - box[2])], i * 3); s[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const H = box[4] - box[1];
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uH: { value: H }, uY0: { value: box[1] }, uK: { value: 1 }, uFall: { value: 2 * H / D }, uFog: { value: WATER } },
    vertexShader: `attribute float seed; uniform float uT, uA, uH, uY0, uFall; varying float vA; varying float vD;
      void main(){
        vec3 q = position;
        float fall = (0.5 + 0.5 * fract(seed * 13.7)) > 0.75 ? 2. : 1.;
        q.y = uY0 + mod(q.y - uY0 - uT * uFall * fall * 0.5 * 2., uH);
        q.x += sin(uA + seed * 40.) * 0.08; q.z += cos(uA * 2. + seed * 17.) * 0.08;
        vec4 mv = modelViewMatrix * vec4(q, 1.);
        vD = -mv.z;
        gl_PointSize = mv.z > -0.25 ? 0. : clamp(1100. * (0.004 + 0.008 * seed) / -mv.z, 0., 6.);
        vA = 0.35 + 0.65 * fract(seed * 7.3);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; varying float vA; varying float vD;
      void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q,q) * 4.; if (r > 1.) discard;
        float f = exp(-vD * 0.09);
        gl_FragColor = vec4(vec3(0.6, 0.8, 0.78) * vA * (1. - r) * 0.32 * uK * f, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7;
  return pts;
}

/** Bubble streams (from the diver's helmet valve): bubbles rise and wobble, looping. */
function bubbles(n, D) {
  const r = mulberry(9);
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([(r() - 0.5) * 0.15, r() * 14, (r() - 0.5) * 0.15], i * 3); s[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uD: { value: D }, uK: { value: 1 } },
    vertexShader: `attribute float seed; uniform float uT, uD; varying float vS;
      void main(){ vec3 q = position; float nc = floor(5. + 4. * fract(seed * 5.1)); q.y = mod(q.y + uT * 14. * nc / uD, 14.);
        q.x += sin(q.y * 3. + seed * 30.) * 0.05 * (1. + q.y * 0.1); q.z += cos(q.y * 2.6 + seed * 11.) * 0.05;
        vec4 mv = modelViewMatrix * vec4(q, 1.); vS = seed;
        gl_PointSize = mv.z > -0.15 ? 0. : clamp(1400. * (0.006 + 0.02 * seed * seed) * (1. + q.y * 0.04) / -mv.z, 0., 26.);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; varying float vS;
      void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard;
        float ring = smoothstep(0.65, 0.95, r) * (1. - smoothstep(0.95, 1., r)); float hi = exp(-dot(q - vec2(-0.15, -0.18), q - vec2(-0.15, -0.18)) * 90.);
        gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) * (ring * 0.7 + hi * 1.2 + 0.05) * uK, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7;
  return pts;
}

/** A 1901 hard-hat diver: round copper helmet with three windows, a canvas suit, weights and lead boots. */
export function buildDiver() {
  const group = new THREE.Group();
  const copper = new THREE.MeshStandardMaterial({ color: '#B4683A', metalness: 0.9, roughness: 0.35 });
  const canvas = new THREE.MeshStandardMaterial({ color: '#4A4436', roughness: 0.95 });
  const lead = new THREE.MeshStandardMaterial({ color: '#3A3C3E', metalness: 0.5, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: '#0A1418', metalness: 0.2, roughness: 0.1, emissive: new THREE.Color('#1A2A20'), emissiveIntensity: 0.2 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; group.add(m); return m; };
  add(new THREE.SphereGeometry(0.21, 24, 16), copper, 0, 1.62, 0);                       // helmet
  add(new THREE.CylinderGeometry(0.27, 0.3, 0.12, 20), copper, 0, 1.43, 0);               // breastplate collar
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), glass, 0, 1.63, 0.2, Math.PI / 2);   // front window
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), glass, 0.19, 1.63, 0.05, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), glass, -0.19, 1.63, 0.05, 0, 0, Math.PI / 2);
  add(new THREE.CapsuleGeometry(0.22, 0.45, 6, 14), canvas, 0, 1.08, 0);                   // body
  add(new THREE.BoxGeometry(0.4, 0.14, 0.12), lead, 0, 1.22, 0.2);                        // chest weight
  const limbs = {};
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.27, 1.32, 0); group.add(arm);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 4, 10), canvas); a.position.y = -0.3; arm.add(a);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), canvas); h.position.y = -0.62; arm.add(h);
    const leg = new THREE.Group(); leg.position.set(s * 0.11, 0.78, 0); group.add(leg);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.55, 4, 10), canvas); l.position.y = -0.33; leg.add(l);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.28), lead); b.position.set(0, -0.7, 0.05); leg.add(b);
    limbs[s > 0 ? 'armR' : 'armL'] = arm; limbs[s > 0 ? 'legR' : 'legL'] = leg;
  }
  // the air hose rising from the helmet
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.8, -0.1), new THREE.Vector3(0.1, 2.6, -0.3), new THREE.Vector3(-0.2, 4.5, -0.2), new THREE.Vector3(0.3, 9, 0)]), 30, 0.025, 6), canvas);
  group.add(hose);
  return { group, limbs };
}

/** The surface seen from below: bright Snell's window, ripples, total internal reflection outside it. */
function surfaceFromBelow(U) {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uSky: { value: new THREE.Color('#CFE8F0') }, uDeep: { value: new THREE.Color('#0D4A5C') } }, U),
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE} uniform vec3 uSky, uDeep; uniform float uA; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        vec2 o = vec2(cos(uA), sin(uA)) * 2.;
        float h = fbm(p * 0.8 + o) + 0.5 * fbm(p * 2.3 - o * 1.3);
        float hx = fbm((p + vec2(0.05, 0.)) * 0.8 + o) + 0.5 * fbm((p + vec2(0.05, 0.)) * 2.3 - o * 1.3);
        float hz = fbm((p + vec2(0., 0.05)) * 0.8 + o) + 0.5 * fbm((p + vec2(0., 0.05)) * 2.3 - o * 1.3);
        vec3 N = normalize(vec3((h - hx) * 6., 1., (h - hz) * 6.));
        vec3 V = normalize(vW - cameraPosition);
        float cosA = clamp(dot(V, vec3(0., 1., 0.)), 0., 1.);
        float win = smoothstep(0.62, 0.72, cosA + dot(N.xz, V.xz) * 0.5);       // inside Snell's window (~48.6 deg)
        float sparkle = pow(max(dot(reflect(V, N), normalize(vec3(0.2, 1., 0.1))), 0.), 30.);
        vec3 c = mix(uDeep * (0.7 + 0.6 * h), uSky * (1.6 + 1.5 * sparkle) + vec3(0.6, 0.55, 0.4) * pow(cosA, 30.) * 4., win);
        gl_FragColor = vec4(c, 1.);
      }`,
    side: THREE.DoubleSide, fog: false,
  });
  const g = new THREE.PlaneGeometry(400, 400, 1, 1); g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, m);
}

/** The backdrop: a sphere around the camera, darker below, bright towards the surface (and a sun glow). */
function waterBackdrop(U) {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uTop: { value: new THREE.Color('#2E8E9E') }, uMid: { value: new THREE.Color('#073240') }, uBot: { value: new THREE.Color('#021015') }, uK: { value: 1 } }, U),
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `${NOISE} uniform vec3 uTop, uMid, uBot; uniform float uA, uK; varying vec3 vD;
      void main(){ float y = vD.y;
        vec3 c = mix(uMid, uTop, smoothstep(0.0, 0.95, y));
        c = mix(c, uBot, smoothstep(0.05, -0.6, y));
        c += vec3(0.5, 0.75, 0.7) * pow(max(dot(vD, normalize(vec3(0.15, 1., -0.3))), 0.), 12.) * 0.7;
        // shimmer of the surface far above
        c *= 0.92 + 0.08 * fbm(vD.xz / max(y, 0.1) * 2. + vec2(cos(uA), sin(uA)) * 1.5) * smoothstep(0.2, 0.8, y) + 0.08 * (1. - smoothstep(0.2, 0.8, y));
        gl_FragColor = vec4(c * uK, 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, mesh.matrixWorld); };
  return mesh;
}

export function buildSeabed({ D }) {
  const group = new THREE.Group();
  const U = { uA: { value: 0 }, uCaus: { value: 1 } };
  const back = waterBackdrop(U); group.add(back);
  const sand = new THREE.Mesh(sandGeometry(), sandMat(U)); sand.receiveShadow = true; group.add(sand);
  const r = mulberry(17);
  // rocks
  const rockM = encrusted('#5A564C', U, { lime: 0.35, scale: 3 });
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = 2.5 + r() * 18, s = 0.3 + r() * 1.6 * (d / 12);
    const m = new THREE.Mesh(rockGeo(r() * 10, s), rockM);
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 3;
    m.position.set(x, sandHeight(x, z) - s * 0.15, z); m.rotation.y = r() * TAU; m.castShadow = m.receiveShadow = true; group.add(m);
  }
  // amphorae (some upright in the sand, most lying, a heap behind the lump)
  const ampG = amphoraGeo(), ampM = encrusted('#7A4A30', U, { lime: 0.3, scale: 9 });
  const amphorae = [];
  const placeAmp = (x, z, lie, rotY, sink) => {
    const m = new THREE.Mesh(ampG, ampM); m.castShadow = m.receiveShadow = true;
    const y = sandHeight(x, z);
    m.position.set(x, y - sink, z); m.rotation.set(0, rotY, 0);
    if (lie) { m.rotation.z = Math.PI / 2 - 0.15 + (r() - 0.5) * 0.3; m.position.y = y + 0.1 - sink; }
    else m.rotation.z = (r() - 0.5) * 0.5;
    group.add(m); amphorae.push(m);
  };
  const AMP = [[-0.9, -0.7, 1, 0.4, 0.05], [-1.3, -1.2, 1, 2.1, 0.06], [0.95, -1.5, 1, -0.6, 0.04], [1.6, -0.6, 0, 0, 0.3], [-2.2, -2.6, 1, 1.0, 0.05],
    [2.4, -2.9, 1, 2.6, 0.06], [-0.4, -2.4, 1, -1.2, 0.07], [0.6, -3.4, 0, 0, 0.35], [-3.2, -1.5, 1, 0.2, 0.04], [3.1, -1.4, 1, 1.4, 0.05],
    [-1.8, -4.2, 1, 2.4, 0.05], [1.9, -4.6, 1, -0.3, 0.05], [-0.2, -5.4, 0, 0, 0.3], [0.5, 1.6, 1, 0.9, 0.06], [-1.6, 1.2, 1, -0.8, 0.07]];
  for (const a of AMP) placeAmp(...a);
  // the ship: blackened ribs curving out of the sand and a few planks (a hull ~3 m beam, running away from camera)
  const tm = timberMat(U);
  for (let i = 0; i < 10; i++) {
    const z = -3.6 - i * 0.7, half = 1.7 + 0.25 * Math.sin(i * 0.7);
    for (const s of [-1, 1]) {
      if (r() < 0.18) continue;                                  // a few ribs are gone
      const top = (i % 3 === 0 ? 0.55 : 0.25) + r() * 0.35;      // broken off at different heights
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.2, -0.25, z), new THREE.Vector3(s * half * 0.75, -0.02, z), new THREE.Vector3(s * half, top * 0.6, z + 0.04), new THREE.Vector3(s * half * 0.95, top, z + 0.08)]);
      const g = new THREE.TubeGeometry(c, 16, 0.07, 5, false);
      const pp = g.attributes.position; for (let k = 0; k < pp.count; k++) { const y = pp.getY(k); pp.setX(k, pp.getX(k) + (vnoise(pp.getX(k) * 9, y * 9 + i) - 0.5) * 0.04); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, tm); m.castShadow = m.receiveShadow = true; m.position.x = 0.9; m.rotation.y = 0.18; group.add(m);
    }
  }
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 7.5), tm); keel.position.set(0.0, -0.04, -6.8); keel.rotation.set(0.02, 0.18, 0); group.add(keel);
  for (let k = 0; k < 6; k++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.2 + r() * 2), tm); pl.position.set(0.4 + (r() - 0.5) * 2.4, 0.02 + r() * 0.05, -3 - r() * 4); pl.rotation.set(0, (r() - 0.5) * 0.5, (r() - 0.5) * 0.2); pl.castShadow = pl.receiveShadow = true; group.add(pl); }
  // marble column drums (fluted) lying in the sand
  const marble = encrusted('#C9C2B2', U, { lime: 0.2, scale: 5 });
  for (const [x, z, ry, len] of [[2.6, -0.2, 0.4, 0.9], [-2.7, 0.2, -0.9, 0.7], [3.3, -3.6, 1.2, 1.1]]) {
    const g = new THREE.CylinderGeometry(0.32, 0.32, len, 40, 6);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const rr = Math.hypot(p.getX(i), p.getZ(i)); if (rr > 0.2) { const f = 1 - 0.035 * Math.max(0, Math.cos(a * 20)) ** 2; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, marble); m.rotation.set(0, ry, Math.PI / 2); m.position.set(x, sandHeight(x, z) + 0.22, z); m.castShadow = m.receiveShadow = true; group.add(m);
  }
  // god rays, snow, bubbles
  const R = rays(9, 4); group.add(R.group);
  const sn = snow(1800, D, [-6, -0.2, -9, 6, 6, 4]); group.add(sn);
  const bub = bubbles(140, D); bub.position.set(-1.6, 1.6, -3.5); group.add(bub);
  // the diver (a silhouette above and behind)
  const diver = buildDiver(); diver.group.position.set(-1.8, 2.6, -4.2); diver.group.rotation.set(0.15, 0.6, -0.1); group.add(diver.group);
  // lights: the sun through 45 m of water (cyan, from above), ambient, and the diver's lamp
  const sun = new THREE.DirectionalLight(new THREE.Color('#6FCAD8'), 0.95); sun.position.set(2, 20, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); for (const k of ['left', 'bottom']) sun.shadow.camera[k] = -6; for (const k of ['right', 'top']) sun.shadow.camera[k] = 6;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 40; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  const amb = new THREE.HemisphereLight(new THREE.Color('#2F7C8A'), new THREE.Color('#06120F'), 0.4);
  const lamp = new THREE.SpotLight(new THREE.Color('#FFF0D0'), 40, 20, 0.11, 0.7, 1.0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004;
  group.add(sun, sun.target, amb, lamp, lamp.target);
  // the visible lamp beam (additive cone)
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vDc; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vDc = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uK; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vDc;
      void main(){ float along = clamp(vP.z, 0., 1.); float side = pow(abs(dot(normalize(vN), normalize(vV))), 2.);
        float fl = 0.8 + 0.2 * sin(vP.z * 9. + atan(vP.x, vP.y) * 3.);
        gl_FragColor = vec4(vec3(0.85, 0.97, 1.0) * side * (0.25 + 0.75 * along) * smoothstep(1.0, 0.85, along) * 0.22 * fl * uK * smoothstep(0.8, 3.0, vDc) * (gl_FrontFacing ? 1. : 0.), 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const beamG = new THREE.CylinderGeometry(0.3, 1.0, 1, 32, 1, true); beamG.translate(0, -0.5, 0); beamG.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamG, beamMat); beam.renderOrder = 8; group.add(beam);
  // the surface from below, the boat hull above it, the rope and basket (the "rise" shot)
  const surface = surfaceFromBelow(U); surface.position.y = 44; group.add(surface);
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: '#04121A', fog: false }));
  hull.scale.set(2.8, 0.42, 0.85); hull.position.set(2.8, 44.05, -5.2); hull.rotation.y = 0.5; group.add(hull);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 44, 6), new THREE.MeshStandardMaterial({ color: '#8C7A58', roughness: 1 }));
  group.add(rope);
  const basket = new THREE.Group(); group.add(basket);
  { const wick = new THREE.MeshStandardMaterial({ color: '#6E5A3A', roughness: 1, wireframe: false });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.14, 20, 3, true), wick); b.material.side = THREE.DoubleSide; basket.add(b);
    const bot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), wick); bot.rotation.x = -Math.PI / 2; bot.position.y = -0.07; basket.add(bot);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 4), wick); c.position.set(Math.cos(a) * 0.1, 0.36, Math.sin(a) * 0.1); c.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32); basket.add(c); } }
  basket.visible = false; rope.visible = false; surface.visible = false; hull.visible = false;

  function update(t, cam, { lampOn = 1, lampPos, lampTgt, raysK = 1, snowK = 1, dim = 0 } = {}) {
    sun.intensity = 0.95 * (1 - 0.85 * dim); amb.intensity = 0.4 * (1 - 0.75 * dim); back.material.uniforms.uK.value = 1 - 0.75 * dim; U.uCaus.value = 1 - dim;
    const a = TAU * 4 * t / D;                   // the loop phase (caustics, shimmer, rays)
    U.uA.value = a;
    R.mat.uniforms.uA.value = a; R.mat.uniforms.uK.value = raysK * (1 - dim);
    for (const L of R.list) { L.m.rotation.set(L.tilt * Math.sin(a * 0.25 + L.ph) * 0.3 + 0.12, 0, L.tilt * 0.5 + 0.04 * Math.cos(a * 0.25 + L.ph)); }
    sn.material.uniforms.uT.value = t; sn.material.uniforms.uA.value = a; sn.material.uniforms.uK.value = snowK;
    bub.material.uniforms.uT.value = t;
    lamp.intensity = 40 * lampOn; beamMat.uniforms.uK.value = lampOn; beam.visible = lampOn > 0.01;
    if (lampPos) { lamp.position.copy(lampPos); lamp.target.position.copy(lampTgt); beam.position.copy(lampPos); beam.lookAt(lampTgt);
      const L = lampPos.distanceTo(lampTgt), rr = Math.tan(lamp.angle) * L; beam.scale.set(rr, rr, L * 1.05); }
  }
  return { group, update, U, lamp, beam, sun, amb, diver, surface, hull, rope, basket, rays: R, snow: sn, bubbles: bub, back, sand, amphorae };
}
