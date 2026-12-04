// scenes/3d/lib/rooms.js -- the small sets (each below the sea of the main world, near the origin):
//   buildDesk()   1925: a dark desk under a green banker's lamp; the court's finding and a gavel; the tank's blueprint
//                 (Prussian blue), a fountain pen that signs it, a stamp, and the drawing rising off the paper.
//   buildPour()   a warehouse corner: syrup pouring from a valve in a thick rope that coils into a barrel.
import * as THREE from 'three';
import { patch } from './common.js';

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'); draw(c, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, cv, c };
}

export function buildDesk() {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#3A2214', roughness: 0.35 });
  patch(wood, { vHead: 'varying vec3 vOw;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOw = position;' }, fHead: 'varying vec3 vOw;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float g = fbm(vec2(vOw.x * 1.2, vOw.z * 14.) + fbm(vOw.xz * 3.) * 2.);
      diffuseColor.rgb *= 0.55 + 0.75 * g; diffuseColor.rgb *= 0.9 + 0.2 * vnoise(vOw.xz * vec2(2., 60.));` } });
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.3), wood); top.position.y = 0.76; top.receiveShadow = true; group.add(top);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 1.2), wood); apron.position.y = 0.64; group.add(apron);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#1A120C', roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), new THREE.MeshStandardMaterial({ color: '#2A2420', roughness: 0.9 })); wall.position.set(0, 2.5, -1.6); wall.receiveShadow = true; group.add(wall);
  // the lamp
  const brass = new THREE.MeshStandardMaterial({ color: '#B08A3A', roughness: 0.3, metalness: 1 });
  const shadeM = new THREE.MeshPhysicalMaterial({ color: '#0E4A2A', roughness: 0.15, clearcoat: 1, emissive: '#0A3A1A', emissiveIntensity: 0.4, side: THREE.DoubleSide });
  const lamp = new THREE.Group();
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 24), brass); lb.position.y = 0.015; lamp.add(lb);
  const ls = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8), brass); ls.position.y = 0.2; lamp.add(ls);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.28, 24, 1, true, 0, Math.PI), shadeM); sh.rotation.z = Math.PI / 2; sh.rotation.x = Math.PI / 2; sh.position.set(0.0, 0.42, 0.05); sh.scale.set(1, 1, 0.75); lamp.add(sh);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshStandardMaterial({ emissive: '#FFD8A0', emissiveIntensity: 6 })); bulb.position.set(0, 0.4, 0.05); lamp.add(bulb);
  lamp.position.set(-0.85, 0.79, -0.35); group.add(lamp);
  const lampLight = new THREE.SpotLight('#FFD3A0', 1.7, 4, 0.9, 0.7, 1.6); lampLight.position.set(-0.85, 1.17, -0.3); lampLight.target.position.set(-0.2, 0.76, 0.2);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0005; group.add(lampLight, lampLight.target);
  // the court's finding (typed)
  const doc = canvasTex(1024, 1400, (c, w, h) => {
    c.fillStyle = '#EDE4CF'; c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, 900); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,60,20,0.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1C1A18'; c.textAlign = 'center';
    c.font = 'bold 46px "Courier New", monospace'; c.fillText('COMMONWEALTH OF MASSACHUSETTS', w / 2, 130);
    c.font = '36px "Courier New", monospace'; c.fillText('SUPERIOR COURT  -  SUFFOLK COUNTY', w / 2, 190);
    c.fillText('1925', w / 2, 250);
    c.font = 'bold 40px "Courier New", monospace'; c.fillText('THE MOLASSES TANK CASES', w / 2, 360);
    c.textAlign = 'left'; c.font = '32px "Courier New", monospace';
    const L = ['The tank was not fit to hold', 'the load put in it. Its walls', 'were too thin and it was never', 'properly tested.', '', 'The owner is found RESPONSIBLE', 'and must pay the damages of', 'those who were killed and hurt.'];
    L.forEach((t, i) => c.fillText(t, 120, 480 + i * 56));
    c.globalAlpha = 0.5; c.fillRect(120, 940, 420, 3); c.globalAlpha = 1;
    c.font = 'italic 30px Georgia, serif'; c.fillText('Auditor, Superior Court', 120, 990);
  });
  const docM = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.575), new THREE.MeshStandardMaterial({ map: doc.tex, roughness: 0.8 }));
  docM.rotation.x = -Math.PI / 2; docM.rotation.z = 0.12; docM.position.set(-0.52, 0.792, 0.12); docM.receiveShadow = true; group.add(docM);
  // the gavel and its block
  const gav = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 20), wood); head.rotation.z = Math.PI / 2; gav.add(head);
  for (const s of [-1, 1]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.012, 20), brass); band.rotation.z = Math.PI / 2; band.position.x = s * 0.045; gav.add(band); }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.26, 10), wood); handle.position.set(0, 0, 0.14); handle.rotation.x = Math.PI / 2; gav.add(handle);
  gav.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(gav);
  const block = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.035, 28), wood); block.position.set(-0.08, 0.796, 0.26); block.castShadow = true; group.add(block);
  // the blueprint (Prussian blue, white lines): the tank in elevation and plan, a title block, a signature line
  const BP = canvasTex(2048, 1400, () => {});
  const bpM = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.68), new THREE.MeshStandardMaterial({ map: BP.tex, roughness: 0.85 }));
  bpM.rotation.x = -Math.PI / 2; bpM.rotation.z = -0.05; bpM.position.set(0.48, 0.792, 0.08); bpM.receiveShadow = true; group.add(bpM);
  function drawBlueprint(sign, stamp) {
    const c = BP.c, w = 2048, h = 1400;
    c.fillStyle = '#123A6E'; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.08; for (let k = 0; k < 300; k++) { c.fillStyle = k % 2 ? '#fff' : '#000'; c.fillRect((k * 397) % w, (k * 211) % h, 60, 2); } c.globalAlpha = 1;
    c.strokeStyle = '#E6F0FF'; c.fillStyle = '#E6F0FF'; c.lineWidth = 3;
    c.strokeRect(40, 40, w - 80, h - 80);
    // elevation
    const x0 = 180, y0 = 1080, W = 900, H = 520;
    c.lineWidth = 4; c.strokeRect(x0, y0 - H, W, H);
    c.beginPath(); c.moveTo(x0 - 20, y0 - H); c.lineTo(x0 + W / 2, y0 - H - 70); c.lineTo(x0 + W + 20, y0 - H); c.stroke();
    c.lineWidth = 1.5; for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(x0, y0 - H * k / 6); c.lineTo(x0 + W, y0 - H * k / 6); c.stroke(); }
    for (let k = 1; k < 8; k++) { c.beginPath(); c.moveTo(x0 + W * k / 8, y0); c.lineTo(x0 + W * k / 8, y0 - H); c.stroke(); }
    c.font = '34px "Courier New", monospace'; c.textAlign = 'center';
    c.fillText('90 FT', x0 + W / 2, y0 + 60); c.save(); c.translate(x0 - 60, y0 - H / 2); c.rotate(-Math.PI / 2); c.fillText('50 FT', 0, 0); c.restore();
    c.beginPath(); c.moveTo(x0, y0 + 25); c.lineTo(x0 + W, y0 + 25); c.stroke();
    // plan
    c.beginPath(); c.arc(1480, 520, 260, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 1.2; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; c.beginPath(); c.moveTo(1480 + Math.cos(a) * 240, 520 + Math.sin(a) * 240); c.lineTo(1480 + Math.cos(a) * 260, 520 + Math.sin(a) * 260); c.stroke(); }
    c.fillText('PLAN', 1480, 840);
    c.font = 'bold 44px "Courier New", monospace'; c.fillText('MOLASSES STORAGE TANK', 1480, 940);
    c.font = '30px "Courier New", monospace'; c.fillText('STEEL PLATE - RIVETED - 2,500,000 GAL', 1480, 990);
    // title block with the signature line
    c.lineWidth = 3; c.strokeRect(1140, 1040, 860, 300);
    c.textAlign = 'left'; c.font = '28px "Courier New", monospace';
    c.fillText('CALCULATIONS CHECKED AND APPROVED', 1170, 1090);
    c.fillText('ENGINEER:', 1170, 1250);
    c.beginPath(); c.moveTo(1340, 1255); c.lineTo(1960, 1255); c.stroke();
    // the signature (drawn progressively, 0..1)
    if (sign > 0) {
      c.strokeStyle = '#0A0A14'; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      const N = 220, n = Math.floor(N * sign);
      for (let k = 0; k <= n; k++) {
        const u = k / N;
        const x = 1360 + u * 560 + 26 * Math.sin(u * 48) * (1 - u * 0.3);
        const y = 1225 - 38 * Math.sin(u * 23) * Math.cos(u * 7) - 10 * Math.sin(u * 61) + (u > 0.82 ? (u - 0.82) * 120 : 0);
        k ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke(); c.strokeStyle = '#E6F0FF';
    }
    if (stamp > 0) {
      c.save(); c.globalAlpha = Math.min(1, stamp) * 0.85; c.translate(1720, 1150); c.rotate(-0.18);
      c.strokeStyle = '#C8302A'; c.fillStyle = '#C8302A'; c.lineWidth = 8;
      c.beginPath(); c.arc(0, 0, 105, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(0, 0, 88, 0, Math.PI * 2); c.stroke();
      c.textAlign = 'center'; c.font = 'bold 30px "Courier New", monospace'; c.fillText('REGISTERED', 0, -18); c.fillText('ENGINEER', 0, 20); c.font = 'bold 22px "Courier New", monospace'; c.fillText('APPROVED', 0, 56);
      c.restore();
    }
    BP.tex.needsUpdate = true;
  }
  drawBlueprint(0, 0);
  // the pen
  const pen = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0065, 0.13, 16), new THREE.MeshPhysicalMaterial({ color: '#0C0C0E', roughness: 0.12, clearcoat: 1 })); barrel.position.y = 0.075; pen.add(barrel);
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.025, 12), brass); nib.rotation.x = Math.PI; nib.position.y = 0.0; pen.add(nib);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16), brass); ring.position.y = 0.02; pen.add(ring);
  pen.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(pen);
  // the stamp
  const stampG = new THREE.Group();
  const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), new THREE.MeshStandardMaterial({ color: '#3A1A14', roughness: 0.6 })); stampG.add(sb);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), wood); sk.position.y = 0.07; sk.scale.y = 1.3; stampG.add(sk);
  const sn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 12), wood); sn.position.y = 0.035; stampG.add(sn);
  stampG.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(stampG);
  // the drawing rising off the paper: a glowing wireframe tank
  const wire = new THREE.Group();
  {
    const m = new THREE.LineBasicMaterial({ color: '#BFE0FF', transparent: true, opacity: 1 });
    const pts = [];
    const r = 0.13, h = 0.145;
    for (let k = 0; k <= 6; k++) { for (let a = 0; a < 48; a++) { const a0 = a / 48 * Math.PI * 2, a1 = (a + 1) / 48 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a0) * r, h * k / 6, Math.sin(a0) * r), new THREE.Vector3(Math.cos(a1) * r, h * k / 6, Math.sin(a1) * r)); } }
    for (let a = 0; a < 24; a++) { const a0 = a / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a0) * r, 0, Math.sin(a0) * r), new THREE.Vector3(Math.cos(a0) * r, h, Math.sin(a0) * r)); pts.push(new THREE.Vector3(Math.cos(a0) * r, h, Math.sin(a0) * r), new THREE.Vector3(0, h + 0.02, 0)); }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const ls = new THREE.LineSegments(g, m); wire.add(ls);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#4A90FF', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = h / 2; wire.add(glow);
    wire.userData.mats = [m, glow.material];
  }
  wire.position.set(0.32, 0.795, 0.12);
  group.add(wire);
  let lastSign = -1, lastStamp = -1;
  /** o: { gavel (0..1 strike phase), sign (0..1), stamp (0..1 press), rise (0..1) } */
  function set(o, t) {
    // the gavel: raised, then struck
    const st = o.gavel ?? 0;
    const lift = st < 0.6 ? Math.sin(st / 0.6 * Math.PI / 2) : Math.max(0, 1 - (st - 0.6) / 0.08) ;
    const bounce = st > 0.68 ? Math.exp(-(st - 0.68) * 30) * 0.15 : 0;
    gav.position.set(-0.08, 0.84 + 0.12 * lift + bounce * 0.2, 0.4);
    gav.rotation.set(-0.9 * lift - bounce, 0.3, 0);
    // the pen follows the signature
    const sg = o.sign ?? 0;
    if (sg !== lastSign || (o.stamp ?? 0) !== lastStamp) { drawBlueprint(sg, o.stamp ?? 0); lastSign = sg; lastStamp = o.stamp ?? 0; }
    const u = Math.min(1, sg), N = 220, k = Math.floor(N * u) / N;
    const px = 1360 + k * 560 + 26 * Math.sin(k * 48) * (1 - k * 0.3), py = 1225 - 38 * Math.sin(k * 23) * Math.cos(k * 7) - 10 * Math.sin(k * 61) + (k > 0.82 ? (k - 0.82) * 120 : 0);
    const loc = new THREE.Vector3((px / 2048 - 0.5) * 1.0, -(py / 1400 - 0.5) * 0.68, 0.0);
    bpM.updateMatrixWorld(); const wpt = bpM.localToWorld(loc.clone());
    const away = sg <= 0 ? 1 : sg >= 1 ? Math.min(1, (sg - 1) * 3) : 0;
    pen.position.copy(wpt).add(new THREE.Vector3(0.0 + away * 0.15, 0.002 + away * 0.06, away * 0.1));
    pen.position.sub(group.position);
    pen.rotation.set(0.5, 0, -0.35);
    // the stamp: down at 1
    const sp = o.stamp ?? 0;
    const down = sp <= 0 ? 0 : sp < 1 ? Math.sin(sp * Math.PI / 2) : Math.max(0, 1 - (sp - 1) * 4);
    stampG.position.set(0.82, 0.8 + 0.12 * (1 - down) + (sp <= 0 ? 0.3 : 0), 0.3);
    stampG.visible = sp > 0 && sp < 1.3;
    const rise = o.rise ?? 0;
    wire.visible = rise > 0.001;
    wire.scale.set(1, Math.max(0.001, rise), 1); wire.position.y = 0.795 + 0.02 * rise;
    wire.rotation.y = rise * 0.6;
    wire.userData.mats[0].opacity = Math.min(1, rise * 2);
  }
  return { group, set, lamp: lampLight, bp: bpM, doc: docM, gavel: gav, block };
}

export function buildPour() {
  const group = new THREE.Group();
  const syr = new THREE.MeshPhysicalMaterial({ color: '#1A0703', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#6A2404', emissiveIntensity: 0.0,
    transmission: 0, ior: 1.49, specularIntensity: 1 });
  const U = { uT: { value: 0 } };
  patch(syr, {
    uniforms: U,
    vHead: 'uniform float uT; varying vec3 vPo; varying vec3 vNo;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vPo = position; vNo = normal;' },
    fHead: 'uniform float uT; varying vec3 vPo; varying vec3 vNo;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        // amber where the light comes through the thin edges of the rope
        vec3 V = normalize(vViewPosition);
        float rim = pow(1. - abs(dot(normalize(normal), V)), 2.5);
        totalEmissiveRadiance += vec3(0.85, 0.32, 0.05) * rim * 0.9;` },
  });
  // the room
  const brick = new THREE.MeshStandardMaterial({ color: '#4A2A1E', roughness: 0.9 });
  patch(brick, { vHead: 'varying vec3 vBw;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vBw = (modelMatrix * vec4(transformed, 1.)).xyz;' }, fHead: 'varying vec3 vBw;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vec2(vBw.x + vBw.z, vBw.y); vec2 sz = vec2(0.205, 0.068); float row = floor(p.y / sz.y); p.x += mod(row, 2.) * 0.1;
      vec2 f = fract(p / sz) - 0.5; vec2 e = (0.5 - abs(f)) * sz; float h = fract(sin(dot(floor(p / sz), vec2(12.9, 78.2))) * 43758.5);
      diffuseColor.rgb *= mix(0.35, 0.7 + 0.5 * h, smoothstep(0.004, 0.008, min(e.x, e.y)));` } });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), brick); back.position.set(0, 2.5, -1.2); group.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: '#1C1612', roughness: 0.7 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  // the pipe and valve
  const iron = new THREE.MeshStandardMaterial({ color: '#2A2A2C', roughness: 0.45, metalness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: '#A8823A', roughness: 0.28, metalness: 1 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3, 24), iron); pipe.rotation.z = Math.PI / 2; pipe.position.set(-1.4, 2.25, -0.2); group.add(pipe);
  const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.11, 16, 24, Math.PI / 2), iron); elbow.position.set(0.1, 2.05, -0.2); elbow.rotation.z = 0; group.add(elbow);
  const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 24), iron); drop.position.set(0.3, 1.88, -0.2); group.add(drop);
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 24), brass); valve.position.set(0.3, 1.66, -0.2); group.add(valve);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 8, 32), iron); wheel.position.set(0.3, 1.66, 0.0); group.add(wheel);
  for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), iron); sp.rotation.z = k * Math.PI / 4; sp.position.set(0.3, 1.66, 0.0); group.add(sp); }
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.2, 20), brass); spout.position.set(0.3, 1.5, -0.2); group.add(spout);
  // the barrel (open) with syrup inside
  const bg = new THREE.CylinderGeometry(0.34, 0.34, 0.9, 32, 8, true);
  const bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); const k = 1 + 0.14 * (1 - (y / 0.45) ** 2); bp.setX(i, bp.getX(i) * k); bp.setZ(i, bp.getZ(i) * k); }
  bg.computeVertexNormals();
  const staves = new THREE.MeshStandardMaterial({ color: '#5A3A22', roughness: 0.7, side: THREE.DoubleSide });
  patch(staves, { vHead: 'varying vec3 vSo;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vSo = position;' }, fHead: 'varying vec3 vSo;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float a = atan(vSo.z, vSo.x) * 16. / 3.14159; float st = fract(a);
      diffuseColor.rgb *= (0.7 + 0.4 * fract(sin(floor(a) * 17.3) * 431.)) * (smoothstep(0., 0.06, st) * 0.5 + 0.5) * (0.85 + 0.3 * vnoise(vec2(a, vSo.y * 30.)));
      float hoop = step(abs(abs(vSo.y) - 0.3), 0.03) + step(abs(vSo.y - 0.43), 0.025);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), clamp(hoop, 0., 1.));
      // runs of syrup down the outside
      float run = step(0.8, fract(sin(floor(a * 1.0) * 91.7) * 43758.)) * step(0.45 - 0.5 * fract(sin(floor(a) * 33.1) * 999.), 0.45 - vSo.y) * step(0.2, vSo.y + 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.01, 0.003), run * 0.0);` } });
  const barrel = new THREE.Mesh(bg, staves); barrel.position.set(0.3, 0.45, -0.2); barrel.castShadow = true; barrel.receiveShadow = true; group.add(barrel);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.4, 48), syr); pool.rotation.x = -Math.PI / 2; pool.position.set(0.3, 0.8, -0.2); group.add(pool);
  // the stream and the coil (rebuilt each frame)
  const stream = new THREE.Mesh(new THREE.BufferGeometry(), syr); stream.castShadow = true; group.add(stream);
  const coil = new THREE.Mesh(new THREE.BufferGeometry(), syr); coil.castShadow = true; group.add(coil);
  // light: a window behind (warm), a cool fill
  const key = new THREE.SpotLight('#FFC88A', 60, 8, 0.5, 0.5, 1.5); key.position.set(-0.6, 3.2, -1.0); key.target.position.set(0.3, 1.0, -0.2); key.castShadow = true; group.add(key, key.target);
  const rimL = new THREE.PointLight('#FFB060', 8, 4, 1.5); rimL.position.set(0.8, 1.2, -0.9); group.add(rimL);
  const fill = new THREE.PointLight('#8AA8D0', 2.5, 6, 1.5); fill.position.set(1.6, 1.6, 1.6); group.add(fill);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.6), new THREE.MeshBasicMaterial({ color: '#FFE2B0' })); win.position.set(-1.0, 2.4, -1.18); group.add(win);
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.6, 0.03), iron); b.position.set(-1.25 + k * 0.25, 2.4, -1.16); group.add(b); }
  function set(t) {
    U.uT.value = t;
    // a thick rope falling from the spout, thinning as it falls; it wavers a little
    const pts = [];
    const top = new THREE.Vector3(0.3, 1.4, -0.2), bot = 0.84;
    for (let k = 0; k <= 30; k++) { const u = k / 30; pts.push(new THREE.Vector3(top.x + 0.01 * Math.sin(t * 2.1 + u * 6) * u, top.y - (top.y - bot) * u, top.z + 0.008 * Math.cos(t * 1.7 + u * 5) * u)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tg = new THREE.TubeGeometry(curve, 60, 1, 14, false);
    const p = tg.attributes.position;
    // radius from the centreline: thick at the top, thin below, with slow bulges travelling down
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 15) / 60;
      const c = curve.getPoint(u);
      const r = (0.05 - 0.024 * Math.sqrt(u)) * (1 + 0.08 * Math.sin(u * 30 - t * 9));
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, p.getY(i), c.z + (p.getZ(i) - c.z) * r);
    }
    tg.computeVertexNormals();
    stream.geometry.dispose(); stream.geometry = tg;
    // the coil: the rope folds over itself on the surface (liquid rope coiling), turning
    const cp = [];
    for (let k = 0; k <= 80; k++) { const u = k / 80; const a = t * 7 + u * 14; const rr = 0.035 + 0.01 * Math.sin(u * 9); cp.push(new THREE.Vector3(0.3 + Math.cos(a) * rr * (1 - u * 0.3), 0.81 + 0.035 * (1 - u) + 0.006 * Math.sin(a * 0.5), -0.2 + Math.sin(a) * rr * (1 - u * 0.3))); }
    const cc = new THREE.CatmullRomCurve3(cp);
    const cg = new THREE.TubeGeometry(cc, 120, 0.022, 10, false);
    coil.geometry.dispose(); coil.geometry = cg;
  }
  return { group, set };
}
