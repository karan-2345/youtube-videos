// scenes/3d/lib/bubble.js -- a ring of air that spins its way up to the surface: the vortex ring with its core filled with air.
// The tube of air is never a clean torus: slow waves run round it, its thickness swells and pinches, its skin is rippled and turns with
// the water, and it grows wider and thinner as it rises (its volume stays the same). 1 unit = the ring's radius at the start.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const BU = { uT: { value: 0 }, uY: { value: 0 }, uR: { value: 1 }, uA: { value: .12 }, uTop: { value: 9 }, uGain: { value: 1 } };

// the sunlit sea seen from inside, in direction d from point p: the rippled surface overhead, blue all round, dark below
export const SEA = `
  float rip(vec2 q, float t){ float a = 0.; vec2 w = q; for (int i = 0; i < 4; i++) { float f = float(i); w += .55 * sin(w.yx * 1.7 + vec2(t * (.7 + .2 * f), -t * .6) + f * 2.1); a += abs(sin(w.x * 1.1 + w.y * .9 + t * .5)) ; } return a / 4.; }
  vec3 seaC(vec3 p, vec3 d, float t, float top){
    vec3 deep = vec3(.003, .015, .050), mid = vec3(.010, .062, .180), up = vec3(.060, .215, .46);
    vec3 c = mix(deep, mid, smoothstep(-.8, .15, d.y)); c = mix(c, up, smoothstep(.05, .75, d.y));
    if (d.y > .02) { float s = (top - p.y) / d.y; vec2 q = p.xz + d.xz * s; float r = rip(q * .55, t), k = pow(max(1. - r, 0.), 5.) * 2.6 + pow(max(1. - rip(q * 1.4 + 4., t * 1.3), 0.), 6.) * 1.2;
      float win = smoothstep(.52, .80, d.y), fog = exp(-s * .055); vec3 sky = mix(vec3(.10, .29, .58), vec3(1.25, 1.34, 1.42), win) * (.72 + k * (.35 + .9 * win));
      float sun = pow(max(dot(d, normalize(vec3(.16, .95, -.22))), 0.), 60.); sky += vec3(1.5, 1.4, 1.2) * sun * (1. + k); c = mix(c, sky, fog * smoothstep(.02, .30, d.y)); }
    return c; }`;

export function buildBubble() {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: BU,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 900., 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }',
    fragmentShader: `uniform float uT, uTop, uGain; varying vec3 vD; ${NOISE} ${SEA}
      void main(){ vec3 d = normalize(vD), c = seaC(cameraPosition, d, uT, uTop); float an = atan(d.x - .15, d.z + .2); float w = vnoise(vec2(an * 7., uT * .15)) * vnoise(vec2(an * 17. + 3., 5. - uT * .2));
        c += vec3(.26, .43, .64) * w * smoothstep(-.35, .75, d.y) * smoothstep(1., .55, d.y) * .55; gl_FragColor = vec4(c * uGain, 1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = -90; g.add(dome);
  // the tube of air: a grid (angle round the ring, angle round the tube), shaped in the vertex shader
  const nu = 520, nv = 56, pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = []; for (let i = 0, q = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, q++) pos.set([i / nu * Math.PI * 2, j / nv * Math.PI * 2, 0], q * 3);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(V3(), 1e5);
  const SHAPE = `uniform float uT, uY, uR, uA; ${NOISE}
    vec3 C(float a, float t){ float r = uR * (1. + .020 * cos(5. * a + t * 1.9) + .016 * cos(8. * a - t * 2.6 + 1.) + .012 * cos(3. * a + t * 1.2 + 2.)), y = uR * (.022 * sin(6. * a + t * 2.2 + .5) + .018 * cos(9. * a - t * 2.9) + .020 * sin(2. * a + t * .8)); return vec3(cos(a) * r, y, sin(a) * r); }
    vec3 S(float a, float b, float t){ vec3 c = C(a, t), n = vec3(cos(a), 0., sin(a)); float sp = b + t * 5.2;                        // the skin turns with the water round it
      float k = 1. + .13 * cos(7. * a + t * 1.4) + .09 * cos(13. * a - t * 2.1 + 1.) + .05 * cos(23. * a + 2. * t); k += .055 * sin(a * 46. + sin(sp) * 1.6 + t) * (.5 + .5 * cos(sp)) + .05 * sin(3. * sp + 11. * a); k += .10 * (vnoise(vec2(a * 18., t * 1.6)) - .5) + .10 * (vnoise(vec2(cos(sp) * 1.8 + a * 34., sin(sp) * 1.8 + 7.)) - .5);
      return c + (n * cos(b) * 1.06 + vec3(0., 1., 0.) * sin(b) * .94) * uA * k; }`;
  const air = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: BU, side: THREE.DoubleSide,
    vertexShader: `${SHAPE} varying vec3 vN, vW; void main(){ float a = position.x, b = position.y; vec3 p = S(a, b, uT), e1 = S(a + .004, b, uT) - p, e2 = S(a, b + .03, uT) - p; vec3 n = normalize(cross(e2, e1)); p.y += uY; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT, uTop, uGain; varying vec3 vN, vW; ${NOISE} ${SEA}
      void main(){ vec3 v = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.) n = -n; float c = max(-dot(n, v), 0.);
        // water outside, air inside: beyond about 49 degrees everything is reflected, which is what makes a bubble shine like silver
        float s2 = 1.777 * (1. - c * c), F = 1.; vec3 T = vec3(0.); if (s2 < 1.) { float ct = sqrt(1. - s2), rs = (1.333 * c - ct) / (1.333 * c + ct), rp = (c - 1.333 * ct) / (c + 1.333 * ct); F = .5 * (rs * rs + rp * rp); T = refract(v, n, 1.333); vec3 n2 = normalize(-n + .9 * T); vec3 T2 = refract(T, -n2, .75); T = length(T2) > .1 ? T2 : T; }
        vec3 R = reflect(v, n), cr = seaC(vW, R, uT, uTop) * 1.15, ct_ = seaC(vW, normalize(T + 1e-4), uT, uTop) * vec3(.86, .94, .97); vec3 col = mix(ct_, cr, clamp(F, 0., 1.));
        col += vec3(1.5, 1.45, 1.35) * pow(max(dot(R, normalize(vec3(.16, .95, -.22))), 0.), 90.) * 1.6; gl_FragColor = vec4(col * uGain, 1.); }` }));
  air.frustumCulled = false; air.renderOrder = 10; g.add(air);
  // small bubbles torn off it, circling with the spin and lagging behind
  const N = 260, r = mulberry(9), B = Array.from({ length: N }, () => ({ a: r() * 6.283, b: r() * 6.283, d: .16 + .42 * r() ** 1.4, s: .006 + .020 * r() ** 3, w: r(), lag: r() ** 3 })), ig = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)), ip = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); ip.setUsage(THREE.DynamicDrawUsage); ig.setAttribute('ip', ip); ig.instanceCount = N;
  const sm = new THREE.Mesh(ig, new THREE.ShaderMaterial({ uniforms: BU, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 ip; varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4(ip.xyz, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; mv.xy += position.xy * ip.w; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uT, uTop, uGain; varying vec2 vQ; varying vec3 vW; ${SEA} void main(){ float r2 = dot(vQ, vQ); if (r2 > 1.) discard; vec3 n = vec3(vQ, sqrt(1. - r2)), v = normalize(vW - cameraPosition); vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 R = reflect(vec3(0., 0., -1.), n); float e = smoothstep(.35, .95, sqrt(r2)); vec3 c = seaC(vW, normalize((vec4(R, 0.) * viewMatrix).xyz), uT, uTop); c = c * (.35 + .9 * e) + vec3(1.2) * smoothstep(.93, .99, dot(n, normalize(vec3(-.25, .75, .6)))); gl_FragColor = vec4(c * uGain, (.35 + .65 * e) * smoothstep(1., .94, r2)); }` }));
  sm.frustumCulled = false; sm.renderOrder = 14; g.add(sm);
  return { group: g, /** u: seconds of its rise */ set(u, t) { const R = 1 + .16 * u, A = .125 / Math.sqrt(R); BU.uT.value = t; BU.uR.value = R; BU.uA.value = A; BU.uY.value = .95 * u;
      for (let i = 0; i < N; i++) { const b = B[i], om = 1.7 / (b.d * 3.2), an = b.b - (t * om * 1.6), lag = b.lag * (.5 + .8 * u), x = R + Math.cos(an) * b.d * (1 - .3 * b.lag); ip.array.set([Math.cos(b.a) * x, BU.uY.value + Math.sin(an) * b.d - lag, Math.sin(b.a) * x, b.s * (1 + .3 * Math.sin(t * 9 + b.w * 20))], i * 4); } ip.needsUpdate = true; } };
}
