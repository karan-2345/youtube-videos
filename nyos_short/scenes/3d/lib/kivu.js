// scenes/3d/lib/kivu.js -- the ending: a night Earth (Natural Earth land, procedural city lights, a thin blue
// atmosphere) with an arc from Lake Nyos to Lake Kivu; and Lake Kivu itself at night, 1 unit = 100 m, heights x3:
// the rift mountains, Nyiragongo glowing to the north, the shore lights of Goma, Gisenyi, Bukavu and the villages,
// the lake's deep gas glowing cyan, and Lake Nyos drawn to the same scale for comparison. The outline is simplified.
import * as THREE from 'three';
import { NOISE, mulberry, fbm } from './common.js';

// ------------------------------------------------------------------ geography
const LON0 = 29.1, LAT0 = -2.09;
export const ll2xz = (lon, lat) => [(lon - LON0) * 1112.5, -(lat - LAT0) * 1106];
const SHRINK = 0.97;                     // the hand-drawn outline came out ~6% too big: pull it in
function poly(pts) {
  const p = pts.map(([lo, la]) => ll2xz(lo, la));
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
  return p.map(([x, z]) => [cx + (x - cx) * SHRINK, cz + (z - cz) * SHRINK]);
}
const OUTER = poly([[29.22, -1.685], [29.27, -1.70], [29.30, -1.78], [29.28, -1.86], [29.33, -1.95], [29.36, -2.03], [29.32, -2.10], [29.30, -2.18],
  [29.22, -2.25], [29.15, -2.30], [29.10, -2.37], [29.02, -2.42], [28.96, -2.47], [28.91, -2.49], [28.86, -2.50], [28.85, -2.45], [28.88, -2.38],
  [28.90, -2.30], [28.92, -2.20], [28.90, -2.12], [28.93, -2.05], [28.97, -1.97], [29.0, -1.88], [29.02, -1.78], [29.03, -1.68], [29.06, -1.62],
  [29.10, -1.64], [29.15, -1.67]]);
const ISLAND = poly([[29.05, -1.95], [29.09, -1.98], [29.10, -2.07], [29.08, -2.16], [29.05, -2.22], [29.02, -2.18], [29.03, -2.08], [29.03, -2.0]]);
export const TOWNS = {
  goma: { ll: [29.23, -1.675], r: 45, w: 1.0 }, gisenyi: { ll: [29.265, -1.695], r: 28, w: 0.8 }, bukavu: { ll: [28.855, -2.505], r: 40, w: 1.0 },
  cyangugu: { ll: [28.905, -2.485], r: 20, w: 0.7 }, kibuye: { ll: [29.355, -2.06], r: 14, w: 0.6 }, kalehe: { ll: [28.905, -2.11], r: 12, w: 0.5 },
  sake: { ll: [29.04, -1.575], r: 14, w: 0.5 }, minova: { ll: [29.02, -1.70], r: 12, w: 0.45 },
};
export const NYIRA = ll2xz(29.25, -1.52);           // Nyiragongo
export const NYOS_AT = [150, -150];                  // where Lake Nyos is drawn, to scale, for the comparison
const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l));
  const ex = ax + dx * u - px, ez = az + dz * u - pz;
  return Math.sqrt(ex * ex + ez * ez);
};
function inside(P, x, z) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
/** Signed distance to the shore (units): negative on the water, positive on land. */
export function shoreSD(x, z) {
  let d = 1e9;
  for (const P of [OUTER, ISLAND]) for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, z, P[j][0], P[j][1], P[i][0], P[i][1]));
  const wet = inside(OUTER, x, z) && !inside(ISLAND, x, z);
  return wet ? -d : d;
}
const DOMK = 1300, NSD = 384;
function sdGrid() {
  const g = new Float32Array(NSD * NSD);
  for (let j = 0; j < NSD; j++) for (let i = 0; i < NSD; i++) {
    const x = -DOMK + (2 * DOMK) * (i / (NSD - 1)), z = -DOMK + (2 * DOMK) * (j / (NSD - 1));
    g[j * NSD + i] = shoreSD(x, z) + 14 * (fbm(x * 0.012 + 2, z * 0.012, 4) - 0.5) + 6 * (fbm(x * 0.045, z * 0.045 + 7, 3) - 0.5);
  }
  const at = (x, z) => {
    const fx = (x + DOMK) / (2 * DOMK) * (NSD - 1), fz = (z + DOMK) / (2 * DOMK) * (NSD - 1);
    const i = Math.max(0, Math.min(NSD - 2, Math.floor(fx))), j = Math.max(0, Math.min(NSD - 2, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const a = g[j * NSD + i], b = g[j * NSD + i + 1], c = g[(j + 1) * NSD + i], d = g[(j + 1) * NSD + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  return { g, at };
}
const sst = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function buildKivu({ moonDir }) {
  const group = new THREE.Group();
  const SD = sdGrid();
  const hAt = (x, z) => {
    const d = SD.at(x, z);
    if (d < 0) return -6 - Math.min(-d, 60) * 0.3;
    let h = 2 + 26 * sst(0, 160, d) * (0.45 + 0.9 * fbm(x * 0.004 + 3, z * 0.004, 4)) + 7 * fbm(x * 0.02, z * 0.02 + 5, 3) * sst(0, 30, d);
    const nd = Math.hypot(x - NYIRA[0], z - NYIRA[1]);
    h += 66 * Math.pow(Math.max(0, 1 - nd / 150), 1.6) - 10 * sst(9, 3, nd);
    return h;
  };
  const U = { uTime: { value: 0 }, uGas: { value: 0 }, uLights: { value: 0 }, uMoonDir: { value: moonDir.clone() }, uNyos: { value: 0 } };
  // ---- terrain
  {
    const N = 300, pos = [], col = [], idx = [];
    const g1 = new THREE.Color('#2A3A1E'), g2 = new THREE.Color('#3C4628'), rk = new THREE.Color('#2A2522'), lava = new THREE.Color('#141110');
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = -DOMK + 2 * DOMK * (i / N), z = -DOMK + 2 * DOMK * (j / N);
      const y = hAt(x, z); pos.push(x, y, z);
      const c = g1.clone().lerp(g2, fbm(x * 0.01, z * 0.01, 3));
      const nd = Math.hypot(x - NYIRA[0], z - NYIRA[1]);
      c.lerp(rk, sst(60, 20, nd)).lerp(lava, sst(130, 60, Math.hypot(x - NYIRA[0] + 20, z - NYIRA[1] - 120)) * 0.6);
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  }
  // ---- the lake surface, with the gas glowing under it
  const sdTex = new THREE.DataTexture(SD.g, NSD, NSD, THREE.RedFormat, THREE.FloatType);
  sdTex.magFilter = THREE.LinearFilter; sdTex.minFilter = THREE.LinearFilter; sdTex.needsUpdate = true;
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * DOMK, 2 * DOMK, 1, 1), new THREE.ShaderMaterial({
      uniforms: { ...U, uSD: { value: sdTex }, uDom: { value: DOMK }, uNyosAt: { value: new THREE.Vector2(...NYOS_AT) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NOISE}
        uniform sampler2D uSD; uniform float uDom, uTime, uGas, uNyos; uniform vec3 uMoonDir; uniform vec2 uNyosAt; varying vec3 vW;
        void main(){
          float sd = texture2D(uSD, (vW.xz + uDom) / (2. * uDom)).r;
          if (sd > 2.) discard;
          vec3 V = normalize(cameraPosition - vW);
          vec2 wp = vW.xz * 0.9;
          float n1 = vnoise(wp + uTime * 0.6) + 0.5 * vnoise(wp * 2.3 - uTime * 0.9);
          float n2 = vnoise(wp + vec2(0.15, 0.) + uTime * 0.6) + 0.5 * vnoise((wp + vec2(0.15, 0.)) * 2.3 - uTime * 0.9);
          float n3 = vnoise(wp + vec2(0., 0.15) + uTime * 0.6) + 0.5 * vnoise((wp + vec2(0., 0.15)) * 2.3 - uTime * 0.9);
          float far = smoothstep(30., 400., length(cameraPosition - vW));
          vec3 N = normalize(vec3((n1 - n2) * 2.2 * (1. - far), 1., (n1 - n3) * 2.2 * (1. - far)));
          float F = 0.03 + 0.97 * pow(1. - max(dot(N, V), 0.), 5.);
          vec3 sky = vec3(0.03, 0.05, 0.1);
          vec3 c = mix(vec3(0.012, 0.024, 0.045), sky, F);
          c += vec3(0.04, 0.06, 0.1) * pow(max(dot(reflect(-V, N), normalize(uMoonDir)), 0.), 12.) * far;
          vec3 R = reflect(-V, N);
          c += vec3(0.75, 0.82, 1.0) * pow(max(dot(R, normalize(uMoonDir)), 0.), 900.) * 6.;
          // the gas in the deep water: a cyan glow, strongest far from the shore
          float deep = smoothstep(-5., -60., sd);
          float g = (0.55 + 0.45 * fbm(vW.xz * 0.012 + vec2(uTime * 0.03, -uTime * 0.02))) * (0.6 + 0.4 * fbm(vW.xz * 0.05 - uTime * 0.05));
          c += vec3(0.12, 0.62, 0.85) * deep * g * uGas * 0.9;
          // Lake Nyos, to the same scale: a small ellipse
          vec2 q = (vW.xz - uNyosAt) / vec2(5.6, 9.0);
          float e = length(q);
          float rw = 0.04 + 0.25 * smoothstep(60., 600., cameraPosition.y);
          c = mix(c, vec3(0.3, 0.95, 1.1) * 1.2, uNyos * (smoothstep(1.02, 0.98, e) * 0.12 + smoothstep(rw, rw * 0.3, abs(e - 1.0)) * 0.95));
          c += vec3(0.35, 0.55, 0.75) * smoothstep(2.2, 0.0, abs(sd + 1.5)) * 0.35;    // the shoreline
          c *= smoothstep(2., -1., sd);
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0;
    group.add(m);
  }
  // ---- Nyiragongo's lava lake
  const lavaY = hAt(NYIRA[0], NYIRA[1]);
  {
    const m = new THREE.Mesh(new THREE.CircleGeometry(4.5, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 1.2, 0.25) }));
    m.rotation.x = -Math.PI / 2; m.position.set(NYIRA[0], lavaY + 0.4, NYIRA[1]);
    group.add(m);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 12), new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW); float a = pow(max(dot(normalize(vN), V), 0.), 2.) * 0.55; gl_FragColor = vec4(vec3(1.0, 0.3, 0.06) * a, a); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    glow.position.set(NYIRA[0], lavaY + 6, NYIRA[1]);
    group.add(glow);
  }
  // ---- the shore lights (towns and villages): they come on from the towns outwards (uLights 0 -> 1)
  const lights = (() => {
    const r = mulberry(33), n = 9000, a = [], b = [];
    const towns = Object.values(TOWNS).map((T) => ({ ...T, xz: ll2xz(...T.ll) }));
    let k = 0, tries = 0;
    while (k < n && tries < 600000) {
      tries++;
      const x = (r() * 2 - 1) * 1100, z = (r() * 2 - 1) * 1150;
      const d = SD.at(x, z);
      if (d < 1.5) continue;
      let p = 0.13 * sst(60, 3, d) * (0.3 + fbm(x * 0.03, z * 0.03, 3)), tw = 0;
      for (const T of towns) { const dd = Math.hypot(x - T.xz[0], z - T.xz[1]); const w = T.w * Math.exp(-(dd * dd) / (T.r * T.r)); p += w; tw = Math.max(tw, w); }
      if (r() > p * 1.2) continue;
      const y = hAt(x, z) + 0.6;
      const delay = tw > 0.15 ? r() * 0.35 : 0.3 + r() * 0.6;
      const warm = r();
      a.push(x, y, z, delay); b.push(0.6 + r() * 1.0, warm, r(), 0);
      k++;
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
    g.instanceCount = k;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `uniform float uLights, uTime; attribute vec4 aA, aB; varying vec2 vUv; varying vec3 vC; varying float vI;
        void main(){
          vI = smoothstep(aA.w, aA.w + 0.12, uLights) * (0.8 + 0.2 * sin(uTime * 3. + aB.z * 40.));
          vC = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.85, 0.6), aB.y);
          vec4 c = projectionMatrix * viewMatrix * vec4(aA.xyz, 1.);
          float px = clamp(aB.x * 2.2 * projectionMatrix[1][1] / c.w * 960., 1.6, 9.) ;    // size in pixels, clamped
          vec2 o = position.xy * px / vec2(540., 960.);
          gl_Position = vec4(c.xy / c.w + o, c.z / c.w, 1.) * c.w;
          vUv = position.xy;
          if (vI < 0.01) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: 'varying vec2 vUv; varying vec3 vC; varying float vI; void main(){ float r = length(vUv); float a = (smoothstep(1., 0.0, r) * 0.5 + smoothstep(0.45, 0.1, r) * 0.9) * vI; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 2.4, a); }',
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    m.frustumCulled = false; m.renderOrder = 6;
    group.add(m);
    return m;
  })();
  return { group, U, hAt, lights, sd: SD.at };
}

// ------------------------------------------------------------------ the night Earth
export function buildEarth() {
  const R = 100, group = new THREE.Group();
  const tex = new THREE.TextureLoader().load('/assets/land.png');
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  const U = { uLand: { value: tex }, uArc: { value: 0 }, uTime: { value: 0 } };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 80), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}
      uniform sampler2D uLand; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 L = texture2D(uLand, vUv).rgb;
        float land = smoothstep(0.35, 0.65, L.r), coast = clamp(L.g * 1.4, 0., 1.);
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float mu = max(dot(N, V), 0.);
        vec3 ocean = vec3(0.006, 0.012, 0.03) + vec3(0.0, 0.01, 0.025) * coast * (1. - land);
        vec3 ground = vec3(0.022, 0.024, 0.03) * (0.8 + 0.4 * fbm(vUv * vec2(300., 150.)));
        vec3 c = mix(ocean, ground, land);
        // city lights: clustered, more near the coasts
        float cl = fbm(vUv * vec2(520., 260.)), fine = vnoise(vUv * vec2(2600., 1300.));
        float lights = land * smoothstep(0.7, 0.86, cl) * smoothstep(0.72, 0.98, fine) * (0.25 + 1.4 * coast);
        c += vec3(1.0, 0.62, 0.3) * lights * 2.2;
        c *= 0.5 + 0.5 * mu;
        // the atmosphere: a thin blue rim
        c += vec3(0.08, 0.22, 0.6) * pow(1. - mu, 3.) * 1.3;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  group.add(earth);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 96, 48), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW); float mu = dot(normalize(vN), V); float a = pow(clamp(1. - abs(mu), 0., 1.), 5.) * smoothstep(-0.05, 0.25, mu) * 0.9; gl_FragColor = vec4(vec3(0.15, 0.4, 1.0) * a, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  }));
  group.add(halo);
  // stars
  {
    const r = mulberry(4), p = [];
    for (let i = 0; i < 2500; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(5000); p.push(v.x, v.y, v.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#C8D4FF', size: 1.6, sizeAttenuation: false })));
  }
  const toWorld = (lat, lon, r = R) => {
    const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(-Math.cos(th) * Math.sin(phi) * r, Math.cos(phi) * r, Math.sin(th) * Math.sin(phi) * r);
  };
  // the arc from Nyos to Kivu
  const NY = [6.44, 10.3], KV = [-2.0, 29.15];
  const a0 = toWorld(...NY, 1).normalize(), a1 = toWorld(...KV, 1).normalize();
  const pts = [];
  for (let i = 0; i <= 80; i++) { const u = i / 80; const v = a0.clone().lerp(a1, u).normalize().multiplyScalar(R * (1.002 + 0.09 * Math.sin(u * Math.PI))); pts.push(v); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tg = new THREE.TubeGeometry(curve, 160, 0.35, 8, false);
  const arc = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uArc; varying vec2 vUv; void main(){ if (vUv.x > uArc) discard; float head = smoothstep(uArc - 0.08, uArc, vUv.x); gl_FragColor = vec4(mix(vec3(0.3, 0.9, 1.2), vec3(1.6, 1.6, 1.6), head) * 1.4, 1.); }',
  }));
  group.add(arc);
  const dotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.6, 2.0) });
  const d0 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 8), dotMat), d1 = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.5, 0.35) }));
  d0.position.copy(toWorld(...NY, R * 1.003)); d1.position.copy(toWorld(...KV, R * 1.003));
  group.add(d0, d1);
  return { group, U, R, toWorld, NY, KV, d1 };
}
