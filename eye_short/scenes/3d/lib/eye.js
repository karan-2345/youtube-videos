// scenes/3d/lib/eye.js -- the hero eyeball, built for an extreme macro: a procedural iris (radial fibres, collarette,
// crypts, contraction furrows, freckles, pupillary ruff, limbal ring, a caustic from the cornea), a pupil that can
// show camera aperture blades, a wet sclera with branching vessels, a cornea that reflects a window softbox and two
// strip lights, and the optic nerve at the back. An x-ray mode shows the retina inside and the nerve fibres running to
// the hole where they leave.
//
// Units: centimetres. The eye looks down its local +z; radius 1.2.
import * as THREE from 'three';
import { NOISE } from './common.js';

export const EYE_R = 1.2, IRIS_R = 0.6, CORNEA_R = 0.78, CORNEA_Z = 0.541, IRIS_Z = 0.985;
// the optic disc: where the nerve leaves (seen from behind, toward the nose: the eye's local -x for a right eye)
export const DISC_DIR = new THREE.Vector3(-0.26, 0.04, -0.965).normalize();

/** Shared studio lighting for every hand-written shader (world space). */
export function lightUniforms() {
  return {
    uKeyDir: { value: new THREE.Vector3(-0.45, 0.62, 0.64).normalize() }, uKeyCol: { value: new THREE.Color(1.55, 1.48, 1.42) },
    uRim1Dir: { value: new THREE.Vector3(0.9, 0.15, -0.45).normalize() }, uRim1Col: { value: new THREE.Color(0.18, 0.95, 1.05) },
    uRim2Dir: { value: new THREE.Vector3(-0.85, -0.25, -0.5).normalize() }, uRim2Col: { value: new THREE.Color(1.3, 0.62, 0.2) },
    uAmbTop: { value: new THREE.Color(0.10, 0.13, 0.18) }, uAmbLow: { value: new THREE.Color(0.03, 0.025, 0.03) },
  };
}

export const LIGHT_GLSL = `
  uniform vec3 uKeyDir, uKeyCol, uRim1Dir, uRim1Col, uRim2Dir, uRim2Col, uAmbTop, uAmbLow;
  float blinn(vec3 N, vec3 L, vec3 V, float shin){ vec3 H = normalize(L + V); return pow(max(dot(N, H), 0.), shin) * (shin + 8.) / 25.; }
  vec3 studio(vec3 N, vec3 V, vec3 base, float wrap, float spec, float shin){
    vec3 c = mix(uAmbLow, uAmbTop, N.y * .5 + .5) * base;
    float nl = dot(N, uKeyDir);
    c += base * uKeyCol * max((nl + wrap) / (1. + wrap), 0.);
    c += uKeyCol * blinn(N, uKeyDir, V, shin) * spec * step(0., nl);
    float fr = 1. - max(dot(N, V), 0.); fr = fr * fr;
    c += uRim1Col * (max(dot(N, uRim1Dir), 0.) * (0.06 + 1.5 * fr)) * mix(base, vec3(1.), .12);
    c += uRim2Col * (max(dot(N, uRim2Dir), 0.) * (0.06 + 1.5 * fr)) * mix(base, vec3(1.), .12);
    c += (uRim1Col * blinn(N, uRim1Dir, V, shin) + uRim2Col * blinn(N, uRim2Dir, V, shin)) * spec * 0.6;
    return c;
  }
`;

const VS_WORLD = `
  varying vec3 vN, vW, vL, vAx, vAy, vAz; varying vec2 vUv;
  void main(){
    vL = position; vUv = uv;
    vAx = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)); vAy = normalize(mat3(modelMatrix) * vec3(0., 1., 0.));
    vAz = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// ---------------------------------------------------------------- the iris (+ pupil and aperture blades)
const IRIS_FS = `
  ${NOISE}
  ${LIGHT_GLSL}
  uniform float uPupil, uAperture, uBladeRot, uGlowIn, uTime, uSnap;
  uniform vec3 uOut, uMid, uIn;
  varying vec3 vN, vW, vL, vAx, vAy, vAz; varying vec2 vUv;
  const float RI = ${IRIS_R.toFixed(3)};
  float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise3(p); p = p * 2.07 + 11.3; a *= .5; } return s; }
  // the iris relief at (u along the radius from pupil to limbus, angle a)
  float relief(float u, float a, out float crypt, out float ridge, out float furrow, out float fib){
    float cs = cos(a), sn = sin(a);
    // radial fibre bundles: ridged noise, long along the radius, thin across it, a little wavy
    float w = 0.0035 * sin(u * 9. + 6. * vnoise3(vec3(cs * 3., sn * 3., 4.1))) + 0.0015 * sin(u * 23. + a * 9.);
    float ca = cos(a + w), sa = sin(a + w);
    float s1 = vnoise3(vec3(ca * 95., sa * 95., u * 1.6));
    float s2 = vnoise3(vec3(ca * 210., sa * 210., u * 3.1 + 5.));
    float s3 = vnoise3(vec3(ca * 420., sa * 420., u * 6. + 9.));
    float f1 = 1. - abs(2. * s1 - 1.), f2 = 1. - abs(2. * s2 - 1.), f3 = 1. - abs(2. * s3 - 1.);
    float g1 = f1 * f1, g2 = f2 * f2; fib = clamp(0.75 * g1 * g1 + 0.42 * g2 * f2 + 0.2 * f3 * f3, 0., 1.);
    float c0 = 0.34 + 0.06 * (vnoise3(vec3(cs * 5., sn * 5., 1.3)) - .5) * 2. + 0.02 * sin(a * 21.);
    float dr = (u - c0) / 0.03; ridge = exp(-dr * dr);
    float band = smoothstep(0.24, 0.36, u) * smoothstep(0.86, 0.5, u);
    float cell = vnoise3(vec3(ca * 15., sa * 15., u * 3.6)) * 0.6 + vnoise3(vec3(ca * 37., sa * 37., u * 7.)) * 0.4;
    crypt = smoothstep(0.58, 0.72, cell) * band;
    float fr = sin(u * 62. + 5. * vnoise3(vec3(cs * 3., sn * 3., u)));
    furrow = smoothstep(0.86, 0.99, fr) * smoothstep(0.6, 0.72, u) * smoothstep(0.98, 0.88, u);
    return 0.8 * fib + 0.5 * ridge - 1.0 * crypt - 0.35 * furrow;
  }
  void main(){
    vec2 p = vL.xy; float r = length(p), a = atan(p.y, p.x);
    vec3 V = normalize(cameraPosition - vW);
    vec3 N0 = normalize(vN);
    vec3 col;
    if (r < uPupil) {
      // ---- the pupil: camera aperture blades round a polygon opening, the retina's red glow far behind it
      const float NB = 9.;
      float ra = uPupil * mix(0.18, 1.02, uAperture);
      float tw = (r - ra) / max(uPupil - ra, 1e-4);
      float aa = a + uBladeRot + 0.55 * clamp(tw, 0., 1.);
      float best = -1e9, bi = 0.;
      for (float i = 0.; i < NB; i++){
        float ang = i * 6.2831853 / NB + uBladeRot;
        float d = dot(p, vec2(cos(ang), sin(ang)));
        if (d > best){ best = d; bi = i; }
      }
      float open = 1. - smoothstep(ra - 0.004, ra + 0.002, best);
      // which blade (by the twisted angle), its seam, its tilt
      float sector = floor((aa / 6.2831853 + 1.) * NB);
      float fs = fract((aa / 6.2831853 + 1.) * NB);
      float seam = smoothstep(0.035, 0.0, fs) + smoothstep(0.965, 1.0, fs);
      float shade = 0.55 + 0.45 * fract(sin(sector * 12.9898) * 43758.5453);
      vec3 bn = normalize(vec3(cos(a + 0.9) * 0.35, sin(a + 0.9) * 0.35, 1.));
      vec3 blade = vec3(0.006, 0.0065, 0.008) * (0.5 + 0.9 * shade) * (1. + 3. * fs * (1. - fs));
      blade += uKeyCol * blinn(bn, uKeyDir, V, 80.) * 0.03 * shade + vec3(0.018, 0.022, 0.026) * shade * smoothstep(0.3, 0.95, fs);
      blade += vec3(0.10, 0.11, 0.12) * smoothstep(0.008, 0.0, abs(best - ra)) * (1. - open);   // lit blade edge
      blade = mix(blade, vec3(0.002), seam * 0.85);
      float rr = r / max(ra, 1e-4);
      // the retina seen through the opening (only shows when uGlowIn is raised in the dive): the optic disc, its vessels
      vec2 q = p / max(ra, 1e-4), dq = q - vec2(0.36, 0.08);
      float dd = length(dq), ang = atan(dq.y, dq.x);
      float ves = smoothstep(0.16, 0.0, abs(sin(ang * 2.5 + 1.3 * sin(dd * 5.0 + ang)))) * smoothstep(0.08, 0.2, dd) * (1. - smoothstep(0.7, 1.5, dd));
      ves = max(ves, 0.6 * smoothstep(0.1, 0.0, abs(sin(ang * 6.0 + 2.0 * sin(dd * 7.0)))) * smoothstep(0.15, 0.3, dd) * (1. - smoothstep(0.4, 0.9, dd)));
      float mac = smoothstep(0.3, 0.0, length(q + vec2(0.3, 0.02)));
      float od = smoothstep(0.17, 0.09, dd);
      float fund = (1. - 0.6 * ves) * (1. - 0.35 * mac);
      vec3 hole = (vec3(0.045, 0.006, 0.003) * fund + vec3(0.05, 0.03, 0.012) * od) * uGlowIn * exp(-rr * rr * 2.2) + vec3(0.0015, 0.0008, 0.0008);
      vec3 pup = mix(blade, hole, open);
      // blades retract fully (aperture 1): a plain dark pupil
      col = mix(pup, hole, smoothstep(0.96, 1.0, uAperture));
      // the pupil rim casts a soft dark ring
      col *= 0.35 + 0.65 * smoothstep(uPupil, uPupil - 0.02, r);
      gl_FragColor = vec4(col, 1.);
      return;
    }
    float u = clamp((r - uPupil) / (RI - uPupil), 0., 1.);
    float crypt, ridge, furrow, fib;
    float h = relief(u, a, crypt, ridge, furrow, fib);
    // normal from the relief (finite differences across the radius and the angle)
    float e = 0.004;
    float c1, r1, f1, b1, c2, r2, f2, b2;
    float hu = relief(u + e, a, c1, r1, f1, b1);
    float ha = relief(u, a + e / max(r, 0.05) * 0.6, c2, r2, f2, b2);
    float dhdr = (hu - h) / (e * (RI - uPupil)), dhdt = (ha - h) / (e * 0.6);
    vec2 rad = vec2(cos(a), sin(a)), tan_ = vec2(-sin(a), cos(a));
    vec2 g = rad * dhdr + tan_ * dhdt;
    vec3 nl = normalize(vec3(-g * 0.006, 1.));
    vec3 N = normalize(vAx * nl.x + vAy * nl.y + vAz * nl.z);
    // colour: dark stroma between light fibres; amber round the pupil, blue-teal outside; dark crypts, limbal ring
    float c0 = 0.34 + 0.06 * (vnoise3(vec3(cos(a) * 5., sin(a) * 5., 1.3)) - .5) * 2. + 0.02 * sin(a * 21.);
    float inner = 1. - smoothstep(c0 - 0.04, c0 + 0.05, u);
    float tone = vnoise3(vec3(cos(a) * 4., sin(a) * 4., u * 2. + 3.));
    vec3 gapO = mix(vec3(0.004, 0.018, 0.028), vec3(0.01, 0.04, 0.05), tone);
    vec3 fibO = mix(uOut, uMid, smoothstep(0.35, 0.95, fib)) * (0.6 + 0.55 * tone);
    fibO = mix(fibO, vec3(0.62, 0.7, 0.72), smoothstep(0.75, 1.0, fib) * 0.35);
    vec3 gapI = vec3(0.035, 0.012, 0.003);
    vec3 fibI = mix(uIn * 0.4, uIn * 1.05, smoothstep(0.25, 0.95, fib)) * (0.55 + 0.55 * tone);
    vec3 gap = mix(gapO, gapI, inner), fb = mix(fibO, fibI, inner);
    col = mix(gap, fb, smoothstep(0.12, 0.85, fib));
    col *= 0.5 + 0.7 * smoothstep(-0.4, 0.9, h);                 // cavities between the bundles stay dark
    col = mix(col, uIn * 1.05, ridge * 0.45 * (1. - inner * 0.5));
    col = mix(col, vec3(0.006, 0.014, 0.018), crypt * 0.85);
    col *= 1. - furrow * 0.45;
    float fk = smoothstep(0.86, 0.95, vnoise3(vec3(cos(a) * 8. + 7., sin(a) * 8., u * 3.))) * smoothstep(0.4, 0.5, u) * smoothstep(0.9, 0.8, u);
    col = mix(col, vec3(0.26, 0.11, 0.03), fk * 0.85);
    col = mix(col, vec3(0.004, 0.012, 0.018), smoothstep(0.82, 0.99, u));
    float ruff = smoothstep(0.05, 0.0, u - 0.012 * vnoise(vec2(a * 40., 1.)));
    col = mix(col, vec3(0.06, 0.025, 0.012), ruff);
    // light: the iris is behind the cornea, so the key reaches it focused (a bright caustic crescent on the side away
    // from the light) and the limbus on the light's side is shaded
    vec3 c = studio(N, V, col, 0.2, 0.25, 90.);
    vec2 ld = normalize(vec2(dot(uKeyDir, vAx), dot(uKeyDir, vAy)) + 1e-4);
    float caus = smoothstep(0.45, 0.97, u) * pow(max(dot(-ld, rad), 0.), 3.) * smoothstep(1.0, 0.93, u);
    c += col * uKeyCol * caus * 1.1;
    c *= 1. - 0.45 * smoothstep(0.75, 1.0, u) * max(dot(ld, rad), 0.);
    c += col * uKeyCol * fib * 0.18 * (1. - 0.6 * u);               // light scattered in the stroma
    gl_FragColor = vec4(c, 1.);
  }`;

// ---------------------------------------------------------------- the sclera (and the x-ray look)
const SCLERA_FS = `
  ${NOISE}
  ${LIGHT_GLSL}
  uniform float uXray, uFibres, uTime, uPulse, uAlpha;
  uniform vec3 uDisc;
  varying vec3 vN, vW, vL; varying vec2 vUv;
  float vessels(vec3 p, float k, float w){
    vec3 q = p * k + vec3(vnoise3(p * k * 0.5), vnoise3(p * k * 0.5 + 7.), vnoise3(p * k * 0.5 + 13.)) * 1.6;
    float v = 1. - abs(2. * vnoise3(q) - 1.);
    return smoothstep(1. - w, 1. - w * 0.25, v);
  }
  void main(){
    vec3 p = normalize(vL);
    float rxy = length(vL.xy);
    if (vL.z > 0. && rxy < ${(IRIS_R - 0.012).toFixed(3)}) discard;          // the cornea's window
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    float back = smoothstep(0.75, -0.6, p.z);                      // 0 at the cornea, 1 at the back
    vec3 base = mix(vec3(0.66, 0.62, 0.6), vec3(0.66, 0.44, 0.4), back * 0.8);
    float m = smoothstep(0.62, 0.9, rxy / ${EYE_R.toFixed(2)} + back);  // vessels away from the cornea
    float vs = vessels(p, 5.0, 0.07) * 0.9 + vessels(p, 11., 0.05) * 0.6 + vessels(p, 23., 0.04) * 0.35;
    base = mix(base, vec3(0.62, 0.1, 0.08), clamp(vs * m, 0., 1.) * 0.75);
    base = mix(base, vec3(0.9, 0.62, 0.58), m * 0.18 * (0.6 + 0.4 * vnoise3(p * 3.)));
    // the limbus: the clear cornea meets the white, a soft blue-grey ring
    float lim = smoothstep(0.75, 0.6, rxy) * step(0., vL.z);
    base = mix(base, vec3(0.42, 0.5, 0.58), lim * 0.6);
    vec3 c = studio(N, V, base, 0.5, 0.9, 220.);
    c += uKeyCol * blinn(N, uKeyDir, V, 30.) * 0.05;
    // x-ray: the white turns to glass, the retina lining glows inside, the nerve fibres run to the disc
    if (uXray > 0.001) {
      float fr = 1. - max(dot(N, V), 0.);
      vec3 glass = vec3(0.55, 0.75, 0.85) * (0.05 + 0.9 * fr * fr * fr);
      // the retina seen through the wall: warm orange, vessels, fibres converging on the disc
      float dd = acos(clamp(dot(p, uDisc), -1., 1.));
      vec3 ret = vec3(0.75, 0.22, 0.07) * (0.35 + 0.4 * vnoise3(p * 9.));
      float ang = atan(dot(cross(uDisc, p), vec3(0., 1., 0.)), dot(p, uDisc));
      vec3 tq = normalize(p - uDisc * dot(p, uDisc));
      float fa = atan(tq.y, tq.x);
      float fib = smoothstep(0.75, 1.0, vnoise3(vec3(cos(fa) * 40., sin(fa) * 40., dd * 2.)));
      float flow = smoothstep(0.85, 1.0, sin((dd * 10. + uPulse * 6.2831) - fa * 3.));
      ret += vec3(1.4, 1.2, 0.8) * fib * uFibres * (0.35 + 1.4 * flow) * smoothstep(2.4, 0.2, dd);
      float disc = smoothstep(0.24, 0.17, dd);
      ret = mix(ret, vec3(0.0), disc * 0.85);
      ret += vec3(2.2, 0.25, 0.3) * smoothstep(0.02, 0.0, abs(dd - 0.215)) * uFibres;
      vec3 x = glass + ret * (1. - fr * 0.6) * 0.8;
      c = mix(c, x, uXray);
    }
    gl_FragColor = vec4(c, uAlpha);
  }`;

// ---------------------------------------------------------------- the cornea: only what it reflects (additive)
const CORNEA_FS = `
  ${LIGHT_GLSL}
  uniform float uAmt, uWin;
  uniform vec3 uWinDir, uWinUp, uWinCol;
  varying vec3 vN, vW, vL; varying vec2 vUv;
  float rect(vec3 R, vec3 d, vec3 up, vec2 size, float bar){
    float z = dot(R, d); if (z <= 0.) return 0.;
    vec3 rt = normalize(cross(d, up)); vec3 u2 = cross(rt, d);
    vec2 q = vec2(dot(R, rt), dot(R, u2)) / z;
    float m = smoothstep(size.x, size.x * 0.9, abs(q.x)) * smoothstep(size.y, size.y * 0.9, abs(q.y));
    if (bar > 0.) m *= smoothstep(bar, bar * 1.6, abs(q.x)) * smoothstep(bar, bar * 1.6, abs(q.y));
    return m;
  }
  void main(){
    vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
    vec3 R = reflect(-V, N);
    float fr = 0.03 + 0.97 * pow(1. - max(dot(N, V), 0.), 5.);
    vec3 c = vec3(0.);
    c += uWinCol * rect(R, uWinDir, uWinUp, vec2(0.2, 0.15), 0.014) * uWin;                 // the window softbox
    c += uRim1Col * 1.6 * rect(R, uRim1Dir, vec3(0., 1., 0.), vec2(0.07, 0.9), 0.);         // teal strip
    c += uRim2Col * 1.6 * rect(R, uRim2Dir, vec3(0., 1., 0.), vec2(0.07, 0.9), 0.);         // amber strip
    c += mix(uAmbLow, uAmbTop * 2.5, R.y * .5 + .5);
    c *= fr * 5.0 + 0.16;
    gl_FragColor = vec4(c * uAmt, 1.);
  }`;

export function buildEye(P) {
  const g = new THREE.Group();
  const L = lightUniforms();
  const IU = { ...L, uPupil: { value: 0.2 }, uAperture: { value: 0.75 }, uBladeRot: { value: 0 }, uGlowIn: { value: 1 },
    uTime: { value: 0 }, uSnap: { value: 0 },
    uOut: { value: new THREE.Color(P.iris_out) }, uMid: { value: new THREE.Color(P.iris_mid) }, uIn: { value: new THREE.Color(P.iris_in) } };
  // the iris: a disc, very slightly cone-shaped (the lens pushes the middle forward)
  const ig = new THREE.CircleGeometry(IRIS_R, 192, 0, Math.PI * 2);
  const ip = ig.attributes.position;
  for (let i = 0; i < ip.count; i++) {
    const r = Math.sqrt(ip.getX(i) ** 2 + ip.getY(i) ** 2) / IRIS_R;
    ip.setZ(i, 0.045 * (1 - r) * (1 - r));
  }
  ig.computeVertexNormals();
  const iris = new THREE.Mesh(ig, new THREE.ShaderMaterial({ uniforms: IU, vertexShader: VS_WORLD, fragmentShader: IRIS_FS }));
  iris.position.z = IRIS_Z;
  g.add(iris);

  const SU = { ...L, uXray: { value: 0 }, uFibres: { value: 0 }, uTime: { value: 0 }, uPulse: { value: 0 }, uAlpha: { value: 1 },
    uDisc: { value: DISC_DIR.clone() } };
  const scleraMat = new THREE.ShaderMaterial({ uniforms: SU, vertexShader: VS_WORLD, fragmentShader: SCLERA_FS });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(EYE_R, 160, 120), scleraMat);
  sclera.rotation.x = Math.PI / 2;                 // poles off the optical axis (no pinch in the cornea window)
  // the shader uses object coordinates, so counter-rotate them: keep a plain sphere instead
  sclera.rotation.x = 0;
  g.add(sclera);

  // the optic nerve: a soft tube leaving the back of the eye, bending away
  const nerveCurve = new THREE.CatmullRomCurve3([
    DISC_DIR.clone().multiplyScalar(EYE_R * 0.9),
    DISC_DIR.clone().multiplyScalar(EYE_R * 1.5),
    new THREE.Vector3(-0.75, 0.08, -2.4), new THREE.Vector3(-1.2, 0.1, -3.6), new THREE.Vector3(-1.9, 0.12, -4.8)]);
  const nerve = new THREE.Mesh(new THREE.TubeGeometry(nerveCurve, 60, 0.3, 24, false), new THREE.ShaderMaterial({
    uniforms: { ...L, uXray: SU.uXray, uPulse: SU.uPulse, uFibres: SU.uFibres, uAlpha: SU.uAlpha },
    vertexShader: VS_WORLD, transparent: true,
    fragmentShader: `${NOISE}${LIGHT_GLSL}
      uniform float uXray, uPulse, uFibres, uAlpha; varying vec3 vN, vW, vL; varying vec2 vUv;
      void main(){
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
        vec3 base = vec3(0.88, 0.74, 0.66) * (0.85 + 0.15 * vnoise(vUv * vec2(40., 8.)));
        base = mix(base, vec3(0.7, 0.2, 0.15), smoothstep(0.8, 0.95, vnoise(vUv * vec2(18., 3.))) * 0.5);
        vec3 c = studio(N, V, base, 0.5, 0.5, 120.);
        float fr = 1. - max(dot(N, V), 0.);
        float fl = smoothstep(0.8, 1.0, sin(vUv.x * 40. - uPulse * 6.2831 * 3.)) ;
        float strands = smoothstep(0.6, 1.0, vnoise(vec2(vUv.y * 60., vUv.x * 3.)));
        vec3 x = vec3(0.55, 0.75, 0.85) * (0.05 + 0.9 * fr * fr * fr) + vec3(1.4, 1.15, 0.7) * uFibres * strands * (0.25 + 1.6 * fl);
        c = mix(c, x, uXray);
        gl_FragColor = vec4(c, uAlpha);
      }` }));
  nerve.renderOrder = 1;
  g.add(nerve);

  // the cornea: a cap of a smaller sphere, only reflections (added over the iris)
  const capAng = Math.acos((EYE_R * Math.cos(Math.asin(IRIS_R / EYE_R)) - CORNEA_Z) / CORNEA_R);
  const cg = new THREE.SphereGeometry(CORNEA_R, 128, 48, 0, Math.PI * 2, 0, capAng + 0.02);
  cg.rotateX(Math.PI / 2);                            // pole along +z
  const CU = { ...L, uAmt: { value: 1 }, uWin: { value: 1 }, uWinDir: { value: new THREE.Vector3(-0.42, 0.55, 0.72).normalize() },
    uWinUp: { value: new THREE.Vector3(0, 1, 0) }, uWinCol: { value: new THREE.Color(3.4, 3.35, 3.25) } };
  const cornea = new THREE.Mesh(cg, new THREE.ShaderMaterial({
    uniforms: CU, vertexShader: VS_WORLD, fragmentShader: CORNEA_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  cornea.position.z = CORNEA_Z;
  cornea.renderOrder = 5;
  g.add(cornea);

  // light handles shared by all the eye's shaders (the scene re-aims them per shot)
  const lights = L;
  return { group: g, iris, sclera, nerve, cornea, IU, SU, CU, lights, nerveCurve };
}
