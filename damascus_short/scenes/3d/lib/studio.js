// scenes/3d/lib/studio.js -- the black "legend" studio: a smoky dark backdrop with a warm glow behind the subject,
// a softbox environment for the steel's reflections (rotated over time so highlights sweep along the blade), and a
// key / rim / kicker light rig.
import * as THREE from 'three';
import { NOISE } from '/scenes/3d/lib/common.js';

export function studioBackdrop({ radius = 30, glowDir = [0, 0.05, -1], warm = '#3A1C08', cool = '#0E2236' } = {}) {
  const U = { uT: { value: 0 }, uGlowDir: { value: new THREE.Vector3(...glowDir).normalize() }, uWarm: { value: new THREE.Color(warm) },
    uCool: { value: new THREE.Color(cool) }, uGlow: { value: 1 }, uPhase: { value: 0 }, uWrap: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `${NOISE}
      uniform vec3 uGlowDir, uWarm, uCool; uniform float uT, uGlow, uPhase, uWrap; varying vec3 vD;
      void main(){
        float g = max(dot(vD, uGlowDir), 0.);
        vec2 cp = vec2(cos(uPhase), sin(uPhase)) * 0.6;
        vec2 uv = vec2(atan(vD.x, -vD.z) * 1.4, vD.y * 2.2);
        // the slow drift is linear in the phase; uWrap crossfades to the drift one period back, so the end meets frame 0
        float s1 = fbm(uv * 2.2 + cp + vec2(0., uPhase * 0.08));
        if (uWrap > 0.) s1 = mix(s1, fbm(uv * 2.2 + cp + vec2(0., (uPhase - 6.2831853) * 0.08)), uWrap);
        float smoke = s1 * 0.65 + fbm(uv * 5.1 - cp * 1.3) * 0.35;
        vec3 c = uCool * (0.12 + 1.1 * pow(g, 4.)) * (0.35 + 1.3 * smoke * smoke);
        c += uWarm * pow(g, 14.) * (0.4 + 1.2 * smoke) * 1.6;
        c *= uGlow * smoothstep(-0.7, 0.2, vD.y + 0.3);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return { mesh, U };
}

/** A softbox environment for reflections (PMREM). */
export function softboxEnv(renderer, { warm = 1, cool = 1 } = {}) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x020203);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.035, 0.03, 0.028), vec3(0.11, 0.12, 0.14), smoothstep(-0.5, 0.9, vD.y)); gl_FragColor = vec4(c, 1.); }' }));
  s.add(dome);
  const box = (w, h, color, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m);
  };
  box(7, 1.0, new THREE.Color(3.2, 3.2, 3.4), [0, 4.5, 0.6], [0, 0, 0]);                 // the long strip overhead
  box(2.2, 3.5, new THREE.Color(2.4 * warm, 1.45 * warm, 0.8 * warm), [-4.2, 1.2, 2.4], [0, 0, 0]);   // warm key box
  box(0.8, 4.0, new THREE.Color(1.4 * cool, 2.2 * cool, 3.6 * cool), [4.2, 0.8, -2.2], [0, 0, 0]);   // cool strip, back right
  box(5, 0.5, new THREE.Color(0.9, 0.9, 1.0), [0, -3.5, 2.5], [0, 0, 0]);             // a low bounce card
  box(1.4, 1.4, new THREE.Color(1.6, 1.6, 1.6), [2.5, 3.0, 3.5], [0, 0, 0]);                // a small kicker
  const env = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return env;
}

/** key (warm spot, shadows), rim (cool, from behind), fill. */
export function studioLights({ shadow = true } = {}) {
  const g = new THREE.Group();
  const key = new THREE.SpotLight(0xFFD6A8, 28, 12, 0.55, 0.7, 1.6);
  key.position.set(-1.6, 2.4, 2.0);
  if (shadow) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.00012; key.shadow.normalBias = 0.004; key.shadow.camera.near = 0.5; key.shadow.camera.far = 8; }
  const rim = new THREE.DirectionalLight(0x9CC6FF, 2.4); rim.position.set(1.8, 1.5, -2.6);
  const kick = new THREE.DirectionalLight(0xFFB070, 0.9); kick.position.set(2.2, -0.6, 1.2);
  const fill = new THREE.HemisphereLight(0x2A3442, 0x120C08, 0.25);
  g.add(key, key.target, rim, rim.target, kick, kick.target, fill);
  return { group: g, key, rim, kick, fill };
}
