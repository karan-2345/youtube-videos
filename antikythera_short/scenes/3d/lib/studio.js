// scenes/3d/lib/studio.js -- the dark studio where the reconstruction stands (centimetres).
//   buildStudio(renderer) -> { group, env, sky, setSky(k, t, sunA, moonA), lights, motes }
// A walnut table top, a deep warm-black backdrop with a soft glow behind the machine, a warm key, a cool rim, dust
// in the light, and a night sky that can rise behind the machine: stars, a faint Milky Way and the zodiac belt (a
// gold ecliptic with twelve marks) on which a sun and a moon glow in step with the dial's pointers.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { NOISE, mulberry } from './common.js';
import { woodCm } from './machine.js';

export function studioEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.background = new THREE.Color('#050403');
  const panel = (w, h, col, pos, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.copy(pos); m.lookAt(look); s.add(m); };
  panel(9, 6, new THREE.Color(4.0, 2.9, 1.8), new THREE.Vector3(-6, 6, 5), new THREE.Vector3(0, 0, 0));      // warm softbox
  panel(7, 5, new THREE.Color(2.4, 1.7, 1.05), new THREE.Vector3(-7, 2, -5), new THREE.Vector3(0, 0, 0));     // warm, behind left
  panel(2, 10, new THREE.Color(1.2, 1.7, 2.6), new THREE.Vector3(7, 3, -5), new THREE.Vector3(0, 0, 0));      // cool strip
  panel(14, 3, new THREE.Color(0.9, 0.6, 0.38), new THREE.Vector3(0, -3, 8), new THREE.Vector3(0, 0, 0));     // table bounce
  panel(6, 5, new THREE.Color(2.0, 1.45, 0.9), new THREE.Vector3(7, 6, 6), new THREE.Vector3(0, 0, 0));
  panel(8, 4, new THREE.Color(1.0, 0.75, 0.5), new THREE.Vector3(0, 8, -2), new THREE.Vector3(0, 0, 0));
  const env = pm.fromScene(s, 0.03).texture;
  const room = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  return { env, room };
}

export function buildStudio() {
  const group = new THREE.Group();
  // table: a big walnut top (grain along x), its far edge lost in the dark
  const table = new THREE.Mesh(new THREE.BoxGeometry(260, 4, 160), woodCm('#2B1A10', 'x', 0.72));
  table.position.set(0, -17 - 2, 10); table.receiveShadow = true; group.add(table);
  // backdrop: a huge sphere, warm-black with a soft glow behind the machine
  const back = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: new THREE.Color('#3A2412') }, uBase: { value: new THREE.Color('#060403') }, uK: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uGlow, uBase; uniform float uK; varying vec3 vD;
      void main(){ float g = pow(max(dot(vD, normalize(vec3(0.1, 0.25, -1.))), 0.), 6.); vec3 c = uBase + uGlow * g * 0.7 * uK; gl_FragColor = vec4(c, 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false }));
  back.renderOrder = -10; group.add(back);

  // the night sky (fades in on "a model of the sky")
  const sky = new THREE.Group(); group.add(sky);
  const rnd = mulberry(5);
  const N = 4200, pos = new Float32Array(N * 3), mag = new Float32Array(N), tint = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    let d;
    if (i < N * 0.55) { // a band (the Milky Way) across the sky
      const a = rnd() * Math.PI * 2, w = (rnd() - 0.5) * 0.35 * (rnd() + 0.2);
      d = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.55 + w, Math.sin(a) * 0.4 - 0.8 + w * 0.5).normalize();
    } else d = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    if (d.z > 0.2) d.z = -d.z;                     // keep stars behind the machine
    pos.set([d.x * 2500, d.y * 2500, d.z * 2500], i * 3);
    mag[i] = Math.pow(rnd(), 6);
    const T = rnd(); const c = T < 0.2 ? [1, 0.78, 0.6] : T < 0.75 ? [1, 0.96, 0.9] : [0.75, 0.85, 1];
    tint.set(c, i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('mag', new THREE.BufferAttribute(mag, 1)); sg.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uT: { value: 0 } },
    vertexShader: `attribute float mag; attribute vec3 tint; varying vec3 vC; varying float vM; uniform float uT;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = 1.6 + mag * 5.5; vC = tint; vM = mag * (0.85 + 0.15 * sin(uT * 3. + position.x)); }`,
    fragmentShader: `uniform float uK; varying vec3 vC; varying float vM;
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.; if (r > 1.) discard;
        float core = exp(-r * 6.); gl_FragColor = vec4(vC * (0.35 + vM * 5.) * core * uK, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; stars.renderOrder = -9; sky.add(stars);
  // Milky Way glow: a soft band on a second sphere
  const mw = new THREE.Mesh(new THREE.SphereGeometry(2600, 64, 32), new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float uK; varying vec3 vD;
      void main(){ vec3 n = normalize(vec3(0., -0.55, 0.4)); float b = dot(vD, normalize(cross(vec3(1.,0.,0.), n)));
        float band = exp(-b * b * 18.) * (0.55 + 0.45 * fbm(vD.xy * 6. + vD.z * 3.));
        float dust = smoothstep(0.55, 0.75, fbm(vD.xy * 11. + 3.)) * exp(-b * b * 60.);
        vec3 c = vec3(0.16, 0.18, 0.26) * band * (1. - dust * 0.8) + vec3(0.02, 0.025, 0.05);
        gl_FragColor = vec4(c * uK, 1.); }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  mw.renderOrder = -9; sky.add(mw);
  // the zodiac belt: a gold ring tilted across the sky behind the machine, with 12 marks
  const belt = new THREE.Group(); belt.rotation.set(-0.35, 0.0, 0.32); belt.position.set(0, 40, -60); sky.add(belt);
  const R = 120;
  const beltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const beltRing = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 6, 256), beltMat); beltRing.rotation.x = Math.PI / 2; belt.add(beltRing);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), beltMat); t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); belt.add(t);
  }
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,255,255,0.75)'); g.addColorStop(0.4, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); return t; })();
  const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(6, 4.2, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunS.scale.setScalar(26); belt.add(sunS);
  const moonS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(2.2, 2.4, 2.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  moonS.scale.setScalar(14); belt.add(moonS);

  function setSky(k, t, sunA, moonA) {
    sky.visible = k > 0.001;
    starMat.uniforms.uK.value = k; starMat.uniforms.uT.value = t; mw.material.uniforms.uK.value = k;
    beltMat.opacity = k * 0.8;
    sunS.material.opacity = k; moonS.material.opacity = k;
    sunS.position.set(Math.cos(sunA) * R, 0, Math.sin(sunA) * R);
    moonS.position.set(Math.cos(moonA) * R, 0, Math.sin(moonA) * R);
    back.material.uniforms.uK.value = 1 - 0.7 * k;
  }

  // lights
  const key = new THREE.SpotLight(new THREE.Color('#FFD7A8'), 9000, 0, 0.42, 0.7, 2);
  key.position.set(-55, 70, 70); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 40; key.shadow.camera.far = 300; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight(new THREE.Color('#9CC4FF'), 1.4); rim.position.set(60, 40, -70);
  const fill = new THREE.HemisphereLight(new THREE.Color('#2A2230'), new THREE.Color('#1A0F08'), 0.25);
  const backKey = new THREE.SpotLight(new THREE.Color('#FFD2A0'), 0, 0, 0.5, 0.7, 2);
  backKey.position.set(-40, 55, -75); backKey.target.position.set(0, -2, -4);
  group.add(key, key.target, rim, rim.target, fill, backKey, backKey.target);
  return { group, table, back, sky, setSky, key, rim, fill, belt, backKey };
}
