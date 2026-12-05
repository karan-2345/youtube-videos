// scenes/3d/lib/door.js -- a front door at real scale (units: centimetres): a painted panelled door in a plastered wall,
// a worn stone step, a path of paving stones with moss in every crack, and soft cushions of moss on the step's corner
// and edges (velvet of tiny shoots with dew), in warm late-afternoon light.
import * as THREE from 'three';
import { NOISE, patch, mulberry } from './common.js';

export function buildDoor() {
  const rnd = mulberry(17);
  const g = new THREE.Group();
  const stone = (base, scale) => patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(base), roughness: 0.92 }), {
    vHead: 'varying vec3 vW2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvW2 = (modelMatrix * vec4(position, 1.)).xyz;' },
    fHead: 'varying vec3 vW2;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vW2 * ${scale};
        float n = fbm(p.xz * 0.6 + p.y * 0.3) * 0.6 + vnoise3(p * 3.) * 0.25 + vnoise3(p * 12.) * 0.15;
        diffuseColor.rgb *= 0.62 + 0.6 * n;
        float lich = smoothstep(0.62, 0.72, fbm(p.xz * 0.35 + 4.)) * 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.58, 0.42), lich); }` },
  });
  // the wall: warm plaster
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(500, 320), patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#D9C7A6'), roughness: 0.95 }), {
    vHead: 'varying vec2 vP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvP = position.xy;' }, fHead: 'varying vec2 vP;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb *= 0.82 + 0.25 * fbm(vP * 0.08) + 0.08 * vnoise(vP * 1.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.72, 0.6), smoothstep(30., 0., vP.y + 160.) * 0.6);` },
  }));
  wall.position.set(0, 160 - 16, -2); g.add(wall);
  // the door: deep green paint over panels, a frame, a brass knob and a letter plate
  const paint = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#1F4B45'), roughness: 0.45, metalness: 0.05 }), {
    vHead: 'varying vec3 vO2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO2 = (modelMatrix * vec4(position, 1.)).xyz;' }, fHead: 'varying vec3 vO2;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb *= 0.88 + 0.18 * vnoise3(vO2 * vec3(0.4, 0.05, 0.4)) + 0.05 * vnoise3(vO2 * 3.);` },
  });
  const door = new THREE.Group(); g.add(door);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(92, 205, 5), paint); slab.position.set(0, 102.5, 0); door.add(slab);
  for (const [x, y, w, h] of [[-21, 150, 32, 70], [21, 150, 32, 70], [-21, 55, 32, 70], [21, 55, 32, 70]]) {
    for (const [dx, dy, ww, hh] of [[0, h / 2 + 2, w + 6, 3], [0, -h / 2 - 2, w + 6, 3], [-w / 2 - 2, 0, 3, h + 6], [w / 2 + 2, 0, 3, h + 6]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, 2.4), paint); m.position.set(x + dx, y + dy, 3.4); door.add(m);
    }
    const pnl = new THREE.Mesh(new THREE.BoxGeometry(w - 6, h - 6, 1.6), paint); pnl.position.set(x, y, 3.0); door.add(pnl);
  }
  const frame = new THREE.MeshStandardMaterial({ color: new THREE.Color('#EDE6D8'), roughness: 0.6 });
  for (const [x, y, w, h] of [[-50, 104, 8, 212], [50, 104, 8, 212], [0, 214, 108, 8]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), frame); f.position.set(x, y, 1); door.add(f); }
  const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color('#C9A24A'), metalness: 1, roughness: 0.25 });
  const knob = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), brass); knob.position.set(34, 100, 7); door.add(knob);
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 1, 24), brass); rose.rotation.x = Math.PI / 2; rose.position.set(34, 100, 3.5); door.add(rose);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(26, 6, 1), brass); plate.position.set(0, 118, 3.4); door.add(plate);
  door.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // the step and the path
  const step = new THREE.Mesh(new THREE.BoxGeometry(124, 16, 46), stone('#9C9587', '0.06')); step.position.set(0, -8, 21); step.castShadow = true; step.receiveShadow = true; g.add(step);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 400, 1, 1), patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#8E877A'), roughness: 0.95 }), {
    vHead: 'varying vec3 vW3;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvW3 = (modelMatrix * vec4(position, 1.)).xyz;' }, fHead: 'varying vec3 vW3;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec2 p = vW3.xz; vec2 q = p / vec2(42., 28.); float row = floor(q.y); q.x += mod(row, 2.) * 0.5;
        vec2 f = fract(q), id = floor(q);
        vec2 e = min(f, 1. - f) * vec2(42., 28.);
        float gap = 1. - smoothstep(0.6, 1.6, min(e.x, e.y));
        float n = fbm(p * 0.07 + id * 3.) * 0.6 + vnoise(p * 0.6) * 0.25 + vnoise(p * 2.5) * 0.15;
        vec3 st = diffuseColor.rgb * (0.65 + 0.55 * n) * (0.85 + 0.3 * h21(id));
        vec3 mossc = mix(vec3(0.12, 0.3, 0.04), vec3(0.3, 0.48, 0.08), vnoise(p * 1.8)) * (0.7 + 0.5 * vnoise(p * 9.));
        diffuseColor.rgb = mix(st, mossc, gap); }` },
  }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -16; ground.receiveShadow = true; g.add(ground);
  // moss cushions: lumpy domes of velvet (tiny shoots and dew in the shader)
  const MU = { uT: { value: 0 } };
  const mossMat = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#3E7A1A'), roughness: 0.85 }), {
    uniforms: MU,
    vHead: NOISE + 'varying vec3 vO4;', vert: { '#include <begin_vertex>': `#include <begin_vertex>
      vO4 = position;
      float bump = vnoise3(position * 0.6) * 0.35 + vnoise3(position * 2.2) * 0.12;
      transformed += normal * bump;` },
    fHead: 'varying vec3 vO4;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vO4;
          float tips = smoothstep(0.55, 0.85, vnoise3(p * 9.)) * 0.6 + smoothstep(0.6, 0.9, vnoise3(p * 23.)) * 0.4;
          vec3 c = mix(vec3(0.08, 0.22, 0.03), vec3(0.42, 0.62, 0.12), tips);
          c = mix(c, vec3(0.6, 0.55, 0.2), smoothstep(0.7, 0.9, vnoise3(p * 1.3 + 5.)) * 0.35);
          diffuseColor.rgb = c; }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 p = vO4 * 23.; float e = 0.2;
          float c0 = vnoise3(p);
          vec3 gr = vec3(vnoise3(p + vec3(e, 0., 0.)) - c0, vnoise3(p + vec3(0., e, 0.)) - c0, vnoise3(p + vec3(0., 0., e)) - c0) / e;
          normal = normalize(normal + (viewMatrix * vec4(gr, 0.)).xyz * 0.5); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.98, 0.9) * smoothstep(0.965, 0.995, vnoise3(vO4 * 31.)) * 1.6;`,
    },
  });
  const cushions = [];
  const spots = [[-58, 0.2, 40, 9], [-50, 0.2, 44, 6], [-61, 0.2, 30, 5], [40, 0.2, 43, 5], [-66, -15.8, 52, 11], [-30, -15.8, 52, 6], [26, -15.8, 49, 7], [70, -15.8, 64, 8], [-90, -15.8, 80, 9]];
  for (const [x, y, z, r] of spots) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), mossMat);
    m.position.set(x, y, z); m.scale.set(1, 0.5, 0.9); m.rotation.y = rnd() * 6; m.castShadow = true; m.receiveShadow = true;
    g.add(m); cushions.push(m);
  }
  // the hero cushion up close: thousands of tiny moss shoots (little green stars with pale tips)
  {
    const tipG = new THREE.BufferGeometry();
    const P = [], C = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const L = 1, Wd = 0.22;
      const base = [0, 0, 0], tip = [ca * L, 0.55, sa * L], l = [-sa * Wd + ca * 0.35, 0.25, ca * Wd + sa * 0.35], r = [sa * Wd + ca * 0.35, 0.25, -ca * Wd + sa * 0.35];
      P.push(...base, ...l, ...tip, ...base, ...tip, ...r);
      for (const c of [[0.06, 0.18, 0.02], [0.2, 0.42, 0.06], [0.55, 0.72, 0.2], [0.06, 0.18, 0.02], [0.55, 0.72, 0.2], [0.2, 0.42, 0.06]]) C.push(...c);
    }
    tipG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tipG.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    tipG.computeVertexNormals();
    const NT = 9000;
    const tips = new THREE.InstancedMesh(tipG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), NT);
    const h = cushions[0], M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const R = h.geometry.parameters.radius;
    for (let i = 0; i < NT; i++) {
      const u = rnd(), a = rnd() * Math.PI * 2, el = Math.acos(1 - u * 0.98);       // hemisphere (cap)
      const n = new THREE.Vector3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
      const p = n.clone().multiplyScalar(R * (1 + 0.02 * rnd()));
      p.multiply(h.scale); p.applyAxisAngle(up, h.rotation.y); p.add(h.position);
      const nn = n.clone().divide(h.scale).normalize().applyAxisAngle(up, h.rotation.y);
      Qt.setFromUnitVectors(up, nn).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28));
      M.compose(p, Qt, S.setScalar(0.22 + rnd() * 0.22));
      tips.setMatrixAt(i, M);
    }
    tips.castShadow = false; tips.receiveShadow = true;
    g.add(tips);
  }
  // a pot with a plant by the door, for scale and colour
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(16, 12, 30, 32), new THREE.MeshStandardMaterial({ color: new THREE.Color('#A4553A'), roughness: 0.8 }));
  pot.position.set(88, -1, 22); pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
  const leafM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#3E6E2A'), roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(6, 26), leafM);
    l.position.set(88 + (rnd() - 0.5) * 10, 26 + rnd() * 10, 22 + (rnd() - 0.5) * 10);
    l.rotation.set((rnd() - 0.5) * 0.8, rnd() * 6, (rnd() - 0.5) * 0.9); l.castShadow = true; g.add(l);
  }
  return { group: g, MU, cushions, hero: cushions[0] };
}
