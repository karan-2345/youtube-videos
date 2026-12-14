// scenes/3d/lib/props.js -- the 1873 lab (a desk with a potted flytrap wired to a brass galvanometer, an oil lamp,
// letters), a human fingertip (with fingerprint ridges), the digestive juice, and the dial of the galvanometer.
import * as THREE from 'three';
import { patch, mulberry, DEG, clamp, sstep } from './common.js';
import { buildLeaf, TRAP } from './trap.js';

function dialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(512, 512, 50, 512, 512, 512);
  grd.addColorStop(0, '#f4ead2'); grd.addColorStop(0.85, '#e6d6b0'); grd.addColorStop(1, '#b89a64');
  g.fillStyle = grd; g.beginPath(); g.arc(512, 512, 512, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a1a10'; g.fillStyle = '#2a1a10';
  g.lineWidth = 6; g.beginPath(); g.arc(512, 600, 380, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
  for (let i = -10; i <= 10; i++) {
    const a = Math.PI * 1.5 + i * (Math.PI * 0.3 / 10), r0 = 380, r1 = i % 5 === 0 ? 330 : 352;
    g.lineWidth = i % 5 === 0 ? 7 : 4;
    g.beginPath(); g.moveTo(512 + Math.cos(a) * r0, 600 + Math.sin(a) * r0); g.lineTo(512 + Math.cos(a) * r1, 600 + Math.sin(a) * r1); g.stroke();
    if (i % 5 === 0) { g.font = 'bold 54px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(Math.abs(i)), 512 + Math.cos(a) * 285, 600 + Math.sin(a) * 285); }
  }
  g.font = 'italic 46px serif'; g.textAlign = 'center'; g.fillText('GALVANOMETER', 512, 760);
  g.font = '34px serif'; g.fillText('LONDON', 512, 812);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function letterTexture() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#e9dcbc'; g.fillRect(0, 0, 768, 1024);
  const r = mulberry(9);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(120,90,50,${r() * 0.05})`; g.fillRect(r() * 768, r() * 1024, 3, 3); }
  // illegible handwriting: wavy strokes (no words, no quotes)
  g.strokeStyle = 'rgba(40,28,20,0.85)'; g.lineWidth = 3;
  for (let line = 0; line < 22; line++) {
    const y = 120 + line * 38; let x = 70 + (line === 0 ? 120 : 0);
    g.beginPath(); g.moveTo(x, y);
    while (x < 690 - r() * 80) {
      const w = 10 + r() * 16;
      g.bezierCurveTo(x + w * 0.3, y - 14 * r(), x + w * 0.6, y + 10 * r(), x + w, y + (r() - 0.5) * 4);
      x += w; if (r() < 0.12) { x += 14; g.moveTo(x, y); }
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function woodMaterial(base = '#5a3418', dark = '#2a160a', scale = 1) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  patch(m, {
    uniforms: { uA: { value: new THREE.Color(base) }, uB: { value: new THREE.Color(dark) }, uS: { value: scale } },
    vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vO = position;' },
    fHead: 'varying vec3 vO; uniform vec3 uA, uB; uniform float uS;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 p = vO * uS;
      float rings = fbm(vec2(p.x * 0.08, p.z * 1.6 + fbm(p.xz * vec2(0.05, 0.6)) * 3.));
      float grain = vnoise(vec2(p.x * 0.6, p.z * 18.));
      diffuseColor.rgb = mix(uB, uA, smoothstep(0.25, 0.75, rings)) * (0.85 + 0.25 * grain);` },
    key: 'wood' + base,
  });
  return m;
}

export function buildLab() {
  const group = new THREE.Group();
  // desk top (large, 80 x 50 cm) and a dark panelled wall far behind
  const desk = new THREE.Mesh(new THREE.BoxGeometry(90, 3, 60), woodMaterial('#6a3c1c', '#2c160a', 1));
  desk.position.set(0, -1.5, 0); desk.receiveShadow = true; group.add(desk);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), woodMaterial('#3a2414', '#1a0e06', 0.4));
  wall.position.set(0, 50, -60); group.add(wall);
  const wallR = wall.clone(); wallR.position.set(-90, 50, 20); wallR.rotation.y = Math.PI / 2; group.add(wallR);

  // the terracotta pot with moss and a small flytrap plant
  const potMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  patch(potMat, {
    vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vO = position;' },
    fHead: 'varying vec3 vO;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb = mix(vec3(0.42, 0.18, 0.09), vec3(0.62, 0.32, 0.18), fbm(vO.xy * 0.8 + vO.z)) * (0.85 + 0.2 * vnoise(vO.xz * 9.));` },
    key: 'pot',
  });
  const prof = [[0, 0], [3.6, 0], [3.7, 0.3], [4.6, 7.2], [5.1, 7.4], [5.15, 8.3], [4.75, 8.4], [4.6, 7.9]].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), potMat); pot.castShadow = true; pot.receiveShadow = true;
  const potG = new THREE.Group(); potG.add(pot); group.add(potG);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(4.55, 32), new THREE.MeshStandardMaterial({ color: '#3a3418', roughness: 0.95 }));
  soil.rotation.x = -Math.PI / 2; soil.position.y = 7.6; potG.add(soil);
  const plant = new THREE.Group(); plant.position.y = 7.7; potG.add(plant);
  const leaves = [];
  [[0, 4.0, 16, 11], [120, 3.4, 24, 12], [240, 3.6, 20, 13], [60, 2.8, 30, 14], [180, 3.0, 26, 15], [300, 2.6, 30, 16]].forEach(([az, len, pitch, seed], i) => {
    const lf = buildLeaf({ seed, length: len, pitch, red: 0.9, scale: i === 0 ? 0.85 : 0.6 });
    lf.group.rotation.y = -az * DEG; lf.group.scale.setScalar(1); plant.add(lf.group); leaves.push(lf);
  });
  potG.position.set(-4, 0, 2);

  // the galvanometer: a mahogany base, a brass drum with a glass face, a dial and a needle, two terminals
  const brass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#c99a45'), metalness: 1, roughness: 0.28, clearcoat: 0.3 });
  const gal = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(13, 2.2, 11), woodMaterial('#5a2a14', '#26100a', 2)); base.position.y = 1.1; base.castShadow = true; base.receiveShadow = true; gal.add(base);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 3.2, 64), brass); drum.rotation.x = Math.PI / 2; drum.position.set(0, 7.5, 0); drum.castShadow = true; gal.add(drum);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.5, 1.2), brass); legL.position.set(-3.2, 4.2, 0); gal.add(legL);
  const legR = legL.clone(); legR.position.x = 3.2; gal.add(legR);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(4.3, 64), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.6 }));
  dial.position.set(0, 7.5, 1.62); gal.add(dial);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.28, 12, 64), brass); ring.position.set(0, 7.5, 1.65); gal.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(4.4, 64), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.12, envMapIntensity: 2.5, depthWrite: false }));
  glass.position.set(0, 7.5, 1.95); gal.add(glass);
  const needlePivot = new THREE.Group(); needlePivot.position.set(0, 7.5 - 4.3 * (88 / 512) * -1 - 0.73, 1.75); gal.add(needlePivot);
  // dial texture: arc centre at (512, 600) of 1024 -> 88 px below the face centre
  needlePivot.position.set(0, 7.5 - 4.3 * 88 / 512, 1.75);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.3, 0.04), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4 }));
  needle.position.y = 1.65; needlePivot.add(needle);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16), brass); hub.rotation.x = Math.PI / 2; needlePivot.add(hub);
  const terms = [-4.2, 4.2].map((x) => { const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.2, 16), brass); tm.position.set(x, 2.8, 3.2); tm.castShadow = true; gal.add(tm); return tm; });
  gal.position.set(9, 0, -6); gal.rotation.y = -0.35;
  group.add(gal);

  // the oil lamp: brass font, glass chimney, a flame that is a light
  const lamp = new THREE.Group();
  const font = new THREE.Mesh(new THREE.SphereGeometry(3.2, 32, 16), brass); font.scale.y = 0.75; font.position.y = 4; lamp.add(font);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 2.4, 32), brass); foot.position.y = 1.2; lamp.add(foot);
  const chim = new THREE.Mesh(new THREE.LatheGeometry([[1.2, 0], [2.4, 3.5], [1.4, 7.5], [1.3, 12]].map(([x, y]) => new THREE.Vector2(x, y)), 32),
    new THREE.MeshPhysicalMaterial({ color: '#fff8ec', roughness: 0.03, transparent: true, opacity: 0.18, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }));
  chim.position.y = 6.3; lamp.add(chim);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 6, 1.8) }));
  flame.scale.y = 2.2; flame.position.y = 8.6; lamp.add(flame);
  const lampLight = new THREE.PointLight(new THREE.Color('#ffb060'), 900, 0, 2); lampLight.position.y = 9.5; lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.002; lamp.add(lampLight);
  lamp.position.set(-22, 0, -14);
  group.add(lamp);

  // letters on the desk, an inkwell and a pen
  const letterTex = letterTexture();
  const paperMat = new THREE.MeshStandardMaterial({ map: letterTex, roughness: 0.9 });
  [[-14, 0.05, 12, 0.3], [-11, 0.12, 15, -0.25]].forEach(([x, y, z, r]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(14, 18.6), paperMat); p.rotation.x = -Math.PI / 2; p.rotation.z = r; p.position.set(x, y, z); p.receiveShadow = true; group.add(p);
  });
  const ink = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 2.6, 24), new THREE.MeshPhysicalMaterial({ color: '#101820', roughness: 0.05, transmission: 0, clearcoat: 1 }));
  ink.position.set(3, 1.3, 14); ink.castShadow = true; group.add(ink);

  // wires: two copper leads from the terminals to the trap (clipped to each lobe)
  const copper = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#b8643a'), metalness: 1, roughness: 0.3 });
  const wires = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), copper); m.castShadow = true; group.add(m); wires.push(m);
  }
  const clipMat = new THREE.MeshPhysicalMaterial({ color: '#d8d0c0', metalness: 1, roughness: 0.2 });
  const clips = [0, 1].map(() => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), clipMat); group.add(c); return c; });
  const hero = leaves[0];
  function setWires() {
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const tr = hero.trap;
    [[1, -0.55, 0.45], [-1, 0.55, 0.45]].forEach(([sg, u, v], i) => {
      const P = new THREE.Vector3(), N = new THREE.Vector3();
      tr.frame(sg, u, v, P, N);
      P.addScaledVector(N, -TRAP.TH);                  // on the outside of the lobe
      tr.group.localToWorld(P); P.applyMatrix4(inv);
      clips[i].position.copy(P);
      const T = new THREE.Vector3(); terms[i].getWorldPosition(T); T.applyMatrix4(inv); T.y += 0.6;
      const mid = P.clone().lerp(T, 0.5); mid.y = Math.min(P.y, T.y) - 3;
      const curve = new THREE.CatmullRomCurve3([P, P.clone().add(new THREE.Vector3(0, -1.2, 0.4 * sg)), mid, T.clone().add(new THREE.Vector3(0, 1.5, 0)), T]);
      wires[i].geometry.dispose();
      wires[i].geometry = new THREE.TubeGeometry(curve, 80, 0.06, 6, false);
    });
  }
  return { group, pot: potG, leaves, hero, gal, needlePivot, lamp, lampLight, setWires, dial };
}

// ------------------------------------------------------------------------------------------------ the fingertip
export function buildFinger() {
  // a fingertip pointing down -y, pad facing +z (toward the camera side), nail on the back (-z); radius ~0.8 cm
  const group = new THREE.Group();
  const prof = [];
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI / 2;               // tip hemisphere
    prof.push(new THREE.Vector2(Math.sin(a) * 0.8, -Math.cos(a) * 0.8));
  }
  prof.push(new THREE.Vector2(0.82, 1.5), new THREE.Vector2(0.86, 4), new THREE.Vector2(0.9, 9));
  const g = new THREE.LatheGeometry(prof, 48);
  g.scale(1, 1, 0.85);
  g.rotateX(Math.PI);                              // tip at +y -> flip so the tip points down
  g.rotateX(Math.PI);
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.48, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffd8c8'), clearcoat: 0.15 });
  patch(skin, {
    vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vO = position;' },
    fHead: 'varying vec3 vO; float hB;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        // fingerprint: a whorl of ridges on the pad (+z side), creases, pores
        vec2 q = vec2(vO.x, vO.y + 0.35);
        float r = length(q * vec2(1.0, 0.8)) + 0.04 * fbm(q * 6.);
        float pad = smoothstep(-0.2, 0.6, vO.z);
        float ridge = 0.5 + 0.5 * sin(r * 95.);
        vec3 c = mix(vec3(0.78, 0.50, 0.40), vec3(0.88, 0.62, 0.52), fbm(vO.xy * 3.));
        c = mix(c, vec3(0.90, 0.55, 0.48), smoothstep(0.3, -0.7, vO.y) * 0.3);
        c *= 1. - 0.10 * ridge * pad;
        diffuseColor.rgb = c;
        hB = ridge * pad + 0.3 * vnoise(vO.xy * 40.);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float hx = dFdx(hB), hy = dFdy(hB);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.003); }`,
    },
    key: 'skin',
  });
  const tip = new THREE.Mesh(g, skin); tip.castShadow = true; group.add(tip);
  // the nail on the back
  const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: '#f0c8b8', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }));
  nail.scale.set(0.62, 0.12, 1.0); nail.rotation.x = -Math.PI / 2; nail.rotation.z = 0; nail.position.set(0, 0.55, -0.66);
  nail.rotation.set(-Math.PI / 2 - 0.08, 0, 0);
  group.add(nail);
  return { group };
}

// ------------------------------------------------------------------------------------------------ digestive juice
export function buildJuice() {
  // a lens-shaped pool that fills the sealed trap's cavity; clipped by the section plane and its own fill level
  const g = new THREE.SphereGeometry(1, 48, 32);
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#e8b060'), roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    transparent: true, opacity: 0.55, envMapIntensity: 2.5, emissive: new THREE.Color('#3a1404'), side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4;
  return { mesh, mat: m };
}
