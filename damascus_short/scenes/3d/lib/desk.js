// scenes/3d/lib/desk.js -- an old wooden desk against a lime-washed wall, lit through a window: the time-lapse of two
// hundred years over a plain blade (the sun sweeping, a candle burning down, dust settling), and Faraday's candlelit
// bench of 1820 (notebook, flask, crucible, test bars of "artificial wootz").
// Desk space: the table top at y = 0, x in [-0.8, 0.8], z in [-0.45, 0.45]; the wall at z = -0.5.
import * as THREE from 'three';
import { wood, plaster, leather, clay, handwriting } from '/scenes/3d/lib/materials.js';
import { mulberry } from '/scenes/3d/lib/common.js';

export function flameSprite() {
  const U = { uT: { value: 0 }, uI: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uT, uI; varying vec2 vUv;
      void main(){
        vec2 p = vUv - vec2(0.5, 0.18);
        float sway = 0.04 * sin(uT * 9.) + 0.02 * sin(uT * 23.);
        p.x -= sway * p.y * 2.;
        float w = 0.16 * (1. - smoothstep(0.0, 0.8, p.y)) * smoothstep(-0.2, 0.05, p.y) + 0.01;
        float d = abs(p.x) / w;
        float core = exp(-d * d * 2.) * smoothstep(0.85, 0.0, p.y) * smoothstep(-0.18, 0.0, p.y);
        float blue = exp(-d * d * 3.) * exp(-((p.y + 0.06) / 0.07) * ((p.y + 0.06) / 0.07));
        vec3 c = vec3(6., 3.4, 1.2) * core + vec3(0.3, 0.5, 2.) * blue * 0.6;
        c += vec3(1.6, 0.6, 0.15) * exp(-dot(p, p) * 18.) * 0.35;
        gl_FragColor = vec4(c * uI, 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.frustumCulled = false;
  return { mesh: m, U };
}

export function buildCandle({ r = 0.021, h = 0.2, color = 0xEFE4C8 } = {}) {
  const g = new THREE.Group();
  const wax = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(0xfff0d0), emissive: new THREE.Color(0x3A1E06), emissiveIntensity: 0.25 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 1, 28, 1), wax); body.castShadow = true; g.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r, 0.006, 28), wax); g.add(top);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 6), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1 })); g.add(wick);
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(r * 2.4, r * 2.8, 0.012, 32), new THREE.MeshStandardMaterial({ color: 0x8A6A35, metalness: 1, roughness: 0.35 }));
  holder.position.y = 0.006; holder.receiveShadow = true; g.add(holder);
  const drip = []; const R = mulberry(9);
  for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.0025, 0.02 + R() * 0.03, 4, 8), wax); const a = R() * 6.28; d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(d); drip.push([d, R()]); }
  const flame = flameSprite(); g.add(flame.mesh);
  const light = new THREE.PointLight(0xFFB060, 1.2, 3.5, 1.6); g.add(light);
  let H = h;
  function set(t, height = H, on = 1) {
    H = height;
    body.scale.y = height; body.position.y = 0.012 + height / 2;
    top.position.y = 0.012 + height;
    wick.position.y = 0.012 + height + 0.005;
    for (const [d, k] of drip) { d.position.y = 0.012 + height * (0.55 + 0.4 * k); d.visible = height > 0.04; }
    const fl = 1 + 0.12 * Math.sin(t * 17.3) + 0.08 * Math.sin(t * 29.1 + 1) + 0.05 * Math.sin(t * 51.7);
    flame.mesh.position.y = 0.012 + height + 0.022; flame.mesh.scale.set(0.022, 0.06 * fl, 1);
    flame.U.uT.value = t; flame.U.uI.value = on;
    flame.mesh.visible = on > 0.01;
    light.position.y = 0.012 + height + 0.03; light.intensity = 1.1 * on * fl;
  }
  set(0);
  return { group: g, set, light };
}

function book(w, h, d, color) {
  const g = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), leather(color)); cover.castShadow = true; cover.receiveShadow = true; g.add(cover);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, h * 0.86, d * 0.97), new THREE.MeshStandardMaterial({ color: 0xD9C9A3, roughness: 0.9 }));
  pages.position.x = w * 0.03; g.add(pages);
  return g;
}

function lathe(points, mat, seg = 40) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function buildDesk() {
  const group = new THREE.Group();
  // the table and the room
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 1.0), wood({ scale: 4.5 })); top.position.y = -0.025; top.receiveShadow = true; top.castShadow = true; group.add(top);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), plaster({})); wall.position.set(0, 0.9, -0.52); wall.receiveShadow = true; group.add(wall);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.4), plaster({ color: 0x5A4E42 })); side.position.set(-1.25, 0.9, 0.3); side.rotation.y = Math.PI / 2; side.receiveShadow = true; group.add(side);
  // the window in the left wall: a frame of mullions that the sun throws across the desk
  const win = new THREE.Group(); win.position.set(-1.24, 0.75, 0.05);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2A1E14, roughness: 0.8 });
  const bar = (w, h, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, w), frameMat); b.position.set(0, y, z); b.castShadow = true; win.add(b); };
  bar(0.9, 0.05, 0.5, 0); bar(0.9, 0.05, -0.5, 0); bar(0.05, 1.05, 0, -0.45); bar(0.05, 1.05, 0, 0.45); bar(0.04, 1.0, 0, 0); bar(0.9, 0.04, 0, 0);
  // the wall around the window opening (casts the rest of the shadow)
  const wm = new THREE.MeshStandardMaterial({ color: 0x5A4E42, roughness: 0.95, side: THREE.DoubleSide });
  for (const [w, h, y, z] of [[3, 0.8, 1.5, 0.05], [3, 1.0, -0.45, 0.05], [1.2, 1.0, 0.0, -1.1], [1.2, 1.0, 0.0, 1.2]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, w), wm); p.position.set(-1.3, 0.75 + y - 0.0, z); p.castShadow = true; group.add(p);
  }
  group.add(win);
  const sun = new THREE.DirectionalLight(0xFFE2B8, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  for (const k of ['left', 'bottom']) sun.shadow.camera[k] = -1.6; for (const k of ['right', 'top']) sun.shadow.camera[k] = 1.6;
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 8; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01;
  group.add(sun, sun.target);
  const sky = new THREE.HemisphereLight(0x9AB4D8, 0x2A1E12, 0.0); group.add(sky);
  const amb = new THREE.AmbientLight(0x1A1410, 0.5); group.add(amb);
  // props
  const props = new THREE.Group(); group.add(props);
  const b1 = book(0.24, 0.05, 0.17, 0x4A2214); b1.position.set(0.5, 0.025, -0.25); b1.rotation.y = 0.2; props.add(b1);
  const b2 = book(0.22, 0.04, 0.16, 0x23331F); b2.position.set(0.51, 0.07, -0.26); b2.rotation.y = -0.1; props.add(b2);
  const b3 = book(0.2, 0.035, 0.15, 0x5B3A1A); b3.position.set(0.49, 0.107, -0.25); b3.rotation.y = 0.35; props.add(b3);
  const ink = lathe([[0, 0], [0.03, 0], [0.032, 0.01], [0.03, 0.04], [0.012, 0.05], [0.012, 0.058], [0, 0.058]], new THREE.MeshPhysicalMaterial({ color: 0x0C1A14, roughness: 0.1, clearcoat: 1 }));
  ink.position.set(-0.45, 0, -0.28); props.add(ink);
  const quill = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0xE8E0D0, roughness: 0.6 }));
  quill.position.set(-0.43, 0.13, -0.27); quill.rotation.set(0.15, 0, -0.45); props.add(quill);
  const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.16), new THREE.MeshStandardMaterial({ color: 0xEDE6D8, roughness: 0.8, side: THREE.DoubleSide }));
  feather.position.set(-0.38, 0.22, -0.25); feather.rotation.set(0.15, 0.4, -0.45); props.add(feather);
  const candle = buildCandle({}); candle.group.position.set(-0.25, 0, -0.2); props.add(candle.group);
  // Faraday's bench (1820): notebook, flask, crucible, test bars
  const far = new THREE.Group(); group.add(far);
  const nbTex = handwriting({ title: 'Wootz \u2014 alloys, trial 17', seed: 4, lines: 20, sketch: { y0: 0.55, y1: 0.75, draw: (g, w, h) => {
    g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.15, h * 0.66); g.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.85, h * 0.68); g.lineTo(w * 0.86, h * 0.7); g.quadraticCurveTo(w * 0.5, h * 0.645, w * 0.15, h * 0.7); g.closePath(); g.stroke();
    g.font = `italic ${Math.round(w * 0.04)}px Georgia, serif`; g.fillText('no water appears', w * 0.3, h * 0.735); } } });
  const nbTex2 = handwriting({ title: 'Stodart & Faraday', seed: 8, lines: 22 });
  const page = (tex, x, rz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.27, 8, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const xx = p.getX(i); p.setZ(i, 0.012 * Math.sin((xx / 0.2 + 0.5) * Math.PI) * (x < 0 ? 1 : 1)); } m.geometry.computeVertexNormals();
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, 0); m.rotation.z = rz; m.receiveShadow = true; return m; };
  const nb = new THREE.Group(); nb.add(page(nbTex2, -0.102, 0.0), page(nbTex, 0.102, 0.0));
  const nbCover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 0.28), leather(0x3B1C10)); nbCover.position.y = 0.004; nb.add(nbCover);
  nb.position.set(-0.05, 0, 0.1); nb.rotation.y = 0.12; far.add(nb);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xDDEEFF, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide });
  const flask = lathe([[0, 0], [0.05, 0.002], [0.07, 0.04], [0.068, 0.09], [0.04, 0.13], [0.016, 0.15], [0.015, 0.25], [0.019, 0.26]], glass, 48);
  flask.position.set(0.38, 0, -0.12); flask.renderOrder = 3; far.add(flask);
  const liquid = lathe([[0, 0.003], [0.048, 0.005], [0.064, 0.04], [0.06, 0.055], [0, 0.055]], new THREE.MeshPhysicalMaterial({ color: 0x5A8A3A, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }), 40);
  liquid.position.copy(flask.position); far.add(liquid);
  const cr = clay({ color: 0x8C5A3C, soot: 0.8 });
  const cru = lathe([[0, 0], [0.026, 0.002], [0.032, 0.02], [0.036, 0.07], [0.04, 0.075], [0.033, 0.075], [0.029, 0.02], [0, 0.008]], cr.mat, 32);
  cru.position.set(-0.4, 0, 0.12); far.add(cru);
  const steelBar = new THREE.MeshPhysicalMaterial({ color: 0xB0B4B8, metalness: 0.6, roughness: 0.45, clearcoat: 0.3 });
  const bars = [];
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.022), steelBar); b.position.set(0.18 + i * 0.012, 0.006 + i * 0.0, 0.18 + i * 0.035); b.rotation.y = -0.2 + i * 0.12; b.castShadow = true; far.add(b); bars.push(b); }
  const candle2 = buildCandle({ h: 0.14 }); candle2.group.position.set(0.55, 0, 0.05); far.add(candle2.group);
  return { group, sun, sky, amb, candle, candle2, props, far, nb, bars, win };
}
