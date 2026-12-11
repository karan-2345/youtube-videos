// scenes/3d/lib/tree.js -- a wild colony's home: an old tree trunk with a hollow, cut open like an illustration
// (a slab removed from the front, z > zc, between y = -WIN and y = +WIN), and the forest round it at golden hour.
// Units: centimetres. The trunk's axis is the y axis.
import * as THREE from 'three';
import { patch } from './common.js';
import { MODE } from './comb.js';

export const TREE = { Ro: 25, Ri: 14, zc: 2.0, win: 40, floor: -30, ceil: 31 };

const THERM = (h) => `#include <dithering_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${h.toFixed(2)}), uTherm);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.03, 0.06), uBlue);`;
const WP = { vHead: 'varying vec3 vWP;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;' } };

function barkMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#6B5A48', roughness: 0.95 });
  return patch(m, { uniforms: { ...MODE }, ...WP, fHead: 'varying vec3 vWP; uniform float uTherm, uBlue;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float th = atan(vWP.z, vWP.x) * 25.0;
        float f = fbm(vec2(th * 0.55, vWP.y * 0.045)) ;
        float ridge = smoothstep(0.35, 0.7, fbm(vec2(th * 0.9 + f * 3.0, vWP.y * 0.02)));
        float moss = smoothstep(0.55, 0.8, fbm(vec2(th * 0.3, vWP.y * 0.03) + 7.0)) * smoothstep(-0.2, 0.6, -vWP.x / 25.0 + 0.3);
        diffuseColor.rgb *= mix(0.28, 1.15, ridge) * (0.8 + 0.4 * vnoise(vec2(th * 4.0, vWP.y * 0.8)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.3, 0.1) * (0.6 + 0.5 * ridge), moss * 0.7);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float th = atan(vWP.z, vWP.x) * 25.0; float e = 0.4;
          float h0 = fbm(vec2(th * 0.9, vWP.y * 0.02)), h1 = fbm(vec2((th + e) * 0.9, vWP.y * 0.02));
          normal = normalize(normal + vec3(0.0, 0.0, 0.0) + cross(normal, vec3(0.0, 1.0, 0.0)) * (h1 - h0) * 6.0); }`,
      '#include <dithering_fragment>': THERM(0.12),
    } });
}

function woodMaterial(side = false) {
  const m = new THREE.MeshStandardMaterial({ color: '#C79A62', roughness: 0.8, side: side ? THREE.DoubleSide : THREE.FrontSide });
  return patch(m, { uniforms: { ...MODE }, ...WP, fHead: 'varying vec3 vWP; uniform float uTherm, uBlue;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float r = length(vWP.xz) + 0.6 * fbm(vWP.xz * 0.15 + vWP.y * 0.01);
        float ring = 0.5 + 0.5 * sin(r * 3.2 + 1.5 * fbm(vec2(r * 0.4, vWP.y * 0.05)));
        float heart = smoothstep(23.5, 21.0, r);
        vec3 c = mix(vec3(0.7, 0.49, 0.29), vec3(0.44, 0.28, 0.15), ring * 0.65);
        c = mix(c, c * vec3(0.82, 0.7, 0.58), heart * 0.5);
        float barkEdge = smoothstep(23.6, 24.4, r);
        c = mix(c, vec3(0.25, 0.18, 0.12), barkEdge);
        float grain = vnoise(vec2(r * 9.0, vWP.y * 0.35)) * 0.12;
        float rot = smoothstep(15.6, 14.0, r) * 0.6;
        c = mix(c * (0.92 + grain), vec3(0.24, 0.13, 0.06), rot);
        diffuseColor.rgb = c;`,
      '#include <dithering_fragment>': THERM(0.14),
    } });
}

function cavityMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#3B2414', roughness: 0.55, side: THREE.BackSide });
  return patch(m, { uniforms: { ...MODE }, ...WP, fHead: 'varying vec3 vWP; uniform float uTherm, uBlue;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float n = fbm(vec2(atan(vWP.z, vWP.x) * 9.0, vWP.y * 0.12));
        diffuseColor.rgb = mix(vec3(0.16, 0.08, 0.04), vec3(0.45, 0.2, 0.07), n);  // propolis varnish`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = 0.35 + 0.4 * fbm(vWP.xy * 0.3);',
      '#include <dithering_fragment>': THERM(0.2),
    } });
}

/** The cut trunk. Returns { group }. */
export function buildTrunk() {
  const { Ro, Ri, zc, win, floor, ceil } = TREE;
  const group = new THREE.Group();
  const bark = barkMaterial(), wood = woodMaterial(), cav = cavityMaterial();
  const lump = (th, y) => 1 + 0.035 * Math.sin(th * 5 + y * 0.02) + 0.02 * Math.sin(th * 11 + y * 0.05 + 1);
  // outer bark: rings of vertices; inside the window only the back arc (z < zc)
  function shell(y0, y1, r0, thA, thB, ny, nth, inward = false, lumpy = true) {
    const pos = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nth; i++) {
      const th = thA + (thB - thA) * i / nth, y = y0 + (y1 - y0) * j / ny;
      const rr = r0 * (lumpy ? lump(th, y) : 1) * (1 + (y < -70 ? 0.25 * ((-70 - y) / 50) ** 2 : 0));
      pos.push(rr * Math.cos(th), y, rr * Math.sin(th));
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nth; i++) {
      const a = j * (nth + 1) + i, b = a + nth + 1;
      if (inward) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const aO = Math.asin(zc / Ro), aI = Math.asin(zc / Ri);
  // the window's removed arc is (aO, PI - aO); a little extra so the bark meets the cut face cleanly
  group.add(new THREE.Mesh(shell(-130, -win, Ro, 0, Math.PI * 2, 30, 120), bark));
  group.add(new THREE.Mesh(shell(win, 260, Ro, 0, Math.PI * 2, 50, 120), bark));
  group.add(new THREE.Mesh(shell(-win, win, Ro, Math.PI - aO, Math.PI * 2 + aO, 30, 110), bark));
  // cut face (z = zc): an outer rectangle minus the cavity
  const xo = Math.sqrt(Ro * Ro - zc * zc) * 0.995, xi = Math.sqrt(Ri * Ri - zc * zc);
  const fs = new THREE.Shape();
  fs.moveTo(-xo, -win); fs.lineTo(xo, -win); fs.lineTo(xo, win); fs.lineTo(-xo, win); fs.lineTo(-xo, -win);
  const hole = new THREE.Path();
  const N = 40;
  // the hole: the cavity's section, a tall rounded opening
  for (let k = 0; k <= N; k++) {
    const u = k / N * Math.PI * 2;
    const x = xi * Math.sign(Math.cos(u)) * Math.pow(Math.abs(Math.cos(u)), 0.35);
    const ymid = (ceil + floor) / 2, hy = (ceil - floor) / 2;
    const y = ymid + hy * Math.sign(Math.sin(u)) * Math.pow(Math.abs(Math.sin(u)), 0.5);
    k === 0 ? hole.moveTo(x, y) : hole.lineTo(x, y);
  }
  fs.holes.push(hole);
  const face = new THREE.Mesh(new THREE.ShapeGeometry(fs, 8), wood);
  face.position.z = zc; group.add(face);
  // top and bottom of the window: circular segments of solid wood
  function segmentGeo(r, y, up) {
    const s = new THREE.Shape(), a0 = Math.asin(zc / r);
    s.moveTo(r * Math.cos(a0), zc);
    for (let k = 1; k <= 40; k++) { const a = a0 + (Math.PI - 2 * a0) * k / 40; s.lineTo(r * Math.cos(a), r * Math.sin(a)); }
    const g = new THREE.ShapeGeometry(s, 8);
    g.rotateX(Math.PI / 2);                 // shape (x, y) -> (x, 0, y)
    if (!up) g.scale(1, 1, 1);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, y);
    if (up) g.index.array.reverse();
    g.computeVertexNormals();
    return g;
  }
  group.add(new THREE.Mesh(segmentGeo(Ro, win, false), wood));
  group.add(new THREE.Mesh(segmentGeo(Ro, -win, true), wood));
  // the cavity: wall (back arc), floor, ceiling
  const cavWall = new THREE.Mesh(shell(floor, ceil, Ri, Math.PI - aI, Math.PI * 2 + aI, 24, 64, false, false), cav);
  group.add(cavWall);
  const floorM = cavityMaterial(); floorM.side = THREE.FrontSide;
  for (const [y, up] of [[floor, true], [ceil, false]]) {
    const s = new THREE.Shape();
    for (let k = 0; k <= 48; k++) {
      const a = (Math.PI - aI) + (Math.PI + 2 * aI) * k / 48;
      k ? s.lineTo(Ri * Math.cos(a), Ri * Math.sin(a)) : s.moveTo(Ri * Math.cos(a), Ri * Math.sin(a));
    }
    const g = new THREE.ShapeGeometry(s, 6); g.rotateX(Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, y);
    if (up) g.index.array.reverse();
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, floorM));
  }
  // debris on the cavity floor (wax crumbs, old cappings)
  group.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = true; } });
  return { group, mats: { bark, wood, cav } };
}

// ---------------------------------------------------------------- the forest at golden hour
export function buildForest() {
  const group = new THREE.Group();
  // sky / haze dome
  const skyM = new THREE.ShaderMaterial({
    uniforms: { uTherm: MODE.uTherm, uBlue: MODE.uBlue, uSun: { value: new THREE.Vector3(-0.55, 0.32, -0.77).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform float uTherm, uBlue; uniform vec3 uSun; varying vec3 vD;
      void main(){
        float y = vD.y;
        vec3 c = mix(vec3(0.66, 0.42, 0.19), vec3(0.035, 0.065, 0.05), smoothstep(-0.02, 0.4, y));
        c = mix(c, vec3(0.07, 0.06, 0.035), smoothstep(0.0, -0.3, y));
        float s = max(dot(vD, uSun), 0.0);
        c += vec3(1.0, 0.75, 0.42) * (pow(s, 8.0) * 0.9 + pow(s, 200.0) * 6.0);
        c = mix(c, vec3(0.1), uTherm); c = mix(c, vec3(0.008, 0.02, 0.04), uBlue);
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 16), skyM);
  sky.renderOrder = -10; group.add(sky);
  // ground: leaf litter
  const gm = new THREE.MeshStandardMaterial({ color: '#5A4430', roughness: 0.95 });
  patch(gm, { uniforms: { ...MODE }, ...WP, fHead: 'varying vec3 vWP; uniform float uTherm, uBlue;', frag: {
    '#include <color_fragment>': `#include <color_fragment>
      float n = fbm(vWP.xz * 0.05), m2 = fbm(vWP.xz * 0.4 + 3.0);
      diffuseColor.rgb = mix(vec3(0.14, 0.09, 0.045), vec3(0.4, 0.26, 0.12), n) * (0.7 + 0.5 * m2);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.32, 0.12), smoothstep(0.55, 0.75, fbm(vWP.xz * 0.02 + 9.0)) * 0.6);`,
    '#include <dithering_fragment>': `#include <dithering_fragment>
      { float d = length(vWP.xz); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.36, 0.27, 0.15), (1.0 - exp(-d / 2600.0)) * 0.8); }
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.1), uTherm); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.03, 0.06), uBlue);` } });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(6000, 64), gm);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -128; ground.receiveShadow = true; group.add(ground);
  // distant trunks (soft, hazy): instanced tapered cylinders
  const trunkM = new THREE.MeshStandardMaterial({ color: '#3A2E24', roughness: 1 });
  patch(trunkM, { uniforms: { ...MODE }, ...WP, fHead: 'varying vec3 vWP; uniform float uTherm, uBlue;', frag: {
    '#include <dithering_fragment>': `#include <dithering_fragment>
      { float d = length(vWP.xz); float haze = 1.0 - exp(-d / 2200.0);
        float th = atan(vWP.z, vWP.x) * 400.0;
        gl_FragColor.rgb *= 0.55 + 0.6 * smoothstep(0.3, 0.7, vnoise(vec2(th * 0.08, vWP.y * 0.01)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.33, 0.19), haze * 0.8); }
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.1), uTherm); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.008, 0.02, 0.04), uBlue);` } });
  const NT = 90;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.85, 1, 1, 14, 1, true), trunkM, NT);
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const m4 = new THREE.Matrix4();
  for (let k = 0; k < NT; k++) {
    const a = r() * Math.PI * 2, d = 180 + r() * r() * 2800;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > 0 && Math.abs(x) < 300) { k--; continue; }
    const rad = 12 + r() * 30;
    m4.compose(new THREE.Vector3(x, 900 - 128, z), new THREE.Quaternion(), new THREE.Vector3(rad, 1800, rad));
    trunks.setMatrixAt(k, m4);
  }
  group.add(trunks);
  // light shafts and floating motes
  const shaftM = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 1 }, uTherm: MODE.uTherm, uBlue: MODE.uBlue },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uOp, uTherm, uBlue; varying vec2 vUv;
      void main(){ float s = sin(vUv.x * 3.14159); float a = s * s * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        a *= 0.55 + 0.45 * sin(vUv.x * 23.0 + uT * 0.3) * sin(vUv.x * 7.0 - uT * 0.2);
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * a * 0.22 * uOp * (1.0 - uTherm) * (1.0 - uBlue), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const shafts = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(60 + k * 25, 900), shaftM);
    p.position.set(-180 + k * 95, 150, -120 - k * 60);
    p.rotation.set(0, 0.3, -0.55);
    shafts.add(p);
  }
  group.add(shafts);
  return { group, sky, skyM, shaftM, trunks };
}

/** Floating motes (pollen, dust) catching the light: additive points around a centre. */
export function motes(n, radius, { size = 5, color = '#FFD9A0', seed = 3 } = {}) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let k = 0; k < n; k++) { pos[3 * k] = (r() - 0.5) * 2 * radius; pos[3 * k + 1] = (r() - 0.5) * 2 * radius; pos[3 * k + 2] = (r() - 0.5) * 2 * radius; ph[k] = r() * 100; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uPer: { value: 60 }, uSize: { value: size }, uCol: { value: new THREE.Color(color) }, uOp: { value: 1 }, uR: { value: radius }, uTherm: MODE.uTherm },
    vertexShader: `attribute float ph; uniform float uT, uPer, uSize, uR; varying float vA;
      void main(){ vec3 p = position; float w = 6.2831853 * uT / uPer;
        p += vec3(sin(w * 2.0 + ph), sin(w * 3.0 + ph * 1.3), cos(w * 2.0 + ph * 0.7)) * uR * 0.08;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * 300.0 / -mv.z; vA = 0.5 + 0.5 * sin(w * 5.0 + ph * 3.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uOp, uTherm; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uCol * a * vA * uOp * (1.0 - uTherm), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false;
  return p;
}
