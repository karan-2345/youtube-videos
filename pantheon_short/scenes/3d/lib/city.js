// scenes/3d/lib/city.js -- Rome around the Pantheon: the sky (late-afternoon sun, or a passing shower), the cobbled
// piazza, the fountain with its obelisk, blocks of ochre and sienna houses with green shutters and tiled roofs,
// umbrella pines and a few domes on the skyline.
import * as THREE from 'three';
import { NOISE, patch, mulberry } from './common.js';

// ---------------------------------------------------------------- sky
const SKY_FN = `
  uniform vec3 uTop, uMid, uLow, uSunCol, uSunDir, uHaze;
  uniform float uCloud, uTime, uOver;
  vec3 skyCol(vec3 d){
    float h = d.y;
    vec3 top = mix(uTop, vec3(0.42, 0.45, 0.50), uOver), mid = mix(uMid, vec3(0.58, 0.60, 0.63), uOver), low = mix(uLow, vec3(0.62, 0.63, 0.64), uOver);
    vec3 c = mix(low, mid, smoothstep(-0.02, 0.2, h));
    c = mix(c, top, smoothstep(0.18, 0.8, h));
    c = mix(c, low * 0.8, smoothstep(0.0, -0.25, h));
    float s = max(dot(d, normalize(uSunDir)), 0.);
    float sunK = 1. - uOver;
    c += uSunCol * (pow(s, 6.0) * 0.3 + pow(s, 90.0) * 0.8 + smoothstep(0.99988, 0.99995, s) * 30.0) * sunK;
    c = mix(c, mix(uHaze, low, uOver), exp(-abs(h) * 18.0) * 0.55);
    vec2 uv = d.xz / (max(h, 0.0) + 0.12) * 0.9 + vec2(uTime * 0.01, uTime * 0.004);
    float n = fbm(uv * 1.2) * 0.75 + fbm(uv * 3.6 + 4.0) * 0.25;
    float thr = mix(0.56, 0.30, uOver);
    float cl = smoothstep(thr, thr + 0.24, n) * smoothstep(0.01, 0.08, h) * (1. - smoothstep(0.45, 0.85, h) * (1. - uOver)) * uCloud;
    float lit = 0.62 + 0.38 * smoothstep(0.4, 0.95, s) + 0.25 * (n - 0.5);
    vec3 cc = mix(mix(mid * 1.05, vec3(1.0, 0.96, 0.9), 0.6) * lit + uSunCol * pow(s, 8.) * 0.35, vec3(0.45, 0.47, 0.5) * (0.8 + 0.4 * n), uOver);
    c = mix(c, cc, cl * mix(0.85, 0.95, uOver));
    return c;
  }`;

export function buildSky(cfg) {
  const C = (h) => new THREE.Color(h);
  const U = {
    uTop: { value: C(cfg.top) }, uMid: { value: C(cfg.mid) }, uLow: { value: C(cfg.low) }, uHaze: { value: C(cfg.haze) },
    uSunCol: { value: C(cfg.sun) }, uSunDir: { value: cfg.sunDir.clone() }, uCloud: { value: cfg.cloud ?? 1 }, uTime: { value: 0 }, uOver: { value: 0 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `${NOISE}\n${SKY_FN}\n varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(normalize(vD)), 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, mesh.matrixWorld); };
  mesh.userData.U = U;
  return mesh;
}

// ---------------------------------------------------------------- ground
function groundMaterial() {
  // sampietrini (small basalt setts) in fan rows near the Pantheon; travertine kerbs; asphalt-dark further out
  const U = { uWet: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  patch(m, {
    uniforms: U,
    vHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWp; uniform float uWet;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 q = vWp.xz;
        // fan-pattern setts, 12 cm
        float rr = length(q - vec2(0., 0.)), a = atan(q.y, q.x);
        vec2 sp = vec2(a * max(rr, 1.) / 0.13, rr / 0.13);
        vec2 sg = floor(sp + vec2(0.5 * mod(floor(sp.y), 2.), 0.));
        vec2 sf = fract(sp + vec2(0.5 * mod(floor(sp.y), 2.), 0.)) - 0.5;
        // fade the setts to their average where they get smaller than a pixel (no moire in the distance)
        vec2 fw2 = fwidth(sp); float fw = max(fw2.x, fw2.y);
        float aa = 1. - smoothstep(0.18, 0.5, fw);
        float joint = mix(0.34, smoothstep(0.30, 0.48, max(abs(sf.x), abs(sf.y))), aa);
        float id = mix(0.5, h21(sg), aa);
        vec3 sett = vec3(0.36, 0.35, 0.34) * (0.75 + 0.45 * id) * (0.9 + 0.15 * vnoise(q * 3.));
        vec3 c = mix(sett, vec3(0.22, 0.21, 0.2), joint * 0.85);
        // travertine pavement bands round the building and the fountain
        float band = step(abs(rr - 31.5), 1.2) + step(abs(length(q - vec2(-85., 0.)) - 9.5), 0.9);
        c = mix(c, vec3(0.78, 0.74, 0.66) * (0.85 + 0.2 * fbm(q * 0.7)), clamp(band, 0., 1.));
        c *= 0.85 + 0.25 * fbm(q * 0.05);
        c *= 1. - 0.25 * uWet;
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.85, 0.25, uWet);`,
    },
  });
  m.userData.U = U;
  return m;
}

// ---------------------------------------------------------------- houses
function boxFaces(x0, x1, y0, y1, z0, z1, col, out) {
  // six faces with uv in metres along the facade (u) and up (v); face id in uv2.x (0 walls, 1 roof)
  const faces = [
    [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], z1 - z0],
    [[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0], z1 - z0],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], x1 - x0],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], x1 - x0],
  ];
  for (const [a, b, c, d, n, w] of faces) {
    const base = out.pos.length / 3;
    out.pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) { out.nor.push(...n); out.col.push(col.r, col.g, col.b); out.kind.push(0); }
    out.uv.push(0, y0, w, y0, w, y1, 0, y1);
    out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}
function roofFaces(x0, x1, y1, z0, z1, ridgeAlongX, h, out) {
  // a gabled roof of terracotta
  const add = (pts, n) => {
    const base = out.pos.length / 3;
    for (const p of pts) { out.pos.push(...p); out.nor.push(...n); out.col.push(1, 1, 1); out.kind.push(1); out.uv.push(p[0] + p[2], p[1]); }
    if (pts.length === 4) out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else out.idx.push(base, base + 1, base + 2);
  };
  const o = 0.4;
  if (ridgeAlongX) {
    const zm = (z0 + z1) / 2, n1 = new THREE.Vector3(0, z1 - zm + o, -h).normalize(), n2 = new THREE.Vector3(0, z1 - zm + o, h).normalize();
    add([[x0 - o, y1, z0 - o], [x0 - o, y1 + h, zm], [x1 + o, y1 + h, zm], [x1 + o, y1, z0 - o]], [0, n1.y, -Math.abs(n1.z)]);
    add([[x1 + o, y1, z1 + o], [x1 + o, y1 + h, zm], [x0 - o, y1 + h, zm], [x0 - o, y1, z1 + o]], [0, n2.y, Math.abs(n2.z)]);
    add([[x0, y1, z0], [x0, y1, z1], [x0, y1 + h, zm]], [-1, 0, 0]); add([[x1, y1, z1], [x1, y1, z0], [x1, y1 + h, zm]], [1, 0, 0]);
  } else {
    const xm = (x0 + x1) / 2, n1 = new THREE.Vector3(-h, x1 - xm + o, 0).normalize();
    add([[x0 - o, y1, z1 + o], [xm, y1 + h, z1 + o], [xm, y1 + h, z0 - o], [x0 - o, y1, z0 - o]], [-Math.abs(n1.x), n1.y, 0]);
    add([[x1 + o, y1, z0 - o], [xm, y1 + h, z0 - o], [xm, y1 + h, z1 + o], [x1 + o, y1, z1 + o]], [Math.abs(n1.x), n1.y, 0]);
    add([[x0, y1, z0], [x1, y1, z0], [xm, y1 + h, z0]], [0, 0, -1]); add([[x1, y1, z1], [x0, y1, z1], [xm, y1 + h, z1]], [0, 0, 1]);
  }
}

function housesMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  patch(m, {
    vHead: 'attribute float aKind; varying float vKind; varying vec2 vF; varying vec3 vWp2;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvKind = aKind; vF = uv; vWp2 = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying float vKind; varying vec2 vF; varying vec3 vWp2;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 c = diffuseColor.rgb;
        if (vKind > 0.5) {
          // terracotta tiles: rows of half-round coppi
          vec2 q = vF;
          float row = fract(q.x / 0.32), crs = fract(q.y / 0.42 * 3.);
          float tile = 0.75 + 0.25 * sin(row * 6.2832);
          c = vec3(0.66, 0.36, 0.24) * tile * (0.75 + 0.4 * h21(floor(vec2(q.x / 0.32, q.y / 0.14)))) * (0.9 + 0.2 * fbm(vWp2.xz * 0.3));
          c = mix(c, vec3(0.42, 0.38, 0.32), smoothstep(0.55, 0.85, fbm(vWp2.xz * 0.15)) * 0.5);     // lichen and soot
        } else {
          vec2 q = vF;
          c *= 0.86 + 0.22 * fbm(q * 0.4 + vWp2.xz * 0.01);
          c *= 1. - 0.2 * smoothstep(0.5, 0.9, fbm(q * vec2(0.4, 1.6)));   // weathering
          float fl = 3.3, wx = 3.1;
          float flo = floor(q.y / fl), fy = fract(q.y / fl), fx = fract(q.x / wx);
          float idw = h21(vec2(floor(q.x / wx), flo) + vWp2.xz * 0.013);
          if (flo >= 1.) {
            float win = step(0.3, fx) * step(fx, 0.7) * step(0.22, fy) * step(fy, 0.82);
            float frame = (step(0.26, fx) * step(fx, 0.74) * step(0.18, fy) * step(fy, 0.86)) - win;
            vec3 glass = vec3(0.12, 0.14, 0.16) + 0.05 * idw;
            float open = step(0.45, idw);
            float shut = step(0.14, fx) * step(fx, 0.3) + step(0.7, fx) * step(fx, 0.86);
            shut *= step(0.22, fy) * step(fy, 0.82) * open;
            vec3 sh = mix(vec3(0.24, 0.36, 0.26), vec3(0.42, 0.30, 0.20), step(0.8, idw));
            c = mix(c, vec3(0.88, 0.85, 0.78), frame * 0.8);
            c = mix(c, (1. - open) > 0.5 ? sh * (0.85 + 0.15 * step(0.5, fract(fy * 14.))) : glass, win);
            c = mix(c, sh * (0.85 + 0.15 * step(0.5, fract(fy * 14.))), shut);
            c *= 1. - 0.12 * step(fy, 0.05);                                    // string course shadow
          } else {
            float arch = step(0.18, fx) * step(fx, 0.82) * step(fy, 0.78);
            c = mix(c * 0.8, vec3(0.10, 0.09, 0.08) + vec3(0.25, 0.18, 0.10) * step(0.6, idw) * step(fy, 0.6), arch);
          }
        }
        diffuseColor.rgb = c;`,
    },
  });
  return m;
}

export function buildCity(P, { seed = 5 } = {}) {
  const group = new THREE.Group();
  const r = mulberry(seed);
  // ground
  const groundMat = groundMaterial();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1600, 96), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; group.add(ground);

  // houses: blocks on a jittered grid, outside the Pantheon's clearing and the piazza
  const out = { pos: [], nor: [], col: [], uv: [], idx: [], kind: [] };
  const palette = ['#D9A45A', '#C8743A', '#B5562F', '#E2CDA0', '#D69A80', '#E0B85A', '#C98B5E', '#E6C9A8', '#A9643F'].map((h) => new THREE.Color(h));
  const clear = (x, z) => {
    if (x * x + z * z < 46 * 46) return true;                       // round the rotunda
    if (x < -40 && x > -118 && Math.abs(z) < 40) return true;       // the piazza
    const az = Math.atan2(x + 5, z) / Math.PI * 180, d = Math.sqrt((x + 5) * (x + 5) + z * z);
    if (az > -82 && az < 58 && d < 100) return true;                  // an open square on the camera's side
    if (az > -66 && az < 22 && d < 124) return true;                  // (deeper where the hook's lens looks down)
    return false;
  };
  const step = 17;
  for (let gx = -40; gx <= 40; gx++) for (let gz = -40; gz <= 40; gz++) {
    const cx = gx * step + (r() - 0.5) * 4, cz = gz * step + (r() - 0.5) * 4;
    const d = Math.hypot(cx, cz);
    if (d > 640) continue;
    const w = 11 + r() * 5, dp = 11 + r() * 5;
    if (clear(cx, cz) || clear(cx - w / 2, cz - dp / 2) || clear(cx + w / 2, cz + dp / 2) || clear(cx - w / 2, cz + dp / 2) || clear(cx + w / 2, cz - dp / 2)) continue;
    if (r() < 0.06) continue;                                        // a courtyard
    const h = Math.round((12 + r() * 11) / 3.3) * 3.3 + 0.6;
    const col = palette[Math.floor(r() * palette.length)];
    boxFaces(cx - w / 2, cx + w / 2, 0, h, cz - dp / 2, cz + dp / 2, col, out);
    roofFaces(cx - w / 2, cx + w / 2, h, cz - dp / 2, cz + dp / 2, r() < 0.5, 2.2 + r() * 1.2, out);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(out.kind, 1));
  g.setIndex(out.idx);
  const houses = new THREE.Mesh(g, housesMaterial()); houses.castShadow = true; houses.receiveShadow = true; group.add(houses);

  // umbrella pines and a few domes on the skyline
  const pineMat = new THREE.MeshStandardMaterial({ color: '#3E5A34', roughness: 0.95 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5A4632', roughness: 0.9 });
  const canopy = new THREE.SphereGeometry(1, 12, 8); canopy.scale(1, 0.38, 1);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 160 + r() * 420;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, H = 14 + r() * 8, s = 6 + r() * 4;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, H, 6), trunkMat); tr.position.set(x, H / 2, z); group.add(tr);
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(canopy, pineMat); c.scale.set(s * (0.7 + 0.3 * r()), s * 0.9, s * (0.7 + 0.3 * r())); c.position.set(x + (r() - 0.5) * s * 0.6, H + k * 0.8, z + (r() - 0.5) * s * 0.6); c.castShadow = true; group.add(c); }
  }
  const domeMat = new THREE.MeshStandardMaterial({ color: '#8A8E8E', roughness: 0.55, metalness: 0.25 });
  const drumMat = new THREE.MeshStandardMaterial({ color: '#D8C9A8', roughness: 0.9 });
  for (const [x, z, s] of [[-520, -380, 1.3], [430, -520, 1.0], [-260, 560, 0.8], [610, 240, 0.9], [-640, 120, 1.6]]) {
    const dr = new THREE.Mesh(new THREE.CylinderGeometry(11 * s, 11 * s, 14 * s, 24), drumMat); dr.position.set(x, 26 * s, z); group.add(dr);
    const dm = new THREE.Mesh(new THREE.SphereGeometry(11.5 * s, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dm.scale.y = 1.25; dm.position.set(x, 33 * s, z); group.add(dm);
    const ln = new THREE.Mesh(new THREE.CylinderGeometry(2 * s, 2.4 * s, 6 * s, 10), drumMat); ln.position.set(x, 33 * s + 14.4 * s + 3 * s, z); group.add(ln);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(26 * s, 20 * s, 50 * s), drumMat); bd.position.set(x, 10 * s, z + 30 * s); group.add(bd);
  }

  // the fountain with the obelisk (Piazza della Rotonda)
  const fountain = new THREE.Group(); fountain.position.set(-85, 0, 0); group.add(fountain);
  {
    const st = new THREE.MeshStandardMaterial({ color: '#CFC3AE', roughness: 0.8 });
    const steps = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 0.5, 8), st); steps.position.y = 0.25; fountain.add(steps);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.0, 1.1, 8, 1, true), st); basin.position.y = 1.0; fountain.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(7.2, 8), new THREE.MeshStandardMaterial({ color: '#3C5A62', roughness: 0.05, metalness: 0.1 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 1.35; fountain.add(water);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.5, 2.2), st); ped.position.y = 3.3; fountain.add(ped);
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 14, 4), new THREE.MeshStandardMaterial({ color: '#B9A58A', roughness: 0.75 }));
    ob.rotation.y = Math.PI / 4; ob.position.y = 5.55 + 7; fountain.add(ob);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.3, 4), ob.material); tip.rotation.y = Math.PI / 4; tip.position.y = 5.55 + 14 + 0.65; fountain.add(tip);
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshStandardMaterial({ color: '#9A7A3A', metalness: 0.8, roughness: 0.35 })); star.position.y = 21.3; fountain.add(star);
    fountain.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  return { group, groundMat, U: { ground: groundMat.userData.U } };
}
