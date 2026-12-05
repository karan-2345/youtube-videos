// scenes/3d/lib/city.js -- Sydney Harbour around Bennelong Point (x east, z north, metres, the Opera House at the
// origin): the shoreline as a height mask (terrain + the sea's shallows), the Harbour Bridge, the city's towers and
// Sydney Tower, the North Shore, the Botanic Garden's trees, ferries and yachts. Rough geography, real layout:
// Sydney Cove and Circular Quay to the west, Farm Cove to the east, the bridge 900 m to the west-north-west.
import * as THREE from 'three';
import { NOISE, mulberry, fbm } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const MAP = { x0: 0, z0: -200, size: 5600 };        // the land mask's square (centre, size)

// coastline polygons (land), clockwise-ish, x east, z north
const SOUTH = [[-2800, -3000], [-2800, 60], [-1500, 80], [-1100, 120], [-860, 150], [-760, 170], [-650, 110], [-520, 30],
  [-420, -60], [-340, -230], [-290, -360], [-200, -400], [-110, -390], [-96, -270], [-92, -150], [92, -150], [120, -190],
  [180, -300], [260, -420], [380, -440], [480, -360], [540, -160], [590, 60], [650, 210], [720, 250], [790, 190],
  [820, 40], [860, -180], [960, -260], [1100, -200], [1240, 20], [1400, 120], [1800, 180], [2800, 200], [2800, -3000]];
const NORTH = [[-2800, 760], [-1500, 720], [-1150, 660], [-980, 690], [-860, 700], [-720, 760], [-560, 700], [-430, 740],
  [-260, 820], [-80, 860], [160, 900], [420, 880], [700, 980], [1100, 1060], [1600, 1120], [2800, 1200], [2800, 3200], [-2800, 3200]];
export const BRIDGE = { x: -880, z0: 150, z1: 690, deck: 49, crown: 134 };

function landMask(res = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = res;
  const g = cv.getContext('2d');
  const toPx = ([x, z]) => [(x - MAP.x0) / MAP.size * res + res / 2, (z - MAP.z0) / MAP.size * res + res / 2];
  g.fillStyle = '#000'; g.fillRect(0, 0, res, res);
  g.filter = 'blur(3px)';
  g.fillStyle = '#fff';
  for (const poly of [SOUTH, NORTH]) { g.beginPath(); poly.forEach((p, i) => { const [a, b] = toPx(p); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); g.fill(); }
  // Bennelong Point itself (the broadwalk is modelled; this is its shallow footing)
  g.beginPath(); g.ellipse(...toPx([0, -20]), 95 / MAP.size * res, 140 / MAP.size * res, 0, 0, Math.PI * 2); g.fill();
  const img = g.getImageData(0, 0, res, res).data;
  const m = new Float32Array(res * res);
  for (let i = 0; i < res * res; i++) m[i] = img[i * 4] / 255;
  return { cv, m, res };
}

export function buildCity(P) {
  const group = new THREE.Group();
  const r = mulberry(31);
  const mask = landMask();
  const at = (x, z) => {                                     // bilinear mask lookup (0 water .. 1 land)
    const fx = (x - MAP.x0) / MAP.size * mask.res + mask.res / 2 - 0.5, fz = (z - MAP.z0) / MAP.size * mask.res + mask.res / 2 - 0.5;
    const ix = Math.max(0, Math.min(mask.res - 2, Math.floor(fx))), iz = Math.max(0, Math.min(mask.res - 2, Math.floor(fz)));
    const ax = Math.min(1, Math.max(0, fx - ix)), az = Math.min(1, Math.max(0, fz - iz));
    const g = (a, b) => mask.m[b * mask.res + a];
    return (g(ix, iz) * (1 - ax) + g(ix + 1, iz) * ax) * (1 - az) + (g(ix, iz + 1) * (1 - ax) + g(ix + 1, iz + 1) * ax) * az;
  };
  // the sea's land texture: R = 0.5 - depth / 120 (ocean.js); land 1, deep water about 0.2
  const lt = document.createElement('canvas'); lt.width = lt.height = 512;
  { const g = lt.getContext('2d'); g.filter = 'blur(2px)'; g.drawImage(mask.cv, 0, 0, 512, 512);
    const id = g.getImageData(0, 0, 512, 512); for (let i = 0; i < id.data.length; i += 4) { const v = id.data[i] / 255; const c = Math.round(255 * (0.2 + 0.8 * v)); id.data[i] = id.data[i + 1] = id.data[i + 2] = c; } g.putImageData(id, 0, 0); }
  const landTex = new THREE.CanvasTexture(lt); landTex.flipY = false; landTex.colorSpace = THREE.NoColorSpace;
  landTex.minFilter = THREE.LinearFilter; landTex.magFilter = THREE.LinearFilter;

  // ---------------------------------------------------------------- terrain: rocky shore, parkland, hills
  const height = (x, z) => {
    const m = at(x, z);
    if (m < 0.5) return -14 * (0.5 - m) * 2 - 1;
    const inland = Math.min(1, (m - 0.5) * 2);
    const north = z > 600 ? 1 : 0;
    const hill = (north ? 18 + 55 * fbm(x * 0.0016 + 3, z * 0.0016) * Math.min(1, (z - 700) / 500 + 0.3) : 4 + 26 * fbm(x * 0.0014, z * 0.0014 + 5) * Math.min(1, Math.max(0, (-z - 200) / 600) + Math.max(0, (Math.abs(x) - 500) / 900)));
    return 1.5 + inland * hill;
  };
  {
    const N = 320, S = MAP.size;
    const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2); g.translate(MAP.x0, 0, MAP.z0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i);
      // flatten round the Opera House forecourt (the podium sits there)
      let y = height(x, z);
      if (Math.abs(x) < 140 && z > -260 && z < -120) y = Math.min(y, 2.9);
      if (Math.abs(x) < 110 && z > -140 && z < 140) y = Math.min(y, -2);
      p.setY(i, y);
    }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = { value: 0 }; m.userData.U = sh.uniforms;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP3; varying vec3 vWN3;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP3 = (modelMatrix * vec4(transformed, 1.)).xyz; vWN3 = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP3; varying vec3 vWN3; uniform float uNight;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 p = vWP3; float slope = 1. - vWN3.y;
          float n = fbm(p.xz * 0.02), n2 = vnoise(p.xz * 0.15);
          vec3 grass = mix(vec3(0.20, 0.30, 0.12), vec3(0.33, 0.40, 0.18), n);
          vec3 bush = vec3(0.10, 0.17, 0.08) * (0.8 + 0.4 * n2);
          vec3 rock = mix(vec3(0.55, 0.45, 0.32), vec3(0.42, 0.36, 0.28), n2);   // Sydney sandstone
          vec3 town = mix(vec3(0.46, 0.43, 0.40), vec3(0.62, 0.52, 0.44), n2);
          vec3 c = mix(grass, bush, smoothstep(0.45, 0.6, n + 0.2 * n2));
          float urban = smoothstep(-300., -500., p.z) * smoothstep(-120., -350., p.x) + smoothstep(750., 900., p.z) * 0.6;
          c = mix(c, town, clamp(urban, 0., 0.85) * smoothstep(0.3, 0.6, vnoise(p.xz * 0.05) + 0.3));
          c = mix(c, rock, smoothstep(3.5, 0.5, p.y) + smoothstep(0.25, 0.5, slope));
          c = mix(c, vec3(0.12, 0.13, 0.12), smoothstep(-0.2, -2.0, p.y));   // wet below the waterline
          diffuseColor.rgb = c;`);
    };
    m.customProgramCacheKey = () => 'terrain';
    const terrain = new THREE.Mesh(g, m); terrain.receiveShadow = true;
    group.add(terrain);
    group.userData.terrainMat = m;
  }

  // ---------------------------------------------------------------- the Harbour Bridge
  const steel = new THREE.MeshStandardMaterial({ color: 0x5F676B, roughness: 0.55, metalness: 0.5 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xB9AE9B, roughness: 0.85 });
  const members = [];                                       // [a, b, thickness]
  const B = BRIDGE, half = (B.z1 - B.z0) / 2, zc = (B.z0 + B.z1) / 2;
  const yTop = (s) => B.crown - (B.crown - 62) * (s / half) ** 2;
  const yBot = (s) => (B.crown - 18) * (1 - (s / half) ** 2) + 2;
  const NP = 28;
  for (const side of [-1, 1]) {
    const x = B.x + side * 23;
    for (let k = 0; k < NP; k++) {
      const s0 = -half + (k / NP) * 2 * half, s1 = -half + ((k + 1) / NP) * 2 * half;
      const tA = V3(x, yTop(s0), zc + s0), tB = V3(x, yTop(s1), zc + s1), bA = V3(x, yBot(s0), zc + s0), bB = V3(x, yBot(s1), zc + s1);
      members.push([tA, tB, 3.4], [bA, bB, 4.2], [tA, bA, 1.6]);
      members.push(k % 2 ? [tA, bB, 1.2] : [bA, tB, 1.2]);
      // hangers: from the bottom chord down to the deck where the arch is above it
      if (yBot(s0) > B.deck + 2) members.push([V3(x, yBot(s0), zc + s0), V3(x, B.deck, zc + s0), 0.7]);
      // where the arch is below the deck, posts up to it
    }
  }
  for (let k = 0; k <= NP; k++) {
    const s = -half + (k / NP) * 2 * half;
    members.push([V3(B.x - 23, yTop(s), zc + s), V3(B.x + 23, yTop(s), zc + s), 1.0]);
    if (k < NP && k % 2 === 0) {
      const s1 = -half + ((k + 1) / NP) * 2 * half;
      members.push([V3(B.x - 23, yTop(s), zc + s), V3(B.x + 23, yTop(s1), zc + s1), 0.6], [V3(B.x + 23, yTop(s), zc + s), V3(B.x - 23, yTop(s1), zc + s1), 0.6]);
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const bridgeIM = new THREE.InstancedMesh(box, steel, members.length);
  members.forEach(([a, b, th], i) => {
    const mid = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a), L = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d.normalize());
    bridgeIM.setMatrixAt(i, new THREE.Matrix4().compose(mid, q, V3(th, th, L + th * 0.5)));
  });
  bridgeIM.castShadow = false;           // far outside the sun's shadow box: no shadow pass
  group.add(bridgeIM);
  // the deck (with the approach spans) and its piers
  const deck = new THREE.Mesh(new THREE.BoxGeometry(49, 3.2, 1300), new THREE.MeshStandardMaterial({ color: 0x4E5458, roughness: 0.7, metalness: 0.3 }));
  deck.position.set(B.x, B.deck, zc); deck.castShadow = false; group.add(deck);
  for (let z = zc - 640; z <= zc + 640; z += 52) {
    if (Math.abs(z - zc) < half + 30) continue;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(40, B.deck, 6), stone); pier.position.set(B.x, B.deck / 2 - 1, z); group.add(pier);
  }
  // the four pylons (granite, with the stepped tops)
  for (const zz of [B.z0 - 14, B.z1 + 14]) for (const side of [-1, 1]) {
    const py = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(20, 82, 34), stone); body.position.y = 41; py.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 28), stone); top.position.y = 86; py.add(top);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 22), stone); cap.position.y = 92; py.add(cap);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(20.6, 6, 2), new THREE.MeshStandardMaterial({ color: 0x2C2A27, roughness: 0.9 })); w.position.set(0, 70, s * 9); py.add(w); }
    py.position.set(B.x + side * 30, 0, zz);
    py.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    group.add(py);
  }

  // ---------------------------------------------------------------- towers: the city (south-west) and North Sydney
  const towers = [];
  const addTower = (x, z, w, d, h, kind) => towers.push({ x, z, w, d, h, kind });
  for (let i = 0; i < 260; i++) {
    const x = -880 + r() * 820, z = -1750 + r() * 1300;
    if (at(x, z) < 0.75 || (x > -260 && z > -520)) continue;
    const core = Math.exp(-(((x + 420) / 380) ** 2 + ((z + 1050) / 520) ** 2));
    const h = 25 + core * (120 + 160 * r() * r()) + 20 * r();
    addTower(x, z, 18 + 22 * r(), 18 + 22 * r(), h, r() < 0.7 ? 0 : 1);
  }
  for (let i = 0; i < 90; i++) {   // The Rocks / Circular Quay: low sandstone and brick
    const x = -760 + r() * 520, z = -380 + r() * 460;
    if (at(x, z) < 0.8 || x > -330) continue;
    addTower(x, z, 14 + 16 * r(), 14 + 16 * r(), 8 + 18 * r(), 2);
  }
  for (let i = 0; i < 70; i++) {   // North Sydney
    const x = -980 + r() * 520, z = 980 + r() * 380;
    const h = 30 + 120 * r() * r();
    addTower(x, z, 18 + 20 * r(), 18 + 20 * r(), h, r() < 0.6 ? 0 : 1);
  }
  for (let i = 0; i < 520; i++) {  // houses and flats on the North Shore and east of the gardens
    const x = -1600 + r() * 3600, z = 760 + r() * 900;
    if (at(x, z) < 0.85) continue;
    addTower(x, z, 9 + 12 * r(), 9 + 12 * r(), 6 + 14 * r() * r() + (r() < 0.08 ? 30 : 0), 3);
  }
  for (let i = 0; i < 160; i++) {
    const x = 860 + r() * 1300, z = -900 + r() * 1000;
    if (at(x, z) < 0.85) continue;
    addTower(x, z, 12 + 14 * r(), 12 + 14 * r(), 10 + 40 * r() * r(), r() < 0.5 ? 3 : 0);
  }
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.2 });
  towerMat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = { value: 0 }; towerMat.userData.U = sh.uniforms;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTw; varying vec4 vTw; varying vec3 vLoc; varying vec3 vN4;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTw = aTw; vLoc = position * aTw.xyz; vN4 = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uNight; varying vec4 vTw; varying vec3 vLoc; varying vec3 vN4;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kind = vTw.w;
        vec2 fp = abs(vN4.x) > 0.5 ? vLoc.zy : vLoc.xy;
        vec2 g = fp / vec2(kind > 2.5 ? 3.5 : 3.0, kind > 2.5 ? 3.0 : 3.6);
        vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) + 1e-3;
        float win = (1. - smoothstep(0.32 - w.x, 0.32 + w.x, f.x)) * (1. - smoothstep(0.3 - w.y, 0.3 + w.y, f.y));
        float roof = step(0.5, vN4.y);
        vec3 glassC = mix(vec3(0.07, 0.11, 0.15), vec3(0.24, 0.30, 0.36), h21(floor(g) * 0.37 + vTw.x));
        vec3 wall = kind < 0.5 ? mix(vec3(0.36, 0.40, 0.44), glassC, 0.75) : kind < 1.5 ? vec3(0.56, 0.54, 0.50) : kind < 2.5 ? vec3(0.60, 0.44, 0.31) : vec3(0.76, 0.70, 0.62);
        vec3 c = mix(wall, glassC * (kind < 0.5 ? 1. : 0.6), win * (kind < 0.5 ? 0.6 : 0.8));
        c = mix(c, vec3(0.35, 0.34, 0.33), roof);
        if (kind > 2.5) c = mix(c, vec3(0.62, 0.30, 0.20), roof);
        diffuseColor.rgb = c;
        float on = step(0.62, h21(floor(g) + floor(vTw.y * 7.)));
        vWinLit = win * on * (1. - roof) * uNight;
        vGlassy = (kind < 0.5 ? 0.35 + 0.5 * win : 0.15 * win) * (1. - roof);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, 0.12, vGlassy);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = 0.7 * vGlassy;')
      .replace('void main() {', 'float vWinLit = 0.; float vGlassy = 0.;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.76, 0.48) * vWinLit * 1.0;');
  };
  towerMat.customProgramCacheKey = () => 'towers';
  const tg = new THREE.BoxGeometry(1, 1, 1); tg.translate(0, 0.5, 0);
  const twAttr = new THREE.InstancedBufferAttribute(new Float32Array(towers.length * 4), 4);
  tg.setAttribute('aTw', twAttr);
  const towerIM = new THREE.InstancedMesh(tg, towerMat, towers.length);
  towers.forEach((T, i) => {
    const y0 = Math.max(0, height(T.x, T.z)) - 1;
    towerIM.setMatrixAt(i, new THREE.Matrix4().compose(V3(T.x, y0, T.z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (r() - 0.5) * 0.3), V3(T.w, T.h, T.d)));
    twAttr.setXYZW(i, T.w, T.h, T.d, T.kind);
  });
  towerIM.castShadow = false; towerIM.receiveShadow = true;
  group.add(towerIM);
  // Sydney Tower: a shaft, the golden turret, the spire
  {
    const st = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xC9A04A, roughness: 0.3, metalness: 0.8 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 250, 16), new THREE.MeshStandardMaterial({ color: 0x9AA0A2, roughness: 0.5, metalness: 0.4 })); shaft.position.y = 125; st.add(shaft);
    const tur = new THREE.Mesh(new THREE.CylinderGeometry(16, 13, 26, 28), gold); tur.position.y = 252; st.add(tur);
    const tur2 = new THREE.Mesh(new THREE.CylinderGeometry(13, 16, 8, 28), gold); tur2.position.y = 238; st.add(tur2);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 50, 8), steel); sp.position.y = 290; st.add(sp);
    st.position.set(-470, Math.max(0, height(-470, -1250)), -1250);
    group.add(st);
  }

  // ---------------------------------------------------------------- trees (the Botanic Garden, the North Shore)
  const treePts = [];
  for (let i = 0; i < 2600; i++) {
    const x = -300 + r() * 1300, z = -700 + r() * 960;
    if (at(x, z) < 0.9 || (x < 140 && z > -260) || (x < -100)) continue;
    treePts.push([x, z, 0.8 + 0.6 * r()]);
  }
  for (let i = 0; i < 2600; i++) {
    const x = -2000 + r() * 4200, z = 740 + r() * 900;
    if (at(x, z) < 0.9) continue;
    treePts.push([x, z, 0.7 + 0.7 * r()]);
  }
  for (let i = 0; i < 26; i++) treePts.push([-110 + i * 8.5 + r() * 2, -238 + r() * 6, 1.1]);   // figs along the forecourt edge
  const tgeo = new THREE.IcosahedronGeometry(1, 1);
  { const p = tgeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + 0.3 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.8 * k, p.getZ(i) * k); } tgeo.computeVertexNormals(); }
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2E4A22, roughness: 0.9 });
  const treeIM = new THREE.InstancedMesh(tgeo, leaf, treePts.length);
  treePts.forEach(([x, z, s], i) => {
    const sz = 6 * s;
    treeIM.setMatrixAt(i, new THREE.Matrix4().compose(V3(x, height(x, z) + sz * 0.7, z), new THREE.Quaternion(), V3(sz, sz, sz)));
    treeIM.setColorAt(i, new THREE.Color().setHSL(0.24 + r() * 0.07, 0.35 + r() * 0.2, 0.13 + r() * 0.09));
  });
  treeIM.castShadow = false; treeIM.receiveShadow = true;
  group.add(treeIM);

  // ---------------------------------------------------------------- a ferry and yachts
  const ferry = buildFerry();
  group.add(ferry);
  const yachts = new THREE.Group();
  const sailM = new THREE.MeshStandardMaterial({ color: 0xF4F1E8, roughness: 0.6, side: THREE.DoubleSide });
  const hullM = new THREE.MeshStandardMaterial({ color: 0xEDEDED, roughness: 0.4 });
  const yachtList = [];
  for (let i = 0; i < 9; i++) {
    const y = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 10), hullM); hull.position.y = 0.4; y.add(hull);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, -2.5, 0, 14, -0.8, 0, 1, 3.5], 3)); sg.computeVertexNormals();
    y.add(new THREE.Mesh(sg, sailM));
    const jib = new THREE.BufferGeometry(); jib.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 4.6, 0, 12, -0.6, 0, 1, -0.2], 3)); jib.computeVertexNormals();
    const j = new THREE.Mesh(jib, sailM); j.position.x = 0.05; y.add(j);
    yachts.add(y);
    yachtList.push({ g: y, x: -500 + r() * 1300, z: 200 + r() * 420, h: r() * 6.28, v: 1.5 + 2 * r() });
  }
  group.add(yachts);

  return {
    group, landTex, height, at, bridge: bridgeIM, ferry, yachts: yachtList, towerMat, leaf,
    setNight(k) {
      if (towerMat.userData.U) towerMat.userData.U.uNight.value = k;
      if (group.userData.terrainMat.userData.U) group.userData.terrainMat.userData.U.uNight.value = k;
    },
  };
}

/** A Sydney ferry (green hull, cream decks, a wheelhouse at each end): ~ 36 m. Local +z = forward. */
function buildFerry() {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x1E5A38, roughness: 0.5 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xEDE4CB, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1C2226, roughness: 0.15, metalness: 0.4 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xE3B23C, roughness: 0.5 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.2, 34, 18, 1), green); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.42); hull.position.y = 0.6; g.add(hull);
  const d1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.6, 28), cream); d1.position.y = 3.1; g.add(d1);
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.1, 26), dark); w1.position.y = 3.3; g.add(w1);
  const d2 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.3, 20), cream); d2.position.y = 5.5; g.add(d2);
  const w2 = new THREE.Mesh(new THREE.BoxGeometry(7.7, 1.0, 18), dark); w2.position.y = 5.7; g.add(w2);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.35, 28.4), yellow); trim.position.y = 1.85; g.add(trim);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 3, 12), green); funnel.position.y = 7.8; g.add(funnel);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
