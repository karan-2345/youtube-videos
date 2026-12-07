// scenes/3d/lib/prime.js -- 66 million years ago, at dusk (units: metres).
// A plain of ferns and cycads with conifers on the ridges, a herd of long-necked sauropods grazing far off, a big
// theropod on the ridge close by; the asteroid streaks down across the sky and strikes beyond the horizon, the flash
// lights the land, the fireball swells on the skyline, and the theropod's head turns toward it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { meshSDF, ellipsoid, roundCone, smin } from './sdf.js';
import { patchW, mulberry, NOISE, fbm as jfbm } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const IMPACT_DIR = V3(0.42, 0, -1).normalize();          // where it lands (beyond the horizon)

function landH(x, z) {
  const r = Math.sqrt(x * x + z * z);
  let h = (jfbm(x * 0.004, z * 0.004, 4) - 0.5) * 60 + (jfbm(x * 0.02 + 3, z * 0.02, 3) - 0.5) * 8;
  h += 26 * Math.exp(-((x - 70) * (x - 70) + (z + 40) * (z + 40)) / (2 * 60 * 60));     // the ridge the theropod stands on
  return h * Math.min(1, r / 40) + (r < 40 ? 0 : 0);
}

function sauropodGeo() {
  const P = [
    ellipsoid([0, 4.4, 0], [5.2, 2.4, 2.0]),                 // body
    roundCone([-4.6, 4.4, 0], [-13, 2.4, 0], 1.5, 0.15),      // tail
    roundCone([2.8, 2.6, 1.3], [3.0, 0.0, 1.4], 0.75, 0.6), roundCone([2.8, 2.6, -1.3], [2.6, 0.0, -1.5], 0.75, 0.6),
    roundCone([-2.6, 2.8, 1.3], [-2.9, 0.0, 1.4], 0.85, 0.65), roundCone([-2.6, 2.8, -1.3], [-2.2, 0.0, -1.4], 0.85, 0.65),
  ];
  const body = meshSDF((x, y, z) => { let d = 1e9; for (const p of P) d = smin(d, p(x, y, z), 0.8); return d; }, [[-14, -0.5, -3.2], [6.5, 7.2, 3.2]], 0.25);
  // the neck: from the shoulder (origin of this piece) up and forward, the head at its end
  const N = [roundCone([0, 0, 0], [5.5, 6.5, 0], 1.3, 0.45), roundCone([5.5, 6.5, 0], [7.6, 9.6, 0], 0.45, 0.32), ellipsoid([8.1, 9.7, 0], [0.75, 0.42, 0.4])];
  const neck = meshSDF((x, y, z) => { let d = 1e9; for (const p of N) d = smin(d, p(x, y, z), 0.5); return d; }, [[-1.6, -1.6, -1.6], [9.2, 10.5, 1.6]], 0.2);
  return { body, neck, shoulder: V3(4.0, 5.2, 0) };
}

function theropodGeo() {
  const P = [
    ellipsoid([0, 3.3, 0], [2.6, 1.3, 1.05]),
    roundCone([-2.2, 3.4, 0], [-7.5, 2.9, 0], 0.95, 0.08),
    roundCone([-0.4, 2.8, 0.7], [-0.2, 1.4, 0.75], 0.65, 0.42), roundCone([-0.2, 1.4, 0.75], [-0.7, 0.2, 0.7], 0.38, 0.22), roundCone([-0.7, 0.2, 0.7], [0.3, 0.05, 0.7], 0.22, 0.15),
    roundCone([-0.4, 2.8, -0.7], [0.1, 1.5, -0.8], 0.65, 0.42), roundCone([0.1, 1.5, -0.8], [-0.1, 0.2, -0.75], 0.38, 0.22), roundCone([-0.1, 0.2, -0.75], [0.9, 0.05, -0.75], 0.22, 0.15),
    roundCone([1.6, 3.0, 0.5], [2.1, 2.5, 0.6], 0.14, 0.08), roundCone([1.6, 3.0, -0.5], [2.1, 2.5, -0.6], 0.14, 0.08),
  ];
  const body = meshSDF((x, y, z) => { let d = 1e9; for (const p of P) d = smin(d, p(x, y, z), 0.35); return d; }, [[-8, -0.3, -1.6], [3.0, 4.8, 1.6]], 0.12);
  const H = [roundCone([0, 0, 0], [1.0, 0.6, 0], 0.75, 0.6), ellipsoid([1.7, 0.75, 0], [1.1, 0.62, 0.48]), roundCone([1.6, 0.55, 0], [2.6, 0.35, 0], 0.48, 0.3),
    roundCone([1.4, 0.2, 0], [2.4, 0.05, 0], 0.3, 0.18)];
  const head = meshSDF((x, y, z) => { let d = 1e9; for (const p of H) d = smin(d, p(x, y, z), 0.25); return d; }, [[-0.9, -0.8, -0.9], [3.1, 1.5, 0.9]], 0.08);
  return { body, head, neck: V3(2.0, 3.8, 0) };
}

export function buildPrime({ seed = 21 } = {}) {
  const group = new THREE.Group();
  const R = mulberry(seed);
  const U = { uFlash: { value: 0 }, uFire: { value: 0 }, uTime: { value: 0 } };

  // ------------------------------------------------ sky: dusk, then the impact's glow on the skyline
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uImp: { value: IMPACT_DIR }, uSun: { value: V3(-0.75, 0.06, -0.66).normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `${NOISE}
      uniform float uFlash, uFire, uTime; uniform vec3 uImp, uSun; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = max(d.y, 0.0);
        vec3 top = vec3(0.10, 0.12, 0.26), mid = vec3(0.55, 0.30, 0.32), hor = vec3(1.05, 0.55, 0.28);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.12, 0.7, h));
        float s = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.55, 0.25) * (pow(s, 600.0) * 30.0 + pow(s, 10.0) * 0.6);
        // high clouds lit from below
        if (d.y > 0.0) {
          vec2 cp = d.xz / (d.y + 0.08) * 1.1;
          float cl = smoothstep(0.5, 0.75, fbm(cp * 0.8) * 0.7 + fbm(cp * 2.6) * 0.3) * smoothstep(0.0, 0.1, d.y);
          vec3 cc = mix(vec3(0.95, 0.45, 0.30), vec3(0.35, 0.22, 0.30), smoothstep(0.05, 0.4, h));
          c = mix(c, cc, cl * 0.8);
        }
        // the impact: a white-hot flash, then a red glow along the whole skyline toward it
        float ti = max(dot(normalize(vec3(d.x, 0.0, d.z)), uImp), 0.0);
        float low = exp(-max(d.y, 0.0) * 6.0);
        c += vec3(1.0, 0.92, 0.8) * uFlash * (pow(ti, 8.0) * low * 30.0 + 2.0 * low);
        c += vec3(1.0, 0.36, 0.1) * uFire * (pow(ti, 3.0) * low * 6.0 + low * 0.8);
        c = mix(c, c * vec3(0.7, 0.35, 0.25), uFire * smoothstep(0.1, 0.6, h) * 0.5);
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  group.add(sky);

  // ------------------------------------------------ land
  {
    const g = new THREE.PlaneGeometry(4000, 4000, 260, 260); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, landH(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), {
      frag: { '#include <color_fragment>': `#include <color_fragment>
        { float n = vnoise(vW.xz * 0.05), n2 = vnoise(vW.xz * 0.4);
          vec3 c = mix(vec3(0.16, 0.20, 0.08), vec3(0.30, 0.26, 0.12), n);
          c *= 0.8 + 0.3 * n2;
          diffuseColor.rgb = c; }` },
    });
    const land = new THREE.Mesh(g, m); land.receiveShadow = true; group.add(land);
  }

  // ------------------------------------------------ plants: tree ferns, cycads, conifers
  const plantMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide });
  {
    // a fern: fronds arching out of a crown
    const fronds = [];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const fr = new THREE.PlaneGeometry(0.5, 2.6, 1, 8); fr.translate(0, 1.3, 0);
      const p = fr.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * Math.sin(Math.PI * Math.min(1, y / 2.6)) * 1.2); p.setZ(i, y * 0.9); p.setY(i, y * 0.75 - 0.18 * y * y); }
      fr.rotateY(a); fronds.push(fr);
    }
    const fern = mergeGeometries(fronds); fern.computeVertexNormals();
    const im = new THREE.InstancedMesh(fern, plantMat, 1400);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    let n = 0;
    while (n < 1400) {
      const r = 8 + Math.pow(R(), 1.6) * 600, a = R() * 6.28;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 20 && Math.abs(x) < 40) continue;
      const s = 0.6 + R() * 1.0;
      e.set(0, R() * 6.28, 0); q.setFromEuler(e);
      M.compose(V3(x, landH(x, z) - 0.1, z), q, V3(s, s, s));
      im.setMatrixAt(n, M); im.setColorAt(n, c.setRGB(0.16 + R() * 0.08, 0.24 + R() * 0.1, 0.07)); n++;
    }
    im.castShadow = true; im.receiveShadow = true; group.add(im);
    // conifers: stacked cones on a trunk (araucaria-like), on the ridges and far off
    const parts = [new THREE.CylinderGeometry(0.25, 0.4, 9, 6).translate(0, 4.5, 0)];
    for (let k = 0; k < 5; k++) parts.push(new THREE.ConeGeometry(3.2 - k * 0.5, 2.2, 8).translate(0, 7 + k * 1.6, 0));
    const tree = mergeGeometries(parts.map((g) => g.toNonIndexed()));
    tree.computeVertexNormals();
    const im2 = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), 360);
    n = 0;
    while (n < 360) {
      const r = 60 + R() * 1400, a = R() * 6.28, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const s = 0.8 + R() * 1.1;
      e.set(0, R() * 6.28, 0); q.setFromEuler(e);
      M.compose(V3(x, landH(x, z) - 0.3, z), q, V3(s, s * (0.9 + R() * 0.5), s));
      im2.setMatrixAt(n, M); im2.setColorAt(n, c.setRGB(0.10, 0.15 + R() * 0.05, 0.08)); n++;
    }
    im2.castShadow = true; im2.receiveShadow = true; group.add(im2);
  }

  // ------------------------------------------------ dinosaurs
  const dinoMat = patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 }), {
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { float n = vnoise3(vW * 1.3), n2 = vnoise3(vW * 4.0);
        diffuseColor.rgb = mix(vec3(0.22, 0.20, 0.15), vec3(0.36, 0.30, 0.20), n) * (0.85 + 0.25 * n2); }` },
  });
  const sp = sauropodGeo();
  const herd = [];
  const HERD = [[-210, -330, 0.4, 1.0], [-240, -300, 0.7, 0.85], [-180, -380, 0.2, 1.1], [-280, -360, 0.9, 0.7], [-150, -420, 0.5, 0.95], [-320, -420, 0.3, 1.0]];
  for (const [x, z, yaw, s] of HERD) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(sp.body, dinoMat), nk = new THREE.Mesh(sp.neck, dinoMat);
    nk.position.copy(sp.shoulder); g.add(b, nk);
    g.position.set(x, landH(x, z), z); g.rotation.y = yaw; g.scale.setScalar(s * 1.2);
    for (const m of [b, nk]) { m.castShadow = true; m.receiveShadow = true; }
    group.add(g); herd.push({ g, nk, ph: R() * 6.28 });
  }
  const th = theropodGeo();
  const rex = new THREE.Group();
  const rb = new THREE.Mesh(th.body, dinoMat), rh = new THREE.Mesh(th.head, dinoMat);
  rh.position.copy(th.neck); rex.add(rb, rh);
  for (const m of [rb, rh]) { m.castShadow = true; m.receiveShadow = true; }
  const REX = V3(64, 0, -46); REX.y = landH(REX.x, REX.z) - 0.1;
  rex.position.copy(REX); rex.rotation.y = 2.75; rex.scale.setScalar(1.15);
  group.add(rex);

  // ------------------------------------------------ the asteroid: a white-hot head and its long tail
  const astro = new THREE.Group();
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 24, 16), fog: false });
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), headMat);
  const tailMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uA; varying vec2 vUv;
      void main(){ float along = vUv.y; float across = abs(vUv.x - 0.5) * 2.0;
        float k = pow(along, 2.2) * (1.0 - smoothstep(0.0, 1.0, across)) ;
        vec3 c = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.9, 0.7), pow(along, 6.0)) * 9.0;
        gl_FragColor = vec4(c * k * uA, 1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), tailMat);
  astro.add(head, tail);
  group.add(astro);
  // the fireball on the skyline
  const fireMat = new THREE.ShaderMaterial({
    uniforms: { uFire: U.uFire, uTime: U.uTime },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${NOISE} uniform float uFire, uTime; varying vec3 vP; varying vec3 vN;
      void main(){ float n = vnoise3(vP * 3.0 + vec3(0.0, -uTime * 0.8, 0.0)) * 0.6 + vnoise3(vP * 7.0) * 0.4;
        float rim = pow(1.0 - abs(vN.z), 1.5);
        vec3 c = mix(vec3(1.0, 0.85, 0.5) * 8.0, vec3(1.0, 0.25, 0.05) * 3.0, smoothstep(0.3, 0.8, n + rim * 0.5));
        gl_FragColor = vec4(c * uFire * (0.6 + 0.6 * n), 1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
  });
  const fire = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), fireMat);
  fire.position.copy(IMPACT_DIR).multiplyScalar(2100); fire.position.y = -40;
  group.add(fire);

  // ------------------------------------------------ light: a low dusk sun, then the flash from the impact
  const sun = new THREE.DirectionalLight(new THREE.Color('#FF9A5A'), 1.6);
  sun.position.set(-750, 70, -660); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 2500 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  sun.target.position.set(0, 0, -100);
  group.add(sun, sun.target);
  const flashL = new THREE.DirectionalLight(new THREE.Color('#FFE2B8'), 0);
  flashL.position.copy(IMPACT_DIR).multiplyScalar(1000).add(V3(0, 60, 0));
  group.add(flashL);
  const hemi = new THREE.HemisphereLight(new THREE.Color('#5A4A78'), new THREE.Color('#2A1A10'), 0.7); group.add(hemi);

  /** k: the asteroid's run 0..1 (-1 before), flash 0..1, fire 0..1, look: the theropod's head turn 0..1 */
  const _m = new THREE.Matrix4();
  function update(t, { run = -1, flash = 0, fire: fk = 0, look = 0, cam = null } = {}) {
    U.uTime.value = t; U.uFlash.value = flash; U.uFire.value = fk;
    astro.visible = run >= 0 && run <= 1;
    if (astro.visible) {
      const a = V3(-0.55, 0.55, -1).normalize().multiplyScalar(2000), b = IMPACT_DIR.clone().multiplyScalar(2050).add(V3(0, -30, 0));
      const p = a.clone().lerp(b, run);
      head.position.copy(p); head.scale.setScalar(5 + 3 * run);
      // the tail: a strip from the head back along the path, facing the camera roughly
      const dir = a.clone().sub(b).normalize();
      const len = 380 + 300 * run;
      tail.position.copy(p).addScaledVector(dir, len / 2);
      // the strip's +y toward the head, its face turned to the camera
      const yA = dir.clone().negate(), toCam = (cam ? cam.clone() : V3(0, 2, 0)).sub(tail.position).normalize();
      const xA = new THREE.Vector3().crossVectors(yA, toCam).normalize(), zA = new THREE.Vector3().crossVectors(xA, yA);
      _m.makeBasis(xA, yA, zA); tail.quaternion.setFromRotationMatrix(_m);
      tail.scale.set(16 + 8 * run, len, 1);
    }
    fire.scale.set(60 + 520 * fk, 40 + 360 * fk, 60 + 520 * fk);
    fire.visible = fk > 0.001;
    flashL.intensity = flash * 6 + fk * 1.6;
    sun.intensity = 1.6 * (1 - 0.4 * fk);
    for (const h of herd) h.nk.rotation.z = -0.35 + 0.25 * Math.sin(t * 0.4 + h.ph) - 0.5 * look * 0.3;
    rh.rotation.y = 0.25 - 1.1 * look; rh.rotation.z = 0.1 + 0.3 * look * (1 - look * 0.5);
  }

  return { group, U, update, landH, REX, rex, herd, IMPACT_DIR };
}
