// scenes/3d/lib/iss.js -- inside a space-station module (metres). A cube-shaped free-flying robot with a gecko-type
// gripper on its arm drifts up to a floating cargo bag and picks it up just by touching it. Through a round window,
// Earth. Shot 'iss': macro on the gripper's ridged pad, pull back to the robot, the grab on "grippers", wide on "space".
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, NOISE, mulberry, tint } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

// Earth seen through the window: a ray-traced sphere behind the glass
const EARTH_F = `
  ${NOISE}
  uniform vec3 uC; uniform float uR, uT; uniform vec3 uSun;
  varying vec3 vW;
  float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.07 + 11.3; a *= .5; } return s; }
  void main(){
    vec3 ro = cameraPosition, rd = normalize(vW - cameraPosition);
    vec3 oc = ro - uC; float b = dot(oc, rd), c = dot(oc, oc) - uR * uR, h = b * b - c;
    vec3 col = vec3(0.004, 0.006, 0.012);
    // stars
    vec3 sd = rd * 300.; float st = step(0.9985, h31(floor(sd))); col += vec3(0.8, 0.85, 1.) * st * 0.6;
    float Ra = uR * 1.025;
    float ha = b * b - (dot(oc, oc) - Ra * Ra);
    if (ha > 0.) {
      // atmosphere glow: how deep the ray runs through the shell
      float ta = -b - sqrt(ha), tb = -b + sqrt(ha);
      vec3 pm = ro + rd * (-b) - uC; float closest = length(pm);
      float g = smoothstep(Ra, uR, closest);
      vec3 nm = normalize(pm);
      float lit = smoothstep(-0.25, 0.4, dot(nm, uSun));
      col += vec3(0.25, 0.55, 1.2) * g * lit * 0.9;
    }
    if (h > 0.) {
      float t = -b - sqrt(h);
      vec3 p = ro + rd * t, n = normalize(p - uC);
      vec3 q = n * 3.2;
      float land = smoothstep(0.52, 0.58, fbm3(q * 1.3 + 4.));
      vec3 ocean = mix(vec3(0.01, 0.06, 0.18), vec3(0.02, 0.13, 0.32), fbm3(q * 4.));
      vec3 ground = mix(vec3(0.16, 0.2, 0.09), vec3(0.42, 0.36, 0.24), fbm3(q * 5. + 2.));
      vec3 alb = mix(ocean, ground, land);
      float cl = smoothstep(0.5, 0.75, fbm3(q * 2.2 + vec3(uT * 0.004, 0., 0.)));
      cl *= 0.75 + 0.25 * fbm3(q * 9.);
      alb = mix(alb, vec3(0.92, 0.94, 0.97), cl);
      float dl = max(dot(n, uSun), 0.);
      vec3 sur = alb * (0.05 + 1.25 * dl);
      // sun glint on the sea
      vec3 hv = normalize(uSun - rd);
      sur += vec3(1., 0.9, 0.75) * pow(max(dot(n, hv), 0.), 120.) * (1. - land) * (1. - cl) * 0.8;
      float rim = pow(1. - max(dot(n, -rd), 0.), 3.);
      sur = mix(sur, vec3(0.35, 0.6, 1.1) * (0.2 + dl), rim * 0.7);
      col = sur;
    }
    gl_FragColor = vec4(col * 1.6, 1.);
  }`;

export function buildIss({ D, A, renderer }) {
  const rnd = mulberry(9090);
  const group = new THREE.Group();

  // ---- the module: a regular octagon in section (apothem 1.1 m), racks of panels along z
  const AP = 1.1, SIDE = 2 * AP * Math.tan(Math.PI / 8), Z0 = -4.4, Z1 = 3.4, BAY = 0.55;
  const panelG = [], darkG = [], railG = [], cableG = [], lightG = [], labelG = [];
  const pal = ['#D9D5CC', '#CFCBC1', '#C4C1B8', '#B4BBC4', '#D3CDBF', '#9EA7B2'];
  const WIN = { face: 4, z: -0.75, r: 0.21 };
  const place = (geo, pos, quat) => { geo.applyQuaternion(quat); geo.translate(pos.x, pos.y, pos.z); return geo; };
  for (let f = 0; f < 8; f++) {
    const a = f * Math.PI / 4, n = V3(Math.cos(a), Math.sin(a), 0), tng = V3(-Math.sin(a), Math.cos(a), 0);
    // a frame whose +z is the inward normal, +x the tangent, +y along the module
    const m = new THREE.Matrix4().makeBasis(tng, V3(0, 0, -1), n.clone().negate());
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    for (let z = Z0; z < Z1; z += BAY) {
      const zc = z + BAY / 2, isWin = f === WIN.face && Math.abs(zc - WIN.z) < BAY / 2;
      const inset = rnd() < 0.3 ? 0.02 + rnd() * 0.03 : 0;
      const c = isWin ? '#BFC4CB' : pal[Math.floor(rnd() * pal.length)];
      const base = n.clone().multiplyScalar(AP + inset).add(V3(0, 0, zc));
      panelG.push(place(tint(new RoundedBoxGeometry(SIDE - 0.012, BAY - 0.012, 0.05, 2, 0.008), c), base, q));
      if (isWin) continue;
      // details on the panel face
      const face = (u, v, w, h, d, col, arr = darkG) => {
        const g = tint(new THREE.BoxGeometry(w, h, d), col);
        arr.push(place(g, base.clone().add(tng.clone().multiplyScalar(u)).add(V3(0, 0, v)).add(n.clone().multiplyScalar(-0.025 - d / 2)), q));
      };
      const r = rnd();
      if (r < 0.25) { face((rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.2, 0.16 + rnd() * 0.12, 0.1 + rnd() * 0.08, 0.018, '#2E3238'); }
      else if (r < 0.4) { for (let k = 0; k < 4; k++) face(-0.25 + k * 0.08, -0.12, 0.05, 0.05, 0.012, k % 2 ? '#3A3F46' : '#5A616B'); }
      else if (r < 0.55) face(0, 0.1, 0.5, 0.06, 0.006, rnd() < 0.5 ? '#2F6FD0' : '#D4A23A', labelG);
      if (rnd() < 0.5) face(0.3 * (rnd() - 0.5), -0.2, 0.09, 0.035, 0.004, '#F4F1EA', labelG);
      // handrails on the flat walls
      if (f % 2 === 0 && rnd() < 0.45) {
        const off = (rnd() - 0.5) * 0.35, L = 0.32;
        const pts = [V3(-L / 2, 0, 0), V3(-L / 2, 0, 0.045), V3(L / 2, 0, 0.045), V3(L / 2, 0, 0)];
        const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), 24, 0.011, 8, false);
        tg.rotateZ(Math.PI / 2 * (rnd() < 0.5 ? 0 : 1));
        const mm = new THREE.Matrix4().makeBasis(tng, V3(0, 0, 1), n.clone().negate());
        tg.applyMatrix4(mm); tg.translate(...base.clone().add(tng.clone().multiplyScalar(off)).add(n.clone().multiplyScalar(-0.025)).toArray());
        railG.push(tint(tg, '#D5BE7C'));
      }
    }
    // a light strip on the upper chamfers
    if (f === 1 || f === 3) for (let z = Z0 + 0.4; z < Z1 - 0.3; z += 1.1) {
      const g = new THREE.BoxGeometry(0.22, 0.7, 0.012);
      lightG.push(place(g, n.clone().multiplyScalar(AP - 0.03).add(V3(0, 0, z + 0.3)), q));
    }
  }
  // cable bundles along the lower chamfers
  for (const f of [5, 7]) {
    const a = f * Math.PI / 4, n = V3(Math.cos(a), Math.sin(a), 0), tng = V3(-Math.sin(a), Math.cos(a), 0);
    for (let k = 0; k < 4; k++) {
      const pts = []; for (let z = Z0; z <= Z1; z += 0.5) pts.push(n.clone().multiplyScalar(AP - 0.07 - 0.02 * (k % 2) - 0.03 * Math.abs(Math.sin(z * 2.3 + k))).add(tng.clone().multiplyScalar((k - 1.5) * 0.028)).add(V3(0, 0, z)));
      cableG.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.011, 6, false), ['#2B2F35', '#D9D4C9', '#3B6FB3', '#2B2F35'][k]));
    }
  }
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const addM = (arr, mat) => { const m = new THREE.Mesh(mergeGeometries(arr.map((g) => g.index ? g.toNonIndexed() : g)), mat); group.add(m); return m; };
  addM(panelG, std({ roughness: 0.62 }));
  addM(darkG, std({ roughness: 0.45, metalness: 0.2 }));
  addM(labelG, std({ roughness: 0.5 }));
  addM(railG, std({ roughness: 0.35, metalness: 0.3 }));
  addM(cableG, std({ roughness: 0.5 }));
  addM(lightG.map((g) => tint(g, '#FFFFFF')), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.2, 3.0) }));
  // end walls: a hatch ring at each end
  for (const z of [Z0, Z1]) {
    const hatch = new THREE.Mesh(new THREE.CircleGeometry(AP * 1.05, 8).rotateZ(Math.PI / 8), new THREE.MeshStandardMaterial({ color: '#D7D3CA', roughness: 0.6 }));
    hatch.position.z = z; if (z > 0) hatch.rotation.y = Math.PI; group.add(hatch);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 12, 48), new THREE.MeshStandardMaterial({ color: '#9AA3AE', roughness: 0.35, metalness: 0.6 }));
    ring.position.z = z + (z > 0 ? -0.02 : 0.02); group.add(ring);
  }

  // ---- the window and Earth
  const wa = WIN.face * Math.PI / 4, wn = V3(Math.cos(wa), Math.sin(wa), 0);
  const wpos = wn.clone().multiplyScalar(AP - 0.035).add(V3(0, 0, WIN.z));
  const EU = { uC: { value: V3(0, 0, 0) }, uR: { value: 60 }, uT: { value: 0 }, uSun: { value: V3(0.3, 0.75, 0.6).normalize() } };
  const earth = new THREE.Mesh(new THREE.CircleGeometry(WIN.r, 64), new THREE.ShaderMaterial({ uniforms: EU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: EARTH_F }));
  earth.position.copy(wpos); earth.lookAt(wpos.clone().sub(wn)); group.add(earth);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(WIN.r + 0.025, 0.03, 16, 64), new THREE.MeshStandardMaterial({ color: '#8C96A2', roughness: 0.3, metalness: 0.7 }));
  frame.position.copy(wpos).add(wn.clone().multiplyScalar(-0.01)); frame.lookAt(wpos.clone().sub(wn)); group.add(frame);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(WIN.r, 64), new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.12, clearcoat: 1 }));
  glass.position.copy(wpos).add(wn.clone().multiplyScalar(-0.012)); glass.lookAt(wpos.clone().sub(wn)); group.add(glass);

  // ---- the robot: a rounded cube with coloured side panels, vents, a camera, an arm and a gecko-type gripper
  const robot = new THREE.Group(); group.add(robot);
  const S = 0.3;
  const shell = new THREE.MeshPhysicalMaterial({ color: '#D9DDE2', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  robot.add(new THREE.Mesh(new RoundedBoxGeometry(S, S, S, 4, 0.035), shell));
  const blue = new THREE.MeshPhysicalMaterial({ color: '#2F6FD0', roughness: 0.42, clearcoat: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1E2227', roughness: 0.5, metalness: 0.3 });
  const faces = [[V3(1, 0, 0), 'x'], [V3(-1, 0, 0), 'x'], [V3(0, 1, 0), 'y'], [V3(0, -1, 0), 'y']];
  for (const [n] of faces) {
    const pnl = new THREE.Mesh(new RoundedBoxGeometry(S * 0.78, S * 0.78, 0.012, 2, 0.02), blue);
    pnl.position.copy(n.clone().multiplyScalar(S / 2 + 0.002)); pnl.lookAt(n.clone().multiplyScalar(S)); robot.add(pnl);
    // a vent grille in the middle of the panel
    for (let k = 0; k < 7; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.006, 0.006), dark);
      bar.position.copy(n.clone().multiplyScalar(S / 2 + 0.01)); bar.lookAt(n.clone().multiplyScalar(S));
      bar.translateY((k - 3) * 0.012); robot.add(bar);
    }
  }
  // front face (+z): a camera, a status LED, a name plate
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.022, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#0A0C10', roughness: 0.05, clearcoat: 1 }));
  lens.position.set(0.07, 0.07, S / 2); robot.add(lens);
  const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 10, 32), dark); lensRing.position.set(0.07, 0.07, S / 2 + 0.002); robot.add(lensRing);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.6, 1.4) });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), ledMat); led.position.set(-0.08, 0.09, S / 2 + 0.002); robot.add(led);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.004), new THREE.MeshStandardMaterial({ color: '#E6B53C', roughness: 0.4 }));
  plate.position.set(-0.04, 0.11, S / 2 + 0.002); robot.add(plate);
  // the arm: shoulder at the front-bottom, two links, the gripper facing forward (+z)
  const arm = new THREE.Group(); arm.position.set(0, -0.08, S / 2); robot.add(arm);
  const metal = new THREE.MeshStandardMaterial({ color: '#AEB6C0', roughness: 0.3, metalness: 0.75 });
  const j1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 24).rotateZ(Math.PI / 2), dark); arm.add(j1);
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.12).translate(0, 0, 0.06), metal); arm.add(l1);
  const j2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 24).rotateZ(Math.PI / 2), dark); j2.position.z = 0.12; arm.add(j2);
  const wrist = new THREE.Group(); wrist.position.z = 0.12; arm.add(wrist);
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.07).translate(0, 0, 0.035), metal); wrist.add(l2);
  const head = new THREE.Group(); head.position.z = 0.075; wrist.add(head);
  head.add(new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.1, 0.02, 2, 0.006).translate(0, 0, 0.01), dark));
  // the gecko pad: dark, with fine ridges (like the gecko's own lamellae) in a normal-perturbing shader
  const padMat = new THREE.MeshPhysicalMaterial({ color: '#3A3D44', roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#9FB4D6'), sheenRoughness: 0.35 });
  patch(padMat, {
    uniforms: {},
    vHead: 'varying vec2 vUv2;',
    vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vUv2 = uv;' },
    fHead: 'varying vec2 vUv2;',
    frag: {
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        float rr = vUv2.y * 60.;
        float sl = cos(rr * 6.2832) * 0.5;
        normal = normalize(normal + vec3(0., sl * 0.55, 0.) * mat3(viewMatrix) * 0.);
        normal = normalize(normal + (mat3(viewMatrix) * vec3(0., 1., 0.)) * sl * 0.5);`,
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.8 + 0.25 * smoothstep(0.2, 0.8, fract(vUv2.y * 60.)) + 0.08 * vnoise(vUv2 * 400.);`,
    },
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.086, 0.086, 1, 1), padMat); pad.position.z = 0.0215; head.add(pad);
  const padGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.086, 0.086), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.9, 1.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  padGlow.position.z = 0.023; head.add(padGlow);
  // little thruster grilles on the back (-z)
  for (const sx of [-1, 1]) { const g = new THREE.Mesh(new THREE.CircleGeometry(0.035, 24), dark); g.position.set(sx * 0.07, 0, -S / 2 - 0.002); g.rotation.y = Math.PI; robot.add(g); }

  // ---- the cargo bag: soft white fabric with straps and a label
  const bag = new THREE.Group(); group.add(bag);
  const BW = 0.36, BH = 0.24, BD = 0.22;
  const fabric = new THREE.MeshPhysicalMaterial({ color: '#ECE7DB', roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color('#FFFFFF'), sheenRoughness: 0.6 });
  patch(fabric, { uniforms: {}, vHead: 'varying vec3 vOP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;' }, fHead: 'varying vec3 vOP;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float w = 0.5 + 0.5 * sin(vOP.x * 900.) * sin(vOP.y * 900. + vOP.z * 900.);
      diffuseColor.rgb *= 0.9 + 0.06 * w + 0.08 * vnoise(vOP.xy * 30. + vOP.z * 17.);` } });
  bag.add(new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BD, 5, 0.04), fabric));
  const strapM = new THREE.MeshStandardMaterial({ color: '#8C939C', roughness: 0.7 });
  for (const sx of [-0.1, 0.1]) { const s = new THREE.Mesh(new RoundedBoxGeometry(0.035, BH + 0.008, BD + 0.008, 2, 0.01), strapM); s.position.x = sx; bag.add(s); }
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshStandardMaterial({ color: '#F6F3EC', roughness: 0.6 }));
  lab.position.set(0, 0.03, BD / 2 + 0.006); bag.add(lab);
  const labBar = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.008), new THREE.MeshBasicMaterial({ color: '#2F6FD0' }));
  labBar.position.set(0, 0.04, BD / 2 + 0.007); bag.add(labBar);

  // ---- lights: soft and bright, like the real modules; a warm sun through the window
  group.add(new THREE.HemisphereLight('#F4F6FF', '#8C857A', 0.35));
  for (const z of [-2.2, 0, 2.2]) { const l = new THREE.PointLight('#F4F2EA', 0.9, 6, 1.5); l.position.set(0, 0.7, z); group.add(l); }
  const sunL = new THREE.DirectionalLight('#FFE2BC', 0.9); sunL.position.copy(wn.clone().multiplyScalar(-1).add(V3(0, 0.6, 0.2))); sunL.target.position.set(0, 0, 0); group.add(sunL, sunL.target);
  const key = new THREE.DirectionalLight('#FFF6E8', 0.8); key.position.set(0.6, 0.8, 1); group.add(key, key.target);

  // ---- motion: the robot drifts in, its pad meets the bag's face on "grippers", then it carries the bag away
  const TC = A.grippers;
  const robotPos = (t) => {
    const u = sstep(56.6, TC, t), w = sstep(TC + 0.25, 63.2, t);
    return V3(lerp(0.5, 0, u), lerp(-0.15, 0, u) + 0.015 * Math.sin(t * 1.3), lerp(0.55, 0, u)).add(V3(-0.32, 0.12, -0.5).multiplyScalar(w));
  };
  const robotQuat = (t) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08 * Math.sin(t * 0.7), -0.5 + 0.5 * sstep(56.6, TC, t) + 0.35 * sstep(TC + 0.3, 63.2, t), 0.05 * Math.sin(t * 0.9)));
  // the arm reaches forward before contact and pulls in a little after
  const armPose = (t) => { const r = sstep(57.6, TC - 0.4, t), p = sstep(TC + 0.2, TC + 1.0, t); arm.rotation.x = lerp(0.7, -0.35, r) + 0.25 * p; wrist.rotation.x = lerp(-0.9, 0.35, r) - 0.25 * p; };
  // the bag: tumbling slowly until it is caught; caught, it rides the pad
  const tmpM = new THREE.Matrix4();
  const catchPose = () => {
    // pose the robot at contact and find where the bag sits on the pad
    robot.position.copy(robotPos(TC)); robot.quaternion.copy(robotQuat(TC)); armPose(TC); robot.updateMatrixWorld(true);
    const padW = new THREE.Vector3(), padQ = new THREE.Quaternion();
    pad.getWorldPosition(padW); pad.getWorldQuaternion(padQ);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    padW.applyMatrix4(inv);
    const nrm = V3(0, 0, 1).applyQuaternion(padQ);
    const bq = padQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)));
    return { pos: padW.clone().add(nrm.multiplyScalar(BD / 2 + 0.002)), quat: bq };
  };
  group.updateMatrixWorld(true);
  const CP = catchPose();
  const relCatch = new THREE.Matrix4();      // bag in the head's frame at contact
  {
    head.updateMatrixWorld(true);
    const bagM = new THREE.Matrix4().compose(CP.pos, CP.quat, V3(1, 1, 1));
    relCatch.copy(head.matrixWorld).invert().multiply(group.matrixWorld).multiply(bagM);
  }
  function poseAll(t) {
    robot.position.copy(robotPos(t)); robot.quaternion.copy(robotQuat(t)); armPose(t);
    group.updateMatrixWorld(true);
    if (t < TC) {
      const k = TC - t;                         // seconds before contact: drift back along a slow path, tumbling
      bag.position.copy(CP.pos).add(V3(-0.1 * k, 0.03 * k + 0.01 * Math.sin(k * 1.7), 0.015 * k));
      bag.quaternion.copy(CP.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * k, -0.18 * k, 0.07 * k)));
    } else {
      tmpM.copy(group.matrixWorld).invert().multiply(head.matrixWorld).multiply(relCatch);
      tmpM.decompose(bag.position, bag.quaternion, V3(1, 1, 1));
    }
    // contact: the pad flashes cyan, the LED turns green
    const fl = Math.exp(-Math.max(0, t - TC) * 4) * (t >= TC - 0.05 ? 1 : 0);
    padGlow.material.opacity = 0.65 * fl;
    ledMat.color.setRGB(...(t >= TC ? [0.3, 1.6, 0.4] : [0.2, 0.6, 1.4]));
  }
  // Earth: below and to the side, out past the window
  // Earth: placed so that from the wide camera its limb crosses the window (set-local; made world in update)
  const camW = V3(0.75, 0.25, 2.3), dW = wpos.clone().sub(camW).normalize();
  const C_LOC = camW.clone().add(dW.clone().add(V3(0, -0.95, 0)).normalize().multiplyScalar(80));
  EU.uR.value = 56;
  function update(shot, t) { EU.uT.value = t; poseAll(t); EU.uC.value.copy(C_LOC).applyMatrix4(group.matrixWorld); }

  // camera: macro on the pad, back to the robot, the grab from the side, wide with the window
  const padWorld = () => { const p = new THREE.Vector3(); pad.getWorldPosition(p); return p.applyMatrix4(new THREE.Matrix4().copy(group.matrixWorld).invert()); };
  function camera(name, t) {
    poseAll(t);
    const pw = padWorld(), rp = robot.position.clone();
    const nrm = V3(0, 0, 1).applyQuaternion(pad.getWorldQuaternion(new THREE.Quaternion()));
    const k1 = sstep(58.3, 59.35, t), k2 = sstep(60.4, 62.6, t);
    // 1: just off the pad's face, looking at it, slightly from the side
    const p1 = pw.clone().add(nrm.clone().multiplyScalar(0.2)).add(V3(0.17, 0.07, 0.02)), t1 = pw.clone().add(V3(0, -0.01, 0));
    // 2: from the side of robot and bag at contact
    const mid = rp.clone().lerp(CP.pos, 0.55);
    const p2 = mid.clone().add(V3(1.0, 0.16, -0.12)), t2 = mid.clone();
    // 3: wide, the window behind
    const p3 = V3(0.75, 0.25, 2.3), t3 = V3(-0.35, -0.02, -0.55);
    const pos = p1.lerp(p2, k1).lerp(p3, k2), tgt = t1.lerp(t2, k1).lerp(t3, k2);
    return { pos, tgt, fov: 38 };
  }
  function dof(name, t, f) { return { focus: f, range: 0.5 * f, max: 7 }; }
  // reflections: a bright white module
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.55, 0.53, 0.5), vec3(0.85, 0.86, 0.88), smoothstep(-0.6, 0.8, vD.y)); c += vec3(2.5) * smoothstep(0.92, 0.97, abs(vD.x * 0.7 + vD.y * 0.7)) * step(0.3, vD.y); gl_FragColor = vec4(c, 1.); }' })));
  const env = pm.fromScene(es, 0.03).texture;
  return { group, update, camera, dof, env };
}
