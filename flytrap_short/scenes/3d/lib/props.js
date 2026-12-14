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
// A human index fingertip, 1 unit = 1 cm. Local frame: the axis runs from the tip (y = -TIP) up toward the hand (+y),
// the pad (palm side) faces +z, the nail -z. The origin is the centre of the tip's rounded end, so a fingertip of
// radius ~0.8 placed 0.8 above a point just touches it. The section is wider than deep and flatter on the nail side;
// the pad is full; the last knuckle (DIP joint, y = 2.3) bends the finger a little toward the back.
const FG = { TIP: 0.84, RX: 0.80, YJ: 2.3, BEND: 0.24, LEN: 10 };
const gss = (x) => Math.exp(-x * x);
function fingerRadii(y) {
  const pad = gss((y - 0.25) / 0.75);
  const knuckle = gss((y - FG.YJ) / 0.32);
  return {
    rx: FG.RX * (1 + 0.012 * y) + 0.03 * knuckle - 0.025 * gss((y - 1.3) / 0.45),
    rp: 0.62 + 0.10 * pad + 0.02 * Math.min(y, 6) / 6 - 0.025 * gss((y - (FG.YJ - 0.2)) / 0.12),   // pad / palm side
    rd: 0.52 + 0.06 * Math.min(Math.max(y, 0), 3) / 3 + 0.07 * knuckle,                             // back (nail side)
  };
}
// axis curve with a smooth bend at the knuckle: returns the centre, the tangent and the palm-side normal at y
function fingerAxis(y) {
  const phi = (yy) => FG.BEND * sstep(FG.YJ - 0.6, FG.YJ + 0.7, yy);
  let cy = 0, cz = 0;
  if (y > 0) { const n = Math.ceil(y / 0.05), dy = y / n; for (let i = 0; i < n; i++) { const f = phi((i + 0.5) * dy); cy += Math.cos(f) * dy; cz -= Math.sin(f) * dy; } }
  else cy = y;
  const f = phi(y);
  return { c: new THREE.Vector3(0, cy, cz), Nz: new THREE.Vector3(0, Math.sin(f), Math.cos(f)) };
}
// a point on the skin: y along the axis, th round the section (0 = pad, PI = nail), rho = section scale (the cap)
function fingerPoint(y, th, rho = 1, zTip = 0) {
  const R = fingerRadii(Math.max(y, 0));
  const sn = Math.sin(th), cs = Math.cos(th), e = 0.85;                       // superellipse: a little boxy
  const x = R.rx * rho * Math.sign(sn) * Math.pow(Math.abs(sn), e);
  const z = (cs > 0 ? R.rp : R.rd) * rho * Math.sign(cs) * Math.pow(Math.abs(cs), e) + zTip;
  const ax = fingerAxis(y);
  return ax.c.add(new THREE.Vector3(x, 0, 0)).addScaledVector(ax.Nz, z);
}

function fingerSkinGeometry() {
  const NT = 96, rows = [];
  // the rounded end: rho from 0 to 1 while y runs from -TIP to 0; the very tip sits a little toward the pad
  const NC = 40;
  for (let i = 0; i <= NC; i++) { const a = (i / NC) * Math.PI / 2; rows.push({ y: -FG.TIP * Math.cos(a), rho: Math.max(Math.sin(a), 0.002), zt: 0.14 * Math.cos(a) * Math.cos(a) }); }
  // the shaft: denser near the nail and the knuckle
  const NS = 110;
  for (let i = 1; i <= NS; i++) { const u = i / NS; rows.push({ y: FG.LEN * Math.pow(u, 1.6), rho: 1, zt: 0 }); }
  const pos = [], st = [], idx = [];
  for (const r of rows) for (let j = 0; j < NT; j++) {
    const th = (j / NT) * Math.PI * 2 + Math.PI / 2;                           // seam on the side
    const P = fingerPoint(r.y, th, r.rho, r.zt);
    pos.push(P.x, P.y, P.z); st.push(r.y, Math.sin(th), Math.cos(th));
  }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < NT; j++) {
    const a0 = i * NT + j, a1 = i * NT + (j + 1) % NT, b0 = a0 + NT, b1 = a1 + NT;
    idx.push(a0, b0, a1, a1, b0, b1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSt', new THREE.Float32BufferAttribute(st, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// the nail plate: a curved slab on the back of the fingertip, following the shaft's section (so its free edge stands
// a little proud of the rounded end), rounded at the cuticle, a gentle arc at the free edge
const NAIL = { Y0: -0.56, Y1: 0.78, SW: 0.66 };
function nailGeometry() {
  const NL = 40, NW = 28, pos = [], att = [], idx = [];
  const at = (l, w, off) => {
    const base = l > 0.8 ? Math.sqrt(Math.max(1 - ((l - 0.8) / 0.2) ** 2 * 0.7, 0.05)) : 1;
    const we = w * base;
    const y = NAIL.Y0 + 0.10 * we * we + (NAIL.Y1 - NAIL.Y0 - 0.10 * we * we) * l;
    const th = Math.PI + Math.asin(we * NAIL.SW);
    const P = fingerPoint(Math.max(y, 0.0001), th), C = fingerAxis(Math.max(y, 0.0001)).c;
    if (y < 0) P.y += y;                                                          // continue straight past the end
    const out = P.clone().sub(C); out.y = 0; out.normalize();
    return P.addScaledVector(out, off + (off > 0 ? 0.03 * (1 - we * we) - 0.012 * we * we : 0));
  };
  const grid = (off, flip, tag) => {
    const o = pos.length / 3;
    for (let i = 0; i <= NL; i++) for (let j = 0; j <= NW; j++) {
      const l = i / NL, w = j / NW * 2 - 1, P = at(l, w, off);
      pos.push(P.x, P.y, P.z); att.push(l, w, tag);
    }
    for (let i = 0; i < NL; i++) for (let j = 0; j < NW; j++) {
      const a0 = o + i * (NW + 1) + j, a1 = a0 + 1, b0 = a0 + NW + 1, b1 = b0 + 1;
      if (flip) idx.push(a0, a1, b0, a1, b1, b0); else idx.push(a0, b0, a1, a1, b0, b1);
    }
  };
  const TOP = 0.034, BOT = -0.012;
  grid(TOP, true, 1); grid(BOT, false, 0);
  // the rim: the free edge (l = 0) and the two sides, so the plate has a visible thickness
  const rim = (pts) => {
    const o = pos.length / 3;
    for (const [l, w] of pts) { const A = at(l, w, TOP), B = at(l, w, BOT); pos.push(A.x, A.y, A.z, B.x, B.y, B.z); att.push(l, w, 2, l, w, 2); }
    for (let k = 0; k < pts.length - 1; k++) { const a = o + 2 * k; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  };
  const edge = [];
  for (let i = NL; i >= 0; i--) edge.push([i / NL, -1]);
  for (let j = 1; j <= NW; j++) edge.push([0, j / NW * 2 - 1]);
  for (let i = 1; i <= NL; i++) edge.push([i / NL, 1]);
  rim(edge);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aN', new THREE.Float32BufferAttribute(att, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function buildFinger() {
  const group = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffcbb4'),
    clearcoat: 0.12, clearcoatRoughness: 0.5 });
  const NS = NAIL.SW.toFixed(3), NY0 = NAIL.Y0.toFixed(3), NY1 = NAIL.Y1.toFixed(3), YJ = FG.YJ.toFixed(3);
  patch(skin, {
    vHead: 'attribute vec3 aSt; varying vec3 vSt;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vSt = aSt;' },
    fHead: `varying vec3 vSt; float hB; float sq(float x) { return x * x; }
      // distance (in nail units) outside the nail's outline on the back: < 0 under the nail
      float nailD(float y, float s, float c) {
        if (c > -0.2) return 9.;
        float l = (y - ${NY0}) / (${NY1} - ${NY0});
        float w = s / ${NS};
        float base = l > 0.8 ? sqrt(max(1. - (l - 0.8) * (l - 0.8) / 0.04 * 0.7, 0.05)) : 1.;
        return max(abs(w) - base, l - 1.);
      }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float y = vSt.x, s = vSt.y, c = vSt.z;
        float pad = smoothstep(0.15, 0.75, c);                 // palm side
        float arcP = atan(s, c) * 0.72, arcB = atan(s, -c) * 0.6; // arc length from the pad's / the nail's centre line
        float back = smoothstep(0.1, -0.5, c);                 // nail side
        float ax = s * 0.8;                                    // across the finger, cm (roughly)
        // colour: warm skin, redder at the tip and on the pad, a little browner over the knuckle
        vec3 col = mix(vec3(0.60, 0.33, 0.23), vec3(0.70, 0.43, 0.31), fbm(vec2(ax, y) * 3.1));
        col = mix(col, vec3(0.74, 0.32, 0.25), (1. - smoothstep(-0.8, 0.5, y)) * 0.45);
        col = mix(col, vec3(0.72, 0.38, 0.30), pad * 0.25);
        float kn = exp(-sq((y - ${YJ} - 0.05) / 0.4)) * back;
        col = mix(col, vec3(0.50, 0.30, 0.22), kn * 0.35);
        col *= 0.93 + 0.14 * vnoise(vec2(ax, y) * 22.);        // blotches
        // fingerprint: a whorl on the pad, ridges ~0.45 mm apart
        vec2 q = vec2(arcP, (y - 0.15) * 0.85);
        float r = length(q) + 0.05 * fbm(q * 5.) + 0.02 * atan(q.y, q.x) / 6.283;
        float fp = smoothstep(0.0, 0.25, pad) * (1. - smoothstep(1.0, 1.6, y));
        float ridge = 0.5 + 0.5 * sin(r * 140.);
        col *= 1. - 0.09 * ridge * fp;
        // the knuckle's creases on the palm side: two deep lines
        float cr = 0.;
        cr += exp(-sq((y - (${YJ} - 0.28) - 0.02 * sin(ax * 7.)) / 0.018));
        cr += 0.7 * exp(-sq((y - (${YJ} - 0.12) + 0.015 * sin(ax * 5.)) / 0.015));
        cr *= pad;
        // the wrinkles over the knuckle on the back: wavy lines in an oval patch
        float wr = 0.;
        { float yy = y - ${YJ} - 0.05 + 0.035 * sin(arcB * 9. + y * 3.) + 0.02 * vnoise(vec2(arcB, y) * 12.);
          float m = exp(-sq(yy / 0.38) - sq(arcB / 0.42)) * back;
          wr = m * smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(yy * 70.)); }
        // the fold of skin round the nail (cuticle and side folds)
        float nd = nailD(y, s, c);
        float fold = back * (1. - smoothstep(0.0, 0.18, nd)) * step(-0.02, nd);
        col = mix(col, vec3(0.62, 0.30, 0.24), fold * 0.55);
        // fine skin lines and pores everywhere
        vec4 ce = cell(vec2(ax, y) * 26.);
        float lines = 1. - smoothstep(0.0, 0.08, ce.y - ce.x);
        float pore = 1. - smoothstep(0.05, 0.12, cell(vec2(ax, y) * 60.).x);
        col *= 1. - 0.12 * cr - 0.18 * wr - 0.05 * lines - 0.06 * pore * pad;
        diffuseColor.rgb = col;
        hB = 0.9 * ridge * fp - 2.2 * cr - 1.4 * wr - 0.35 * lines - 0.3 * pore + 1.2 * fold * (1. - smoothstep(0.0, 0.1, nd)) + 0.4 * vnoise(vec2(ax, y) * 45.);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        // light through skin: a warm red glow, stronger at grazing angles and at the thin tip
        { float ndv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); float rim = (1. - ndv) * (1. - ndv);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.32, 0.18) * (0.14 + 0.22 * rim + 0.12 * (1. - smoothstep(-0.8, 0.2, vSt.x))); }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float hx = dFdx(hB), hy = dFdy(hB);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.0035); }`,
    },
    key: 'skin2',
  });
  const tip = new THREE.Mesh(fingerSkinGeometry(), skin); tip.castShadow = true; tip.receiveShadow = true; group.add(tip);

  const nailMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 0.55, side: THREE.DoubleSide });
  patch(nailMat, {
    vHead: 'attribute vec3 aN; varying vec3 vNl;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vNl = aN;' },
    fHead: 'varying vec3 vNl; float hN, hB2; float sq(float x) { return x * x; }',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float l = vNl.x, w = vNl.y;
        // the nail bed shows pink through the plate; the free edge past the skin is ivory; the lunula is pale
        vec3 bed = mix(vec3(0.84, 0.45, 0.42), vec3(0.90, 0.55, 0.50), vnoise(vec2(w * 3., l * 6.)));
        float freeE = 1. - smoothstep(0.06, 0.10, l + 0.03 * w * w);
        float band = exp(-sq((l - 0.105 - 0.03 * w * w) / 0.014));
        float lun = 1. - smoothstep(0.0, 0.03, length(vec2(w * 0.55, (l - 1.0) * 1.6)) - 0.22);
        vec3 col = mix(bed, vec3(0.95, 0.91, 0.82), freeE);
        col = mix(col, vec3(0.98, 0.95, 0.90), band * 0.6);
        col = mix(col, vec3(0.97, 0.86, 0.82), lun * 0.8);
        if (vNl.z < 0.5) col = vec3(0.90, 0.84, 0.76);         // the underside and the cut edge
        // faint ridges along the nail
        float rid = 0.5 + 0.5 * sin(w * 46. + 1.3 * vnoise(vec2(w * 8., l * 3.)));
        col *= 0.97 + 0.03 * rid;
        diffuseColor.rgb = col;
        hN = rid * 0.6 + 0.4 * vnoise(vec2(w * 20., l * 30.));
        hB2 = (1. - freeE) * (1. - lun * 0.6) * step(0.5, vNl.z);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.36, 0.26) * (0.10 + 0.16 * hB2);
        totalEmissiveRadiance += vec3(1.0, 0.93, 0.84) * 0.16 * (1. - smoothstep(0.06, 0.10, vNl.x)) * step(0.5, vNl.z);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float hx = dFdx(hN), hy = dFdy(hN);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.0012); }`,
    },
    key: 'nail2',
  });
  const nail = new THREE.Mesh(nailGeometry(), nailMat); nail.castShadow = true; group.add(nail);
  return { group, skin, nail };
}

// ------------------------------------------------------------------------------------------------ digestive juice
export function buildJuice() {
  // a lens-shaped pool that fills the sealed trap's cavity; clipped by the section plane and its own fill level
  const g = new THREE.SphereGeometry(1, 48, 32);
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#f0a848'), roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    transparent: true, opacity: 0.5, envMapIntensity: 2.5, emissive: new THREE.Color('#4a1a04'), side: THREE.DoubleSide, depthWrite: false });
  // a liquid look: a bright meniscus line at the fill level, slow caustic shimmer and a few rising bubbles
  const U = { uLevel: { value: new THREE.Vector4(0, -1, 0, 0) }, uTime: { value: 0 } };
  patch(m, {
    uniforms: U, key: 'juice',
    vHead: 'varying vec3 vJW;',
    fHead: 'varying vec3 vJW; uniform vec4 uLevel; uniform float uTime;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n  vJW = (modelMatrix * vec4(transformed, 1.0)).xyz;' },
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float dL = dot(uLevel.xyz, vJW) + uLevel.w;                       // depth below the fill level (>= 0 where kept)
      float men = smoothstep(0.045, 0.0, dL);
      float ca = vnoise(vJW.xz * 7.0 + vec2(uTime * 0.6, -uTime * 0.4)) * vnoise(vJW.xy * 9.0 - uTime * 0.5);
      vec2 bp = vec2(vJW.x * 9.0, vJW.y * 9.0 - uTime * 2.2);              // bubbles drift up
      vec4 bc = cell(bp); float bub = smoothstep(0.16, 0.08, bc.x) * step(0.82, h21(bc.zw)) * (1.0 - smoothstep(0.0, 0.06, -dL));
      totalEmissiveRadiance += vec3(1.0, 0.72, 0.36) * (men * 1.6 + ca * 0.35 + bub * 0.9);
      diffuseColor.a = clamp(diffuseColor.a + men * 0.35 + bub * 0.3, 0.0, 1.0);` },
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4;
  return { mesh, mat: m, U };
}
