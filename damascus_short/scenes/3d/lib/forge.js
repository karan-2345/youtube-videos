// scenes/3d/lib/forge.js -- a Persian smithy: a soot-dark brick wall, a hearth of glowing coals, an anvil on a stump,
// a hammer that comes down out of frame, the workpiece (a wootz cake hammered flat, drawn out to a bar, then a blade),
// a workbench with the antique map (with a route that draws itself and mine marks that go dark), a copper ewer that
// pours acid along a finished blade.
// Forge space: the floor at y = 0; the anvil face at y = 0.62 around the origin; the bench at x = 1.4 (top y = 0.82).
import * as THREE from 'three';
import { patch, mulberry } from '/scenes/3d/lib/common.js';
import { wood, brick, ground, hotIron, clay } from '/scenes/3d/lib/materials.js';
import { flameSprite } from '/scenes/3d/lib/desk.js';

export const ANVIL_Y = 0.62;
export const BENCH = { x: 1.4, y: 0.82, z: 0.0 };
// the map's geography: lon 30-85 E, lat 5-40 N on a sheet 0.62 x 0.394 m
export const MAPG = { lon0: 30, lon1: 85, lat0: 5, lat1: 40, w: 0.62, h: 0.62 * 1303 / 2048 };
export const ROUTE = [[78.4, 17.4], [75.5, 15.2], [72.6, 16.5], [66.5, 21.0], [60.5, 24.0], [56.3, 26.6], [54.0, 29.5], [51.7, 32.65], [46.0, 33.6], [40.5, 34.0], [36.3, 33.5]];
export const MINES = [[78.4, 17.4], [77.2, 15.4], [79.6, 13.4], [76.4, 11.6], [79.0, 18.9]];
export function mapXY(lon, lat) {
  return [(lon - MAPG.lon0) / (MAPG.lon1 - MAPG.lon0) * MAPG.w - MAPG.w / 2, (MAPG.lat1 - lat) / (MAPG.lat1 - MAPG.lat0) * MAPG.h - MAPG.h / 2];
}

function lathe(pts, mat, seg = 40) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
  m.castShadow = true; m.receiveShadow = true; return m;
}

/** Forged steel (anvil, hammer head, tongs): dark, worn bright where it is struck. */
export function forgedSteel({ color = 0x45474B, bright = 0.6 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.36, clearcoat: 0.2 });
  patch(m, { vHead: 'varying vec3 vLoc; varying vec3 vNo;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position; vNo = normalize((modelMatrix * vec4(normal, 0.)).xyz);' },
    fHead: 'varying vec3 vLoc; varying vec3 vNo; float gB;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float n = vnoise3(vLoc * 90.) * 0.5 + vnoise3(vLoc * 330.) * 0.5;
        float rust = smoothstep(0.55, 0.85, vnoise3(vLoc * 18. + 4.));
        gB = smoothstep(0.6, 0.95, vNo.y) * ${bright.toFixed(2)};
        diffuseColor.rgb *= 0.7 + 0.5 * n;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.09, 0.04), rust * 0.6 * (1. - gB));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.74, 0.72), gB * (0.7 + 0.3 * n));`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.2, gB);',
    } });
  return m;
}

/** A London-pattern anvil: flared feet, a waist, a face plate with a heel and hardy hole, a horn; face top at y = 0.22. */
export function buildAnvil(steel) {
  const g = new THREE.Group();
  const add = (geo) => { const m = new THREE.Mesh(geo, steel); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // the body seen from the side (x along the anvil), extruded across it
  const b = new THREE.Shape();
  b.moveTo(-0.2, 0); b.lineTo(0.2, 0); b.lineTo(0.2, 0.022); b.quadraticCurveTo(0.12, 0.03, 0.095, 0.075);
  b.quadraticCurveTo(0.08, 0.12, 0.1, 0.15); b.quadraticCurveTo(0.14, 0.168, 0.2, 0.17); b.lineTo(-0.2, 0.17);
  b.quadraticCurveTo(-0.13, 0.165, -0.1, 0.15); b.quadraticCurveTo(-0.08, 0.12, -0.095, 0.075); b.quadraticCurveTo(-0.12, 0.03, -0.2, 0.022); b.closePath();
  const body = add(new THREE.ExtrudeGeometry(b, { depth: 0.085, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3, curveSegments: 10 }));
  body.position.z = -0.0425;
  // the feet flare across too: a lower, wider block under each end
  const baseM = forgedSteel({ bright: 0 });
  for (const sx of [-1, 1]) {
    const ft = new THREE.Shape(); ft.moveTo(0, 0); ft.lineTo(0.085, 0); ft.lineTo(0.085, 0.016); ft.quadraticCurveTo(0.04, 0.02, 0.0, 0.05); ft.closePath();
    const m = add(new THREE.ExtrudeGeometry(ft, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 })); m.material = baseM;
    m.scale.x = sx; m.position.set(sx * 0.115, 0, -0.065);
  }
  // the face plate: a rounded slab, slightly wider than the body, with the heel step
  const fp = new THREE.Shape(); const r = 0.012, X0 = -0.215, X1 = 0.215, Z0 = -0.062, Z1 = 0.062;
  fp.moveTo(X0 + r, Z0); fp.lineTo(X1 - r, Z0); fp.quadraticCurveTo(X1, Z0, X1, Z0 + r); fp.lineTo(X1, Z1 - r); fp.quadraticCurveTo(X1, Z1, X1 - r, Z1);
  fp.lineTo(X0 + r, Z1); fp.quadraticCurveTo(X0, Z1, X0, Z1 - r); fp.lineTo(X0, Z0 + r); fp.quadraticCurveTo(X0, Z0, X0 + r, Z0);
  const face = add(new THREE.ExtrudeGeometry(fp, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3 }));
  face.rotation.x = Math.PI / 2; face.position.y = 0.216;
  // the horn: a tapered cone off the face end, top nearly flush with the face
  const hp = []; for (let i = 0; i <= 16; i++) { const u = i / 16; hp.push(new THREE.Vector2(0.052 * Math.pow(1 - u, 0.8) + 0.003, u * 0.23)); }
  const horn = add(new THREE.LatheGeometry(hp, 28)); horn.rotation.z = -Math.PI / 2 - 0.08; horn.position.set(0.205, 0.165, 0); horn.scale.set(1, 1, 0.92);
  // hardy and pritchel holes in the heel
  const holeM = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const hh = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.022), holeM); hh.rotation.x = -Math.PI / 2; hh.position.set(-0.17, 0.2205, 0); g.add(hh);
  const ph = new THREE.Mesh(new THREE.CircleGeometry(0.006, 16), holeM); ph.rotation.x = -Math.PI / 2; ph.position.set(-0.13, 0.2205, 0.0); g.add(ph);
  return g;
}

/** The map sheet: parchment texture + a route that draws itself (uRoute 0..1) + mine marks (uMines: lit fraction). */
function mapMaterial(tex) {
  const U = { uRoute: { value: 0 }, uRouteOp: { value: 0 }, uMines: { value: 1 }, uMineOp: { value: 0 }, uT: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
  // route: India (Golconda) -> by sea to Hormuz -> Isfahan; and Hormuz -> ... Damascus (overland); in uv space
  const uv = (lon, lat) => [(lon - MAPG.lon0) / (MAPG.lon1 - MAPG.lon0), 1 - (MAPG.lat1 - lat) / (MAPG.lat1 - MAPG.lat0)];
  const route = ROUTE.map(([a, b]) => uv(a, b));
  const mines = MINES.map(([a, b]) => uv(a, b));
  const glsl = (arr) => arr.map(([x, y]) => `vec2(${x.toFixed(4)}, ${y.toFixed(4)})`).join(', ');
  patch(m, { uniforms: U,
    vHead: 'varying vec2 vMuv;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vMuv = uv;' },
    fHead: `varying vec2 vMuv; uniform float uRoute, uRouteOp, uMines, uMineOp, uT;
      const int NR = ${route.length}; const int NM = ${mines.length};
      vec2 RP(int i){ vec2 r[${route.length}] = vec2[](${glsl(route)}); return r[i]; }
      vec2 MP(int i){ vec2 r[${mines.length}] = vec2[](${glsl(mines)}); return r[i]; }
      float gRoute, gHead, gMine, gMineDark;`,
    frag: { '#include <map_fragment>': `#include <map_fragment>
      vec2 asp = vec2(${(MAPG.w / MAPG.h).toFixed(4)}, 1.);
      // the route: a dashed ink line drawn up to arc fraction uRoute
      float total = 0.; for (int i = 0; i < NR - 1; i++) total += length((RP(i + 1) - RP(i)) * asp);
      float acc = 0.; float dmin = 1e3; float sAt = 0.;
      for (int i = 0; i < NR - 1; i++) { vec2 a = RP(i) * asp, b = RP(i + 1) * asp, p = vMuv * asp; vec2 ab = b - a; float L = length(ab);
        float h = clamp(dot(p - a, ab) / (L * L), 0., 1.); float d = length(p - a - ab * h);
        if (d < dmin) { dmin = d; sAt = (acc + h * L) / total; } acc += L; }
      float drawn = step(sAt, uRoute);
      float dash = step(0.35, fract(sAt * 46.));
      gRoute = smoothstep(0.0042, 0.0022, dmin) * drawn * dash * uRouteOp;
      // the moving head: a glowing dot at uRoute
      float hs = uRoute * total; float acc2 = 0.; vec2 head = RP(0) * asp;
      for (int i = 0; i < NR - 1; i++) { vec2 a = RP(i) * asp, b = RP(i + 1) * asp; float L = length(b - a); if (hs >= acc2 && hs <= acc2 + L) head = mix(a, b, (hs - acc2) / L); acc2 += L; }
      if (uRoute >= 1.) head = RP(NR - 1) * asp;
      gHead = exp(-pow(length(vMuv * asp - head) / 0.012, 2.)) * uRouteOp * step(0.001, uRoute) * (1. - 0.5 * step(1., uRoute));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.05, 0.04), gRoute * 0.95);
      // mines: little crossed-hammer marks in South India, glowing ember-red, going dark one by one
      gMine = 0.; gMineDark = 0.;
      for (int i = 0; i < NM; i++) { vec2 d = (vMuv - MP(i)) * asp; float r = length(d);
        float lit = step(float(i) + 0.5, uMines * float(NM) + 0.5);
        float ring = smoothstep(0.0035, 0.0015, abs(r - 0.011));
        float x = max(smoothstep(0.0022, 0.0008, abs(d.x - d.y) * 0.7071) , smoothstep(0.0022, 0.0008, abs(d.x + d.y) * 0.7071)) * step(r, 0.009);
        float mk = max(ring, x) * uMineOp;
        gMine += mk * lit; gMineDark += mk * (1. - lit); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.06, 0.03), clamp(gMine, 0., 1.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.1, 0.08), clamp(gMineDark, 0., 1.) * 0.8);` ,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(2.2, 0.35, 0.12) * gHead * 1.6 + vec3(1.6, 0.25, 0.08) * clamp(gMine, 0., 1.) * (0.75 + 0.25 * sin(uT * 7.));`,
    } });
  return { mat: m, U };
}

/** The pour: a tapering stream from the ewer's spout down to the blade, with a flowing texture. */
function streamMaterial() {
  const U = { uT: { value: 0 }, uOp: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ color: 0xBFD6C0, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.6,
    clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, envMapIntensity: 2.0 });
  patch(m, { uniforms: U, vHead: 'varying vec2 vSuv;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vSuv = uv;' },
    fHead: 'varying vec2 vSuv; uniform float uT, uOp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float f = vnoise(vec2(vSuv.x * 8., vSuv.y * 30. - uT * 40.)) ;
      diffuseColor.a = uOp * (0.35 + 0.4 * f) * smoothstep(0., 0.05, vSuv.y);` } });
  return { mat: m, U };
}

export function buildForge({ mapTex }) {
  const group = new THREE.Group();
  const R = mulberry(17);
  // room
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), ground({ color: 0x2E241C, scale: 2.5 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), brick({ color: 0x6A3420 })); wall.position.set(0, 2, -1.1); wall.receiveShadow = true; group.add(wall);
  const wall2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), brick({ color: 0x5A2E1C })); wall2.position.set(-1.8, 2, 1.0); wall2.rotation.y = Math.PI / 2; wall2.receiveShadow = true; group.add(wall2);
  // the hearth: a brick box against the wall with a bed of coals and a hood
  const hearth = new THREE.Group(); hearth.position.set(-0.95, 0, -0.62); group.add(hearth);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.8), brick({ color: 0x5E2E1C })); hb.position.y = 0.35; hb.castShadow = true; hb.receiveShadow = true; hearth.add(hb);
  const coalU = { uT: { value: 0 }, uGlow: { value: 1 } };
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95, flatShading: true });
  patch(coalMat, { uniforms: coalU, vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = (instanceMatrix * vec4(position, 1.)).xyz;' },
    fHead: 'uniform float uT, uGlow; varying vec3 vLoc;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float n = vnoise3(vLoc * 40. + vec3(0., uT * 0.25, 0.)) * 0.6 + vnoise3(vLoc * 130.) * 0.4;
      float cr = smoothstep(0.42, 0.8, n);
      totalEmissiveRadiance += mix(vec3(1.0, 0.14, 0.02), vec3(4.2, 1.4, 0.25), cr) * uGlow * (0.2 + 0.8 * cr) * (0.75 + 0.25 * sin(uT * 2. + vLoc.x * 40.));` } });
  const NC = 260, coals = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), coalMat, NC);
  { const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < NC; i++) { const s = 0.02 + R() * 0.025; e.set(R() * 6, R() * 6, R() * 6); q.setFromEuler(e);
      mm.compose(new THREE.Vector3((R() - 0.5) * 0.74, 0.7 + R() * 0.07, (R() - 0.5) * 0.62), q, new THREE.Vector3(s, s * 0.7, s)); coals.setMatrixAt(i, mm); } }
  hearth.add(coals);
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.55, 0.6, 4, 1, true), brick({ color: 0x3A1E14 })); hood.rotation.y = Math.PI / 4; hood.position.set(0, 1.75, -0.05); hood.material.side = THREE.DoubleSide; hearth.add(hood);
  const fire = new THREE.PointLight(0xFF7A30, 9, 6, 1.5); fire.position.set(0, 0.95, 0.1); fire.castShadow = true; fire.shadow.mapSize.set(1024, 1024); fire.shadow.bias = -0.002; hearth.add(fire);
  const flames = [];
  for (let i = 0; i < 7; i++) { const f = flameSprite(); f.mesh.position.set((R() - 0.5) * 0.5, 0.82, (R() - 0.5) * 0.4); f.mesh.scale.set(0.12, 0.3, 1); f.U.uI.value = 0.35; hearth.add(f.mesh); flames.push([f, R()]); }
  // the anvil on its stump
  const stump = lathe([[0, 0], [0.24, 0], [0.22, 0.03], [0.2, 0.36], [0.2, 0.4], [0, 0.4]], wood({ dark: 0x24160C, light: 0x4A3220, scale: 3, varnish: 0 }), 32);
  group.add(stump);
  const steel = forgedSteel({});
  const anvil = buildAnvil(steel); anvil.position.y = 0.4; group.add(anvil);
  // the hammer: head + handle, pivoting about a point off frame (the smith's wrist)
  const hammer = new THREE.Group(); group.add(hammer);
  const head = new THREE.Group(); hammer.add(head);
  // a ball-peen head turned on a lathe: flat face down (bottom at y = -0.061), a waist round the eye, a ball on top
  const HP = [[0, -0.061], [0.021, -0.061], [0.0245, -0.057], [0.0245, -0.03], [0.02, -0.012], [0.017, -0.004], [0.017, 0.012],
    [0.02, 0.022], [0.021, 0.036], [0.017, 0.048], [0.01, 0.056], [0, 0.059]].map(([r, y]) => new THREE.Vector2(r, y));
  const hh = new THREE.Mesh(new THREE.LatheGeometry(HP, 32), steel); hh.castShadow = true;
  const peen = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.42, 12), wood({ dark: 0x3A2414, light: 0x7A5434, scale: 6, varnish: 0.1 })); handle.rotation.x = Math.PI / 2; handle.position.z = -0.24; handle.castShadow = true;
  head.add(hh, peen, handle);
  // the workpiece: cake -> flat -> bar (one deformable box) and the finished blade shape (a separate sword blade)
  const iron = hotIron();
  const wp = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 28, 4, 28), iron.mat); wp.castShadow = true; wp.receiveShadow = true; group.add(wp);
  wp.userData.base = new Float32Array(wp.geometry.attributes.position.array);
  const cake = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), iron.mat); cake.castShadow = true; group.add(cake);
  const sparks = []; // filled by the caller (particles.js)
  // tongs holding the workpiece, out to the left
  const tongs = new THREE.Group(); group.add(tongs);
  for (const s of [1, -1]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.014), steel); j.position.set(-0.25, 0, s * 0.012); j.rotation.y = s * 0.03; j.castShadow = true; tongs.add(j); }
  // the bench with the map, a copper ewer and a basin, a rack of tools on the wall
  const bench = new THREE.Group(); bench.position.set(BENCH.x, 0, BENCH.z); group.add(bench);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.7), wood({ dark: 0x2A180C, light: 0x5E3C22, scale: 1.2, worn: 0.6 })); top.position.y = BENCH.y - 0.03; top.castShadow = true; top.receiveShadow = true; bench.add(top);
  for (const [x, z] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, BENCH.y - 0.06, 0.06), top.material); l.position.set(x, (BENCH.y - 0.06) / 2, z); l.castShadow = true; bench.add(l); }
  const map = mapMaterial(mapTex);
  const mapGeo = new THREE.PlaneGeometry(MAPG.w, MAPG.h, 32, 20);
  { const p = mapGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.004 * Math.sin(x * 9 + 1) * Math.cos(y * 7) + 0.006 * Math.pow(Math.abs(x) / (MAPG.w / 2), 4)); } mapGeo.computeVertexNormals(); }
  const mapMesh = new THREE.Mesh(mapGeo, map.mat); mapMesh.rotation.x = -Math.PI / 2; mapMesh.position.set(-0.12, BENCH.y + 0.002, 0.02); mapMesh.rotation.z = 0.05; mapMesh.receiveShadow = true; bench.add(mapMesh);
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xC0703F, metalness: 1, roughness: 0.3, clearcoat: 0.3 });
  patch(copper, { vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' }, fHead: 'varying vec3 vLoc;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = vnoise3(vLoc * 120.); float pat = smoothstep(0.6, 0.9, vnoise3(vLoc * 25. + 3.));
      diffuseColor.rgb *= 0.8 + 0.35 * n; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.45, 0.38), pat * 0.45);
      float hammered = vnoise3(vLoc * 400.); diffuseColor.rgb *= 0.92 + 0.12 * hammered;` } });
  const ewer = new THREE.Group();
  const eb = lathe([[0, 0], [0.04, 0], [0.045, 0.01], [0.07, 0.07], [0.068, 0.11], [0.04, 0.15], [0.03, 0.2], [0.04, 0.23], [0.036, 0.232], [0.026, 0.205], [0.0, 0.2]], copper, 40);
  ewer.add(eb);
  const spoutCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.055, 0.08, 0), new THREE.Vector3(0.1, 0.13, 0), new THREE.Vector3(0.13, 0.2, 0), new THREE.Vector3(0.16, 0.235, 0)]);
  const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 20, 0.009, 12), copper); spout.castShadow = true; ewer.add(spout);
  const hCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.035, 0.2, 0), new THREE.Vector3(-0.1, 0.21, 0), new THREE.Vector3(-0.11, 0.12, 0), new THREE.Vector3(-0.065, 0.06, 0)]);
  const handleE = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 20, 0.007, 10), copper); ewer.add(handleE);
  bench.add(ewer);
  const SPOUT = new THREE.Vector3(0.165, 0.238, 0);
  const st = streamMaterial();
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 24, true), st.mat); stream.renderOrder = 4; bench.add(stream);
  // a shallow basin of dark water to wash in
  const basin = lathe([[0, 0], [0.12, 0], [0.16, 0.035], [0.165, 0.04], [0.155, 0.04], [0.115, 0.006], [0, 0.006]], copper, 48);
  basin.position.set(0.45, BENCH.y, -0.2); bench.add(basin);
  // a rack of tools on the wall: tongs, files, a second hammer
  const rack = new THREE.Group(); rack.position.set(0.6, 1.25, -1.07); group.add(rack);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4 + R() * 0.25, 0.015), steel); t.position.set(i * 0.12, -0.15, 0.02); t.rotation.z = (R() - 0.5) * 0.1; t.castShadow = true; rack.add(t); }
  const rb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), top.material); rb.position.set(0.3, 0.05, 0.02); rack.add(rb);
  // a recipe scroll (the smith's notes) for the "lost" shot
  // lights
  const amb = new THREE.HemisphereLight(0x3A2A20, 0x120A06, 0.35); group.add(amb);
  const win = new THREE.SpotLight(0xBFD4FF, 0, 9, 0.45, 0.6, 1.2); win.position.set(2.8, 3.0, 1.6); win.target.position.set(BENCH.x, BENCH.y, 0); win.castShadow = true; win.shadow.mapSize.set(2048, 2048); win.shadow.bias = -0.0003; group.add(win, win.target);
  const work = new THREE.PointLight(0xFFB070, 0, 3, 1.6); group.add(work);
  return { group, hearth, coalU, fire, flames, anvil, hammer, head, wp, cake, iron, tongs, bench, map, mapMesh, ewer, SPOUT, stream, st, basin, amb, win, work, steel, copper };
}

/** The workpiece's shape at forge progress k in [0, 1]: 0 a round cake, then flatter and longer; returns box dims. */
export function workDims(k) {
  // cake 7 cm across, 2.5 cm tall -> a flat square 8 x 8 x 1.2 -> a bar 30 x 3.2 x 0.9
  const a = Math.min(k / 0.35, 1), b = Math.max((k - 0.35) / 0.65, 0);
  const sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b);
  const L = 0.07 + 0.01 * sa + 0.23 * sb, Wd = 0.07 + 0.01 * sa - 0.048 * sb, T = 0.025 - 0.013 * sa - 0.003 * sb;
  return { L, W: Wd, T };
}

/** Reshape the workpiece box in place: L x T x W metres, round = 1 a domed round cake, 0 a squared bar. Bottom at y = 0. */
export function morphWork(wp, L, W, T, round) {
  const p = wp.geometry.attributes.position, b = wp.userData.base;
  for (let i = 0; i < p.count; i++) {
    const x0 = b[i * 3], y0 = b[i * 3 + 1], z0 = b[i * 3 + 2];
    const r = Math.max(Math.abs(x0), Math.abs(z0)) * 2, l = Math.sqrt(x0 * x0 + z0 * z0) + 1e-9;
    const xc = x0 / l * r * 0.5, zc = z0 / l * r * 0.5;
    let x = x0 + (xc - x0) * round, z = z0 + (zc - z0) * round;
    // soften the bar's edges a little, dome the cake's top
    const rr = Math.min(1, 2 * Math.sqrt(x * x + z * z));
    const dome = 1 - round * 0.85 * Math.pow(rr, 2.6) - (1 - round) * 0.25 * Math.pow(Math.max(Math.abs(z0) * 2, 0), 8);
    const y = (y0 + 0.5) * (y0 > -0.49 ? dome : 1);
    p.setXYZ(i, x * L, y * T, z * W);
  }
  p.needsUpdate = true;
  wp.geometry.computeVertexNormals();
}
