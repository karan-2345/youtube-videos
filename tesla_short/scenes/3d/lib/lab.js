// scenes/3d/lib/lab.js -- Tesla's laboratory on East Houston Street, New York, 1898 (a reconstruction): a loft floor
// with worn oak planks, painted brick walls, tall arched windows onto the night city, a timber ceiling on joists, a
// riveted iron H-beam column in the middle (the oscillator is clamped to it), a long workbench with glass bulbs, coils,
// beakers and tools, a dynamo with a flywheel, a big Tesla coil with a copper secondary and a toroid, shelves of
// bottles, a chalkboard, crates, glowing vacuum tubes on wires, a hanging lamp that swings, and a door to the stairs.
// Everything that can rattle rattles with `shake` (bottles hop, the lamp swings, dust falls from the joists).
//   Local frame: floor y = 0; the column at the origin, its front flange facing +z; windows on the -x wall; the door
//   on the +x wall; the bench along the back (-z).
//   buildLab() -> { group, set({ t, shake, lampSwing, door, tubes, dust }), column: { flangeZ }, lamp, doorPivot, U }
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { mergeGeo } from './oscillator.js';

export const ROOM = { x0: -7, x1: 7, z0: -5, z1: 4.5, h: 4.4 };
export const FLANGE_Z = 0.11;

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildLab() {
  const group = new THREE.Group();
  const U = { uShake: { value: 0 }, uT: { value: 0 } };
  const R = mulberry(41);
  const { x0, x1, z0, z1, h } = ROOM;

  // ================================================================ floor: worn oak planks, oil stains, a gloss where feet go
  const floorMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), {
    vHead: 'varying vec3 vWf;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWf = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWf; float fGloss = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vWf.xz; p.y -= 0.0;
      float row = floor(p.y / 0.15); float off = fract(sin(row * 12.7) * 437.5) * 3.;
      float seg = floor((p.x + off) / 2.4); float hh = fract(sin(row * 7.1 + seg * 3.3) * 4375.5);
      float gx = fract((p.x + off) / 2.4), gy = fract(p.y / 0.15);
      vec3 wood = mix(vec3(0.15, 0.10, 0.07), vec3(0.27, 0.19, 0.13), hh);
      float grain = vnoise(vec2((p.x + off) * 1.6, p.y * 60. + hh * 10.)) * 0.6 + vnoise(vec2((p.x + off) * 9., p.y * 140.)) * 0.4;
      wood *= 0.75 + 0.45 * grain;
      float seam = smoothstep(0.0, 0.03, gy) * smoothstep(1.0, 0.97, gy) * smoothstep(0.0, 0.004, gx) * smoothstep(1.0, 0.996, gx);
      wood *= 0.35 + 0.65 * seam;
      float stain = smoothstep(0.55, 0.75, fbm(p * 0.6 + 7.)) * 0.55;
      wood = mix(wood, vec3(0.05, 0.035, 0.025), stain);
      float wear = smoothstep(2.6, 0.4, length(p - vec2(0.3, 1.2)));
      wood = mix(wood, wood * 1.25 + 0.03, wear * 0.5);
      fGloss = stain * 0.5 + wear * 0.25;
      diffuseColor.rgb = wood;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = 0.72 - fGloss;' },
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), floorMat);
  floor.receiveShadow = true; group.add(floor);

  // ================================================================ walls: painted brick, flaking to red, soot above the lamps
  const wallMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), {
    vHead: 'varying vec3 vWw; varying vec3 vNw;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWw = (modelMatrix * vec4(transformed, 1.)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWw; varying vec3 vNw;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 n = normalize(vNw); float al = abs(n.x) > 0.5 ? vWw.z : vWw.x;
      vec2 p = vec2(al, vWw.y);
      vec2 sz = vec2(0.205, 0.068); float row = floor(p.y / sz.y); float px = p.x + mod(row, 2.) * 0.1025;
      vec2 f = fract(vec2(px, p.y) / sz) - 0.5; vec2 e = (0.5 - abs(f)) * sz;
      float mortar = smoothstep(0.003, 0.007, min(e.x, e.y));
      float hb = fract(sin(dot(floor(vec2(px, p.y) / sz), vec2(12.9898, 78.233))) * 43758.5453);
      // two-tone paint: a dark green dado to 1.3 m under a cream upper wall, a black line between
      float dado = 1. - smoothstep(1.29, 1.31, vWw.y);
      vec3 paint = mix(vec3(0.70, 0.69, 0.63), vec3(0.085, 0.17, 0.15), dado) * (0.9 + 0.1 * hb);
      paint *= 1. - 0.75 * (1. - smoothstep(0.0, 0.03, abs(vWw.y - 1.33)));
      vec3 brick = mix(vec3(0.30, 0.13, 0.09), vec3(0.40, 0.19, 0.13), hb);
      float flake = smoothstep(0.73, 0.76, fbm(p * vec2(3.2, 4.0) + 3.)) * smoothstep(0.2, 1.4, abs(vWw.y - 2.2)) * 0.75;
      vec3 col = mix(paint, brick, flake);
      col *= mix(0.6, 1.0, mortar);
      col *= 0.82 + 0.18 * vnoise(p * 3.);
      col *= 1. - 0.45 * smoothstep(2.6, 4.4, vWw.y);                           // soot near the ceiling
      col *= 1. - 0.25 * smoothstep(0.6, 0.0, vWw.y);                           // scuffs at the skirting
      col = mix(col, col * vec3(0.8, 0.75, 0.6), smoothstep(0.5, 0.9, vnoise(vec2(al * 2.5, vWw.y * 0.15))) * 0.5);   // damp streaks
      diffuseColor.rgb = col;` },
  });
  const W = [];
  // back wall, front wall, right wall (with a door opening), left wall with three arched window openings
  const wallBox = (cx, cy, cz, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(cx, cy, cz); W.push(g); };
  wallBox(0, h / 2, z0 - 0.15, x1 - x0 + 0.6, h, 0.3);
  wallBox(0, h / 2, z1 + 0.15, x1 - x0 + 0.6, h, 0.3);
  // right wall with a door at z = 1.6 (1.1 wide, 2.3 tall)
  const DOOR = { z: 1.6, w: 1.1, hh: 2.3 };
  wallBox(x1 + 0.15, h / 2, (z0 + DOOR.z - DOOR.w / 2) / 2, 0.3, h, DOOR.z - DOOR.w / 2 - z0);
  wallBox(x1 + 0.15, h / 2, (DOOR.z + DOOR.w / 2 + z1) / 2, 0.3, h, z1 - DOOR.z - DOOR.w / 2);
  wallBox(x1 + 0.15, (DOOR.hh + h) / 2, DOOR.z, 0.3, h - DOOR.hh, DOOR.w);
  // left wall: windows at z = -3, 0, 3 (1.5 wide, sill 0.9, top 3.6 with an arch)
  const WINZ = [-3.0, 0.0, 3.0], WW = 1.5, SILL = 0.9, WTOP = 3.3;
  let zc = z0;
  for (const wz of WINZ) { wallBox(x0 - 0.15, h / 2, (zc + wz - WW / 2) / 2, 0.3, h, wz - WW / 2 - zc); zc = wz + WW / 2; }
  wallBox(x0 - 0.15, h / 2, (zc + z1) / 2, 0.3, h, z1 - zc);
  for (const wz of WINZ) {
    wallBox(x0 - 0.15, SILL / 2, wz, 0.3, SILL, WW);
    // above the window: an arch (stepped blocks approximate the curve)
    for (let k = 0; k < 12; k++) { const a0 = k / 12 * Math.PI, a1 = (k + 1) / 12 * Math.PI; const zz = wz - Math.cos((a0 + a1) / 2) * WW / 2;
      const y = WTOP + Math.sin((a0 + a1) / 2) * WW / 2 * 0.5; const wseg = WW / 12 + 0.01; wallBox(x0 - 0.15, (y + h) / 2, zz, 0.3, h - y, wseg); }
  }
  const walls = new THREE.Mesh(mergeGeo(W), wallMat); walls.receiveShadow = true; walls.castShadow = true; group.add(walls);

  // ================================================================ ceiling: boards on joists; an iron girder on the column
  const woodMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }), {
    vHead: 'varying vec3 vWc2;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWc2 = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWc2;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float g = vnoise(vec2(vWc2.x * 2. + vWc2.z * 0.3, vWc2.y * 40. + vWc2.z * 30.)) * 0.5 + vnoise(vWc2.xz * vec2(3., 20.)) * 0.5;
      diffuseColor.rgb *= vec3(0.36, 0.25, 0.16) * (0.65 + 0.6 * g) / max(diffuseColor.r, 0.001) * diffuseColor.r;
      diffuseColor.rgb *= 1. - 0.35 * smoothstep(0.6, 0.9, fbm(vWc2.xz * 0.8));` },
  });
  const C = [];
  const ceil = new THREE.BoxGeometry(x1 - x0, 0.05, z1 - z0); ceil.translate(0, h + 0.025, (z0 + z1) / 2); C.push(ceil);
  for (let z = z0 + 0.3; z < z1; z += 0.62) { const j = new THREE.BoxGeometry(x1 - x0, 0.24, 0.08); j.translate(0, h - 0.12, z); C.push(j); }
  const ceilMesh = new THREE.Mesh(mergeGeo(C), woodMat); ceilMesh.receiveShadow = true; group.add(ceilMesh);

  // ================================================================ the iron H-beam column (riveted), and the girder across
  const ironMat = patch(new THREE.MeshStandardMaterial({ color: '#2A3038', metalness: 0.7, roughness: 0.55 }), {
    vHead: 'varying vec3 vWi;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWi = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWi; float iRust = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = fbm(vWi.xy * vec2(6., 2.) + vWi.z * 4.);
      iRust = smoothstep(0.64, 0.86, n) * 0.5 + 0.2 * smoothstep(0.5, 0.0, vWi.y);
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.4 * vnoise(vWi.xy * 40.)), vec3(0.26, 0.12, 0.06), iRust);
      diffuseColor.rgb *= 0.85 + 0.25 * smoothstep(0.3, 0.7, vnoise(vec2(vWi.x * 3. + vWi.z * 3., vWi.y * 0.6)));`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.42, 0.9, iRust); ' },
  });
  ironMat.metalness = 0.2;   // painted iron: the paint is what reflects
  const Hc = [];
  const FW = 0.26, FT = 0.018, WEB = 0.012, D = FLANGE_Z * 2;
  for (const sz of [-1, 1]) { const f = new THREE.BoxGeometry(FW, h, FT); f.translate(0, h / 2, sz * (D / 2 - FT / 2)); Hc.push(f); }
  const web = new THREE.BoxGeometry(WEB, h, D - FT * 2); web.translate(0, h / 2, 0); Hc.push(web);
  // base plate and cap
  const bp = new THREE.BoxGeometry(0.46, 0.04, 0.46); bp.translate(0, 0.02, 0); Hc.push(bp);
  const capP = new THREE.BoxGeometry(0.4, 0.03, 0.34); capP.translate(0, h - 0.27, 0); Hc.push(capP);
  // the girder along x under the joists
  const gTop = new THREE.BoxGeometry(x1 - x0, FT, 0.22); gTop.translate(0, h - 0.24 + FT / 2, 0); Hc.push(gTop);
  const gBot = new THREE.BoxGeometry(x1 - x0, FT, 0.22); gBot.translate(0, h - 0.6, 0); Hc.push(gBot);
  const gWeb = new THREE.BoxGeometry(x1 - x0, 0.36, WEB); gWeb.translate(0, h - 0.42, 0); Hc.push(gWeb);
  // rivets: rows down both flange edges and round the base
  const rivet = (x, y, z, axis) => { const r2 = new THREE.SphereGeometry(0.011, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2); if (axis === 'z') r2.rotateX(Math.PI / 2 * Math.sign(z)); r2.translate(x, y, z); Hc.push(r2); };
  for (let y = 0.25; y < h - 0.4; y += 0.16) for (const sx of [-1, 1]) for (const sz of [-1, 1]) rivet(sx * (FW / 2 - 0.03), y, sz * D / 2, 'z');
  for (let x = x0 + 0.2; x < x1; x += 0.25) for (const sz of [-1, 1]) rivet(x, h - 0.6 - FT / 2, sz * 0.08, 'y');
  const column = new THREE.Mesh(mergeGeo(Hc), ironMat); column.castShadow = true; column.receiveShadow = true; group.add(column);

  // ================================================================ the workbench and what's on it
  const benchMat = woodMat;
  const Bn = [];
  const top = new THREE.BoxGeometry(5.0, 0.07, 1.0); top.translate(-1.0, 0.92, -3.9); Bn.push(top);
  for (const lx of [-3.3, -1.0, 1.3]) for (const lz of [-4.3, -3.5]) { const l = new THREE.BoxGeometry(0.08, 0.9, 0.08); l.translate(lx, 0.45, lz); Bn.push(l); }
  const shelf = new THREE.BoxGeometry(4.8, 0.03, 0.8); shelf.translate(-1.0, 0.25, -3.9); Bn.push(shelf);
  // wall shelves above the bench
  for (const sy of [1.75, 2.35]) { const s = new THREE.BoxGeometry(4.6, 0.035, 0.3); s.translate(-1.0, sy, z0 + 0.15); Bn.push(s); }
  // crates
  for (const [cx, cz, s] of [[5.6, -0.6, 0.55], [5.9, 0.1, 0.45], [5.5, -0.1, 0.4], [-5.8, 2.0, 0.6], [-5.2, 2.4, 0.42]]) {
    const cb = new THREE.BoxGeometry(s, s * 0.8, s); cb.translate(cx, s * 0.4 + (cx === 5.5 ? 0.44 : 0), cz); Bn.push(cb);
  }
  // a stool and a chair
  const st = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16); st.translate(0.7, 0.66, -3.0); Bn.push(st);
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; const l = new THREE.CylinderGeometry(0.018, 0.022, 0.66, 6); l.rotateZ(0.08 * Math.cos(a)); l.rotateX(0.08 * Math.sin(a)); l.translate(0.7 + Math.cos(a) * 0.13, 0.33, -3.0 + Math.sin(a) * 0.13); Bn.push(l); }
  const benchMesh = new THREE.Mesh(mergeGeo(Bn), benchMat); benchMesh.castShadow = true; benchMesh.receiveShadow = true; group.add(benchMesh);

  // glassware: bottles, flasks and jars as instanced pieces that rattle (each has a rest position and a hop phase)
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#BFE0D8', metalness: 0, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.6 });
  const amberMat = new THREE.MeshPhysicalMaterial({ color: '#6A3410', metalness: 0, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.8, envMapIntensity: 1.4 });
  const bottleGeo = mergeGeo([new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16).translate(0, 0.08, 0), new THREE.SphereGeometry(0.045, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.16, 0), new THREE.CylinderGeometry(0.014, 0.016, 0.07, 10).translate(0, 0.2, 0)]);
  const flaskGeo = mergeGeo([new THREE.SphereGeometry(0.07, 18, 12).scale(1, 0.85, 1).translate(0, 0.065, 0), new THREE.CylinderGeometry(0.016, 0.018, 0.12, 10).translate(0, 0.17, 0)]);
  const items = [];
  for (let k = 0; k < 16; k++) items.push({ geo: k % 3 === 0 ? 'flask' : 'bottle', amber: k % 4 === 1, x: -3.2 + k * 0.29 + R() * 0.1, y: 0.955, z: -3.75 - R() * 0.3, s: 0.8 + R() * 0.5 });
  for (const sy of [1.77, 2.37]) for (let k = 0; k < 13; k++) items.push({ geo: R() < 0.3 ? 'flask' : 'bottle', amber: R() < 0.45, x: -3.1 + k * 0.33 + R() * 0.08, y: sy + 0.018, z: z0 + 0.18 + R() * 0.05, s: 0.7 + R() * 0.6 });
  const glassI = { bottle: [], flask: [] }, amberI = { bottle: [], flask: [] };
  items.forEach((it, i) => { it.i = i; it.ph = R() * 10; (it.amber ? amberI : glassI)[it.geo].push(it); });
  const instGroups = [];
  for (const [set, mat] of [[glassI, glassMat], [amberI, amberMat]]) for (const kind of ['bottle', 'flask']) {
    const list = set[kind]; if (!list.length) continue;
    const m = new THREE.InstancedMesh(kind === 'bottle' ? bottleGeo : flaskGeo, mat, list.length);
    m.castShadow = false; m.frustumCulled = false; group.add(m); instGroups.push({ m, list });
  }
  // liquid in the flasks (glowing a little: a chemist's green and an electric blue)
  // vacuum bulbs on the bench (Tesla's lamps): glowing glass spheres with filaments
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#BFD8FF', emissiveIntensity: 2.2, roughness: 0.2 });
  const bulbs = [];
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), bulbMat); b.position.set(-2.7 + k * 0.55, 1.12, -4.15); group.add(b); bulbs.push(b);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 12), new THREE.MeshStandardMaterial({ color: '#2A2420', roughness: 0.5, metalness: 0.4 })); base.position.set(b.position.x, 0.995, -4.15); group.add(base);
  }
  // copper coils on the bench
  const coilMat = new THREE.MeshPhysicalMaterial({ color: '#B8643C', metalness: 1, roughness: 0.3 });
  for (const [cx, cz, r] of [[0.4, -3.7, 0.16], [0.9, -4.05, 0.11], [-0.2, -4.1, 0.13]]) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 10, 32), coilMat); coil.rotation.x = Math.PI / 2; coil.position.set(cx, 0.99, cz); coil.castShadow = true; group.add(coil);
  }

  // ================================================================ the dynamo with its flywheel (left back) and the Tesla coil (right back)
  const dyn = new THREE.Group(); dyn.position.set(-4.6, 0, -3.2); group.add(dyn);
  const dynIron = new THREE.MeshStandardMaterial({ color: '#1E2A26', metalness: 0.6, roughness: 0.45 });
  dyn.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.9).translate(0, 0.125, 0), ironMat));
  dyn.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 32).rotateX(Math.PI / 2).translate(0, 0.72, 0), dynIron));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const c2 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 8, 16), coilMat); c2.position.set(Math.cos(a) * 0.42, 0.72 + Math.sin(a) * 0.42, 0); c2.rotation.set(0, Math.PI / 2, a); dyn.add(c2); }
  const fly = new THREE.Group(); fly.position.set(0, 0.72, 0.62); dyn.add(fly);
  fly.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 12, 48), dynIron));
  for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.04), dynIron); s.rotation.z = k / 6 * Math.PI; fly.add(s); }
  fly.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 16).rotateX(Math.PI / 2), coilMat));
  dyn.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const coilG = new THREE.Group(); coilG.position.set(4.4, 0, -3.1); group.add(coilG);
  const secTex = canvasTex(64, 1024, (c, w, hh) => { for (let y = 0; y < hh; y += 4) { c.fillStyle = y % 8 ? '#C9784A' : '#8A4A2A'; c.fillRect(0, y, w, 3); c.fillStyle = '#4A2A18'; c.fillRect(0, y + 3, w, 1); } });
  secTex.wrapS = secTex.wrapT = THREE.RepeatWrapping; secTex.repeat.set(1, 2);
  coilG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.5, 32).translate(0, 0.25, 0), benchMat));
  const sec = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.1, 40, 1, true).translate(0, 1.55, 0), new THREE.MeshPhysicalMaterial({ map: secTex, metalness: 0.9, roughness: 0.32 }));
  coilG.add(sec);
  const prim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 48), coilMat); prim.rotation.x = Math.PI / 2; prim.position.y = 0.62; coilG.add(prim);
  for (let k = 1; k < 4; k++) { const p2 = prim.clone(); p2.scale.setScalar(1 - k * 0.12); p2.position.y = 0.62 + k * 0.05; coilG.add(p2); }
  const toroid = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 24, 64), new THREE.MeshPhysicalMaterial({ color: '#C8CCD2', metalness: 1, roughness: 0.18 })); toroid.rotation.x = Math.PI / 2; toroid.position.y = 2.75; coilG.add(toroid);
  coilG.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // a faint violet corona round the toroid
  const corona = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.24, 16, 48), new THREE.ShaderMaterial({
    uniforms: { uT: U.uT, uA: { value: 0.6 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uT, uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(max(1. - abs(dot(vN, vV)), 0.), 3.); float fl = 0.7 + 0.3 * sin(uT * 37.) * sin(uT * 23.); gl_FragColor = vec4(vec3(0.6, 0.45, 1.0) * f * uA * fl * 1.5, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  corona.rotation.x = Math.PI / 2; corona.position.y = 2.75; coilG.add(corona);

  // ================================================================ the chalkboard (on the back wall, right of the shelves)
  const chalk = canvasTex(1024, 640, (c, w, hh) => {
    c.fillStyle = '#1C2420'; c.fillRect(0, 0, w, hh);
    for (let k = 0; k < 4000; k++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; c.fillRect(Math.random() * w, Math.random() * hh, 3, 2); }
    c.strokeStyle = 'rgba(235,235,225,0.85)'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); for (let x = 60; x < 960; x += 4) { const y = 220 + Math.sin(x / 34) * 70 * Math.min(1, x / 500); x === 60 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
    c.beginPath(); c.moveTo(60, 220); c.lineTo(960, 220); c.stroke();
    c.font = 'italic 46px Georgia'; c.fillStyle = 'rgba(235,235,225,0.85)';
    c.fillText('resonance', 90, 420); c.fillText('f = f₀', 520, 420); c.font = 'italic 34px Georgia'; c.fillText('N.T.  1898', 760, 560);
    c.beginPath(); c.arc(300, 520, 60, 0, Math.PI * 1.6); c.stroke();
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.25), new THREE.MeshStandardMaterial({ map: chalk, roughness: 0.95 }));
  board.position.set(3.0, 1.9, z0 + 0.02); group.add(board);
  const frame = new THREE.Mesh(mergeGeo([new THREE.BoxGeometry(2.1, 0.06, 0.05).translate(0, 0.65, 0), new THREE.BoxGeometry(2.1, 0.06, 0.05).translate(0, -0.65, 0), new THREE.BoxGeometry(0.06, 1.36, 0.05).translate(-1.03, 0, 0), new THREE.BoxGeometry(0.06, 1.36, 0.05).translate(1.03, 0, 0)]), benchMat);
  frame.position.copy(board.position); group.add(frame);

  // ================================================================ the windows: frames, glass, the night city outside
  const winFrameMat = new THREE.MeshStandardMaterial({ color: '#2A2622', roughness: 0.6 });
  for (const wz of WINZ) {
    const F = [];
    for (const zz of [-WW / 2, 0, WW / 2]) { const b = new THREE.BoxGeometry(0.08, WTOP - SILL, 0.06); b.translate(0, (SILL + WTOP) / 2, wz + zz); F.push(b); }
    for (const yy of [SILL, 1.7, 2.5, WTOP]) { const b = new THREE.BoxGeometry(0.08, 0.06, WW); b.translate(0, yy, wz); F.push(b); }
    const fm = new THREE.Mesh(mergeGeo(F), winFrameMat); fm.position.x = x0 - 0.05; fm.castShadow = true; group.add(fm);
  }
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.ShaderMaterial({
    uniforms: { uT: U.uT },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 p = vUv * vec2(30., 14.);
        vec3 sky = mix(vec3(0.05, 0.07, 0.16), vec3(0.012, 0.016, 0.05), smoothstep(4., 13., p.y));
        sky += vec3(0.18, 0.12, 0.08) * smoothstep(7., 3., p.y) * 0.4;
        // rooftops and water towers across the street
        float bx = floor(p.x / 2.3); float bh = 3.5 + h(vec2(bx, 1.)) * 3.5;
        float b = step(p.y, bh);
        vec3 col = sky;
        if (b > 0.5) { col = vec3(0.012, 0.012, 0.02);
          vec2 wc = vec2(fract(p.x / 0.55), fract(p.y / 0.8)); vec2 wi = floor(vec2(p.x / 0.55, p.y / 0.8));
          float lit = step(0.72, h(wi)) * step(0.2, wc.x) * step(wc.x, 0.75) * step(0.2, wc.y) * step(wc.y, 0.8);
          col += vec3(1.0, 0.62, 0.28) * lit * (0.5 + 0.5 * h(wi + 3.)) * 1.4; }
        float tw = step(abs(fract(p.x / 7.1) - 0.5) * 7.1, 0.45) * step(bh, p.y) * step(p.y, bh + 1.0); col = mix(col, vec3(0.01), tw);
        // stars
        col += vec3(0.8, 0.85, 1.0) * step(0.997, h(floor(p * 18.))) * smoothstep(8., 11., p.y);
        gl_FragColor = vec4(col * 1.3, 1.); }`,
  }));
  outside.position.set(x0 - 4.0, 3.0, 0); outside.rotation.y = Math.PI / 2; group.add(outside);

  // ================================================================ hanging things: the swinging lamp over the column, glowing tubes on wires
  const lamp = new THREE.Group(); lamp.position.set(0.55, h, 1.0); group.add(lamp);
  const cordLen = 1.75;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, cordLen, 6).translate(0, -cordLen / 2, 0), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.6 })); lamp.add(cord);
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#1F3A2E', metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.3, 0.2, 32, 1, true).translate(0, -cordLen - 0.06, 0), shadeMat); shade.castShadow = true; lamp.add(shade);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.295, 0.195, 32, 1, true).translate(0, -cordLen - 0.06, 0), new THREE.MeshStandardMaterial({ color: '#E8E0C8', roughness: 0.6, side: THREE.BackSide })); lamp.add(inner);
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12).translate(0, -cordLen - 0.13, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFC27A', emissiveIntensity: 9 })); lamp.add(lampBulb);
  const lampLight = new THREE.SpotLight('#FFC27A', 30, 9, 0.95, 0.55, 1.6);
  lampLight.position.set(0, -cordLen - 0.13, 0); lamp.add(lampLight); lamp.add(lampLight.target); lampLight.target.position.set(0, -cordLen - 2, 0);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0004; lampLight.shadow.normalBias = 0.02; lampLight.shadow.camera.near = 0.1;
  // the tubes (Tesla's wireless lamps): long glass tubes glowing violet-white, hung on wires across the room
  const tubeMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#B9A8FF', emissiveIntensity: 3.2 });
  const tubes = [];
  for (const [tx, tz, len] of [[-3.0, -1.5, 1.3], [2.6, -1.8, 1.1], [-2.2, 2.4, 1.2]]) {
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 12).rotateZ(Math.PI / 2), tubeMat); tb.position.set(tx, 3.25, tz); group.add(tb); tubes.push(tb);
    for (const s of [-1, 1]) { const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, h - 3.25, 4).translate(0, (h - 3.25) / 2, 0), cord.material); w2.position.set(tx + s * len / 2 * 0.9, 3.25, tz); group.add(w2); }
    const pl = new THREE.PointLight('#A898FF', 1.8, 6, 1.5); pl.position.set(tx, 3.15, tz); group.add(pl);
  }
  // the door (hinged at its -z edge), with a glass pane; lantern light spills through when it opens
  const doorPivot = new THREE.Group(); doorPivot.position.set(x1 + 0.02, 0, DOOR.z - DOOR.w / 2); group.add(doorPivot);
  const doorMesh = new THREE.Mesh(mergeGeo([new THREE.BoxGeometry(0.05, DOOR.hh - 0.02, DOOR.w - 0.02).translate(0, DOOR.hh / 2, DOOR.w / 2),
    new THREE.BoxGeometry(0.07, 0.08, 0.1).translate(-0.04, 1.05, DOOR.w - 0.12)]), benchMat);
  doorMesh.castShadow = true; doorPivot.add(doorMesh);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.7), new THREE.MeshStandardMaterial({ color: '#0A0C10', emissive: '#FFB060', emissiveIntensity: 0, roughness: 0.1 }));
  pane.rotation.y = -Math.PI / 2; pane.position.set(-0.03, 1.65, DOOR.w / 2); doorPivot.add(pane);
  const stairLight = new THREE.PointLight('#FFB060', 0, 10, 1.4); stairLight.position.set(x1 + 1.2, 1.6, DOOR.z); group.add(stairLight);
  const stairWall = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({ color: '#4A3A2E', roughness: 0.9 })); stairWall.rotation.y = -Math.PI / 2; stairWall.position.set(x1 + 2.0, 2, DOOR.z); group.add(stairWall);

  // ================================================================ dust: motes in the air, and grit falling from the joists when it shakes
  const ND = 1400;
  const dustGeo = new THREE.InstancedBufferGeometry(); dustGeo.copy(new THREE.PlaneGeometry(1, 1)); dustGeo.instanceCount = ND;
  const aD = new Float32Array(ND * 4); for (let i = 0; i < ND; i++) { aD[i * 4] = x0 + R() * (x1 - x0); aD[i * 4 + 1] = R(); aD[i * 4 + 2] = z0 + R() * (z1 - z0); aD[i * 4 + 3] = R(); }
  dustGeo.setAttribute('aD', new THREE.InstancedBufferAttribute(aD, 4));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uT: U.uT, uFall: { value: 0 }, uMotes: { value: 1 }, uLampPos: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 aD; uniform float uT, uFall, uMotes; uniform vec3 uLampPos; varying float vA; varying vec2 vUv; varying float vL;
      void main(){ vUv = uv; vec3 c; float sz;
        if (aD.w < 0.55) {            // motes drifting (period: the loop is seamless because the drift is a slow circle)
          float a = uT * 0.08 + aD.w * 40.;
          c = vec3(aD.x + sin(a) * 0.3, 0.3 + aD.y * 3.8 + sin(a * 0.7) * 0.15, aD.z + cos(a) * 0.3);
          sz = 0.006 + aD.w * 0.01; vA = uMotes * 0.8;
        } else {                     // grit falling from the ceiling while it shakes
          float life = fract(uT * (0.55 + aD.y * 0.5) + aD.y * 7.);
          c = vec3(aD.x * 0.5, ${h.toFixed(2)} - 0.25 - life * life * ${h.toFixed(2)} * 1.3, aD.z * 0.5);
          sz = 0.008 + 0.012 * aD.y; vA = uFall * step(0.05, c.y) * (1. - life) * 1.4;
        }
        float d = distance(c, uLampPos); vL = 0.25 + 2.5 / (1. + d * d * 2.);
        vec4 mv = modelViewMatrix * vec4(c, 1.); mv.xy += position.xy * sz;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying vec2 vUv; varying float vL;
      void main(){ float r = length(vUv - .5); float a = smoothstep(.5, .1, r) * vA; gl_FragColor = vec4(vec3(1.0, 0.86, 0.68) * vL * a, a * 0.8); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Mesh(dustGeo, dustMat); dust.frustumCulled = false; group.add(dust);

  // window light: the city's blue glow through the windows (no shadow), a warm hemisphere bounce
  const moon = new THREE.DirectionalLight('#6F8CFF', 0.95); moon.position.set(-8, 5, 1); moon.target.position.set(0, 0, 0); group.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight('#4A5270', '#2A1C14', 0.35); group.add(hemi);
  const fill = new THREE.PointLight('#FFB070', 2.5, 12, 1.2); fill.position.set(-1.0, 1.6, -3.4); group.add(fill);   // the bench's own lamp glow
  const rim = new THREE.PointLight('#7C9CFF', 2.2, 6, 1.5); rim.position.set(-1.3, 2.4, -1.7); group.add(rim);      // moonlight bounce behind the column (a cool rim)
  const key = new THREE.PointLight('#FFC890', 3.0, 7, 1.5); key.position.set(-1.6, 2.1, 2.6); group.add(key);          // a lamp on the front table (lights faces)

  // ================================================================ per frame
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
  /** o: { t, shake 0..1, lampSwing (rad amplitude), lampPhase, door 0..1, dust 0..1 } */
  function set(o) {
    const t = o.t ?? 0, sh = o.shake ?? 0;
    U.uT.value = t; U.uShake.value = sh;
    // glassware rattles: little hops and twists, the higher shelves more
    for (const { m, list } of instGroups) {
      list.forEach((it, k) => {
        const hop = sh * Math.max(0, Math.sin(t * 31 + it.ph * 7)) * (0.004 + 0.01 * sh) * (it.y > 1.5 ? 1.5 : 1);
        const walk = sh * sh * 0.04 * Math.sin(t * 0.9 + it.ph);
        E.set(sh * 0.08 * Math.sin(t * 27 + it.ph), it.ph, sh * 0.08 * Math.sin(t * 23 + it.ph * 2));
        Q.setFromEuler(E); P.set(it.x + walk, it.y + hop, it.z + walk * 0.3);
        M.compose(P, Q, S1.set(it.s, it.s, it.s)); m.setMatrixAt(k, M);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    // the hanging lamp: a pendulum (its swing set from outside), a little shiver on top
    const sw = o.lampSwing ?? 0, lp = o.lampPhase ?? 0;
    lamp.rotation.set(sw * Math.sin(lp) + sh * 0.01 * Math.sin(t * 29), 0, sw * 0.35 * Math.cos(lp * 0.9 + 0.4));
    lamp.updateMatrixWorld(true);
    dustMat.uniforms.uLampPos.value.set(0, -cordLen - 0.13, 0).applyMatrix4(lamp.matrixWorld).sub(group.position);
    dustMat.uniforms.uFall.value = o.dust ?? sh;
    fly.rotation.z = -t * 2.2;
    for (const b of bulbs) b.material.emissiveIntensity = 2.0 + 0.4 * Math.sin(t * 13);
    tubeMat.emissiveIntensity = 3.0 + 0.25 * Math.sin(t * 9.3) + (sh > 0.5 ? 0.8 * Math.max(0, Math.sin(t * 41)) * (sh - 0.5) : 0);
    corona.material.uniforms.uA.value = 0.5 + 0.3 * Math.sin(t * 2.1);
    // the door
    const d = o.door ?? 0;
    doorPivot.rotation.y = -d * 1.75;
    stairLight.intensity = 18 * Math.min(1, d * 3);
    pane.material.emissiveIntensity = 0.5;
  }
  return { group, set, lamp, lampLight, lampBulb, doorPivot, door: DOOR, U, column, dust, tubeMat, bulbMat, items, outside, ROOM, cordLen, coil: coilG };
}
