// scenes/3d/lib/earth.js -- the trip at kinesin scale: if a kinesin were your size, one metre of nerve would be a walk
// twice around the Earth. A night-blue Earth from the real coastlines (assets/land.png), clouds, an atmosphere rim,
// stars; a glowing trail that winds twice round the planet behind a bright walker; then three days and nights spin by.
// Units: Earth radius 1, centred at the origin.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { glowTex } from './human.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rampF = (t, a, b) => easeIO(clamp01((t - a) / (b - a)));
const TILT = 23.4 * Math.PI / 180;
const INC = 24 * Math.PI / 180;              // the trail's great circle, inclined to the equator

export function buildEarth(P, renderer, { ov = null } = {}) {
  const group = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.z = TILT; group.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const tex = new THREE.TextureLoader().load('/assets/land.png');
  tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  // ---------------------------------------------------------------- the Earth
  const EU = { uLand: { value: tex }, uSun: { value: V3(1, 0.3, 0.6).normalize() }, uNight: { value: 0 }, uTime: { value: 0 }, uLit: { value: 1 } };
  const earthMat = new THREE.ShaderMaterial({
    uniforms: EU,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vObj;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz;
        vUv = uv; vObj = position; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `${NOISE}
      uniform sampler2D uLand; uniform vec3 uSun; uniform float uNight, uTime, uLit;
      varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vObj;
      void main(){
        vec3 N = normalize(vN), V = normalize(vV), S = normalize(uSun);
        vec3 L = texture2D(uLand, vUv).rgb;
        float land = smoothstep(0.35, 0.65, L.r), coast = smoothstep(0.08, 0.5, L.g) * (1. - land);
        float lat = (vUv.y - 0.5) * 3.14159;
        float ice = smoothstep(1.13, 1.22, abs(lat));
        float n1 = fbm(vObj.xy * 9. + vObj.z * 4.), n2 = fbm(vObj.yz * 22. + 3.);
        vec3 sea = mix(vec3(0.015, 0.06, 0.13), vec3(0.03, 0.14, 0.24), coast * 0.9 + 0.15 * n2);
        vec3 ground = mix(vec3(0.16, 0.24, 0.12), vec3(0.42, 0.36, 0.22), smoothstep(0.35, 0.7, n1));
        ground = mix(ground, vec3(0.5, 0.42, 0.28), smoothstep(-0.1, 0.4, -abs(lat) + 0.45) * 0.4 * n2);
        vec3 c = mix(sea, ground, land);
        c = mix(c, vec3(0.85, 0.9, 0.95), ice);
        // clouds (drift slowly in the object frame)
        vec3 q = vObj * 3.2 + vec3(uTime * 0.02, 0., 0.);
        float cl = smoothstep(0.52, 0.8, fbm(q.xy * 1.7 + q.z) * 0.6 + fbm(q.yz * 3.3 - q.x) * 0.5);
        c = mix(c, vec3(0.92, 0.95, 1.0), cl * 0.75);
        // light: a soft studio light during the walk (uNight 0), a sharp terminator for the days (uNight 1)
        float ndl = dot(N, S);
        float day = mix(0.55 + 0.45 * smoothstep(-0.6, 0.9, ndl), smoothstep(-0.12, 0.18, ndl), uNight);
        float spec = pow(max(dot(reflect(-S, N), V), 0.), 60.) * (1. - land) * (1. - cl) * 0.22 * day;
        vec3 col = c * (0.08 + 1.25 * day) * uLit + vec3(1., 0.95, 0.85) * spec * uLit;
        // city lights on the night side's land
        vec2 g = vUv * vec2(900., 450.);
        float city = step(0.86, h21(floor(g))) * smoothstep(0.35, 0.0, length(fract(g) - 0.5)) * land * (1. - ice);
        city *= 0.5 + 0.5 * vnoise(vUv * vec2(60., 30.));
        col += vec3(1.0, 0.72, 0.36) * city * 2.2 * uNight * (1. - smoothstep(-0.2, 0.05, ndl));
        // atmosphere rim on the surface
        float f = pow(1. - max(dot(N, V), 0.), 3.);
        col += vec3(0.25, 0.6, 1.0) * f * (0.25 + 0.75 * mix(1., smoothstep(-0.3, 0.4, ndl), uNight));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96), earthMat);
  spin.add(earth);
  // the atmosphere halo (a back-faced shell, additive)
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.08, 96, 48), new THREE.ShaderMaterial({
    uniforms: { uSun: EU.uSun, uNight: EU.uNight },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uNight; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 N = normalize(vN), V = normalize(vV); float d = dot(N, V);
        float rim = pow(clamp(1. + d * 1.0, 0., 1.), 0.) * smoothstep(0.0, -0.55, d) * smoothstep(-1.0, -0.42, d);
        float lit = mix(1., smoothstep(-0.4, 0.5, dot(-N, normalize(uSun))), uNight);
        gl_FragColor = vec4(vec3(0.3, 0.62, 1.0) * rim * 1.6 * (0.3 + 0.7 * lit), 1.); }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  tilt.add(atm);
  // stars
  {
    const rnd = mulberry(77), n = 2600, pos = new Float32Array(n * 3), sz = new Float32Array(n), cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 60;
      pos.set([Math.sqrt(1 - u * u) * Math.cos(a) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(a) * r], i * 3);
      sz[i] = 1.2 + 3.5 * Math.pow(rnd(), 6);
      const w = rnd(); cc.set([0.75 + 0.25 * w, 0.82 + 0.1 * w, 1.0 - 0.2 * w], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const stars = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * 1.6; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC * exp(-r * r * 28.) * 0.9, 1.); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    stars.renderOrder = -10; group.add(stars);
  }

  // ---------------------------------------------------------------- the trail: two laps round an inclined great circle
  const LAPS = 2;
  const trailPt = (s, r = 1.012) => {           // s in laps (0..2), point in the spin frame
    const a = s * Math.PI * 2;
    const off = (s / LAPS - 0.5) * 0.07;         // the second lap runs beside the first
    const p = V3(Math.cos(a), off, -Math.sin(a)).normalize();
    p.applyAxisAngle(V3(1, 0, 0), INC);
    return p.multiplyScalar(r);
  };
  const pts = [];
  for (let i = 0; i <= 720; i++) pts.push(trailPt(i / 720 * LAPS));
  const curve = new THREE.CatmullRomCurve3(pts);
  const TU = { uProg: { value: 0 }, uCol: { value: new THREE.Color(P.nerve) }, uOp: { value: 1 } };
  const trail = new THREE.Mesh(new THREE.TubeGeometry(curve, 1440, 0.011, 8, false), new THREE.ShaderMaterial({
    uniforms: TU,
    vertexShader: 'varying float vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv.x; vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: `uniform float uProg, uOp; uniform vec3 uCol; varying float vU; varying vec3 vN; varying vec3 vV;
      void main(){ if (vU > uProg) discard;
        float head = exp(-(uProg - vU) * 60.);
        float f = 0.7 + 0.6 * pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.5);
        gl_FragColor = vec4(uCol * (1.6 + 7. * head) * f * uOp, 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  trail.renderOrder = 4; spin.add(trail);
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color('#FFC860'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true }));
  head.renderOrder = 6; spin.add(head);
  const startPin = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(P.cool), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  startPin.renderOrder = 6; spin.add(startPin); startPin.position.copy(trailPt(0, 1.02)); startPin.scale.setScalar(0.07);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color('#FFF1D0'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sun.renderOrder = -9; group.add(sun);

  // ---------------------------------------------------------------- time
  // walk: s goes 0 -> 2 laps from "trip" to "yet"; the globe turns so the walker stays near the front
  const lapsAt = (t, A) => LAPS * rampF(t, A.trip - 0.25, A.yet - 0.1);
  const daysAt = (t, A) => 3 * clamp01((t - (A.fastest - 0.1)) / (A.days + 0.5 - (A.fastest - 0.1)));
  const out = { group, earth };
  const SPIN0 = -Math.PI / 2 + 0.35;
  out.update = (t, A, D) => {
    const s = lapsAt(t, A);
    const d = daysAt(t, A);
    EU.uTime.value = t;
    // the walk turns the globe about the trail's axis... approximated by the polar spin plus a gentle settle
    spin.rotation.y = SPIN0 - (s + d) * Math.PI * 2 - 0.05 * (t - A.trip);
    TU.uProg.value = Math.max(0.0005, s / LAPS);
    const hp = trailPt(Math.min(s, LAPS), 1.02);
    head.position.copy(hp);
    const walking = s > 0.001 && s < LAPS - 0.001 ? 1 : 0;
    head.scale.setScalar(0.11 + 0.04 * walking + 0.01 * Math.sin(t * 14));
    head.material.opacity = s > 0.001 ? 1 : 0;
    startPin.material.opacity = 0.8 * rampF(t, A.trip - 0.5, A.trip);
    // night falls in for the days; the sun sits to the upper right, behind
    const night = rampF(t, A.yet - 0.2, A.fastest + 0.3);
    EU.uNight.value = night;
    const sunDir = V3(0.85, 0.35, -0.4).normalize();
    EU.uSun.value.copy(sunDir.clone().lerp(V3(-0.5, 0.6, 0.65).normalize(), 1 - night).normalize());
    sun.position.copy(sunDir.clone().multiplyScalar(40)); sun.scale.setScalar(10); sun.material.opacity = night;
    TU.uOp.value = 1 - 0.45 * night;
  };
  out.camera = (t, A) => {
    // a slow push in and drift; the Earth sits in the middle of the frame, a little low
    const u = clamp01((t - (A.trip - 1.45)) / 8.2);
    const k = easeIO(u);
    const dist = 7.6 - 0.9 * k;
    const el = 0.42 - 0.12 * k, az = 0.15 - 0.2 * k;
    const pos = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist);
    return { pos, tgt: V3(0, 0.38, 0), fov: 30 };
  };

  // ---------------------------------------------------------------- labels
  const E = ov ? {
    scale: ov.el('IF A KINESIN WERE YOUR SIZE', 't label'),
    steps: ov.el('1 METRE = 125 MILLION STEPS', 't small'),
    laps: ov.el('≈ 2×', 't big'),
    lapsLab: ov.el('AROUND THE EARTH', 't small'),
    day: ov.el('DAY 1', 't mid'),
    fast: ov.el('FASTEST PARCELS: 2½–4 DAYS', 't label'),
  } : null;
  if (E) { E.laps.style.color = P.nerve; E.lapsLab.style.color = P.nerve; E.day.style.color = P.amber; E.steps.style.color = P.cool; }
  out.overlays = (t, on, ovv, place, fadeWin, popScale, A) => {
    if (!E) return;
    const end = A.meanwhile - 0.2;
    place(E.scale, 540, 290, on ? fadeWin(t, A.trip - 0.6, A.yet - 0.1, 0.25) : 0);
    place(E.steps, 540, 1690, on ? fadeWin(t, A.trip - 0.3, A.yet - 0.1, 0.25) : 0);
    place(E.laps, 540, 410, on ? fadeWin(t, A.twice - 0.15, A.yet - 0.1, 0.2) : 0, popScale(t, A.twice - 0.15));
    place(E.lapsLab, 540, 530, on ? fadeWin(t, A.earth - 0.15, A.yet - 0.1, 0.2) : 0);
    const d = daysAt(t, A);
    E.day.textContent = `DAY ${Math.min(3, Math.floor(d) + 1)}`;
    place(E.day, 540, 380, on ? fadeWin(t, A.fastest - 0.1, end, 0.2) : 0, popScale(t, A.fastest - 0.1 + Math.min(2, Math.floor(d)) * 0.0));
    place(E.fast, 540, 470, on ? fadeWin(t, A.days - 0.6, end, 0.2) : 0);
  };
  return out;
}
