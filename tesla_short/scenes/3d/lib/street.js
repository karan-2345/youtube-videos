// scenes/3d/lib/street.js -- East Houston Street at night, 1898 (a reconstruction, not a survey): Belgian-block
// paving with horse-car rails, flagstone sidewalks and granite kerbs, rows of brick tenements five and six storeys
// high with black iron fire escapes, sash windows lit by lamps, shop fronts with painted signs, cornices, wooden
// water tanks on the roofs; Tesla's seven-storey loft building, its top floors glowing blue-white; gas lamps;
// telegraph poles and sagging wires.
// The quake: every building sways in its vertex shader (a travelling wave out from the lab, or each building at
// its own rhythm for the explainer), windows near the lab break (jagged holes), and more windows light up as
// people wake. Everything that belongs to a building shares one GLSL sway function, so walls, windows, fire
// escapes and tanks move together.
//   buildStreet() -> { group, U, set(o), lab: {x0,x1,z,h,door}, BLD, swayAt(x, y, z, out) }
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { mergeGeo } from './oscillator.js';

export const ST = { z: 9.0, walk: 3.2 };               // facades at |z| = 9; sidewalk 3.2 m; roadway |z| < 5.8
const SH = 3.3, SH0 = 4.0;                              // storey heights (ground floor taller)
const LABB = { x0: -2, x1: 12, side: -1, st: 7, sh: 3.6, kind: 'loft' };

// x0, x1, side (-1 north: facade at z=-9 facing +z; +1 south), storeys
const ROWS = [
  [-58, -48, -1, 5], [-48, -38, -1, 6], [-38, -28, -1, 5], [-28, -20, -1, 6], [-12, -2, -1, 6], null, [12, 20, -1, 5], [20, 30, -1, 6], [30, 40, -1, 5], [40, 52, -1, 6],
  [-58, -46, 1, 6], [-46, -36, 1, 5], [-36, -26, 1, 6], [-26, -20, 1, 5], [-12, -4, 1, 5], [-4, 6, 1, 6], [6, 16, 1, 5], [16, 26, 1, 6], [26, 36, 1, 5], [36, 50, 1, 6],
];
export const BLD = ROWS.map((r) => (r ? { x0: r[0], x1: r[1], side: r[2], st: r[3], sh: SH, kind: 'tenement' } : LABB));
for (const b of BLD) { b.h = SH0 + (b.st - 1) * b.sh; b.depth = 14; b.cx = (b.x0 + b.x1) / 2; b.cz = b.side * (ST.z + b.depth / 2); }
export const LAB = { x0: LABB.x0, x1: LABB.x1, h: LABB.h, z: -ST.z, door: new THREE.Vector3(3.0, 0, -ST.z + 0.1) };

export const QUAKE_GLSL = `
  uniform float uQ, uQT, uQF, uQMode, uQR; uniform vec3 uQC; uniform vec4 uBld[${BLD.length}]; uniform vec4 uBld2[${BLD.length}];
  // sway of a point that belongs to a building (the one whose footprint holds it); 0 outside every building
  vec3 quakeOff(vec3 w){
    for (int i = 0; i < ${BLD.length}; i++) {
      vec4 b = uBld[i];
      if (w.x > b.x - 0.6 && w.x < b.y + 0.6 && w.z * b.z > ${(ST.z - 0.8).toFixed(2)} && abs(w.z) < ${(ST.z + 15).toFixed(1)}) {
        vec4 b2 = uBld2[i];
        float k = clamp(w.y / b.w, 0., 1.3); k = k * k * (1.8 - 0.8 * k);
        float d = distance(vec2(b2.x, b2.y), uQC.xz);
        float amp = uQ * exp(-d / uQR) * (0.75 + 0.5 * b2.z);
        float f = mix(uQF, 0.55 * 18. / b.w + 0.15 * b2.z, uQMode);
        float ph = 6.2832 * f * uQT - d * 0.09 * (1. - uQMode) + b2.z * 6.2832 * uQMode;
        float s = sin(ph) + 0.25 * sin(ph * 2.03 + b2.z * 9.) * (1. - uQMode);
        return vec3(s * 0.8, 0., s * 0.6 * -sign(b.z)) * amp * k;
      }
    }
    return vec3(0.);
  }`;

function quakeUniforms() {
  return {
    uQ: { value: 0 }, uQT: { value: 0 }, uQF: { value: 1.2 }, uQMode: { value: 0 }, uQR: { value: 25 }, uQC: { value: new THREE.Vector3((LAB.x0 + LAB.x1) / 2, 0, -16) },
    uBld: { value: BLD.map((b) => new THREE.Vector4(b.x0, b.x1, b.side, b.h)) },
    uBld2: { value: BLD.map((b, i) => new THREE.Vector4(b.cx, b.cz, ((i * 0.618) % 1), 0)) },
  };
}

/** patch a material so its vertices sway with the building they belong to */
export function quakeMat(mat, U, extra = {}) {
  const proj = `
    #ifdef USE_INSTANCING
      vec4 qw = modelMatrix * instanceMatrix * vec4(transformed, 1.);
    #else
      vec4 qw = modelMatrix * vec4(transformed, 1.);
    #endif
    vQW = qw.xyz;
    qw.xyz += quakeOff(qw.xyz);
    vec4 mvPosition = viewMatrix * qw;
    gl_Position = projectionMatrix * mvPosition;`;
  return patch(mat, {
    uniforms: { ...U, ...(extra.uniforms || {}) },
    vHead: QUAKE_GLSL + ' varying vec3 vQW;' + (extra.vHead || ''),
    vert: { '#include <project_vertex>': proj, ...(extra.vert || {}) },
    fHead: 'varying vec3 vQW;' + (extra.fHead || ''),
    frag: extra.frag || {},
  });
}

export function buildStreet() {
  const group = new THREE.Group();
  const U = { ...quakeUniforms(), uT: { value: 0 }, uWake: { value: 0 }, uBreakT: { value: 1e4 }, uLabGlow: { value: 1 } };
  const R = mulberry(19);

  // ================================================================ ground: Belgian blocks, rails, flagstones, kerbs
  const groundMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), {
    vHead: 'varying vec3 vW;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vW; float gWet = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vW.xz; vec3 col; float z = abs(p.y);
      if (z < 5.8 || (p.x > -20. && p.x < -12.)) {
        // granite setts: each course its own height, each block its own length, worn domes, dirt in the joints
        float row = floor(p.y / 0.15); float rh = fract(sin(row * 91.7) * 4375.85);
        vec2 sz = vec2(0.22 + 0.12 * rh, 0.15); vec2 q = vec2(p.x + rh * 3.7, p.y);
        vec2 cell = floor(q / sz); vec2 f = fract(q / sz) - 0.5;
        float hb = fract(sin(dot(cell + row * 0.37, vec2(12.9898, 78.233))) * 43758.5453);
        float hc = fract(hb * 31.7);
        f.x += (hc - 0.5) * 0.08;
        vec2 e = (0.5 - abs(f)) * sz;
        float j = smoothstep(0.006, 0.018, min(e.x, e.y) + 0.004 * (vnoise(p * 40.) - 0.5));
        vec3 granite = mix(vec3(0.13, 0.13, 0.135), vec3(0.27, 0.26, 0.25), hb);
        granite = mix(granite, granite * vec3(1.12, 1.0, 0.86), step(0.7, hc));        // the odd brownish block
        granite *= 0.82 + 0.3 * vnoise(p * 23.) * vnoise(p * 7. + 3.);                  // speckled stone
        float dome = j * (1. - 0.9 * dot(f, f));
        col = mix(vec3(0.045, 0.04, 0.035), granite * (0.55 + 0.45 * dome), j);
        float puddle = smoothstep(0.58, 0.72, fbm(p * 0.22 + 2.));
        gWet = (1. - j) * 0.25 + 0.15 * hc + 0.6 * puddle;
        col *= 1. - 0.35 * puddle;
        // horse-car rails
        for (int k = 0; k < 4; k++) { float rz = (k < 2 ? -1.6 : 1.6) + (mod(float(k), 2.) == 0. ? -0.72 : 0.72);
          float d = abs(p.y - rz); col = mix(col, vec3(0.42, 0.41, 0.4), smoothstep(0.035, 0.022, d)); }
        // horse droppings and straw, the odd puddle
        col = mix(col, vec3(0.2, 0.16, 0.08), smoothstep(0.78, 0.82, vnoise(p * 1.7)) * 0.6);
      } else {
        vec2 sz = vec2(1.2, 0.9); vec2 f = fract(p / sz) - 0.5; vec2 e = (0.5 - abs(f)) * sz; float hb = fract(sin(dot(floor(p / sz), vec2(41.3, 17.7))) * 43758.5453);
        col = mix(vec3(0.24, 0.24, 0.25), vec3(0.36, 0.35, 0.34), hb) * (0.75 + 0.35 * fbm(p * 2.));
        col *= mix(0.4, 1.0, smoothstep(0.006, 0.016, min(e.x, e.y)));
        float kerb = smoothstep(0.22, 0.16, abs(z - 5.95));
        col = mix(col, vec3(0.4, 0.4, 0.39) * (0.8 + 0.3 * vnoise(p * 9.)), kerb);
        gWet = 0.15;
      }
      diffuseColor.rgb = col;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = 0.85 - gWet * 0.55;' },
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 160).rotateX(-Math.PI / 2), groundMat); ground.receiveShadow = true; group.add(ground);
  const kerbMat = new THREE.MeshStandardMaterial({ color: '#6E6C68', roughness: 0.8 });
  for (const zs of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(240, 0.16, 0.3), kerbMat); k.position.set(0, 0.08, zs * 5.95); k.receiveShadow = true; group.add(k);
    const walk = new THREE.Mesh(new THREE.BoxGeometry(240, 0.16, ST.walk).translate(0, 0.0, 0), groundMat); walk.position.set(0, 0.0, zs * (5.8 + ST.walk / 2)); walk.receiveShadow = true; void walk; }

  // ================================================================ buildings: brick walls (merged), stone trim, roofs
  const brickMat = quakeMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }), U, {
    vHead: 'attribute vec3 aB; varying vec3 vB; varying vec3 vNW;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vB = aB; vNW = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vB; varying vec3 vNW;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 n = normalize(vNW); float al = abs(n.x) > 0.5 ? vQW.z : vQW.x; vec2 p = vec2(al, vQW.y); vec3 col;
      if (n.y > 0.7) { col = vec3(0.07, 0.068, 0.066) * (0.8 + 0.4 * vnoise(vQW.xz * 3.)); }
      else {
        vec2 sz = vec2(0.205, 0.068); float row = floor(p.y / sz.y); float px = p.x + mod(row, 2.) * 0.1025;
        vec2 f = fract(vec2(px, p.y) / sz) - 0.5; vec2 e = (0.5 - abs(f)) * sz;
        float h = fract(sin(dot(floor(vec2(px, p.y) / sz), vec2(12.9898, 78.233)) + vB.y) * 43758.5453);
        float mortar = smoothstep(0.004, 0.008, min(e.x, e.y));
        vec3 tA = vB.z > 0.5 ? mix(vec3(0.46, 0.38, 0.28), vec3(0.52, 0.44, 0.34), vB.x) : mix(vec3(0.34, 0.12, 0.075), vec3(0.28, 0.15, 0.1), vB.x);
        vec3 brick = tA * (0.72 + 0.45 * h) * (0.85 + 0.25 * vnoise(p * vec2(2., 3.)));
        col = mix(vec3(0.42, 0.4, 0.37) * 0.6, brick, mortar);
        col *= 0.7 + 0.3 * smoothstep(0., 3., vQW.y);
        col *= 1. - 0.3 * smoothstep(0.5, 0.85, vnoise(vec2(al * 1.5, vQW.y * 0.07)));      // soot streaks
        // painted wall signs on some side walls
      }
      diffuseColor.rgb = col;` },
  });
  const trimMat = quakeMat(new THREE.MeshStandardMaterial({ color: '#7E776C', roughness: 0.75 }), U);
  const darkMat = quakeMat(new THREE.MeshStandardMaterial({ color: '#1C1A19', roughness: 0.6, metalness: 0.4 }), U);
  const walls = [], trims = [], darks = [];
  const winSpots = [];                 // [x, y, z, rotY, kind, light, isLab, storey]
  const signs = [];
  const SIGNS = ['GROCER', 'J. KLEIN & SONS', 'BAKERY', 'HARDWARE', 'TAILOR', 'COAL & ICE', 'BOOTS & SHOES', 'MEATS', 'DRUGS', 'SALOON', 'FRUIT', 'CIGARS'];
  function box(list, x0, x1, y0, y1, z0, z1, attr) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (attr) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(attr, i * 3); g.setAttribute('aB', new THREE.BufferAttribute(a, 3)); }
    list.push(g);
    return g;
  }
  const escapes = [];                  // fire escape balconies: [x, y, zFace, side, width]
  const tanks = [];
  let si = 0;
  BLD.forEach((B, bi) => {
    const isLab = B.kind === 'loft';
    const fz = B.side * ST.z, bz = B.side * (ST.z + B.depth);
    const z0 = Math.min(fz, bz), z1 = Math.max(fz, bz);
    box(walls, B.x0, B.x1, 0, B.h, z0, z1, [(bi * 0.37) % 1, bi * 1.7, isLab ? 1 : 0]);
    const out = -B.side;                // the facade faces the street: +z for the north row
    // cornice, parapet, a stone band at each floor for the loft
    box(trims, B.x0 - 0.05, B.x1 + 0.05, B.h - 0.55, B.h - 0.1, fz - 0.0 + (out > 0 ? 0 : -0.5), fz + (out > 0 ? 0.5 : 0));
    box(trims, B.x0 - 0.05, B.x1 + 0.05, B.h - 0.12, B.h + 0.05, fz + (out > 0 ? 0 : -0.7), fz + (out > 0 ? 0.7 : 0));
    for (let k = 0; k < Math.floor((B.x1 - B.x0) / 0.8); k++) box(trims, B.x0 + 0.3 + k * 0.8, B.x0 + 0.45 + k * 0.8, B.h - 0.85, B.h - 0.55, fz + (out > 0 ? 0 : -0.3), fz + (out > 0 ? 0.3 : 0));
    box(trims, B.x0, B.x1, SH0 - 0.25, SH0, fz + (out > 0 ? 0 : -0.25), fz + (out > 0 ? 0.25 : 0));    // shop cornice
    if (isLab) for (let s = 1; s < B.st; s++) box(trims, B.x0, B.x1, SH0 + (s - 1) * B.sh - 0.12, SH0 + (s - 1) * B.sh + 0.05, fz + (out > 0 ? 0 : -0.12), fz + (out > 0 ? 0.12 : 0));
    // chimneys
    for (let k = 0; k < 2; k++) { const cx = B.x0 + 1 + R() * (B.x1 - B.x0 - 2), cz = B.side * (ST.z + 3 + R() * 8); box(walls, cx - 0.35, cx + 0.35, B.h, B.h + 1.3 + R(), cz - 0.5, cz + 0.5, [(bi * 0.37) % 1, bi * 1.7 + 5, isLab ? 1 : 0]); }
    // windows
    const bayW = isLab ? 2.0 : 1.8;
    const bays = Math.max(2, Math.floor((B.x1 - B.x0) / bayW));
    const bw = (B.x1 - B.x0) / bays;
    for (let s = 0; s < B.st; s++) for (let b = 0; b < bays; b++) {
      const x = B.x0 + bw * (b + 0.5);
      const ry = out > 0 ? 0 : Math.PI;
      if (s === 0) {
        if (b === (isLab ? 2 : 0)) { winSpots.push([x, 1.25, fz + out * 0.02, ry, 2, R(), isLab, 0]); continue; }
        winSpots.push([x, 1.7, fz + out * 0.02, ry, 1, R(), isLab, 0]); continue;
      }
      const y = SH0 + (s - 1) * B.sh + (isLab ? 1.85 : 1.6);
      winSpots.push([x, y, fz + out * 0.02, ry, isLab ? 3 : 0, R(), isLab, s]);
    }
    if (!isLab && B.x1 - B.x0 > 6) signs.push({ x: B.cx, y: SH0 - 0.65, z: fz + out * 0.09, ry: out > 0 ? 0 : Math.PI, w: Math.min(6.5, B.x1 - B.x0 - 1.5), text: SIGNS[si++ % SIGNS.length] });
    if (!isLab) for (let s = 1; s < B.st; s++) escapes.push([B.x0 + bw * 1.5, SH0 + (s - 1) * SH + 0.15, fz, out, bw * 2.1]);
    if (bi % 3 !== 1 || isLab) tanks.push([B.x0 + 2.2 + R() * (B.x1 - B.x0 - 4.4), B.h, B.side * (ST.z + 6 + R() * 4), isLab ? 1.4 : 1 + R() * 0.3]);
  });
  const wallMesh = new THREE.Mesh(mergeB(walls), brickMat); wallMesh.castShadow = true; wallMesh.receiveShadow = true; group.add(wallMesh);
  const trimMesh = new THREE.Mesh(mergeGeo(trims), trimMat); trimMesh.castShadow = true; trimMesh.receiveShadow = true; group.add(trimMesh);

  // ================================================================ windows (instanced): frames + glass that lights, wakes and breaks
  const frameMat = quakeMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, vertexColors: true }), U);
  const glassMat = quakeMat(new THREE.MeshPhysicalMaterial({ color: '#0B0E13', roughness: 0.06, metalness: 0.0, clearcoat: 1, envMapIntensity: 1.2 }), U, {
    vHead: 'attribute vec4 aWin; varying vec4 vWin; varying vec2 vU;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vWin = aWin; vU = uv;' },
    fHead: 'uniform float uT, uWake, uBreakT, uLabGlow; varying vec4 vWin; varying vec2 vU; float gLit = 0., gHole = 0., gEdge = 0., gCrack = 0.;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        // broken panes: a jagged hole grows from a point once this window's break time has passed
        { float bt = uBreakT + vWin.z * 2.6; if (vWin.z < 0.9 && uT > bt) {
            vec2 q = vU - vec2(0.3 + 0.4 * fract(vWin.x * 17.), 0.35 + 0.3 * fract(vWin.x * 29.));
            float a = atan(q.y, q.x), r = length(q);
            float jag = 0.3 + 0.07 * sin(a * 5. + vWin.x * 40.) + 0.05 * sin(a * 9. + vWin.x * 9.) + 0.035 * sin(a * 17. + vWin.x * 23.) + 0.03 * sin(a * 3. + vWin.x * 61.);
            float R0 = jag * min(1., (uT - bt) * 6.);
            gHole = step(r, R0);
            gEdge = 1. - smoothstep(0.0, 0.018, abs(r - R0));
            gCrack = (1. - smoothstep(0.003, 0.009, abs(fract(a * 7. / 6.2832 + vWin.x * 3.) - 0.5) * r)) * step(R0, r) * (1. - smoothstep(R0, R0 * 2.2, r));
          } }`,
      '#include <color_fragment>': `#include <color_fragment>
        float cur = step(0.5, fract(vWin.x * 7.3)) * smoothstep(0.32, 0.28, abs(vU.x - 0.5) - 0.12 * fract(vWin.x * 3.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.13) * (0.6 + 0.4 * fract(vWin.x * 11.)), cur * 0.6);
        diffuseColor.rgb *= 1. - gHole;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 1., gHole);',
      '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\n material.clearcoat *= 1. - gHole;',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float wakeT = fract(vWin.x * 5.7);
        float lit = step(wakeT, 0.22 + 0.6 * uWake);
        float flick = 0.85 + 0.15 * sin(uT * 3. + vWin.x * 50.);
        vec3 lamp = vec3(1.0, 0.55, 0.22) * 2.2 * lit * flick * (0.55 + 0.45 * vU.y) * (1. - 0.5 * cur);
        // the lab's top floors: Tesla's tubes, a cold violet-white that flickers with the machine
        if (vWin.y > 0.5) { lamp = vec3(0.65, 0.72, 1.0) * uLabGlow * (2.6 + 0.8 * sin(uT * 17. + vWin.x * 9.) * sin(uT * 7.)) * (0.7 + 0.3 * vU.y); }
        // through a broken pane: the room itself, deeper and redder; bright edges and cracks catch the light
        lamp *= mix(1., 0.6, gHole);
        totalEmissiveRadiance += lamp + (gEdge * 1.6 + gCrack * 0.9) * vec3(1.0, 0.92, 0.8) * (0.4 + lit);`,
    },
  });
  const winParts = (w, h, shop, arch) => {
    const P = [];
    const f = 0.08;
    const frame = (gw, gh) => { for (const [a, b, cx, cy] of [[gw + f, f, 0, gh / 2], [gw + f, f, 0, -gh / 2], [f, gh, -gw / 2, 0], [f, gh, gw / 2, 0]]) { const g = new THREE.BoxGeometry(a, b, 0.09); g.translate(cx, cy, 0.03); P.push([g, '#D8CFC0']); } };
    frame(w, h);
    if (!shop) {
      const m = new THREE.BoxGeometry(w, 0.05, 0.07); m.translate(0, 0.02, 0.05); P.push([m, '#D8CFC0']);
      const v = new THREE.BoxGeometry(0.035, h, 0.05); v.translate(0, 0, 0.04); P.push([v, '#D8CFC0']);
      const lint = new THREE.BoxGeometry(w + 0.4, arch ? 0.32 : 0.22, 0.14); lint.translate(0, h / 2 + 0.16, 0.05); P.push([lint, '#9C9384']);
      if (arch) { const ks = new THREE.BoxGeometry(0.2, 0.36, 0.17); ks.translate(0, h / 2 + 0.2, 0.06); P.push([ks, '#B5AC9C']); }
      const sill = new THREE.BoxGeometry(w + 0.3, 0.08, 0.22); sill.translate(0, -h / 2 - 0.06, 0.09); P.push([sill, '#9C9384']);
    } else {
      for (let k = 1; k < 3; k++) { const v = new THREE.BoxGeometry(0.06, h, 0.06); v.translate(-w / 2 + k * w / 3, 0, 0.05); P.push([v, '#2A1E18']); }
      const kick = new THREE.BoxGeometry(w + 0.1, 0.55, 0.12); kick.translate(0, -h / 2 - 0.27, 0.04); P.push([kick, '#2A1E18']);
    }
    return mergeColored(P);
  };
  const KIND = [[0.95, 1.65, false, false], [2.6, 2.3, true, false], [1.1, 2.4, true, false], [1.3, 2.3, false, true]];
  const winMeshes = [];
  KIND.forEach(([w, hh, shop, arch], kd) => {
    const list = winSpots.filter((s) => s[4] === kd);
    if (!list.length) return;
    const m = new THREE.InstancedMesh(winParts(w, hh, shop, arch), frameMat, list.length);
    const gg = new THREE.PlaneGeometry(1, 1);
    const aW = new Float32Array(list.length * 4);
    const gl = new THREE.InstancedMesh(gg, glassMat, list.length);
    const M = new THREE.Matrix4(), Qt = new THREE.Quaternion();
    list.forEach((s, i) => {
      Qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s[3]);
      M.compose(new THREE.Vector3(s[0], s[1], s[2]), Qt, new THREE.Vector3(1, 1, 1)); m.setMatrixAt(i, M);
      const off = new THREE.Vector3(0, 0, 0.006).applyQuaternion(Qt);     // the glass just proud of the wall (the walls are solid)
      M.compose(new THREE.Vector3(s[0], s[1], s[2]).add(off), Qt, new THREE.Vector3(w, hh, 1)); gl.setMatrixAt(i, M);
      // break order: windows of the lab and its neighbours, the nearest first (z: 0..0.9 breaks, 1 never)
      const dx = s[0] - (LAB.x0 + LAB.x1) / 2, dist = Math.abs(dx) + (s[2] > 0 ? 10 : 0);
      const brk = kd !== 2 && dist < 26 && R() < 0.55 ? Math.min(0.89, dist / 30 + R() * 0.25) : 1;
      aW[i * 4] = s[5]; aW[i * 4 + 1] = s[6] && s[7] >= 5 ? 1 : 0; aW[i * 4 + 2] = brk; aW[i * 4 + 3] = s[7];
    });
    gg.setAttribute('aWin', new THREE.InstancedBufferAttribute(aW, 4));
    m.castShadow = true; m.receiveShadow = true; gl.receiveShadow = true;
    group.add(m, gl); winMeshes.push(m, gl);
  });
  // the broken windows' positions (for the falling glass)
  const breakWins = [];
  for (const s of winSpots) if (s[4] !== 2) { const dx = s[0] - (LAB.x0 + LAB.x1) / 2; if (Math.abs(dx) < 22 && s[1] > 3) breakWins.push(s); }

  // ================================================================ fire escapes (instanced iron balconies and ladders)
  const feParts = [];
  {
    const w = 1, d = 1.0;
    feParts.push(new THREE.BoxGeometry(w, 0.04, d).translate(0, 0, d / 2));                                   // the grating
    for (const sx of [-0.5, 0.5]) feParts.push(new THREE.BoxGeometry(0.03, 0.95, 0.03).translate(sx * w, 0.47, d));
    feParts.push(new THREE.BoxGeometry(w, 0.035, 0.035).translate(0, 0.95, d));                                // top rail
    feParts.push(new THREE.BoxGeometry(w, 0.025, 0.025).translate(0, 0.45, d));
    for (const sx of [-0.5, 0.5]) feParts.push(new THREE.BoxGeometry(0.03, 0.95, d).translate(sx * w, 0.47, d / 2).scale(1, 1, 1));
    for (let k = 0; k < 14; k++) feParts.push(new THREE.BoxGeometry(0.012, 0.92, 0.012).translate(-0.5 * w + (k + 0.5) / 14 * w, 0.47, d));
    for (const sx of [-0.5, 0.5]) { const br = new THREE.BoxGeometry(0.03, 0.03, 1.0); br.rotateX(-0.75); br.translate(sx * w * 0.9, -0.35, 0.35); feParts.push(br); }
  }
  const feGeo = mergeGeo(feParts.filter((g, i) => i !== 5 && i !== 6));
  const ladder = mergeGeo([new THREE.BoxGeometry(0.03, 3.6, 0.03).translate(-0.22, 0, 0), new THREE.BoxGeometry(0.03, 3.6, 0.03).translate(0.22, 0, 0), ...Array.from({ length: 12 }, (_, k) => new THREE.BoxGeometry(0.44, 0.02, 0.02).translate(0, -1.7 + k * 0.3, 0))]);
  const feMesh = new THREE.InstancedMesh(feGeo, darkMat, escapes.length);
  const ldMesh = new THREE.InstancedMesh(ladder, darkMat, escapes.length);
  {
    const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), E = new THREE.Euler();
    escapes.forEach(([x, y, fz, out, w], i) => {
      Qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), out > 0 ? 0 : Math.PI);
      M.compose(new THREE.Vector3(x, y, fz), Qt, new THREE.Vector3(w, 1, 1)); feMesh.setMatrixAt(i, M);
      E.set(0.0, out > 0 ? 0 : Math.PI, out > 0 ? 0.42 : -0.42); Qt.setFromEuler(E);
      M.compose(new THREE.Vector3(x + w * 0.25, y + 1.6, fz + out * 0.75), Qt, new THREE.Vector3(1, 0.95, 1)); ldMesh.setMatrixAt(i, M);
    });
  }
  feMesh.castShadow = true; ldMesh.castShadow = true; group.add(feMesh, ldMesh);

  // ================================================================ wooden water tanks on the roofs
  const woodTankMat = quakeMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), U, {
    vHead: 'varying vec3 vOPt;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOPt = position;' },
    fHead: 'varying vec3 vOPt;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float a = atan(vOPt.z, vOPt.x); float stave = fract(a * 7.); float hb = fract(sin(floor(a * 7.) * 13.1) * 4375.5);
      vec3 c = mix(vec3(0.22, 0.15, 0.1), vec3(0.32, 0.22, 0.14), hb) * (0.6 + 0.4 * smoothstep(0., 0.08, stave) * smoothstep(1., 0.92, stave));
      float band = smoothstep(0.03, 0.0, abs(fract(vOPt.y * 1.6) - 0.5) - 0.0);
      c = mix(c, vec3(0.08, 0.07, 0.07), smoothstep(0.96, 1.0, 1. - abs(fract(vOPt.y * 1.4) - 0.5) * 2.) );
      diffuseColor.rgb = c * (0.9 + 0.0 * band);` },
  });
  const tankGeo = mergeGeo([new THREE.CylinderGeometry(1.4, 1.5, 2.8, 28).translate(0, 3.2, 0), new THREE.ConeGeometry(1.6, 1.1, 28).translate(0, 5.15, 0)]);
  const legGeo = mergeGeo([...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.BoxGeometry(0.14, 1.8, 0.14).translate(a * 1.0, 0.9, b * 1.0)), new THREE.BoxGeometry(2.3, 0.12, 2.3).translate(0, 1.8, 0)]);
  const tankMesh = new THREE.InstancedMesh(tankGeo, woodTankMat, tanks.length), legMesh = new THREE.InstancedMesh(legGeo, darkMat, tanks.length);
  tanks.forEach(([x, y, z, s], i) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); tankMesh.setMatrixAt(i, M); legMesh.setMatrixAt(i, M); });
  tankMesh.castShadow = true; legMesh.castShadow = true; group.add(tankMesh, legMesh);

  // ================================================================ signs (painted boards over the shops)
  {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64 * SIGNS.length;
    const c = cv.getContext('2d');
    SIGNS.forEach((t, i) => {
      c.fillStyle = ['#23332A', '#3A221E', '#1C2636', '#3A2E1E'][i % 4]; c.fillRect(0, i * 64, 1024, 64);
      c.strokeStyle = '#B8924E'; c.lineWidth = 4; c.strokeRect(6, i * 64 + 6, 1012, 52);
      c.fillStyle = '#E6D2A0'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 512, i * 64 + 34);
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sm = quakeMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), U);
    const geos = [];
    for (const s of signs) {
      const g = new THREE.BoxGeometry(s.w, 0.62, 0.08);
      const k = SIGNS.indexOf(s.text), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / SIGNS.length);
      g.rotateY(s.ry); g.translate(s.x, s.y, s.z); geos.push(g);
    }
    const m = new THREE.Mesh(mergeGeo(geos), sm); m.castShadow = true; group.add(m);
  }

  // ================================================================ gas lamps along both kerbs, telegraph poles and wires
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1A1C1A', roughness: 0.5, metalness: 0.5 });
  const lampGlass = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFB45A', emissiveIntensity: 5.5 });
  const lampPosts = [];
  for (let x = -50; x <= 50; x += 16) for (const zs of [-1, 1]) lampPosts.push(new THREE.Vector3(x + (zs > 0 ? 8 : 0), 0, zs * 6.4));
  const postGeo = mergeGeo([new THREE.CylinderGeometry(0.06, 0.1, 3.6, 10).translate(0, 1.8, 0), new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10).translate(0, 0.25, 0), new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6).rotateZ(Math.PI / 2).translate(0, 3.3, 0)]);
  const headGeo = mergeGeo([new THREE.ConeGeometry(0.3, 0.26, 4).rotateY(Math.PI / 4).translate(0, 4.32, 0), new THREE.CylinderGeometry(0.12, 0.2, 0.08, 4).rotateY(Math.PI / 4).translate(0, 3.6, 0)]);
  const glowGeo = new THREE.CylinderGeometry(0.2, 0.13, 0.55, 4).rotateY(Math.PI / 4).translate(0, 3.92, 0);
  const pM = new THREE.InstancedMesh(postGeo, poleMat, lampPosts.length), hM = new THREE.InstancedMesh(headGeo, poleMat, lampPosts.length), gM = new THREE.InstancedMesh(glowGeo, lampGlass, lampPosts.length);
  lampPosts.forEach((p, i) => { const M = new THREE.Matrix4().makeTranslation(p.x, 0, p.z); pM.setMatrixAt(i, M); hM.setMatrixAt(i, M); gM.setMatrixAt(i, M); });
  pM.castShadow = true; hM.castShadow = true; group.add(pM, hM, gM);
  // the nearest lamps cast light (a few point lights)
  const gasLights = [];
  for (const p of lampPosts.filter((q) => Math.abs(q.x - 4) < 28)) { const l = new THREE.PointLight('#FFAA55', 22, 16, 1.6); l.position.set(p.x, 3.9, p.z); group.add(l); gasLights.push(l); }
  // telegraph poles on the south side with cross-arms, and the wires between them
  const tPoles = []; for (let x = -54; x <= 54; x += 18) tPoles.push(x);
  const tpGeo = mergeGeo([new THREE.CylinderGeometry(0.12, 0.16, 11, 8).translate(0, 5.5, 0), ...[9.6, 10.4].map((y) => new THREE.BoxGeometry(0.12, 0.12, 2.4).translate(0, y, 0))]);
  const tpMat = new THREE.MeshStandardMaterial({ color: '#2E2418', roughness: 0.85 });
  const tpM = new THREE.InstancedMesh(tpGeo, tpMat, tPoles.length);
  tPoles.forEach((x, i) => tpM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 6.6))); tpM.castShadow = true; group.add(tpM);
  const wireGeos = [];
  for (let i = 0; i + 1 < tPoles.length; i++) for (const y of [9.66, 10.46]) for (const dz of [-1.0, -0.5, 0.5, 1.0]) {
    const pts = []; for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push(new THREE.Vector3(tPoles[i] + u * 18, y - Math.sin(u * Math.PI) * 0.45, 6.6 + dz)); }
    wireGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 4));
  }
  group.add(new THREE.Mesh(mergeGeo(wireGeos), new THREE.MeshStandardMaterial({ color: '#0C0C0C', roughness: 0.5 })));
  // a few barrels and a cart by the kerb
  const misc = [];
  for (const [x, z] of [[-6, 7.2], [-5.4, 7.6], [17, -7.4], [17.6, -7.0]]) misc.push(new THREE.CylinderGeometry(0.3, 0.27, 0.85, 14).translate(x, 0.43, z));
  const cart = mergeGeo([new THREE.BoxGeometry(2.4, 0.5, 1.3).translate(0, 1.0, 0), new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6).rotateZ(Math.PI / 2 - 0.15).translate(2.2, 0.75, 0.4), new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6).rotateZ(Math.PI / 2 - 0.15).translate(2.2, 0.75, -0.4),
    ...[-1, 1].map((s) => new THREE.TorusGeometry(0.55, 0.05, 6, 20).translate(-0.3, 0.6, s * 0.72))]);
  cart.translate(-24, 0, 4.6); misc.push(cart);
  const miscMesh = new THREE.Mesh(mergeGeo(misc), new THREE.MeshStandardMaterial({ color: '#3A2A1C', roughness: 0.8 })); miscMesh.castShadow = true; miscMesh.receiveShadow = true; group.add(miscMesh);

  // ================================================================ falling glass shards (instanced; positions set per frame from a clock)
  const NG = 260;
  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.08, -0.06, 0, 0.09, -0.03, 0, -0.01, 0.1, 0]), 3));
  shardGeo.computeVertexNormals();
  const shardMat = new THREE.MeshStandardMaterial({ color: '#AFC8D8', emissive: '#FFD8A0', emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const shards = new THREE.InstancedMesh(shardGeo, shardMat, NG); shards.frustumCulled = false; group.add(shards);
  const shardData = Array.from({ length: NG }, (_, i) => { const w = breakWins[i % breakWins.length]; return { w, t0: R(), dx: (R() - 0.5) * 0.8, dy: (R() - 0.5) * 1.2, v: 0.5 + R() * 2.0, spin: new THREE.Vector3(R(), R(), R()).multiplyScalar(18), s: 0.5 + R() * 1.4 }; });
  const swayTmp = new THREE.Vector3();

  // ================================================================ per frame
  const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), Ex = new THREE.Euler(), Vx = new THREE.Vector3(), Sx = new THREE.Vector3();
  /** o: { t, q (sway m at the lab's roof), qf (Hz), mode (0 wave, 1 own rhythms), wake 0..1, breakT, glassT (seconds since the glass started falling, or <0), labGlow } */
  function set(o) {
    U.uT.value = o.t ?? 0; U.uQ.value = o.q ?? 0; U.uQT.value = o.qt ?? o.t ?? 0; U.uQF.value = o.qf ?? 1.2; U.uQMode.value = o.mode ?? 0;
    U.uWake.value = o.wake ?? 0; U.uBreakT.value = o.breakT ?? 1e4; U.uLabGlow.value = o.labGlow ?? 1;
    lampGlass.emissiveIntensity = 5.5 * (0.92 + 0.08 * Math.sin((o.t ?? 0) * 7));
    const gt = o.glassT ?? -1;
    shards.visible = gt > 0;
    if (gt > 0) {
      shardData.forEach((s, i) => {
        const tt = gt - s.t0 * 1.6;
        if (tt < 0) { shards.setMatrixAt(i, Mx.makeScale(0, 0, 0)); return; }
        const out = -Math.sign(s.w[2]);
        let y = s.w[1] + s.dy - 4.9 * tt * tt;
        let z = s.w[2] + out * (0.2 + s.v * tt), x = s.w[0] + s.dx + s.dx * tt;
        if (y < 0.02) { y = 0.02; z = s.w[2] + out * (0.2 + s.v * Math.sqrt((s.w[1] + s.dy) / 4.9)); }
        Ex.set(s.spin.x * tt, s.spin.y * tt, s.spin.z * tt); if (y <= 0.02) Ex.set(-Math.PI / 2, s.spin.y, 0);
        Qx.setFromEuler(Ex);
        Mx.compose(Vx.set(x, y, z), Qx, Sx.set(s.s, s.s, s.s)); shards.setMatrixAt(i, Mx);
      });
      shards.instanceMatrix.needsUpdate = true;
    }
  }
  /** CPU copy of the sway (for figures and lights that stand on a building) */
  function swayAt(x, y, z) {
    swayTmp.set(0, 0, 0);
    return swayTmp;
  }
  return { group, U, set, swayAt, lampPosts, gasLights, lampGlass, winMeshes };
}

function mergeColored(list) {
  const geos = list.map(([g, c]) => {
    const gg = g.index ? g.toNonIndexed() : g;
    if (!gg.attributes.normal) gg.computeVertexNormals();
    const col = new THREE.Color(c), n = gg.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    gg.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return gg;
  });
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
function mergeB(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), b = new Float32Array(n * 3);
  let o = 0;
  for (const g of arrs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); b.set(g.attributes.aB.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('aB', new THREE.BufferAttribute(b, 3));
  return out;
}
