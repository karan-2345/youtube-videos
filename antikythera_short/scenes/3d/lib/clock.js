// scenes/3d/lib/clock.js -- a 14th-century style astronomical clock in a stone tower (metres).
//   buildClock() -> { group, update(t, years) }
// A painted dial 3.2 m across set in a carved Gothic frame: an outer ring of 24 gilt Roman hours, a sky-blue upper
// field and dusk-red / night-black lower fields with gilt stars, an eccentric gilt zodiac ring with the twelve signs,
// a gilt sun on its hand and a half-silvered moon sphere on another. Warm evening light rakes across the stone.
import * as THREE from 'three';
import { stoneMaterial } from './rooms.js';
import { bronzeMat } from './bronze.js';
import { gearGeometry } from './machine.js';

const TAU = Math.PI * 2;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const SIGNS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

function dialTexture() {
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'); const C = N / 2, R = N / 2;
  // fields: blue sky above the horizon arc, red dusk band, black night below
  x.fillStyle = '#0E0C0A'; x.fillRect(0, 0, N, N);
  x.save(); x.beginPath(); x.arc(C, C, R * 0.8, 0, TAU); x.clip();
  x.fillStyle = '#1D3F8C'; x.fillRect(0, 0, N, N);
  x.fillStyle = '#7A2A1C'; x.beginPath(); x.arc(C, C + R * 1.05, R * 1.25, 0, TAU); x.fill();
  x.fillStyle = '#121014'; x.beginPath(); x.arc(C, C + R * 1.25, R * 1.25, 0, TAU); x.fill();
  // gilt stars on the blue
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.fillStyle = '#E8C060';
  for (let i = 0; i < 160; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * R * 0.78; const px = C + Math.cos(a) * r, py = C + Math.sin(a) * r; if (py > C + R * 0.1) continue; x.beginPath(); x.arc(px, py, 3 + rnd() * 6, 0, TAU); x.fill(); }
  // gilt hour lines across the fields
  x.strokeStyle = 'rgba(232,192,96,0.8)'; x.lineWidth = 5;
  for (let k = 0; k < 12; k++) { x.beginPath(); x.ellipse(C, C - R * 0.1, R * 0.8 * Math.abs(Math.cos(k * TAU / 24)) + 1, R * 0.7, 0, 0, TAU); x.stroke(); }
  x.restore();
  // the hour ring: black with gilt Roman numerals (24 hours)
  x.lineWidth = 14; x.strokeStyle = '#D9AE52';
  for (const rr of [R * 0.8, R * 0.985]) { x.beginPath(); x.arc(C, C, rr, 0, TAU); x.stroke(); }
  x.fillStyle = '#E2B85C'; x.font = 'bold 74px FreeSerif, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let h = 0; h < 24; h++) {
    const a = -Math.PI / 2 + (h / 24) * TAU;
    x.save(); x.translate(C + Math.cos(a) * R * 0.893, C + Math.sin(a) * R * 0.893); x.rotate(a + Math.PI / 2);
    x.fillText(ROMAN[h % 12], 0, 0); x.restore();
    x.save(); x.translate(C, C); x.rotate(a + TAU / 48); x.fillRect(R * 0.8, -4, R * 0.19, 8); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function zodiacTexture() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'); const C = N / 2;
  x.clearRect(0, 0, N, N);
  x.fillStyle = '#C9A04C';
  x.beginPath(); x.arc(C, C, C * 0.98, 0, TAU); x.arc(C, C, C * 0.78, 0, TAU, true); x.fill();
  x.fillStyle = '#3A2A10'; x.font = '90px "DejaVu Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let k = 0; k < 12; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / 12) * TAU;
    x.save(); x.translate(C + Math.cos(a) * C * 0.88, C + Math.sin(a) * C * 0.88); x.rotate(a + Math.PI / 2); x.fillText(SIGNS[k], 0, 0); x.restore();
    const b = -Math.PI / 2 + (k / 12) * TAU; x.save(); x.translate(C, C); x.rotate(b); x.fillRect(C * 0.78, -4, C * 0.2, 8); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildClock(uni) {
  const group = new THREE.Group();
  const stone = stoneMaterial('#5A4E40', 1.7);
  // the tower face
  const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 22, 1), stone); wall.position.set(0, 3, -0.6); wall.receiveShadow = true; wall.castShadow = true; group.add(wall);
  // a carved Gothic frame: square surround, pointed arch above, pillars, a ledge below
  const frameM = stoneMaterial('#6E6250', 0.9);
  const addBox = (w, h, d, x, y, z, m = frameM) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; group.add(b); return b; };
  addBox(4.2, 0.35, 0.5, 0, 2.05, 0.05); addBox(4.2, 0.35, 0.5, 0, -2.05, 0.05);
  addBox(0.35, 4.45, 0.5, -1.92, 0, 0.05); addBox(0.35, 4.45, 0.5, 1.92, 0, 0.05);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 5.6, 16), frameM); p.position.set(s * 2.35, 0.4, 0.2); p.castShadow = true; group.add(p);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 4), frameM); cap.position.set(s * 2.35, 3.65, 0.2); group.add(cap);
  }
  const arch = new THREE.Shape(); arch.moveTo(-2.1, 0); arch.quadraticCurveTo(-2.1, 2.2, 0, 3.1); arch.quadraticCurveTo(2.1, 2.2, 2.1, 0); arch.lineTo(1.8, 0); arch.quadraticCurveTo(1.8, 1.9, 0, 2.7); arch.quadraticCurveTo(-1.8, 1.9, -1.8, 0); arch.closePath();
  const archM = new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 0.4, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), frameM);
  archM.position.set(0, 2.2, -0.15); archM.castShadow = true; group.add(archM);
  addBox(4.8, 0.25, 0.8, 0, -2.4, 0.2);
  // the dial
  const dial = new THREE.Mesh(new THREE.CircleGeometry(1.6, 128), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.45, metalness: 0.25 }));
  dial.position.z = 0.1; dial.receiveShadow = true; group.add(dial);
  const goldM = new THREE.MeshPhysicalMaterial({ color: '#C9963E', metalness: 1, roughness: 0.32 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.06, 10, 160), goldM); rim.position.z = 0.12; group.add(rim);
  // eccentric zodiac ring (turns once a year, on top of the dial)
  const zod = new THREE.Group(); zod.position.set(0, 0.35, 0.16); group.add(zod);
  const zr = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshStandardMaterial({ map: zodiacTexture(), transparent: true, alphaTest: 0.5, roughness: 0.3, metalness: 0.7 }));
  zr.castShadow = true; zod.add(zr);
  // the sun hand: a gilt pointer with a sun disc; the moon hand with a half-silvered sphere
  const hand = (len, w, z) => { const s = new THREE.Shape(); s.moveTo(-w, -0.3); s.lineTo(w, -0.3); s.lineTo(w * 0.4, len); s.lineTo(0, len + 0.18); s.lineTo(-w * 0.4, len); s.closePath();
    const g = new THREE.Group(); g.position.z = z; group.add(g); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), goldM); m.castShadow = true; g.add(m); return g; };
  const sunH = hand(1.5, 0.07, 0.22);
  const sunD = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 32), goldM); sunD.rotation.x = Math.PI / 2; sunD.position.set(0, 1.05, 0.05); sunH.add(sunD);
  for (let k = 0; k < 16; k++) { const ray = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 4), goldM); ray.position.set(0, 1.05, 0.05); ray.rotation.z = (k / 16) * TAU; ray.translateY(0.22); sunH.add(ray); }
  const moonH = hand(1.2, 0.05, 0.28);
  const moonB = new THREE.Group(); moonB.position.set(0, 0.75, 0.12); moonH.add(moonB);
  const half = (m) => new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 12, 0, Math.PI), m);
  const ms = half(new THREE.MeshPhysicalMaterial({ color: '#E8E8E8', metalness: 1, roughness: 0.15 })), md = half(new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4 })); md.rotation.y = Math.PI; moonB.add(ms, md);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 12), goldM); hub.position.z = 0.3; group.add(hub);
  // a gear train visible through a grille under the dial (bronze/iron wheels turning)
  const gearM = bronzeMat(uni, { color: '#8A7A6A', rough: 0.45 });
  const gears = [];
  for (const [n, x, y, sp] of [[96, -0.7, -3.1, 1], [40, 0.08, -3.1, -96 / 40], [64, 0.68, -3.1, 96 / 64]]) {
    const g = new THREE.Mesh(gearGeometry(n, { th: 0.3, spokes: n > 50 ? 6 : 4, seed: n, scale: 0.2 }), gearM);
    g.position.set(x, y, 0.05); g.castShadow = true; group.add(g); gears.push({ g, sp });
  }
  addBox(3.4, 1.4, 0.2, 0, -3.15, -0.12, stone);
  // light: a low warm evening sun raking from the left, a cool sky fill
  const sun = new THREE.DirectionalLight(new THREE.Color('#FFC890'), 1.9); sun.position.set(-8, 6, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); for (const k of ['left', 'bottom']) sun.shadow.camera[k] = -7; for (const k of ['right', 'top']) sun.shadow.camera[k] = 7; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const sky = new THREE.HemisphereLight(new THREE.Color('#8FB0E0'), new THREE.Color('#4A3A2A'), 0.45);
  group.add(sun, sun.target, sky);
  function update(t, days) {
    sunH.rotation.z = -(days % 1) * TAU - 0.6;
    moonH.rotation.z = -((days * (1 - 1 / 29.53)) % 1) * TAU + 1.4;
    moonB.rotation.y = (days / 29.53) * TAU;
    zod.rotation.z = -((days / 365.25) % 1) * TAU - 0.3;
    for (const G of gears) G.g.rotation.z = G.sp * days * 0.6;
  }
  return { group, update, dial };
}
