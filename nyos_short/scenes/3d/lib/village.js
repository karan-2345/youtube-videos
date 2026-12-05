// scenes/3d/lib/village.js -- villages in the valley below the lake (generic Grassfields houses, not a survey):
// square mud-brick houses under tall thatch, round huts with conical thatch, a few houses with zinc roofs;
// lantern-lit windows at night; banana plants and fences; zebu cattle that sleep in the fields.
import * as THREE from 'three';
import { mulberry, vnoise, patch } from './common.js';
import { colorize, merge, blobGeo } from './land.js';

function box(w, h, d, x, y, z, hex) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return colorize(g.toNonIndexed(), hex); }
function nonIdx(g) { return g.index ? g.toNonIndexed() : g; }

// ---- house types, built at the origin (y = 0 = ground), +z = front
function squareHouse(rnd) {
  const w = 5 + rnd() * 1.6, d = 4.6 + rnd() * 1.2, h = 2.6;
  const walls = [nonIdx(colorize(new THREE.BoxGeometry(w, h + 1, d).translate(0, (h - 1) / 2, 0), '#FFFFFF'))];
  const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.82, 3.4, 4, 1, true); roof.rotateY(Math.PI / 4); roof.scale(1, 1, d / w); roof.translate(0, h + 1.65, 0);
  return { walls, roof: [nonIdx(colorize(roof, '#FFFFFF'))], door: [0, 1.0, d / 2 + 0.02, 0.95, 1.95], win: [[w * 0.3, 1.45, d / 2 + 0.03, 0.6, 0.55]], w, d, roofKind: 0 };
}
function roundHut(rnd) {
  const r = 2.3 + rnd() * 0.7, h = 2.3;
  const walls = [nonIdx(colorize(new THREE.CylinderGeometry(r, r * 1.03, h + 1, 18, 1).translate(0, (h - 1) / 2, 0), '#FFFFFF'))];
  const roof = new THREE.ConeGeometry(r * 1.32, 3.3, 20, 1, true); roof.translate(0, h + 1.6, 0);
  return { walls, roof: [nonIdx(colorize(roof, '#FFFFFF'))], door: [0, 0.95, r + 0.02, 0.9, 1.85], win: [], w: 2 * r, d: 2 * r, roofKind: 0 };
}
function zincHouse(rnd) {
  const w = 7 + rnd() * 2, d = 5 + rnd(), h = 2.7;
  const walls = [nonIdx(colorize(new THREE.BoxGeometry(w, h + 1, d).translate(0, (h - 1) / 2, 0), '#FFFFFF'))];
  // gable: two sloped sheets + gable triangles
  const pitch = 1.5, ov = 0.45;
  const sheet = (s) => { const g = new THREE.PlaneGeometry(w + 2 * ov, Math.hypot(d / 2 + ov, pitch), 1, 1); g.rotateX(-Math.PI / 2 + s * Math.atan2(pitch, d / 2 + ov)); g.translate(0, h + pitch / 2, s * (d / 2 + ov) / 2); return g; };
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([w / 2, h, -d / 2, w / 2, h, d / 2, w / 2, h + pitch, 0, -w / 2, h, d / 2, -w / 2, h, -d / 2, -w / 2, h + pitch, 0], 3));
  tri.computeVertexNormals();
  walls.push(colorize(tri, '#FFFFFF'));
  return { walls, roof: [nonIdx(colorize(sheet(1), '#FFFFFF')), nonIdx(colorize(sheet(-1), '#FFFFFF'))], door: [-w * 0.18, 1.0, d / 2 + 0.02, 0.95, 2.0], win: [[w * 0.22, 1.5, d / 2 + 0.03, 0.75, 0.7], [-w * 0.38, 1.5, d / 2 + 0.03, 0.6, 0.6]], w, d, roofKind: 1 };
}

export function buildVillages(hAt, sites, { seed = 4 } = {}) {
  const rnd = mulberry(seed);
  const group = new THREE.Group();
  const kinds = [];
  for (let k = 0; k < 9; k++) kinds.push(k % 3 === 0 ? squareHouse(rnd) : k % 3 === 1 ? roundHut(rnd) : zincHouse(rnd));
  // place houses
  const placed = [];
  for (const S of sites) {
    let n = 0, tries = 0;
    while (n < S.n && tries < S.n * 80) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * S.r;
      const x = S.x + Math.cos(a) * rr * (S.sx ?? 1), z = S.z + Math.sin(a) * rr * (S.sz ?? 1);
      const y = hAt(x, z);
      const sl = Math.max(Math.abs(hAt(x + 4, z) - hAt(x - 4, z)), Math.abs(hAt(x, z + 4) - hAt(x, z - 4))) / 8;
      if (sl > 0.32) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 14)) continue;
      const kind = Math.floor(rnd() * kinds.length);
      if (kinds[kind].roofKind === 1 && rnd() < 0.45) continue;
      placed.push({ x, y: y - 0.25, z, rot: rnd() * Math.PI * 2, kind, lit: rnd() < (S.lit ?? 0.6), site: S.name });
      n++;
    }
  }
  // materials: mud walls with brick courses and plaster patches; thatch with straw strands; zinc with ribs and rust
  const C = (h) => new THREE.Color(h);
  const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  patch(wallMat, {
    vHead: 'varying vec3 vWp3; varying vec3 vLp;', fHead: 'varying vec3 vWp3; varying vec3 vLp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp3 = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vLp = transformed;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 bq = vec2(vLp.x + vLp.z, vLp.y);
      float course = smoothstep(0.04, 0.0, abs(fract(bq.y / 0.28) - 0.5) - 0.44);
      float joint = smoothstep(0.04, 0.0, abs(fract(bq.x / 0.42 + floor(bq.y / 0.28) * 0.5) - 0.5) - 0.46);
      float n = vnoise(vWp3.xz * 2.5 + vWp3.y * 3.) * 0.5 + vnoise(vWp3.xz * 11. + vWp3.y * 9.) * 0.5;
      vec3 mud = mix(vec3(0.34, 0.15, 0.05), vec3(0.55, 0.28, 0.1), n);
      mud *= 1. - 0.3 * max(course, joint);
      float plaster = smoothstep(0.5, 0.75, vnoise(vWp3.xz * 0.9 + vWp3.y * 1.3));
      mud = mix(mud, vec3(0.5, 0.36, 0.24), plaster * 0.35);
      mud *= mix(0.55, 1., smoothstep(-0.6, 0.4, vLp.y));
      diffuseColor.rgb = mud * diffuseColor.rgb;` },
  });
  const thatchMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  patch(thatchMat, {
    vHead: 'varying vec3 vLp;', fHead: 'varying vec3 vLp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vLp = transformed;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float ang = atan(vLp.z, vLp.x);
      float strand = vnoise(vec2(ang * 60., vLp.y * 2.)) * 0.6 + vnoise(vec2(ang * 180., vLp.y * 6.)) * 0.4;
      float layer = smoothstep(0.1, 0.0, fract(vLp.y / 0.55) - 0.85);
      vec3 straw = mix(vec3(0.22, 0.15, 0.07), vec3(0.48, 0.36, 0.18), strand);
      straw *= 0.75 + 0.25 * layer;
      diffuseColor.rgb = straw * diffuseColor.rgb;` },
  });
  const zincMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
  patch(zincMat, {
    vHead: 'varying vec3 vWp4; varying vec3 vLp;', fHead: 'varying vec3 vWp4; varying vec3 vLp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp4 = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vLp = transformed;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float rib = 0.5 + 0.5 * sin(vLp.x * 40.);
      float rust = smoothstep(0.45, 0.7, vnoise(vWp4.xz * 1.3) * 0.7 + vnoise(vWp4.xz * 6.) * 0.3);
      vec3 zc = mix(vec3(0.55, 0.57, 0.6), vec3(0.42, 0.24, 0.13), rust * 0.8) * (0.8 + 0.2 * rib);
      diffuseColor.rgb = zc * diffuseColor.rgb;` },
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: C('#3B2616'), roughness: 0.8 });
  const winMat = new THREE.MeshStandardMaterial({ color: C('#000000'), emissive: C('#FFFFFF'), emissiveIntensity: 1, roughness: 0.6 });
  const U = { uLamp: { value: 1 } };
  patch(winMat, {
    uniforms: U, fHead: 'uniform float uLamp; varying vec3 vIc;', vHead: 'varying vec3 vIc;',
    vert: { '#include <color_vertex>': '#include <color_vertex>\n vIc = instanceColor;' },
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      totalEmissiveRadiance = vIc * uLamp;` },
  });
  const meshes = { walls: [], roofs: [], doors: null, wins: null };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  kinds.forEach((K, ki) => {
    const list = placed.filter((p) => p.kind === ki);
    if (!list.length) return;
    const wg = merge(K.walls), rg = merge(K.roof);
    const wm = new THREE.InstancedMesh(wg, wallMat, list.length), rm = new THREE.InstancedMesh(rg, K.roofKind ? zincMat : thatchMat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.rot); M.compose(new THREE.Vector3(p.x, p.y, p.z), q, one);
      wm.setMatrixAt(i, M); rm.setMatrixAt(i, M);
      const tone = new THREE.Color().setHSL(0.07 + rnd() * 0.03, 0.25, 0.8 + rnd() * 0.2);
      wm.setColorAt(i, tone); rm.setColorAt(i, new THREE.Color().setHSL(0.1, 0.15, 0.7 + rnd() * 0.3));
    });
    for (const m of [wm, rm]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }
    meshes.walls.push(wm); meshes.roofs.push(rm);
  });
  // doors and windows: one instanced quad each, positioned per house
  const doorG = new THREE.PlaneGeometry(1, 1), winG = new THREE.PlaneGeometry(1, 1);
  const doors = [], wins = [];
  for (const p of placed) {
    const K = kinds[p.kind];
    doors.push([p, K.door]);
    for (const w of K.win) wins.push([p, w]);
  }
  const dm = new THREE.InstancedMesh(doorG, doorMat, doors.length), wm2 = new THREE.InstancedMesh(winG, winMat, Math.max(1, wins.length));
  const place = (m, i, p, [x, y, z, w, h]) => {
    const local = new THREE.Vector3(x, y, z).applyAxisAngle(up, p.rot);
    q.setFromAxisAngle(up, p.rot);
    M.compose(new THREE.Vector3(p.x + local.x, p.y + y, p.z + local.z), q, new THREE.Vector3(w, h, 1));
    m.setMatrixAt(i, M);
  };
  doors.forEach(([p, d], i) => place(dm, i, p, d));
  wins.forEach(([p, w], i) => { place(wm2, i, p, w); wm2.setColorAt(i, p.lit ? new THREE.Color('#FFB060').multiplyScalar(5 + 3 * rnd()) : new THREE.Color('#05070A')); });
  if (!wins.length) wm2.count = 0;
  group.add(dm, wm2);
  meshes.doors = dm; meshes.wins = wm2;
  return { group, placed, meshes, U, kinds };
}

// ---- zebu cattle: body, hump, head, horns, legs; standing, or lying down
function cowGeo(lying) {
  const parts = [];
  const body = blobGeo(41, 2); body.scale(1.05, 0.55, 0.5); body.translate(0, lying ? 0.55 : 1.15, 0); parts.push(colorize(body, '#FFFFFF'));
  const hump = blobGeo(42, 1); hump.scale(0.28, 0.25, 0.22); hump.translate(0.55, lying ? 0.98 : 1.6, 0); parts.push(colorize(hump, '#FFFFFF'));
  const head = blobGeo(43, 1); head.scale(0.32, 0.22, 0.2); head.rotateZ(-0.5); head.translate(1.25, lying ? 0.7 : 1.4, 0); parts.push(colorize(head, '#FFFFFF'));
  for (const s of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.05, 0.55, 6); horn.rotateX(s * 0.9); horn.rotateZ(-0.3); horn.translate(1.12, (lying ? 0.98 : 1.68), s * 0.24);
    parts.push(colorize(horn, '#D8C9A8'));
  }
  if (!lying) {
    for (const [x, z] of [[0.65, 0.2], [0.65, -0.2], [-0.65, 0.2], [-0.65, -0.2]]) {
      const leg = new THREE.CylinderGeometry(0.07, 0.05, 1.0, 6); leg.translate(x, 0.5, z); parts.push(colorize(leg, '#FFFFFF'));
    }
  } else {
    for (const [x, z] of [[0.6, 0.38], [-0.5, 0.4]]) { const leg = new THREE.CylinderGeometry(0.07, 0.05, 0.7, 6); leg.rotateZ(1.45); leg.translate(x, 0.12, z); parts.push(colorize(leg, '#FFFFFF')); }
  }
  return merge(parts.map(nonIdx));
}

export function buildCattle(hAt, spots, { seed = 9 } = {}) {
  const rnd = mulberry(seed);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const stand = cowGeo(false), lie = cowGeo(true);
  const list = [];
  for (const S of spots) for (let i = 0; i < S.n; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * S.r;
    const x = S.x + Math.cos(a) * rr, z = S.z + Math.sin(a) * rr;
    list.push({ x, y: hAt(x, z), z, rot: rnd() * Math.PI * 2, col: ['#7A3A22', '#E8E0D0', '#3A2A20', '#B07A50', '#5A3020'][Math.floor(rnd() * 5)] });
  }
  const mS = new THREE.InstancedMesh(stand, mat, list.length), mL = new THREE.InstancedMesh(lie, mat, list.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((c, i) => {
    q.setFromAxisAngle(up, c.rot);
    M.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(1, 1, 1));
    mS.setMatrixAt(i, M);
    const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (i % 3 === 0 ? 1.35 : 0)));
    M.compose(new THREE.Vector3(c.x, c.y + (i % 3 === 0 ? 0.3 : 0), c.z), q2, new THREE.Vector3(1, 1, 1));
    mL.setMatrixAt(i, M);
    mS.setColorAt(i, new THREE.Color(c.col)); mL.setColorAt(i, new THREE.Color(c.col));
  });
  for (const m of [mS, mL]) { m.castShadow = true; m.receiveShadow = true; }
  const group = new THREE.Group(); group.add(mS, mL);
  return { group, standing: mS, lying: mL, list };
}
