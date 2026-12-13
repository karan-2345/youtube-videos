// scenes/3d/lib/retina.js -- the retina as a camera sensor, seen from the inside of the eye: a carpet of light
// sensors (cones with red, green and blue tips like a sensor's pixels; thin rods glowing teal), the nerve fibres
// running over them, and the optic disc: a pale crater with no sensors at all, where the fibres dive out of the eye
// and the blood vessels come in.
//
// Units: one sensor spacing. The carpet lies on y = 0, facing +y (toward the pupil). The disc is at DISC.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export const DISC = new THREE.Vector3(0, 0, -46), DISC_R = 13;
const R_FIELD = 78;

function hex(rnd) {
  const out = [];
  const s = 1.0, hgt = s * Math.sqrt(3) / 2;
  for (let j = -Math.ceil(R_FIELD / hgt); j <= Math.ceil(R_FIELD / hgt); j++) {
    for (let i = -Math.ceil(R_FIELD / s); i <= Math.ceil(R_FIELD / s); i++) {
      const x = i * s + (j & 1) * s * 0.5 + (rnd() - 0.5) * 0.18, z = j * hgt - 20 + (rnd() - 0.5) * 0.18;
      if (x * x + (z + 20) * (z + 20) > R_FIELD * R_FIELD) continue;
      const dd = Math.sqrt((x - DISC.x) ** 2 + (z - DISC.z) ** 2);
      if (dd < DISC_R + rnd() * 1.5) continue;
      out.push([x, z, dd]);
    }
  }
  return out;
}

/** Height of the floor (the disc is a cup). */
export function floorY(x, z) {
  const dd = Math.sqrt((x - DISC.x) ** 2 + (z - DISC.z) ** 2);
  const cup = Math.exp(-(dd * dd) / (2 * 7.5 * 7.5));
  const rim = Math.exp(-((dd - DISC_R) ** 2) / 8);
  return -7.5 * cup + 0.6 * rim;
}

export function buildRetina(P) {
  const g = new THREE.Group();
  const rnd = mulberry(11);
  const U = { uTime: { value: 0 }, uGlow: { value: 1 }, uPulse: { value: 0 }, uFog: { value: new THREE.Color(0.05, 0.008, 0.006) },
    uLightPos: { value: new THREE.Vector3(0, 60, -10) }, uDim: { value: 1 }, uRing: { value: 0 } };

  // ---------------------------------------------------------------- the floor (pigment layer + the disc's cup)
  const fg = new THREE.PlaneGeometry(260, 260, 260, 260); fg.rotateX(-Math.PI / 2);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setY(i, floorY(fp.getX(i), fp.getZ(i)));
  fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW, vN; varying vec2 vP; void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${NOISE}
      uniform vec3 uFog, uLightPos; uniform float uDim, uRing; varying vec3 vW, vN; varying vec2 vP;
      void main(){
        vec2 p = vP;
        float dd = length(p - vec2(${DISC.x.toFixed(1)}, ${DISC.z.toFixed(1)}));
        // hexagonal pigment cells
        vec2 q = p * vec2(1., 1.1547); q.x += step(1., mod(floor(q.y), 2.)) * 0.5;
        vec2 f = fract(q) - .5; float cell = smoothstep(0.5, 0.32, max(abs(f.x), abs(f.y)));
        vec3 c = mix(vec3(0.16, 0.03, 0.015), vec3(0.32, 0.07, 0.03), cell) * (0.7 + 0.5 * vnoise(p * 0.15));
        // the disc: pale, yellowish, with radial striations; no cells
        float disc = smoothstep(${(DISC_R + 2).toFixed(1)}, ${(DISC_R - 2).toFixed(1)}, dd);
        float ang = atan(p.y - ${DISC.z.toFixed(1)}, p.x - ${DISC.x.toFixed(1)});
        vec3 dc = mix(vec3(0.95, 0.72, 0.42), vec3(0.6, 0.32, 0.16), smoothstep(2., 10., dd)) * (0.7 + 0.3 * vnoise(vec2(ang * 30., dd * 0.5)));
        c = mix(c, dc * 0.55, disc);
        vec3 N = normalize(vN);
        vec3 L = normalize(uLightPos - vW);
        c *= 0.35 + 0.9 * max(dot(N, L), 0.);
        c += vec3(2.2, 0.2, 0.25) * uRing * smoothstep(0.55, 0.0, abs(dd - ${(DISC_R + 1.2).toFixed(1)})) ;
        float fog = 1. - exp(-length(cameraPosition - vW) * 0.012);
        gl_FragColor = vec4(mix(c * uDim, uFog, fog), 1.);
      }`,
  }));
  g.add(floor);

  // ---------------------------------------------------------------- the sensors (instanced cones and rods)
  const cells = hex(rnd);
  const coneG = new THREE.CylinderGeometry(0.2, 0.34, 1.0, 8, 4, false); coneG.translate(0, 0.5, 0);
  const tipG = new THREE.SphereGeometry(0.27, 10, 6); tipG.scale(1, 1.25, 1); tipG.translate(0, 1.05, 0);
  const rodG = new THREE.CylinderGeometry(0.13, 0.15, 1.0, 6, 3, false); rodG.translate(0, 0.5, 0);
  const merge = (a, b) => {
    const pa = [...a.attributes.position.array, ...b.attributes.position.array];
    const na = [...a.attributes.normal.array, ...b.attributes.normal.array];
    const ya = [];                                       // 0 along the body, 1 on the tip
    for (let i = 0; i < a.attributes.position.count; i++) ya.push(0);
    for (let i = 0; i < b.attributes.position.count; i++) ya.push(1);
    const ia = [...a.index.array, ...[...b.index.array].map((v) => v + a.attributes.position.count)];
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3));
    m.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3));
    m.setAttribute('aTip', new THREE.Float32BufferAttribute(ya, 1));
    m.setIndex(ia);
    return m;
  };
  const sensorMat = (kind) => new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute vec4 aCell; attribute vec3 aCol; attribute float aTip;
      uniform float uTime;
      varying vec3 vN, vW, vCol; varying float vTip, vY, vSeed;
      void main(){
        float h = aCell.w;
        vec3 p = position; p.y *= h;
        if (aTip > .5) p.y = position.y + (h - 1.);
        float sway = 0.06 * sin(uTime * 2. + aCell.x * 0.3 + aCell.z * 0.2);
        p.x += sway * p.y / max(h, 1.);
        vec4 w = modelMatrix * vec4(p + vec3(aCell.x, aCell.y, aCell.z), 1.);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = aCol; vTip = aTip; vY = p.y / (h + 0.4); vSeed = fract(aCell.x * 0.37 + aCell.z * 0.71);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uFog, uLightPos; uniform float uGlow, uDim, uTime;
      varying vec3 vN, vW, vCol; varying float vTip, vY, vSeed;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uLightPos - vW);
        vec3 body = mix(vec3(0.20, 0.05, 0.035), vec3(0.55, 0.2, 0.12), vY);
        vec3 c = body * (0.25 + 0.8 * max(dot(N, L), 0.));
        float fr = 1. - max(dot(N, V), 0.);
        c += vCol * 0.35 * fr * fr * vY;
        float flick = 0.75 + 0.25 * sin(uTime * 3. + vSeed * 40.);
        c = mix(c, vCol * (1.6 + 1.2 * fr) * flick * uGlow, vTip);
        c += vCol * 0.5 * smoothstep(0.55, 1.0, vY) * uGlow;
        float fog = 1. - exp(-length(cameraPosition - vW) * 0.012);
        gl_FragColor = vec4(mix(c * uDim, uFog, fog), 1.);
      }`,
  });
  const cone = merge(coneG, tipG), rod = merge(rodG, new THREE.SphereGeometry(0.15, 6, 4).translate(0, 1.0, 0));
  const RGB = [[2.2, 0.32, 0.22], [0.42, 2.0, 0.38], [0.35, 0.55, 2.6]];
  const lists = { cone: [], rod: [] };
  for (const [x, z, dd] of cells) {
    const isCone = rnd() < 0.42;
    const y = floorY(x, z);
    const near = Math.min(1, (dd - DISC_R) / 6);
    if (isCone) {
      const k = rnd(); const c = RGB[k < 0.55 ? 0 : k < 0.9 ? 1 : 2];
      lists.cone.push([x, y, z, (1.6 + rnd() * 0.5) * (0.6 + 0.4 * near), ...c]);
    } else {
      const b = 0.7 + rnd() * 0.5;
      lists.rod.push([x, y, z, (2.6 + rnd() * 0.6) * (0.6 + 0.4 * near), 0.35 * b, 1.4 * b, 1.6 * b]);
    }
  }
  const sensors = {};
  for (const [name, geo] of [['cone', cone], ['rod', rod]]) {
    const L = lists[name];
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = geo.index;
    for (const k of ['position', 'normal', 'aTip']) ig.setAttribute(k, geo.attributes[k]);
    const cellA = new Float32Array(L.length * 4), colA = new Float32Array(L.length * 3);
    L.forEach((v, i) => { cellA.set(v.slice(0, 4), i * 4); colA.set(v.slice(4, 7), i * 3); });
    ig.setAttribute('aCell', new THREE.InstancedBufferAttribute(cellA, 4));
    ig.setAttribute('aCol', new THREE.InstancedBufferAttribute(colA, 3));
    ig.instanceCount = L.length;
    const m = new THREE.Mesh(ig, sensorMat(name));
    m.frustumCulled = false;
    g.add(m);
    sensors[name] = m;
  }

  // ---------------------------------------------------------------- nerve fibres over the carpet, into the disc
  const fibreMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `attribute float aSeed; varying vec2 vUv; varying float vS; varying vec3 vW;
      void main(){ vUv = uv; vS = aSeed; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uPulse, uGlow, uDim; uniform vec3 uFog; varying vec2 vUv; varying float vS; varying vec3 vW;
      void main(){
        float along = vUv.x;
        float pulse = smoothstep(0.92, 1.0, fract(along * 3. - uPulse * 1.5 + vS * 7.));
        vec3 c = vec3(0.9, 0.75, 0.55) * (0.10 + 0.9 * pulse) * uGlow;
        float edge = 1. - abs(vUv.y * 2. - 1.); c *= 0.4 + 0.6 * edge;
        float fog = exp(-length(cameraPosition - vW) * 0.014);
        gl_FragColor = vec4(c * fog * uDim, 1.);
      }`,
  });
  const fibres = new THREE.Group();
  const nF = 150;
  for (let i = 0; i < nF; i++) {
    const a = rnd() * Math.PI * 2, r0 = 30 + rnd() * 45;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8, r = DISC_R + 1 + (r0 - DISC_R - 1) * (1 - u);
      const aa = a + 0.25 * Math.sin(u * 3 + i) * (1 - u);
      pts.push(new THREE.Vector3(DISC.x + Math.cos(aa) * r, 3.4 + rnd() * 0.5 + floorY(DISC.x + Math.cos(aa) * r, DISC.z + Math.sin(aa) * r) * 0.2, DISC.z + Math.sin(aa) * r));
    }
    const ex = pts[pts.length - 1];
    pts.push(new THREE.Vector3(DISC.x + (ex.x - DISC.x) * 0.6, -2, DISC.z + (ex.z - DISC.z) * 0.6));
    pts.push(new THREE.Vector3(DISC.x + (ex.x - DISC.x) * 0.3, -9, DISC.z + (ex.z - DISC.z) * 0.3));
    pts.reverse();
    const curve = new THREE.CatmullRomCurve3(pts);
    const tg = new THREE.TubeGeometry(curve, 48, 0.16 + rnd() * 0.08, 6, false);
    tg.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(tg.attributes.position.count).fill(rnd()), 1));
    fibres.add(new THREE.Mesh(tg, fibreMat));
  }
  g.add(fibres);

  // ---------------------------------------------------------------- blood vessels from the disc
  const vesselMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uFog, uLightPos; uniform float uDim; varying vec3 vN, vW;
      void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uLightPos - vW);
        float nv = max(dot(N, V), 0.);
        vec3 c = vec3(0.5, 0.035, 0.03) * (0.25 + 0.85 * max(dot(N, L), 0.)) * (0.45 + 0.55 * nv);   // darker at the edges
        c += vec3(1.1, 0.35, 0.3) * smoothstep(0.82, 0.98, nv) * 0.35;                            // the central light reflex
        c += vec3(1.0, 0.55, 0.5) * pow(max(dot(N, normalize(L + V)), 0.), 60.) * 0.9;
        float fog = 1. - exp(-length(cameraPosition - vW) * 0.012);
        gl_FragColor = vec4(mix(c * uDim, uFog, fog), 1.); }`,
  });
  const vessels = new THREE.Group();
  const branch = (from, dir, len, rad, depth) => {
    const pts = [from.clone()];
    let p = from.clone(), d = dir.clone();
    for (let k = 0; k < 6; k++) {
      d.applyAxisAngle(new THREE.Vector3(0, 1, 0), (rnd() - 0.5) * 0.5);
      p = p.clone().addScaledVector(d, len / 6);
      p.y = Math.max(floorY(p.x, p.z) + 4.2 + rad, p.y * 0.5);
      pts.push(p);
    }
    vessels.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, rad, 12, false), vesselMat));
    if (depth > 0) for (let b = 0; b < 2; b++) {
      const at = pts[2 + Math.floor(rnd() * 3)];
      branch(at, d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (b ? 1 : -1) * (0.5 + rnd() * 0.5)), len * 0.6, rad * 0.62, depth - 1);
    }
  };
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + rnd() * 0.4;
    const st = new THREE.Vector3(DISC.x + Math.cos(a) * 2, -3, DISC.z + Math.sin(a) * 2);
    branch(st, new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize(), 60, 0.42, 2);
  }
  g.add(vessels);
  return { group: g, U, sensors, fibres, vessels, floor };
}
