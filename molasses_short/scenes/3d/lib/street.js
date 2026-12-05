// scenes/3d/lib/street.js -- Commercial Street, Boston North End, 1919 (a reconstruction from layout.js):
// granite-sett road with trolley rails, brick sidewalks and granite kerbs with dirty snow, rows of brick tenements
// (windows with sashes and stone lintels, shop fronts with painted signs, cornices, chimneys, snow on the roofs), two
// wooden houses and the city's shed on the waterfront, the Engine 31 firehouse, two brick warehouses, the iron
// Elevated railway (lattice girders on columns) with a train, telegraph poles and wires, gas lamps, the pier, and
// Charlestown across the harbour (with the Bunker Hill obelisk).
// Every ground and wall material reads the flood's stain map: once the syrup has passed (uStainS > wet time), the
// ground is glazed brown and the walls are coated up to the high-water mark.
//   buildStreet({ stainTex, dom }) -> { group, U, houses: {id: Group}, el: { group, train, U }, windows, set(o) }
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { BUILDINGS, STREET, EL, PIER_Z, DOMAIN } from './layout.js';
import { mergeAll } from './flood.js';

const STAIN_GLSL = `
  uniform sampler2D uStainTex; uniform vec4 uDom; uniform float uStainS, uSnow, uNight;
  // x: when the syrup first got here, y: how high it got
  vec2 stainAt(vec2 xz){ vec2 uv = (xz - uDom.xy) / uDom.zw; if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return vec2(1e9, 0.); return texture2D(uStainTex, uv).rg; }
`;

function stainUniforms(stainTex) {
  return {
    uStainTex: { value: stainTex }, uDom: { value: new THREE.Vector4(DOMAIN.x0, DOMAIN.z0, DOMAIN.x1 - DOMAIN.x0, Math.round((DOMAIN.z1 - DOMAIN.z0) / DOMAIN.cell) * DOMAIN.cell) },
    uStainS: { value: -1 }, uSnow: { value: 1 }, uNight: { value: 0 },
  };
}

export function buildStreet({ stainTex }) {
  const U = stainUniforms(stainTex);
  const group = new THREE.Group();
  const R = mulberry(77);

  // ================================================================ the ground
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  patch(groundMat, {
    uniforms: U,
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `${STAIN_GLSL} varying vec3 vW; float gStain = 0., gWet = 0., gSnow = 0.; vec2 gBump = vec2(0.);
      // granite setts in running bond along x
      vec3 setts(vec2 p){
        vec2 sz = vec2(0.24, 0.13); float row = floor(p.y / sz.y); p.x += mod(row, 2.) * 0.12 + row * 0.031;
        vec2 c = floor(p / sz), f = fract(p / sz) - 0.5;
        float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 e = (0.5 - abs(f)) * sz;               // distance to the joint (m)
        float joint = smoothstep(0.012, 0.022, min(e.x, e.y));
        return vec3(h, joint, min(e.x, e.y));
      }
      vec3 bricks(vec2 p){
        vec2 sz = vec2(0.2, 0.1); float row = floor(p.y / sz.y); p.x += mod(row, 2.) * 0.1;
        vec2 c = floor(p / sz), f = fract(p / sz) - 0.5; float h = fract(sin(dot(c, vec2(41.3, 17.7))) * 43758.5453);
        vec2 e = (0.5 - abs(f)) * sz; return vec3(h, smoothstep(0.004, 0.009, min(e.x, e.y)), 0.);
      }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vW.xz; vec3 col;
        float z = p.y;
        if (z > ${(STREET.z0 + 2.4).toFixed(2)} && z < ${(STREET.z1 - 2.4).toFixed(2)}) {
          vec3 s = setts(p);
          col = mix(vec3(0.17, 0.15, 0.135), vec3(0.30, 0.27, 0.235), s.x) * (0.8 + 0.3 * vnoise(p * 3.));
          col = mix(col * 0.45, col, s.y);
          gBump = vec2(0., (1. - s.y) * -1.);
          gWet = (1. - s.y) * 0.5;
          // trolley rails (two tracks), polished on top
          for (int k = 0; k < 4; k++) { float rz = (k < 2 ? -2.2 : 2.2) + (mod(float(k), 2.) == 0. ? -0.72 : 0.72);
            float d = abs(z - rz); col = mix(col, vec3(0.38, 0.37, 0.36), smoothstep(0.045, 0.03, d)); col = mix(col, vec3(0.05), smoothstep(0.06, 0.045, d) * (1. - smoothstep(0.045, 0.03, d))); }
        } else if (abs(z) < ${STREET.z1.toFixed(1)} + 0.01) {
          // brick sidewalks and the granite kerb
          vec3 b = bricks(p * vec2(1., 1.));
          col = mix(vec3(0.30, 0.12, 0.08), vec3(0.42, 0.20, 0.13), b.x) * (0.75 + 0.3 * vnoise(p * 2.));
          col = mix(vec3(0.16, 0.14, 0.13), col, b.y);
          float kerb = smoothstep(0.25, 0.2, abs(abs(z) - ${(STREET.z1 - 2.4).toFixed(2)} - 0.15));
          col = mix(col, vec3(0.42, 0.42, 0.41) * (0.8 + 0.3 * vnoise(p * 9.)), kerb);
        } else if (z > ${(PIER_Z - 4).toFixed(1)} && z < ${PIER_Z.toFixed(1)}) {
          // the pier's planks
          float pl = fract(p.x / 0.25); float h = fract(sin(floor(p.x / 0.25) * 12.9) * 4375.5);
          col = mix(vec3(0.20, 0.15, 0.11), vec3(0.32, 0.25, 0.18), h) * (0.7 + 0.4 * vnoise(vec2(p.x * 3., p.y * 0.3)));
          col *= smoothstep(0.0, 0.06, pl) * smoothstep(1.0, 0.94, pl) * 0.6 + 0.4;
        } else {
          // packed earth and gravel in the yards and back streets
          col = mix(vec3(0.20, 0.17, 0.14), vec3(0.30, 0.27, 0.22), fbm(p * 0.7)) * (0.8 + 0.35 * vnoise(p * 18.));
          gWet = 0.2 * smoothstep(0.55, 0.7, fbm(p * 0.4));
        }
        // dirty snow: banked at the kerbs, in patches in the yards
        float kerbSnow = smoothstep(1.3, 0.2, abs(abs(z) - ${(STREET.z1 - 2.4).toFixed(2)} + 0.6)) * smoothstep(0.35, 0.6, fbm(p * vec2(0.6, 1.5)));
        float yardSnow = (abs(z) > ${STREET.z1.toFixed(1)} ? 1. : 0.) * smoothstep(0.64, 0.74, fbm(p * 0.35 + 3.));
        gSnow = clamp(max(kerbSnow, yardSnow), 0., 1.) * uSnow;
        vec3 snowC = mix(vec3(0.62, 0.62, 0.62), vec3(0.42, 0.38, 0.34), fbm(p * 2.));
        col = mix(col, snowC, gSnow);
        // the syrup's glaze where the flood has been
        vec2 st = stainAt(p);
        gStain = step(st.x, uStainS) * smoothstep(0.0, 0.08, st.y) * (0.75 + 0.25 * vnoise(p * 1.3));
        col = mix(col, vec3(0.035, 0.012, 0.004), gStain);
        diffuseColor.rgb = col;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.85 - gWet * 0.5, 0.75, gSnow); roughnessFactor = mix(roughnessFactor, 0.15, gStain);`,
    },
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 260, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -60 + 25), groundMat);
  ground.receiveShadow = true;
  group.add(ground);
  // granite kerbs (a little step)
  const kerbMat = new THREE.MeshStandardMaterial({ color: '#77746E', roughness: 0.8 });
  for (const zs of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(200, 0.15, 0.3), kerbMat); k.position.set(0, 0.075, zs * (STREET.z1 - 2.4)); k.receiveShadow = true; group.add(k); }

  // ================================================================ brick buildings (merged walls), trim, roofs
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  patch(brickMat, {
    uniforms: U,
    vHead: 'attribute vec3 aB; varying vec3 vB; varying vec3 vW; varying vec3 vNW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz; vB = aB; vNW = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `${STAIN_GLSL} varying vec3 vB; varying vec3 vW; varying vec3 vNW; float wStain = 0., wSnow = 0.;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 n = normalize(vNW);
        float along = abs(n.x) > 0.5 ? vW.z : vW.x;
        vec2 p = vec2(along, vW.y);
        vec3 col;
        if (n.y > 0.7) {
          // tar-and-gravel roofs, snowed over
          col = vec3(0.12, 0.115, 0.11) * (0.8 + 0.4 * vnoise(vW.xz * 4.));
          wSnow = smoothstep(0.3, 0.55, fbm(vW.xz * 0.5 + vB.y)) * uSnow;
          col = mix(col, vec3(0.78, 0.79, 0.8) * (0.9 + 0.1 * vnoise(vW.xz * 6.)), wSnow);
        } else {
          vec2 sz = vec2(0.205, 0.068); float row = floor(p.y / sz.y); float px = p.x + mod(row, 2.) * 0.1025;
          vec2 c = floor(vec2(px, p.y) / sz), f = fract(vec2(px, p.y) / sz) - 0.5;
          float h = fract(sin(dot(c, vec2(12.9898, 78.233)) + vB.y) * 43758.5453);
          vec2 e = (0.5 - abs(f)) * sz;
          float mortar = smoothstep(0.004, 0.008, min(e.x, e.y));
          vec3 tintA = mix(vec3(0.36, 0.13, 0.08), vec3(0.30, 0.17, 0.12), vB.x);
          vec3 brick = tintA * (0.72 + 0.45 * h) * (0.85 + 0.25 * vnoise(p * vec2(2., 3.)));
          brick = mix(brick, tintA * vec3(1.2, 0.9, 0.8) * 0.6, step(0.93, h) * 0.6);       // the odd dark header
          col = mix(vec3(0.45, 0.42, 0.38) * 0.7, brick, mortar);
          // grime: soot from the top, splash at the base, rain streaks
          col *= 0.75 + 0.25 * smoothstep(0., 2.5, vW.y);
          col *= 1. - 0.25 * smoothstep(0.55, 0.85, vnoise(vec2(along * 1.7, vW.y * 0.08)));
          // the flood's coat, up to the high-water mark
          vec2 st = stainAt(vW.xz - n.xz * 0.5);
          float lv = st.y + 0.25 * (vnoise(vec2(along * 3., 0.)) - 0.5);
          wStain = step(st.x, uStainS) * smoothstep(lv + 0.04, lv - 0.04, vW.y) * step(0.05, st.y);
          // drips below the line
          wStain = max(wStain, step(st.x, uStainS) * step(0.05, st.y) * step(vW.y, lv + 0.0) * 0.);
          col = mix(col, vec3(0.04, 0.014, 0.005), wStain);
        }
        diffuseColor.rgb = col;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, wStain); roughnessFactor = mix(roughnessFactor, 0.7, wSnow);`,
    },
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#8C8478', roughness: 0.75 });          // stone lintels, cornices
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2A2522', roughness: 0.7, metalness: 0.2 });
  const walls = [], trims = [], darks = [];
  const winSpots = [];                 // [x, y, z, rotY, kind(0 sash, 1 shop), w, h, light]
  const signs = [];
  const SIGNS = ['GROCERIES', 'J. MURPHY & SONS', 'BAKERY', 'HARDWARE', 'TAILOR', 'COAL & WOOD', 'BOOTS & SHOES', 'MEATS & PROVISIONS', 'DRUGS', 'SALOON', 'FRUIT', 'BARBER'];
  function boxWalls(x0, x1, z0, z1, y0, y1, seed, tint) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = tint; a[i * 3 + 1] = seed; a[i * 3 + 2] = 0; }
    g.setAttribute('aB', new THREE.BufferAttribute(a, 3));
    walls.push(g);
  }
  let si = 0;
  for (const B of BUILDINGS) {
    if (B.kind !== 'brick') continue;
    const tint = (B.seed * 0.37) % 1;
    boxWalls(B.x0, B.x1, B.z0, B.z1, 0, B.h, B.seed * 1.7, tint);
    // cornice and parapet cap
    const facing = B.z1 < 0 ? 1 : -1;      // the face toward Commercial Street (+z for the North End rows)
    const fz = facing > 0 ? B.z1 : B.z0;
    const cor = new THREE.BoxGeometry(B.x1 - B.x0 + 0.1, 0.45, 0.5); cor.translate((B.x0 + B.x1) / 2, B.h - 0.5, fz + facing * 0.18); trims.push(cor);
    const cor2 = new THREE.BoxGeometry(B.x1 - B.x0 + 0.1, 0.16, 0.65); cor2.translate((B.x0 + B.x1) / 2, B.h - 0.22, fz + facing * 0.25); trims.push(cor2);
    for (let k = 0; k < Math.floor((B.x1 - B.x0) / 0.9); k++) { const d = new THREE.BoxGeometry(0.16, 0.22, 0.3); d.translate(B.x0 + 0.45 + k * 0.9, B.h - 0.85, fz + facing * 0.12); trims.push(d); }
    const cap = new THREE.BoxGeometry(B.x1 - B.x0, 0.12, B.z1 - B.z0); cap.translate((B.x0 + B.x1) / 2, B.h + 0.06, (B.z0 + B.z1) / 2); trims.push(cap);
    // chimneys
    for (let k = 0; k < 2; k++) {
      const cx = B.x0 + 1 + R() * (B.x1 - B.x0 - 2), cz = B.z0 + 2 + R() * (B.z1 - B.z0 - 4);
      boxWalls(cx - 0.35, cx + 0.35, cz - 0.6, cz + 0.6, B.h, B.h + 1.4 + R(), B.seed * 1.7 + 5, tint);
      const pot = new THREE.CylinderGeometry(0.12, 0.14, 0.4, 8); pot.translate(cx, B.h + 2.6, cz); darks.push(pot);
    }
    // windows: bays across the street face (and the back face of the rear rows)
    const bays = Math.max(2, Math.floor((B.x1 - B.x0) / 2.1));
    const bw = (B.x1 - B.x0) / bays;
    for (let s2 = 0; s2 < B.storeys; s2++) for (let b = 0; b < bays; b++) {
      const x = B.x0 + bw * (b + 0.5), y = s2 === 0 ? 1.75 : 3.3 * s2 + 1.85;
      if (s2 === 0 && B.z1 > -12) {
        if (b === 0) { winSpots.push([x, 1.25, fz + facing * 0.02, facing > 0 ? 0 : Math.PI, 2, 1.1, 2.4, R()]); continue; }  // a door
        winSpots.push([x, 1.6, fz + facing * 0.02, facing > 0 ? 0 : Math.PI, 1, bw * 0.82, 2.5, R()]);
      } else winSpots.push([x, y, fz + facing * 0.02, facing > 0 ? 0 : Math.PI, 0, 0.95, 1.65, R()]);
    }
    if (B.z1 > -12 && B.x1 - B.x0 > 6) { signs.push({ x: (B.x0 + B.x1) / 2, y: 3.15, z: fz + facing * 0.08, ry: facing > 0 ? 0 : Math.PI, w: Math.min(6, B.x1 - B.x0 - 1), text: SIGNS[si++ % SIGNS.length] }); }
    // the side walls at the side streets get windows too
    for (const [xx, f] of [[B.x0, -1], [B.x1, 1]]) {
      const atGap = BUILDINGS.every((o) => o === B || o.kind !== 'brick' || Math.abs((f > 0 ? o.x0 : o.x1) - xx) > 0.3 || o.z0 !== B.z0);
      if (!atGap) continue;
      for (let s2 = 1; s2 < B.storeys; s2++) for (let b = 0; b < Math.floor((B.z1 - B.z0) / 2.6); b++)
        winSpots.push([xx + f * 0.02, 3.3 * s2 + 1.85, B.z0 + 1.6 + b * 2.6, f > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0.95, 1.65, R()]);
    }
  }
  // warehouses (brick, arched windows, a gable)
  for (const B of BUILDINGS.filter((b) => b.kind === 'warehouse')) {
    boxWalls(B.x0, B.x1, B.z0, B.z1, 0, B.h, B.seed, 0.8);
    const roof = new THREE.CylinderGeometry(0.01, (B.x1 - B.x0) * 0.62, 3, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1, 1, (B.z1 - B.z0) / (B.x1 - B.x0)); roof.translate((B.x0 + B.x1) / 2, B.h + 1.5, (B.z0 + B.z1) / 2); darks.push(roof);
    for (let b = 0; b < Math.floor((B.z1 - B.z0) / 3); b++) for (let s2 = 0; s2 < 2; s2++) {
      const xf = B.x0 > 0 ? B.x0 - 0.02 : B.x1 + 0.02;
      winSpots.push([xf, 2 + s2 * 4.5, B.z0 + 1.6 + b * 3, B.x0 > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 1.2, 2.2, R()]);
    }
    for (let b = 0; b < Math.floor((B.x1 - B.x0) / 3); b++) for (let s2 = 0; s2 < 2; s2++) winSpots.push([B.x0 + 1.5 + b * 3, 2 + s2 * 4.5, B.z0 - 0.02, Math.PI, 0, 1.2, 2.2, R()]);
  }
  const wallMesh = new THREE.Mesh(mergeAllB(walls), brickMat); wallMesh.castShadow = true; wallMesh.receiveShadow = true; group.add(wallMesh);
  const trimMesh = new THREE.Mesh(mergeAll(trims), trimMat); trimMesh.castShadow = true; trimMesh.receiveShadow = true; group.add(trimMesh);
  const darkMesh = new THREE.Mesh(mergeAll(darks), darkMat); darkMesh.castShadow = true; group.add(darkMesh);

  // ================================================================ windows (instanced): frame, sashes, glass, lintel, sill
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.0, vertexColors: true });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0E1216', roughness: 0.05, metalness: 0.0, clearcoat: 1, envMapIntensity: 1.6 });
  patch(glassMat, {
    uniforms: U,
    vHead: 'attribute float aLight; varying float vLight; varying vec2 vU;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLight = aLight; vU = uv;' },
    fHead: 'uniform float uNight; varying float vLight; varying vec2 vU;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
        // curtains in some, a dim room in others; at night, warm lamplight in about half
        float cur = step(0.55, fract(vLight * 7.3)) * smoothstep(0.35, 0.3, abs(vU.x - 0.5) - 0.12 * fract(vLight * 3.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.25, 0.2) * (0.6 + 0.4 * fract(vLight * 11.)), cur * 0.6);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.55, 0.22) * 1.6 * uNight * step(0.45, fract(vLight * 5.7)) * (0.6 + 0.4 * vU.y);` },
  });
  const winParts = (w, h, shop) => {
    const P = [];
    const f = 0.07;
    const frame = (gw, gh, x, y) => { for (const [a, b, cx, cy] of [[gw + f, f, 0, gh / 2], [gw + f, f, 0, -gh / 2], [f, gh, -gw / 2, 0], [f, gh, gw / 2, 0]]) { const g = new THREE.BoxGeometry(a, b, 0.08); g.translate(x + cx, y + cy, 0.03); P.push([g, '#E9E2D2']); } };
    frame(w, h, 0, 0);
    if (!shop) { const m = new THREE.BoxGeometry(w, 0.05, 0.06); m.translate(0, 0.02, 0.05); P.push([m, '#E9E2D2']); const v = new THREE.BoxGeometry(0.035, h, 0.04); v.translate(0, 0, 0.04); P.push([v, '#E9E2D2']);
      const lint = new THREE.BoxGeometry(w + 0.35, 0.2, 0.12); lint.translate(0, h / 2 + 0.14, 0.04); P.push([lint, '#A39A8A']);
      const sill = new THREE.BoxGeometry(w + 0.25, 0.07, 0.2); sill.translate(0, -h / 2 - 0.06, 0.08); P.push([sill, '#A39A8A']); }
    else { for (let k = 1; k < 3; k++) { const v = new THREE.BoxGeometry(0.05, h, 0.05); v.translate(-w / 2 + k * w / 3, 0, 0.05); P.push([v, '#3A2A20']); }
      const kick = new THREE.BoxGeometry(w + 0.1, 0.5, 0.1); kick.translate(0, -h / 2 - 0.25, 0.04); P.push([kick, '#3A2A20']); }
    return mergeColored(P);
  };
  const glassGeo = new THREE.PlaneGeometry(1, 1); glassGeo.translate(0, 0, 0.0);
  const kinds = [winParts(0.95, 1.65, false), winParts(1, 1, true), winParts(1.1, 2.4, true)];
  const winMeshes = [];
  for (let kd = 0; kd < 3; kd++) {
    const list = winSpots.filter((w) => w[4] === kd);
    const m = new THREE.InstancedMesh(kinds[kd], winMat, Math.max(1, list.length));
    const gl = new THREE.InstancedMesh(glassGeo, glassMat, Math.max(1, list.length));
    const aL = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, list.length)), 1);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    list.forEach((w, i) => {
      Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), w[3]);
      const sx = kd === 1 ? w[5] : 1, sy = kd === 1 ? w[6] / 1 : 1;
      M.compose(new THREE.Vector3(w[0], w[1], w[2]), Q, new THREE.Vector3(sx, sy, 1)); m.setMatrixAt(i, M);
      const gw = kd === 0 ? 0.95 : kd === 1 ? w[5] : 1.1, gh = kd === 0 ? 1.65 : kd === 1 ? w[6] : 2.4;
      const off = new THREE.Vector3(0, 0, -0.03).applyQuaternion(Q);
      M.compose(new THREE.Vector3(w[0], w[1], w[2]).add(off), Q, new THREE.Vector3(gw, gh, 1)); gl.setMatrixAt(i, M);
      aL.setX(i, w[7]);
    });
    glassGeo.setAttribute('aLight', aL);
    const gg = glassGeo.clone(); gg.setAttribute('aLight', aL); gl.geometry = gg;
    m.castShadow = true; m.receiveShadow = true; gl.receiveShadow = true;
    group.add(m, gl); winMeshes.push(m, gl);
  }
  // window recesses: a dark plane just behind the glass is enough (the glass is opaque and reflective)

  // shop signs (painted boards) and awnings
  {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64 * 12;
    const c = cv.getContext('2d');
    SIGNS.forEach((t, i) => {
      const bg = ['#2C3A2E', '#3A2420', '#1E2A3A', '#3A3020'][i % 4];
      c.fillStyle = bg; c.fillRect(0, i * 64, 1024, 64);
      c.strokeStyle = '#C9A25A'; c.lineWidth = 4; c.strokeRect(6, i * 64 + 6, 1012, 52);
      c.fillStyle = '#E9D7A8'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(t, 512, i * 64 + 34);
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
    for (const s of signs) {
      const g = new THREE.BoxGeometry(s.w, 0.6, 0.08);
      const k = SIGNS.indexOf(s.text);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / SIGNS.length);
      const m = new THREE.Mesh(g, sm); m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; m.castShadow = true; group.add(m);
    }
  }

  // ================================================================ wooden houses, the shed, the firehouse (their own groups: the flood moves them)
  const houses = {};
  const clapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, vertexColors: true });
  patch(clapMat, {
    uniforms: U,
    vHead: 'varying vec3 vOPc; varying vec3 vNc; varying vec3 vWc;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOPc = position; vNc = normal;', '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWc = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `${STAIN_GLSL} varying vec3 vOPc; varying vec3 vNc; varying vec3 vWc; float cStain = 0.;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        float along = abs(vNc.x) > 0.5 ? vOPc.z : vOPc.x;
        if (abs(vNc.y) < 0.5) {
          float b = fract(vOPc.y / 0.16);
          diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 0.25, b) - 0.12 * smoothstep(0.9, 1.0, b);
          diffuseColor.rgb *= 0.85 + 0.25 * vnoise(vec2(along * 0.8, floor(vOPc.y / 0.16) * 3.1));
          diffuseColor.rgb *= 1. - 0.3 * smoothstep(0.6, 0.9, vnoise(vec2(along * 2., vOPc.y * 0.2)));   // weathering
        } else if (vNc.y > 0.3) {
          // shingles, snowed over
          vec2 q = vec2(along / 0.3, vOPc.y / 0.2); float r = floor(q.y); q.x += mod(r, 2.) * 0.5;
          float h = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5);
          diffuseColor.rgb = vec3(0.16, 0.14, 0.13) * (0.7 + 0.5 * h) * (smoothstep(0., 0.12, fract(q.y)) * 0.4 + 0.6);
          float sn = smoothstep(0.35, 0.6, fbm(vWc.xz * 0.6)) * uSnow;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), sn);
        }
        vec2 st = stainAt(vWc.xz);
        cStain = step(st.x, uStainS) * smoothstep(st.y + 0.05, st.y - 0.05, vWc.y) * step(0.05, st.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.014, 0.005), cStain);`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.12, cStain);' },
  });
  function woodHouse(B, paint, roofPitch = 0.55, kind = 'house') {
    const g = new THREE.Group();
    const w = B.x1 - B.x0, d = B.z1 - B.z0, h = B.h - (kind === 'shed' ? 0.6 : 2.2);
    const P = [];
    const body = new THREE.BoxGeometry(w, h, d); body.translate(0, h / 2, 0); P.push([body, paint]);
    // a gable roof along x
    const rh = Math.min(d, w) * roofPitch * 0.5;
    const roofG = new THREE.BufferGeometry();
    const hw = w / 2 + 0.3, hd = d / 2 + 0.35;
    const v = [-hw, h, -hd, hw, h, -hd, hw, h + rh, 0, -hw, h, -hd, hw, h + rh, 0, -hw, h + rh, 0,
      -hw, h, hd, -hw, h + rh, 0, hw, h + rh, 0, -hw, h, hd, hw, h + rh, 0, hw, h, hd,
      -w / 2, h, -d / 2, -w / 2, h + rh, 0, -w / 2, h, d / 2, w / 2, h, -d / 2, w / 2, h, d / 2, w / 2, h + rh, 0];
    roofG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); roofG.computeVertexNormals();
    P.push([roofG, '#2A2624']);
    // trim boards at the corners, a door with steps, windows with shutters (on the two long sides)
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) { const c = new THREE.BoxGeometry(0.16, h, 0.16); c.translate(x, h / 2, z); P.push([c, '#E8E2D4']); }
    const nSt = Math.max(1, Math.round(h / 3));
    for (const zs of [-1, 1]) for (let s = 0; s < nSt; s++) for (let k = 0; k < Math.floor(w / 2.2); k++) {
      const x = -w / 2 + 1.1 + k * 2.2 + (w - Math.floor(w / 2.2) * 2.2) / 2, y = 1.6 + s * 3;
      if (kind === 'shed') continue;
      if (zs < 0 && s === 0 && k === 1) { const dr = new THREE.BoxGeometry(1.0, 2.1, 0.08); dr.translate(x, 1.05, zs * (d / 2 + 0.03)); P.push([dr, '#3A2418']); continue; }
      const gl = new THREE.BoxGeometry(0.85, 1.35, 0.05); gl.translate(x, y, zs * (d / 2 + 0.02)); P.push([gl, '#101418']);
      for (const sx of [-1, 1]) { const sh = new THREE.BoxGeometry(0.42, 1.4, 0.05); sh.translate(x + sx * 0.66, y, zs * (d / 2 + 0.04)); P.push([sh, '#2E3A2E']); }
      const fr = new THREE.BoxGeometry(1.0, 0.1, 0.1); fr.translate(x, y + 0.72, zs * (d / 2 + 0.05)); P.push([fr, '#E8E2D4']);
      const fr2 = fr.clone(); fr2.translate(0, -1.44, 0); P.push([fr2, '#E8E2D4']);
    }
    if (kind === 'shed') {
      // open bays with posts
      for (let k = 0; k <= 4; k++) { const p = new THREE.BoxGeometry(0.2, h, 0.2); p.translate(-w / 2 + k * w / 4, h / 2, -d / 2 - 0.1); P.push([p, '#3A3028']); }
      const dark = new THREE.BoxGeometry(w - 0.4, h - 0.3, 0.05); dark.translate(0, (h - 0.3) / 2, -d / 2 + 0.05); P.push([dark, '#0E0C0A']);
    }
    if (kind === 'fire') {
      const door = new THREE.BoxGeometry(0.06, 3.6, 3.4); door.translate(-w / 2 - 0.03, 1.8, -1.6); P.push([door, '#6A1E14']);
      const door2 = door.clone(); door2.translate(0, 0, 3.8); P.push([door2, '#6A1E14']);
      const tower = new THREE.BoxGeometry(2.6, 6, 2.6); tower.translate(w / 2 - 1.6, h + 3, d / 2 - 1.6); P.push([tower, paint]);
      const tcap = new THREE.ConeGeometry(2.1, 1.6, 4); tcap.rotateY(Math.PI / 4); tcap.translate(w / 2 - 1.6, h + 6.8, d / 2 - 1.6); P.push([tcap, '#2A2624']);
    }
    const m = new THREE.Mesh(mergeColored(P), clapMat); m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (kind === 'fire') {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const c = cv.getContext('2d');
      c.fillStyle = '#1A1410'; c.fillRect(0, 0, 512, 96); c.strokeStyle = '#D8B060'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 84);
      c.fillStyle = '#F0D8A0'; c.font = 'bold 54px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ENGINE 31', 256, 52);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.8), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
      s.position.set(-w / 2 - 0.08, 4.3, 0.3); s.rotation.y = -Math.PI / 2; g.add(s);
    }
    g.position.set((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2);
    g.userData.rest = g.position.clone();
    return g;
  }
  for (const B of BUILDINGS) {
    if (B.kind === 'wood') houses[B.id] = woodHouse(B, B.id === 'house1' ? '#8C8A80' : '#7A6A48');
    if (B.kind === 'shed') houses[B.id] = woodHouse(B, '#5A5048', 0.35, 'shed');
    if (B.kind === 'fire') houses[B.id] = woodHouse(B, '#7A3A2A', 0.5, 'fire');
  }
  for (const h of Object.values(houses)) group.add(h);

  // ================================================================ the Elevated railway
  const elU = { uBendX: { value: 8 }, uBend: { value: 0 }, uBendW: { value: 7 } };
  const elMat = new THREE.MeshStandardMaterial({ color: '#1E2622', roughness: 0.55, metalness: 0.5 });
  const BEND = `
    uniform float uBendX, uBend, uBendW;
    vec3 bendEl(vec3 p){ float k = exp(-pow((p.x - uBendX) / uBendW, 2.)) * uBend; float w = clamp(p.y / ${EL.y.toFixed(1)}, 0., 1.);
      p.y -= k * 2.4 * w * w; p.z += k * 1.3 * w * w; p.x += k * 0.3 * sin(p.y * 2.) * w; return p; }`;
  patch(elMat, {
    uniforms: Object.assign(elU, U),
    vHead: BEND + ' varying vec3 vEo;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vEo = (modelMatrix * vec4(transformed, 1.)).xyz; transformed = bendEl(transformed);' },
    fHead: 'varying vec3 vEo; ' + STAIN_GLSL,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.75 + 0.4 * vnoise(vEo.xy * vec2(2., 6.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.12, 0.06), smoothstep(0.6, 0.85, fbm(vEo.xy * 1.5 + vEo.z)) * 0.5);` },
  });
  const elParts = [];
  const elGroup = new THREE.Group();
  for (let x = EL.x0; x <= EL.x1; x += EL.pitch) {
    for (const z of EL.cols) {
      // a lattice column: 4 angle posts and diagonal lacing
      for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) { const p = new THREE.BoxGeometry(0.08, EL.y, 0.08); p.translate(x + dx, EL.y / 2, z + dz); elParts.push(p); }
      for (let y = 0.4; y < EL.y - 0.4; y += 0.55) for (const s of [-1, 1]) {
        const l1 = new THREE.BoxGeometry(0.6, 0.035, 0.02); l1.rotateZ(s * 0.75); l1.translate(x, y + 0.27, z + s * 0.22); elParts.push(l1);
        const l2 = new THREE.BoxGeometry(0.02, 0.035, 0.6); l2.rotateX(s * 0.75); l2.translate(x + s * 0.22, y + 0.27, z); elParts.push(l2);
      }
      const base = new THREE.BoxGeometry(0.8, 0.5, 0.8); base.translate(x, 0.25, z); elParts.push(base);
      const capB = new THREE.BoxGeometry(0.7, 0.3, 0.7); capB.translate(x, EL.y - 0.15, z); elParts.push(capB);
    }
    // the cross girder
    const cg = new THREE.BoxGeometry(0.4, 0.9, 9.2); cg.translate(x, EL.y + 0.15, 0); elParts.push(cg);
  }
  // longitudinal lattice girders (two per track) with top and bottom chords and X lacing
  for (const z of [-3.6, -1.2, 1.2, 3.6]) {
    for (const y of [EL.y + 0.55, EL.y - 0.25]) { const ch = new THREE.BoxGeometry(EL.x1 - EL.x0, 0.12, 0.3); ch.translate((EL.x0 + EL.x1) / 2, y, z); elParts.push(ch); }
    for (let x = EL.x0; x < EL.x1; x += 0.8) for (const s of [-1, 1]) { const d = new THREE.BoxGeometry(1.1, 0.06, 0.04); d.rotateZ(s * 0.85); d.translate(x + 0.4, EL.y + 0.15, z); elParts.push(d); }
  }
  // ties and rails
  const ties = [];
  for (let x = EL.x0; x < EL.x1; x += 0.6) { const t = new THREE.BoxGeometry(0.2, 0.15, 8.2); t.translate(x, EL.y + 0.68, 0); ties.push(t); }
  for (const z of [-3.1, -1.7, 1.7, 3.1]) { const r = new THREE.BoxGeometry(EL.x1 - EL.x0, 0.14, 0.08); r.translate((EL.x0 + EL.x1) / 2, EL.y + 0.82, z); elParts.push(r); }
  const elMesh = new THREE.Mesh(mergeAll(elParts), elMat); elMesh.castShadow = true; elMesh.receiveShadow = true; elGroup.add(elMesh);
  const tieMat = elMat.clone(); tieMat.color.set('#3A2E24'); tieMat.metalness = 0; tieMat.onBeforeCompile = elMat.onBeforeCompile; tieMat.customProgramCacheKey = () => 'ties';
  const tieMesh = new THREE.Mesh(mergeAll(ties), tieMat); tieMesh.castShadow = true; elGroup.add(tieMesh);
  group.add(elGroup);
  // the train: three cars
  const train = new THREE.Group();
  {
    const carMat = new THREE.MeshStandardMaterial({ color: '#2E4A3A', roughness: 0.55, metalness: 0.2 });
    const winM = new THREE.MeshPhysicalMaterial({ color: '#141A1E', roughness: 0.08, clearcoat: 1 });
    const roofM = new THREE.MeshStandardMaterial({ color: '#2A2624', roughness: 0.6 });
    for (let c = 0; c < 3; c++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(14, 2.6, 2.7), carMat); body.position.y = 1.9; car.add(body);
      const roofc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 14.2, 16, 1, false, -0.8, 1.6), roofM); roofc.rotation.z = Math.PI / 2; roofc.rotation.y = 0; roofc.position.y = 2.6; roofc.scale.set(1, 1, 0.9); car.add(roofc);
      const clere = new THREE.Mesh(new THREE.BoxGeometry(13, 0.4, 1.2), roofM); clere.position.y = 3.95; car.add(clere);
      for (let k = 0; k < 10; k++) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), winM); w.position.set(-5.85 + k * 1.3, 2.45, s * 1.36); w.rotation.y = s > 0 ? 0 : Math.PI; car.add(w); }
      for (const x of [-4.8, 4.8]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 2.3), elMat); tr.position.set(x, 0.3, 0); car.add(tr); }
      car.position.x = c * 14.6; train.add(car);
    }
    train.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    train.position.set(0, EL.y + 0.9, -2.4);
  }
  group.add(train);

  // ================================================================ poles and wires, lamps
  const poleMat = new THREE.MeshStandardMaterial({ color: '#3A3026', roughness: 0.9 });
  const poles = [], wires = [];
  for (let x = -80; x <= 80; x += 22) {
    const z = STREET.z1 - 1.5;
    const p = new THREE.CylinderGeometry(0.11, 0.15, 11, 8); p.translate(x, 5.5, z); poles.push(p);
    for (const y of [10.2, 9.4]) { const a = new THREE.BoxGeometry(0.12, 0.12, 2.6); a.translate(x, y, z); poles.push(a); }
  }
  const poleMesh = new THREE.Mesh(mergeAll(poles), poleMat); poleMesh.castShadow = true; group.add(poleMesh);
  const wireMat = new THREE.LineBasicMaterial({ color: '#1A1816' });
  for (const y of [10.2, 9.4]) for (const dz of [-1.1, -0.4, 0.4, 1.1]) {
    const pts = [];
    for (let x = -80; x < 80; x += 22) for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push(new THREE.Vector3(x + 22 * u, y + 0.25 - 0.9 * u * (1 - u) * 1.2, STREET.z1 - 1.5 + dz)); }
    wires.push(new THREE.BufferGeometry().setFromPoints(pts));
  }
  for (const w of wires) group.add(new THREE.Line(w, wireMat));
  // gas lamps on the inland sidewalk
  const lampMat = new THREE.MeshStandardMaterial({ color: '#1A1E1C', roughness: 0.4, metalness: 0.6 });
  const lampGlass = new THREE.MeshStandardMaterial({ color: '#F6E3B0', emissive: '#FFB45A', emissiveIntensity: 0, roughness: 0.2 });
  const lampParts = [], lampGl = [];
  for (let x = -70; x <= 70; x += 20) {
    const z = STREET.z0 + 1.2;
    const p = new THREE.CylinderGeometry(0.06, 0.1, 3.6, 8); p.translate(x, 1.8, z); lampParts.push(p);
    const h = new THREE.CylinderGeometry(0.28, 0.14, 0.5, 6); h.translate(x, 3.85, z); lampGl.push(h);
    const c = new THREE.ConeGeometry(0.34, 0.25, 6); c.translate(x, 4.22, z); lampParts.push(c);
  }
  const lampMesh = new THREE.Mesh(mergeAll(lampParts), lampMat); lampMesh.castShadow = true; group.add(lampMesh);
  const lampGlMesh = new THREE.Mesh(mergeAll(lampGl), lampGlass); group.add(lampGlMesh);

  // ================================================================ the pier edge, pilings; Charlestown across the water
  const pileMat = new THREE.MeshStandardMaterial({ color: '#2A221C', roughness: 0.9 });
  const piles = [];
  for (let x = -90; x <= 90; x += 2.2) { const p = new THREE.CylinderGeometry(0.18, 0.2, 4, 8); p.translate(x, -1.6, PIER_Z + 0.1); piles.push(p); }
  const deckEdge = new THREE.BoxGeometry(200, 0.35, 0.4); deckEdge.translate(0, -0.18, PIER_Z); piles.push(deckEdge);
  const pileMesh = new THREE.Mesh(mergeAll(piles), pileMat); group.add(pileMesh);
  const far = new THREE.Group();
  {
    const hillMat = new THREE.MeshStandardMaterial({ color: '#4A4E4C', roughness: 1 });
    const hill = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), hillMat); hill.scale.set(2.2, 0.12, 0.6); hill.position.set(-80, -2, 820); far.add(hill);
    const hm = new THREE.MeshStandardMaterial({ color: '#6A6460', roughness: 0.9 });
    const fp = [];
    for (let k = 0; k < 160; k++) { const x = -600 + R() * 1100, z = 640 + R() * 160; const w = 6 + R() * 14, h = 6 + R() * 14; const g = new THREE.BoxGeometry(w, h, w * 0.8); g.translate(x, h / 2 + 4 * Math.exp(-(((x + 80) / 300) ** 2)) * 6, z); fp.push(g); }
    far.add(new THREE.Mesh(mergeAll(fp), hm));
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 4.6, 67, 4), new THREE.MeshStandardMaterial({ color: '#B8B2A8', roughness: 0.8 })); ob.rotation.y = Math.PI / 4; ob.position.set(-60, 66, 860); far.add(ob);
    const obt = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4, 4), ob.material); obt.rotation.y = Math.PI / 4; obt.position.set(-60, 101.5, 860); far.add(obt);
  }
  group.add(far);

  /** o: { stainS, snow, night, train: x, bend } */
  function set(o) {
    U.uStainS.value = o.stainS ?? -1; U.uSnow.value = o.snow ?? 1; U.uNight.value = o.night ?? 0;
    elU.uBend.value = o.bend ?? 0;
    train.visible = o.train != null; if (o.train != null) train.position.x = o.train;
    lampGlass.emissiveIntensity = 3.5 * (o.night ?? 0);
  }
  return { group, U, houses, el: { group: elGroup, U: elU }, train, set, winMeshes, lampGlass };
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
function mergeAllB(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), b = new Float32Array(n * 3);
  let o = 0;
  for (const g of arrs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); b.set(g.attributes.aB.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('aB', new THREE.BufferAttribute(b, 3));
  return out;
}
