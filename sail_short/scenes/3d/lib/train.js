// scenes/3d/lib/train.js -- the everyday picture: a high-speed train at dusk on a straight line across farmland, seen
// from above. A glowing ball tossed sideways out of a window flies off at a slant: over the ground it keeps the
// train's forward speed, so its path (drawn as a trail fixed to the ground) leans forward.
//   buildTrain() -> { group, set({t, x, tossT, vBall, ...}), ballAt(t), trainSpeed }
// The track runs along +Z (up the frame in the top-down shot).
import * as THREE from 'three';
import { NOISE, patch, mulberry } from './common.js';

export function buildTrain({ seed = 3, VT = 20, VB = 15 } = {}) {
  const group = new THREE.Group();
  const rnd = mulberry(seed);
  // ---------------------------------------------------------------- ground: fields in strips, a farm road, the ballast
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1).rotateX(-Math.PI / 2), patch(new THREE.MeshStandardMaterial({ color: '#4B5A2E', roughness: 0.95 }), {
    vHead: 'varying vec3 vWp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz;' },
    fHead: 'varying vec3 vWp;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec2 p = vWp.xz;
          float fx = floor((p.x + 3.0) / 46.0), fz = floor(p.y / 120.0);
          float id = h21(vec2(fx, fz));
          vec3 a = vec3(0.30, 0.36, 0.16), b = vec3(0.52, 0.45, 0.25), c = vec3(0.24, 0.28, 0.14), d = vec3(0.45, 0.33, 0.2);
          vec3 fc = id < 0.3 ? a : id < 0.55 ? b : id < 0.8 ? c : d;
          float rows = 0.85 + 0.15 * sin((id > 0.5 ? p.x : p.y) * 3.1);
          fc *= rows * (0.8 + 0.4 * fbm(p * 0.08));
          float edge = min(abs(fract((p.x + 3.0) / 46.0) - 0.5), abs(fract(p.y / 120.0) - 0.5));
          fc = mix(vec3(0.16, 0.19, 0.09), fc, smoothstep(0.47, 0.44, 0.5 - edge));
          float road = smoothstep(2.4, 1.8, abs(p.x - 28.0));
          fc = mix(fc, vec3(0.55, 0.5, 0.42) * (0.8 + 0.3 * fbm(p * 0.5)), road);
          float ballast = smoothstep(3.4, 2.6, abs(p.x));
          fc = mix(fc, vec3(0.42, 0.4, 0.38) * (0.7 + 0.5 * h21(floor(p * 9.0))), ballast);
          diffuseColor.rgb = fc; }`,
    },
  }));
  ground.receiveShadow = true;
  group.add(ground);
  // rails and sleepers
  const steel = new THREE.MeshStandardMaterial({ color: '#C8CCD2', metalness: 1, roughness: 0.25 });
  for (const x of [-0.72, 0.72]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1400), steel); r.position.set(x, 0.26, 0); group.add(r);
  }
  const nSl = 2200;
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.16, 0.26), new THREE.MeshStandardMaterial({ color: '#5E5852', roughness: 0.9 }), nSl);
  const M = new THREE.Matrix4();
  for (let i = 0; i < nSl; i++) { M.makeTranslation(0, 0.1, -660 + i * 0.6); sl.setMatrixAt(i, M); }
  sl.receiveShadow = true; group.add(sl);
  // catenary poles
  const poleMat = new THREE.MeshStandardMaterial({ color: '#8C9096', metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 28; i++) {
    const z = -650 + i * 50;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 8, 8), poleMat); p.position.set(-3.6, 4, z); p.castShadow = true; group.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.12), poleMat); arm.position.set(-1.6, 7.6, z); arm.castShadow = true; group.add(arm);
  }
  const wire = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1400), poleMat); wire.position.set(0, 7.2, 0); group.add(wire);
  // trees along the field edges and the road
  const treeGeo = new THREE.SphereGeometry(1, 10, 8); treeGeo.scale(1, 1.15, 1); treeGeo.translate(0, 1, 0);
  const nT = 260;
  const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshStandardMaterial({ color: '#46602A', roughness: 1 }), nT);
  const Q = new THREE.Quaternion();
  for (let i = 0; i < nT; i++) {
    const row = rnd() < 0.5 ? 31.5 : (rnd() < 0.5 ? -26 - 34 * Math.floor(rnd() * 3) : 66 + 46 * Math.floor(rnd() * 3));
    const z = -650 + rnd() * 1300, s = 2.2 + rnd() * 2.6;
    M.compose(new THREE.Vector3(row + (rnd() - 0.5) * 3, 0, z), Q, new THREE.Vector3(s, s * (0.9 + rnd() * 0.5), s));
    trees.setMatrixAt(i, M);
  }
  trees.castShadow = true; group.add(trees);

  // ---------------------------------------------------------------- the train: three cars, a long nose
  const train = new THREE.Group(); group.add(train);
  const paint = new THREE.MeshPhysicalMaterial({ color: '#EEF1F4', metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#10161E', metalness: 0.4, roughness: 0.08, clearcoat: 1, emissive: new THREE.Color('#FFC27A'), emissiveIntensity: 0 });
  const stripe = new THREE.MeshStandardMaterial({ color: '#2A63D8', metalness: 0.3, roughness: 0.35 });
  const prof = new THREE.Shape();
  { const w = 1.6, h = 3.6, r = 0.9;
    prof.moveTo(-w, 0.5); prof.lineTo(w, 0.5); prof.lineTo(w, h - r); prof.quadraticCurveTo(w, h, w - r, h); prof.lineTo(-w + r, h); prof.quadraticCurveTo(-w, h, -w, h - r); prof.lineTo(-w, 0.5); }
  const CAR = 24;
  const carGeo = new THREE.ExtrudeGeometry(prof, { depth: CAR, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 3, curveSegments: 8 });
  const winU = { uLit: { value: 1 } };
  const winGeo = new THREE.BoxGeometry(3.28, 0.75, CAR - 2); winGeo.translate(0, 2.45, CAR / 2);
  const winMat = patch(glass, { uniforms: winU, vHead: 'varying vec3 vLp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvLp = position;' },
    fHead: 'uniform float uLit; varying vec3 vLp;',
    frag: { '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n{ float w = step(0.18, fract(vLp.z / 1.6)); totalEmissiveRadiance = vec3(1.0, 0.72, 0.4) * w * 1.6 * uLit; }' } });
  const stripeGeo = new THREE.BoxGeometry(3.3, 0.22, CAR - 0.5); stripeGeo.translate(0, 1.35, CAR / 2);
  for (let c = 0; c < 3; c++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carGeo, paint); body.castShadow = true; g.add(body);
    g.add(new THREE.Mesh(winGeo, winMat), new THREE.Mesh(stripeGeo, stripe));
    g.position.z = -c * (CAR + 0.8) - CAR;
    train.add(g);
  }
  // the nose: a stretched half-ellipsoid with a dark windscreen
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), paint);
  nose.rotation.x = Math.PI / 2; nose.scale.set(1.62, 9, 1.65); nose.position.set(0, 2.05, 0.15); nose.castShadow = true;
  const flatBottom = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 9), paint); flatBottom.position.set(0, 1.15, 4.4); flatBottom.scale.set(1, 1, 1);
  train.add(nose);
  const screen = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, 0.5), glass);
  screen.rotation.x = Math.PI / 2 - 0.55; screen.scale.set(1.25, 4.2, 1.0); screen.position.set(0, 2.9, 1.2); train.add(screen);
  const headU = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.8, 3.4) }));
  for (const x of [-0.8, 0.8]) { const h = headU.clone(); h.position.set(x, 1.3, 7.6); train.add(h); }
  const headLight = new THREE.SpotLight(0xfff1d8, 500, 120, 0.42, 0.7, 1.5); headLight.position.set(0, 2, 8); headLight.target.position.set(0, 0, 60);
  train.add(headLight, headLight.target);

  // ---------------------------------------------------------------- the ball and its trail
  const ballMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 12), ballMat); group.add(ball);
  const ballLight = new THREE.PointLight(0xffa040, 120, 22, 1.8); group.add(ballLight);
  const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
  group.add(shadowBlob);
  const trailN = 120;
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailN * 2 * 3), 3));
  tGeo.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(trailN * 2 * 2), 2));
  const tIdx = []; for (let i = 0; i < trailN - 1; i++) { const a = i * 2; tIdx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  tGeo.setIndex(tIdx);
  const trailU = { uOp: { value: 1 } };
  const trail = new THREE.Mesh(tGeo, new THREE.ShaderMaterial({
    uniforms: trailU,
    vertexShader: 'attribute vec2 aU; varying vec2 vU; void main(){ vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uOp; varying vec2 vU; void main(){ float x = vU.x * 2.0 - 1.0; float a = exp(-x * x * 5.0) * (0.25 + 0.75 * vU.y);
      gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * a * 2.2 * uOp + vec3(1.0, 0.9, 0.7) * exp(-x * x * 30.0) * vU.y * uOp, 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  trail.frustumCulled = false; group.add(trail);

  // VT, VB: train and ball (sideways, in the train's frame) speeds, m/s
  function ballPos(dt, z0) {                 // dt after the toss; ground frame
    const x = 1.9 + VB * dt, z = z0 + VT * dt, y = 2.5 + 7 * dt - 4.9 * dt * dt * 0.6;
    return new THREE.Vector3(x, Math.max(0.5, y), z);
  }
  return {
    group, train, ball, VT, VB, winU, trailU,
    set({ t, trainZ, tossT, tossZ, lit = 1, trailOp = 1 }) {
      train.position.set(0, 0, trainZ);
      winU.uLit.value = lit;
      const dt = t - tossT;
      if (dt < 0) {
        ball.position.set(1.7, 2.5, trainZ - 14); ball.visible = false; ballLight.intensity = 0; trail.visible = false; shadowBlob.visible = false; return;
      }
      const p = ballPos(dt, tossZ);
      ball.visible = true; ball.position.copy(p); ballLight.position.copy(p); ballLight.intensity = 120;
      shadowBlob.visible = true; shadowBlob.position.set(p.x, 0.32, p.z); shadowBlob.material.opacity = 0.35 / (1 + p.y * 0.15);
      const pos = tGeo.attributes.position.array, uv = tGeo.attributes.aU.array;
      for (let i = 0; i < trailN; i++) {
        const k = i / (trailN - 1);
        const q = ballPos(dt * k, tossZ);
        const dir = new THREE.Vector3(VB, 0, VT).normalize();
        const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.5);
        pos.set([q.x - side.x, q.y, q.z - side.z, q.x + side.x, q.y, q.z + side.z], i * 6);
        uv.set([0, k, 1, k], i * 4);
      }
      tGeo.attributes.position.needsUpdate = true; tGeo.attributes.aU.needsUpdate = true;
      trail.visible = dt > 0.01; trailU.uOp.value = trailOp;
    },
    ballPos,
  };
}
