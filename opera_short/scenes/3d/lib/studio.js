// scenes/3d/lib/studio.js -- the small sets.
//   buildDesk()       Utzon's drawing room, 1957: a drafting board under a lamp, the competition sketch drawing
//                     itself in ink (stroke by stroke, uNow), a red "1ST PRIZE" stamp; the 1966 office desk with the
//                     invoices piling up and the letter stamped "PAYMENT STOPPED".
//   buildBlueprint()  the engineers' world, 1957-1961: a blueprint floor, a free-form sail with its curvature as a
//                     heat map (every curve different), the giant timber mould it needs, the twelve trial schemes.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------------ ink strokes on paper
/** strokes: [{ pts: [[x, y], ...] (paper metres), w: width, t0, t1, col }] -> one mesh, revealed by uNow */
function inkMesh(strokes, U) {
  const pos = [], aT = [], col = [], idx = [];
  for (const s of strokes) {
    // resample to even spacing with a hand wobble
    const P = [];
    for (let i = 0; i < s.pts.length - 1; i++) {
      const [x0, y0] = s.pts[i], [x1, y1] = s.pts[i + 1];
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.004));
      for (let k = 0; k < n; k++) P.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
    }
    P.push(s.pts[s.pts.length - 1]);
    const c = new THREE.Color(s.col || '#18202E');
    const base = pos.length / 3;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const u = i / (P.length - 1);
      const press = Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) ** 0.4;
      const w = 2.1 * s.w * (0.35 + 0.65 * press) * (0.9 + 0.2 * Math.sin(i * 0.7));
      pos.push(P[i][0] - ty * w / 2, P[i][1] + tx * w / 2, 0, P[i][0] + ty * w / 2, P[i][1] - tx * w / 2, 0);
      const tt = s.t0 + (s.t1 - s.t0) * u;
      aT.push(tt, tt); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (i < P.length - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'attribute float aT; attribute vec3 color; varying float vT; varying vec3 vC; void main(){ vT = aT; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uNow; varying float vT; varying vec3 vC; void main(){ if (vT > uNow) discard; float wet = smoothstep(0.35, 0., uNow - vT); gl_FragColor = vec4(vC * (1. - 0.3 * wet) * 0.35, 1.); }',
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  });
  return new THREE.Mesh(g, m);
}

/** The competition sketch: the halls' sails over the podium, the water, a sun; t0 .. t1 is the drawing time. */
function sketchStrokes(t0, t1) {
  const r = mulberry(5);
  const S = [];
  const curve = (a, b, bend, n = 14) => {
    const out = [];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    for (let i = 0; i <= n; i++) {
      const u = i / n, k = bend * 4 * u * (1 - u);
      out.push([a[0] + dx * u - dy * k + (r() - 0.5) * 0.0015, a[1] + dy * u + dx * k + (r() - 0.5) * 0.0015]);
    }
    return out;
  };
  const add = (pts, w = 0.0032, col) => S.push({ pts, w, col });
  // faint pencil construction lines first
  add([[-0.44, -0.115], [0.43, -0.12]], 0.0012, '#7D8796');
  add([[-0.3, -0.3], [-0.3, 0.26]], 0.0009, '#9AA2AE');
  // the podium (with the steps at the right end) and the water
  add(curve([-0.40, -0.12], [0.36, -0.125], 0.004), 0.0042);
  add(curve([-0.40, -0.12], [-0.42, -0.19], 0.02), 0.0036);
  add(curve([-0.42, -0.19], [0.38, -0.2], -0.004), 0.0036);
  for (let k = 0; k < 6; k++) add([[0.30 + k * 0.012, -0.125 - k * 0.012], [0.33 + k * 0.012, -0.125 - k * 0.012]], 0.0022);
  for (let k = 0; k < 3; k++) add(curve([-0.45 + k * 0.03, -0.235 - k * 0.025], [0.42 - k * 0.04, -0.24 - k * 0.025], 0.01 * (k % 2 ? 1 : -1), 30).map(([x, y], i) => [x, y + 0.004 * Math.sin(i * 1.3)]), 0.0022);
  // the sails: the major hall (left), the minor hall (right); a leading edge, then the back sweep
  const sails = [[-0.36, -0.12, -0.31, 0.13, 0.15], [-0.25, -0.12, -0.19, 0.22, 0.16], [-0.12, -0.12, -0.06, 0.18, 0.15],
    [0.02, -0.12, 0.06, 0.09, 0.12], [0.11, -0.12, 0.16, 0.15, 0.13], [0.21, -0.12, 0.26, 0.11, 0.11]];
  for (const [fx, fy, ax, ay, back] of sails) {
    add(curve([fx, fy], [ax, ay], -0.09), 0.0046);
    add(curve([ax, ay], [ax + back, fy + 0.035], -0.07), 0.004);
    add(curve([ax + 0.01, ay - 0.03], [ax + back * 0.75, fy + 0.05], -0.05), 0.0022);   // a rib line
  }
  // the small restaurant sails, a sun, two clouds, a squiggle signature
  add(curve([0.29, -0.12], [0.31, -0.06], -0.08), 0.003); add(curve([0.31, -0.06], [0.36, -0.105], -0.06), 0.003);
  const sun = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2.1; sun.push([0.33 + 0.035 * Math.cos(a), 0.22 + 0.035 * Math.sin(a)]); } add(sun, 0.0025);
  add(curve([0.05, 0.27], [0.2, 0.275], 0.05, 18), 0.002); add(curve([-0.42, 0.25], [-0.32, 0.26], 0.06, 14), 0.002);
  add([[0.24, -0.29], [0.26, -0.27], [0.27, -0.295], [0.29, -0.27], [0.31, -0.29], [0.36, -0.28]], 0.0022);
  // timing: strokes in order, a little faster toward the end
  const n = S.length;
  S.forEach((s, i) => { const a = i / n, b = (i + 0.85) / n; s.t0 = t0 + (t1 - t0) * Math.pow(a, 0.85); s.t1 = t0 + (t1 - t0) * Math.pow(b, 0.85); });
  return S;
}

export async function buildDesk(P, { drawFrom, drawTo }) {
  await document.fonts.load('800 80px Inter');
  const group = new THREE.Group();
  const U = { uNow: { value: 0 } };
  // floor (dark oak planks) and walls
  const plank = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  plank.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWq = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWq;`).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p = vWq.xz; float row = floor(p.x / 0.18); float off = h21(vec2(row, 3.)) * 3.;
      float grain = vnoise(vec2(p.x * 60., (p.y + off) * 3.)) * 0.5 + vnoise(vec2(p.x * 9., (p.y + off) * 0.6)) * 0.5;
      float seam = smoothstep(0.0, 0.006, abs(fract(p.x / 0.18) - 0.5) - 0.49) + smoothstep(0.0, 0.01, abs(fract((p.y + off) / 1.6) - 0.5) - 0.495);
      diffuseColor.rgb = mix(vec3(0.20, 0.11, 0.06), vec3(0.34, 0.20, 0.11), grain) * (0.85 + 0.3 * h21(vec2(row, floor((p.y + off) / 1.6)))) * (1. - 0.6 * clamp(seam, 0., 1.));`);
  };
  plank.customProgramCacheKey = () => 'planks';
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), plank); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: 0x2C3036, roughness: 0.95 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), wallM); wall.position.set(0, 3, -2.6); wall.receiveShadow = true; group.add(wall);
  const wall2 = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), wallM); wall2.position.set(-3.2, 3, 0); wall2.rotation.y = Math.PI / 2; wall2.receiveShadow = true; group.add(wall2);
  // a window with the blue evening in it (Hellebæk, 1957)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.9), new THREE.MeshBasicMaterial({ color: new THREE.Color('#2B4C7E').multiplyScalar(1.4) }));
  win.position.set(0.9, 2.0, -2.58); group.add(win);
  const frameM = new THREE.MeshStandardMaterial({ color: 0xD9D4C8, roughness: 0.6 });
  for (const [w, h, x, y] of [[1.75, 0.08, 0.9, 2.95], [1.75, 0.08, 0.9, 1.05], [0.08, 1.95, 0.05, 2.0], [0.08, 1.95, 1.75, 2.0], [0.05, 1.9, 0.9, 2.0], [1.7, 0.05, 0.9, 2.0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), frameM); b.position.set(x, y, -2.55); group.add(b);
  }
  // the drafting table: a tilted board on a steel frame
  const steel = new THREE.MeshStandardMaterial({ color: 0x3A3D42, roughness: 0.4, metalness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8A6542, roughness: 0.55 });
  const table = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.035, 1.05), wood); board.castShadow = true; board.receiveShadow = true;
  const tilt = new THREE.Group(); tilt.rotation.x = 0.26; tilt.position.set(0, 0.98, 0); tilt.add(board); table.add(tilt); group.add(table);
  for (const [x, z] of [[-0.62, -0.38], [0.62, -0.38], [-0.62, 0.38], [0.62, 0.38]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.96, 8), steel); leg.position.set(x, 0.48, z); leg.castShadow = true; table.add(leg);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.03, 0.03), steel); bar.position.set(0, 0.25, 0); table.add(bar);
  // paper with the sketch, a T-square, pencils
  const paperM = new THREE.MeshStandardMaterial({ color: 0xF2EBD9, roughness: 0.9 });
  paperM.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPq;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPq = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec2 vPq;`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= 0.93 + 0.05 * vnoise(vPq * 300.) + 0.03 * vnoise(vPq * 40.) - 0.06 * smoothstep(0.3, 0.52, length(vPq * vec2(1., 1.4)));`);
  };
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.7), paperM);
  paper.rotation.x = -Math.PI / 2; paper.position.set(0, 0.0185, 0.02); paper.receiveShadow = true;
  tilt.add(paper);
  const strokes = sketchStrokes(drawFrom, drawTo);
  const ink = inkMesh(strokes, U);
  // where the pen is at time t (paper metres) and whether it touches the paper
  const tipAt = (t) => {
    const along = (pts, u) => {
      const L = []; let tot = 0;
      for (let i = 1; i < pts.length; i++) { tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(tot); }
      const want = u * tot;
      for (let i = 1; i < pts.length; i++) if (L[i - 1] >= want) { const a = i > 1 ? L[i - 2] : 0, f = (want - a) / Math.max(1e-6, L[i - 1] - a); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; }
      return pts[pts.length - 1];
    };
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      if (t < s.t0) {                                  // travelling to the next stroke, lifted
        const prev = i > 0 ? strokes[i - 1] : null;
        if (!prev) return { x: s.pts[0][0] + 0.1, y: s.pts[0][1] - 0.1, down: 0 };
        const f = (t - prev.t1) / Math.max(1e-3, s.t0 - prev.t1);
        const a = prev.pts[prev.pts.length - 1], b = s.pts[0];
        return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, down: 0 };
      }
      if (t <= s.t1) { const [x, y] = along(s.pts, (t - s.t0) / (s.t1 - s.t0)); return { x, y, down: 1 }; }
    }
    const e = strokes[strokes.length - 1].pts.slice(-1)[0];
    return { x: e[0] + 0.06, y: e[1] - 0.08, down: 0 };
  };
  ink.position.set(0, 0, 0.0006); paper.add(ink);
  // the stamp
  const stampTex = canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#C42A1C'; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28);
    g.lineWidth = 5; g.strokeRect(34, 34, w - 68, h - 68);
    g.fillStyle = '#C42A1C'; g.font = '800 104px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1ST PRIZE', w / 2, h / 2 + 4);
    // worn ink
    const id = g.getImageData(0, 0, w, h); const rr = mulberry(9);
    for (let i = 0; i < id.data.length; i += 4) if (rr() < 0.18) id.data[i + 3] *= 0.4;
    g.putImageData(id, 0, 0);
  });
  const stampM = new THREE.MeshBasicMaterial({ map: stampTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 });
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), stampM);
  stamp.position.set(-0.2, 0.235, 0.0012); stamp.rotation.z = 0.18; paper.add(stamp);
  const tsq = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.006, 0.05), new THREE.MeshStandardMaterial({ color: 0xE8E2D2, roughness: 0.5 }));
  tsq.position.set(0.05, 0.022, -0.42); tilt.add(tsq);
  const pencilM = new THREE.MeshStandardMaterial({ color: 0xE0B43A, roughness: 0.5 });
  for (let k = 0; k < 3; k++) { const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 6), pencilM); pc.rotation.z = Math.PI / 2; pc.rotation.y = 0.2 * k; pc.position.set(0.55, 0.024, 0.3 + k * 0.03); tilt.add(pc); }
  // the pencil in Utzon's hand (posed by the scene)
  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.17, 6), pencilM); group.add(pencil);
  // rolled drawings and a model on a side table
  const side = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.6), new THREE.MeshStandardMaterial({ color: 0x4A3222, roughness: 0.6 })); side.position.set(-1.9, 0.375, -1.6); side.castShadow = side.receiveShadow = true; group.add(side);
  for (let k = 0; k < 5; k++) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 12), paperM); roll.rotation.z = Math.PI / 2; roll.rotation.y = (k - 2) * 0.12; roll.position.set(-1.9 + (k % 2) * 0.05, 0.79 + Math.floor(k / 2) * 0.06, -1.7 + k * 0.07); roll.castShadow = true; group.add(roll); }
  // the lamp: an arm over the board, a warm spot and a small fill
  const lamp = new THREE.Group();
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.17, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2D4A3A, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })); lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.6).multiplyScalar(6) })); bulb.position.y = -0.05; lamp.add(bulb);
  lamp.position.set(-0.45, 1.75, -0.2); lamp.rotation.z = -0.5; group.add(lamp);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), steel); arm.position.set(-0.7, 1.4, -0.35); arm.rotation.z = 0.6; group.add(arm);
  const spot = new THREE.SpotLight(new THREE.Color('#FFC98A'), 26, 6, 0.9, 0.55, 1.6);
  spot.position.set(-0.45, 1.72, -0.2); spot.target.position.set(0.05, 0.95, 0.1); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005;
  group.add(spot, spot.target);
  const fill = new THREE.PointLight(new THREE.Color('#6A86C0'), 1.2, 8, 1.5); fill.position.set(1.0, 2.0, -1.8); group.add(fill);

  // ---------------------------------------------------------------- the 1966 office desk (x + 6): invoices and the letter
  const office = new THREE.Group(); office.position.set(6, 0, 0); group.add(office);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.85), new THREE.MeshStandardMaterial({ color: 0x5A3A24, roughness: 0.45 }));
  desk.position.set(0, 0.76, 0); desk.castShadow = desk.receiveShadow = true; office.add(desk);
  for (const [x, z] of [[-0.74, -0.38], [0.74, -0.38], [-0.74, 0.38], [0.74, 0.38]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.76, 0.05), desk.material); l.position.set(x, 0.38, z); office.add(l); }
  const invTex = canvasTex(512, 720, (g, w, h) => {
    g.fillStyle = '#F4EFE2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26303E'; g.font = '800 54px Inter'; g.fillText('INVOICE', 40, 90);
    g.font = '600 24px Inter'; g.fillStyle = '#5A6270'; g.fillText('SYDNEY OPERA HOUSE · STAGE II', 40, 132);
    const rr = mulberry(3);
    for (let i = 0; i < 12; i++) { g.fillStyle = '#9AA0A8'; g.fillRect(40, 190 + i * 34, 220 + rr() * 120, 10); g.fillStyle = '#4A525E'; g.fillRect(380, 190 + i * 34, 80 + rr() * 30, 10); }
    g.fillStyle = '#26303E'; g.fillRect(40, 640, 432, 4); g.font = '800 34px Inter'; g.fillText('TOTAL', 40, 690); g.fillStyle = '#B3261E'; g.fillText('$ $ $', 360, 690);
  });
  const invM = new THREE.MeshStandardMaterial({ map: invTex, roughness: 0.85 });
  const NINV = 40;
  const inv = new THREE.InstancedMesh(new THREE.BoxGeometry(0.21, 0.0012, 0.297), invM, NINV);
  inv.castShadow = inv.receiveShadow = true; office.add(inv);
  const letterTex = canvasTex(512, 720, (g, w, h) => {
    g.fillStyle = '#F6F2E6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26303E'; g.font = '700 30px Inter'; g.fillText('MINISTER FOR PUBLIC WORKS', 40, 80);
    g.font = '600 22px Inter'; g.fillStyle = '#5A6270'; g.fillText('SYDNEY · FEBRUARY 1966', 40, 116);
    const rr = mulberry(8);
    for (let i = 0; i < 13; i++) { g.fillStyle = '#8A919B'; g.fillRect(40, 170 + i * 30, 300 + rr() * 130, 9); }
    g.fillStyle = '#26303E'; g.font = 'italic 600 28px Inter'; g.fillText('Mr J. Utzon', 40, 610);
  });
  const letter = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.0015, 0.297), new THREE.MeshStandardMaterial({ map: letterTex, roughness: 0.85 }));
  letter.position.set(0.25, 0.787, 0.1); letter.rotation.y = -0.12; letter.castShadow = true; office.add(letter);
  const stopTex = canvasTex(640, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#C42A1C'; g.lineWidth = 12; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#C42A1C'; g.font = '800 72px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PAYMENT', w / 2, 72); g.fillText('STOPPED', w / 2, 152);
    const id = g.getImageData(0, 0, w, h); const rr = mulberry(19); for (let i = 0; i < id.data.length; i += 4) if (rr() < 0.2) id.data[i + 3] *= 0.35; g.putImageData(id, 0, 0);
  });
  const stopM = new THREE.MeshBasicMaterial({ map: stopTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 });
  const stop = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.065), stopM); stop.rotation.x = -Math.PI / 2; stop.rotation.z = 0.2;
  stop.position.set(0, 0.0012, -0.02); letter.add(stop);
  const lamp2 = new THREE.PointLight(new THREE.Color('#FFC48A'), 5, 5, 1.6); lamp2.position.set(-0.5, 1.5, -0.2); office.add(lamp2);
  const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.14, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x7A5A2A, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })); dl.position.set(-0.5, 1.2, -0.25); office.add(dl);
  const dls = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), steel); dls.position.set(-0.5, 0.98, -0.25); office.add(dls);

  const rI = mulberry(13);
  const invJit = Array.from({ length: NINV }, () => [(rI() - 0.5) * 0.05, (rI() - 0.5) * 0.04, (rI() - 0.5) * 0.35]);
  return {
    group, U, tilt, paper, stamp, stampM, pencil, lamp, spot, office, inv, letter, stop, stopM, strokes, tipAt,
    /** the stack of invoices: n of them landed (fractional: the top one falling) */
    setInvoices(n) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < NINV; i++) {
        const k = Math.min(1, Math.max(0, n - i));
        if (k <= 0) { inv.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); continue; }
        const [jx, jz, jr] = invJit[i];
        const drop = (1 - k) ** 2 * 0.35;
        m.compose(V3(-0.32 + jx, 0.786 + i * 0.0016 + drop, 0.02 + jz), new THREE.Quaternion().setFromEuler(new THREE.Euler((1 - k) * 0.3, jr, (1 - k) * 0.2)), V3(1, 1, 1));
        inv.setMatrixAt(i, m);
      }
      inv.instanceMatrix.needsUpdate = true;
    },
    paperToWorld(x, y) { return paper.localToWorld(V3(x, y, 0)); },
  };
}

// ------------------------------------------------------------------ the blueprint world
const HOLO_V = `attribute vec2 aUV; attribute float aK; varying vec2 vUV; varying float vK; varying vec3 vWN; varying vec3 vWP;
  void main(){ vUV = aUV; vK = aK; vWN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HOLO_F = `uniform float uOn, uHeat, uLines, uRed; uniform vec3 uCol; varying vec2 vUV; varying float vK; varying vec3 vWN; varying vec3 vWP;
  vec3 heat(float k){ return clamp(vec3(1.5 - abs(4. * k - 3.), 1.5 - abs(4. * k - 2.), 1.5 - abs(4. * k - 1.)), 0., 1.); }
  void main(){
    vec2 g = vUV * vec2(14., 12.); vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) * 1.2 + 1e-4;
    float ln = max(1. - smoothstep(0., w.x * 1.6, 0.5 - f.x), 1. - smoothstep(0., w.y * 1.6, 0.5 - f.y));
    float edge = max(max(smoothstep(0.03, 0., vUV.x), smoothstep(0.97, 1., vUV.x)), max(smoothstep(0.03, 0., vUV.y), smoothstep(0.97, 1., vUV.y)));
    vec3 V = normalize(cameraPosition - vWP); float fr = pow(1. - abs(dot(normalize(vWN), V)), 2.);
    // the curvature heat map, with contour lines
    float kc = fract(vK * 9.); float cl = 1. - smoothstep(0., fwidth(vK * 9.) * 1.5 + 1e-4, min(kc, 1. - kc));
    vec3 hm = heat(clamp(vK, 0., 1.)) * (0.55 + 0.45 * (1. - cl * 0.6));
    vec3 c = uCol * (0.10 + 0.35 * fr) + uCol * ln * 0.9 * uLines + uCol * edge * 1.6;
    c = mix(c, hm * 1.3 + vec3(1.) * cl * 0.4, uHeat);
    c = mix(c, vec3(1.0, 0.18, 0.12) * (0.4 + ln * 0.8 + edge), uRed);
    gl_FragColor = vec4(c * uOn, 1.);
  }`;

/** A free-form sail (one half): foot F (w, 0, zF), apex T (0, H, zT), back B (0, hB, zB), bulge, twist: a surface
 *  that does not repeat anywhere (the competition's sails). Returns positions, uv, and a curvature measure. */
function freeSail(spec, mirror, NU = 26, NV = 22) {
  const { w, zF, H, zT, hB, zB, bulge = 6, twist = 0.3, seed = 1 } = spec;
  const r = mulberry(seed);
  const wob = [r(), r(), r(), r()].map((x) => (x - 0.5) * 2);
  const ridge = (u) => {           // a curve from T to B with a hump
    const y = H + (hB - H) * u ** (1.2 + 0.3 * wob[0]) + 4 * Math.sin(Math.PI * u) * (1 + 0.4 * wob[1]);
    return V3(0, y, zT + (zB - zT) * u);
  };
  const F = V3(w, 0, zF);
  const P = (u, v) => {
    const Q = ridge(u);
    const p = F.clone().lerp(Q, v);
    const s = Math.sin(Math.PI * v);
    const b = bulge * s * (0.7 + 0.6 * Math.sin(u * 3.1 + wob[2] * 2) ** 2) * (1 + twist * (u - 0.5) * wob[3]);
    p.x += b * (0.75 + 0.35 * u); p.y += b * 0.45 * (1 - u);
    if (mirror) p.x = -p.x;
    return p;
  };
  const pos = [], uv = [], k = [], idx = [];
  const grid = [];
  for (let i = 0; i <= NU; i++) { grid.push([]); for (let j = 0; j <= NV; j++) grid[i].push(P(i / NU, j / NV)); }
  // curvature: the second difference of the surface, both directions
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const p = grid[i][j];
    const a = grid[Math.max(0, i - 1)][j], b = grid[Math.min(NU, i + 1)][j], c = grid[i][Math.max(0, j - 1)], d = grid[i][Math.min(NV, j + 1)];
    const cu = a.clone().add(b).sub(p.clone().multiplyScalar(2)).length(), cv = c.clone().add(d).sub(p.clone().multiplyScalar(2)).length();
    pos.push(p.x, p.y, p.z); uv.push(i / NU, j / NV); k.push(cu * 1.6 + cv * 2.2);
  }
  const W = NV + 1;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return { pos, uv, k, idx };
}
export function sailMesh(spec, U) {
  const parts = [freeSail(spec, false), freeSail(spec, true)];
  const pos = [], uv = [], k = [], idx = [];
  for (const p of parts) { const o = pos.length / 3; pos.push(...p.pos); uv.push(...p.uv); k.push(...p.k); idx.push(...p.idx.map((i) => i + o)); }
  const kmax = Math.max(...k), kmin = Math.min(...k);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(k.map((x) => (x - kmin) / (kmax - kmin + 1e-6)), 1));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: HOLO_V, fragmentShader: HOLO_F, side: THREE.DoubleSide, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, extensions: { derivatives: true } });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.spec = spec;
  return mesh;
}
/** the height of a sail's underside above (x, z), sampled (for the mould's posts) */
function sailHeight(spec) {
  const pts = [];
  for (const mirror of [false, true]) { const s = freeSail(spec, mirror, 40, 30); for (let i = 0; i < s.pos.length; i += 3) pts.push([s.pos[i], s.pos[i + 1], s.pos[i + 2]]); }
  return (x, z) => { let best = -1; for (const [px, py, pz] of pts) if (Math.abs(px - x) < 2.2 && Math.abs(pz - z) < 2.2) best = Math.max(best, py); return best; };
}

export function buildBlueprint(P) {
  const group = new THREE.Group();
  // the floor: blueprint paper, a fine grid and a coarse one, faint drawing marks
  const floorM = new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
      varying vec2 vP;
      float gl(vec2 p, float s, float wpx){ vec2 g = p / s; vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) * wpx + 1e-5; return max(1. - smoothstep(0., w.x, 0.5 - f.x), 1. - smoothstep(0., w.y, 0.5 - f.y)); }
      void main(){
        vec3 base = mix(vec3(0.03, 0.12, 0.30), vec3(0.05, 0.17, 0.38), vnoise(vP * 0.01) * 0.6 + vnoise(vP * 0.3) * 0.15);
        float g1 = gl(vP, 5., 1.0), g2 = gl(vP, 25., 1.6);
        float d = length(vP);
        vec3 c = base + vec3(0.45, 0.65, 0.95) * (g1 * 0.10 + g2 * 0.22);
        // compass circles and dimension marks round the origin
        float ring = 1. - smoothstep(0., fwidth(d) * 1.5, abs(fract(d / 90.) - 0.5) - 0.497);
        c += vec3(0.5, 0.7, 1.0) * ring * 0.12 * smoothstep(900., 200., d);
        c *= 1. - smoothstep(300., 900., d) * 0.7;
        gl_FragColor = vec4(c, 1.);
      }`,
    extensions: { derivatives: true },
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), floorM); floor.rotation.x = -Math.PI / 2; group.add(floor);
  // the one free-form sail ("every curve different") with its heat map
  const sailU = { uOn: { value: 1 }, uHeat: { value: 0 }, uLines: { value: 1 }, uRed: { value: 0 }, uCol: { value: new THREE.Color('#9FD8FF') } };
  const SPEC = { w: 24, zF: 0, H: 50, zT: 26, hB: 14, zB: -32, bulge: 7, twist: 0.6, seed: 4 };
  const sail = sailMesh(SPEC, sailU); group.add(sail);
  // the mould: timber posts on a grid under the sail, braces, curved bearers along the top
  const hAt = sailHeight(SPEC);
  const posts = [];
  for (let x = -26; x <= 26; x += 3) for (let z = -34; z <= 30; z += 3) { const h = hAt(x, z); if (h > 1.5) posts.push([x, z, h - 0.4]); }
  const timber = new THREE.MeshStandardMaterial({ color: 0xB07A45, roughness: 0.7, emissive: 0x3A1C08, emissiveIntensity: 0.35 });
  const postIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 1, 0.45), timber, posts.length);
  const braces = [];
  for (const [x, z, h] of posts) for (let y = 4; y < h - 1; y += 6) braces.push([x, y, z]);
  const braceIM = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 0.25, 0.25), timber, braces.length * 2);
  const light = new THREE.DirectionalLight(new THREE.Color('#BFD8FF'), 2.2); light.position.set(60, 120, 80); group.add(light);
  const amb = new THREE.HemisphereLight(new THREE.Color('#6A90D0'), new THREE.Color('#0A1830'), 1.4); group.add(amb);
  group.add(postIM, braceIM);
  const setMould = (k) => {           // 0 .. 1: the posts rise from the floor, then the braces
    const m = new THREE.Matrix4();
    posts.forEach(([x, z, h], i) => {
      const d = Math.hypot(x, z) / 40;
      const g = Math.min(1, Math.max(0, k * 1.6 - d * 0.6));
      m.compose(V3(x, h * g / 2, z), new THREE.Quaternion(), V3(1, Math.max(1e-3, h * g), 1));
      postIM.setMatrixAt(i, m);
    });
    braces.forEach(([x, y, z], i) => {
      const g = Math.min(1, Math.max(0, k * 1.6 - 0.6 - y / 60));
      const s = g > 0 ? 1 : 0;
      m.compose(V3(x, y, z), new THREE.Quaternion(), V3(s, s, s)); braceIM.setMatrixAt(i * 2, m);
      m.compose(V3(x, y + 1.2, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 2), V3(s, s, s)); braceIM.setMatrixAt(i * 2 + 1, m);
    });
    postIM.instanceMatrix.needsUpdate = true; braceIM.instanceMatrix.needsUpdate = true;
  };
  setMould(0);
  // the twelve trial schemes: three shells each, a 4 x 3 grid, 150 m apart (scheme 0 is the sail above)
  const schemes = [];
  const rS = mulberry(77);
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const U = { uOn: { value: 0 }, uHeat: { value: 0 }, uLines: { value: 1 }, uRed: { value: 0 }, uCol: { value: new THREE.Color('#9FD8FF') } };
    const kind = i % 3;     // parabolic-ish, ellipsoid-ish, free
    for (let s = 0; s < 3; s++) {
      const H = 34 + 18 * rS() + s * 6, w = 18 + 8 * rS();
      const spec = { w, zF: 30 - s * 26, H, zT: 30 - s * 26 + 14 + 14 * rS(), hB: 10 + 6 * rS(), zB: 30 - s * 26 - 30, bulge: [3, 9, 6][kind] + 4 * rS(), twist: rS(), seed: i * 7 + s };
      g.add(sailMesh(spec, U));
    }
    const col = i % 3, row = Math.floor(i / 3);
    g.position.set((col - 1) * 150, 0, (row - 1.5) * 165);
    g.userData.U = U;
    group.add(g);
    schemes.push(g);
  }
  // red crosses (one per scheme)
  const redM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.12, 0.08).multiplyScalar(2.2) });
  const crosses = schemes.map((g) => {
    const c = new THREE.Group();
    for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(130, 7, 7), redM); b.rotation.y = a; c.add(b); }
    c.position.copy(g.position).add(V3(0, 75, 0)); c.visible = false; group.add(c);
    return c;
  });
  return { group, sail, sailU, setMould, schemes, crosses, SPEC };
}
