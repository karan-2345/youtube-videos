// scenes/3d/lib/khufu.js -- the Great Pyramid of Khufu cut in half like a museum model, at night under floodlights.
//
// World: metres, the pyramid's centre at the origin, +x east, +z south (north = -z), y up. The cut is the vertical
// north-south plane x = 0 through the passages (in reality they run ~7 m east of the centre line: simplified). The
// west half (x <= 0) is solid stone; the east half is a faint glass ghost. The rooms are recesses carved into the cut
// face, as deep as half their east-west width, after the published plans (Petrie; Lehner): the descending and
// ascending passages, the Queen's Chamber and its passage, the Grand Gallery, the antechamber, the King's Chamber and
// the five relieving chambers, the North Face Corridor (2023) and the Big Void (2017; its true shape is unknown, so it
// is drawn as a box the shape of the Grand Gallery).
import * as THREE from 'three';
import { NOISE, patch } from './common.js';

export const K = { B2: 115.18, H: 146.6, TOP: 138.5 };
export const halfAt = (y) => K.B2 * (1 - y / K.H);
const SL = 26.5 * Math.PI / 180, ca = Math.cos(SL), sa = Math.sin(SL);
const add = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s];
const dD = [ca, -sa], dA = [ca, sa];

// ---------------------------------------------------------------- the plan (z, y) of every space on the cut plane
const ENT = [-101.9, 16.3];                 // floor of the original entrance on the north face
export const G0 = [-41.6, 21.7];            // foot of the Grand Gallery (and start of the Queen's Chamber passage)
const J = add(G0, dA, -39.3);               // where the ascending passage leaves the descending one
export const GT = add(G0, dA, 46.7);        // top of the Grand Gallery
const para = (p0, dir, s0, s1, h) => { const a = add(p0, dir, s0), b = add(p0, dir, s1); return [a, b, [b[0], b[1] + h], [a[0], a[1] + h]]; };
const rect = (z0, z1, y0, y1) => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
const gable = (z0, z1, y0, yw, ya) => [[z0, y0], [z1, y0], [z1, yw], [(z0 + z1) / 2, ya], [z0, yw]];
const V0 = add(add(G0, dA, 8), [0, 1], 15.1);
export const VOID = { p0: V0, p1: add(V0, dA, 30), h: 8, len: 30 };

// name, polygon (convex, counter-clockwise in (z, y)), depth (half the east-west width), material, label
export const ROOMS = [
  { name: 'desc', poly: para(ENT, dD, -5, 38, 1.34), depth: 0.53, mat: 0 },
  { name: 'asc', poly: para(J, dA, 0, 39.3, 1.34), depth: 0.53, mat: 0 },
  { name: 'qcp', poly: rect(G0[0], -2.87, 21.7, 22.87), depth: 0.53, mat: 0 },
  { name: 'qc', poly: gable(-2.87, 2.87, 21.7, 26.39, 27.93), depth: 2.62, mat: 0 },
  { name: 'gallery', poly: para(G0, dA, 0, 46.7, 8.6), depth: 1.03, mat: 0 },
  { name: 'step', poly: rect(GT[0] - 0.4, 1.5, 42.54, 44.1), depth: 0.53, mat: 0 },
  { name: 'ante', poly: rect(1.5, 4.4, 42.8, 46.6), depth: 0.84, mat: 1 },
  { name: 'kcp', poly: rect(4.4, 7.0, 43.0, 44.1), depth: 0.53, mat: 1 },
  { name: 'kc', poly: rect(7.0, 12.23, 43.0, 48.97), depth: 5.23, mat: 1 },
  { name: 'r1', poly: rect(7.0, 12.23, 50.3, 51.3), depth: 5.23, mat: 1 },
  { name: 'r2', poly: rect(7.0, 12.23, 53.2, 54.1), depth: 5.23, mat: 1 },
  { name: 'r3', poly: rect(7.0, 12.23, 56.0, 56.9), depth: 5.23, mat: 1 },
  { name: 'r4', poly: rect(7.0, 12.23, 58.8, 59.7), depth: 5.23, mat: 1 },
  { name: 'r5', poly: gable(7.0, 12.23, 61.6, 62.6, 66.2), depth: 5.23, mat: 0 },
  { name: 'nfc', poly: [[-95.6, 21.0], [-86.6, 21.0], [-86.6, 23.1], [-95.6, 23.1]], depth: 1.05, mat: 0 },
  { name: 'void', poly: [V0, VOID.p1, [VOID.p1[0], VOID.p1[1] + 8], [V0[0], V0[1] + 8]], depth: 1.0, mat: 2 },
];
export const ROOM = Object.fromEntries(ROOMS.map((r, i) => [r.name, i]));
export const roomCentre = (name) => {
  const r = ROOMS[ROOM[name]]; let z = 0, y = 0;
  for (const p of r.poly) { z += p[0]; y += p[1]; }
  return new THREE.Vector3(-r.depth * 0.5, y / r.poly.length, z / r.poly.length);
};

function inPoly(poly, z, y) {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (z - a[0]) < 0) return false;
  }
  return true;
}
/** Which room a point is in (-1 for none). Rooms are symmetric about the cut for the muons' sake. */
export function roomAt(x, y, z, skipVoid = false) {
  for (let i = 0; i < ROOMS.length; i++) {
    const r = ROOMS[i];
    if (skipVoid && r.name === 'void') continue;
    if (Math.abs(x) <= r.depth && inPoly(r.poly, z, y)) return i;
  }
  return -1;
}
/** Is there stone (or bedrock) at this point? (noVoid: as if the void were not there: the "expected" stone) */
export function stoneAt(x, y, z, noVoid = false) {
  if (y < 0) return y > -60;
  if (y > K.TOP) return false;
  const h = halfAt(y);
  if (Math.abs(x) > h || Math.abs(z) > h) return false;
  return roomAt(x, y, z, noVoid) < 0;
}
export const insidePyr = (x, y, z) => y >= 0 && y <= K.TOP && Math.abs(x) <= halfAt(y) && Math.abs(z) <= halfAt(y);

// ---------------------------------------------------------------- materials
// shared uniforms: uXray (0..1, the X-ray look), uScan (the y of the X-ray sweep), uFlood (floodlight strength),
// uGlow[16] / uGlowCol[16] (light in each room), uVoid (how open/visible the void is), uT (time)
export function makeUniforms(P) {
  return {
    uXray: { value: 0 }, uScan: { value: 300 }, uFlood: { value: 1 }, uT: { value: 0 },
    uGlow: { value: new Array(16).fill(0.6) }, uGlowCol: { value: Array.from({ length: 16 }, () => new THREE.Color('#FFB46A')) },
    uVoid: { value: 1 }, uVoidLine: { value: 1 }, uVoidCol: { value: new THREE.Color(P.gold) }, uMoon: { value: new THREE.Color('#9DB4E0') },
    uFloodCol: { value: new THREE.Color('#FFC48A') }, uXrayCol: { value: new THREE.Color('#7FD8FF') },
  };
}

const STONE = `
  // limestone blocks on a plane: courses (variable heights) and blocks (variable lengths); returns colour, joint
  vec4 blocks(vec2 p, vec3 base, float course){
    float yy = p.y + 0.42 * course * sin(p.y / course * 0.93 + 1.7);
    float cy = yy / course; float row = floor(cy);
    float fy = fract(cy);
    float len = 1.3 + 1.4 * h21(vec2(row, 3.3));
    float sx = p.x / len + h21(vec2(row, 9.2)) * 7.;
    float cx = floor(sx), fx = fract(sx);
    vec2 cell = vec2(cx, row);
    float fw = fwidth(cy);
    float wy = fw * 1.5 + 0.02, wx = fwidth(sx) * 1.5 + 0.015;
    float jy = 1. - smoothstep(0., wy + 0.05, min(fy, 1. - fy));
    float jx = 1. - smoothstep(0., wx + 0.03, min(fx, 1. - fx));
    float joint = max(jy, jx) * smoothstep(0.45, 0.12, fw);       // joints fade out when blocks are a few pixels
    float n = vnoise(p * 1.7) * 0.6 + vnoise(p * 6.3) * 0.4;
    float patchv = vnoise(p * 0.07) * 0.6 + vnoise(p * 0.21) * 0.4;   // weathering, 5-20 m patches
    vec3 c = base * (0.84 + 0.22 * mix(0.5, h21(cell), smoothstep(0.6, 0.2, fw))) * (0.88 + 0.16 * n) * (0.82 + 0.3 * patchv);
    float sp = step(0.93, vnoise(p * 23.0 + cell * 3.1));
    c *= 1. - 0.15 * sp;
    c *= 1. - 0.32 * joint;
    return vec4(c, joint);
  }`;

const XRAY = `
  uniform float uXray, uScan, uFlood, uVoid, uVoidLine, uT; uniform vec3 uMoon, uFloodCol, uXrayCol, uVoidCol;
  float xrayAt(float y){ return uXray * smoothstep(uScan + 3., uScan - 3., y); }`;

/** The cut face: stone blocks with the rooms' outlines discarded (the recesses behind show through). */
function cutMaterial(P, U) {
  const polys = [], counts = [];
  for (const r of ROOMS) {
    const pts = r.poly.slice(0, 6);
    while (pts.length < 6) pts.push(pts[pts.length - 1]);
    for (const p of pts) polys.push(new THREE.Vector2(p[0], p[1]));
    counts.push(r.poly.length);
  }
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  return patch(m, {
    uniforms: Object.assign({}, U, { uPolys: { value: polys }, cLime: { value: new THREE.Color(P.lime_cut) } }),
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vW; uniform vec2 uPolys[${ROOMS.length * 6}]; uniform vec3 cLime; ${XRAY} ${STONE}
      float edgeDist(int k, vec2 p){
        float d = 1e5; bool inside = true;
        for (int i = 0; i < 6; i++){
          vec2 a = uPolys[k * 6 + i], b = uPolys[k * 6 + (i + 1 == 6 ? 0 : i + 1)];
          vec2 e = b - a; float l = length(e);
          if (l < 1e-4) continue;
          float c = (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / l;
          if (c < 0.) inside = false;
          vec2 q = p - a; float h = clamp(dot(q, e) / (l * l), 0., 1.);
          d = min(d, length(q - e * h));
        }
        return inside ? -d : d;
      }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vec2(vW.z, vW.y);
        float dmin = 1e5; int kmin = -1;
        for (int k = 0; k < ${ROOMS.length}; k++){
          float d = edgeDist(k, p);
          if (k == ${ROOM.void}) { if (uVoid < 0.5) continue; }
          if (d < dmin) { dmin = d; kmin = k; }
        }
        if (dmin < 0.) discard;
        vec4 b = blocks(p, cLime, 1.45);
        float ao = 1. - 0.55 * exp(-dmin / 0.35);
        diffuseColor.rgb *= b.rgb * ao;
        float vJoint = b.a; float vAo = ao; float vY = vW.y;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        // floodlights from the ground: warm, strongest low down; a thin warm rim around every opening (the room lights)
        totalEmissiveRadiance += diffuseColor.rgb * uFloodCol * uFlood * (0.03 + 0.2 * exp(-vY / 30.));
        totalEmissiveRadiance += diffuseColor.rgb * uMoon * 0.05;
        // the void's outline: amber, dashed (its real shape is unknown)
        { float dv = edgeDist(${ROOM.void}, p);
          vec2 e = uPolys[${ROOM.void} * 6 + 1] - uPolys[${ROOM.void} * 6];
          float along = dot(p, normalize(e)) + p.y * 0.3;
          float dash = smoothstep(0.35, 0.5, abs(fract(along / 2.2 - uT * 0.15) - 0.5) * 2.);
          float line = exp(-abs(dv) / 0.18) * mix(1., dash, 0.85);
          float haze = exp(-max(dv, 0.) / 3.5) * 0.35;
          totalEmissiveRadiance += uVoidCol * (line * 3.0 + haze) * uVoidLine; }`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        { float xr = xrayAt(vY);
          if (xr > 0.) {
            float rim = exp(-dmin / 0.6);
            vec3 xc = uXrayCol * (0.035 + 0.06 * (1. - vJoint) * vnoise(p * 0.3)) + uXrayCol * rim * 1.4;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, xc, xr);
          }
          // the sweep line itself
          gl_FragColor.rgb += uXrayCol * 3. * uXray * exp(-abs(vY - uScan) / 0.6) * step(uScan, 200.); }`,
    },
  });
}

/** The outer faces (stepped courses, no casing): a step-shaded plane. */
export function faceMaterial(P, U, { course = 1.02, tint = P.lime, casingTop = 0, ghost = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, transparent: ghost, depthWrite: !ghost, side: ghost ? THREE.DoubleSide : THREE.FrontSide });
  return patch(m, {
    uniforms: Object.assign({}, U, { cFace: { value: new THREE.Color(tint) }, uGhost: { value: ghost ? 0.06 : 1 } }),
    vHead: 'varying vec3 vW; varying vec3 vNw;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `varying vec3 vW; varying vec3 vNw; uniform vec3 cFace; uniform float uGhost; ${XRAY}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 nH = normalize(vec3(vNw.x, 0., vNw.z));
        float s = abs(nH.x) > abs(nH.z) ? vW.z : vW.x;
        float cy = vW.y / ${course.toFixed(3)}; float row = floor(cy); float f = fract(cy);
        float len = 1.4 + 1.2 * h21(vec2(row, 3.3));
        float sx = s / len + h21(vec2(row, 9.2)) * 7.; vec2 cell = vec2(floor(sx), row); float fx = fract(sx);
        float w = fwidth(cy) * 1.2 + 0.03;
        float riser = smoothstep(0.58 + w, 0.58 - w, f);                 // the vertical face of the step
        float edge = exp(-abs(f - 0.58) / (0.04 + w)) * 0.5 + (1. - smoothstep(0., w + 0.04, f)) * 0.6;
        float jx = (1. - smoothstep(0., fwidth(sx) * 1.5 + 0.03, min(fx, 1. - fx))) * riser;
        float broken = step(0.86, h21(cell + 0.37)) * 0.35;
        float n = vnoise(vW.xz * 0.9 + vW.y) * 0.5 + vnoise(vec2(s, vW.y) * 3.1) * 0.5;
        n = n * 0.7 + 0.3 * (vnoise(vec2(s, vW.y) * 0.06) * 0.6 + vnoise(vec2(s, vW.y) * 0.2) * 0.4);
        vec3 c = cFace * (0.8 + 0.28 * h21(cell)) * (0.85 + 0.22 * n) * (1. - broken);
        float isCase = ${casingTop > 0 ? `smoothstep(${(casingTop - 1).toFixed(1)}, ${(casingTop + 1).toFixed(1)}, vW.y)` : '0.'};
        c = mix(c * (1. - 0.45 * max(edge * (1. - riser * 0.5), jx)), cFace * 1.12 * (0.92 + 0.08 * n), isCase);
        diffuseColor.rgb *= c;
        float vRiser = riser * (1. - isCase); float vY = vW.y;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 nw = normalize(mix(vec3(0., 1., 0.), nH, vRiser));
          nw = normalize(mix(nw, vNw, 0.25));
          normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uFloodCol * uFlood * (0.04 + 0.2 * exp(-vY / 40.)) * (0.6 + 0.4 * vRiser);`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        { float xr = xrayAt(vY);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uXrayCol * 0.05, xr * 0.85); }
        if (uGhost < 0.99) {
          vec3 V = normalize(cameraPosition - vW);
          float fr = pow(1. - abs(dot(V, vNw)), 2.);
          gl_FragColor = vec4(uXrayCol * (0.3 + 0.7 * fr), uGhost * (0.15 + 0.85 * fr));
        }`,
    },
  });
}

/** The inside of every room: blocks on the walls (granite in the King's Chamber), lit by its own warm lamp. */
function roomMaterial(P, U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: THREE.FrontSide });
  return patch(m, {
    uniforms: Object.assign({}, U, { cLime: { value: new THREE.Color(P.lime) }, cGran: { value: new THREE.Color(P.granite) } }),
    vHead: 'attribute vec4 aRoom; varying vec4 vRoom; varying vec3 vW; varying vec3 vNw;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vRoom = aRoom; vNw = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `varying vec4 vRoom; varying vec3 vW; varying vec3 vNw; uniform vec3 cLime, cGran; uniform float uGlow[16]; uniform vec3 uGlowCol[16]; ${XRAY} ${STONE}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        int ri = int(vRoom.x + 0.5); float mat = vRoom.y;
        vec2 p = abs(vNw.x) > 0.7 ? vec2(vW.z, vW.y) : (abs(vNw.y) > 0.7 ? vec2(vW.z, vW.x) : vec2(vW.x, vW.y));
        vec4 b = blocks(p, mat > 0.5 && mat < 1.5 ? cGran : cLime, mat > 0.5 && mat < 1.5 ? 1.2 : 1.05);
        if (mat > 0.5 && mat < 1.5) { float g = vnoise(p * 38.); b.rgb *= 0.75 + 0.5 * step(0.35, g) - 0.45 * step(0.82, g); }
        if (mat > 1.5) b.rgb *= 0.08;
        vec3 vBase = b.rgb;
        // the room is a recess: the moon and the floodlights hardly reach inside
        float vBackK = clamp(-vW.x / max(vRoom.z, 0.3), 0., 1.);
        diffuseColor.rgb *= b.rgb * mix(0.55, 0.18, vBackK);
        float vMat = mat;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float g = 0.; vec3 gc = vec3(0.);
          for (int i = 0; i < 16; i++) if (i == ri) { g = uGlow[i]; gc = uGlowCol[i]; }
          float back = vBackK;
          // the lamp sits in the middle of the room: walls brightest half-way in, darker in the back corners
          float side = abs(vNw.x) > 0.7 ? 1. : 0.45 + 0.55 * smoothstep(0., 0.45, 1. - back);
          float fall = (0.45 + 0.55 * (1. - abs(back - 0.55) * 1.4)) * side;
          float floorGlow = vNw.y > 0.5 ? 1.35 : (vNw.y < -0.5 ? 0.7 : 1.);
          totalEmissiveRadiance += vBase * gc * g * fall * floorGlow * (vMat > 1.5 ? 0.0 : 1.0);
          if (vMat > 1.5) totalEmissiveRadiance += uVoidCol * g * 0.05 * (0.3 + 0.7 * back); }`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        { float xr = xrayAt(vW.y);
          vec3 xc = vMat > 1.5 ? uVoidCol * 1.6 : uXrayCol * 1.5;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, xc, xr); }`,
    },
  });
}

// ---------------------------------------------------------------- geometry
function prism(r, i) {
  // walls (one quad per polygon edge, from x = 0 back to x = -depth) and the back cap, all facing inward
  const pos = [], room = [];
  const d = r.depth, poly = r.poly, n = poly.length;
  let cz = 0, cy = 0; for (const p of poly) { cz += p[0]; cy += p[1]; } cz /= n; cy /= n;
  const push = (x, y, z) => { pos.push(x, y, z); room.push(i, r.mat, d, 0); };
  for (let k = 0; k < n; k++) {
    const a = poly[k], b = poly[(k + 1) % n];
    // inward = the polygon's interior side; CCW polygon: interior is to the left of a->b. Seen from inside the
    // wall must be front-facing: order (a,0) (b,0) (b,-d) / (a,0) (b,-d) (a,-d), flipped if needed below.
    push(0, a[1], a[0]); push(-d, b[1], b[0]); push(0, b[1], b[0]);
    push(0, a[1], a[0]); push(-d, a[1], a[0]); push(-d, b[1], b[0]);
  }
  const tris = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(p[0], p[1])), []);
  for (const t of tris) for (const k of [t[0], t[2], t[1]]) push(-d, poly[k][1], poly[k][0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRoom', new THREE.Float32BufferAttribute(room, 4));
  g.computeVertexNormals();
  // make every face point into the room (towards the centre line x = -d/2 at the polygon's centroid)
  const P3 = g.attributes.position, N3 = g.attributes.normal;
  for (let t = 0; t < P3.count; t += 3) {
    let mx = 0, my = 0, mz = 0;
    for (let k = 0; k < 3; k++) { mx += P3.getX(t + k); my += P3.getY(t + k); mz += P3.getZ(t + k); }
    mx /= 3; my /= 3; mz /= 3;
    const toC = new THREE.Vector3(-d * 0.5 - mx, cy - my, cz - mz);
    const nn = new THREE.Vector3(N3.getX(t), N3.getY(t), N3.getZ(t));
    if (nn.dot(toC) < 0) {
      // swap two vertices and flip the normals
      for (const arr of [P3, g.attributes.aRoom]) {
        const s = arr.itemSize, a1 = (t + 1) * s, a2 = (t + 2) * s;
        for (let c = 0; c < s; c++) { const tmp = arr.array[a1 + c]; arr.array[a1 + c] = arr.array[a2 + c]; arr.array[a2 + c] = tmp; }
      }
    }
  }
  g.computeVertexNormals();
  return g;
}

function tri(pos, a, b, c) { pos.push(...a, ...b, ...c); }

/** Build the cut pyramid. Returns { group, solid, ghost, cut, rooms, U }. */
export function buildKhufu(P) {
  const U = makeUniforms(P);
  const group = new THREE.Group();
  const B = K.B2, T = K.TOP, h = halfAt(T);
  // ---- the solid west half: north half-face, west face, south half-face, the top platform (west half)
  const pos = [];
  tri(pos, [-B, 0, -B], [0, 0, -B], [0, T, -h]); tri(pos, [-B, 0, -B], [0, T, -h], [-h, T, -h]);          // north
  tri(pos, [-B, 0, B], [-B, 0, -B], [-h, T, -h]); tri(pos, [-B, 0, B], [-h, T, -h], [-h, T, h]);           // west
  tri(pos, [0, 0, B], [-B, 0, B], [-h, T, h]); tri(pos, [0, 0, B], [-h, T, h], [0, T, h]);                 // south
  tri(pos, [0, T, -h], [0, T, h], [-h, T, h]); tri(pos, [0, T, -h], [-h, T, h], [-h, T, -h]);              // top
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.computeVertexNormals();
  const solid = new THREE.Mesh(sg, faceMaterial(P, U));
  group.add(solid);
  // ---- the ghost east half
  const gp = [];
  tri(gp, [0, 0, -B], [B, 0, -B], [h, T, -h]); tri(gp, [0, 0, -B], [h, T, -h], [0, T, -h]);
  tri(gp, [B, 0, -B], [B, 0, B], [h, T, h]); tri(gp, [B, 0, -B], [h, T, h], [h, T, -h]);
  tri(gp, [B, 0, B], [0, 0, B], [0, T, h]); tri(gp, [B, 0, B], [0, T, h], [h, T, h]);
  tri(gp, [0, T, h], [0, T, -h], [h, T, -h]); tri(gp, [0, T, h], [h, T, -h], [h, T, h]);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.computeVertexNormals();
  const ghostMat = faceMaterial(P, U, { ghost: true });
  const ghost = new THREE.Mesh(gg, ghostMat); ghost.renderOrder = 2;
  group.add(ghost);
  // ---- the cut face (x = 0, facing +x), a trapezoid
  const cp = [];
  tri(cp, [0, 0, B], [0, 0, -B], [0, T, -h]); tri(cp, [0, 0, B], [0, T, -h], [0, T, h]);
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.computeVertexNormals();
  const cut = new THREE.Mesh(cg, cutMaterial(P, U));
  group.add(cut);
  // ---- the rooms
  const rm = roomMaterial(P, U);
  const rooms = ROOMS.map((r, i) => { const m = new THREE.Mesh(prism(r, i), rm); m.name = r.name; group.add(m); return m; });
  return { group, solid, ghost, ghostMat, cut, rooms, U };
}

// ---------------------------------------------------------------- the other two pyramids and the night sky, ground
export function buildPyramidSolid(P, U, { base, height, top, casing = 0, tint }) {
  const B = base / 2, ha = (y) => B * (1 - y / height), T = top, h = ha(T);
  const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const pos = [];
  for (let s = 0; s < 4; s++) {
    const [ax, az] = c[s], [bx, bz] = c[(s + 1) % 4];
    tri(pos, [ax * B, 0, az * B], [bx * B, 0, bz * B], [bx * h, T, bz * h]);
    tri(pos, [ax * B, 0, az * B], [bx * h, T, bz * h], [ax * h, T, az * h]);
  }
  tri(pos, [h, T, h], [h, T, -h], [-h, T, -h]); tri(pos, [h, T, h], [-h, T, -h], [-h, T, h]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  // three's winding: make the faces point outward
  const P3 = g.attributes.position;
  for (let t = 0; t < P3.count; t += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(P3, t), b = new THREE.Vector3().fromBufferAttribute(P3, t + 1), cc = new THREE.Vector3().fromBufferAttribute(P3, t + 2);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(cc, a));
    const m = a.clone().add(b).add(cc).multiplyScalar(1 / 3);
    if (n.dot(m.setY(m.y - height * 0.3)) < 0) { P3.setXYZ(t + 1, cc.x, cc.y, cc.z); P3.setXYZ(t + 2, b.x, b.y, b.z); }
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, faceMaterial(P, U, { tint: tint || P.lime, casingTop: casing }));
}

export function fixWinding(mesh, centre = new THREE.Vector3(0, 40, 0)) {
  const g = mesh.geometry, P3 = g.attributes.position;
  for (let t = 0; t < P3.count; t += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(P3, t), b = new THREE.Vector3().fromBufferAttribute(P3, t + 1), c = new THREE.Vector3().fromBufferAttribute(P3, t + 2);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const m = a.clone().add(b).add(c).multiplyScalar(1 / 3).sub(centre);
    if (n.dot(m) < 0) { P3.setXYZ(t + 1, c.x, c.y, c.z); P3.setXYZ(t + 2, b.x, b.y, b.z); }
  }
  g.computeVertexNormals();
}
