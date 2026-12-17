// scenes/3d/lib/london.js -- a London rooftop at midnight, summer 1908, under a strangely bright sky (built in metres).
// Terraced houses with slate roofs and chimney stacks (pots and all), sash windows (a few lit), a church spire and a
// gas lamp; a man on a flat roof by a chimney stack reading a newspaper by the light of the sky.
//   buildLondon() -> { group, paper, reader: { pos, yaw } }
import * as THREE from 'three';
import { mulberry } from './common.js';
import { fogged } from './world.js';

function brickMat(hex) {
  return fogged(new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.92 }), {
    vHead: 'varying vec3 vOP2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP2 = (modelMatrix * vec4(position, 1.)).xyz;' }, fHead: 'varying vec3 vOP2;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 q = vOP2 * vec3(4.5, 13., 4.5); float row = floor(q.y); vec2 b = vec2(q.x + q.z + row * 0.5, q.y);
        float mortar = smoothstep(0.08, 0.0, min(fract(b.x), 1. - fract(b.x))) + smoothstep(0.1, 0.0, min(fract(b.y), 1. - fract(b.y)));
        float n = vnoise(floor(b) * 1.7);
        diffuseColor.rgb *= (0.75 + 0.5 * n) * (1. - 0.45 * clamp(mortar, 0., 1.)); }` },
  });
}
function slateMat() {
  return fogged(new THREE.MeshStandardMaterial({ color: '#3A3E48', roughness: 0.55, metalness: 0.05 }), {
    vHead: 'varying vec3 vOP2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP2 = position;' }, fHead: 'varying vec3 vOP2;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec2 q = vOP2.xz * vec2(3.5, 6.); float row = floor(q.y); float n = vnoise(vec2(floor(q.x + row * 0.5), row) * 3.1);
        float edge = smoothstep(0.1, 0.0, fract(q.y)); diffuseColor.rgb *= (0.8 + 0.4 * n) * (1. - 0.35 * edge); }` },
  });
}
function paperTexture() {
  const W = 512, H = 360, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); const r = mulberry(5);
  g.fillStyle = '#E8E0CC'; g.fillRect(0, 0, W, H);
  // a masthead bar and a headline (blocks: no real words), columns of type
  g.fillStyle = '#2A2620'; g.fillRect(40, 18, W - 80, 30);
  g.fillStyle = '#E8E0CC'; for (let x = 60; x < W - 60; x += 22) g.fillRect(x, 24, 14, 18);
  g.fillStyle = '#2A2620'; g.fillRect(24, 58, W - 48, 4);
  for (let k = 0; k < 2; k++) g.fillRect(36 + k * 6, 72 + k * 26, W - 72 - k * 12, 16);
  for (let c = 0; c < 4; c++) for (let y = 128; y < H - 14; y += 9) {
    const x0 = 24 + c * (W - 48) / 4 + 6, w = (W - 48) / 4 - 12;
    g.fillStyle = `rgba(40,36,30,${0.55 + 0.3 * r()})`; g.fillRect(x0, y, w * (y % 63 === 2 ? 0.6 : 0.92 + 0.08 * r()), 4);
  }
  g.fillStyle = '#2A2620'; for (let c = 1; c < 4; c++) g.fillRect(24 + c * (W - 48) / 4, 124, 1.5, H - 140);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function buildLondon() {
  const group = new THREE.Group();
  const r = mulberry(1908);
  const brick = [brickMat('#6A4A3C'), brickMat('#7A5A46'), brickMat('#5A4A40')];
  const slate = slateMat();
  const stone = fogged(new THREE.MeshStandardMaterial({ color: '#9A9284', roughness: 0.9 }));
  const potM = fogged(new THREE.MeshStandardMaterial({ color: '#8A5A3C', roughness: 0.8 }));
  const winDark = new THREE.MeshStandardMaterial({ color: '#0E1218', roughness: 0.1, metalness: 0.2 });
  const winLit = new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color('#FFB060'), emissiveIntensity: 1.6 });
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  // rows of terraces running east-west, receding north (-z), each house 5 m wide, 10-14 m to the eaves
  for (let row = 0; row < 7; row++) {
    const z = -6 - row * 22;
    const h0 = 10 + (row % 3) * 2;
    for (let i = -9; i <= 9; i++) {
      const x = i * 5.2 + (row % 2) * 2.6;
      const h = h0 + (r() < 0.2 ? 3 : 0);
      add(new THREE.BoxGeometry(5.2, h, 9), brick[(i + row) & 1 ? 0 : (row % 3)], x, h / 2, z);
      // pitched slate roof (ridge east-west)
      const rs = new THREE.Shape(); rs.moveTo(-4.8, 0); rs.lineTo(4.8, 0); rs.lineTo(0, 3.4); rs.lineTo(-4.8, 0);
      const roof = new THREE.ExtrudeGeometry(rs, { depth: 5.2, bevelEnabled: false }); roof.rotateY(Math.PI / 2); roof.translate(-2.6, 0, 0);
      add(roof, slate, x, h, z);
      // chimney stacks with pots on the party walls
      if ((i + row) % 2 === 0) {
        add(new THREE.BoxGeometry(1.2, 2.6, 0.7), brick[2], x + 2.6, h + 2.6, z);
        for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(0.13, 0.16, 0.5, 8), potM, x + 2.25 + k * 0.33, h + 4.1, z);
      }
      // sash windows on the south face, two floors
      for (let f = 0; f < 3; f++) for (const wx of [-1.3, 1.3]) {
        const lit = r() < 0.12 && row < 5;
        add(new THREE.BoxGeometry(1.0, 1.6, 0.08), lit ? winLit : winDark, x + wx, 2.5 + f * 3.3, z + 4.52);
        add(new THREE.BoxGeometry(1.2, 0.12, 0.2), stone, x + wx, 1.65 + f * 3.3, z + 4.56);
      }
    }
  }
  // a church spire to the north-east
  add(new THREE.BoxGeometry(6, 26, 6), brick[1], 26, 13, -80);
  add(new THREE.ConeGeometry(3.6, 24, 8), slate, 26, 38, -80, Math.PI / 8);
  // the flat roof the man stands on (foreground), with a parapet and a chimney stack
  add(new THREE.BoxGeometry(16, 17, 10), brick[0], 0, 8.35, 4);
  add(new THREE.BoxGeometry(16, 0.3, 10), fogged(new THREE.MeshStandardMaterial({ color: '#4A4440', roughness: 0.95 })), 0, 17, 4);
  add(new THREE.BoxGeometry(16, 0.9, 0.3), brick[1], 0, 17.6, -0.9);
  add(new THREE.BoxGeometry(1.6, 3.2, 1.0), brick[2], -2.4, 18.6, 2.2);
  for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.14, 0.17, 0.55, 8), potM, -3.0 + k * 0.4, 20.5, 2.2);
  // a gas lamp in the street below (warm glow)
  const lampM = new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color('#FFC070'), emissiveIntensity: 6 });
  add(new THREE.CylinderGeometry(0.08, 0.12, 4, 8), new THREE.MeshStandardMaterial({ color: '#1A1A1A', roughness: 0.4, metalness: 0.6 }), 7, 2, 10);
  add(new THREE.BoxGeometry(0.4, 0.5, 0.4), lampM, 7, 4.2, 10);
  // the street
  add(new THREE.BoxGeometry(200, 0.1, 30), fogged(new THREE.MeshStandardMaterial({ color: '#2A2826', roughness: 0.8 })), 0, 0, 14);
  // the newspaper (held open in both hands)
  const pg = new THREE.PlaneGeometry(0.62, 0.44, 8, 1);
  const pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i); pp.setZ(i, -0.05 * Math.cos(x / 0.31 * Math.PI / 2) + 0.03 * Math.abs(x) / 0.31); }
  pg.computeVertexNormals();
  const paper = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.9, side: THREE.DoubleSide }));
  paper.castShadow = true; group.add(paper);
  return { group, paper, reader: { pos: new THREE.Vector3(0.8, 17.15, 1.6), yaw: Math.PI * 0.62 } };
}
