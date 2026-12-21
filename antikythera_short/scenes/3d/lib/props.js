// scenes/3d/lib/props.js -- small hero props on the studio table (centimetres).
//   buildRiceShot(uni)  a clean bronze wheel lying on the walnut, a grain of rice against its teeth, a hand file that
//                       strokes a tooth and throws glittering filings
//   buildPinSlot(uni)   the pin-and-slot pair at 3x size standing on its arbors: the back wheel carries a steel pin,
//                       the front wheel (axis offset) a radial slot the pin slides in, and the Moon pointer with its
//                       silver ball; a dim reference hand turns evenly, so the Moon pointer is seen to run ahead and
//                       fall behind
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { bronzeMat } from './bronze.js';
import { gearGeometry, woodCm } from './machine.js';
import { R } from './train.js';

const TAU = Math.PI * 2;

export function buildRiceShot(uni) {
  const group = new THREE.Group();
  const wheel = new THREE.Mesh(gearGeometry(96, { th: 0.25, spokes: 4, seed: 33 }), bronzeMat(uni, { color: '#CC9A55', rough: 0.24 }));
  wheel.rotation.x = -Math.PI / 2; wheel.position.y = 0.13; wheel.castShadow = wheel.receiveShadow = true; group.add(wheel);
  // the grain of rice: an elongated, slightly flattened, pearly ellipsoid (about 6.5 x 2.4 mm)
  const rg = new THREE.SphereGeometry(1, 40, 24);
  { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const taper = 1 - 0.18 * Math.max(0, x) ** 2; p.setXYZ(i, x * 0.33, y * 0.1 * taper, z * 0.12 * taper); } rg.computeVertexNormals(); }
  const rice = new THREE.Mesh(rg, new THREE.MeshPhysicalMaterial({ color: '#F3EEE2', roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color('#FFFFFF'), emissive: new THREE.Color('#3A3328'), emissiveIntensity: 0.4 }));
  const r96 = R(96);
  rice.position.set(Math.cos(0.5) * (r96 + 0.42), 0.1, -Math.sin(0.5) * (r96 + 0.42)); rice.rotation.y = 0.5 + Math.PI / 2 + 0.25; rice.castShadow = true; group.add(rice);
  // the file: a steel bar with crossed teeth and a wooden handle
  const file = new THREE.Group(); group.add(file);
  const steel = new THREE.MeshStandardMaterial({ color: '#8C8F94', metalness: 1, roughness: 0.38 });
  patch(steel, { vHead: 'varying vec3 vLf;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLf = position;' }, fHead: 'varying vec3 vLf;',
    frag: { '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n float cut = abs(sin((vLf.x + vLf.z) * 40.)) * abs(sin((vLf.x - vLf.z * 0.6) * 33.)); roughnessFactor = 0.25 + 0.5 * cut;',
      '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.75 + 0.35 * abs(sin((vLf.x + vLf.z) * 40.));' } });
  const fg0 = new THREE.BoxGeometry(6, 0.14, 0.36); fg0.translate(3, 0, 0);
  { const p = fg0.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); const taper = 1 - 0.55 * Math.max(0, 1 - x / 2.5); p.setZ(i, p.getZ(i) * taper); p.setY(i, p.getY(i) * (0.6 + 0.4 * (1 - taper) + 0.4 * taper)); } fg0.computeVertexNormals(); }
  const bar = new THREE.Mesh(fg0, steel); bar.castShadow = true; file.add(bar);
  const tang = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.2, 8), steel); tang.rotation.z = Math.PI / 2; tang.position.x = 6.5; file.add(tang);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 4, 20), woodCm('#7A4A28', 'y', 0.5)); handle.rotation.z = Math.PI / 2; handle.position.x = 8.9; handle.castShadow = true; file.add(handle);
  // filings
  const N = 120, rr = mulberry(8), fp = new Float32Array(N * 3), fs = new Float32Array(N);
  for (let i = 0; i < N; i++) { fp.set([(rr() - 0.5) * 0.6, 0, (rr() - 0.5) * 0.4], i * 3); fs[i] = rr(); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('seed', new THREE.BufferAttribute(fs, 1));
  const filM = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: `attribute float seed; uniform float uT; varying float vA;
      void main(){ float ph = fract(uT * 1.3 + seed); vec3 q = position + vec3((seed - 0.5) * ph * 2.4, 0.5 * ph - 2.4 * ph * ph, sin(seed * 40.) * ph * 1.2);
        vA = 1. - ph; vec4 mv = modelViewMatrix * vec4(q, 1.); gl_PointSize = clamp(90. / -mv.z * (0.5 + seed), 0., 6.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform float uK; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; if (dot(q,q) > .25) discard; gl_FragColor = vec4(vec3(2.4, 1.7, 0.9) * vA * uK, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const filings = new THREE.Points(fg, filM); filings.frustumCulled = false; group.add(filings);
  const toothAt = new THREE.Vector3(Math.cos(-0.9) * r96, 0.25, -Math.sin(-0.9) * r96);
  function update(t, { fileK = 0, stroke = 0, wheelA = 0 } = {}) {
    wheel.rotation.z = wheelA;
    // the file comes in from the right and strokes back and forth over one tooth
    const s = Math.sin(stroke * TAU);
    file.visible = fileK > 0.001;
    const out = 1 - fileK;
    // the file lies across the tooth, its tip just past it, and slides along its own length
    const dir = new THREE.Vector3(Math.cos(-0.9 + 1.2), 0, -Math.sin(-0.9 + 1.2));
    file.position.copy(toothAt).add(dir.clone().multiplyScalar(-1.2 + s * 0.8 + out * 8)).add(new THREE.Vector3(0, 0.12 + out * 2, 0));
    file.rotation.set(0, Math.atan2(-dir.z, dir.x), 0.08);
    filings.position.copy(toothAt).add(new THREE.Vector3(0, 0.1, 0));
    filM.uniforms.uT.value = t; filM.uniforms.uK.value = fileK > 0.9 ? 1 : 0;
  }
  return { group, update, wheel, rice, file, toothAt, r96 };
}

export const PIN = { s: 3, off: 0.75, rp: 2.6 };
/** The follower's angle for the driver's angle th (offset axes, pin at radius rp on the driver). */
export function pinSlotAngle(th) { const px = PIN.rp * Math.cos(th) + PIN.off, py = PIN.rp * Math.sin(th); return Math.atan2(py, px); }

export function buildPinSlot(uni) {
  const group = new THREE.Group();
  const gm1 = bronzeMat(uni, { color: '#C9964E', rough: 0.28 }), gm2 = bronzeMat(uni, { color: '#D4A560', rough: 0.24 });
  const k1 = new THREE.Group(); group.add(k1);
  const k2 = new THREE.Group(); k2.position.set(-PIN.off, 0, 0.9); group.add(k2);     // the front wheel's axis is offset
  const g1 = new THREE.Mesh(gearGeometry(50, { th: 0.25, spokes: 0, seed: 81, scale: PIN.s }), gm1); g1.castShadow = g1.receiveShadow = true; k1.add(g1);
  const g2 = new THREE.Mesh(gearGeometry(50, { th: 0.25, spokes: 0, seed: 82, scale: PIN.s, slot: { x0: PIN.rp - PIN.off - 0.25, x1: PIN.rp + PIN.off + 0.25, w: 0.46 } }), gm2); g2.castShadow = g2.receiveShadow = true; k2.add(g2);
  const steel = new THREE.MeshStandardMaterial({ color: '#D8DCE0', metalness: 1, roughness: 0.18, emissive: new THREE.Color('#000000') });
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 16), steel); pin.rotation.x = Math.PI / 2; pin.position.set(PIN.rp, 0, 0.75); pin.castShadow = true; k1.add(pin);
  const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10), steel); pinHead.position.set(0, 0.75, 0); pin.add(pinHead);
  // the slot: a radial cut through the front wheel (a dark recess with bevelled bronze lips)
  const slot = new THREE.Object3D(); slot.position.set(PIN.rp, 0, 0); k2.add(slot);
  // arbors
  const arbM = new THREE.MeshStandardMaterial({ color: '#B08A50', metalness: 1, roughness: 0.3 });
  for (const [x, z] of [[0, -0.6], [-PIN.off, 1.5]]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3, 16), arbM); a.rotation.x = Math.PI / 2; a.position.set(x, 0, z); group.add(a); }
  // the Moon pointer on the front wheel, and a dim reference hand on the back wheel's arbor
  const ptrM = bronzeMat(uni, { color: '#E0C080', rough: 0.2 });
  const mp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7.5, 0.1), ptrM); mp.position.set(0, 3.75, 0.35); k2.add(mp);
  const ball = new THREE.Group(); ball.position.set(0, 7.6, 0.45); k2.add(ball);
  const hs = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#E8E8EA', metalness: 1, roughness: 0.12 }));
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#0A0A0A', roughness: 0.4 })); hd.rotation.y = Math.PI;
  ball.add(hs, hd);
  const ref = new THREE.Mesh(new THREE.BoxGeometry(0.1, 7.2, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.42, 0.3), transparent: true, opacity: 0.5 }));
  ref.position.set(0, 3.6, 2.0); const refG = new THREE.Group(); refG.position.set(-PIN.off, 0, 0); refG.add(ref); group.add(refG);
  function update(th, { glow = 0 } = {}) {
    k1.rotation.z = th; k2.rotation.z = pinSlotAngle(th) - 0.0;
    refG.rotation.z = th;
    steel.emissive.setRGB(glow * 0.6, glow * 0.45, glow * 0.25);
  }
  return { group, update, k1, k2, pin, mp, ball, slot };
}
