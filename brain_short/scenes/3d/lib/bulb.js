// scenes/3d/lib/bulb.js -- an old-style hanging lightbulb: blown glass (an A-shape lathe), a glass stem with two
// support wires that hold the "filament" (here: a small glowing brain), a brass screw base with threads, a ceramic
// socket and a cloth cord going up. Hanging: the glass is centred on the origin, radius 1, the base points up (+y).
import * as THREE from 'three';

// the glass profile (radius, y), from the bottom tip up to the neck
function glassProfile() {
  const pts = [];
  const R = 1;
  for (let i = 0; i <= 40; i++) {                 // the round body: a sphere up to about 50 degrees above the equator
    const a = -Math.PI / 2 + (i / 40) * (Math.PI / 2 + 0.85);
    pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * R), Math.sin(a) * R));
  }
  const last = pts[pts.length - 1];
  for (let i = 1; i <= 24; i++) {                 // the neck: an S-curve into the base radius
    const u = i / 24, s = u * u * (3 - 2 * u);
    pts.push(new THREE.Vector2(last.x + (0.39 - last.x) * s, last.y + (1.42 - last.y) * u));
  }
  return pts;
}

const GLASS_VS = /* glsl */`
  varying vec3 vN, vV, vW;
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.);
    vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const GLASS_FS = /* glsl */`
  uniform vec3 uColor, uWarm, uKey, uKey2, uCenter; uniform float uAlpha, uBack, uGlow;
  varying vec3 vN, vV, vW;
  void main(){
    vec3 N = normalize(vN), V = normalize(vV);
    if (uBack > .5) N = -N;
    float ndv = clamp(dot(N, V), 0., 1.);
    float f = pow(1. - ndv, 3.);
    vec3 R = reflect(-V, N);
    float s1 = pow(max(dot(R, normalize(uKey)), 0.), 120.) * 2.2 + pow(max(dot(R, normalize(uKey)), 0.), 16.) * 0.025;
    float s2 = pow(max(dot(R, normalize(uKey2)), 0.), 50.) * 0.6;
    // the inner light catches the glass: warm, strongest near the filament and on grazing angles
    float near = exp(-pow(length(vW - uCenter), 2.) * 0.8);
    vec3 c = uColor * (0.006 + 0.32 * f) + vec3(1., .97, .92) * (s1 + s2) + uWarm * uGlow * (0.012 + 0.22 * f) * (0.3 + near);
    gl_FragColor = vec4(c * uAlpha, 1.);
  }`;

export function buildBulb(P, env, { cord = 9 } = {}) {
  const g = new THREE.Group();
  const U = {
    uColor: { value: new THREE.Color(P.glass) }, uWarm: { value: new THREE.Color(P.tungsten) }, uAlpha: { value: 1 },
    uBack: { value: 0 }, uGlow: { value: 1 }, uKey: { value: new THREE.Vector3(-0.6, 0.7, 0.5) },
    uKey2: { value: new THREE.Vector3(0.8, 0.3, 0.4) }, uCenter: { value: new THREE.Vector3() },
  };
  const geo = new THREE.LatheGeometry(glassProfile(), 96);
  const front = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: GLASS_VS, fragmentShader: GLASS_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const UB = { ...U, uBack: { value: 1 }, uAlpha: { value: 0.35 } };
  const back = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: UB, vertexShader: GLASS_VS, fragmentShader: GLASS_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  front.renderOrder = 30; back.renderOrder = 29;
  g.add(back, front);

  // the glass stem and two support wires down to the filament
  const stemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glass).multiplyScalar(0.12), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.75, 24, 1, true), stemMat);
  stem.position.y = 1.05; stem.renderOrder = 28; g.add(stem);
  const wireMat = new THREE.MeshStandardMaterial({ color: '#B8B0A0', metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.6 });
  const wires = [];
  for (const s of [1, -1]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0.04 * s, 0.75, 0), new THREE.Vector3(0.1 * s, 0.5, 0.02),
      new THREE.Vector3(0.12 * s, 0.13, 0.0)]);
    const w = new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.009, 6), wireMat);
    g.add(w); wires.push(w);
  }

  // brass screw base with threads, a black glass insulator and a contact; above it the ceramic socket
  const baseProfile = [];
  for (let i = 0; i <= 120; i++) {
    const y = 1.36 + (i / 120) * 0.62;
    const thread = 0.028 * Math.sin((y - 1.36) / 0.62 * Math.PI * 2 * 5.5) ;
    baseProfile.push(new THREE.Vector2(0.405 + thread * Math.min(1, (y - 1.36) * 12) * Math.min(1, (1.98 - y) * 12), y));
  }
  const brass = new THREE.MeshStandardMaterial({ color: '#C9A15A', metalness: 1, roughness: 0.28, envMap: env, envMapIntensity: 1.1 });
  const base = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 72), brass);
  g.add(base);
  const socketProfile = [new THREE.Vector2(0.47, 1.9), new THREE.Vector2(0.5, 1.95), new THREE.Vector2(0.5, 2.7),
    new THREE.Vector2(0.44, 2.85), new THREE.Vector2(0.2, 2.95), new THREE.Vector2(0.08, 3.0)];
  const socketMat = new THREE.MeshStandardMaterial({ color: '#1B1A19', metalness: 0.3, roughness: 0.35, envMap: env, envMapIntensity: 0.7 });
  const socket = new THREE.Mesh(new THREE.LatheGeometry(socketProfile, 64), socketMat);
  g.add(socket);
  const ringMat = new THREE.MeshStandardMaterial({ color: '#8C6A36', metalness: 1, roughness: 0.35, envMap: env, envMapIntensity: 1 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 12, 64), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 2.3; g.add(ring);
  const cordMat = new THREE.MeshStandardMaterial({ color: '#2A2420', roughness: 0.8, metalness: 0, envMap: env, envMapIntensity: 0.3 });
  const cordMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, cord, 12), cordMat);
  cordMesh.position.y = 3.0 + cord / 2; g.add(cordMesh);

  // a soft halo sprite around the glass (cheap volumetric glow)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(P.tungsten) }, uAmt: { value: 0.5 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv - .5;
      vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying vec2 vU;
      void main(){ float r = length(vU) * 2.; float a = exp(-r * r * 9.) * 0.9 + exp(-r * 4.5) * 0.25; gl_FragColor = vec4(uCol * a * uAmt * (1. - smoothstep(.85, 1., r)), 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
  }));
  halo.renderOrder = 27; halo.frustumCulled = false;
  g.add(halo);

  const light = new THREE.PointLight(P.tungsten, 30, 30, 2);
  g.add(light);
  return { group: g, U, UB, light, halo, wires, metals: [wireMat, brass, socketMat, ringMat, cordMat] };
}
