// scenes/3d/lib/bridge.js -- the 1940 Tacoma Narrows Bridge ("Galloping Gertie") at full scale (metres), its motion,
// its collapse, and the 1950 deck that replaced it.
//   Units and axes: x along the bridge (Tacoma side at -x, Gig Harbor at +x), y up (water at 0), z across.
//   The main span (853 m, 2,800 ft) runs between the towers at x = +-L/2; side spans of 335 m reach the anchorages.
//   The deck: a road between two solid 8-ft plate girders (the reason it caught the wind), floor beams and bracing
//   underneath, sidewalks, a railing, lamp posts. Main cables (0.44 m) hang in a parabola, hangers every 15.24 m.
//
//   motion (one GLSL function, mirrored in JS by deckPose for things riding the deck):
//     bounce  v(x)  = Bv * (sin(3 pi s) cos(Bph) + 0.45 sin(2 pi s) sin(1.31 Bph))      s = 0..1 across the main span
//     twist   th(x) = Tw * sin(2 pi s) * sin(Ph)        one node at mid-span, as on 7 Nov 1940
//     the deck turns rigidly about its centre line; cables and hangers move up and down with it.
//   collapse: the main span is NP panels; uFallT[i] / uFallR[i] (translation, Euler angles about the panel's centre)
//     move a released panel; its hangers snap and dangle from the cable.
//   buildBridge() -> { group, U, set(state), deckPose(x, z, state), panelOf(x), cableY(x), ... }
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

export const L = 853.4, SIDE = 335.3, Y0 = 59, HW = 5.95, NP = 40, PW = L / NP;
export const YT = 133, YM = 63.2;                    // cable at the tower saddles, at mid-span
export const XA = L / 2 + SIDE;                      // anchorages
const YA = 52;

export function cableY(x) {
  const ax = Math.abs(x);
  if (ax <= L / 2) { const u = 2 * x / L; return YM + (YT - YM) * u * u; }
  const u = Math.min(1, (ax - L / 2) / SIDE);
  return YT + (YA - YT) * u - 9 * Math.sin(Math.PI * u);
}
export const panelOf = (x) => Math.floor((x + L / 2) / PW);

// ------------------------------------------------------------------------------------------------ geometry helpers
function mergeGeo(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const names = new Set(); for (const g of arrs) for (const k of Object.keys(g.attributes)) names.add(k);
  const out = new THREE.BufferGeometry();
  for (const k of names) {
    const size = arrs.find((g) => g.attributes[k]).attributes[k].itemSize;
    const a = new Float32Array(n * size); let o = 0;
    for (const g of arrs) { const at = g.attributes[k]; if (at) a.set(at.array, o * size); o += g.attributes.position.count; }
    out.setAttribute(k, new THREE.BufferAttribute(a, size));
  }
  return out;
}
function withAttr(g, name, v) {
  const n = g.attributes.position.count; const a = new Float32Array(n).fill(v);
  g.setAttribute(name, new THREE.BufferAttribute(a, 1)); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function beam(a, b, w, d) {
  const len = a.distanceTo(b); const g = new THREE.BoxGeometry(w, len, d); g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z);
  return g;
}
const box = (sx, sy, sz, x, y, z) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);

// ------------------------------------------------------------------------------------------------ the motion (GLSL)
export const MOTION = `
  uniform float uBv, uBph, uTw, uPh, uOld;
  uniform vec4 uFallT[${NP}]; uniform vec4 uFallR[${NP}];
  mat3 eul(vec3 r){ float cx = cos(r.x), sx = sin(r.x), cy = cos(r.y), sy = sin(r.y), cz = cos(r.z), sz = sin(r.z);
    mat3 X = mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx); mat3 Y = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy); mat3 Z = mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.);
    return Y * Z * X; }
  float mainS(float x){ return clamp((x + ${(L / 2).toFixed(2)}) / ${L.toFixed(2)}, 0., 1.); }
  float bounceV(float x){ float s = mainS(x); return uBv * (sin(9.42478 * s) * cos(uBph) + 0.45 * sin(6.28319 * s) * sin(1.31 * uBph)); }
  float twistA(float x){ float s = mainS(x); return uTw * sin(6.28319 * s) * sin(uPh); }
  float cableYg(float x){ float ax = abs(x);
    if (ax <= ${(L / 2).toFixed(2)}) { float u = 2. * x / ${L.toFixed(2)}; return ${YM.toFixed(2)} + ${(YT - YM).toFixed(2)} * u * u; }
    float u = min(1., (ax - ${(L / 2).toFixed(2)}) / ${SIDE.toFixed(2)}); return ${YT.toFixed(2)} + ${(YA - YT).toFixed(2)} * u - 9. * sin(3.14159 * u); }
  // kind 0: rigid deck parts; 1: cables and hangers (vertical motion only); h = 0 at a hanger's foot, 1 at its top
  vec3 bridgeMove(vec3 p, float kind, float panel, float h){
    if (uOld < 0.5) return p;
    float v = bounceV(p.x), th = twistA(p.x);
    float yc = ${(Y0 - 0.8).toFixed(2)};
    vec3 q = p;
    if (kind < 0.5) { float dz = p.z, dy = p.y - yc; q.z = dz * cos(th) - dy * sin(th); q.y = yc + v + dz * sin(th) + dy * cos(th); }
    else q.y += (v + p.z * sin(th)) * (kind > 1.5 ? (1. - h) * 0.85 + 0.15 : 1.);
    if (panel >= 0.) {
      int i = int(panel + 0.5);
      vec4 T = uFallT[i], R = uFallR[i];
      if (kind < 0.5 && T.w > 0.) {
        vec3 c = vec3(-${(L / 2).toFixed(2)} + (panel + 0.5) * ${PW.toFixed(4)}, yc, 0.);
        q = c + eul(R.xyz) * (q - c) + T.xyz;
      }
      if (kind > 1.5 && T.w > 0.5) {
        // the hanger snaps: its foot springs up and dangles under the cable
        float top = cableYg(p.x);
        float sw = sin(R.w * 3. + p.x) * 1.5;
        q.y = mix(top - 7. - 2. * fract(p.x * 0.37), q.y, h);
        q.z += sw * (1. - h);
      }
    }
    return q;
  }`;

/** a standard material whose vertices follow the bridge's motion; kind 0 rigid deck, 1 cable, 2 hanger */
export function motionMat(mat, U, kind, extra = {}) {
  return patch(mat, {
    uniforms: { ...U, ...(extra.uniforms || {}) },
    vHead: `attribute float aPanel; attribute float aH; ${MOTION} varying vec3 vBP; ${extra.vHead || ''}`,
    vert: {
      '#include <begin_vertex>': `#include <begin_vertex>
        vBP = position;
        transformed = bridgeMove(transformed, ${kind}.0, aPanel, aH);`,
      '#include <beginnormal_vertex>': `#include <beginnormal_vertex>
        ${kind === 0 ? `{ float th = twistA(position.x); vec3 n = objectNormal; objectNormal = vec3(n.x, n.y * cos(th) + n.z * sin(th), n.z * cos(th) - n.y * sin(th));
          if (aPanel >= 0.) { int i = int(aPanel + 0.5); if (uFallT[i].w > 0.) objectNormal = eul(uFallR[i].xyz) * objectNormal; } }` : ''}`,
      ...(extra.vert || {}),
    },
    fHead: `varying vec3 vBP; ${extra.fHead || ''}`,
    frag: extra.frag || {},
  });
}

// ------------------------------------------------------------------------------------------------ build
export function buildBridge() {
  const group = new THREE.Group();
  const U = {
    uBv: { value: 0 }, uBph: { value: 0 }, uTw: { value: 0 }, uPh: { value: 0 }, uOld: { value: 1 },
    uFallT: { value: Array.from({ length: NP }, () => new THREE.Vector4()) },
    uFallR: { value: Array.from({ length: NP }, () => new THREE.Vector4()) },
  };
  // paint: Gertie was a grey-green; weathered streaks, rivet rows; concrete road with a centre line and wet patches
  const steelFrag = {
    '#include <color_fragment>': `#include <color_fragment>
      { vec3 b = vBP; float n = fbm(vec2(b.x * 0.35, b.y * 1.4 + b.z * 0.3));
        diffuseColor.rgb *= 0.82 + 0.3 * n;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.7, 0.62), smoothstep(0.55, 0.8, fbm(vec2(b.x * 0.08, b.y * 2.5))) * 0.5);
        float rv = smoothstep(0.42, 0.5, abs(fract(b.x * 2.) - 0.5)) * (step(0.92, fract(b.y * 0.55 + 0.4)));
        diffuseColor.rgb *= 1. - 0.25 * rv; }`,
  };
  const steelM = (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.35, roughness: 0.62 });
  const roadFrag = {
    '#include <color_fragment>': `#include <color_fragment>
      { vec3 b = vBP; float z = b.z;
        vec3 c = mix(vec3(0.42, 0.41, 0.39), vec3(0.56, 0.55, 0.52), fbm(b.xz * vec2(0.08, 0.5)));
        c *= 0.85 + 0.25 * vnoise(b.xz * 9.);
        // expansion joints every panel, tar seams, the centre line, tyre tracks
        float j = smoothstep(0.06, 0.0, abs(fract(b.x / ${PW.toFixed(3)}) - 0.5) * ${PW.toFixed(3)} - ${(PW / 2 - 0.08).toFixed(3)});
        c = mix(c, vec3(0.12), clamp(j, 0., 1.) * 0.8 * step(abs(z), 4.3));
        float cl = smoothstep(0.1, 0.06, abs(z)) * step(0.5, fract(b.x / 6.));
        c = mix(c, vec3(0.92, 0.9, 0.82), cl * 0.9);
        c *= 1. - 0.15 * smoothstep(0.5, 0., abs(abs(z) - 2.0)) - 0.15 * smoothstep(0.5, 0., abs(abs(z) - 3.6));
        if (abs(z) > 4.35) c = mix(vec3(0.6, 0.59, 0.56), vec3(0.7, 0.69, 0.66), vnoise(b.xz * 3.)) * (0.85 + 0.2 * step(0.04, abs(fract(b.x / 1.6) - 0.5)));
        float wet = smoothstep(0.6, 0.78, fbm(b.xz * 0.15 + 3.));
        diffuseColor.rgb = c * (1. - 0.35 * wet); }`,
  };
  const mats = {
    girder: motionMat(steelM('#7C8A82'), U, 0, { frag: steelFrag }),
    under: motionMat(steelM('#5E6A64'), U, 0, { frag: steelFrag }),
    road: motionMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), U, 0, { frag: roadFrag }),
    lamp: motionMat(steelM('#3E4440'), U, 0),
    glass: motionMat(new THREE.MeshStandardMaterial({ color: '#E8E2D0', emissive: '#FFE4B0', emissiveIntensity: 0.25, roughness: 0.3 }), U, 0),
    cable: motionMat(new THREE.MeshStandardMaterial({ color: '#8A928C', metalness: 0.6, roughness: 0.42 }), U, 1, {
      frag: { '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.85 + 0.2 * smoothstep(0.3, 0.7, fract(vBP.x * 0.9 + atan(vBP.z - sign(vBP.z) * 6., vBP.y) * 0.8)); ` } }),
    hanger: motionMat(new THREE.MeshStandardMaterial({ color: '#6C746E', metalness: 0.5, roughness: 0.5 }), U, 2),
    tower: patch(steelM('#58645E'), { vHead: 'varying vec3 vBP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vBP = position;' }, fHead: 'varying vec3 vBP;', frag: steelFrag }),
    concrete: patch(new THREE.MeshStandardMaterial({ color: '#A8A49A', roughness: 0.92 }), {
      vHead: 'varying vec3 vBP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vBP = position;' }, fHead: 'varying vec3 vBP;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.75 + 0.35 * fbm(vBP.xy * 0.3 + vBP.z * 0.2); diffuseColor.rgb *= 1. - 0.4 * smoothstep(6., 0., vBP.y) * step(vBP.y, 6.);
        diffuseColor.rgb *= 1. - 0.12 * step(0.96, fract(vBP.y / 1.2));` } }),
  };
  for (const m of Object.values(mats)) { m.specularIntensity = 0.6; }

  // ---------------------------------------------------------------- the 1940 deck, panel by panel (main span) + side spans
  const parts = { girder: [], under: [], road: [], lamp: [], glass: [] };
  const deckRun = (x0, x1, panel) => {
    const len = x1 - x0, xc = (x0 + x1) / 2;
    const P = (g) => withAttr(withAttr(g, 'aPanel', panel), 'aH', 0);
    // road slab and sidewalks
    parts.road.push(P(box(len, 0.28, 8.7, xc, -0.14, 0)));
    for (const s of [-1, 1]) parts.road.push(P(box(len, 0.46, 1.5, xc, 0.02, s * 5.05)));
    // the plate girders: web, flanges, vertical stiffeners on both faces
    for (const s of [-1, 1]) {
      parts.girder.push(P(box(len, 2.44, 0.1, xc, -0.22, s * HW)));
      parts.girder.push(P(box(len, 0.06, 0.62, xc, 0.98, s * HW)), P(box(len, 0.06, 0.62, xc, -1.42, s * HW)));
      for (let x = x0 + 1.52; x < x1 - 0.2; x += 3.05) for (const f of [-1, 1]) parts.girder.push(P(box(0.18, 2.3, 0.14, x, -0.22, s * HW + f * 0.12)));
      // the railing on the girder top
      parts.lamp.push(P(box(len, 0.08, 0.08, xc, 1.62, s * (HW - 0.05))));
      for (let x = x0 + 0.8; x < x1; x += 2.4) parts.lamp.push(P(box(0.07, 0.62, 0.07, x, 1.3, s * (HW - 0.05))));
    }
    // floor beams and bottom lateral bracing
    for (let x = x0 + PW / 6; x < x1; x += PW / 3) parts.under.push(P(box(0.35, 1.3, 2 * HW - 0.1, x, -0.95, 0)));
    for (let x = x0; x < x1 - 1; x += PW / 3) { const b = PW / 3; parts.under.push(P(beam(V(x, -1.5, -HW + 0.2), V(Math.min(x + b, x1), -1.5, HW - 0.2), 0.18, 0.18))); parts.under.push(P(beam(V(x, -1.5, HW - 0.2), V(Math.min(x + b, x1), -1.5, -HW + 0.2), 0.18, 0.18))); }
  };
  for (let i = 0; i < NP; i++) deckRun(-L / 2 + i * PW + 0.03, -L / 2 + (i + 1) * PW - 0.03, i);
  for (const s of [-1, 1]) {
    const a = s * L / 2, b = s * (XA + 120);
    const n = 18; for (let k = 0; k < n; k++) { const xa = a + (b - a) * k / n, xb = a + (b - a) * (k + 1) / n; deckRun(Math.min(xa, xb), Math.max(xa, xb), -1); }
  }
  // lamp posts (both sides, every ~30 m, staggered), each with an arm and a lantern
  for (let x = -XA - 60; x < XA + 60; x += 30.48) for (const s of [-1, 1]) {
    const xx = x + (s > 0 ? 15.24 : 0); const p = Math.abs(xx) < L / 2 ? panelOf(xx) : -1;
    const P = (g) => withAttr(withAttr(g, 'aPanel', p), 'aH', 0);
    parts.lamp.push(P(new THREE.CylinderGeometry(0.09, 0.15, 7.2, 8).translate(xx, 1.0 + 3.6, s * (HW + 0.0))));
    parts.lamp.push(P(beam(V(xx, 8.1, s * HW), V(xx, 8.5, s * (HW - 1.3)), 0.08, 0.08)));
    parts.glass.push(P(new THREE.CylinderGeometry(0.22, 0.14, 0.45, 8).translate(xx, 8.3, s * (HW - 1.4))));
    parts.lamp.push(P(new THREE.ConeGeometry(0.34, 0.25, 8).translate(xx, 8.62, s * (HW - 1.4))));
  }
  const depth = (kind) => motionMat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U, kind);
  const dDeck = depth(0), dCable = depth(1), dHang = depth(2);
  const meshes = {};
  for (const [k, list] of Object.entries(parts)) {
    const m = new THREE.Mesh(mergeGeo(list), mats[k]); m.customDepthMaterial = dDeck; m.castShadow = k !== 'glass'; m.receiveShadow = true; m.frustumCulled = false;
    m.position.y = Y0; group.add(m); meshes[k] = m;
  }
  // the deck's vertices are relative to y = Y0, but the shader works in bridge coordinates: shift into them
  for (const m of Object.values(meshes)) { m.geometry.translate(0, Y0, 0); m.position.y = 0; }

  // ---------------------------------------------------------------- cables and hangers
  const C = [];
  for (const s of [-1, 1]) {
    const pts = []; for (let k = 0; k <= 260; k++) { const x = -XA + 2 * XA * k / 260; pts.push(V(x, cableY(x), s * 6.0)); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 520, 0.44, 10);
    C.push(withAttr(withAttr(tube, 'aPanel', -1), 'aH', 1));
    // cable bands at each hanger
    for (let x = -XA + 7.62; x < XA; x += 15.24) C.push(withAttr(withAttr(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 10).rotateZ(Math.PI / 2).translate(x, cableY(x), s * 6.0), 'aPanel', -1), 'aH', 1));
  }
  const cable = new THREE.Mesh(mergeGeo(C), mats.cable); cable.customDepthMaterial = dCable; cable.castShadow = true; cable.frustumCulled = false; group.add(cable);
  const Hg = [];
  for (let x = -XA + 7.62; x < XA; x += 15.24) {
    if (Math.abs(Math.abs(x) - L / 2) < 6) continue;
    const top = cableY(x) - 0.4, bot = Y0 + 1.0; if (top - bot < 1.0) continue;
    const p = Math.abs(x) < L / 2 ? panelOf(x) : -1;
    for (const s of [-1, 1]) for (const dz of [-0.12, 0.12]) {
      const g = new THREE.CylinderGeometry(0.035, 0.035, top - bot, 5, 4).translate(x, (top + bot) / 2, s * 6.0 + dz);
      const pa = g.attributes.position, hA = new Float32Array(pa.count);
      for (let i = 0; i < pa.count; i++) hA[i] = (pa.getY(i) - bot) / (top - bot);
      g.setAttribute('aH', new THREE.BufferAttribute(hA, 1)); withAttr(g, 'aPanel', p); Hg.push(g);
    }
  }
  const hangers = new THREE.Mesh(mergeGeo(Hg), mats.hanger); hangers.customDepthMaterial = dHang; hangers.castShadow = true; hangers.frustumCulled = false; group.add(hangers);

  // ---------------------------------------------------------------- towers, piers, anchorages
  const T = [], Cc = [];
  for (const sx of [-1, 1]) {
    const x = sx * L / 2;
    for (const sz of [-1, 1]) {
      // a tapering cellular leg with recessed panels, a saddle housing on top
      const leg = new THREE.BoxGeometry(4.2, 132, 3.0, 1, 24, 1);
      const pa = leg.attributes.position;
      for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) + 66, k = 1 - 0.28 * y / 132; pa.setX(i, pa.getX(i) * k); pa.setZ(i, pa.getZ(i) * (0.85 + 0.15 * k)); pa.setY(i, y); }
      leg.computeVertexNormals(); leg.translate(x, 4, sz * 6.0); T.push(leg);
      for (let y = 12; y < 132; y += 6) T.push(box(3.9 - 1.1 * y / 132, 0.35, 3.2, x, 4 + y, sz * 6.0));
      T.push(box(4.6, 3.2, 3.6, x, 137.2, sz * 6.0), box(5.2, 0.6, 4.2, x, 138.9, sz * 6.0));
    }
    // struts: one under the deck, a portal and two cross-braced bays above
    T.push(box(3.2, 3.4, 12, x, Y0 - 4.2, 0), box(3.0, 4.2, 12, x, 132.5, 0), box(2.8, 2.6, 12, x, 104, 0), box(2.8, 2.6, 12, x, 80, 0));
    for (const [ya, yb] of [[66, 79], [81, 103], [105, 131]]) { T.push(beam(V(x, ya, -5.3), V(x, yb, 5.3), 1.0, 1.0)); T.push(beam(V(x, ya, 5.3), V(x, yb, -5.3), 1.0, 1.0)); }
    for (const [ya, yb] of [[8, 30], [30, 54]]) { T.push(beam(V(x, ya, -5.5), V(x, yb, 5.5), 1.1, 1.1)); T.push(beam(V(x, ya, 5.5), V(x, yb, -5.5), 1.1, 1.1)); }
    T.push(box(2.6, 2.2, 12, x, 30, 0), box(2.6, 2.2, 12, x, 8, 0));
    // the caisson pier
    Cc.push(box(20, 14, 36, x, -3, 0), box(17, 1.2, 33, x, 4.6, 0));
    // anchorage blocks and approach piers
    const xa = sx * XA;
    Cc.push(box(22, 26, 30, xa, YA - 11, 0), box(10, 6, 16, xa - sx * 4, YA + 4, 0));
    for (let k = 1; k <= 5; k++) { const xp = sx * (L / 2 + SIDE * k / 6); Cc.push(box(2.6, Y0 - 1.5, 2.2, xp, (Y0 - 1.5) / 2 - 1.5, -4.5), box(2.6, Y0 - 1.5, 2.2, xp, (Y0 - 1.5) / 2 - 1.5, 4.5), box(2.4, 1.6, 11.4, xp, Y0 - 2.4, 0)); }
  }
  const towers = new THREE.Mesh(mergeGeo(T), mats.tower); towers.castShadow = true; towers.receiveShadow = true; group.add(towers);
  const conc = new THREE.Mesh(mergeGeo(Cc), mats.concrete); conc.receiveShadow = true; conc.castShadow = true; group.add(conc);

  const old = [meshes.girder, meshes.under, meshes.road, meshes.lamp, meshes.glass, hangers];

  // ---------------------------------------------------------------- the 1950 deck: a 33-ft open stiffening truss
  const newG = new THREE.Group(); newG.visible = false; group.add(newG);
  {
    const steel = patch(new THREE.MeshStandardMaterial({ color: '#4F7A64', metalness: 0.45, roughness: 0.5 }), {
      vHead: 'varying vec3 vBP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vBP = position;' }, fHead: 'varying vec3 vBP;', frag: steelFrag });
    const D = 10.06, HW2 = 9.2, top = Y0 + 1.0, bot = top - D, bay = 7.62;
    const B = [];
    for (const s of [-1, 1]) {
      const z = s * HW2;
      B.push(box(2 * XA + 200, 0.7, 0.7, 0, top, z), box(2 * XA + 200, 0.8, 0.8, 0, bot, z));
      let k = 0;
      for (let x = -XA - 100; x < XA + 100 - bay; x += bay, k++) {
        B.push(beam(V(x, bot, z), V(x, top, z), 0.45, 0.45));
        B.push(k % 2 ? beam(V(x, bot, z), V(x + bay, top, z), 0.38, 0.38) : beam(V(x, top, z), V(x + bay, bot, z), 0.38, 0.38));
      }
    }
    // floor system, top and bottom lateral bracing (the torsional box that the old deck lacked)
    for (let x = -XA - 100; x < XA + 100; x += bay) {
      B.push(box(0.5, 1.2, 2 * HW2, x, top - 0.6, 0), box(0.4, 0.5, 2 * HW2, x, bot, 0));
      B.push(beam(V(x, bot, -HW2), V(x + bay, bot, HW2), 0.3, 0.3), beam(V(x, bot, HW2), V(x + bay, bot, -HW2), 0.3, 0.3));
    }
    const truss = new THREE.Mesh(mergeGeo(B), steel); truss.castShadow = true; truss.receiveShadow = true; newG.add(truss);
    const road2 = new THREE.Mesh(box(2 * XA + 200, 0.3, 2 * HW2 - 1.0, 0, top + 0.2, 0), patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), {
      vHead: 'varying vec3 vBP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vBP = position;' }, fHead: 'varying vec3 vBP;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        { float z = vBP.z; vec3 c = mix(vec3(0.22, 0.22, 0.23), vec3(0.3, 0.3, 0.31), fbm(vBP.xz * 0.2));
          // open steel wind grates between the lanes (light passes: dark slots)
          float grate = step(abs(abs(z) - 3.0), 0.5) * step(0.5, fract(vBP.x * 4.));
          c = mix(c, vec3(0.03), grate * 0.9 + step(abs(z), 0.5) * step(0.5, fract(vBP.x * 4.)) * 0.9);
          c = mix(c, vec3(0.9, 0.85, 0.4), smoothstep(0.08, 0.04, abs(abs(z) - 6.2)) * step(0.5, fract(vBP.x / 6.)));
          diffuseColor.rgb = c; }` } }));
    road2.receiveShadow = true; newG.add(road2);
    const rail2 = []; for (const s of [-1, 1]) { rail2.push(box(2 * XA + 200, 0.1, 0.1, 0, top + 1.3, s * (HW2 - 0.5))); for (let x = -XA - 100; x < XA + 100; x += 2.5) rail2.push(box(0.08, 1.0, 0.08, x, top + 0.8, s * (HW2 - 0.5))); }
    newG.add(new THREE.Mesh(mergeGeo(rail2), steel));
    const hg2 = []; for (let x = -XA + 7.62; x < XA; x += 15.24) { if (Math.abs(Math.abs(x) - L / 2) < 6) continue; const t2 = cableY(x) - 0.4, b2 = top; if (t2 - b2 < 1) continue; for (const s of [-1, 1]) hg2.push(new THREE.CylinderGeometry(0.05, 0.05, t2 - b2, 5).translate(x, (t2 + b2) / 2, s * 6.0)); }
    newG.add(new THREE.Mesh(mergeGeo(hg2), steel));
  }

  // ---------------------------------------------------------------- JS mirror of the motion
  const st = { Bv: 0, Bph: 0, Tw: 0, Ph: 0 };
  const sS = (x) => Math.min(1, Math.max(0, (x + L / 2) / L));
  const bounceV = (x) => { const s = sS(x); return st.Bv * (Math.sin(3 * Math.PI * s) * Math.cos(st.Bph) + 0.45 * Math.sin(2 * Math.PI * s) * Math.sin(1.31 * st.Bph)); };
  const twistA = (x) => st.Tw * Math.sin(2 * Math.PI * sS(x)) * Math.sin(st.Ph);
  const eul = (r) => new THREE.Matrix4().makeRotationY(r.y).multiply(new THREE.Matrix4().makeRotationZ(r.z)).multiply(new THREE.Matrix4().makeRotationX(r.x));
  /** where a point riding the deck (bridge coords, at rest) is now, and the deck's frame there (a Matrix4) */
  function deckFrame(x, y, z) {
    const yc = Y0 - 0.8, th = twistA(x), v = bounceV(x), h = 0.5;
    const slope = (bounceV(x + h) - bounceV(x - h)) / (2 * h);
    const dz = z, dy = y - yc;
    const p = V(x, yc + v + dz * Math.sin(th) + dy * Math.cos(th), dz * Math.cos(th) - dy * Math.sin(th));
    let M = new THREE.Matrix4().makeRotationX(-th).premultiply(new THREE.Matrix4().makeRotationZ(Math.atan(slope)));
    M.setPosition(p);
    const i = panelOf(x);
    if (Math.abs(x) < L / 2 && U.uFallT.value[i].w > 0) {
      const T = U.uFallT.value[i], R = U.uFallR.value[i];
      const c = V(-L / 2 + (i + 0.5) * PW, yc, 0);
      const E = eul(R);
      const q = p.clone().sub(c).applyMatrix4(E).add(c).add(V(T.x, T.y, T.z));
      M = E.clone().multiply(M); M.setPosition(q);
    }
    return M;
  }

  /** state: { old (bool), Bv, Bph, Tw, Ph, fall: [{ i, T:[x,y,z], R:[x,y,z], snapped }] } */
  function set(s) {
    const isOld = s.old !== false;
    for (const m of old) m.visible = isOld;
    newG.visible = !isOld;
    U.uOld.value = isOld ? 1 : 0;
    st.Bv = U.uBv.value = isOld ? (s.Bv ?? 0) : 0; st.Bph = U.uBph.value = s.Bph ?? 0;
    st.Tw = U.uTw.value = isOld ? (s.Tw ?? 0) : 0; st.Ph = U.uPh.value = s.Ph ?? 0;
    for (let i = 0; i < NP; i++) { U.uFallT.value[i].set(0, 0, 0, 0); U.uFallR.value[i].set(0, 0, 0, 0); }
    for (const f of s.fall || []) { U.uFallT.value[f.i].set(f.T[0], f.T[1], f.T[2], f.snapped ? 1 : 0.25); U.uFallR.value[f.i].set(f.R[0], f.R[1], f.R[2], f.age ?? 0); }
  }
  return { group, U, set, deckFrame, bounceV, twistA, meshes, cable, hangers, towers, newG, mats };
}

// ------------------------------------------------------------------------------------------------ a 1930s sedan
// one merged body (fenders, running boards, a split windscreen, spare wheel on the back), wheels, chrome; local
// frame: forward = +x, length 4.9 m, wheels on y = 0.
export function buildCar(color = '#2A2622', U = null) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.32 });
  const B = [];
  // body: a lathe-ish rounded shell from stacked boxes smoothed by spheres
  const shell = new THREE.SphereGeometry(1, 24, 12); shell.scale(2.0, 0.55, 0.88); shell.translate(-0.2, 0.95, 0); B.push(shell);
  const hood = new THREE.CylinderGeometry(0.5, 0.58, 1.7, 16).rotateZ(Math.PI / 2); hood.scale(1, 1, 1.25); hood.translate(1.45, 0.9, 0); B.push(hood);
  const cab = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); cab.scale(1.45, 0.72, 0.82); cab.translate(-0.45, 1.25, 0); B.push(cab);
  for (const s of [-1, 1]) {
    for (const fx of [1.55, -1.45]) { const f = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); f.scale(0.62, 0.42, 0.3); f.translate(fx, 0.55, s * 0.82); B.push(f); }
    B.push(box(1.6, 0.05, 0.28, 0.05, 0.36, s * 0.92));   // running board
  }
  const body = new THREE.Mesh(mergeGeo(B), paint); body.castShadow = true; g.add(body);
  const glassM = new THREE.MeshStandardMaterial({ color: '#141a1e', metalness: 0.2, roughness: 0.08 });
  const gl = []; for (const s of [-1, 1]) gl.push(box(1.7, 0.36, 0.02, -0.45, 1.5, s * 0.8)); gl.push(box(0.04, 0.36, 1.3, 0.55, 1.48, 0).rotateZ(0));
  const glass = new THREE.Mesh(mergeGeo(gl), glassM); g.add(glass);
  const chrome = new THREE.MeshStandardMaterial({ color: '#D8D8D2', metalness: 1, roughness: 0.25 });
  const ch = [box(0.08, 0.5, 0.9, 2.3, 0.9, 0), box(0.12, 0.12, 1.9, 2.42, 0.5, 0), box(0.12, 0.12, 1.9, -2.15, 0.5, 0)];
  for (const s of [-1, 1]) { const h = new THREE.SphereGeometry(0.15, 12, 8); h.translate(2.1, 1.05, s * 0.55); ch.push(h); }
  g.add(new THREE.Mesh(mergeGeo(ch), chrome));
  const tyre = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.8 });
  const W = [];
  for (const [x, s] of [[1.5, -1], [1.5, 1], [-1.4, -1], [-1.4, 1]]) W.push(new THREE.TorusGeometry(0.3, 0.12, 8, 18).translate(x, 0.42, s * 0.8));
  W.push(new THREE.TorusGeometry(0.3, 0.12, 8, 18).rotateY(Math.PI / 2).translate(-2.25, 0.85, 0));
  g.add(new THREE.Mesh(mergeGeo(W), tyre));
  void U; return g;
}

// ------------------------------------------------------------------------------------------------ splashes
// a burst of spray where a panel hits the water: sprites thrown up and out, falling back; a foam ring spreading.
export function buildSplashes(max = 12) {
  const N = 260, R = mulberry(5);
  const geo = new THREE.BufferGeometry();
  const seed = new Float32Array(max * N * 4), slot = new Float32Array(max * N);
  for (let s = 0; s < max; s++) for (let k = 0; k < N; k++) { const j = s * N + k; seed.set([R(), R(), R(), R()], j * 4); slot[j] = s; }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * N * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aSlot', new THREE.BufferAttribute(slot, 1));
  const U = { uS: { value: Array.from({ length: max }, () => new THREE.Vector4(0, 0, 0, -1)) }, uSz: { value: Array.from({ length: max }, () => new THREE.Vector2(20, 12)) }, uPx: { value: 1500 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `uniform vec4 uS[${max}]; uniform vec2 uSz[${max}]; uniform float uPx; attribute vec4 aSeed; attribute float aSlot; varying float vA;
      void main(){
        vec4 S = uS[int(aSlot + 0.5)]; vec2 sz = uSz[int(aSlot + 0.5)]; float age = S.w;
        if (age < 0. || age > 7.) { gl_Position = vec4(0., 0., -2., 1.); gl_PointSize = 0.; vA = 0.; return; }
        float a = aSeed.x * 6.2832; float r = (aSeed.y - 0.5) * sz.x; vec3 p = S.xyz + vec3(r, 0., (aSeed.z - 0.5) * sz.y * 0.5);
        float up = 10. + 26. * aSeed.w * aSeed.w; float out_ = 3. + 9. * aSeed.z;
        float tt = age * (0.75 + 0.5 * aSeed.y);
        p += vec3(cos(a) * out_ * tt, up * tt - 4.9 * tt * tt, sin(a) * out_ * tt);
        p.y = max(p.y, 0.2);
        vA = smoothstep(0., 0.15, age) * (1. - smoothstep(1.5, 6.5, age)) * (p.y > 0.3 ? 1. : 0.35);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = mv.z > -0.3 ? 0. : min(uPx * (2.2 + 3. * aSeed.y + age * 1.2) / -mv.z, 90.);
      }`,
    fragmentShader: `varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = dot(q, q) * 4.; if (d > 1.) discard;
      gl_FragColor = vec4(vec3(0.93, 0.94, 0.92), vA * (1. - d) * 0.55); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  // foam rings
  const ringU = { uS: U.uS, uSz: U.uSz };
  const ringM = new THREE.ShaderMaterial({
    uniforms: ringU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec4 uS[${max}]; uniform vec2 uSz[${max}]; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ float a = 0.;
        for (int i = 0; i < ${max}; i++) { vec4 S = uS[i]; if (S.w < 0.) continue; vec2 d = (vW.xz - S.xz) / vec2(max(uSz[i].x, 1.) * 0.5 + 8., max(uSz[i].y, 1.) * 0.5 + 8.);
          float r = length(d); float R = 1. + S.w * 0.55; float n = h(floor(vW.xz * 1.3));
          a = max(a, smoothstep(R, R * 0.6, r) * (0.55 + 0.45 * n) * (1. - smoothstep(4., 14., S.w)) * smoothstep(0., 0.2, S.w)); }
        if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.9, 0.92, 0.9), a * 0.8); }`,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1400, 300).rotateX(-Math.PI / 2).translate(0, 0.35, 0), ringM); ring.frustumCulled = false;
  const group = new THREE.Group(); group.add(pts, ring);
  return { group, U, max, pts };
}
