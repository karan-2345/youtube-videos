// scenes/3d/lib/dio.js -- the crater as a museum cut-away on a dark table (NOT to scale: depth x3, the magma brought
// up close): the north half of the crater with its rim, trees and lake surface; the cut face in front shows the water
// (clear top water, the dense deep water full of dissolved gas drawn as fine cyan points), the lake bed, the tuff and
// basalt layers, the vent under the lake, cracks from a glowing magma chamber with CO2 bubbling up them. Beside it a
// glass bottle of soda with the same cyan points, sealed by its red cap.
// Story controls (all uniforms, all pure functions of t in the caller):
//   uFizz  gas in the deep water 0..1      uArrow  the weight arrows      uStir  the deep water swirls
//   uRock  a rockfall's disturbance         uCold   cold rain water sinking   uRise / uBurst  the gas coming out
//   uPipe  the degassing pipe reaching down, uFlow  bubbles streaming up the pipe
import * as THREE from 'three';
import { NOISE, mulberry, fbm } from './common.js';
import { treeGeo } from './land.js';
import { buildEruption, buildJet, buildRaft } from './eruption.js';

export const RL = 24, BED = 26, YB = -75, X0 = -46, X1 = 46, ZB = -52;
export const MAG = { x: 0, y: -60, rx: 24, ry: 8 };
export const BOTTLE = { x: 50, z: 16, h: 60 };
export const PIPE_X = -8;
const sst = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export const bed = (r) => (r >= RL ? 0 : -BED * Math.pow(1 - (r / RL) ** 2, 0.6));
export function topAt(x, z) {
  const r = Math.sqrt(x * x + z * z);
  if (r < RL) return bed(r);
  const a = Math.atan2(z, x);
  const rim = 13 + 2.5 * Math.sin(a * 3 + 1) + 1.5 * Math.sin(a * 7 + 0.4);
  let h = rim * sst(RL, RL + 7, r) - (rim - 3) * sst(RL + 7, RL + 24, r);
  h += (fbm(x * 0.12 + 3, z * 0.12 + 1, 4) - 0.5) * 3 * sst(RL, RL + 4, r);
  return h;
}

// ------------------------------------------------------------------ shaders
const ROCK_FRAG = `${NOISE}
  uniform float uTime, uGlow, uCrack, uFront, uLightI, uDay;
  varying vec2 vP; varying float vTop;
  float crackX(float y, float k){ return (k - 1.) * 9. + 2.4 * sin(y * 0.21 + k * 2.1) + 3. * (fbm(vec2(y * 0.08, k * 3.7)) - 0.5); }
  void main(){
    vec2 p = vP;
    float yw = p.y + 2.2 * (fbm(p * 0.05 + 4.) - 0.5) * 2. + 0.7 * (vnoise(p * 0.4) - 0.5);
    // strata: tuff layers under the rim soil, dark basalt, then the old granite basement
    vec3 tuffA = vec3(0.30, 0.22, 0.15), tuffB = vec3(0.20, 0.15, 0.105), basalt = vec3(0.075, 0.075, 0.085), gran = vec3(0.22, 0.17, 0.16);
    float band = smoothstep(0.3, 0.7, fract(yw / 3.1)) * 0.8 + 0.2 * smoothstep(0.45, 0.55, fract(yw / 0.9));
    vec3 c = mix(tuffA, tuffB, band) * (0.85 + 0.3 * vnoise(p * vec2(0.6, 2.2)));
    c = mix(c, basalt * (0.8 + 0.4 * vnoise(p * vec2(1.4, 0.35))), smoothstep(-15., -18., yw));
    // basalt columns: faint vertical joints
    c *= 1. - 0.25 * smoothstep(0.9, 1., abs(fract(p.x * 0.45 + 0.3 * vnoise(p * 0.2)) * 2. - 1.)) * smoothstep(-15., -18., yw) * smoothstep(-42., -36., yw);
    vec3 g = gran * (0.75 + 0.35 * vnoise(p * 1.7)) + vec3(0.06) * smoothstep(0.75, 0.95, vnoise(p * 3.1));
    c = mix(c, g, smoothstep(-38., -42., yw));
    // the vent under the lake: a funnel of broken rock (breccia)
    float fun = uFront * smoothstep(1.5, 0., abs(p.x) - (22. - (-p.y - 20.) * 0.42)) * step(p.y, -2.) * step(-50., p.y);
    float bn = vnoise(p * 0.8) * 0.6 + vnoise(p * 2.3) * 0.4;
    vec3 brec = mix(vec3(0.12, 0.11, 0.105), vec3(0.24, 0.2, 0.17), smoothstep(0.35, 0.7, bn));
    c = mix(c, brec, fun * 0.8);
    // soil just under the surface (and the mud of the lake bed)
    float below = vTop - p.y;
    vec3 soil = abs(p.x) < 24. && uFront > 0.5 ? vec3(0.1, 0.08, 0.065) : vec3(0.17, 0.1, 0.055);
    c = mix(soil * (0.8 + 0.4 * vnoise(p * 2.)), c, smoothstep(0.6, 1.8 + 0.6 * vnoise(p * 0.7), below));
    c = mix(c, vec3(0.1, 0.2, 0.06), smoothstep(0.35, 0.0, below) * step(24.5, abs(p.x)) * uFront);
    // light: brighter at the top, a soft shade towards the table; the face is lit flat (it is a cut)
    c *= (0.55 + 0.45 * smoothstep(-75., 10., p.y)) * uLightI * (0.85 + 0.15 * uFront);
    c *= 0.7 + 0.3 * smoothstep(0., 5., below);                         // a soft shade under the surface
    c += vec3(0.5, 0.55, 0.6) * smoothstep(0.25, 0.0, below) * 0.25 * uLightI;   // the cut's edge catches the light
    // the magma chamber and its glow
    vec2 m = (p - vec2(${MAG.x.toFixed(1)}, ${MAG.y.toFixed(1)})) / vec2(${MAG.rx.toFixed(1)}, ${MAG.ry.toFixed(1)});
    float e = length(m * vec2(1., 1. + 0.15 * sin(p.x * 0.3)));
    float glowK = uGlow * uFront;
    c += vec3(1.0, 0.32, 0.06) * exp(-max(e - 1., 0.) * 3.2) * 0.45 * glowK;
    if (e < 1. && uFront > 0.5) {
      float lv = fbm(p * 0.18 + vec2(uTime * 0.05, -uTime * 0.03)) * 0.65 + vnoise(p * 0.7 - uTime * 0.2) * 0.35;
      vec3 lava = mix(vec3(0.45, 0.04, 0.0), vec3(3.2, 1.25, 0.25), smoothstep(0.38, 0.78, lv));
      lava = mix(lava, vec3(0.08, 0.03, 0.02), smoothstep(0.82, 1.0, e) * 0.85);
      c = mix(c, lava * uGlow, smoothstep(1.0, 0.94, e));
    }
    // cracks from the magma to the lake bed, with CO2 bubbling up them
    if (uFront > 0.5 && p.y < vTop - 0.2 && p.y > -53.) {
      for (int i = 0; i < 3; i++) {
        float k = float(i);
        float d = abs(p.x - crackX(p.y, k));
        float w = 0.28 + 0.2 * vnoise(vec2(p.y * 0.5, k));
        float cr = smoothstep(w, w * 0.3, d);
        float hot = smoothstep(-35., -55., p.y);
        c = mix(c, mix(vec3(0.04, 0.035, 0.035), vec3(2.2, 0.6, 0.1) * uGlow, hot * 0.8), cr);
        // bubbles: dots running up the crack
        float s = (p.y + uTime * 3.2 + k * 7.3) / 2.6;
        float fb = fract(s), idb = floor(s);
        float on = step(0.35, h21(vec2(idb, k)));
        float bd = length(vec2(p.x - crackX(p.y, k), (fb - 0.5) * 2.6));
        float bub = smoothstep(0.42, 0.22, bd) * on * uCrack;
        c = mix(c, vec3(0.6, 1.3, 1.6), bub * 0.9);
      }
    }
    gl_FragColor = vec4(c, 1.);
  }`;

const WATER_FRAG = `${NOISE}
  uniform float uTime, uFizz, uArrow, uStir, uRock, uCold, uRise, uBurst, uDay, uLightI, uPipe, uFlow, uRockT;
  varying vec2 vP; varying float vTop;
  float arrowAt(vec2 p){
    float xc = floor(p.x / 8. + 0.5) * 8.; if (abs(xc) > 17.) return 0.;
    float push = 0.6 * (0.5 + 0.5 * sin(uTime * 3.)) ;
    vec2 q = vec2(p.x - xc, p.y + 1.6 + push);
    float aa = 0.08;
    float shaft = smoothstep(0.45 + aa, 0.45, abs(q.x)) * smoothstep(-3.6 - aa, -3.6, q.y) * smoothstep(0. + aa, 0., q.y);
    float hy = clamp((q.y + 6.2) / 2.6, 0., 1.);
    float head = smoothstep(-6.2 - aa, -6.2, q.y) * smoothstep(-3.6 + aa, -3.6, q.y) * smoothstep(1.7 * hy + aa, 1.7 * hy, abs(q.x));
    return max(shaft, head);
  }
  float bubbleField(vec2 p, float speed, float sz, float dens, float seed){
    vec2 g = vec2(p.x, p.y - uTime * speed) * 1.25;
    vec2 id = floor(g), f = fract(g) - 0.5;
    float h = h21(id + seed);
    if (h > dens) return 0.;
    vec2 o = (vec2(h21(id + 3.1 + seed), h21(id + 7.7 + seed)) - 0.5) * 0.5;
    float r = sz * (0.6 + 0.6 * h21(id + 11.));
    float d = length(f - o);
    float ring = smoothstep(r, r - 0.05, d) * (0.3 + 0.7 * smoothstep(r - 0.14, r - 0.04, d));
    float hl = smoothstep(r * 0.35, 0., length(f - o - vec2(-r, r) * 0.35));
    return clamp(ring + hl * 0.8, 0., 1.);
  }
  void main(){
    vec2 p = vP;
    float y = p.y;
    float deep = smoothstep(-6.5, -9.5, y + 0.35 * sin(p.x * 0.35 + uTime * 0.7));
    vec3 up = mix(vec3(0.03, 0.12, 0.17), vec3(0.07, 0.26, 0.33), smoothstep(-8., 0., y));
    vec3 lo = mix(vec3(0.012, 0.04, 0.07), vec3(0.025, 0.07, 0.1), smoothstep(-26., -9., y));
    vec3 c = mix(up, lo, deep) * (1. + 0.7 * uDay) * uLightI;
    // light from the surface: soft shafts and a caustic shimmer
    float sh = vnoise(vec2(p.x * 0.25 + y * 0.08 + uTime * 0.1, 0.5));
    c += vec3(0.05, 0.14, 0.16) * smoothstep(-14., 0., y) * pow(sh, 3.) * (0.6 + 0.8 * uDay);
    c += vec3(0.05, 0.12, 0.13) * smoothstep(-4., 0., y) * pow(vnoise(vec2(p.x * 1.1 + uTime * 0.7, y * 1.5 - uTime * 0.4)), 4.) * 1.5;
    // the boundary between the two waters
    c += vec3(0.04, 0.16, 0.22) * exp(-pow((y + 8. + 0.35 * sin(p.x * 0.35 + uTime * 0.7)) / 0.35, 2.)) * 0.6 * uFizz;
    // the deep water swirls (the trigger), and the rockfall's churn by the west wall
    vec2 q = p;
    q.x += uStir * 1.8 * sin(y * 0.45 + uTime * 1.6);
    q.y += uStir * 1.4 * cos(p.x * 0.32 + uTime * 1.2);
    float rockZone = uRock * smoothstep(9., 2., abs(p.x + 18. + (y + 4.) * 0.15)) * smoothstep(-26. * clamp(uRockT, 0., 1.) - 2., -26. * clamp(uRockT, 0., 1.) + 2., y);
    q += rockZone * 2.2 * vec2(sin(y * 0.9 + uTime * 4.), cos(p.x * 0.8 - uTime * 3.));
    c += vec3(0.07, 0.12, 0.12) * rockZone * smoothstep(0.45, 0.75, fbm(q * 0.5 + uTime * 0.6));
    // cold rain water sinking in fingers
    for (int i = 0; i < 4; i++) {
      float k = float(i), xc = -15. + k * 10. + 1.5 * sin(k * 2.3);
      float len = uCold * (14. + 6. * h21(vec2(k, 4.)));
      float fx = abs(p.x - xc - 0.9 * sin(y * 0.6 + k)) - (1.6 - 0.6 * smoothstep(0., -len, y));
      float fing = smoothstep(0.6, -0.4, fx) * smoothstep(-len - 1.5, -len + 1.5, y);
      c = mix(c, vec3(0.16, 0.36, 0.55), fing * 0.45 * min(uCold * 2., 1.));
    }
    // the dissolved gas: fine cyan points in the deep water
    {
      vec2 g = q * 1.05 + vec2(0., uTime * 0.05);
      vec2 id = floor(g), f = fract(g) - 0.5;
      float h = h21(id);
      vec2 o = (vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5) * 0.6;
      float dens = uFizz * deep * 0.8 * (1. - 0.95 * uBurst);
      float d = length(f - o);
      float tw = 0.65 + 0.35 * sin(uTime * 2.5 + h * 60.);
      float dot1 = smoothstep(0.14, 0.04, d) * step(h, dens) * tw;
      c += vec3(0.25, 0.9, 1.1) * dot1 * 1.3;
      c += vec3(0.02, 0.07, 0.09) * uFizz * deep * (1. - uBurst);
    }
    // the gas coming out: a rising column of growing bubbles, then the whole lake
    {
      float x0 = 2.;
      float top = -26. + 31. * uRise;
      float w = 3.2 + 2.5 * uRise + 26. * uBurst + 1.2 * sin(y * 0.5 + uTime * 3.);
      float inCol = smoothstep(w + 1., w - 1., abs(p.x - x0)) * smoothstep(top + 1.5, top - 1.5, y) * step(0.01, uRise + uBurst);
      float grow = smoothstep(-26., 0., y);
      float b = bubbleField(p + vec2(0.3 * sin(y * 0.7 + uTime * 5.), 0.), 6. + 10. * uBurst, 0.1 + 0.3 * grow, 0.45 + 0.4 * uBurst, 0.);
      b += bubbleField(p * 1.7 + 3., 9. + 12. * uBurst, 0.08 + 0.2 * grow, 0.4 + 0.4 * uBurst, 5.) * 0.8;
      c = mix(c, c + vec3(0.18, 0.32, 0.36) * (0.5 + uBurst), inCol * (0.35 + 0.5 * uBurst));
      c += vec3(0.85, 1.05, 1.15) * b * inCol * 1.1;
    }
    // the weight of the lake: arrows pressing down on the deep water
    float ar = arrowAt(p) * uArrow;
    c = mix(c, vec3(0.92, 0.97, 1.0) * 1.15, ar * 0.9);
    // glass: a faint sheen across the cut, darker towards the bed
    c *= 0.75 + 0.25 * smoothstep(vTop, vTop + 4., y);
    c += vec3(0.02, 0.03, 0.04) * smoothstep(0.6, 1., vnoise(vec2(p.x * 0.05 - p.y * 0.05, 3.))) ;
    gl_FragColor = vec4(c, 1.);
  }`;

const LAKE_FRAG = `${NOISE}
  uniform float uTime, uDay, uRain, uSplash, uSplashT, uBurst, uLightI;
  uniform vec3 uSky, uHi; varying vec3 vW;
  void main(){
    vec2 xz = vW.xz;
    float e = 0.15;
    float h0 = fbm(xz * 0.35 + uTime * 0.15), hx = fbm((xz + vec2(e, 0.)) * 0.35 + uTime * 0.15), hz = fbm((xz + vec2(0., e)) * 0.35 + uTime * 0.15);
    vec3 N = normalize(vec3((h0 - hx) * 1.2, 1., (h0 - hz) * 1.2));
    // rain rings
    if (uRain > 0.) {
      vec2 g = xz * 0.5, id = floor(g), f = fract(g) - 0.5;
      float ph = fract(uTime * 1.3 + h21(id) * 7.);
      float r = length(f - (vec2(h21(id + 2.), h21(id + 5.)) - 0.5) * 0.5);
      float ring = smoothstep(0.05, 0., abs(r - ph * 0.45)) * (1. - ph) * uRain;
      N = normalize(N + vec3(ring * 0.6, 0., ring * 0.6));
    }
    vec3 V = normalize(cameraPosition - vW);
    float F = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.);
    vec3 body = mix(vec3(0.01, 0.03, 0.045), vec3(0.03, 0.12, 0.14), uDay) * uLightI;
    vec3 R = reflect(-V, N);
    vec3 env = mix(uSky * 0.6, uSky * 1.2, smoothstep(0., 0.6, R.y)) + uHi * pow(max(dot(R, normalize(vec3(-0.3, 0.5, -0.8))), 0.), 80.) * 2.;
    vec3 c = mix(body, env, F);
    // splash ring (rockfall) by the west shore, foam when the gas comes out
    float sr = length(xz - vec2(-21., -3.));
    float sp = uSplash * smoothstep(0.6, 0., abs(sr - uSplashT * 9.)) * (1. - clamp(uSplashT / 1.4, 0., 1.));
    float foam = uBurst * smoothstep(0.45, 0.7, fbm(xz * 0.6 + uTime * 0.8)) * smoothstep(20., 4., length(xz - vec2(2., -3.)));
    c = mix(c, vec3(0.8, 0.88, 0.92) * uLightI, clamp(sp + foam, 0., 1.) * 0.8);
    gl_FragColor = vec4(c, 1.);
  }`;

const PIPE_FRAG = `${NOISE}
  uniform float uTime, uFlow, uLightI; varying vec2 vUv2; varying vec3 vObj;
  void main(){
    // the inside of a cut-open pipe: steel walls, and the water in it streaming up with growing bubbles
    float a = vUv2.x;                    // 0..1 across the half shell
    float y = vObj.y;
    float wall = smoothstep(0.0, 0.12, a) * smoothstep(1.0, 0.88, a);
    vec3 steel = vec3(0.32, 0.34, 0.37) * (0.6 + 0.5 * sin(a * 3.14159)) * uLightI;
    vec3 c = mix(steel * 1.4, steel * 0.55 + vec3(0.02, 0.08, 0.1), wall);
    vec2 g = vec2(a * 3.0, (y - uTime * 14. * uFlow) * 0.9);
    vec2 id = floor(g), f = fract(g) - 0.5;
    float h = h21(id);
    float r = 0.18 + 0.22 * smoothstep(-26., 0., y);
    float d = length(f - (vec2(h21(id + 2.), h21(id + 9.)) - 0.5) * 0.4);
    float b = smoothstep(r, r - 0.08, d) * step(h, 0.75) * wall * uFlow;
    c = mix(c, vec3(0.85, 1.0, 1.08) * uLightI * 1.3, b * 0.9);
    gl_FragColor = vec4(c, 1.);
  }`;

const LIQ_FRAG = `${NOISE}
  uniform float uTime, uFizz, uShake, uLightI; varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 V = normalize(cameraPosition - vW);
    float facing = abs(dot(normalize(vN), V));
    vec3 c = vec3(0.04, 0.16, 0.13) * (0.6 + 0.6 * facing) * uLightI;
    float ang = atan(vObj.z, vObj.x);
    vec2 p = vec2(ang * 6.5, vObj.y);
    // the same cyan points as the lake's deep water (sealed: the gas stays dissolved)
    vec2 g = p * 1.05 + vec2(0., uTime * 0.05), id = floor(g), f = fract(g) - 0.5;
    float h = h21(id);
    float d = length(f - (vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5) * 0.6);
    c += vec3(0.25, 0.9, 1.1) * smoothstep(0.14, 0.04, d) * step(h, uFizz * 0.75 * (1. - uShake)) * (0.65 + 0.35 * sin(uTime * 2.5 + h * 60.)) * 1.3 * facing;
    // shaken: bubbles everywhere, racing up
    vec2 g2 = vec2(p.x, p.y - uTime * 22.) * 1.2, id2 = floor(g2), f2 = fract(g2) - 0.5;
    float r2 = 0.12 + 0.25 * h21(id2 + 4.);
    float b = smoothstep(r2, r2 - 0.06, length(f2 - (vec2(h21(id2 + 1.), h21(id2 + 6.)) - 0.5) * 0.5)) * step(h21(id2), 0.7);
    c = mix(c, vec3(0.85, 1.0, 1.05) * uLightI * 1.2, b * uShake * facing);
    gl_FragColor = vec4(c, 1.);
  }`;

const BACK_FRAG = `
  uniform vec3 uTop, uBot, uGlowC; varying vec3 vD;
  void main(){ vec3 d = normalize(vD);
    vec3 c = mix(uBot, uTop, smoothstep(-0.3, 0.6, d.y));
    c += uGlowC * exp(-pow(length(vec2(d.x, d.y - 0.05)) / 0.55, 2.)) * smoothstep(0., -1., d.z);
    gl_FragColor = vec4(c, 1.); }`;

// ------------------------------------------------------------------ geometry helpers
function faceGeo(us, yTop, yBot, toXYZ) {
  // a vertical face: columns at us[i], rows from yBot to yTop(u); vP = (u, y); aTop = top
  const NY = 56, pos = [], vp = [], top = [], idx = [];
  for (let i = 0; i < us.length; i++) {
    const t = yTop(us[i]), b = typeof yBot === 'function' ? yBot(us[i]) : yBot;
    for (let j = 0; j <= NY; j++) {
      const y = b + (t - b) * (j / NY);
      pos.push(...toXYZ(us[i], y)); vp.push(us[i], y); top.push(t);
    }
  }
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < NY; j++) {
    const a = i * (NY + 1) + j, b = a + NY + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(vp, 2));
  g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const FACE_VERT = 'attribute vec2 aP; attribute float aTop; varying vec2 vP; varying float vTop; void main(){ vP = aP; vTop = aTop; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n));

export function buildDiorama({ envMap } = {}) {
  const group = new THREE.Group();
  const U = {
    uTime: { value: 0 }, uGlow: { value: 1 }, uCrack: { value: 1 }, uFront: { value: 1 }, uLightI: { value: 1 }, uDay: { value: 0 },
    uFizz: { value: 0.3 }, uArrow: { value: 0 }, uStir: { value: 0 }, uRock: { value: 0 }, uRockT: { value: 0 }, uCold: { value: 0 },
    uRise: { value: 0 }, uBurst: { value: 0 }, uPipe: { value: 0 }, uFlow: { value: 0 }, uRain: { value: 0 }, uSplash: { value: 0 },
    uSplashT: { value: 0 }, uSky: { value: new THREE.Color('#1A2C4C') }, uHi: { value: new THREE.Color('#BFD4FF') }, uShake: { value: 0 },
  };
  const side = (front) => new THREE.ShaderMaterial({ uniforms: { ...U, uFront: { value: front } }, vertexShader: FACE_VERT, fragmentShader: ROCK_FRAG });
  const rockMat = side(1), sideMat = side(0);
  // tie the side material's shared uniforms to U (spread copies the objects by reference, uFront is its own)
  // ---- the cut face (rock), z = 0, facing +z
  const topCut = (x) => topAt(x, 0);
  const cut = new THREE.Mesh(faceGeo(range(X0, X1, 368), topCut, YB, (u, y) => [u, y, 0]), rockMat);
  group.add(cut);
  // ---- the water in the cut, just in front of the rock
  const water = new THREE.Mesh(faceGeo(range(-RL + 0.02, RL - 0.02, 192), () => 0, (x) => bed(Math.abs(x)), (u, y) => [u, y, 0.02]),
    new THREE.ShaderMaterial({ uniforms: U, vertexShader: FACE_VERT, fragmentShader: WATER_FRAG }));
  group.add(water);
  // ---- the other sides of the block
  group.add(new THREE.Mesh(faceGeo(range(0, ZB, 120), (z) => topAt(X0, z), YB, (u, y) => [X0, y, u]), sideMat));
  group.add(new THREE.Mesh(faceGeo(range(ZB, 0, 120), (z) => topAt(X1, z), YB, (u, y) => [X1, y, u]), sideMat));
  group.add(new THREE.Mesh(faceGeo(range(X1, X0, 200), (x) => topAt(x, ZB), YB, (u, y) => [u, y, ZB]), sideMat));
  // ---- the top: the north half of the crater
  {
    const nx = 230, nz = 130, pos = [], col = [], idx = [];
    const grass = new THREE.Color('#2E4A16'), grass2 = new THREE.Color('#4A6420'), rock = new THREE.Color('#5A5048'), mud = new THREE.Color('#2A2018');
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + (X1 - X0) * (i / nx), z = ZB * (1 - j / nz);
      const y = topAt(x, z);
      pos.push(x, y, z);
      const r = Math.sqrt(x * x + z * z);
      const sl = Math.abs(topAt(x + 0.5, z) - topAt(x - 0.5, z)) + Math.abs(topAt(x, z + 0.5) - topAt(x, z - 0.5));
      const c = grass.clone().lerp(grass2, fbm(x * 0.2, z * 0.2, 3));
      c.lerp(rock, sst(0.7, 1.3, sl) * 0.85);
      if (r < RL + 0.6) c.copy(mud);
      c.multiplyScalar(0.85 + 0.3 * fbm(x * 0.9 + 7, z * 0.9, 2));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + nx + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.receiveShadow = true; m.castShadow = true;
    group.add(m);
  }
  // ---- trees on the rim
  {
    const r = mulberry(5), geo = treeGeo(11);
    const n = 170, inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), n);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
    let k = 0;
    while (k < n) {
      const x = X0 + 1.5 + r() * (X1 - X0 - 3), z = ZB + 1.5 + r() * (-ZB - 3);
      const rr = Math.sqrt(x * x + z * z);
      if (rr < RL + 6.5 || z > -1.5) continue;
      if (fbm(x * 0.08 + 9, z * 0.08, 3) < 0.42) continue;
      const s = 2.2 + r() * 2.0;
      P.set(x, topAt(x, z) - 0.1, z); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28); S.set(s, s * (0.9 + r() * 0.3), s);
      inst.setMatrixAt(k, M.compose(P, Q, S));
      inst.setColorAt(k, new THREE.Color().setHSL(0.24 + r() * 0.06, 0.55, 0.13 + r() * 0.08));
      k++;
    }
    inst.castShadow = true; inst.receiveShadow = true;
    group.add(inst);
  }
  // ---- the lake surface (north half)
  {
    const NR = 40, NT = 120, pos = [], idx = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NT; j++) {
      const rr = (i / NR) * (RL + 1.2), a = Math.PI + (j / NT) * Math.PI;
      pos.push(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) {
      const a = i * (NT + 1) + j, b = a + NT + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: LAKE_FRAG, side: THREE.DoubleSide,
    }));
    group.add(m);
  }
  // ---- rocks for the rockfall (they tumble down the west inner wall)
  const rocks = [];
  {
    const r = mulberry(21);
    const mat = new THREE.MeshStandardMaterial({ color: '#8A8076', roughness: 0.85, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.DodecahedronGeometry(1.1 + r() * 1.4, 0);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.8 + r() * 0.4), p.getY(k) * (0.7 + r() * 0.4), p.getZ(k) * (0.8 + r() * 0.4));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.castShadow = true;
      m.userData = { z: -2.5 - r() * 7, delay: r() * 0.6, spin: 3 + r() * 5, x0: -29 - r() * 5 };
      rocks.push(m); group.add(m);
    }
  }
  // ---- rain
  const rain = (() => {
    const n = 2200, r = mulberry(8), pos = [], aa = [];
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 80, z = -40 + r() * 52, ph = r(); pos.push(x, 0, z, x, 1, z); aa.push(ph, ph); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(aa, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: 'uniform float uTime; attribute float aPh; varying float vA; void main(){ float y = 46. - fract(aPh + uTime * 1.6) * 50.; vec3 p = position; p.y = y + position.y * 2.6; p.x -= position.y * 0.5; vA = step(0., y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform float uRain; varying float vA; void main(){ if (vA < 0.5) discard; float a = 0.5 * uRain; gl_FragColor = vec4(vec3(0.7, 0.82, 1.0) * a, a); }',
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    m.frustumCulled = false; m.renderOrder = 7;
    group.add(m);
    return m;
  })();
  // ---- the eruption (the same column, small) and the degassing pipe, raft and jet
  const erupt = buildEruption({ nSpray: 1500, nGas: 140, seed: 9 });
  erupt.group.scale.setScalar(0.13); erupt.group.position.set(2, 0.05, -4);
  group.add(erupt.group);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1, 24, 1, true, Math.PI / 2, Math.PI), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv2; varying vec3 vObj; void main(){ vUv2 = uv; vec4 w = modelMatrix * vec4(position, 1.); vObj = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: PIPE_FRAG, side: THREE.DoubleSide,
  }));
  pipe.position.set(PIPE_X, 0, 1.0);
  group.add(pipe);
  const raft = buildRaft(); raft.scale.setScalar(0.26); raft.position.set(PIPE_X, 0, -0.6); group.add(raft);
  const jet = buildJet({ n: 900, H: 10, seed: 4 }); jet.group.position.set(PIPE_X, 0.9, -0.6); group.add(jet.group);
  // ---- the bottle
  const bottle = new THREE.Group();
  {
    const prof = [], H = BOTTLE.h;
    const R = 7.2;
    const pts = [[0, 0], [R - 0.8, 0], [R, 0.9], [R, 33], [R - 0.4, 37], [R * 0.62, 43], [2.5, 49], [2.25, 55], [2.6, 55.6], [2.6, 56.6], [2.2, 57]];
    for (const [x, y] of pts) prof.push(new THREE.Vector2(x, y));
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#9FD8B8'), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, envMap, envMapIntensity: 0.7,
      clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false,
    }));
    glass.renderOrder = 5;
    const lp = [[0, 0.6], [R - 0.9, 0.6], [R - 0.55, 1.3], [R - 0.55, 32.6], [R - 0.95, 36.6], [R * 0.62 - 0.6, 42.6], [2.0, 47.6], [0.001, 47.6]];
    const liq = new THREE.Mesh(new THREE.LatheGeometry(lp.map(([x, y]) => new THREE.Vector2(x, y)), 64), new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: 'varying vec3 vObj; varying vec3 vN; varying vec3 vW; void main(){ vObj = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: LIQ_FRAG,
    }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 2.4, 32), new THREE.MeshStandardMaterial({ color: '#C21F28', roughness: 0.35, metalness: 0.6 }));
    cap.position.y = 57.4; cap.castShadow = true;
    // the crimped skirt of the cap
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 1.0, 21), cap.material); skirt.position.y = -0.7; cap.add(skirt);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
    const x2 = cv.getContext('2d');
    x2.fillStyle = '#B3122A'; x2.fillRect(0, 0, 1024, 256);
    x2.strokeStyle = '#FFFFFF'; x2.lineWidth = 16;
    for (const off of [0, 512]) { x2.beginPath(); for (let k = 0; k <= 512; k += 8) { const yy = 128 + 50 * Math.sin(k / 512 * Math.PI * 2); k ? x2.lineTo(off + k, yy) : x2.moveTo(off + k, yy); } x2.stroke(); }
    x2.fillStyle = 'rgba(255,255,255,0.9)'; x2.fillRect(0, 18, 1024, 8); x2.fillRect(0, 230, 1024, 8);
    const ltex = new THREE.CanvasTexture(cv); ltex.colorSpace = THREE.SRGBColorSpace; ltex.anisotropy = 4;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R + 0.06, 11, 64, 1, true), new THREE.MeshStandardMaterial({ map: ltex, roughness: 0.45 }));
    label.position.y = 19;
    bottle.add(liq, label, glass, cap);
    bottle.userData = { cap, liq, glass };
    bottle.position.set(BOTTLE.x, YB, BOTTLE.z);
    group.add(bottle);
  }
  // foam out of the bottle when it is opened
  const foam = (() => {
    const n = 900, r = mulberry(17), a = [];
    for (let i = 0; i < n; i++) a.push(r() * 6.283, r(), 0.6 + r() * 0.5, r());
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n;
    const FU = { uAge: { value: -1 }, uLightI: U.uLightI };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: FU,
      vertexShader: `uniform float uAge; attribute vec4 aA; varying vec2 vUv; varying float vA;
        void main(){
          float t = uAge - aA.y * 0.9; vA = 0.;
          if (t < 0. || uAge < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float v = 34. * aA.z; float sp = 2.5 + aA.w * 7.;
          vec3 p = vec3(cos(aA.x) * sp * t, v * t - 0.5 * 30. * t * t, sin(aA.x) * sp * t);
          vec4 c = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          vec2 o = position.xy * (0.5 + aA.w * 1.0 + t * 0.8) * 2.4 / c.w;
          gl_Position = vec4(c.xy / c.w + o, c.z / c.w, 1.) * c.w;
          vUv = position.xy; vA = smoothstep(2.2, 0.8, t) * step(-12., p.y);
        }`,
      fragmentShader: `uniform float uLightI; varying vec2 vUv; varying float vA;
        void main(){ float a = smoothstep(1., 0.2, length(vUv)) * vA * 0.85; if (a < 0.003) discard; gl_FragColor = vec4(vec3(0.95, 0.98, 1.) * uLightI * a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    m.frustumCulled = false; m.renderOrder = 8;
    m.position.set(BOTTLE.x, YB + 57.5, BOTTLE.z);
    group.add(m);
    return { mesh: m, U: FU };
  })();
  // ---- the table and the dark studio
  const table = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: '#0C1119', roughness: 0.5, metalness: 0.15, envMap, envMapIntensity: 0.25 }));
  table.rotation.x = -Math.PI / 2; table.position.y = YB - 0.05; table.receiveShadow = true;
  group.add(table);
  const BU = { uTop: { value: new THREE.Color('#0B1626') }, uBot: { value: new THREE.Color('#020306') }, uGlowC: { value: new THREE.Color('#1A3050') } };
  const back = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), new THREE.ShaderMaterial({
    uniforms: BU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: BACK_FRAG,
  }));
  back.renderOrder = -5;
  group.add(back);

  // the rockfall: rocks slide and bounce down the inner west wall into the lake, a splash, then gone
  function rockfall(age) {
    for (const m of rocks) {
      const d = m.userData, a = age - d.delay;
      m.visible = a > -0.4 && a < 1.6;
      if (!m.visible) continue;
      const u = Math.min(Math.max(a, 0) / 0.9, 1);
      const x = d.x0 + (-21.5 - d.x0) * u;
      const z = d.z;
      const surf = topAt(x, z);
      const hop = Math.abs(Math.sin(u * Math.PI * 3)) * 1.2 * (1 - u);
      let y = Math.max(surf, 0) + 0.7 + hop;
      if (a > 0.9) y = 0.7 - (a - 0.9) * 6;
      m.position.set(x, y, z);
      m.rotation.set(a * d.spin, a * d.spin * 0.7, a * d.spin * 0.3);
    }
  }
  return { group, U, BU, rocks, rain, erupt, pipe, raft, jet, bottle, foam, rockfall };
}
