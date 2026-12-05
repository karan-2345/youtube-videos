// scenes/3d/lib/shop.js -- the supermarket's banana display: a stepped stand of tilted wooden crates (the slots every
// clone flies into), the produce aisle around it (apples, oranges, limes), shelving with packets receding down the
// aisle, a glossy tiled floor, ceiling light strips, and the sign (modern card / 1950s chalkboard).
//   buildShop(P) -> { group, slots: [{hand, finger, m (Matrix4, world-in-set)}], handMats, sign, lights, focus }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { handLayout } from './banana.js';

export const DISPLAY = { tiers: 5, width: 2.4, depth: 0.42, rise: 0.3, y0: 0.5, tilt: 0.3 };

function woodMat(tint = '#A87B4F') {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 base = pow(vec3(${new THREE.Color(tint).toArray().map((v) => v.toFixed(3)).join(',')}), vec3(1.));
        float g = fbm(vec2(vWP2.x * 3. + vWP2.z * 3., vWP2.y * 60. + vWP2.z * 40.));
        float rings = sin((vWP2.y * 90. + vWP2.z * 70. + g * 6.) ) * 0.5 + 0.5;
        diffuseColor.rgb = base * (0.72 + 0.28 * g) * (0.9 + 0.12 * rings);`);
  };
  m.customProgramCacheKey = () => 'wood' + tint;
  return m;
}

function signTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  if (kind === 'modern') {
    g.fillStyle = '#F7D23A'; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#1B1B1B'; g.fillRect(0, 380, 1024, 132);
    g.font = '800 200px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1B1B1B';
    g.fillText('BANANAS', 512, 200);
    g.font = '700 74px Inter, sans-serif'; g.fillStyle = '#F7D23A'; g.fillText('CAVENDISH', 512, 448);
  } else {
    const gr = g.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, '#20241F'); gr.addColorStop(1, '#151815');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = '#7A5636'; g.lineWidth = 36; g.strokeRect(18, 18, 988, 476);
    g.font = 'italic 700 150px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#EDE6D2';
    g.fillText('Bananas', 512, 200);
    g.font = '600 70px Georgia, serif'; g.fillText('GROS MICHEL', 512, 370);
    // chalk dust
    let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(230,225,210,${0.05 * r()})`; g.fillRect(r() * 1024, r() * 512, 3, 3); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildShop(P) {
  const group = new THREE.Group();
  const rnd = mulberry(41);
  const D = DISPLAY;
  const wood = woodMat('#8C6440'), woodDark = woodMat('#4E3522');

  // ---------------------------------------------------------------- the stand: tiers of tilted crates
  const slots = [];
  const crateW = D.width / 4;
  const slat = new THREE.BoxGeometry(1, 1, 1);
  const parts = [];
  const addBox = (mat, sx, sy, sz, m) => { const b = new THREE.Mesh(slat, mat); b.scale.set(sx, sy, sz); b.applyMatrix4(m); b.castShadow = true; b.receiveShadow = true; group.add(b); parts.push(b); };
  let handId = 0;
  for (let k = 0; k < D.tiers; k++) {
    const zf = -k * D.depth * 0.92, y = D.y0 + k * D.rise;
    const tray = new THREE.Matrix4().compose(new THREE.Vector3(0, y, zf - D.depth / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(D.tilt, 0, 0)), new THREE.Vector3(1, 1, 1));
    // a support block under each tier (dark wood), the front skirt
    addBox(woodDark, D.width + 0.06, y - 0.02, D.depth, new THREE.Matrix4().makeTranslation(0, (y - 0.02) / 2, zf - D.depth / 2));
    for (let c = 0; c < 4; c++) {
      const cx = -D.width / 2 + crateW * (c + 0.5);
      const M = tray.clone().multiply(new THREE.Matrix4().makeTranslation(cx, 0.03, 0));
      // bottom slats
      for (let s = 0; s < 4; s++) addBox(wood, crateW - 0.02, 0.012, D.depth / 4 - 0.012, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -D.depth / 2 + D.depth / 4 * (s + 0.5))));
      // sides (two slats each), front lip
      for (const sx of [-1, 1]) for (let s = 0; s < 2; s++) addBox(wood, 0.014, 0.05, D.depth, M.clone().multiply(new THREE.Matrix4().makeTranslation(sx * (crateW / 2 - 0.008), 0.035 + s * 0.065, 0)));
      addBox(wood, crateW - 0.02, 0.07, 0.014, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.05, D.depth / 2 - 0.007)));
      addBox(wood, crateW - 0.02, 0.1, 0.014, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.07, -D.depth / 2 + 0.007)));
    }
    // hands: heaped in three layers; crowns at the back of the tray, fingers pointing to the aisle and curving up
    for (let layer = 0; layer < 3; layer++) {
      const n = [12, 11, 7][layer];
      for (let i = 0; i < n; i++) {
        const x = -D.width / 2 + 0.11 + (D.width - 0.22) * (i + [0, 0.5, 1.2][layer] * (layer === 2 ? 1 : 1)) / ([11, 11, 7.4][layer]) ;
        if (x > D.width / 2 - 0.08) continue;
        const yaw = -Math.PI / 2 + (rnd() - 0.5) * 0.5;               // +X (finger direction) -> +Z (aisle)
        const roll = (rnd() - 0.5) * 0.35 + (layer ? 0.12 * layer : 0);
        const local = new THREE.Matrix4().compose(
          new THREE.Vector3(x + (rnd() - 0.5) * 0.04, 0.06 + layer * 0.05 + rnd() * 0.012, -D.depth / 2 + 0.07 + layer * 0.045 + (rnd() - 0.5) * 0.03),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, yaw, -0.08 - 0.1 * layer + (rnd() - 0.5) * 0.08, 'YXZ')), new THREE.Vector3(1, 1, 1));
        const H = tray.clone().multiply(local);
        const lay = handLayout(7, handId);
        lay.forEach((F, f) => slots.push({ hand: handId, finger: f, m: H.clone().multiply(F), handM: H, tier: k, layer }));
        handId++;
      }
    }
  }

  // ---------------------------------------------------------------- the floor: big pale tiles, a soft sheen
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0 });
  floorMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vWP2.xz / 0.6; vec2 f = abs(fract(q) - 0.5);
        float grout = smoothstep(0.485, 0.495, max(f.x, f.y));
        float n = fbm(vWP2.xz * 3.) * 0.5 + fbm(floor(q) * 1.7) * 0.5;
        diffuseColor.rgb = mix(vec3(0.62, 0.6, 0.56) * (0.85 + 0.25 * n), vec3(0.32, 0.31, 0.29), grout);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = 0.18 + 0.25 * fbm(vWP2.xz * 1.3);`);
  };
  floorMat.customProgramCacheKey = () => 'shopfloor';
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = -10; floor.receiveShadow = true; group.add(floor);

  // ---------------------------------------------------------------- ceiling and light strips
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.MeshStandardMaterial({ color: '#2A2B2E', roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.2, -10); group.add(ceil);
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF4DE').multiplyScalar(5.5) });
  for (const x of [-3.2, -0.0, 3.2]) for (let z = 3; z > -34; z -= 3.4) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 2.4), stripMat); s.position.set(x, 4.15, z); group.add(s);
  }

  // ---------------------------------------------------------------- shelving with packets down the aisles
  const shelfMat = new THREE.MeshStandardMaterial({ color: '#D8D8D4', roughness: 0.5, metalness: 0.3 });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const packets = [], palette = ['#A8534A', '#C9A64E', '#4F6E96', '#4E8A62', '#B8794A', '#6E5A86', '#D8D4CC', '#3F7C7A', '#9C4E66', '#8FA25A'];
  const shelfUnits = [];
  for (const side of [-1, 1]) for (let u = 0; u < 7; u++) {
    const x = side * 2.9, z = -3.2 - u * 3.0;
    shelfUnits.push([x, z, side]);
  }
  for (const [x, z, side] of shelfUnits) {
    const back = new THREE.Mesh(boxGeo, shelfMat); back.scale.set(0.05, 2.1, 2.9); back.position.set(x + side * 0.42, 1.05, z); group.add(back);
    for (let s = 0; s < 5; s++) {
      const sh = new THREE.Mesh(boxGeo, shelfMat); sh.scale.set(0.82, 0.03, 2.9); sh.position.set(x, 0.12 + s * 0.42, z); group.add(sh);
      let zz = z - 1.4;
      while (zz < z + 1.35) {
        const w = 0.12 + rnd() * 0.18, h = 0.18 + rnd() * 0.18, d = 0.18 + rnd() * 0.3;
        packets.push({ p: [x - side * 0.05, 0.135 + s * 0.42 + h / 2, zz + w / 2], s: [d, h, w], c: palette[Math.floor(rnd() * palette.length)] });
        zz += w + 0.01;
      }
    }
  }
  const pk = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 }), packets.length);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  packets.forEach((b, i) => { m4.compose(new THREE.Vector3(...b.p), q0, new THREE.Vector3(...b.s)); pk.setMatrixAt(i, m4); pk.setColorAt(i, new THREE.Color(b.c)); });
  group.add(pk);

  // ---------------------------------------------------------------- produce bins either side of the bananas
  const fruitGeo = new THREE.SphereGeometry(1, 20, 14);
  const fruits = [];
  const bin = (cx, cz, color, r, n, rough) => {
    const b = new THREE.Mesh(boxGeo, wood); b.scale.set(0.9, 0.7, 0.7); b.position.set(cx, 0.35, cz); b.castShadow = true; b.receiveShadow = true; group.add(b);
    for (let i = 0; i < n; i++) {
      const a = rnd(), c = rnd();
      fruits.push({ p: [cx - 0.4 + 0.8 * a, 0.72 + r * 0.8 + rnd() * 0.12 * (1 - Math.abs(a - 0.5) * 2), cz - 0.3 + 0.6 * c], r: r * (0.9 + 0.2 * rnd()), color });
    }
  };
  bin(-1.85, 0.25, '#B3201E', 0.04, 70); bin(-1.85, -0.6, '#F08A1C', 0.042, 60); bin(1.85, 0.25, '#7DBA2E', 0.032, 80); bin(1.85, -0.6, '#C6301F', 0.04, 70);
  const fr = new THREE.InstancedMesh(fruitGeo, new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 }), fruits.length);
  fruits.forEach((f, i) => { m4.compose(new THREE.Vector3(...f.p), q0, new THREE.Vector3(f.r, f.r * 0.92, f.r)); fr.setMatrixAt(i, m4); fr.setColorAt(i, new THREE.Color(f.color).offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.08)); });
  fr.castShadow = true; group.add(fr);

  // ---------------------------------------------------------------- the sign above the stand (two faces cross-fade)
  const top = D.y0 + (D.tiers - 1) * D.rise;
  const signM = new THREE.MeshStandardMaterial({ map: signTexture('modern'), roughness: 0.5, transparent: true });
  const signO = new THREE.MeshStandardMaterial({ map: signTexture('old'), roughness: 0.8, transparent: true, opacity: 0 });
  const sign = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), signM); sign.add(s1);
  const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), signO); s2.position.z = 0.002; sign.add(s2);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), shelfMat); post.position.y = -0.5; sign.add(post);
  sign.position.set(0, top + 0.75, -(D.tiers - 1) * D.depth * 0.92 - 0.15); sign.rotation.x = -0.08;
  group.add(sign);

  // ---------------------------------------------------------------- lights
  const key = new THREE.SpotLight('#FFE6C2', 32, 10, 0.6, 0.7, 1.4); key.position.set(-1.2, 3.8, 2.4);
  key.target.position.set(0, 1.0, -0.8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.01;
  key.shadow.camera.near = 1; key.shadow.camera.far = 9;
  group.add(key, key.target);
  const fill = new THREE.HemisphereLight('#FFF1DC', '#4A3A2C', 0.45); group.add(fill);
  const rim = new THREE.DirectionalLight('#D6E6FF', 2.2); rim.position.set(2.5, 2.6, -3.5); group.add(rim);
  return {
    group, slots, sign: { modern: signM, old: signO, group: sign }, key, fill, rim,
    center: new THREE.Vector3(0, D.y0 + D.rise * (D.tiers - 1) / 2, -D.depth * (D.tiers - 1) / 2),
  };
}
