// scenes/3d/lib/sky.js -- the polar night sky as one camera-following dome:
//   stars on a polar grid round the celestial pole (which stands 78.5° up at Vostok), with optional star trails for the
//   time-lapse; the Milky Way; an aurora australis ray-marched as glowing curtains low over one horizon; a twilight
//   glow when the sun is just below the horizon; a faint airglow band. Everything periodic in uPhase (2π over the film).
import * as THREE from 'three';
import { NOISE } from './common.js';

export function buildSky({ R = 3000 } = {}) {
  const U = {
    uPhase: { value: 0 },            // 2π * t / D
    uPoleRot: { value: 0 },           // the sky's turn about the celestial pole (time-lapse)
    uTrail: { value: 0 },             // star-trail length, radians
    uSunEl: { value: -30 },           // degrees
    uSunAz: { value: 0.6 },           // radians, from +x toward -z
    uAurora: { value: 1 },
    uStars: { value: 1 },
    uMilky: { value: 1 },
    uExpo: { value: 1 },
    uHorizon: { value: new THREE.Color('#0B1630') },
    uZenith: { value: new THREE.Color('#010208') },
    uAurAz: { value: -1.9 },          // where the curtains stand (radians around y)
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vD;
      void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); p.z = p.w * 0.99999; gl_Position = p; }`,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform float uPhase, uPoleRot, uTrail, uSunEl, uSunAz, uAurora, uStars, uMilky, uExpo, uAurAz;
      uniform vec3 uHorizon, uZenith;
      varying vec3 vD;
      const float PI = 3.14159265;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec4 h4(vec2 p){ return fract(sin(vec4(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)), dot(p, vec2(97.1, 53.3)))) * 43758.5453); }
      // the celestial frame: pole axis 78.46° up toward +z (south on our set), rotated by uPoleRot
      vec3 toCel(vec3 d){
        float e = radians(78.46);
        vec3 ax = vec3(0., sin(e), cos(e));
        vec3 bx = normalize(cross(ax, vec3(1., 0., 0.)));
        vec3 cx = cross(bx, ax);
        vec3 c = vec3(dot(d, cx), dot(d, bx), dot(d, ax));
        float a = uPoleRot, ca = cos(a), sa = sin(a);
        return vec3(ca * c.x - sa * c.y, sa * c.x + ca * c.y, c.z);
      }
      vec3 starCol(float k){ return mix(vec3(1.0, 0.72, 0.5), mix(vec3(1.), vec3(0.65, 0.78, 1.0), smoothstep(0.5, 1., k)), smoothstep(0.05, 0.45, k)); }
      vec3 starLayer(vec3 c, float D, float dens, float gain, float pxw){
        float rho = acos(clamp(c.z, -1., 1.)), alpha = atan(c.y, c.x);
        vec3 col = vec3(0.);
        float fi = floor(rho / D);
        for (int di = -1; di <= 1; di++){
          float i = fi + float(di); if (i < 0.) continue;
          float rc = (i + 0.5) * D;
          float n = max(1., floor(6.2831853 * sin(rc) / D));
          float aw = 6.2831853 / n;
          float j0 = floor((alpha + PI) / aw);
          int M = int(min(ceil(uTrail / aw) + 1., 34.));
          for (int k = 0; k <= 34; k++){
            if (k > M) break;
            float j = mod(j0 - float(k), n);
            vec4 h = h4(vec2(i, j) + D * 31.);
            if (h.x > dens) continue;
            float as = (j + h.y) * aw - PI;
            float rs = (i + 0.2 + 0.6 * h.z) * D;
            float da = alpha - as; da = mod(da + PI, 6.2831853) - PI;
            float along = clamp(da, 0., uTrail);
            vec2 q = vec2((da - along) * sin(rho), rho - rs);
            float sig = pxw * (0.7 + 1.1 * h.w * h.w);
            float b = gain * pow(h.w, 6.) * 9. + gain * 0.18;
            float tr = uTrail > 0.001 ? mix(0.15, 0.8, along / max(uTrail, 1e-4)) * smoothstep(0.72, 0.8, h.w) : 1.;
            col += starCol(fract(h.w * 7.31)) * b * tr * exp(-dot(q, q) / (sig * sig));
          }
        }
        return col;
      }
      vec3 milky(vec3 c){
        vec3 n = normalize(vec3(0.35, -0.82, 0.45));
        float g = dot(c, n);
        vec3 u = normalize(cross(n, vec3(0., 0., 1.))), v = cross(n, u);
        vec2 p = vec2(atan(dot(c, v), dot(c, u)) * 3.0, g * 9.);
        float band = exp(-g * g * 22.);
        float core = exp(-pow(length(vec2(atan(dot(c, v), dot(c, u)) - 0.9, g * 3.)), 2.) * 2.2);
        float f = fbm(p * 2.3 + 3.1);
        float dust = smoothstep(0.42, 0.72, fbm(p * 4.1 + vec2(7., 1.)) ) * exp(-g * g * 60.);
        vec3 col = mix(vec3(0.55, 0.62, 0.85), vec3(1.0, 0.86, 0.66), core) * (band * (0.35 + 0.9 * f) + core * 0.9 * f);
        col *= 1. - 0.75 * dust;
        // a sprinkle of faint unresolved stars in the band
        col += vec3(0.8, 0.85, 1.) * band * smoothstep(0.82, 0.98, vnoise(p * 60.)) * 0.6;
        return col * 0.16;
      }
      // aurora curtains: march the ray through a layer 100-260 km up (flat-earth with a curvature fudge)
      vec3 aurora(vec3 d){
        if (d.y < 0.005) return vec3(0.);
        float ca = cos(uAurAz), sa = sin(uAurAz);
        vec2 dir = vec2(ca * d.x - sa * d.z, sa * d.x + ca * d.z);
        vec2 cph = vec2(cos(uPhase), sin(uPhase));
        vec3 acc = vec3(0.);
        const int N = 18;
        for (int k = 0; k < N; k++){
          float fk = (float(k) + h1(gl_FragCoord.xy + float(k)) * 0.8) / float(N);
          float hgt = 1.0 + 1.7 * fk;
          float s = hgt / (d.y + 0.045);
          vec2 p = dir * s;                                        // x across, y away from us
          // curtains: folded lines at y ~ 7..10 (low over the horizon), drifting slowly
          float fold = 1.6 * sin(p.x * 0.23 + 1.3 + 0.5 * cph.x) + 0.9 * sin(p.x * 0.61 + 2. * cph.y) + 1.3 * (fbm(vec2(p.x * 0.18, 3.) + cph * 0.6) - 0.5);
          float y0 = 8.2 + fold;
          float dy = p.y - y0;
          float w = 0.55 + 0.35 * fk;
          float sheet = exp(-dy * dy / (w * w));
          float y1 = 11.2 + 0.7 * fold;
          float dy1 = p.y - y1;
          sheet += 0.45 * exp(-dy1 * dy1 / (w * w * 1.6));
          float rays = 0.45 + 0.9 * pow(vnoise(vec2(p.x * 3.2 + 4. * cph.x, fk * 0.7 + cph.y)), 2.) + 0.5 * vnoise(vec2(p.x * 11. - 3. * cph.y, 1.));
          float bottom = smoothstep(0.0, 0.08, fk) * exp(-fk * 2.4);
          vec3 green = vec3(0.25, 1.0, 0.55);
          vec3 top = vec3(0.75, 0.25, 0.75);
          vec3 c = mix(green, top, smoothstep(0.35, 0.9, fk));
          float fade = smoothstep(26., 12., s) ;
          acc += c * sheet * rays * (bottom * 2.4 + 0.2 * smoothstep(0.3, 1., fk)) * fade;
        }
        return acc / float(N) * 1.6;
      }
      void main(){
        vec3 d = normalize(vD);
        float el = d.y;
        // night gradient
        vec3 col = mix(uHorizon, uZenith, pow(clamp(el, 0., 1.), 0.45));
        col += vec3(0.08, 0.16, 0.12) * exp(-max(el, 0.) * 18.) * 0.35;        // airglow band
        // twilight
        float sunEl = radians(uSunEl);
        vec3 sd = vec3(cos(sunEl) * cos(uSunAz), sin(sunEl), -cos(sunEl) * sin(uSunAz));
        float tw = clamp(1. + uSunEl / 14., 0., 1.);                          // 1 at sunset, 0 at -14°
        float toward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(sd.xz + 1e-5));
        float horizon = exp(-max(el, 0.) * 5.);
        vec3 twc = mix(vec3(0.12, 0.2, 0.45), mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.75, 0.45), horizon), horizon * pow(toward, 2.));
        col = mix(col, twc * (0.35 + 1.4 * horizon * toward), tw * tw);
        col += vec3(1.6, 0.9, 0.5) * pow(max(dot(d, sd), 0.), 400.) * tw * 6.;      // the sun itself
        if (el > -0.02){
          float night = 1. - smoothstep(0.15, 0.7, tw);
          vec3 c = toCel(d);
          float pxw = 0.00042;
          vec3 st = starLayer(c, 0.0105, 0.32, 0.8, pxw) + starLayer(c, 0.0052, 0.3, 0.22, pxw * 0.8);
          float hz = smoothstep(-0.02, 0.12, el);
          col += (st * uStars + milky(c) * uMilky) * night * hz;
          col += aurora(d) * uAurora * night;
        }
        col *= uExpo;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32), mat);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  // follow the camera (its own matrices, so it never lags a frame)
  mesh.onBeforeRender = (r, s, cam) => {
    mesh.position.copy(cam.position); mesh.updateMatrixWorld(true);
    mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, mesh.matrixWorld);
  };
  return { mesh, U };
}
