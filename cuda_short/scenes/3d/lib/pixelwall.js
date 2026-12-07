// scenes/3d/lib/pixelwall.js -- an LED wall that shows a video game, pixel by pixel. The game is drawn in the shader:
// a synthwave racer at dusk (a striped sun, neon mountains, a scrolling grid road, a car seen from behind with glowing
// tail lights). Each cell is a rounded LED with a bezel, so close up you see the pixels themselves.
//   buildWall({ w, h, nx }) -> { mesh, U (uniforms) }
//   U.uTime (scroll clock), U.uGame (brightness), U.uFlash (every pixel recomputes at once), U.uSplit (race mode:
//   left half painted by a CPU in scan order up to U.uCPU, right half by a GPU all at once, U.uGPU), U.uData (the
//   "maths disguised as a picture": a heat map), U.uScroll (road speed), U.uLED (bezel strength)
import * as THREE from 'three';
import { NOISE } from './common.js';

export const GAME_GLSL = `
  // synthwave racer, composed for any aspect; uv in [0,1]^2, asp = width / height; returns linear HDR colour
  float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
  // cycles of a motion at about perSec Hz, rounded to a whole number over the film (so the film loops)
  float cyc(float perSec, float T){ return floor(perSec * uDur + 0.5) * T / uDur; }
  vec3 game(vec2 uv, float T, float roadPhase, float asp){
    float hz = 0.42;
    vec2 p = vec2((uv.x - 0.5) * asp, uv.y);
    vec3 c;
    if (uv.y > hz) {
      float k = (uv.y - hz) / (1. - hz);
      c = mix(vec3(1.0, 0.30, 0.40), vec3(0.45, 0.07, 0.48), smoothstep(0.0, 0.35, k));
      c = mix(c, vec3(0.04, 0.02, 0.12), smoothstep(0.3, 0.95, k));
      vec2 sg = floor(uv * vec2(70., 120.)); float st = h21(sg);
      c += vec3(0.9, 0.85, 1.0) * step(0.975, st) * smoothstep(0.45, 0.8, k) * (0.7 + 0.5 * sin(6.2832 * cyc(0.48, T) + st * 40.));
      // the sun: a gradient disc with stripes cut into its lower half
      float R = 0.125;
      vec2 sp = p - vec2(0.0, hz + 0.15);
      float sr = length(sp);
      float sy = sp.y / R;
      float stripes = 1.;
      if (sy < 0.15) { float band = fract(sy * 6. - cyc(0.36, T)); float th = mix(0.06, 0.6, clamp(-sy, 0., 1.)); stripes = step(th, band); }
      vec3 sunc = mix(vec3(1.0, 0.16, 0.55), vec3(1.0, 0.88, 0.35), smoothstep(-0.9, 0.9, sy));
      float disc = smoothstep(R, R - 0.004, sr) * stripes;
      c = mix(c, sunc * 2.6, disc);
      c += vec3(1.0, 0.3, 0.55) * 0.45 * exp(-sr * 9.);
      // mountains, two layers, with neon rims
      float m1 = hz + 0.03 + 0.13 * pow(fbm(vec2(p.x * 4.0 + 3., 1.)), 1.5) * (0.4 + 1.6 * abs(p.x));
      float m2 = hz + 0.015 + 0.06 * fbm(vec2(p.x * 8.0 + 11., 4.)) * (0.5 + 1.5 * abs(p.x));
      if (uv.y < m1) { c = vec3(0.09, 0.02, 0.15); c += vec3(0.2, 0.9, 1.5) * smoothstep(0.006, 0.0, m1 - uv.y) * 1.3; }
      if (uv.y < m2) { c = vec3(0.04, 0.01, 0.08); c += vec3(1.7, 0.3, 1.3) * smoothstep(0.005, 0.0, m2 - uv.y) * 1.2; }
    } else {
      // the floor: a perspective grid that scrolls toward the viewer, a road down the middle
      float dy = max(hz - uv.y, 1e-3);
      float z = 0.08 / dy;
      float x = p.x * z * 3.2;
      float zz = z + roadPhase;
      float fade = exp(-z * 0.04);
      vec2 g = abs(fract(vec2(x * 0.9, zz * 0.6)) - 0.5);
      float w = 0.025 + 0.01 * z;
      float gx = 1. - smoothstep(0.0, w, 0.5 - g.x), gz = 1. - smoothstep(0.0, w * 0.9, 0.5 - g.y);
      c = vec3(0.03, 0.0, 0.07);
      c += vec3(1.0, 0.18, 1.2) * max(gx, gz) * fade * 1.7;
      float road = smoothstep(1.45, 1.4, abs(x));
      c = mix(c, vec3(0.02, 0.015, 0.045), road * 0.9);
      c += vec3(0.25, 1.2, 1.8) * smoothstep(0.08, 0.0, abs(abs(x) - 1.4)) * fade * 1.6;
      float dash = step(0.5, fract(zz * 0.5)) * smoothstep(0.07, 0.0, abs(x));
      c += vec3(1.8, 1.5, 0.6) * dash * fade;
      c += vec3(1.0, 0.3, 0.5) * 0.3 * exp(-dy * 16.);
    }
    // the car, from behind
    vec2 cp = (p - vec2(0.0, 0.2 + 0.003 * sin(6.2832 * cyc(1.43, T)))) / 0.62;
    float body = sdBox(cp, vec2(0.15, 0.04)) - 0.014;
    float cab = sdBox(cp - vec2(0.0, 0.064), vec2(0.088 - (cp.y - 0.05) * 0.7, 0.03)) - 0.01;
    float wl = sdBox(cp - vec2(-0.12, -0.058), vec2(0.03, 0.026));
    float wr = sdBox(cp - vec2(0.12, -0.058), vec2(0.03, 0.026));
    float car = min(min(body, cab), min(wl, wr));
    if (car < 0.0) {
      c = vec3(0.035, 0.03, 0.06);
      c = mix(c, vec3(0.16, 0.05, 0.26), smoothstep(0.0, -0.02, body) * step(cp.y, 0.035));
      c += vec3(0.4, 1.4, 2.0) * smoothstep(0.005, 0.0, abs(cab + 0.005)) * 1.3;
      c = mix(c, vec3(0.15, 0.45, 0.7) * 0.5, smoothstep(0.0, -0.012, cab) * step(0.05, cp.y));
      float tl = sdBox(cp - vec2(0.0, 0.014), vec2(0.13, 0.008));
      c = mix(c, vec3(3.4, 0.25, 0.4), smoothstep(0.003, -0.001, tl));
      c = mix(c, vec3(0.01), smoothstep(0.0, -0.004, min(wl, wr)));
    }
    c += vec3(2.0, 0.15, 0.3) * 0.22 * exp(-length((cp - vec2(0.0, 0.014)) * vec2(2.0, 8.)) * 8.);
    return c;
  }
`;

export function buildWall({ w = 24, h = 13.5, nx = 240, ny = null } = {}) {
  ny = ny || Math.round(nx * h / w);
  const U = {
    uTime: { value: 0 }, uGame: { value: 1 }, uFlash: { value: 0 }, uSplit: { value: 0 }, uCPU: { value: 0 }, uGPU: { value: 0 },
    uData: { value: 0 }, uRoad: { value: 0 }, uLED: { value: 1 }, uN: { value: new THREE.Vector2(nx, ny) }, uDim: { value: 0.02 },
    uFlashPos: { value: new THREE.Vector2(0.5, 0.5) }, uFlashR: { value: 0 }, uDur: { value: 60 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      uniform float uDur;
      uniform float uTime, uGame, uFlash, uSplit, uCPU, uGPU, uData, uRoad, uLED, uDim, uFlashR; uniform vec2 uN, uFlashPos;
      varying vec2 vUv;
      ${NOISE}
      ${GAME_GLSL}
      vec3 heat(float v){ return mix(mix(vec3(0.05, 0.1, 0.9), vec3(0.1, 1.0, 0.6), smoothstep(0., .5, v)), vec3(1.0, 0.85, 0.15), smoothstep(.5, 1., v)) * 1.6; }
      void main(){
        vec2 cell = floor(vUv * uN);
        vec2 cuv = (cell + 0.5) / uN;
        vec2 f = fract(vUv * uN) - 0.5;
        vec3 c = game(cuv, uTime, uRoad, uN.x / uN.y) * uGame;
        // the maths disguised as a picture: a smooth heat map of numbers
        if (uData > 0.) {
          float v = fbm(cuv * vec2(6., 3.4) + 2.3) * 1.15 - 0.1 + 0.15 * sin(cuv.x * 20.) * sin(cuv.y * 13.);
          c = mix(c, heat(clamp(v, 0., 1.)), uData);
        }
        float rnd = h21(cell * 1.37 + 4.1);
        if (uSplit > 0.5) {
          // top half: a CPU with 8 cores, each painting its own band pixel by pixel (rows, left to right);
          // bottom half: a GPU painting every pixel at once
          float half_ = floor(uN.y * 0.5);
          if (cell.y >= half_) {
            float bandH = (uN.y - half_) / 8.;
            float yy = uN.y - 1. - cell.y;                          // rows from the top
            float band = floor(yy / bandH);
            float idx = (yy - band * bandH) * uN.x + cell.x;
            float done = uCPU * bandH * uN.x;
            float on = step(idx, done);
            float head = smoothstep(2.5, 0., abs(idx - done)) * step(0.001, uCPU) * step(uCPU, 0.999);
            c = c * mix(0.075, 1., on) + vec3(2.2, 0.5, 1.2) * head * 2.5;     // undrawn pixels: a faint ghost of the frame
            c += vec3(0.5, 0.08, 0.25) * (1. - on) * step(bandH - 0.5, yy - band * bandH) * 0.5;
          } else {
            float d = length((cuv - vec2(0.5, 0.25)) * vec2(1., 0.6));
            float on = smoothstep(0., 0.04, uGPU * 1.25 - d * 0.25 - rnd * 0.06);
            c *= mix(0.075, 1., on);
            c += vec3(0.6, 2.0, 0.8) * (1. - smoothstep(0., 0.3, abs(uGPU - 0.5) * 2.)) * 0.3 * on;
          }
          if (abs(cell.y - (half_ - 0.5)) < 0.6) c = vec3(0.9, 0.95, 1.0) * 0.6;
        }
        // every pixel recomputes at once: a white flash, from a ring
        float ring = uFlashR > 0. ? smoothstep(0.09, 0.0, abs(length((cuv - uFlashPos) * vec2(uN.x / uN.y, 1.)) - uFlashR)) : 0.;
        c += vec3(0.8, 1.5, 1.2) * (uFlash + ring * 1.8) * (0.7 + 0.3 * rnd);
        c *= 0.92 + 0.16 * rnd;
        // the LED itself: a rounded square with a soft dome and a dark bezel
        float sq = max(abs(f.x), abs(f.y));
        float rr = length(max(abs(f) - 0.26, 0.));
        float led = smoothstep(0.42, 0.36, sq) * smoothstep(0.17, 0.12, rr);
        float dome = 1. - 0.35 * dot(f, f) * 4.;
        vec3 bez = vec3(uDim) * (0.6 + 0.4 * rnd);
        vec3 lit = c * dome;
        gl_FragColor = vec4(mix(c, mix(bez, lit, led), uLED), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.frustumCulled = false;
  return { mesh, U, mat };
}
