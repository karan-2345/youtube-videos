// scenes/3d/lib/card.js -- a modern triple-fan graphics card (generic, no brand): a gunmetal shroud with brushed
// silver armour and RGB light lines, three 9-blade fans with ringed tips (alternating spin), an aluminium fin stack
// with copper heat pipes seen through the fans, a black PCB with gold PCIe fingers, a 16-pin power socket, a steel IO
// bracket and a vented backplate. 1 unit = 10 cm: the card is 3.04 x 1.37 x 0.62, centred, fans facing +z.
//   buildCard() -> { group, rotors[3], rgb (material), ringMats[], setRGB(t, k), spin(angle), FAN_X, dieAnchor }
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { brushedTex, canvasTex, roundRectShape, circlePath, mulberry } from './common.js';

export const CARD = { L: 3.04, H: 1.37, T: 0.62, FAN_X: [-1.0, 0.0, 1.0], FAN_Y: 0.0, FAN_R: 0.455, OPEN_R: 0.478 };

const col = (h) => new THREE.Color(h);

export function cardMaterials() {
  const br = brushedTex(5);
  br.repeat.set(3, 3);
  return {
    gun: new THREE.MeshPhysicalMaterial({ color: col('#3B4049'), metalness: 0.9, roughness: 0.34, roughnessMap: br, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
    silver: new THREE.MeshPhysicalMaterial({ color: col('#B7BEC8'), metalness: 1.0, roughness: 0.26, roughnessMap: br, clearcoat: 0.3 }),
    dark: new THREE.MeshPhysicalMaterial({ color: col('#0D0F13'), metalness: 0.3, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    blade: new THREE.MeshPhysicalMaterial({ color: col('#0C0D11'), metalness: 0.1, roughness: 0.3, clearcoat: 1.0, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
    fin: new THREE.MeshStandardMaterial({ color: col('#C9CFD7'), metalness: 1.0, roughness: 0.32 }),
    copper: new THREE.MeshStandardMaterial({ color: col('#D98B57'), metalness: 1.0, roughness: 0.22 }),
    pcb: new THREE.MeshStandardMaterial({ color: col('#101413'), metalness: 0.2, roughness: 0.55 }),
    gold: new THREE.MeshStandardMaterial({ color: col('#E8B95A'), metalness: 1.0, roughness: 0.18 }),
    steel: new THREE.MeshStandardMaterial({ color: col('#AEB4BB'), metalness: 1.0, roughness: 0.35, roughnessMap: br }),
    chrome: new THREE.MeshStandardMaterial({ color: col('#E6EBF0'), metalness: 1.0, roughness: 0.08 }),
    rgb: new THREE.MeshBasicMaterial({ color: col('#40E0FF'), toneMapped: false }),
  };
}

/** One fan blade as a curved, swept, twisted surface (double-sided). */
function bladeGeometry(r0 = 0.125, r1 = 0.445, nU = 14, nV = 8) {
  const pos = [], idx = [];
  for (let i = 0; i <= nU; i++) {
    const u = i / nU, r = r0 + (r1 - r0) * u;
    const w = 0.40 + 0.22 * u;                       // angular width grows to the tip (9 x 0.62 < 2 pi: no overlap)
    const sweep = 0.42 * Math.pow(u, 1.4);            // forward-swept
    for (let j = 0; j <= nV; j++) {
      const v = j / nV;
      const a = sweep + (v - 0.5) * w;
      const z = (v - 0.5) * (0.085 - 0.03 * u) + 0.012 * Math.sin(v * Math.PI);   // pitch (twist) + camber
      pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
    }
  }
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) {
    const a = i * (nV + 1) + j, b = a + nV + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function hubCapTex() {
  return canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    const gr = g.createRadialGradient(c, c, 4, c, c, c);
    gr.addColorStop(0, '#2A2E36'); gr.addColorStop(0.55, '#14161B'); gr.addColorStop(1, '#0A0B0E');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let r = 20; r < c; r += 9) { g.lineWidth = 1.2; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(160,240,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.62, 0, Math.PI * 2); g.stroke();
  });
}

function pcbTex() {
  const r = mulberry(9);
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#0C100F'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,90,80,0.55)'; g.lineWidth = 1.2;
    for (let i = 0; i < 260; i++) {
      let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { if (r() < 0.5) x += (r() - 0.5) * 160; else y += (r() - 0.5) * 80; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 400; i++) {                    // SMD parts
      const x = r() * w, y = r() * h, s = 2 + r() * 6;
      g.fillStyle = r() < 0.5 ? '#3A3226' : '#1C1E22'; g.fillRect(x, y, s * 1.6, s);
      g.fillStyle = '#C9C2B0'; g.fillRect(x, y, 1.2, s); g.fillRect(x + s * 1.6 - 1.2, y, 1.2, s);
    }
  });
}

function bracketTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#B8BEC5'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0A0A0C';
    const ports = [[60, 0.16], [60, 0.31], [60, 0.46], [52, 0.6]];
    for (const [pw, y] of ports) { g.fillRect(w / 2 - pw, h * y, pw * 2, 40); }
    // hex vents
    for (let y = 0.68 * h; y < 0.95 * h; y += 18) for (let x = 30 + ((y / 18) % 2) * 10; x < w - 30; x += 20) {
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); } g.fill();
    }
  });
}

export function buildCard(M = cardMaterials()) {
  const { L, H, T, FAN_X, FAN_Y, OPEN_R } = CARD;
  const group = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const zF = T / 2;                                        // the front face

  // ---- front shroud: rounded plate with three fan openings
  const plate = roundRectShape(-L / 2, -H / 2, L / 2, H / 2, 0.09);
  for (const x of FAN_X) plate.holes.push(circlePath(x, FAN_Y, OPEN_R, 96));
  const shroudG = new THREE.ExtrudeGeometry(plate, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 3, curveSegments: 48 });
  add(shroudG, M.gun, 0, 0, zF - 0.06);
  // armour: silver chamfered bands top and bottom, with notches between the fans
  const band = (y0, y1, notch) => {
    const s = new THREE.Shape();
    const xs = [-L / 2 + 0.06, L / 2 - 0.06];
    s.moveTo(xs[0], y0); s.lineTo(xs[1], y0); s.lineTo(xs[1] - 0.05, y1); s.lineTo(0.5 + notch, y1); s.lineTo(0.5, y1 + (y1 > y0 ? -0.04 : 0.04));
    s.lineTo(-0.5, y1 + (y1 > y0 ? -0.04 : 0.04)); s.lineTo(-0.5 - notch, y1); s.lineTo(xs[0] + 0.05, y1); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  };
  add(band(H / 2 - 0.015, H / 2 - 0.1, 0.08), M.silver, 0, 0, zF - 0.005);
  add(band(-H / 2 + 0.015, -H / 2 + 0.1, 0.08), M.silver, 0, 0, zF - 0.005);
  // X ribs between the fans (dark, glossy) with an RGB seam
  for (const xm of [-0.5, 0.5]) {
    const s = new THREE.Shape();
    s.moveTo(xm - 0.03, -0.5); s.lineTo(xm + 0.03, -0.5); s.lineTo(xm + 0.012, 0.5); s.lineTo(xm - 0.012, 0.5); s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }), M.dark, 0, 0, zF - 0.01);
  }
  // brushed silver rings round each fan opening (bevelled annulus), and a dark glossy inner lip
  for (const x of FAN_X) {
    const ring = new THREE.Shape(); ring.absarc(0, 0, OPEN_R + 0.055, 0, Math.PI * 2, false);
    ring.holes.push(circlePath(0, 0, OPEN_R + 0.004, 96));
    const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 3, curveSegments: 96 });
    add(rg, M.silver, x, FAN_Y, zF - 0.012);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(OPEN_R + 0.003, 0.009, 8, 128), M.dark); lip.position.set(x, FAN_Y, zF + 0.012); group.add(lip);
  }
  // angled facet plates in the corners between the fans
  for (const xm of [-0.5, 0.5]) for (const sy of [-1, 1]) {
    const s2 = new THREE.Shape();
    s2.moveTo(xm - 0.2, sy * 0.6); s2.lineTo(xm + 0.2, sy * 0.6); s2.lineTo(xm + 0.05, sy * 0.36); s2.lineTo(xm - 0.05, sy * 0.36); s2.closePath();
    const fg = new THREE.ExtrudeGeometry(s2, { depth: 0.015, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
    add(fg, M.dark, 0, 0, zF - 0.008);
  }
  // RGB light lines along the bands
  const rgbLine = (y) => add(new THREE.BoxGeometry(L - 0.5, 0.012, 0.012), M.rgb, 0, y, zF + 0.022);
  rgbLine(H / 2 - 0.115); rgbLine(-H / 2 + 0.115);

  // ---- side walls (top closed, bottom open slats), end cap
  const sideT = T - 0.08;
  add(new RoundedBoxGeometry(L, 0.05, sideT, 2, 0.02), M.gun, 0, H / 2 - 0.025, -0.02);
  for (let k = 0; k < 9; k++) add(new THREE.BoxGeometry(L - 0.1, 0.012, 0.035), M.dark, 0, -H / 2 + 0.01, zF - 0.1 - k * 0.055);
  add(new RoundedBoxGeometry(0.06, H, sideT, 2, 0.02), M.gun, L / 2 - 0.03, 0, -0.02);
  // the top edge: a glowing light bar (logo-less) and the power socket
  const bar = add(new THREE.BoxGeometry(1.1, 0.01, 0.22), M.rgb, -0.35, H / 2 + 0.002, 0.0);
  bar.castShadow = false;
  const sock = add(new RoundedBoxGeometry(0.22, 0.07, 0.1, 2, 0.01), M.dark, 0.75, H / 2 + 0.02, -0.02);
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.018, 0.01, 0.018), M.gold, 0.66 + i * 0.035, H / 2 + 0.056, -0.02);

  // ---- fin stack (instanced) and heat pipes, seen through the fans
  const nF = 120;
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, H - 0.12, 0.34), M.fin, nF);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < nF; i++) { m4.makeTranslation(-L / 2 + 0.12 + i * (L - 0.24) / (nF - 1), 0, -0.02); fins.setMatrixAt(i, m4); }
  fins.castShadow = true; fins.receiveShadow = true; group.add(fins);
  for (let k = 0; k < 6; k++) {
    const y = -0.42 + k * 0.17, z = 0.02 - (k % 2) * 0.12;
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.3, y, z), new THREE.Vector3(0.9, y, z), new THREE.Vector3(1.25, y + 0.05, z), new THREE.Vector3(1.32, H / 2 - 0.12, z)]);
    add(new THREE.TubeGeometry(path, 40, 0.028, 12), M.copper);
  }
  // a dark baffle behind the fins (so nothing behind shows through)
  add(new THREE.BoxGeometry(L - 0.1, H - 0.1, 0.02), M.dark, 0, 0, -0.21);

  // ---- PCB with gold fingers, backplate, IO bracket
  const pcbM = M.pcb.clone(); pcbM.map = pcbTex();
  add(new THREE.BoxGeometry(L - 0.2, H - 0.02, 0.03), pcbM, -0.05, -0.02, -0.235);
  add(new THREE.BoxGeometry(1.05, 0.1, 0.03), pcbM, -0.82, -H / 2 - 0.04, -0.235);
  for (let i = 0; i < 40; i++) { if (i === 8) continue; add(new THREE.BoxGeometry(0.018, 0.075, 0.033), M.gold, -1.32 + i * 0.025, -H / 2 - 0.05, -0.235); }
  const back = add(new RoundedBoxGeometry(L, H, 0.03, 2, 0.012), M.gun, 0, 0, -0.27);
  back.material = M.gun;
  const brM = M.steel.clone(); brM.map = bracketTex();
  add(new THREE.BoxGeometry(0.02, H + 0.12, T + 0.02), brM, -L / 2 - 0.02, 0.04, -0.02);

  // ---- fans
  const rotors = [], ringMats = [];
  const bladeG = bladeGeometry();
  const capTex = hubCapTex();
  FAN_X.forEach((x, f) => {
    const fan = new THREE.Group(); fan.position.set(x, FAN_Y, zF - 0.09); group.add(fan);
    // the shroud opening's inner wall (a short dark tube) and the RGB ring just inside it
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(OPEN_R, OPEN_R, 0.07, 96, 1, true), M.dark);
    tube.rotation.x = Math.PI / 2; tube.position.z = 0.02; fan.add(tube);
    const rm = M.rgb.clone(); ringMats.push(rm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(OPEN_R - 0.008, 0.007, 8, 128), rm); ring.position.z = 0.055; fan.add(ring);
    const rotor = new THREE.Group(); fan.add(rotor); rotors.push(rotor);
    const dir = f === 1 ? -1 : 1;
    for (let b = 0; b < 9; b++) {
      const m = new THREE.Mesh(bladeG, M.blade); m.rotation.z = b / 9 * Math.PI * 2; if (dir < 0) m.scale.x = -1;
      m.castShadow = false; m.receiveShadow = false; rotor.add(m);
    }
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.447, 0.01, 8, 96), M.blade); rotor.add(tip);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.13, 0.07, 48), M.dark); hub.rotation.x = Math.PI / 2; rotor.add(hub);
    const capM = M.dark.clone(); capM.map = capTex;
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.122, 48), capM); cap.position.z = 0.036; rotor.add(cap);
    const chromeRing = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.006, 8, 64), M.chrome); chromeRing.position.z = 0.035; rotor.add(chromeRing);
    rotor.userData.dir = dir;
    // motor struts behind the rotor
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.012), M.dark); s.rotation.z = k * Math.PI / 4 + 0.3; s.position.z = -0.05; s.position.x = 0; fan.add(s); s.geometry.translate(0.22, 0, 0); }
  });

  function spin(angle) { for (const r of rotors) r.rotation.z = angle * r.userData.dir; }
  /** RGB colour cycle: t in seconds, k = brightness. Cool cyan -> green -> violet, moving along the card. */
  function setRGB(t, k = 1, override = null) {
    const c = override ? new THREE.Color(override) : new THREE.Color().setHSL(((0.47 + 0.08 * Math.sin(t * 0.9)) % 1 + 1) % 1, 0.95, 0.55);
    M.rgb.color.copy(c).multiplyScalar(2.2 * k);
    ringMats.forEach((m, i) => { const ci = override ? new THREE.Color(override) : new THREE.Color().setHSL(((0.40 + 0.12 * Math.sin(t * 0.9 + i * 0.9)) % 1 + 1) % 1, 0.95, 0.55); m.color.copy(ci).multiplyScalar(2.6 * k); });
  }
  setRGB(0, 1);
  return { group, rotors, rgb: M.rgb, ringMats, spin, setRGB, M };
}
