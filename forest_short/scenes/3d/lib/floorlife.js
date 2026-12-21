// scenes/3d/lib/floorlife.js -- what lies on a British Columbia forest floor: sword ferns, moss cushions, Douglas-fir
// cones, twigs, fallen bigleaf-maple leaves, fly agarics (red caps, white warts, gills) and dust motes in the light.
import * as THREE from 'three';
import { patch, mulberry, vnoise as jvn } from './common.js';
import { floorY } from './soil.js';
import { taperTube, mergeGeos } from './trees.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------------------------------------------------------------- ferns
function fernTexture() {
  return canvasTex(256, 1024, (g, W, H) => {
    const R = mulberry(5);
    g.strokeStyle = '#4c6a1e'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 20); g.stroke();
    for (let i = 0; i < 46; i++) {
      const u = i / 46, y = H - 30 - u * (H - 60), len = (W * 0.46) * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) * (0.95 + 0.1 * R());
      for (const s of [-1, 1]) {
        const ang = s * (1.25 - 0.25 * u), x0 = W / 2, y0 = y;
        const x1 = x0 + Math.sin(ang) * len, y1 = y0 - Math.cos(ang) * len * 0.35 - 14;
        const grd = g.createLinearGradient(x0, y0, x1, y1);
        grd.addColorStop(0, '#2f5a14'); grd.addColorStop(1, `rgb(${70 + 30 * R()},${120 + 30 * R()},${30})`);
        g.fillStyle = grd;
        g.beginPath(); g.moveTo(x0, y0 - 5); g.quadraticCurveTo((x0 + x1) / 2, y0 - 16 - len * 0.12, x1, y1);
        g.quadraticCurveTo((x0 + x1) / 2, y0 + 6, x0, y0 + 6); g.fill();
        g.strokeStyle = 'rgba(30,50,10,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
    }
  });
}
function frondGeo() {
  const nx = 2, ny = 14, pos = [], uv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx - 0.5, v = j / ny;
    // the frond rises then arches over and droops at the tip
    const y = Math.sin(v * 1.9) * 0.62, z = v * 0.78 - 0.3 * v * v * v, cup = 0.08 * u * u * 4 * v;
    pos.push(u * 0.26, y + cup, z); uv.push(u + 0.5, v);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function buildFerns(spots, seed = 11) {
  const R = mulberry(seed), mats = [];
  for (const sp of spots) {
    const n = sp.n ?? 16;
    for (let k = 0; k < n; k++) {
      const az = (k / n) * Math.PI * 2 + R() * 0.4, s = sp.s * (0.7 + 0.45 * R());
      const m = new THREE.Matrix4().compose(V3(sp.x, floorY(sp.x, sp.z) - 0.01, sp.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1 * R(), az, 0, 'YXZ')), V3(s, s * (0.8 + 0.3 * R()), s));
      mats.push(m);
    }
  }
  const mat = new THREE.MeshStandardMaterial({ map: fernTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, color: 0xc8d8b0 });
  patch(mat, {
    vHead: 'varying vec2 vFU;', fHead: 'varying vec2 vFU;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvFU = uv;' },
    frag: { '#include <lights_fragment_end>': `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        { vec3 L = directionalLights[0].direction; vec3 V = normalize(vViewPosition);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * pow(max(dot(V, L), 0.), 4.) * 0.9 * vec3(0.8, 1.1, 0.35); }
      #endif` },
  });
  mat.customProgramCacheKey = () => 'fern1';
  const mesh = new THREE.InstancedMesh(frondGeo(), mat, mats.length);
  mats.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- moss cushions
export function buildMoss(spots, seed = 12) {
  const geo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V3(p.getX(i), p.getY(i), p.getZ(i));
    const k = 1 + 0.18 * (jvn(v.x * 3 + 2, v.z * 3 + v.y * 2) - 0.5) + 0.06 * (jvn(v.x * 11, v.z * 11 + 4) - 0.5);
    p.setXYZ(i, v.x * k, Math.max(0, v.y * k * 0.55 - 0.02), v.z * k);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  patch(mat, {
    vHead: 'varying vec3 vMW;', fHead: 'varying vec3 vMW;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvMW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float f = vnoise(vMW.xz * 160. + vMW.y * 90.), g = vnoise(vMW.xz * 14.);
        vec3 c = mix(vec3(0.05, 0.10, 0.02), vec3(0.22, 0.32, 0.06), 0.35 * g + 0.65 * f);
        c = mix(c, vec3(0.55, 0.5, 0.15), smoothstep(0.8, 0.95, vnoise(vMW.xz * 40.)) * 0.5);   // dry tips
        diffuseColor.rgb *= c;`,
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        { float fr = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 2.);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * fr * 0.8 * vec3(0.8, 1.0, 0.5); }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 vp = -vViewPosition; float h = vnoise(vMW.xz * 160. + vMW.y * 90.);
          vec3 dpx = dFdx(vp), dpy = dFdy(vp); float dhx = dFdx(h), dhy = dFdy(h);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2) * 0.25); }`,
    },
  });
  mat.customProgramCacheKey = () => 'moss1';
  const R = mulberry(seed);
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach((s, i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(V3(s.x, floorY(s.x, s.z) - 0.01, s.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6, 0)), V3(s.r, s.h ?? s.r, s.r * (0.8 + 0.4 * R()))));
  });
  mesh.receiveShadow = true; mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- cones, twigs, leaves
export function buildCones(spots, seed = 13) {
  const prof = []; for (let i = 0; i <= 16; i++) { const u = i / 16; prof.push(new THREE.Vector2(0.018 * Math.sin(Math.PI * Math.pow(u, 0.8)) + 0.001, u * 0.075)); }
  const geo = new THREE.LatheGeometry(prof, 20); geo.rotateZ(Math.PI / 2); geo.translate(0.037, 0, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  patch(mat, {
    vHead: 'varying vec3 vCP;', fHead: 'varying vec3 vCP;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvCP = position;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float a = atan(vCP.z, vCP.y), s = fract(a * 1.6 + vCP.x * 95.), s2 = fract(-a * 2.6 + vCP.x * 140.);
      float sc = smoothstep(0.0, 0.3, min(s, s2)) ;
      vec3 c = mix(vec3(0.12, 0.06, 0.03), vec3(0.48, 0.29, 0.16), sc);
      c = mix(c, vec3(0.62, 0.5, 0.35), smoothstep(0.8, 1.0, max(s, s2)) * 0.5);    // bract tips
      diffuseColor.rgb *= c;` },
  });
  mat.customProgramCacheKey = () => 'cone1';
  const R = mulberry(seed), mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach((s, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(V3(s.x, floorY(s.x, s.z) + 0.012, s.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 0.3, R() * 6.3, 0.1 * R())), V3(1, 1, 1).multiplyScalar(0.85 + 0.35 * R()))));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

export function buildTwigs(spots, seed = 14) {
  const R = mulberry(seed), geos = [];
  for (const s of spots) {
    const a = R() * Math.PI * 2, L = s.l ?? 0.2 + 0.4 * R();
    const pts = [], radii = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; const x = s.x + Math.cos(a) * L * u, z = s.z + Math.sin(a) * L * u; pts.push(V3(x + 0.01 * Math.sin(u * 9), floorY(x, z) + 0.006, z)); radii.push(0.006 * (1 - 0.6 * u) + 0.001); }
    geos.push(taperTube(pts, radii, { radial: 5 }));
    for (let k = 0; k < 2; k++) {
      const i = 3 + Math.floor(R() * 5), b = a + (R() < 0.5 ? 0.7 : -0.7), l2 = L * 0.3;
      const q = [pts[i].clone(), pts[i].clone().add(V3(Math.cos(b) * l2, 0.01, Math.sin(b) * l2))];
      geos.push(taperTube(q, [0.003, 0.001], { radial: 4 }));
    }
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 });
  const mesh = new THREE.Mesh(mergeGeos(geos), mat); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

function leafTexture() {
  return canvasTex(256, 256, (g, W, H) => {
    // a bigleaf maple leaf: five lobes, autumn brown-gold, veins
    const R = mulberry(8);
    g.translate(W / 2, H * 0.62);
    const lobe = (ang, len) => { g.save(); g.rotate(ang); g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(-len * 0.35, -len * 0.2, -len * 0.3, -len * 0.75, 0, -len); g.bezierCurveTo(len * 0.3, -len * 0.75, len * 0.35, -len * 0.2, 0, 0); g.fill(); g.restore(); };
    const grd = g.createRadialGradient(0, 0, 4, 0, -30, 130); grd.addColorStop(0, '#8a5a1e'); grd.addColorStop(0.6, '#b07a2a'); grd.addColorStop(1, '#6a3c16');
    g.fillStyle = grd;
    for (const [a, l] of [[0, 120], [-1.1, 100], [1.1, 100], [-2.1, 62], [2.1, 62]]) lobe(a, l);
    g.strokeStyle = 'rgba(60,35,12,0.8)'; g.lineWidth = 2.5;
    for (const [a, l] of [[0, 110], [-1.1, 90], [1.1, 90], [-2.1, 52], [2.1, 52]]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); g.stroke(); }
    g.fillStyle = 'rgba(40,25,10,0.35)';
    for (let i = 0; i < 20; i++) { g.beginPath(); g.arc((R() - 0.5) * 140, -R() * 110, 2 + 5 * R(), 0, 7); g.fill(); }
    g.strokeStyle = '#5a3a18'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 60); g.stroke();
  });
}
export function buildLeaves(spots, seed = 15) {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 6); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.12 * (x * x + z * z) + 0.05 * Math.sin(x * 6)); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  const R = mulberry(seed), mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach((s, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(V3(s.x, floorY(s.x, s.z) + 0.008, s.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.3, R() * 6.3, (R() - 0.5) * 0.3)), V3(1, 1, 1).multiplyScalar(s.s ?? 0.16 + 0.1 * R()))));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- fly agaric (Amanita muscaria), a mycorrhizal partner of firs and birches
export function buildAgarics(spots, seed = 16) {
  const g = new THREE.Group(), R = mulberry(seed);
  const capProf = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24, a = u * Math.PI * 0.5; capProf.push(new THREE.Vector2(Math.sin(a) * 1.0 + 0.0001, Math.cos(a) * 0.55 - 0.04 * u)); }
  capProf.push(new THREE.Vector2(0.98, -0.03), new THREE.Vector2(0.6, -0.08), new THREE.Vector2(0.12, -0.1));
  const capGeo = new THREE.LatheGeometry(capProf.reverse(), 48);
  const stemProf = [[0.32, 0], [0.42, 0.05], [0.38, 0.14], [0.22, 0.24], [0.2, 0.6], [0.19, 0.9], [0.2, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const stemGeo = new THREE.LatheGeometry(stemProf, 24);
  const ringProf = [[0.2, 0.78], [0.3, 0.74], [0.34, 0.68], [0.33, 0.66], [0.21, 0.72]].map(([r, y]) => new THREE.Vector2(r, y));
  const ringGeo = new THREE.LatheGeometry(ringProf, 24);
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  patch(capMat, {
    vHead: 'varying vec3 vAP;', fHead: 'varying vec3 vAP;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvAP = position;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 p = vAP; float top = smoothstep(-0.06, 0.02, p.y);
      vec3 red = mix(vec3(0.75, 0.05, 0.02), vec3(0.95, 0.35, 0.05), smoothstep(0.1, 0.9, length(p.xz)));
      // warts: pale flecks on a cell grid
      vec2 q = p.xz * 7.0; vec2 c = floor(q); vec2 f = fract(q) - 0.5;
      vec2 o = vec2(fract(sin(dot(c, vec2(12.9, 78.2))) * 43758.5), fract(sin(dot(c, vec2(39.3, 11.1))) * 24634.6)) - 0.5;
      float wart = smoothstep(0.2, 0.12, length(f - o * 0.5)) * step(0.3, fract(sin(dot(c, vec2(7.1, 3.3))) * 9123.1));
      vec3 c1 = mix(red, vec3(0.95, 0.9, 0.78), wart * top);
      // gills underneath
      float gill = 0.6 + 0.4 * smoothstep(0.3, 0.7, abs(fract(atan(p.z, p.x) * 30.) - 0.5) * 2.);
      c1 = mix(vec3(0.92, 0.88, 0.8) * gill, c1, top);
      diffuseColor.rgb *= c1;` },
  });
  capMat.customProgramCacheKey = () => 'agaric1';
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xEDE6D6, roughness: 0.7 });
  for (const s of spots) {
    const m = new THREE.Group();
    const h = s.h * (0.9 + 0.2 * R()), r = s.r;
    const stem = new THREE.Mesh(stemGeo, stemMat); stem.scale.set(r * 0.9, h, r * 0.9);
    const ring = new THREE.Mesh(ringGeo, stemMat); ring.scale.set(r * 0.9, h, r * 0.9);
    const cap = new THREE.Mesh(capGeo, capMat); cap.scale.set(r, r * (s.open ?? 0.8), r); cap.position.y = h * 0.98;
    cap.rotation.set((R() - 0.5) * 0.25, R() * 6, (R() - 0.5) * 0.25);
    for (const o of [stem, ring, cap]) { o.castShadow = true; o.receiveShadow = true; m.add(o); }
    m.position.set(s.x, floorY(s.x, s.z) - 0.01, s.z); m.rotation.z = (R() - 0.5) * 0.15;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- dust motes and spores drifting in the light
export function buildMotes({ n = 1400, box = [[-6, 0.05, -10], [6, 4, 1]], seed = 17, size = 0.012 } = {}) {
  const R = mulberry(seed), pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = box[0][k] + (box[1][k] - box[0][k]) * R();
    ph[i] = R();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  geo.boundingSphere = new THREE.Sphere(V3(0, 0, 0), 1e4);
  const U = { uTime: { value: 0 }, uSize: { value: size }, uSun: { value: V3(-0.4, 0.5, -0.75).normalize() }, uAmt: { value: 1 }, uPixH: { value: 1920 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute float aPh; uniform float uTime, uSize, uAmt, uPixH; uniform vec3 uSun; varying float vI;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.21 + aPh * 40.) * 0.08, sin(uTime * 0.13 + aPh * 17.) * 0.05 + 0.02 * uTime * (aPh - 0.3), cos(uTime * 0.17 + aPh * 23.) * 0.08);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.);
        vec3 V = normalize(-mv.xyz); vec3 Lv = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
        float fw = pow(max(dot(-V, Lv), 0.), 3.);            // forward scattering: bright when the sun is behind them
        vI = (0.25 + 2.5 * fw) * uAmt * (0.4 + 0.6 * fract(aPh * 13.7));
        gl_Position = projectionMatrix * mv;
        gl_PointSize = mv.z > -0.3 ? 0. : min(26., uSize * uPixH / -mv.z * (0.6 + aPh));
      }`,
    fragmentShader: `varying float vI; void main(){ vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 18.); gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * vI * a, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return { points: new THREE.Points(geo, mat), U };
}

// ---------------------------------------------------------------- fir needles scattered on the floor (instanced slivers)
export function buildNeedles({ n = 6000, x = [-1.5, 2.2], z = [-1.8, -0.02], seed = 18 } = {}) {
  const geo = new THREE.BoxGeometry(0.026, 0.0012, 0.0016);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const R = mulberry(seed), mesh = new THREE.InstancedMesh(geo, mat, n), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const xx = x[0] + (x[1] - x[0]) * R(), zz = z[0] + (z[1] - z[0]) * Math.pow(R(), 0.7);
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(V3(xx, floorY(xx, zz) + 0.003 + 0.004 * R(), zz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.3, R() * 6.3, (R() - 0.5) * 0.3)), V3(0.7 + 0.6 * R(), 1, 1)));
    const k = R();
    c.setRGB(0.22 + 0.25 * k, 0.12 + 0.12 * k, 0.05 + 0.04 * k); if (R() < 0.12) c.setRGB(0.25, 0.3, 0.08);
    mesh.setColorAt(i, c);
  }
  mesh.receiveShadow = true; mesh.castShadow = false;
  return mesh;
}

// ---------------------------------------------------------------- light shafts through the canopy (camera-facing about their axis)
export function buildShafts(list, sunDir) {
  const g = new THREE.Group(), mats = [];
  const geo = new THREE.PlaneGeometry(1, 1, 1, 8); geo.translate(0, -0.5, 0);
  for (const s of list) {
    const U = { uAmt: { value: s.a ?? 1 }, uTime: { value: 0 }, uSeed: { value: s.seed ?? Math.random() } };
    const mat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
      fragmentShader: `uniform float uAmt, uTime, uSeed; varying vec2 vU; varying vec3 vW;
        void main(){
          float x = (vU.x - 0.5) * 2.;
          float across = exp(-x * x * 3.5);
          float along = smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.55, vU.y);
          float flick = 0.75 + 0.25 * sin(uTime * 0.6 + uSeed * 20. + vU.x * 3.);
          float ground = smoothstep(-0.05, 1.2, vW.y);
          gl_FragColor = vec4(vec3(1.0, 0.78, 0.48) * across * along * flick * ground * uAmt * 0.16, 1.);
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.userData = { base: V3(s.x, s.y ?? 0, s.z), w: s.w, L: s.L ?? 40 };
    m.frustumCulled = false;
    g.add(m); mats.push(U);
  }
  const up = sunDir.clone().normalize();
  return {
    group: g, mats,
    face(cam, t) {
      for (const m of g.children) {
        const { base, w, L } = m.userData;
        const top = base.clone().addScaledVector(up, L);
        m.position.copy(top);
        // y axis along the shaft (down toward the ground point), x axis facing the camera
        const yAx = up.clone().negate();
        const toCam = cam.position.clone().sub(top); toCam.sub(yAx.clone().multiplyScalar(toCam.dot(yAx))).normalize();
        const xAx = yAx.clone().cross(toCam).normalize();
        const zAx = xAx.clone().cross(yAx).normalize();
        m.matrix.makeBasis(xAx.multiplyScalar(w), yAx.clone().multiplyScalar(-L), zAx);
        m.matrix.setPosition(top); m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true;
        m.material.uniforms.uTime.value = t;
      }
    },
  };
}

// ---------------------------------------------------------------- a burst of dust and litter where a boot lands (walker time)
export function buildPuff({ n = 220, seed = 19 } = {}) {
  const R = mulberry(seed), pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, sp = 0.25 + 0.9 * R() ** 2;
    pos.set([(R() - 0.5) * 0.24, 0.005, (R() - 0.5) * 0.1], i * 3);
    vel.set([Math.cos(a) * sp, 0.25 + 0.9 * R(), Math.sin(a) * sp * 0.5], i * 3); ph[i] = R();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  geo.boundingSphere = new THREE.Sphere(V3(0, 0, 0), 1e4);
  const U = { uAge: { value: -1 }, uPixH: { value: 1920 }, uAmt: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aVel; attribute float aPh; uniform float uAge, uPixH, uAmt; varying float vI;
      void main(){
        float a = max(uAge, 0.);
        float drag = (1. - exp(-a * 3.)) / 3.;
        vec3 p = position + aVel * drag * (0.5 + aPh) * 0.6 + vec3(0., -0.6 * a * a * step(0.5, aPh), 0.);
        p.y = max(p.y, 0.002);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.);
        vI = uAge < 0. ? 0. : uAmt * exp(-a * 1.4) * smoothstep(0., 0.05, a) * (0.3 + 0.7 * aPh);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = mv.z > -0.05 ? 0. : min(30., (0.004 + 0.01 * aPh) * uPixH / -mv.z);
      }`,
    fragmentShader: 'varying float vI; void main(){ vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 14.); gl_FragColor = vec4(vec3(1.0, 0.82, 0.55) * vI * a * 0.9, 1.); }',
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return { points: pts, U };
}
