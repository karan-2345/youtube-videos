// scenes/3d/lib/gauge.js -- a pressure gauge (0 to 10 bar) whose needle follows the air, and a brass ball valve with a lever.
import * as THREE from 'three';
import { box, cyl, merge, mesh, lathe, turned } from './parts.js';

function dial() { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#e9e5da'; x.fillRect(0, 0, 512, 512); x.translate(256, 256); x.strokeStyle = x.fillStyle = '#1a1c1e'; x.lineCap = 'butt'; for (let i = 0; i <= 50; i++) { const a = (-225 + 270 * i / 50) * Math.PI / 180, L = i % 5 === 0; x.lineWidth = L ? 9 : 4; x.beginPath(); x.moveTo(Math.cos(a) * 216, Math.sin(a) * 216); x.lineTo(Math.cos(a) * (L ? 176 : 194), Math.sin(a) * (L ? 176 : 194)); x.stroke(); } x.font = '700 48px Gelasio'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i <= 10; i += 2) { const a = (-225 + 27 * i) * Math.PI / 180; x.fillText(String(i), Math.cos(a) * 138, Math.sin(a) * 138); } x.font = '700 44px Gelasio'; x.fillText('bar', 0, 92); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let tex = null;
/** faces +z, r its radius; set(bar) */
export function buildGauge(m, r = .6) {
  const g = new THREE.Group(); tex ??= dial(); g.add(mesh(lathe([[0, -.30 * r], [.9 * r, -.30 * r], [r, -.2 * r], [r, .18 * r], [.97 * r, .22 * r], [.90 * r, .22 * r], [.88 * r, .10 * r], [0, .10 * r]], 64).rotateX(Math.PI / 2), m.ferrule), mesh(new THREE.CircleGeometry(.88 * r, 64).translate(0, 0, .115 * r), new THREE.MeshStandardMaterial({ map: tex, roughness: .7 }), false));
  const n = new THREE.Group(); n.add(mesh(merge([box(.028 * r, .84 * r, .02 * r, 0, .26 * r, .15 * r), cyl(.07 * r, .05 * r, 0, 0, .15 * r, 'z', 24)]), m.ink, false)); g.add(n, mesh(cyl(.14 * r, .5 * r, 0, -1.2 * r, 0), m.brass), mesh(cyl(.2 * r, .2 * r, 0, -1.1 * r, 0, 'y', 6), m.brass)); g.userData.foot = -1.45 * r;
  return { group: g, set(bar) { n.rotation.z = (225 - 90 - 27 * bar) * Math.PI / 180; } };
}
/** a ball valve along x; the lever stands across the pipe (shut, a = 0) and turns to lie along it (open, a = 1). It turns about +z. */
export function buildValve(m, k = 1) {
  const g = new THREE.Group(), body = merge([turned([[0, -.62], [.24, -.62], [.24, -.40], [.30, -.38], [.36, -.16], [.36, .16], [.30, .38], [.24, .40], [.24, .62], [0, .62]], .02, 40).rotateZ(Math.PI / 2), cyl(.27, .22, -.55, 0, 0, 'x', 6), cyl(.27, .22, .55, 0, 0, 'x', 6), cyl(.13, .5, 0, 0, .35, 'z', 24)]); g.add(mesh(body, m.brass)); const L = new THREE.Group(); L.position.z = .56; L.add(mesh(box(.20, 1.55, .07, 0, .62, 0, .03), m.screw), mesh(box(.25, 1.0, .15, 0, 1.0, 0, .06), m.black), mesh(cyl(.12, .1, 0, 0, .06, 'z', 6), m.nut)); g.add(L); g.scale.setScalar(k);
  return { group: g, lever: L, set(a) { L.rotation.z = -Math.PI / 2 * a; } };
}
