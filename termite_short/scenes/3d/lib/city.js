// scenes/3d/lib/city.js -- Harare at dusk: an office block cooled like a termite mound (Eastgate-like, stylised).
//
//   buildCity(P)  { group, skyU, set({night, flowIn, flowOut, s}) }
//     building   two long nine-storey blocks with a glass-roofed atrium between them; deep concrete fins and
//                projecting floor slabs (the "prickly" facade that shades the windows), planters, lit offices
//                at night; rows of tall brick chimneys on the roofs.
//     town       streets, pavements, neighbouring blocks with lit windows, jacaranda trees (purple).
//     air        cool night air drawn in low down (blue) and warm air leaving through the chimneys (orange),
//                drawn as an X-ray (through the walls).
// Units: metres. The blocks are about 32 m tall.
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, smooth } from './common.js';
import { skyUniforms, buildSky } from './savanna.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);

export const CITY = { L: 64, Dp: 13, GAP: 14, FL: 9, FH: 3.6 };

function windowsShader(mat, key, U, { lit = 0.35, cols = [0.95, 0.8, 0.55], dark = 0.25 } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp; varying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz; vNo = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vWp; varying vec3 vNo; uniform float uNight; float win;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vNo);
        vec2 f = an.x > 0.5 ? vWp.zy : vWp.xy;
        vec2 cell = vec2(f.x / 3.0, f.y / 3.4);
        vec2 fr = fract(cell), id = floor(cell);
        float isWin = step(0.16, fr.x) * step(fr.x, 0.84) * step(0.28, fr.y) * step(fr.y, 0.86) * step(0.5, 1. - an.y);
        float on = step(1. - ${lit.toFixed(2)}, fract(sin(dot(id, vec2(12.9898, 78.233)) + floor(vWp.x * 0.01)) * 43758.5));
        diffuseColor.rgb *= mix(1., ${dark.toFixed(2)}, isWin) * (0.85 + 0.25 * vnoise(vWp.xy * 0.7 + vWp.z));
        win = isWin * on;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(${cols.map((c) => c.toFixed(2)).join(',')}) * win * uNight * 2.2;`);
  };
  mat.customProgramCacheKey = () => key;
}

export function buildCity(P) {
  const group = new THREE.Group();
  const { L, Dp, GAP, FL, FH } = CITY;
  const HT = FL * FH + 1.2;
  const U = { uNight: { value: 0 } };
  const skyU = skyUniforms();
  skyU.uTop.value.set('#355E9E'); skyU.uMid.value.set('#E98B5C'); skyU.uLow.value.set('#FFB27A'); skyU.uHaze.value.set('#F2A981');
  skyU.uSunDir.value.set(0.82, 0.16, -0.56).normalize();
  const sky = buildSky(skyU); group.add(sky);

  // ---------------------------------------------------------------- ground: streets and pavements
  const gg = new THREE.PlaneGeometry(1600, 1600, 8, 8); gg.rotateX(-Math.PI / 2);
  const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  gm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vW; uniform float uNight;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vW.xz;
        vec2 blk = mod(q + vec2(60., 50.), vec2(120., 100.));
        float road = 1. - step(14., blk.x) * step(14., blk.y);
        float kerb = (1. - step(17., blk.x) * step(17., blk.y)) - road;
        vec3 col = mix(vec3(0.5, 0.47, 0.42), vec3(0.18, 0.18, 0.19), road);
        col = mix(col, vec3(0.62, 0.6, 0.55), kerb * 0.8);
        // lane marks
        float lm = road * step(abs(mod(blk.x, 14.) - 7.), 0.12) * step(0.5, fract(q.y * 0.15)) * (1. - step(14., blk.y));
        lm += road * step(abs(mod(blk.y, 14.) - 7.), 0.12) * step(0.5, fract(q.x * 0.15)) * (1. - step(14., blk.x));
        col = mix(col, vec3(0.85, 0.8, 0.6), min(1., lm) * 0.7);
        col *= 0.8 + 0.3 * vnoise(q * 0.3) + 0.1 * vnoise(q * 3.);
        // grass verges in the blocks
        col = mix(col, vec3(0.3, 0.36, 0.18), step(20., blk.x) * step(20., blk.y) * smoothstep(0.45, 0.6, vnoise(q * 0.05)) * 0.7);
        diffuseColor.rgb = col;`);
  };
  gm.customProgramCacheKey = () => 'city-ground';
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; group.add(ground);

  // ---------------------------------------------------------------- the building
  const concrete = new THREE.MeshStandardMaterial({ color: C('#C9B8A0'), roughness: 0.88 });
  concrete.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vWp;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = vnoise(vWp.xy * 0.9 + vWp.z * 0.7), n2 = vnoise(vec2(vWp.x * 3. + vWp.z * 3., vWp.y * 0.4));
        diffuseColor.rgb *= (0.86 + 0.2 * n) * (0.9 + 0.12 * n2);`);
  };
  concrete.customProgramCacheKey = () => 'city-concrete';
  const brick = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  brick.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vO;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float a = atan(vO.z, vO.x) * 0.9 / 0.0628;
        float row = floor(vO.y / 0.08);
        vec2 b = vec2(a * 0.5 + 0.5 * mod(row, 2.), vO.y / 0.08);
        vec2 fb = fract(b);
        float mortar = 1. - step(0.06, fb.x) * step(fb.x, 0.94) * step(0.1, fb.y) * step(fb.y, 0.9);
        vec3 col = mix(vec3(0.55, 0.27, 0.17), vec3(0.68, 0.38, 0.24), vnoise(floor(b) * 1.7));
        col = mix(col, vec3(0.72, 0.68, 0.6), mortar * 0.7);
        diffuseColor.rgb = col * (0.85 + 0.2 * vnoise(vO.xy * 3.));`);
  };
  brick.customProgramCacheKey = () => 'city-brick';
  const glass = new THREE.MeshStandardMaterial({ color: C('#1D2630'), roughness: 0.12, metalness: 0.6 });
  windowsShader(glass, 'city-glass', U, { lit: 0.62 });
  const roofGlass = new THREE.MeshPhysicalMaterial({ color: C('#8FB4C8'), roughness: 0.08, metalness: 0.2, transmission: 0, transparent: true, opacity: 0.45 });
  const green = new THREE.MeshStandardMaterial({ color: C('#3E5A2A'), roughness: 0.9 });

  const B = new THREE.Group(); group.add(B);
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; B.add(b); return b; };
  const fins = [];
  for (const s of [-1, 1]) {
    const zc = s * (GAP / 2 + Dp / 2);
    // the dark glazed core (windows), set back behind the concrete
    box(L - 1.2, FL * FH, Dp - 2.2, glass, 0, 3.4 + FL * FH / 2, zc);
    // ground floor: shops, a solid plinth
    box(L, 3.4, Dp, concrete, 0, 1.7, zc);
    // floor slabs projecting 1.1 m (the shade)
    for (let f = 0; f <= FL; f++) fins.push([L + 1.6, 0.32, Dp + 0.2, 0, 3.4 + f * FH, zc]);
    // vertical concrete fins every 3 m on the long faces, and on the ends
    for (let i = 0; i <= Math.round(L / 3); i++) for (const zs of [-1, 1]) fins.push([0.42, FL * FH, 1.3, -L / 2 + i * L / Math.round(L / 3), 3.4 + FL * FH / 2, zc + zs * (Dp / 2 - 0.2)]);
    // sloped window hoods (the "prickly" bits)
    for (let f = 0; f < FL; f++) for (let i = 0; i < Math.round(L / 3); i++) for (const zs of [-1, 1])
      fins.push([2.4, 0.16, 0.9, -L / 2 + (i + 0.5) * L / Math.round(L / 3), 3.4 + f * FH + 2.9, zc + zs * (Dp / 2 + 0.05), 0.35 * zs]);
    // roof slab and parapet
    box(L + 1.6, 0.8, Dp + 0.4, concrete, 0, HT + 2.6, zc);
    // planters along the slabs (greenery creeping down)
    for (let f = 1; f <= FL; f += 2) { const pl = box(L, 0.5, 0.5, green, 0, 3.4 + f * FH + 0.4, zc + s * (Dp / 2 + 0.55)); pl.castShadow = false; }
  }
  // instanced fins/slabs/hoods
  {
    const fg = new THREE.BoxGeometry(1, 1, 1);
    const fm = new THREE.InstancedMesh(fg, concrete, fins.length); fm.castShadow = fm.receiveShadow = true;
    const o = new THREE.Object3D();
    fins.forEach((f, i) => { o.position.set(f[3], f[4], f[5]); o.rotation.set(f[6] || 0, 0, 0); o.scale.set(f[0], f[1], f[2]); o.updateMatrix(); fm.setMatrixAt(i, o.matrix); });
    B.add(fm);
  }
  // the atrium: a glass roof on steel trusses between the blocks, bridges across
  const steel = new THREE.MeshStandardMaterial({ color: C('#5A6066'), roughness: 0.5, metalness: 0.7 });
  for (let i = 0; i <= 16; i++) {
    const x = -L / 2 + i * L / 16;
    const a = box(0.35, 0.35, GAP + 1, steel, x, HT + 4.2, 0); a.castShadow = false;
  }
  {
    const rg = new THREE.Mesh(new THREE.CylinderGeometry(GAP / 2 + 0.5, GAP / 2 + 0.5, L, 24, 1, true, -Math.PI / 2, Math.PI), roofGlass);
    rg.rotation.z = Math.PI / 2; rg.scale.set(1, 1, 0.45); rg.position.set(0, HT + 2.8, 0); B.add(rg);
  }
  for (let f = 2; f < FL; f += 3) box(L * 0.9, 0.4, GAP, steel, 0, 3.4 + f * FH, 0);
  // chimneys: two rows on each roof
  const CHIM = [];
  {
    const cg = new THREE.CylinderGeometry(0.55, 0.72, 8, 20, 1);
    const capG = new THREE.CylinderGeometry(0.95, 0.75, 0.5, 20);
    const n = 12;
    for (const s of [-1, 1]) for (const row of [-1, 1]) for (let i = 0; i < n; i++) {
      const x = -L / 2 + 4 + i * (L - 8) / (n - 1), z = s * (GAP / 2 + Dp / 2) + row * 3.2;
      const c = new THREE.Mesh(cg, brick); c.position.set(x, HT + 3 + 4, z); c.castShadow = c.receiveShadow = true; B.add(c);
      const cap = new THREE.Mesh(capG, concrete); cap.position.set(x, HT + 3 + 8.2, z); cap.castShadow = true; B.add(cap);
      CHIM.push(V(x, HT + 3 + 8.5, z));
    }
  }

  // ---------------------------------------------------------------- the town round it
  const town = new THREE.Group(); group.add(town);
  const tms = ['#B9AE9E', '#A89C8C', '#C4B8A4', '#9EA3A6'].map((c, i) => { const m = new THREE.MeshStandardMaterial({ color: C(c), roughness: 0.85 }); windowsShader(m, 'city-town', U, { lit: 0.32, cols: [1.0, 0.82, 0.6], dark: 0.62 }); return m; });
  const rt = mulberry(5);
  for (let bx = -4; bx <= 4; bx++) for (let bz = -4; bz <= 4; bz++) {
    if (bx === 0 && bz === 0) continue;
    const cx = bx * 120, cz = bz * 100;
    const far = Math.max(Math.abs(bx), Math.abs(bz)) >= 3;
    const nb = 2 + Math.floor(rt() * 3);
    for (let k = 0; k < nb; k++) {
      const w = 18 + rt() * 30, d = 16 + rt() * 26, h = 7 + rt() * rt() * (far ? 70 : 22);
      const x = cx + (rt() - 0.5) * (100 - w - 20), z = cz + (rt() - 0.5) * (80 - d - 20);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tms[Math.floor(rt() * 4)]); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; town.add(m);
      // a roof slab with a little plant room on top, so the roofs are not bare boxes
      if (rt() < 0.6) { const r = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, 2.5, d * 0.3), tms[0]); r.position.set(x + (rt() - 0.5) * w * 0.4, h + 1.25, z + (rt() - 0.5) * d * 0.4); r.castShadow = true; town.add(r); }
    }
  }
  // jacarandas: purple-blue canopies on dark trunks, lining the streets
  const jac = new THREE.MeshStandardMaterial({ color: C('#7A5CBC'), roughness: 0.85 });
  jac.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vO;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float lf = vnoise3(vO * 5.) * 0.55 + vnoise3(vO * 17.) * 0.45; diffuseColor.rgb *= 0.5 + 0.8 * lf; if (lf < 0.4) discard;');
  };
  jac.customProgramCacheKey = () => 'jacaranda';
  const bark = new THREE.MeshStandardMaterial({ color: C('#2E241E'), roughness: 0.9 });
  const canG = new THREE.IcosahedronGeometry(1, 2), trG = new THREE.CylinderGeometry(0.18, 0.28, 4, 6);
  const trees = [];
  for (let i = -9; i <= 9; i++) for (const z of [-34, 34]) trees.push([i * 13 + (rt() - 0.5) * 3, z + (rt() - 0.5) * 2]);
  for (let i = -5; i <= 5; i++) for (const x of [-48, 48]) trees.push([x + (rt() - 0.5) * 2, i * 13]);
  const nC = trees.length * 7;
  const can = new THREE.InstancedMesh(canG, jac, nC), trk = new THREE.InstancedMesh(trG, bark, trees.length);
  can.castShadow = true; trk.castShadow = true;
  const o = new THREE.Object3D();
  trees.forEach(([x, z], i) => {
    o.position.set(x, 2, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); trk.setMatrixAt(i, o.matrix);
    for (let k = 0; k < 7; k++) {
      o.position.set(x + (rt() - 0.5) * 4.5, 4.8 + rt() * 2.2, z + (rt() - 0.5) * 4.5); o.scale.set(1.4 + rt() * 0.8, 0.9 + rt() * 0.5, 1.4 + rt() * 0.8); o.updateMatrix(); can.setMatrixAt(i * 7 + k, o.matrix);
    }
  });
  town.add(can, trk);
  // street lights (glow at night)
  const lampM = new THREE.MeshBasicMaterial({ color: C('#FFC27A') });
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 8, 6), lampM, 40);
  for (let i = 0; i < 40; i++) { o.position.set(-100 + i * 5.2, 6, (i % 2 ? 1 : -1) * 31); o.scale.setScalar(1); o.updateMatrix(); lamps.setMatrixAt(i, o.matrix); }
  town.add(lamps);

  // ---------------------------------------------------------------- the air (X-ray flow lines)
  const NA = 2600;
  const rf = mulberry(9);
  const seeds = Array.from({ length: NA }, () => ({ ph: rf(), x: (rf() - 0.5) * (L - 6), side: rf() < 0.5 ? -1 : 1, j: rf(), sz: 0.6 + rf() * 0.8, ci: Math.floor(rf() * CHIM.length), out: rf() }));
  const ag = new THREE.BufferGeometry();
  const AP = new Float32Array(NA * 3), AK = new Float32Array(NA * 2);
  ag.setAttribute('position', new THREE.BufferAttribute(AP, 3)); ag.setAttribute('aK', new THREE.BufferAttribute(AK, 2));
  const am = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0 }, uCold: { value: C('#4FB8FF') }, uWarm: { value: C('#FF9A4A') }, uPx: { value: 2600 } },
    vertexShader: `attribute vec2 aK; varying float vK; varying float vA; uniform float uPx;
      void main(){ vK = aK.x; vA = aK.y; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * 0.3 / -mv.z, 2., 18.); }`,
    fragmentShader: `uniform float uOp; uniform vec3 uCold, uWarm; varying float vK; varying float vA;
      void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r); vec3 c = mix(uCold, uWarm, vK);
        gl_FragColor = vec4(c * (1.4 + 2.5 * smoothstep(.2, 0., r)) * a * uOp * vA, 1.); }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const air = new THREE.Points(ag, am); air.frustumCulled = false; air.renderOrder = 5; group.add(air);

  function set({ night = 0, flowIn = 0, flowOut = 0, s = 0 }) {
    U.uNight.value = night; skyU.uNight.value = night * 0.92;
    am.uniforms.uOp.value = Math.max(flowIn, flowOut);
    lampM.color.set('#FFC27A').multiplyScalar(0.2 + 2.6 * night);
    for (let i = 0; i < NA; i++) {
      const d = seeds[i];
      const u = ((d.ph + s) % 1 + 1) % 1;
      let x, y, z, k, a;
      const zb = d.side * (GAP / 2 + Dp / 2);
      const ch = CHIM[d.ci];
      if (u < 0.3) {          // drawn in low down from the street
        const v = u / 0.3;
        x = d.x; y = 1.2 + 1.5 * d.j; z = zb + d.side * (Dp / 2 + 14 * (1 - v)) ; k = 0; a = flowIn * smooth(0, 0.15, v);
      } else if (u < 0.75) {  // up through the floors (cools the concrete, warms up)
        const v = (u - 0.3) / 0.45;
        x = d.x + (ch.x - d.x) * smooth(0.6, 1, v); y = 2.5 + v * (HT + 3); z = zb + d.side * (Dp / 2) * (1 - v) * 0.6 + (ch.z - zb) * smooth(0.7, 1, v);
        k = smooth(0.2, 0.9, v); a = Math.max(flowIn, flowOut) * 0.85;
      } else {                // out of a chimney top, drifting off
        const v = (u - 0.75) / 0.25;
        x = ch.x + v * 6 + Math.sin(d.j * 20 + v * 4) * 0.6 * v; y = ch.y + v * 10; z = ch.z + Math.cos(d.j * 17 + v * 3) * 0.6 * v;
        k = 1; a = flowOut * (1 - v);
      }
      AP[i * 3] = x; AP[i * 3 + 1] = y; AP[i * 3 + 2] = z; AK[i * 2] = k; AK[i * 2 + 1] = a * d.sz;
    }
    ag.attributes.position.needsUpdate = true; ag.attributes.aK.needsUpdate = true;
  }
  return { group, sky, skyU, set, CHIM, HT, U, air, building: B };
}
