// scenes/3d/lib/harbor.js -- New York harbour around the statue (metres; the statue's feet are at PED_TOP).
//   buildIsland(P)    Liberty Island: lawn with paths and trees, a granite sea wall, Fort Wood's eleven-point star,
//                     the concrete foundation and the granite pedestal (rusticated shaft, loggia with columns,
//                     cornice), lamps
//   buildSkyline(P)   lower Manhattan far across the water: towers with lit windows in the haze
//   buildEiffelGhost  the Eiffel Tower (1889) at true scale as a golden wire ghost that rises from the water
import * as THREE from 'three';
import { patch, mulberry, fbm } from './common.js';

export const PED_TOP = 47.0;
export const GROUND = 3.0;

function granite(color, { scale = 1.0, rust = 0 } = {}) {
  return patch(new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.0 }), {
    vHead: 'varying vec3 vWp;',
    fHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vWp * ${scale.toFixed(3)};
          float n = vnoise3(p * 1.7) * 0.5 + vnoise3(p * 6.1) * 0.3 + vnoise3(p * 23.) * 0.2;
          // ashlar courses: horizontal joints every 1.1 m, staggered vertical joints
          float row = p.y / 1.1, ri = floor(row);
          float jx = fract((p.x + p.z) / 2.3 + ri * 0.5);
          float joint = max(1. - smoothstep(0.0, 0.04, abs(fract(row) - 0.02)), 1. - smoothstep(0.0, 0.015, min(jx, 1. - jx)));
          diffuseColor.rgb *= (0.82 + 0.3 * n) * (1. - 0.35 * joint);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.8, 0.76, 0.72), smoothstep(0.6, 0.9, vnoise3(p * 0.4 + 3.)) * 0.5); }`,
    },
  });
}

export function buildIsland(P) {
  const g = new THREE.Group();
  const rnd = mulberry(7);
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const gran = granite('#C7B8A6'), granD = granite('#B2A391'), conc = granite('#A8A49C', { scale: 0.7 }), fortM = granite('#9A8F82');

  // ---- the island: lawn and paths, sea wall
  const shore = (a) => 150 + 22 * Math.sin(a * 2 + 0.6) + 10 * Math.sin(a * 5 + 2.0) + 30 * Math.max(0, Math.cos(a - 2.6)) ;
  {
    const N = 160, shape = new THREE.Shape();
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, r = shore(a); const x = Math.cos(a) * r, z = Math.sin(a) * r; if (i === 0) shape.moveTo(x, z); else shape.lineTo(x, z); }
    const wall = new THREE.ExtrudeGeometry(shape, { depth: GROUND + 3, bevelEnabled: false, curveSegments: 4 });
    wall.rotateX(-Math.PI / 2); wall.translate(0, -3, 0);
    const wm = new THREE.Mesh(wall, granite('#8E857A', { scale: 0.9 })); wm.receiveShadow = true; g.add(wm);
    const lawnG = new THREE.ShapeGeometry(shape, 8); lawnG.rotateX(-Math.PI / 2); lawnG.translate(0, GROUND + 0.02, 0);
    const lawn = new THREE.Mesh(lawnG, patch(new THREE.MeshStandardMaterial({ color: '#4E6E36', roughness: 0.95 }), {
      vHead: 'varying vec3 vWp;', fHead: 'varying vec3 vWp;',
      vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
      frag: { '#include <color_fragment>': `#include <color_fragment>
        { vec2 p = vWp.xz; float n = fbm(p * 0.08) * 0.6 + fbm(p * 0.9) * 0.4;
          diffuseColor.rgb *= 0.75 + 0.5 * n;
          float r = length(p);
          // a promenade round the fort and paths out to the shore
          float prom = smoothstep(7.0, 5.5, abs(r - 74.));
          float a = atan(p.y, p.x); float spokes = smoothstep(3.2, 2.2, abs(fract(a / 6.2832 * 6. + 0.08) - 0.5) * r * 6.2832 / 6.) * step(74., r);
          float edge = smoothstep(8., 3., abs(r - ${'130.'}));
          vec3 pave = vec3(0.62, 0.58, 0.52) * (0.85 + 0.2 * fbm(p * 1.3));
          diffuseColor.rgb = mix(diffuseColor.rgb, pave, clamp(prom + spokes, 0., 1.) * 0.95); }` },
    }));
    lawn.receiveShadow = true; g.add(lawn);
  }

  // ---- Fort Wood: an eleven-point star, 9 m of granite
  {
    const N = 11, Ro = 56, Ri = 41, shape = new THREE.Shape();
    for (let i = 0; i <= N * 2; i++) { const a = i / (N * 2) * Math.PI * 2 + 0.2, r = i % 2 ? Ri : Ro; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (i === 0) shape.moveTo(x, z); else shape.lineTo(x, z); }
    const fg = new THREE.ExtrudeGeometry(shape, { depth: 9.5 - GROUND, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 1 });
    fg.rotateX(-Math.PI / 2); fg.translate(0, GROUND, 0);
    const fort = new THREE.Mesh(fg, fortM); fort.castShadow = fort.receiveShadow = true; g.add(fort);
    // the terrace on top (paved)
    const tg = new THREE.ShapeGeometry(shape); tg.rotateX(-Math.PI / 2); tg.translate(0, 9.5 + 0.41, 0);
    const ter = new THREE.Mesh(tg, granite('#B8AEA0', { scale: 1.5 })); ter.receiveShadow = true; g.add(ter);
  }
  // ---- the foundation (concrete, a stepped frustum) and the pedestal
  {
    const fd = new THREE.Mesh(new THREE.CylinderGeometry(20 / Math.SQRT2 * 1.0, 28 / Math.SQRT2, 10.5, 4, 1), conc);
    fd.rotation.y = Math.PI / 4; fd.position.y = 9.9 + 5.25; fd.castShadow = fd.receiveShadow = true; g.add(fd);
    fd.geometry = fd.geometry.toNonIndexed(); fd.geometry.computeVertexNormals();
    let y = 20.4;
    box(21.5, 1.2, 21.5, granD, 0, y, 0); y += 1.2;
    box(20.0, 3.2, 20.0, gran, 0, y, 0); y += 3.2;                     // the base course
    box(20.8, 0.6, 20.8, granD, 0, y, 0); y += 0.6;
    const shaftH = 12.5;
    box(17.2, shaftH, 17.2, gran, 0, y, 0);                            // the rusticated shaft
    // buttress piers at the corners and a tall arched recess on each face
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(3.4, shaftH + 0.2, 3.4, granD, sx * 7.4, y, sz * 7.4);
    const dark = new THREE.MeshStandardMaterial({ color: '#2A2622', roughness: 0.9 });
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a);
      const rec = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7.5, 0.4), dark); rec.position.set(nx * 8.45, y + 3.0 + 3.75, nz * 8.45); rec.rotation.y = a; g.add(rec);
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 24, 1, false, -Math.PI / 2, Math.PI), dark);
      arch.rotation.set(Math.PI / 2, 0, 0); const ag = new THREE.Group(); ag.add(arch); ag.position.set(nx * 8.45, y + 10.5, nz * 8.45); ag.rotation.y = a; g.add(ag);
      // a medallion row of discs (the shields of the states)
      for (let k = -1; k <= 1; k += 2) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.3, 20), granD); d.rotation.x = Math.PI / 2; const dg = new THREE.Group(); dg.add(d); dg.position.set(nx * 8.7 + nz * k * 4.6, y + 11.0, nz * 8.7 - nx * k * 4.6); dg.rotation.y = a; g.add(dg); }
    }
    y += shaftH;
    box(18.4, 0.8, 18.4, granD, 0, y, 0); y += 0.8;
    // the loggia: a recessed gallery with columns on each face
    box(13.2, 4.2, 13.2, dark, 0, y, 0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(3.0, 4.2, 3.0, gran, sx * 7.0, y, sz * 7.0);
    for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) {
      const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a), off = -4.2 + k * 2.8;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 14), gran); c.position.set(nx * 7.8 + nz * off, y + 2.1, nz * 7.8 - nx * off); c.castShadow = true; g.add(c);
    }
    y += 4.2;
    box(18.8, 1.1, 18.8, granD, 0, y, 0); y += 1.1;                    // cornice
    box(17.0, 0.5, 17.0, gran, 0, y, 0); y += 0.5;
    box(15.6, 2.6, 15.6, gran, 0, y, 0); y += 2.6;                     // the attic
    box(14.6, PED_TOP - y, 14.6, granD, 0, y, 0);                      // the top on which she stands
    // a rail round the top
    const rail = new THREE.MeshStandardMaterial({ color: '#2B2F2C', roughness: 0.6, metalness: 0.6 });
    for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; const r = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.9, 0.08), rail); r.position.set(Math.sin(a) * 7.7, PED_TOP + 0.45, Math.cos(a) * 7.7); r.rotation.y = a; g.add(r); }
  }
  // ---- trees round the fort
  {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const N = 190, mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#3B5A2C', roughness: 0.9 }), N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    let k = 0;
    while (k < N) {
      const a = rnd() * Math.PI * 2, r = 64 + rnd() * 80;
      if (r > shore(a) - 8) continue;
      if (Math.abs(r - 74) < 7) continue;
      const s = 3.2 + rnd() * 3.5;
      m.compose(new THREE.Vector3(Math.cos(a) * r, GROUND + s * 0.9, -Math.sin(a) * r), q, new THREE.Vector3(s, s * 1.15, s));
      mesh.setMatrixAt(k, m); c.setHSL(0.24 + rnd() * 0.06, 0.4, 0.2 + rnd() * 0.08); mesh.setColorAt(k, c); k++;
    }
    mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  }
  return { group: g, shore };
}

export function buildSkyline(P) {
  const g = new THREE.Group();
  const rnd = mulberry(31);
  const N = 260;
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const mat = patch(new THREE.MeshStandardMaterial({ color: '#4A5563', roughness: 0.6, metalness: 0.2 }), {
    vHead: 'varying vec3 vLp; varying vec3 vSc;', fHead: 'varying vec3 vLp; varying vec3 vSc; uniform float uLit;',
    uniforms: { uLit: { value: 0.6 } },
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLp = position; vSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));' },
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      { vec3 p = vLp * vSc; float fl = floor(p.y / 3.6); float col = floor((p.x + p.z) / 2.2);
        float on = step(0.8, fract(sin(fl * 12.9898 + col * 78.233 + vSc.x) * 43758.5453));
        float win = step(0.25, fract(p.y / 3.6)) * step(0.3, fract((p.x + p.z) / 2.2));
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.48) * on * win * uLit * 0.35; }` },
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const u = rnd(), x = (u - 0.5) * 1700, z = (rnd() - 0.5) * 380 - Math.abs(u - 0.5) * 500;
    const core = Math.exp(-sqr((u - 0.42) / 0.16));
    const h = 20 + rnd() * 50 + core * (80 + rnd() * 200) * (rnd() < 0.5 ? 1 : 0.5);
    const w = 18 + rnd() * 30;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rnd() - 0.5) * 0.3);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, w * (0.7 + rnd() * 0.6)));
    mesh.setMatrixAt(i, m); c.setHSL(0.58, 0.08, 0.32 + rnd() * 0.25); mesh.setColorAt(i, c);
  }
  g.add(mesh);
  // the land under it
  const land = new THREE.Mesh(new THREE.BoxGeometry(2400, 6, 900), new THREE.MeshStandardMaterial({ color: '#2E3436', roughness: 1 }));
  land.position.set(0, -2.6, -200); g.add(land);
  return { group: g, mat };
}
const sqr = (v) => v * v;

/** The Eiffel Tower as glowing lines (true scale, 300 m); uGrow 0..1 builds it from the ground up. */
export function buildEiffelGhost() {
  const pts = [], gr = [];
  const w = (y) => 62 * Math.pow(Math.max(0, 1 - y / 312), 2.15) + 1.2;
  const seg = (a, b) => { pts.push(...a, ...b); gr.push(a[1] / 312, b[1] / 312); };
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // each leg: a square column of four chords, from the ground to the second floor, leaning in
  const legW = (y) => Math.max(2.5, 11 * (1 - y / 130));
  const legC = (y) => w(y) - legW(y) * 0.9;
  const NL = 26;
  for (const [sx, sz] of C) {
    for (let k = 0; k < NL; k++) {
      const y0 = k / NL * 116, y1 = (k + 1) / NL * 116;
      const P = (y, cx, cz) => [sx * legC(y) + cx * legW(y) * 0.5, y, sz * legC(y) + cz * legW(y) * 0.5];
      for (const [cx, cz] of C) seg(P(y0, cx, cz), P(y1, cx, cz));
      for (let i = 0; i < 4; i++) { const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4]; seg(P(y0, ax, az), P(y1, bx, bz)); seg(P(y1, ax, az), P(y1, bx, bz)); }
    }
  }
  // the upper shaft: four chords with X bracing
  const NU = 40;
  for (let k = 0; k < NU; k++) {
    const y0 = 116 + k / NU * 160, y1 = 116 + (k + 1) / NU * 160;
    for (let i = 0; i < 4; i++) {
      const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4];
      seg([ax * w(y0), y0, az * w(y0)], [ax * w(y1), y1, az * w(y1)]);
      seg([ax * w(y0), y0, az * w(y0)], [bx * w(y1), y1, bz * w(y1)]);
      seg([bx * w(y0), y0, bz * w(y0)], [ax * w(y1), y1, az * w(y1)]);
    }
  }
  // the floors, the arches between the legs, the top and the mast
  for (const y of [57, 115, 276]) for (let i = 0; i < 4; i++) {
    const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4], e = y === 57 ? w(y) + 4 : w(y) + 2;
    seg([ax * e, y, az * e], [bx * e, y, bz * e]); seg([ax * e, y + 4, az * e], [bx * e, y + 4, bz * e]);
  }
  for (let i = 0; i < 4; i++) {
    const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4];
    for (let k = 0; k < 24; k++) {
      const u0 = k / 24, u1 = (k + 1) / 24;
      const A = (u) => { const x = ax + (bx - ax) * u, z = az + (bz - az) * u; const sp = w(0) - 8; const y = 39 * Math.sin(Math.PI * u) ** 0.7; const e = legC(y) + 3; return [x * e, y, z * e]; };
      seg(A(u0), A(u1));
    }
  }
  seg([0, 276, 0], [0, 312, 0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('aG', new THREE.Float32BufferAttribute(gr, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uGrow: { value: 0 }, uOp: { value: 1 } },
    vertexShader: 'attribute float aG; varying float vG; void main(){ vG = aG; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uGrow, uOp; varying float vG; void main(){ if (vG > uGrow) discard; float front = smoothstep(0.03, 0., uGrow - vG); gl_FragColor = vec4(vec3(1.0, 0.72, 0.32) * (1.6 + 4.0 * front) * uOp, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return { mesh: lines, mat };
}
