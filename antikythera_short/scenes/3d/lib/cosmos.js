// scenes/3d/lib/cosmos.js -- the sky the machine predicted (abstract units).
//   buildEclipse() -> { group, update(k, t) }   a total solar eclipse: the Sun (limb-darkened), the Moon sliding over
//                                               it, the corona with streamers, a diamond ring at second contact
//   buildOrbit()   -> { group, update(t, M), moonPos(M) }  Earth and the Moon on an exaggerated ellipse (e = 0.35),
//                                               the Moon moving by Kepler's law, a trail of dots at equal times
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

const TAU = Math.PI * 2;

function stars(n, R, seed, size = 2.2) {
  const r = mulberry(seed), p = new Float32Array(n * 3), m = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, -Math.abs(r() * 2 - 1) - 0.3).normalize().multiplyScalar(R); p.set([v.x, v.y, v.z], i * 3); m[i] = Math.pow(r(), 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('mag', new THREE.BufferAttribute(m, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } },
    vertexShader: `attribute float mag; varying float vM; void main(){ vM = mag; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = ${size.toFixed(1)} + mag * 5.; }`,
    fragmentShader: 'uniform float uK; varying float vM; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q,q) * 4.; if (r > 1.) discard; gl_FragColor = vec4(vec3(0.9, 0.95, 1.) * (0.3 + vM * 4.) * exp(-r * 5.) * uK, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; return pts;
}

export function buildEclipse() {
  const group = new THREE.Group();
  const st = stars(900, 300, 4); group.add(st);
  const sunM = new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uK; varying vec3 vN; varying vec3 vV; void main(){ float mu = max(dot(vN, vV), 0.); vec3 c = vec3(14., 11., 7.5) * (0.4 + 0.6 * pow(mu, 0.5)); gl_FragColor = vec4(c * uK, 1.); }' });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), sunM); group.add(sun);
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float uK, uT; varying vec2 vP;
      void main(){ float r = length(vP); if (r < 0.98) discard; float a = atan(vP.y, vP.x);
        float streak = fbm(vec2(a * 3.2, r * 0.4)) * 0.7 + 0.5 * pow(abs(cos(a)), 6.) ;
        float f = exp(-(r - 1.) * (2.6 - streak * 1.4)) * (0.6 + 0.8 * streak);
        f += exp(-(r - 1.) * 18.) * 1.5;
        gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * f * 2.2 * uK, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  corona.position.z = -0.5; group.add(corona);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.03, 48, 24), new THREE.MeshBasicMaterial({ color: '#000' })); group.add(moon);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.1, 'rgba(255,255,255,0.6)'); g.addColorStop(0.35, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(8, 7.5, 7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.scale.setScalar(2.6); group.add(ring);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1.6, 1.3, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(9); halo.position.z = -1; group.add(halo);
  /** k: 0 Moon to the right .. 0.5 centred (totality) .. 1 to the left */
  function update(k, t) {
    const x = (0.5 - k) * 2 * 2.3;
    moon.position.set(x, x * 0.12, 0.6);
    const cover = Math.max(0, 1 - Math.abs(x) / 2.05);                  // overlap fraction (roughly)
    const total = Math.max(0, 1 - Math.abs(x) / 0.06);
    corona.material.uniforms.uK.value = Math.pow(Math.max(0, 1 - Math.abs(x) / 0.5), 1.5);
    corona.material.uniforms.uT.value = t;
    halo.material.opacity = 1 - cover * 0.95;
    sunM.uniforms.uK.value = 1;
    // the diamond ring: a bright bead at the last sliver
    const dr = Math.exp(-((Math.abs(x) - 0.09) ** 2) / 0.002) * (1 - total);
    ring.material.opacity = dr; ring.position.set(x > 0 ? -0.98 : 0.98, 0.1, 0.9);
    st.material.uniforms.uK.value = 0.3 + 0.7 * cover;
  }
  return { group, update, sun, moon };
}

function earthMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3(-1, 0.4, 0.6).normalize() }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE} uniform vec3 uSun; uniform float uT; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){
        vec3 p = normalize(vP);
        float land = smoothstep(0.52, 0.56, vnoise3(p * 1.6) * 0.6 + vnoise3(p * 4.) * 0.3 + vnoise3(p * 11.) * 0.1);
        float ice = smoothstep(0.82, 0.9, abs(p.y));
        vec3 c = mix(vec3(0.02, 0.09, 0.25), mix(vec3(0.16, 0.3, 0.1), vec3(0.45, 0.38, 0.24), vnoise3(p * 6.)), land);
        c = mix(c, vec3(0.9), ice);
        float cl = smoothstep(0.5, 0.75, vnoise3(p * 3. + vec3(uT * 0.02, 0., 0.)) * 0.7 + vnoise3(p * 9.) * 0.3);
        c = mix(c, vec3(0.85), cl * 0.55);
        float d = max(dot(normalize(vN), uSun), 0.);
        vec3 V = normalize(cameraPosition - vW);
        float rim = pow(max(1. - dot(normalize(vN), V), 0.), 3.);
        vec3 col = c * (0.03 + 1.15 * d) + vec3(0.3, 0.55, 1.0) * rim * (0.1 + d) * 0.5;
        gl_FragColor = vec4(col, 1.); }` });
}
function moonMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3(-1, 0.4, 0.6).normalize() } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform vec3 uSun; varying vec3 vN; varying vec3 vP;
      void main(){ vec3 p = normalize(vP); float m = vnoise3(p * 3.) * 0.6 + vnoise3(p * 9.) * 0.3 + vnoise3(p * 25.) * 0.1;
        vec3 c = vec3(0.55, 0.54, 0.52) * (0.55 + 0.6 * m) * (1. - 0.4 * smoothstep(0.55, 0.7, vnoise3(p * 2. + 4.)));
        float d = max(dot(normalize(vN), uSun), 0.); gl_FragColor = vec4(c * (0.03 + 1.4 * d), 1.); }` });
}

export const ORBIT = { a: 4.2, e: 0.4 };
/** Kepler: mean anomaly M -> position on the ellipse (Earth at a focus, perigee on +x). */
export function keplerPos(M) {
  let E = M; for (let i = 0; i < 8; i++) E = E - (E - ORBIT.e * Math.sin(E) - M) / (1 - ORBIT.e * Math.cos(E));
  const a = ORBIT.a, b = a * Math.sqrt(1 - ORBIT.e ** 2);
  return new THREE.Vector3(a * (Math.cos(E) - ORBIT.e), 0, -b * Math.sin(E));
}

export function buildOrbit() {
  const group = new THREE.Group();
  const st = stars(1400, 300, 9, 1.6); group.add(st);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.8, 64, 32), earthMat()); earth.rotation.z = 0.41; group.add(earth);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(0.85, 48, 24), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float r = pow(max(1. - abs(dot(vN, vV)), 0.), 5.); gl_FragColor = vec4(vec3(0.3, 0.55, 1.0) * r * 0.5, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }));
  group.add(atmo);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 24), moonMat()); group.add(moon);
  // the orbit: a thin glowing ellipse
  const pts = []; for (let i = 0; i <= 256; i++) pts.push(keplerPos((i / 256) * TAU));
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 256, 0.025, 6, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.9, 0.5), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(line);
  // trail: dots at equal time steps behind the Moon (wide gaps = fast)
  const NT = 16, trail = [];
  const dotM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 1.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < NT; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), dotM.clone()); group.add(d); trail.push(d); }
  function update(t, M, dM = 0.14) {
    earth.rotation.y = t * 0.3; earth.material.uniforms.uT.value = t;
    moon.position.copy(keplerPos(M));
    trail.forEach((d, i) => { d.position.copy(keplerPos(M - (i + 1) * dM)); d.material.opacity = (1 - i / NT) * 0.9; });
  }
  return { group, update, earth, moon, line };
}
