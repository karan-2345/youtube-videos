// scenes/3d/Taj.js -- "The Taj Mahal should have sunk into the ground": how it was built, on one river bank.
//   One world at full scale (metres; the river at x < -66, the garden at x > 60, the ground cut away toward +z):
//     lib/taj.js    the building, closed solids that can rise in brick, take their marble skin and be cut open
//     lib/world.js  bank, section through the ground, terrace and river wall, river with a mirror pass, trees
//     lib/props.js  wells, brick scaffold, elephant and wagon, the clamp and block close-ups, flying bricks, the ghost
//     lib/human.js  the people (from the Tunguska Short)
// Shots (tools/export.py): hook bank sand wells brick haul clamp scaf night dawn dome towers end.
// The loop: 'end' closes the ground and flies back to the hook's first frame, where the tomb begins to sink.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, patch } from '/scenes/3d/lib/common.js';
import { buildSky, skyUniforms } from '/scenes/3d/lib/ocean.js';
import { buildTaj, buildCap, buildJawab, TU, YP, TOP, MINX, INNER_TOP, ROOF } from '/scenes/3d/lib/taj.js';
import { WU, WATER, WELL_Z0, buildBank, buildFace, buildFloor, buildTerrace, buildRiver, makeMirror, buildTrees, wellX, bankY } from '/scenes/3d/lib/world.js';
import { buildWells, buildScaffold, buildElephant, buildCart, buildClampSet, buildBlockSet, buildFlyers, buildGhost } from '/scenes/3d/lib/props.js';
import { buildPeople, stand, walkPose, SKIN } from '/scenes/3d/lib/human.js';
import { buildPuffs } from '/scenes/3d/lib/fx.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration, CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, W / HH, 0.5, 5000);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1];
  const endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a));
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const soft = (u) => u * u * (3 - 2 * u);

  // ================================================================== light and sky
  const SKY = {
    day: { top: '#3F78B4', mid: '#94B8D2', low: '#EBD8BA', haze: '#E4D2B4', sun: '#FFDDA6', sunDir: V3(-0.56, 0.40, 0.62), cloud: 0.75, key: '#FFE0B4', I: 3.3, env: 0.55, fog: '#DCCDB4', body: '#46503F' },
    dusk: { top: '#2C4358', mid: '#8C8F8C', low: '#E8A768', haze: '#EDB27C', sun: '#FFB468', sunDir: V3(0.035, 0.125, -0.99), cloud: 0.9, key: '#FFB47A', I: 2.2, env: 0.75, fog: '#D9A67C', body: '#3A3634' },
    noon: { top: '#3A74B2', mid: '#8FB6D4', low: '#E3DCC8', haze: '#DDD6C4', sun: '#FFEBC8', sunDir: V3(-0.42, 0.62, 0.55), cloud: 0.8, key: '#FFEBCB', I: 3.3, env: 0.62, fog: '#D6D0C0', body: '#46503F' },
    night: { top: '#050A12', mid: '#0E1B28', low: '#22323E', haze: '#212F3A', sun: '#9DB8E6', sunDir: V3(-0.50, 0.52, 0.55), cloud: 0.5, key: '#A3B7CE', I: 0.6, env: 0.42, fog: '#16233A', body: '#141C22' },
    dawn: { top: '#5E8DB4', mid: '#B9C4C4', low: '#F6CD9C', haze: '#F2CFA6', sun: '#FFC58A', sunDir: V3(-0.66, 0.24, 0.66), cloud: 0.9, key: '#FFCB95', I: 3.4, env: 0.6, fog: '#E9BE9C', body: '#4A4A42' },
  };
  const sky = buildSky(SKY.day); scene.add(sky);
  const pm = new THREE.PMREMGenerator(renderer), ENV = {};
  for (const [k, c] of Object.entries(SKY)) { const es = new THREE.Scene(), s = buildSky({ ...c, sunSize: 0 }); s.scale.setScalar(0.1); es.add(s); const gr = new THREE.Mesh(new THREE.CircleGeometry(600, 32).rotateX(-Math.PI / 2).translate(0, -40, 0), new THREE.MeshBasicMaterial({ color: k === 'night' ? '#0C1016' : k === 'dusk' ? '#4A372C' : '#7E6A50' })); es.add(gr); ENV[k] = pm.fromScene(es, 0, 1, 2000).texture; }
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); scene.add(sun, sun.target);
  const aim = (f, R, dir) => { sun.target.position.copy(f); sun.position.copy(f).addScaledVector(dir.clone().normalize(), R * 2.6); const c = sun.shadow.camera; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = R * 0.2; c.far = R * 5; c.updateProjectionMatrix(); sun.shadow.bias = -0.00035; sun.shadow.normalBias = R * 0.0016; sun.shadow.radius = 2.2; sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); };
  const pts = [0, 1, 2].map(() => { const p = new THREE.PointLight('#FF9A48', 0, 0, 2); scene.add(p); return p; });
  function applySky(k) { const c = SKY[k]; for (const m of [sky.material, river.material]) { const u = m.uniforms; u.uTop.value.set(c.top); u.uMid.value.set(c.mid); u.uLow.value.set(c.low); u.uHaze.value.set(c.haze); u.uSunCol.value.set(c.sun); u.uSunDir.value.copy(c.sunDir); u.uCloud.value = c.cloud; }
    river.material.uniforms.uBody.value.set(c.body); river.material.uniforms.uFogC.value.set(c.fog); sun.color.set(c.key); sun.intensity = c.I; scene.environment = ENV[k]; scene.environmentIntensity = c.env; fog.color.set(c.fog); return c; }

  // ================================================================== the world
  const bank = buildBank(), face = buildFace(), floor = buildFloor(), terr = buildTerrace(), river = buildRiver(SKY.day), trees = buildTrees(); const fog = new THREE.Fog('#DCCDB4', 260, 2400);
  scene.add(bank, face, floor, terr, river, trees); scene.fog = fog;
  const mirror = makeMirror(renderer);
  const taj = buildTaj(), cap = buildCap(taj), jaw = buildJawab(); jaw.position.set(0, 0, -128); scene.add(taj.group, cap, jaw);
  const wells = buildWells(), scaf = buildScaffold(), eleph = buildElephant(), cart = buildCart(), clampS = buildClampSet(), blockS = buildBlockSet(), fly = buildFlyers(), ghost = buildGhost(taj);
  scene.add(wells.group, scaf.mesh, eleph.group, cart.group, clampS.group, blockS.group, fly.group, ghost.mesh);
  clampS.group.position.set(0, -1000, 0); const BLK = V3(-52.5, -1.75, 66); blockS.group.position.copy(BLK);
  const ropes = new THREE.Group(); scene.add(ropes);
  const dust = buildPuffs(900), glow = buildPuffs(400, { additive: true, name: 'glow' }); scene.add(dust.mesh, glow.mesh);

  // ================================================================== people
  const NP = 78, ppl = buildPeople(NP, 11); scene.add(ppl.group);
  { const r = mulberry(5), pick = (a) => a[Math.floor(r() * a.length)];
    for (let i = 0; i < NP; i++) { const skin = pick(SKIN.slice(2, 5)), bare = r() < 0.4; ppl.dress(i, { coat: bare ? skin : pick(['#E9E0CC', '#D9C7A0', '#C9A878', '#B9886A', '#8F9C8A', '#A8553C']), trousers: pick(['#EFE8D8', '#E3D8C0', '#CDBB98']), boot: 'skin', skin, hair: '#120C08', beard: r() < 0.55 ? '#17100B' : null, hat: r() < 0.88 ? 'turban' : 'none', hatC: pick(['#F1EADB', '#E7DCC4', '#B8432E', '#D49A3A', '#8A2E22', '#6E7F5A']), collar: null }); }
    // the emperor: white for mourning, a long jama, a sash, a jewelled turban
    ppl.dress(0, { coat: '#EDE7DA', trousers: '#EDE7DA', boot: '#6A1F16', skin: SKIN[2], hair: '#1A1310', beard: '#2A211C', hat: 'turban', hatC: '#F2ECDF', collar: '#C8A868' });
    ppl.dress(1, { coat: '#7A2A22', skirt: '#7A2A22', trousers: '#E9E0CC', boot: '#3A1E14', skin: SKIN[3], hair: '#120C08', beard: '#120C08', hat: 'turban', hatC: '#D9B87A', collar: null });
    ppl.dress(2, { coat: '#2F4A40', skirt: '#2F4A40', trousers: '#E9E0CC', boot: '#3A1E14', skin: SKIN[2], hair: '#120C08', beard: '#17100B', hat: 'turban', hatC: '#EADFC8', collar: null });
    ppl.dress(3, { coat: '#C8862E', trousers: '#EFE8D8', boot: 'skin', skin: SKIN[4], hair: '#120C08', beard: null, hat: 'turban', hatC: '#B8432E', collar: null }); }
  const put = (i, x, y, z, yaw, pose = {}) => ppl.set(i, { x, y, z, yaw, scale: 0.97 + 0.06 * ((i * 37) % 10) / 10, ...pose });
  // brick bundles carried on heads
  const load = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.075, 0.24), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), 60 * 6); load.castShadow = true; load.frustumCulled = false; scene.add(load);
  { const r = mulberry(8); for (let i = 0; i < 360; i++) load.setColorAt(i, new THREE.Color().setHSL(0.03 + r() * 0.02, 0.55, 0.22 + r() * 0.12)); }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), MM = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  // the emperor's feather, sash and shawl
  const regalia = new THREE.Group(); scene.add(regalia); {
    const gold = new THREE.MeshStandardMaterial({ color: '#D9A648', metalness: 1, roughness: 0.3 }), fe = new THREE.MeshStandardMaterial({ color: '#1B1614', roughness: 0.8, side: THREE.DoubleSide });
    const j = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8).scale(0.6, 1.3, 1), gold); j.position.set(0.128, 0.30, 0); const f = new THREE.Group(); for (let i = 0; i < 11; i++) { const a = (i - 5) * 0.085; f.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(0.125, 0.30, 0), V3(0.13, 0.42, a * 0.05), V3(0.03 - 0.05 * Math.abs(a), 0.50 - 0.10 * Math.abs(a), a * 0.14)), 10, 0.0035, 5), fe)); }
    regalia.add(j, f); regalia.matrixAutoUpdate = false; regalia.traverse((o) => { o.castShadow = true; o.frustumCulled = false; }); }

  const EMP = V3(-66, -8.48, 212), EYAW = 1.27;
  // his mourning shawl: white wool to the ground, a dull gold border, hung from the shoulders in deep folds
  const cloak = (() => { const nu = 120, nv = 70, P = [], UV = [], ix = [], prof = [[1.565, 0.070, 0.075], [1.535, 0.110, 0.165], [1.485, 0.160, 0.262], [1.38, 0.192, 0.300], [1.0, 0.225, 0.300], [0.5, 0.275, 0.345], [0.05, 0.345, 0.420]];
    const at = (v) => { const u = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(u)), f = u - i, s = f; return prof[i].map((a, k) => lerp(a, prof[i + 1][k], s)); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, u = i / nu, [y, rx, rz] = at(v), ph = lerp(62, 298, u) * Math.PI / 180, dn = Math.max(0, 1.42 - y), fo = 1 + Math.min(1, dn * 1.6) * (0.085 * (1 - 2 * Math.abs(Math.sin(ph * 6.5 + 0.9 * Math.sin(y * 2.3)))) + 0.030 * Math.sin(ph * 21 + y * 2.1)); P.push(rx * fo * Math.cos(ph) - 0.02, y, rz * fo * Math.sin(ph)); UV.push(u, y); if (j && i) { const a = (j - 1) * (nu + 1) + i - 1, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, side: THREE.DoubleSide }), { uniforms: WU, vHead: 'uniform float uT; varying vec2 vQ;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vQ = uv; float dn = max(0., 1.2 - position.y); transformed.x += dn * dn * 0.035 * sin(uT * 1.9 + position.z * 5.); transformed.z += dn * dn * 0.05 * (0.6 + sin(uT * 1.4 + position.y * 2.));' },
      fHead: 'varying vec2 vQ;', frag: { '#include <color_fragment>': `#include <color_fragment>
        float e = min(vQ.x, 1. - vQ.x) * 1.9, hm = vQ.y - 0.05, bd = min(e, hm); vec3 c = vec3(0.80, 0.76, 0.68) * (0.90 + 0.14 * vnoise(vQ * vec2(900., 420.)));
        float zz = abs(fract((e < hm ? vQ.y : vQ.x * 1.9) * 14.) - 0.5); float gold = step(bd, 0.012) + step(abs(bd - 0.085), 0.006) + step(0.018, bd) * step(bd, 0.078) * step(abs(bd - 0.048), 0.024 * (1. - zz * 1.6)); c = mix(c, vec3(0.50, 0.335, 0.13), clamp(gold, 0., 1.) * 0.85); float ph = mix(62., 298., vQ.x) * 0.0174533, va = abs(sin(ph * 6.5 + 0.9 * sin(vQ.y * 2.3))); c *= mix(1., 0.42 + 0.62 * smoothstep(1., 0.35, va), smoothstep(0.02, 0.6, 1.42 - vQ.y)); diffuseColor.rgb = c;` } });
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.position.copy(EMP); o.rotation.y = EYAW; o.scale.setScalar(1.0); scene.add(o); return o; })();

  // ================================================================== clocks
  // the sinking: 43 m down and 9 degrees toward the river, then wound back on "what saved it"
  const REW0 = A.whatsaved - 0.15, REW1 = A.whatsaved + 1.0;
  const back = (t) => 1 - ramp(t, REW0, REW1);
  const sinkD = (t) => (35 * (1 - Math.exp(-((Math.max(t, 0) / 2.0) ** 1.75))) + 27 * soft(lin(t, 1.6, 7.4))) * back(t);
  const sinkA = (t) => (0.15 + 0.07 * soft(lin(t, 2, 7))) * (1 - Math.exp(-((Math.max(t, 0) / 2.3) ** 1.9))) * back(t);
  const SW0 = A.because1 + 0.2, SW1 = A.hidden + 0.25;                       // the swing from the river to the cut
  const OUT0 = A.verysand - 0.55, OUT1 = D;                                  // and back again at the end
  const FAR = 330, soilHook = (t) => t < SW0 ? 1e6 : (t < REW1 ? lerp(FAR, WELL_Z0, ramp(t, REW0 - 0.35, REW1, ease.inOut)) : lerp(WELL_Z0, -49, ramp(t, REW1 - 0.05, A.hidden + 0.55, ease.inOut)));
  const soilEnd = (t) => { const u = ramp(t, OUT0 + 0.3, D - 0.55, ease.inOut); return u >= 0.9999 ? 1e6 : lerp(-49, FAR, u ** 1.35); };

  // ================================================================== cameras
  const polar = (az, d, y, tx, ty, tz, fov) => ({ pos: V3(-Math.cos(az) * d, y, Math.sin(az) * d), tgt: V3(tx, ty, tz), fov });
  const mixCam = (a, b, u) => ({ pos: a.pos.clone().lerp(b.pos, u), tgt: a.tgt.clone().lerp(b.tgt, u), fov: lerp(a.fov, b.fov, u) });
  const keys = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return mixCam(K[i - 1][1], K[i][1], (K[i][2] || ease.inOut)(lin(t, K[i - 1][0], K[i][0]))); return K[K.length - 1][1]; };
  const C = (px, py, pz, tx, ty, tz, fov) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov });
  const AZ0 = 0.21;
  /** One orbit serves both ends of the film: k 0 = the river view, 1 = the cut seen from the side. */
  const orbit = (k, push) => { const e = k; return polar(lerp(AZ0, Math.PI / 2, e), lerp(236 - push, 250, e), lerp(-1.5, 7, e), 0, lerp(24, 3, e), 0, lerp(43, 44, e)); };
  function camHook(t) { const push = 46 * (1 - Math.exp(-Math.max(t, 0) / 2.6)) * (1 - ramp(t, SW0, SW1)); const c = orbit(ramp(t, SW0, SW1), push); c.tgt.y -= 9 * (1 - Math.exp(-((Math.max(t, 0) / 3) ** 2))) * back(t) * (1 - ramp(t, SW0, SW1));
    const s = 0.55 * Math.exp(-((t - 1.4) ** 2) / 3) * lin(t, 0, 0.35) * back(t); c.pos.y += s * (Math.sin(t * 31) * 0.6 + Math.sin(t * 47 + 1) * 0.4); c.pos.z += s * Math.sin(t * 37 + 2) * 0.7; const z = ramp(t, SW1, endOf('hook') + 0.4); c.pos.multiplyScalar(1 - 0.04 * z); return c; }
  function camEnd(t) { const c = orbit(1 - ramp(t, OUT0, D), 0); const k = (1 - ramp(t, OUT0, D)); c.pos.multiplyScalar(1 - 0.13 * k * (1 - 0.6 * lin(t, startOf('end'), OUT0))); c.tgt.y += -3 * k; return c; }
  const EL = (t) => -39.5 - 1.55 * (t - startOf('haul')), ELZ = 84;
  function cameraFor(shot, t) {
    const a = startOf(shot), b = endOf(shot);
    switch (shot) {
      case 'hook': return camHook(t);
      case 'bank': return keys(t, [[a - 0.2, C(EMP.x - 0.10, EMP.y + 1.32, EMP.z + 3.0, EMP.x + 2.4, EMP.y + 1.95, EMP.z - 13, 42)], [A.chose - 0.1, C(EMP.x - 0.9, EMP.y + 1.25, EMP.z + 5.0, EMP.x + 2.0, EMP.y + 2.0, EMP.z - 11, 44)], [b + 0.3, C(EMP.x - 2.9, EMP.y + 1.30, EMP.z + 10.4, EMP.x + 2.5, EMP.y + 2.45, EMP.z - 10, 47)]]);
      case 'sand': return keys(t, [[a - 0.3, C(BLK.x + 9.6, BLK.y + 6.4, BLK.z + 11.6, BLK.x - 0.2, BLK.y + 0.7, BLK.z - 0.3, 41)], [b + 0.2, C(BLK.x + 6.9, BLK.y + 5.4, BLK.z + 9.6, BLK.x - 0.1, BLK.y + 0.2, BLK.z - 0.2, 40)]]);
      case 'wells': return keys(t, [[a - 0.4, C(-16, 9, 98, -2, -6, 7, 42)], [A.sank + 0.2, C(-5, 4, 76, 0, -8, 7, 42)], [A.lined + 0.3, C(3.6, -2.2, 41, 0, -8.6, 7, 40)], [A.rubble + 0.3, C(1.8, -8.5, 38, 0, -12.5, 7, 40)], [A.full + 0.35, C(-12, 7, 212, 0, -8, -4, 42)], [b + 0.3, C(-20, 9, 204, 0, -8, -4, 42)]]);
      case 'brick': return keys(t, [[a - 0.5, C(-118, 30, 150, 0, 18, 0, 41)], [A.whitemarble, C(-88, 40, 158, 0, 27, 0, 41)], [b + 0.4, C(-52, 31, 128, 0, 30, 0, 42)]]);
      case 'haul': { const x = EL(t); return mixCam(C(x - 5.5, 1.7, ELZ + 21.5, x + 1.2, 2.5, ELZ, 43), C(x - 1.2, 2.1, ELZ + 20.5, x + 4.3, 2.4, ELZ, 43), soft(lin(t, a - 0.2, b + 0.2))); }
      case 'clamp': return keys(t, [[a - 0.2, C(1.10, -998.50, 1.95, 0.08, -1000.06, 0.06, 34)], [b + 0.2, C(0.72, -998.72, 1.50, 0.0, -1000.03, 0.09, 34)]]);
      case 'scaf': return keys(t, [[a - 0.3, C(-112, 10, 214, 0, 32, 0, 43)], [b + 0.3, C(-70, 22, 214, 0, 34, 0, 42)]]);
      case 'night': return keys(t, [[a - 0.2, C(-25, 1.75, 93, -8, 13.5, 40, 47)], [b + 0.3, C(-19, 2.7, 87, -5, 16, 40, 47)]]);
      case 'dawn': case 'dome': { const s = startOf('dawn'); return keys(t, [[s - 0.2, C(-66, 26, 176, 0, 35, 0, 40)], [A.dome + 0.1, C(-22, 37, 158, 0, 39, 0, 37)], [A.twodomes + 0.35, C(0, 39, 146, 0, 39, 0, 34)], [A.inside + 0.15, C(2.5, 21, 92, 0, 21.5, 0, 33)], [A.skyline, C(-2, 42, 146, 0, 41, 0, 35)], [A.between + 0.5, C(-1, 41, 116, 0, 42, 0, 34)]]); }
      case 'towers': return keys(t, [[a - 0.3, C(14, 34, 240, 0, 25, 0, 52)], [A.probably, C(-6, 38, 232, -3, 23, 0, 52)], [A.miss + 0.1, C(-41, 56, 284, -38, 20, 30, 52)], [b + 0.4, C(-45, 57, 276, -41, 19, 30, 52)]]);
      default: { const c = camEnd(t), o = c, u = ramp(t, A.legs2 + 0.35, OUT0 + 0.25, ease.inOut); if (u >= 1) return o;
        return mixCam(keys(t, [[a - 0.2, C(-24, 30, 158, 0, 33, 0, 43)], [A.rests - 0.1, C(-12, 12, 168, 0, 14, 0, 43)], [A.legs2 + 0.2, C(-7, -9, 132, 0, -11, 0, 43)], [OUT0 + 0.4, C(3, -10, 122, 0, -12, 0, 43)]]), o, u); }
    }
  }

  // ================================================================== overlays
  const el = {
    should: ov.el('SHOULD HAVE', 't mid'), sunk: ov.el('SUNK', 't title'), imag: ov.el('IMAGINED: IT NEVER SANK', 't pill'),
    wet: ov.el('WET RIVER SAND', 't mid'), under: ov.el('HIDDEN UNDERNEATH', 't small'),
    y1631: ov.el('1631', 't title acc'), agra: ov.el('AGRA, INDIA', 't small'),
    toohv: ov.el('TOO HEAVY', 't mid'), toohv2: ov.el('FOR WET SAND', 't small'),
    dig: ov.el('DEEP WELLS', 't mid'), tim: ov.el('TIMBER LINING', 't pill'), rub: ov.el('RUBBLE, IRON, MORTAR', 't pill'), w42: ov.el('42 WELLS', 't title'), w42b: ov.el('THE NUMBER VARIES BY SOURCE', 't pill'), wl: ov.el('GROUND WATER', 't pill'),
    brk: ov.el('BRICK', 't title'), skn: ov.el('MARBLE SKIN', 't mid'), km: ov.el('400 KM', 't title'), mak: ov.el('FROM MAKRANA', 't small'), clp: ov.el('IRON CLAMPS', 't mid'),
    leg: ov.el('THE LEGEND', 't title'), leg2: ov.el('HISTORIANS DOUBT IT', 't pill'),
    two: ov.el('TWO DOMES', 't title'), low: ov.el('LOW DOME', 't pill'), gia: ov.el('GIANT DOME', 't pill'), emp: ov.el('EMPTY SPACE', 't pill'),
    lean: ov.el('THEY LEAN OUT', 't mid'), exa: ov.el('LEAN EXAGGERATED', 't pill'), miss: ov.el('AWAY FROM HER', 't mid'), imag2: ov.el('IMAGINED', 't pill'),
    still: ov.el('STILL STANDING', 't mid'),
  };
  const ln1 = ov.line(P.ink, 3), ln2 = ov.line(P.ink, 3), pl = [0, 1].map(() => { const l = ov.line(P.ink, 3); l.setAttribute('stroke-dasharray', '14 12'); return l; }), ax = [0, 1].map(() => ov.line(P.accent, 4));
  const placeEl = (e, x, y, o, pop = null, anchor = 'c') => { if (o <= 0.001) { e.style.opacity = 0; return null; } const r = ov.place(e, x, y, { anchor, opacity: o }); if (pop) e.style.transform += ` scale(${pop.toFixed(3)})`; return r; };
  const pop = (t, a) => 1 + 0.10 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const setLine = (l, p, o = 1) => { l.setAttribute('points', p.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')); l.style.opacity = o; };
  const clampX = (e, x, m = 44) => { const w = e.offsetWidth; return Math.min(W - m - w / 2, Math.max(m + w / 2, x)); };
  function leader(l, e, x, y, world, o) { const g = toScreen(world, camera); const r = placeEl(e, clampX(e, x), y, o); if (!r || o < 0.01) { l.style.opacity = 0; return; } const above = r.y + r.h < g.y; setLine(l, [{ x: r.x + r.w / 2, y: above ? r.y + r.h + 4 : r.y - 4 }, g], o * 0.9); }
  function overlays(t, shot) {
    for (const l of [ln1, ln2, ...pl, ...ax]) l.style.opacity = 0;
    const T = 330;
    placeEl(el.should, 540, 290, fadeWin(t, A.sunk - 0.55, A.because1 - 0.05), pop(t, A.sunk - 0.55)); placeEl(el.sunk, 540, 408, fadeWin(t, A.sunk - 0.08, A.because1 - 0.05), pop(t, A.sunk - 0.08));
    placeEl(el.imag, 540, 1590, fadeWin(t, 0.45, REW0 + 0.2) * 0.95);
    placeEl(el.wet, 540, T, fadeWin(t, A.wetsand - 0.1, REW0 + 0.25), pop(t, A.wetsand - 0.1));
    placeEl(el.under, 540, 1235, 0);
    placeEl(el.y1631, 540, T, fadeWin(t, A.mumtaz - 0.1, A.chose - 0.05), pop(t, A.mumtaz - 0.1)); placeEl(el.agra, 540, T + 112, fadeWin(t, A.mumtaz + 0.15, A.chose - 0.05));
    placeEl(el.toohv, 540, T, fadeWin(t, A.cantcarry - 0.1, endOf('sand')), pop(t, A.cantcarry - 0.1));
    placeEl(el.dig, 540, T, fadeWin(t, A.sank - 0.1, A.lined + 0.1), pop(t, A.sank - 0.1));
    if (shot === 'wells') {
      const wo = fadeWin(t, startOf('wells') + 0.35, A.lined - 0.4); leader(ln2, el.wl, 850, 1255, V3(8.4, -8.8, WELL_Z0), wo);
      leader(ln1, el.tim, 800, 470, V3(1.6, -4.2, WELL_Z0 - 2), fadeWin(t, A.timber - 0.35, A.rubble - 0.1)); if (t > A.rubble - 0.1) { placeEl(el.tim, 0, 0, 0); placeEl(el.rub, 540, 400, fadeWin(t, A.rubble - 0.05, A.untilfull + 0.1)); }
      placeEl(el.w42, 540, T, fadeWin(t, A.full - 0.05, endOf('wells')), pop(t, A.full - 0.05)); placeEl(el.w42b, 540, 1590, fadeWin(t, A.full + 0.1, endOf('wells')) * 0.95);
    } else for (const k of ['wl', 'tim', 'rub', 'w42', 'w42b']) el[k].style.opacity = 0;
    placeEl(el.brk, 540, T, fadeWin(t, A.brickw - 0.1, A.whitemarble + 0.05), pop(t, A.brickw - 0.1)); placeEl(el.skn, 540, T, fadeWin(t, A.whitemarble + 0.3, startOf('haul')), pop(t, A.whitemarble + 0.3));
    placeEl(el.km, 540, T, fadeWin(t, A.km - 0.1, startOf('clamp')), pop(t, A.km - 0.1)); placeEl(el.mak, 540, T + 108, fadeWin(t, A.km + 0.2, startOf('clamp')));
    placeEl(el.clp, 540, T, fadeWin(t, A.ironclamps - 0.05, endOf('clamp')), pop(t, A.ironclamps - 0.05));
    placeEl(el.leg, 540, T, fadeWin(t, A.legend, A.andit - 0.1), pop(t, A.legend)); placeEl(el.leg2, 540, T + 112, fadeWin(t, A.says + 0.25, A.andit - 0.1));
    if (shot === 'dome') {
      placeEl(el.two, 540, T - 10, fadeWin(t, A.twodomes - 0.1, A.lowone - 0.05), pop(t, A.twodomes - 0.1));
      placeEl(el.low, 540, toScreen(V3(0, 25.5, 0), camera).y, fadeWin(t, A.lowone - 0.05, A.giant - 0.25), pop(t, A.lowone - 0.05)); leader(ln2, el.gia, 800, 420, V3(9.4, 54.5, 0), fadeWin(t, A.giant - 0.05, A.huge - 0.05));
      placeEl(el.emp, 540, toScreen(V3(0, 45, 0), camera).y, fadeWin(t, A.empty - 0.1, endOf('dome')), pop(t, A.empty - 0.1));
    } else for (const k of ['two', 'low', 'gia', 'emp']) el[k].style.opacity = 0;
    if (shot === 'towers') {
      placeEl(el.lean, 540, T, fadeWin(t, A.leanw - 0.1, A.ifone - 0.1), pop(t, A.leanw - 0.1)); placeEl(el.exa, 540, 1590, fadeWin(t, A.leanw, A.ifone - 0.1) * 0.95);
      placeEl(el.miss, 540, T, fadeWin(t, A.miss - 0.15, endOf('towers')), pop(t, A.miss - 0.15)); placeEl(el.imag2, 540, 1590, fadeWin(t, A.ifone, endOf('towers')) * 0.95);
      const o = fadeWin(t, A.leanw + 0.1, A.ifone - 0.05); [[0, -1], [1, 1]].forEach(([k, s], i) => { const m = taj.mins[k], b = m.position, u = b.clone().add(V3(0, 46, 0)); setLine(pl[i], [toScreen(b, camera), toScreen(u, camera)], o * 0.8); const v = V3(0, 46, 0).applyQuaternion(m.quaternion).add(b); setLine(ax[i], [toScreen(b, camera), toScreen(v, camera)], o * 0.95); });
    } else for (const k of ['lean', 'exa', 'miss', 'imag2']) el[k].style.opacity = 0;
    placeEl(el.still, 540, T - 40, 0);
  }

  // ================================================================== small actors
  const rnd = mulberry(99), DS = Array.from({ length: 420 }, () => [rnd(), rnd(), rnd(), rnd(), rnd()]);
  /** Dust and spray round the sinking tomb. */
  function sinkFx(t) {
    const d = sinkD(t); if (d < 0.05 && t > 8.6) return;
    for (let i = 0; i < 300; i++) { const q = DS[i], s = q[0] * 6.6 - 0.05, age = t - s; if (age < 0 || age > 2.8) continue; const u = age / 2.8, per = q[1] * 4, k = Math.floor(per), f = (per - k) * 2 - 1, R = 50 + q[2] * 7; const [x, z] = [[-R, f * R], [f * R, R], [R, f * R], [f * R, -R]][k]; const wetK = clamp01((sinkD(s) - 7) / 9), y = Math.max(-sinkD(s) * 0.5 - 2, WATER) + u * (6 + 9 * q[3]), out = 1 + u * 0.22, a = 0.34 * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u) * back(t) * (1 - 0.6 * ramp(s, 4.2, 6.6)); const c = wetK > q[4] ? [0.62, 0.60, 0.55] : [0.66, 0.53, 0.38]; dust.add(x * out, y, z * out, 7 + 15 * u + 5 * q[3], c[0], c[1], c[2], a, q[3] * 6 + age * 0.3, q[4]); }
    for (let i = 300; i < 420; i++) { const q = DS[i], s = 1.25 + q[0] * 5.2, age = t - s; if (age < 0 || age > 1.5) continue; const u = age / 1.5, z = (q[1] - 0.5) * 108, x = -63 - q[2] * 10 - u * 5, y = WATER + (13 + 9 * q[3]) * u * (1 - u) * 3.0; dust.add(x, y, z, 4 + 9 * u, 0.80, 0.80, 0.77, 0.34 * (1 - u) * Math.min(1, u * 7) * back(t), q[4] * 6, q[3]); }
  }
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.045, 2.6, 8), new THREE.MeshStandardMaterial({ color: '#3A2415', roughness: 0.9 }), 7); posts.castShadow = true; posts.frustumCulled = false; scene.add(posts);
  const carriers = Array.from({ length: 52 }, (_, i) => { const r = mulberry(300 + i); return { lane: (r() - 0.5) * 58, z: r() * 46, v: 1.15 + r() * 0.45, ph: r() * 6.28, dir: r() < 0.72 ? 1 : -1, tw: (r() - 0.5) * 0.3 }; });
  function torch(k, x, y, z, t, I) { const f = 1 + 0.12 * Math.sin(t * 17 + k * 2) + 0.08 * Math.sin(t * 29 + k); if (k < 3) { pts[k].position.set(x, y + 0.5, z); pts[k].intensity = I * f; } for (let j = 0; j < 7; j++) { const u = (t * 1.7 + j / 7 + k * 0.37) % 1; glow.add(x + Math.sin(t * 6 + j + k) * 0.05 * u, y + u * 0.75, z, 0.34 * (1 - u * 0.6), 2.4 * (1 - u * 0.4), 1.05 * (1 - u * 0.75), 0.22 * (1 - u), 0.75 * (1 - u), j, k * 0.1 + j * 0.2); } glow.add(x, y + 0.25, z, 2.2, 0.55, 0.24, 0.07, 0.10 * f, 0, 0.3); posts.setMatrixAt(k, MM.makeTranslation(x, y - 1.3, z)); posts.instanceMatrix.needsUpdate = true; }

  // ================================================================== update
  const S0 = { bank: 1, face: 0, terr: 1, river: 1, trees: 1, taj: 1, cap: 0, jaw: 1, wells: 0, legsOn: 0, scaf: 0, ele: 0, clamp: 0, block: 0, fly: 0, ghost: 0, ppl: 0, load: 0, reg: 0 };
  const arr = (f) => Array.from({ length: 7 }, (_, i) => f(i));
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t, shot = shotAt(ft), st = { ...S0 };
    const cam = cameraFor(shot, t); if (Q.get('cam')) { const c = Q.get('cam').split(',').map(Number); Object.assign(cam, C(...c.slice(0, 6), c[6] || 40)); }
    camera.position.copy(cam.pos); camera.fov = cam.fov; const macro = ['clamp', 'sand', 'bank', 'haul', 'night'].includes(shot); camera.near = shot === 'clamp' ? 0.05 : macro ? 0.3 : 3; camera.far = shot === 'clamp' ? 60 : 6500; camera.up.set(0, 1, 0); camera.lookAt(cam.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    let skyK = 'day', foc = V3(0, 14, 0), R = 96, mir = false; for (const p of pts) p.intensity = 0;
    TU.uBuild.value = 1e4; TU.uSkin.value = 1; TU.uCut.value = 1e6; TU.uCapL.value = 1; TU.uWet.value = -1e4; TU.uWarm.value = 0;
    const tw = shot === 'end' ? t - D : t;                    // water and clouds run into frame 0: no jump at the loop
    WU.uT.value = tw; WU.uTerr.value = 1; WU.uGarden.value = 1; WU.uSoil.value = 1e6; WU.uSink.value.set(0, 0); WU.uFaceL.value = 1; WU.uShafts.value = 0; WU.uShore.value = 0; WU.uDamp.value = shot === 'sand' ? 1 : 0;
    river.material.uniforms.uT.value = tw; river.material.uniforms.uTime.value = tw; sky.material.uniforms.uTime.value = tw; river.material.uniforms.uRefK.value = 0; river.material.uniforms.uChurn.value.set(0, 0, 0, 0);
    taj.group.position.set(0, 0, 0); taj.group.rotation.set(0, 0, 0); let pose = {};
    dust.begin(); glow.begin(); ppl.begin(); let wellS = { t, half: false, legs: false, dig: arr(() => -1), line: arr(() => 0), fill: arr(() => -99) };
    trees.userData.garden.visible = true; trees.userData.wild.position.z = shot === 'wells' ? -330 : 0;

    if (shot === 'hook') {
      const d = sinkD(t), a = sinkA(t); WU.uSink.value.set(d, a); taj.group.position.y = -d; taj.group.rotation.set(-a * 0.22, 0, a); if (d > 0.01) TU.uWet.value = WATER + 1.5 + 2.2 * clamp01(d / 30) - (1 - back(t)) * 30;
      pose.lean = 0.10 * a / 0.165 * (0.6 + 0.4 * Math.sin(t * 1.3)); WU.uSoil.value = soilHook(t); st.face = WU.uSoil.value < 1e5; wellS.legs = st.face; st.wells = st.face && d < 0.4; st.legsOn = st.face && d < 25; wellS.glow = 0.16 * ramp(t, REW1 - 0.2, A.hidden + 0.4);
      river.material.uniforms.uChurn.value.set(-6, 0, 40, clamp01(d / 14) * back(t)); sinkFx(t); mir = t < REW1 + 0.2; WU.uFaceL.value = 0.92; terr.userData.set(d);
    } else terr.userData.set(0);
    if (shot === 'end') { WU.uSoil.value = soilEnd(t); st.face = WU.uSoil.value < 1e5; wellS.legs = st.face; st.wells = st.legsOn = st.face; wellS.glow = 0.16 * (1 - ramp(t, OUT0 + 0.4, D - 1)); mir = t > D - 2.6; WU.uFaceL.value = 0.92; }
    if (shot === 'bank') {
      Object.assign(st, { terr: 0, taj: 0, jaw: 0, ghost: 1, ppl: 1, reg: 1 }); WU.uShore.value = 1; ghost.mesh.position.y = -5; WU.uTerr.value = 0; WU.uGarden.value = 0; trees.userData.garden.visible = false; skyK = 'dusk'; foc = EMP.clone(); R = 14; mir = true;
      ghost.U.uK.value = ramp(t, A.chose - 0.1, A.hertomb + 0.75, ease.inOut); ghost.U.uA.value = 1; ghost.U.uPx.value = 3.3 * SS / 1.5;
      const br = Math.sin(t * 1.5) * 0.012, look = ramp(t, A.mumtaz, A.mumtaz + 0.7) * (1 - ramp(t, A.chose - 0.5, A.chose + 0.3)); const arm = ramp(t, A.chose - 0.35, A.chose + 0.5) * (1 - ramp(t, A.eventhough - 0.6, A.eventhough));
      put(0, EMP.x, EMP.y, EMP.z, EYAW, { scale: 1.02, arms: [0.35 - 0.2 * look, 0.9, lerp(0.35, 1.42, arm), lerp(0.9, 0.12, arm), 0.06, 0.08], lean: 0.03 + br + 0.05 * look, headTilt: 0.05 - 0.34 * look, headTurn: 0.05 });
      
    }
    if (shot === 'sand') {
      Object.assign(st, { terr: 0, taj: 0, jaw: 0, block: 1, ppl: 1 }); WU.uTerr.value = 0; WU.uGarden.value = 0; trees.userData.garden.visible = false; foc = BLK.clone(); R = 13;
      const a = startOf('sand'), u = lin(t, A.eventhough + 0.15, endOf('sand') + 0.1), d = 0.04 + 0.95 * soft(u) + 0.02 * Math.sin(t * 9) * u * (1 - u); blockS.set(d, 0.115 * soft(u));
      const w = lin(t, A.cantcarry - 0.2, A.heavy + 0.4);
      [[-4.3, -3.0, 0.5], [-2.2, -5.2, 1.0], [1.2, -5.8, 1.7], [-6.4, -1.0, 0.15], [-5.6, -5.6, 0.75], [3.9, -5.0, 2.3]].forEach(([x, z, yw], i) => { const k = i % 3; put(10 + i, BLK.x + x * (1 + 0.10 * w), BLK.y + 0.02, BLK.z + z * (1 + 0.10 * w), -yw, { arms: k === 0 ? [lerp(0.6, 2.3, w), 0.6, lerp(0.6, 2.4, w), 0.5, 0.2, 0.25] : k === 1 ? [0.9, 1.9, 0.9, 1.9, 0.35, 0.35] : [0.2, 0.3, lerp(0.2, 1.5, w), 0.2, 0.1, 0.1], lean: 0.05 - 0.14 * w, headTilt: -0.2, mouth: 0.15 + 0.5 * w }); });
      for (let i = 0; i < 26; i++) { const q = DS[i], s = A.eventhough + q[0] * 2.6, age = t - s; if (age < 0 || age > 0.8) continue; const v = age / 0.8, e = q[1] * 6.28, r = 1.75 + 0.5 * v; dust.add(BLK.x + Math.cos(e) * r * 1.2, BLK.y + 0.1 + 0.7 * v * (1 - v) * 4 * q[2], BLK.z + Math.sin(e) * r * 1.2, 0.16 + 0.3 * v, 0.45, 0.37, 0.27, 0.55 * (1 - v), q[3] * 6, q[4]); }
    }
    if (shot === 'wells') {
      Object.assign(st, { terr: 0, taj: 0, jaw: 0, wells: 1, legsOn: 1, face: 1, ppl: 1 }); WU.uTerr.value = 0; WU.uGarden.value = 0; trees.userData.garden.visible = false; skyK = 'noon'; foc = V3(0, -8, 0); R = 58;
      const stg = (i) => (i === 3 ? 0 : 0.12 + 0.07 * ((i * 5) % 7)), dig0 = startOf('wells') + 0.2, dig1 = A.lined + 0.2;
      const swap = A.untilfull + 0.12, open = ramp(t, swap, A.stonelegs + 0.2, ease.inOut), full = t >= swap;
      wellS = { t, half: !full, legs: full, leg: full ? lerp(WELL_Z0, 42, ramp(t, swap, swap + 0.9)) : 1e6, winch: t < swap + 0.05, dig: arr((i) => lerp(-1.2, -30.8, soft(lin(t, dig0 + stg(i), dig1 + stg(i))))), line: arr((i) => lerp(-0.6, -31.5, soft(lin(t, A.lined - 0.1 + stg(i), A.packed + stg(i))))), fill: arr((i) => lerp(-31, -1.15, soft(lin(t, A.packed + 0.1 + stg(i) * 0.6, A.untilfull + 0.05)))), pour: fadeWin(t, A.packed, A.untilfull + 0.2), glow: 0.14 * open };
      WU.uSoil.value = lerp(WELL_Z0, -49, open);
      if (t < swap + 0.4) { let n = 10; const keep = 1 - ramp(t, swap, swap + 0.35);
        for (let i = 0; i < 7; i++) { const c = Math.sin(t * 3.8 + i * 1.7); for (const s of [-1, 1]) put(n++, wellX(i) + s * 3.75, -1.05, WELL_Z0 - 0.75, s > 0 ? Math.PI : 0, { arms: [1.1 + 0.45 * c * s, 0.7, 1.1 - 0.45 * c * s, 0.7, 0.05, 0.05], lean: 0.18 + 0.12 * c * s, fade: 1 - keep });
          const wk = walkPose(t * 5 + i, 1), x = wellX(i) - 7 + ((t * 1.2 + i * 2.1) % 8) * 1.0; put(n++, x, -1.02, -1.5 - (i % 3) * 1.7, 0, { ...wk, fade: 1 - keep }); put(n++, wellX(i) + 5.4 - ((t * 1.05 + i * 3.3) % 9), -1.02, -6 - (i % 2) * 2.2, Math.PI, { ...walkPose(t * 4.6 + i * 2, 1), arms: [2.7, 0.5, 2.7, 0.5, 0.1, 0.1], fade: 1 - keep }); }
        if (wellS.dig[3] < -6 && t < A.packed + 0.2) for (const s of [-1, 1]) { const k = Math.sin(t * 7 + s); put(n++, s * 1.05, wellS.dig[3], WELL_Z0 - 0.75, s > 0 ? Math.PI : 0, { arms: [1.0 + 0.9 * k, 0.6, 1.1 + 0.9 * k, 0.5, 0.05, 0.05], lean: 0.5 + 0.25 * k, knee: 0.4, thigh: 0.3 }); } }
    }
    if (shot === 'brick') {
      st.fly = 1; const a = startOf('brick'); const bh = lerp(1.0, 76, ramp(t, a - 0.1, A.whitemarble + 0.1, (u) => soft(u) * 0.55 + u * 0.45)); TU.uBuild.value = bh > 75.5 ? 1e4 : bh; TU.uSkin.value = ramp(t, A.whitemarble - 0.05, endOf('brick') - 0.02, (u) => u * 0.7 + 0.3 * soft(u));
      fly.set(t, bh, 1 - ramp(t, A.whitemarble - 0.5, A.whitemarble), TU.uSkin.value, 1); TU.uCapL.value = 1.3;
      for (let i = 0; i < 60; i++) { const q = DS[i], u = (t * 0.55 + q[0]) % 1, e = q[1] * 6.28, k = 1 - ramp(t, A.whitemarble - 0.5, A.whitemarble); dust.add(Math.cos(e) * (30 + 8 * u), Math.min(bh, 40) + u * 4, Math.sin(e) * (30 + 8 * u), 4 + 7 * u, 0.70, 0.55, 0.42, 0.13 * (1 - u) * k * Math.min(1, u * 5), q[2] * 6, q[3]); }
    }
    if (shot === 'haul') {
      Object.assign(st, { ele: 1, ppl: 1 }); TU.uSkin.value = 0.42; const x = EL(t), ph = -(x) / 2.0 * Math.PI * 2 * 0.62; foc = V3(x + 2, 2, ELZ); R = 13;
      eleph.group.position.set(x, 0, ELZ); eleph.group.rotation.y = Math.PI; eleph.set(ph, 1, t); cart.group.position.set(x + 7.6, 0, ELZ); cart.group.rotation.y = Math.PI; cart.set(-x);
      put(3, x - 1.08, 2.52 - 0.42 + 0.02 * Math.sin(ph * 2), ELZ, Math.PI, { sit: true, scale: 0.98, arms: [0.7, 0.5, 1.2 + 0.2 * Math.sin(t * 2.1), 0.5, 0.15, 0.1], lean: 0.05, headTilt: -0.05, thigh: -0.25, knee: -0.6 });
      [[-2.6, 2.1, 0], [3.4, 2.5, 1], [6.4, 2.4, 2], [9.2, 2.6, 3], [5.0, -2.6, 4], [1.5, -2.4, 5], [12.4, 2.0, 6], [15.5, 1.2, 7], [18, 2.6, 8]].forEach(([dx, dz, k]) => { const push = k === 2 || k === 3; put(20 + k, x + dx, 0, ELZ + dz, Math.PI + (push ? 0.15 : 0), { ...walkPose(ph * 1.25 + k * 1.9, 0.9), ...(push ? { arms: [1.35, 0.25, 1.35, 0.25, 0.1, 0.1], lean: 0.3 } : k === 0 ? { arms: [0.2, 0.3, 1.7 + 0.15 * Math.sin(t * 3), 0.3, 0.05, 0.15] } : {}) }); });
      for (let i = 0; i < 50; i++) { const q = DS[i], per = 1.9, u = ((t + q[0] * per) % per) / per, s = t - u * per, xx = EL(s) + [-0.9, 0.9, 6.0, 9.2][i % 4]; dust.add(xx + (q[1] - 0.5) * 1.6, 0.12 + 0.6 * u, ELZ + (q[2] - 0.5) * 3.2, 0.5 + 1.7 * u, 0.70, 0.53, 0.38, 0.20 * Math.sin(Math.min(1, u * 6) * 1.57) * (1 - u), q[3] * 6, q[4]); }
    }
    if (shot === 'clamp') {
      for (const k of Object.keys(st)) st[k] = 0; st.clamp = 1; skyK = 'day'; foc = V3(0, -1000, 0); R = 2.2; const a = startOf('clamp');
      const hit = A.ironclamps - 0.22, dr = ramp(t, hit - 0.6, hit, ease.in); clampS.set(ramp(t, a - 0.5, a + 0.42, ease.out), dr); const age = t - hit;
      if (age > 0 && age < 0.7) for (let i = 0; i < 46; i++) { const q = DS[i], u = age / 0.7, e = q[0] * 6.28; dust.add(Math.cos(e) * (0.05 + 0.45 * u * q[1]) + (q[2] - 0.5) * 0.6, -1000 + 0.02 + 0.16 * u * q[3], 0.1 + Math.sin(e) * (0.04 + 0.3 * u * q[1]), 0.02 + 0.05 * u, 0.86, 0.82, 0.75, 0.22 * (1 - u) ** 2, q[4] * 6, q[3]); }
    }
    if (shot === 'scaf' || shot === 'night' || shot === 'dawn') {
      const nt = shot === 'night'; st.scaf = 1; const a = startOf(shot);
      const top = shot === 'scaf' ? lerp(3, scaf.top, ramp(t, a - 0.1, A.bricktoo + 0.2, (u) => soft(u) * 0.6 + u * 0.4)) : nt ? lerp(62, 27, soft(lin(t, a, endOf('night')))) : lerp(13, 1, ramp(t, a - 0.1, a + 0.7, ease.out)); scaf.U.uTop.value = top; if (shot === 'dawn' && t > a + 0.75) st.scaf = 0;
      if (shot === 'scaf') { fly.set(t, Math.min(top, 60), 1 - ramp(t, A.bricktoo, A.bricktoo + 0.4), 1, 0); st.fly = 1; }
      if (nt) {
        Object.assign(st, { ppl: 1, load: 1 }); skyK = 'night'; foc = V3(-8, 6, 58); R = 46;
        carriers.forEach((c, i) => { const span = 46, u = ((c.z + c.v * (t - a) * c.dir) % span + span) % span, z = 46 + u, y = 0; const spd = c.v * 3.6; put(20 + i, c.lane - 6, y, z, (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2) + c.tw, { ...walkPose(t * spd + c.ph, 0.9), ...(c.dir > 0 ? { arms: [2.55, 0.75, 2.55, 0.75, 0.12, 0.12], lean: 0.02, headTilt: 0 } : {}) }); });
        put(0, -6, YP, 46.4, -Math.PI / 2, { scale: 1.02, arms: [0.3, 0.8, 1.55 + 0.1 * Math.sin(t * 1.7), 0.15, 0.05, 0.3], headTilt: -0.12, mouth: 0.4 }); put(1, -9.4, YP, 46.0, -Math.PI / 2, stand(t)); put(2, -2.8, YP, 46.0, -Math.PI / 2, stand(t + 2)); st.reg = 1;
        torch(0, -17.5, 2.6, 76, t, 60); torch(1, 3.5, 2.6, 68, t, 60); torch(2, -7.5, 9.0, 46.8, t, 90); torch(3, -27, 2.6, 60, t, 0); torch(4, 12, 2.6, 58, t, 0); torch(5, -13, 9.0, 46.8, t, 0); torch(6, 1.2, 9.0, 46.8, t, 0);
      }
      const dk = shot === 'scaf' ? 0 : 1 - (shot === 'dawn' ? ramp(t, a + 0.4, a + 1.2) : 0); if (dk > 0) for (let i = 0; i < 70; i++) { const q = DS[i], u = (t * 0.5 + q[0]) % 1, e = q[1] * 6.28, r = 38 + 8 * u; dust.add(Math.cos(e) * r, YP + (nt ? 14 * q[2] : 3) + u * 5, Math.sin(e) * r, 6 + 9 * u, nt ? 0.085 : 0.78, nt ? 0.07 : 0.6, nt ? 0.055 : 0.46, 0.16 * (1 - u) * dk * Math.min(1, u * 5), q[2] * 6, q[3]); }
      if (shot === 'dawn') skyK = 'dawn';
    }
    if (shot === 'dome') {
      skyK = 'dawn'; const c = lerp(34, 0, ramp(t, A.domew + 0.1, A.twodomes + 0.15, ease.inOut)); TU.uCut.value = t < A.domew + 0.1 ? 1e6 : c; st.cap = t >= A.domew + 0.1; TU.uCapL.value = 0.95; st.ppl = 1; foc = V3(0, 30, 0); R = 52;
      const li = ramp(t, A.twodomes - 0.2, A.lowone), vo = ramp(t, A.huge - 0.3, A.empty + 0.2); pts[0].color.set('#FFB366'); pts[0].position.set(0, 15.5, -1.5); pts[0].intensity = 210 * li; pts[1].color.set('#FFD9A8'); pts[1].position.set(0, 46, -3); pts[1].intensity = 34 * li + 150 * vo; pts[2].color.set('#FFB366'); pts[2].position.set(0, 9, 3); pts[2].intensity = 40 * li;
      if (li > 0) { [[-6.2, -3, -0.6], [-4.6, -4.4, -0.9], [5.6, -3.4, -2.4], [6.7, -2.2, -2.7], [3.6, -5.6, -1.9], [-2.6, -6, -1.3], [-7, -1.4, -0.2]].forEach(([x, z, yw], i) => put(10 + i, x, YP + 0.02, z, yw, { ...stand(t + i), headTilt: 0.42 * ramp(t, A.lowone, A.inside) })); }
      if (vo > 0) for (let i = 0; i < 60; i++) { const q = DS[i], e = q[0] * 6.28 + t * 0.12 * (q[1] - 0.5), r = 8.6 * Math.sqrt(q[2]); glow.add(Math.cos(e) * r, 35 + q[3] * 21 + Math.sin(t * 0.7 + q[4] * 9) * 0.8, -Math.abs(Math.sin(e) * r) - 0.3, 0.34, 1.0, 0.8, 0.5, 0.42 * vo * (0.5 + 0.5 * Math.sin(t * 2 + q[4] * 30)), 0, q[1]); }
    } else pts.forEach((p) => p.color.set('#FF9A48'));
    if (shot === 'towers') {
      pose.lean = 0.075 * ramp(t, A.leanw - 0.15, A.outwards + 0.3); const f0 = A.ifone, f1 = A.miss + 0.1, u = lin(t, f0, f1); let an = 0.1 * soft(clamp01(u * 2)) * 0 + 1.47 * (u ** 2.6); const age = t - f1; if (age > 0) an = 1.47 - 0.03 * Math.exp(-age * 5) * Math.abs(Math.sin(age * 14)); pose.fall = [0, an];
      const dir = V3(-1, 0, 1).normalize(), base = V3(-MINX, 0, MINX); if (age > -0.05 && age < 3) for (let i = 0; i < 260; i++) { const q = DS[i], s = q[0] * 0.18, ag = age - s; if (ag < 0) continue; const u2 = Math.min(1, ag / 2.4), p = base.clone().addScaledVector(dir, 6 + q[1] * 38), sd = q[2] < 0.5 ? -1 : 1, o = sd * (3 + 13 * (1 - Math.exp(-ag * 1.8)) * q[3]); dust.add(p.x + o * 0.707, 0.8 + 7 * q[4] * (1 - Math.exp(-ag * 1.4)), p.z + o * 0.707, 3.5 + 10 * (1 - Math.exp(-ag * 1.3)), 0.74, 0.62, 0.48, 0.17 * (1 - u2) * Math.min(1, ag * 10), q[3] * 6 + ag * 0.2, q[2]); }
    }
    ppl.commit();
    // loads on heads
    if (st.load) { for (let i = 0; i < 52; i++) for (let j = 0; j < 6; j++) { const on = carriers[i].dir > 0; if (!on) { load.setMatrixAt(i * 6 + j, ZERO); continue; } M2.makeTranslation(0.0, 0.40 + 0.08 * j, 0.0); MM.multiplyMatrices(ppl.headMat[20 + i], M2); M2.makeRotationY(Math.PI / 2 + 0.12 * Math.sin(i * 3 + j * 5)); load.setMatrixAt(i * 6 + j, MM.clone().multiply(M2)); } load.instanceMatrix.needsUpdate = true; }
    if (st.reg) { regalia.matrix.copy(ppl.headMat[0]); regalia.matrixWorldNeedsUpdate = true; }
    if (st.wells) wells.set(wellS); taj.set(pose);
    const V = [[bank, st.bank], [face, st.face], [floor, st.legsOn], [terr, st.terr], [river, st.river], [trees, st.trees], [taj.group, st.taj], [cap, st.cap], [jaw, st.jaw], [wells.group, st.wells], [scaf.mesh, st.scaf], [eleph.group, st.ele], [cart.group, st.ele], [clampS.group, st.clamp], [blockS.group, st.block], [fly.group, st.fly], [ghost.mesh, st.ghost], [ppl.group, st.ppl], [load, st.load], [posts, st.load], [cloak, st.reg && shot === 'bank'], [regalia, st.reg]];
    for (const [o, v] of V) o.visible = !!v; sky.visible = true;
    dust.commit(); glow.commit();
    const sk = applySky(skyK); aim(foc, R, sk.sunDir); fog.near = 260; fog.far = skyK === 'night' ? 900 : 2600; scene.fog = shot === 'clamp' ? null : fog;
    if (shot === 'dawn') { const k = ramp(t, startOf('dawn') - 0.1, startOf('dawn') + 0.9); sun.intensity = sk.I * (0.25 + 0.75 * k); scene.environmentIntensity = sk.env * (0.5 + 0.5 * k); }
    if (mir) { mirror.render(scene, camera, river, [dust.mesh, glow.mesh, face]); river.material.uniforms.uRefK.value = 1; }
    if (!opt.sub) overlays(ft, shot);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.parent?.name || m.type) + ': ' + (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog).slice(0, 500)); } }); return out; };
  window.dbg = { cam: (t) => { const s = shotAt(t), c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)), fov: c.fov }; }, tris: () => renderer.info.render };
  const EXP = { hook: 0.98, end: 0.98, bank: 1.3, sand: 1.0, wells: 0.95, brick: 0.95, haul: 1.0, clamp: 0.95, scaf: 0.95, night: 1.7, dawn: 1.0, dome: 1.0, towers: 0.96 };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.30, exposure: 1.0, bloom: 0.12, bloomThreshold: 1.05, bg: P.bg },
    blurSamples(t) { const n = Number(Q.get('blur') ?? 2); const s = shotAt(t); if (s === 'hook' && t > REW0 - 0.1 && t < A.hidden + 0.4) return n; if (s === 'towers' && t > A.ifone && t < A.miss + 0.4) return n; if (s === 'wells' && t > A.untilfull && t < A.full + 0.4) return n; return 1; },
    look(t) {
      const s = shotAt(t), o = { exposure: EXP[s], bloom: s === 'night' ? 0.2 : 0.12 };
      const c = cameraFor(s, t); if (s === 'bank') { const d = c.pos.distanceTo(EMP.clone().add(V3(0, 1.5, 0))); o.dof = { focus: d * lerp(1, 5, ramp(t, A.chose, A.hertomb)), range: d * 1.6, max: 5 * (1 - ramp(t, A.chose, A.hertomb)) }; }
      if (s === 'sand') o.dof = { focus: c.pos.distanceTo(BLK), range: 14, max: 6 }; if (s === 'haul') o.dof = { focus: 15, range: 40, max: 4 }; if (s === 'clamp') o.dof = { focus: c.pos.distanceTo(V3(0, -1000, 0.1)), range: 1.5, max: 7 };
      return o;
    },
  };
}
