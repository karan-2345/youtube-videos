// scenes/3d/lib/hall.js -- a supercomputer hall: long rows of black cabinets with blinking status lights, a raised
// floor of perforated tiles, cable trays and light strips overhead, cold haze. And the bulb field: a million glowing
// bulbs on a grid (the nearest ones as real little bulbs, the rest drawn by a shader that averages them into a soft
// glow as they shrink below a pixel).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const RACK = { w: 0.62, h: 2.25, d: 1.15 };

export function buildHall(P, env, rnd, { rows = 8, perRow = 36, aisle = 1.8, alphaMode = false } = {}) {
  const g = new THREE.Group();
  const rowX = [];
  // rows in pairs back to back, aisles between the pairs: x positions of each row's front face, and its facing
  for (let r = 0; r < rows; r++) {
    const pair = Math.floor(r / 2), side = r % 2;
    const cx = (pair - (rows / 2 - 1) / 2) * (2 * RACK.d + aisle + 0.1) + (side ? RACK.d / 2 + 0.05 : -RACK.d / 2 - 0.05);
    rowX.push({ cx, face: side ? 1 : -1 });
  }
  const N = rows * perRow;
  const body = new THREE.InstancedMesh(new RoundedBoxGeometry(RACK.w - 0.02, RACK.h, RACK.d, 2, 0.025),
    new THREE.MeshStandardMaterial({ color: P.rack, roughness: 0.45, metalness: 0.6, envMap: env, envMapIntensity: 0.5,
      transparent: alphaMode, opacity: 1 }), N);
  // fronts: one plane per cabinet, shaded with server units, vents and status lights
  const seeds = new Float32Array(N);
  const front = new THREE.InstancedMesh(new THREE.PlaneGeometry(RACK.w - 0.06, RACK.h - 0.1), null, N);
  const FU = { uTime: { value: 0 }, uAlpha: { value: 1 }, uLed: { value: new THREE.Color(P.led) }, uAmber: { value: new THREE.Color(P.tungsten) },
    uRate: { value: 1 } };
  front.material = new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: !alphaMode,
    vertexShader: `attribute float aSeed; varying vec2 vUv; varying float vSeed; varying float vD;
      void main(){ vUv = uv; vSeed = aSeed; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uAlpha, uRate; uniform vec3 uLed, uAmber; varying vec2 vUv; varying float vSeed, vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float units = 42.;
        float u = vUv.y * units, row = floor(u), fy = fract(u);
        vec3 c = vec3(0.018, 0.022, 0.03);
        // unit faces: a slightly lighter plate with a dark seam between units
        c += vec3(0.012, 0.014, 0.02) * smoothstep(0.04, 0.12, fy) * smoothstep(0.96, 0.88, fy);
        // vents: fine horizontal slots on the right two thirds
        float vent = step(0.35, vUv.x) * step(vUv.x, 0.95) * step(0.5, fract(fy * 4.)) * 0.012;
        c += vent;
        // status lights: up to 4 per unit, blinking on their own clocks
        float x = vUv.x * 18.;
        float col = floor(x); vec2 lp = vec2(fract(x) - .5, fy - .5);
        float r = length(lp * vec2(1., 2.4));
        float exists = step(col, 3.) * step(0.25, h(vec2(row, col) + vSeed * 7.1));
        float rate = 1.5 + 6. * h(vec2(col, row * 1.7 + vSeed));
        float on = step(0.45, h(vec2(floor(uTime * rate * uRate + h(vec2(row, col)) * 9.), row + col * 13. + vSeed * 31.)));
        float which = h(vec2(row * 3.1, col + vSeed));
        vec3 lc = which < 0.7 ? uLed : (which < 0.88 ? vec3(0.35, 1., 0.55) : uAmber);
        float dot1 = smoothstep(0.32, 0.12, r) * exists * on;
        c += lc * dot1 * 3.2 + lc * smoothstep(0.9, 0., r) * exists * on * 0.08;
        // a lit badge strip at the top
        c += uLed * 0.25 * step(0.975, vUv.y) * step(vUv.x, 0.5);
        c = mix(vec3(0.004, 0.008, 0.016), c, exp(-vD * 0.035));
        gl_FragColor = vec4(c, uAlpha);
      }`,
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let i = 0;
  for (const { cx, face } of rowX) {
    for (let k = 0; k < perRow; k++, i++) {
      const z = (k - perRow / 2) * RACK.w;
      q.setFromEuler(new THREE.Euler(0, face > 0 ? Math.PI / 2 : -Math.PI / 2, 0));
      m4.compose(V(cx, RACK.h / 2, z), q, V(1, 1, 1)); body.setMatrixAt(i, m4);
      m4.compose(V(cx + face * (RACK.d / 2 + 0.003), RACK.h / 2, z), q, V(1, 1, 1)); front.setMatrixAt(i, m4);
      seeds[i] = rnd();
    }
  }
  front.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  front.frustumCulled = body.frustumCulled = false;
  g.add(body, front);

  // floor: perforated tiles, faint reflections of the light strips
  const span = perRow * RACK.w + 30;
  const FL = { uAlpha: { value: 1 }, uLed: { value: new THREE.Color(P.led) } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, span), new THREE.ShaderMaterial({
    uniforms: FL, transparent: alphaMode, depthWrite: !alphaMode,
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uAlpha; uniform vec3 uLed; varying vec3 vW; varying float vD;
      void main(){
        vec2 p = vW.xz / 0.6; vec2 f = abs(fract(p) - .5);
        float seam = smoothstep(0.485, 0.5, max(f.x, f.y));
        vec2 hp = fract(p * 8.) - .5; float hole = smoothstep(0.22, 0.18, length(hp));
        vec3 c = vec3(0.035, 0.042, 0.055) * (1. - 0.6 * seam) - 0.012 * hole;
        // reflections of the overhead strips (one over each aisle) and the cabinets' lights
        float ax = fract((vW.x + 0.0) / 4.2) - .5; float aisle = exp(-ax * ax * 60.);
        c += uLed * 0.05 * aisle;
        c = mix(vec3(0.004, 0.008, 0.016), c, exp(-vD * 0.035));
        gl_FragColor = vec4(c, uAlpha);
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);

  // overhead: cable trays along each row and light strips over the aisles
  const trayMat = new THREE.MeshStandardMaterial({ color: '#2B3442', roughness: 0.5, metalness: 0.7, envMap: env, envMapIntensity: 0.6,
    transparent: alphaMode });
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#BFE6FF').multiplyScalar(1.1), transparent: alphaMode });
  for (const { cx } of rowX) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, span - 20), trayMat);
    tray.position.set(cx, RACK.h + 0.55, 0); g.add(tray);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, span - 20, 10), new THREE.MeshStandardMaterial({ color: '#0E1116', roughness: 0.7, transparent: alphaMode }));
    cable.rotation.x = Math.PI / 2; cable.position.set(cx, RACK.h + 0.66, 0); cable.scale.set(1.4, 1, 0.6); g.add(cable);
  }
  const strips = [];
  for (let r = 0; r < rows / 2 + 1; r++) {
    const x = (r - rows / 4) * (2 * RACK.d + aisle + 0.1);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, span - 20), stripMat);
    s.position.set(x, 3.6, 0); g.add(s); strips.push(s);
  }
  const light = new THREE.HemisphereLight('#7FB8FF', '#0A0E14', 0.6);
  g.add(light);
  const mats = [body.material, trayMat, stripMat, floor.material, front.material];
  return { group: g, FU, FL, rowX, body, front, floor, strips, mats, span };
}

// ---------------------------------------------------------------- the field of a million bulbs
export function buildField(P, { n = 1000, cell = 3, near = 12 } = {}) {
  const g = new THREE.Group();
  const half = n / 2;
  const U = { uCell: { value: cell }, uHalf: { value: half }, uNear: { value: near + 0.5 }, uCol: { value: new THREE.Color(P.tungsten) },
    uHot: { value: new THREE.Color(P.tungsten_hot) }, uAlpha: { value: 1 }, uTime: { value: 0 }, uInner: { value: 1 } };
  const ext = n * cell * 0.5 + cell * 2;
  // the far bulbs: a plane just under the bulbs' centres; each grid cell holds a glowing disc
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(ext * 2, ext * 2), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uCell, uHalf, uNear, uAlpha, uTime, uInner; uniform vec3 uCol, uHot; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 q = vP / uCell + 0.5;                 // cell centres at integer + 0.5 -> bulbs at multiples of uCell
        vec2 id = floor(q), f = fract(q) - .5;
        vec2 cid = id;                              // bulb index (0 at the hero)
        if (abs(cid.x) > uHalf - 0.5 || abs(cid.y) > uHalf - 0.5) discard;
        float inner = step(abs(cid.x), uNear - 1.) * step(abs(cid.y), uNear - 1.);
        float fw = length(fwidth(q));
        float r2 = dot(f, f);
        float flick = 0.85 + 0.3 * h(cid);
        float core = exp(-r2 / 0.0025), halo = exp(-r2 / 0.02) * 0.2;
        float px = core * 3.2 + halo;
        // when a cell shrinks below a pixel or two, use its average instead (no shimmer)
        float avg = 0.0035 * 3.14159 * 3.2 + 0.03 * 3.14159 * 0.25;
        float k = smoothstep(0.08, 0.35, fw);
        // blocks of 50 x 50 bulbs with a dark lane between them: the eye can read the grid from far away
        vec2 bq = mod(cid + uHalf, 50.);
        float lane = step(0.5, min(bq.x, bq.y)) ;
        float blk = 0.92 + 0.16 * h(floor((cid + uHalf) / 50.) + 3.7);
        float v = mix(px, avg * 0.45 * blk, k) * flick * mix(1., lane, smoothstep(0.02, 0.3, fw));
        vec3 c = mix(uCol, uHot, core * (1. - k)) * v;
        // the outer edge of the field fades softly
        float edge = smoothstep(uHalf, uHalf - 30., max(abs(cid.x), abs(cid.y)));
        gl_FragColor = vec4(c * uAlpha * (1. - inner * uInner) * edge, 1.);
      }`,
  }));
  plane.rotation.x = -Math.PI / 2; plane.position.y = -0.0;
  plane.frustumCulled = false;
  g.add(plane);
  // the near bulbs: small 3D glass bulbs with a hot core, instanced
  const cnt = (2 * near - 1) ** 2 - 1;
  const sph = new THREE.SphereGeometry(0.3, 24, 16);
  const NU = { uCol: U.uCol, uHot: U.uHot, uAlpha: U.uAlpha, uFade: { value: 1 } };
  const nearMesh = new THREE.InstancedMesh(sph, new THREE.ShaderMaterial({
    uniforms: NU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uCol, uHot; uniform float uAlpha, uFade; varying vec3 vN, vV;
      void main(){ float ndv = clamp(dot(normalize(vN), normalize(vV)), 0., 1.);
        float core = pow(ndv, 6.); float rim = pow(1. - ndv, 3.);
        vec3 c = uHot * core * 1.6 + uCol * (0.12 * ndv + 0.35 * rim);
        gl_FragColor = vec4(c * uAlpha * uFade, 1.); }`,
  }), cnt);
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let ix = -near + 1; ix < near; ix++) for (let iz = -near + 1; iz < near; iz++) {
    if (ix === 0 && iz === 0) continue;
    m4.makeTranslation(ix * cell, 0, iz * cell); nearMesh.setMatrixAt(k++, m4);
  }
  nearMesh.frustumCulled = false;
  g.add(nearMesh);
  return { group: g, U, NU, plane, nearMesh };
}
