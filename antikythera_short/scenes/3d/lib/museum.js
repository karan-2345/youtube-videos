// scenes/3d/lib/museum.js -- a storeroom of the National Archaeological Museum in Athens, 1901-02 (centimetres).
//   buildMuseum() -> { group, update(t, { day }), table, tray, tag, shaft, lamp }
// A worn wooden work table under a tall window; a shallow wooden tray with a linen cloth and an inventory tag
// (No. 15087, the real number) for the lump; shelves of finds behind (amphorae, bowls, a bronze statue's foot on a
// block), plaster walls; a shaft of window light with dust. `day` (0..1) swings the window light for a time-lapse.
import * as THREE from 'three';
import { patch, mulberry, NOISE } from './common.js';
import { lightShaft, motes } from './rooms.js';
import { woodCm } from './machine.js';

function plasterMat() {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#A89A82'), roughness: 0.95 });
  return patch(m, {
    vHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 q = vWp * 0.02;
      diffuseColor.rgb *= 0.75 + 0.3 * vnoise3(q * 3.) + 0.1 * vnoise3(q * 17.);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.62, 0.5), smoothstep(0.55, 0.8, vnoise3(q * 0.8)) * 0.5);` },
  });
}

function tagTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#E6DCC4'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#8A7A5A'; x.lineWidth = 6; x.strokeRect(10, 10, 492, 236);
  x.fillStyle = '#2A2018'; x.font = 'italic 64px FreeSerif, serif'; x.textAlign = 'center';
  x.fillText('Αρ. 15087', 256, 110);
  x.font = 'italic 40px FreeSerif, serif'; x.fillText('Ἀντικύθηρα 1901', 256, 185);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function potGeo(kind) {
  const pts = kind === 'bowl'
    ? [[0, 0], [6, 0.3], [10, 2], [13, 5], [14, 8], [13.6, 8.4], [12.5, 6], [9, 2.6], [0, 1.4]]
    : [[0, 0], [3, 0.5], [4, 4], [8, 12], [11, 22], [11.5, 32], [10, 40], [6, 46], [4.5, 50], [4.4, 60], [5.2, 62], [4.2, 63]];
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
}

export function buildMuseum() {
  const group = new THREE.Group();
  const r = mulberry(31);
  const plaster = plasterMat();
  // room: floor, back wall, left wall with a tall window
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), woodCm('#3A2618', 'x', 0.8)); floor.rotation.x = -Math.PI / 2; floor.position.y = -92; floor.receiveShadow = true; group.add(floor);
  const backW = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), plaster); backW.position.set(0, 150, -170); backW.receiveShadow = true; group.add(backW);
  const leftW = new THREE.Group(); group.add(leftW);
  for (const [w, h, x, y] of [[300, 500, -150 - 60, 150], [300, 500, 150 + 60, 150], [120, 120, 0, -40], [120, 160, 0, 320]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plaster); m.position.set(x, y, 0); leftW.add(m);
  }
  leftW.rotation.y = Math.PI / 2; leftW.position.set(-260, 0, -40);
  // the window opening light (a bright pane) and the light it throws
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(120, 220), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.6) }));
  pane.rotation.y = Math.PI / 2; pane.position.set(-262, 130, -40); group.add(pane);
  const sun = new THREE.DirectionalLight(new THREE.Color('#FFE0B0'), 3.2);
  sun.position.set(-600, 420, 60); sun.target.position.set(0, -10, -20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); for (const k of ['left', 'bottom']) sun.shadow.camera[k] = -260; for (const k of ['right', 'top']) sun.shadow.camera[k] = 260;
  sun.shadow.camera.near = 100; sun.shadow.camera.far = 1600; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
  const fill = new THREE.HemisphereLight(new THREE.Color('#B8A890'), new THREE.Color('#2A1C10'), 0.35);
  group.add(sun, sun.target, fill);
  const shaft = lightShaft(700, 60, 110, '#FFE2B0', 0.22); shaft.position.set(-250, 300, -40); shaft.rotation.z = -1.0; shaft.rotation.x = 0.1; group.add(shaft);
  const dust = motes(900, [-200, -10, -120, 160, 160, 100], '#FFE8C0'); dust.material.uniforms.uScale.value = 2500; group.add(dust);
  // the work table and the tray
  const tableM = woodCm('#5A3A22', 'x', 0.6);
  const top = new THREE.Mesh(new THREE.BoxGeometry(240, 5, 110), tableM); top.position.set(0, -2.5, 0); top.castShadow = top.receiveShadow = true; group.add(top);
  for (const [x, z] of [[-110, -45], [110, -45], [-110, 45], [110, 45]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(7, 88, 7), tableM); l.position.set(x, -49, z); l.castShadow = true; group.add(l); }
  const tray = new THREE.Group(); group.add(tray);
  const trayM = woodCm('#7A5434', 'x', 0.7);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(56, 1.2, 40), trayM); tb.position.y = 0.6; tb.receiveShadow = true; tray.add(tb);
  for (const [w, d, x, z] of [[56, 1.5, 0, -19.3], [56, 1.5, 0, 19.3], [1.5, 40, -27.3, 0], [1.5, 40, 27.3, 0]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), trayM); s.position.set(x, 2, z); s.castShadow = s.receiveShadow = true; tray.add(s); }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(50, 34, 30, 20), new THREE.MeshStandardMaterial({ color: '#9C8E72', roughness: 0.95 }));
  { const p = cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.25 + Math.sin(p.getX(i) * 0.3) * 0.12 + Math.sin(p.getY(i) * 0.5 + 1) * 0.1); cloth.geometry.computeVertexNormals(); }
  cloth.rotation.x = -Math.PI / 2; cloth.position.y = 1.3; cloth.receiveShadow = true; tray.add(cloth);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshStandardMaterial({ map: tagTexture(), roughness: 0.9 }));
  tag.rotation.set(-Math.PI / 2, 0, 0.25); tag.position.set(17, 1.5, 12); tag.receiveShadow = true; tray.add(tag);
  const string = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(13, 1.6, 11), new THREE.Vector3(8, 2.5, 8), new THREE.Vector3(4, 5, 5)]), 12, 0.08, 4), new THREE.MeshStandardMaterial({ color: '#8A6A40', roughness: 1 }));
  tray.add(string);
  // shelves of finds behind the table
  const shelfM = woodCm('#4A3020', 'x', 0.7);
  const potM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#8C5E40'), roughness: 0.85 });
  patch(potM, { vHead: 'varying vec3 vLq;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLq = position;' }, fHead: 'varying vec3 vLq;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.7 + 0.4 * vnoise3(vLq * 0.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.55, 0.5), smoothstep(0.6, 0.75, vnoise3(vLq * 0.35 + 3.)) * 0.6);' } });
  for (let row = 0; row < 3; row++) {
    const y = 10 + row * 70;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(520, 3, 40), shelfM); sh.position.set(0, y, -145); sh.castShadow = sh.receiveShadow = true; group.add(sh);
    for (let k = 0; k < 9; k++) {
      const kind = r() < 0.4 ? 'bowl' : 'jar';
      const m = new THREE.Mesh(potGeo(kind), potM); const s = kind === 'bowl' ? 1 : 0.8 + r() * 0.3;
      m.scale.setScalar(s); m.position.set(-230 + k * 56 + r() * 10, y + 1.5, -145 + (r() - 0.5) * 10); m.rotation.y = r() * 6;
      if (kind === 'jar' && r() < 0.3) { m.rotation.z = Math.PI / 2; m.position.y += 11 * s; }
      m.castShadow = true; group.add(m);
    }
  }
  for (const x of [-262, 262]) { const u = new THREE.Mesh(new THREE.BoxGeometry(4, 240, 40), shelfM); u.position.set(x, 30, -145); group.add(u); }

  function update(t, { day = 1, shaftK = 1 } = {}) {
    // day: the window light swings across (time-lapse) and dims at night
    const a = -0.4 + day * 0.8;
    sun.position.set(-600, 420 + 120 * Math.sin(a), 60 + 500 * Math.sin(a));
    const lit = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, day))));
    sun.intensity = 3.2 * (0.15 + 0.85 * lit);
    shaft.material.uniforms.uS.value = 0.22 * shaftK * (0.2 + 0.8 * lit); shaft.material.uniforms.uT.value = t;
    shaft.rotation.x = 0.1 + a * 0.5;
    dust.material.uniforms.uT.value = t;
  }
  return { group, update, table: top, tray, tag, shaft, sun, fill };
}
