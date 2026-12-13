// scenes/3d/lib/props.js -- the smaller pieces: a flagship-style phone (no brand) with a three-lens camera bump; the
// blind-spot test card (drawn in screen pixels so the cross and the dot sit exactly where facts.py says); a white
// ceramic robot head with one camera eye; a hand giving a thumbs-up at arm's length (signed distance mesh).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NOISE } from './common.js';
import { ellipsoid, roundCone, capsule, sphere, smin, smax, meshSDF } from './sdf.js';

// ---------------------------------------------------------------- the phone (units: cm; back faces +z)
export function buildPhone(env) {
  const g = new THREE.Group();
  const frame = new THREE.MeshPhysicalMaterial({ color: '#9AA3AD', metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.2 });
  const back = new THREE.MeshPhysicalMaterial({ color: '#1D2A33', metalness: 0.2, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 1.0 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(7.6, 16.2, 0.85, 6, 0.9), frame); g.add(body);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(7.3, 15.9, 0.1, 6, 0.85), back); glass.position.z = 0.4; g.add(glass);
  const bump = new THREE.Mesh(new RoundedBoxGeometry(5.6, 5.0, 0.32, 6, 1.0), back); bump.position.set(-0.55, 4.9, 0.55); g.add(bump);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: { uEnvTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vW;
      void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q);
        vec3 c = vec3(0.004, 0.005, 0.008);
        c += vec3(0.25, 0.05, 0.4) * smoothstep(0.08, 0.0, abs(r - 0.62)) + vec3(0.05, 0.35, 0.22) * smoothstep(0.06, 0.0, abs(r - 0.42));
        c += vec3(0.1, 0.12, 0.2) * smoothstep(0.3, 0.0, r) * 0.5;
        vec3 V = normalize(cameraPosition - vW); vec3 R = reflect(-V, normalize(vN));
        c += vec3(2.5) * smoothstep(0.985, 0.995, dot(R, normalize(vec3(-0.4, 0.6, 0.7)))) ;
        c += vec3(0.04, 0.06, 0.08) * (1. - r);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const ringMat = new THREE.MeshPhysicalMaterial({ color: '#C8CED6', metalness: 1, roughness: 0.18, envMap: env });
  for (const [x, y, r] of [[-1.85, 6.15, 1.05], [-1.85, 3.65, 1.05], [0.75, 4.9, 1.05]]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 48, 1, true), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, y, 0.82); g.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(r * 0.94, 48), lensMat); lens.position.set(x, y, 0.9); g.add(lens);
  }
  const flash = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), new THREE.MeshBasicMaterial({ color: '#FFF4D8' }));
  flash.position.set(1.4, 6.7, 0.72); g.add(flash);
  return { group: g };
}

// ---------------------------------------------------------------- the test card (screen space: drawn by the scene's quad)
export function buildTestCard(facts) {
  const U = {
    uRes: { value: new THREE.Vector2(1080, 1920) },
    uCross: { value: new THREE.Vector2(facts.CROSS_X, facts.TEST_Y) }, uDot: { value: new THREE.Vector2(facts.DOT_X, facts.TEST_Y) },
    uDotR: { value: facts.DOT_PX / 2 }, uDotAmt: { value: 1 }, uAmt: { value: 0 }, uGrid: { value: 1 }, uTime: { value: 0 },
    uPulse: { value: 0 }, uLight: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `${NOISE}
      uniform vec2 uRes, uCross, uDot; uniform float uDotR, uDotAmt, uAmt, uGrid, uTime, uPulse, uLight; varying vec2 vUv;
      void main(){
        vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
        // warm paper with a soft studio light falling across it
        vec3 paper = vec3(0.80, 0.76, 0.69) * (0.93 + 0.07 * fbm(px * 0.02) + 0.03 * vnoise(px * 0.6));
        paper *= 0.78 + 0.3 * uLight * exp(-pow(length((px - vec2(380., 700.)) / vec2(1100., 1300.)), 2.));
        // a fine teal grid: when the dot vanishes the brain carries the lines straight through it
        vec2 gp = abs(fract(px / 48.) - .5) * 48.;
        float line = smoothstep(1.4, 0.4, min(gp.x, gp.y));
        vec2 gp2 = abs(fract(px / 240.) - .5) * 240.;
        float line2 = smoothstep(2.2, 0.8, min(gp2.x, gp2.y));
        vec3 c = mix(paper, vec3(0.18, 0.55, 0.58), (line * 0.35 + line2 * 0.55) * uGrid);
        // the cross
        vec2 d = abs(px - uCross);
        float cross = step(min(d.x, d.y), 6.) * step(max(d.x, d.y), 34.);
        c = mix(c, vec3(0.02, 0.02, 0.025), cross);
        // the red dot, with a soft shadow, a slight gloss and a breathing ring that only shows before the test
        float dr = length(px - uDot);
        float dot_ = smoothstep(uDotR + 1.2, uDotR - 1.2, dr) * uDotAmt;
        c *= 1. - 0.25 * smoothstep(uDotR + 10., uDotR, length(px - uDot - vec2(3., 6.))) * uDotAmt;
        vec3 red = mix(vec3(0.85, 0.02, 0.04), vec3(1.0, 0.25, 0.25), smoothstep(uDotR, 0., length(px - uDot + vec2(9., 11.))) * 0.6);
        c = mix(c, red * 1.15, dot_);
        c += vec3(0.6, 0.05, 0.06) * uPulse * smoothstep(5., 0., abs(dr - uDotR - 26.)) * uDotAmt;
        gl_FragColor = vec4(c, uAmt);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false; quad.renderOrder = 50;
  return { quad, U };
}

// ---------------------------------------------------------------- the robot head (units: cm, faces +z)
export function buildRobot(env) {
  // a humanoid robot head in white ceramic: a soft box skull with seams, a black glass face plate holding two camera
  // eyes (their apertures open and their rings glow teal as it "notices"), ear modules with LED rings, a jointed neck.
  // Units: cm, face toward +z.
  const g = new THREE.Group();
  const rbox = (c, b, r) => (x, y, z) => {
    const qx = Math.abs(x - c[0]) - b[0], qy = Math.abs(y - c[1]) - b[1], qz = Math.abs(z - c[2]) - b[2];
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
  };
  const cylX = (c, r, h) => (x, y, z) => {                          // a capped cylinder along x
    const dy = y - c[1], dz = z - c[2];
    const a = Math.sqrt(dy * dy + dz * dz) - r, b = Math.abs(x - c[0]) - h;
    return Math.min(Math.max(a, b), 0) + Math.sqrt(Math.max(a, 0) ** 2 + Math.max(b, 0) ** 2);
  };
  const groove = (d, dist, w, depth) => Math.max(d, Math.min(w - Math.abs(dist), d + depth));
  const shell = (x, y, z) => {
    let d = rbox([0, 0.5, 0], [6.4, 7.6, 6.6], 3.6)(x, y, z);                                 // skull
    d = smin(d, ellipsoid([0, 3.2, -0.6], [9.6, 9.0, 9.9])(x, y, z), 2.5);                      // cranium dome
    d = smin(d, rbox([0, -7.6, 1.2], [4.4, 1.8, 4.6], 2.6)(x, y, z), 2.6);                      // jaw
    d = smax(d, -rbox([0, 0.4, 11.2], [6.6, 4.9, 2.4], 2.2)(x, y, z), 0.7);                     // the face-plate recess
    for (const sx of [1, -1]) d = smin(d, cylX([9.4 * sx, 0.6, -0.8], 3.3, 1.2)(x, y, z) - 0.4, 0.9);   // ear modules
    d = groove(d, y - 5.6 - 0.02 * z * z * 0 , 0.13, 0.35);                                     // a seam across the crown
    d = groove(d, z + 2.4 + 0.05 * y, 0.12, 0.35);                                              // a seam over the top
    d = groove(d, x, 0.1, 0.3) ;                                                                // the centre line
    return d;
  };
  const sg = meshSDF(shell, [[-13.5, -12, -12], [13.5, 14, 12.5]], 0.17);
  const white = new THREE.MeshPhysicalMaterial({ color: '#EEECE7', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.8 });
  g.add(new THREE.Mesh(sg, white));
  // the face plate: black glass, gently curved
  const plateSDF = (x, y, z) => {                                   // a thin slab with rounded corners
    const qx = Math.abs(x) - 4.8, qy = Math.abs(y - 0.4) - 3.0;
    const d2 = Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2) + Math.min(Math.max(qx, qy), 0) - 1.5;
    const dz = Math.abs(z - 9.3) - 0.25;
    return Math.min(Math.max(d2, dz), 0) + Math.sqrt(Math.max(d2, 0) ** 2 + Math.max(dz, 0) ** 2) - 0.15;
  };
  const plateG = meshSDF(plateSDF, [[-7, -5, 8.5], [7, 5.8, 10.2]], 0.08);
  const pp = plateG.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i); pp.setZ(i, pp.getZ(i) - 0.018 * x * x - 0.02 * y * y); }
  plateG.computeVertexNormals();
  g.add(new THREE.Mesh(plateG, new THREE.MeshPhysicalMaterial({ color: '#030406', roughness: 0.05, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.6 })));
  // two camera eyes
  const LU = { uOpen: { value: 0.5 }, uGlow: { value: 0 }, uTime: { value: 0 } };
  const lensMat = new THREE.ShaderMaterial({
    uniforms: LU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOpen, uGlow, uTime; varying vec2 vUv;
      void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q), a = atan(q.y, q.x);
        float ap = 0.22 + 0.5 * uOpen;
        float poly = cos(3.14159 / 7.) / cos(mod(a + uTime * 0.15, 6.28318 / 7.) - 3.14159 / 7.);
        float open = smoothstep(ap * poly + 0.02, ap * poly - 0.02, r);
        float blade = fract(a * 7. / 6.28318 + uTime * 0.024);
        vec3 c = vec3(0.03, 0.034, 0.04) * (0.7 + 0.8 * blade);
        vec3 inner = vec3(0.004, 0.02, 0.025) + vec3(0.1, 0.9, 0.85) * uGlow * (1. - r / max(ap, 0.01)) * 0.7;
        c = mix(c, inner, open);
        c += vec3(0.2, 1.9, 1.75) * uGlow * smoothstep(0.06, 0.0, abs(r - 0.88));
        c += vec3(0.6, 0.5, 1.0) * 0.25 * smoothstep(0.3, 0.0, abs(r - 0.55)) * (1. - open);
        c += vec3(2.0) * smoothstep(0.1, 0.0, length(q - vec2(-0.33, 0.38)));
        c += vec3(0.5, 0.8, 1.0) * 0.5 * smoothstep(0.05, 0.0, abs(length(q - vec2(0.2, -0.2)) - 0.42)) * step(0., q.x) * step(q.y, 0.);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const metal = new THREE.MeshPhysicalMaterial({ color: '#9AA3AE', metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.2 });
  for (const sx of [1, -1]) {
    const bez = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.24, 18, 64), metal); bez.position.set(3.2 * sx, 1.2, 9.58); g.add(bez);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.7, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#050607', roughness: 0.4, side: THREE.DoubleSide }));
    barrel.rotation.x = Math.PI / 2; barrel.position.set(3.2 * sx, 1.2, 9.25); g.add(barrel);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), lensMat); lens.position.set(3.2 * sx, 1.2, 9.54); g.add(lens);
    const ledR = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 12, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.7, 1.6) }));
    ledR.position.set(10.95 * sx, 0.6, -0.8); ledR.rotation.y = Math.PI / 2; g.add(ledR);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), metal); cap.position.set(11.0 * sx, 0.6, -0.8); cap.rotation.y = sx * Math.PI / 2; g.add(cap);
  }
  // a small status light strip under the eyes
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.4, 1.3) }));
  strip.position.set(0, -2.7, 9.6); g.add(strip);
  // the neck: dark jointed metal
  const dark = new THREE.MeshPhysicalMaterial({ color: '#1A1D22', metalness: 0.8, roughness: 0.35, envMap: env, envMapIntensity: 1.0 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.4, 9, 40), dark); neck.position.set(0, -14, -1.2); g.add(neck);
  for (let k = 0; k < 4; k++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(3.25 + k * 0.05, 0.22, 10, 48), metal); r.rotation.x = Math.PI / 2; r.position.set(0, -11.2 - k * 1.9, -1.2); g.add(r);
  }
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 10.5, 3.2, 64), white); collar.position.set(0, -19.4, -1.5); g.add(collar);
  return { group: g, LU };
}

// ---------------------------------------------------------------- a right hand, thumbs up, seen from behind (metres)
export function buildHand() {
  const S = 0.01;                                      // modelled in cm
  const f = (x, y, z) => {
    x /= S; y /= S; z /= S;
    let d = ellipsoid([0, 0, 0], [4.2, 4.6, 2.6])(x, y, z);                          // palm (a loose fist)
    for (let i = 0; i < 4; i++) {                                                     // curled fingers
      const y0 = 3.0 - i * 2.1, r = 1.05 - i * 0.07;
      d = smin(d, capsule([2.6, y0, 1.2], [4.6, y0 - 0.2, -0.6], r)(x, y, z), 0.8);
      d = smin(d, capsule([4.6, y0 - 0.2, -0.6], [3.4, y0 - 0.5, -2.6], r * 0.95)(x, y, z), 0.6);
    }
    d = smin(d, roundCone([-2.6, 1.4, 0.6], [-2.4, 5.6, 1.2], 1.55, 1.25)(x, y, z), 1.2);  // thumb, lower
    d = smin(d, roundCone([-2.4, 5.6, 1.2], [-2.2, 8.6, 1.0], 1.25, 1.05)(x, y, z), 0.6);  // thumb, tip
    d = smin(d, roundCone([0, -3.5, 0], [0.2, -14, -1], 3.0, 2.7)(x, y, z), 1.5);       // wrist and forearm
    return d * S;
  };
  const geo = meshSDF(f, [[-0.075, -0.15, -0.045], [0.075, 0.105, 0.045]], 0.0016);
  // skin lit like the meadow: a low warm sun from the right (wrapped, with red light bleeding through the edges),
  // the open sky behind the viewer as a soft fill, green bounce from the grass, a faint sheen at grazing angles
  const skin = (albedo, gloss) => new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3(0.8696, 0.1736, -0.4624).normalize() }, uAlb: { value: new THREE.Color(albedo) }, uGloss: { value: gloss } },
    vertexShader: 'varying vec3 vN, vW, vL; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun, uAlb; uniform float uGloss; varying vec3 vN, vW, vL;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uSun);
        vec3 alb = uAlb * (0.9 + 0.12 * vn(vL * 900.) + 0.08 * vn(vL * 160.));
        float nl = dot(N, L);
        vec3 c = alb * vec3(1.65, 1.18, 0.74) * 1.5 * max((nl + 0.35) / 1.35, 0.);              // wrapped sun
        c += alb * vec3(0.55, 0.66, 0.85) * (0.45 + 0.55 * max(dot(N, normalize(vec3(-0.2, 0.4, 1.))), 0.)) * 0.9;   // sky behind us
        c += alb * vec3(0.16, 0.24, 0.07) * max(-N.y, 0.) * 0.8;                                 // grass bounce
        float fr = pow(1. - max(dot(N, V), 0.), 3.);
        c += vec3(0.9, 0.25, 0.12) * pow(max(dot(-V, L), 0.), 2.) * fr * 0.8;                   // light through the edges
        c += vec3(1.0, 0.85, 0.7) * fr * 0.12;
        vec3 H = normalize(L + V);
        c += vec3(1.6, 1.2, 0.8) * pow(max(dot(N, H), 0.), mix(18., 90., uGloss)) * mix(0.08, 0.5, uGloss);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const hand = new THREE.Mesh(geo, skin('#B9765A', 0.0));
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.0074, 24, 12), skin('#C4897A', 1.0));
  nail.scale.set(1, 1.25, 0.35); nail.position.set(-0.022, 0.081, 0.0205); nail.rotation.x = -0.15;
  const g = new THREE.Group(); g.add(hand, nail);
  return { group: g };
}
