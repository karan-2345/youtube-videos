// scenes/3d/lib/beam.js -- light you can see: a laser column, a soft glow sprite, and the colour of stretched light.
//   buildBeam() -> { mesh, u, set({a, b, w, wl, I, lambda, phase, waves, fade, halo}) }   (a camera-facing ribbon)
//   glowSprite(color) -> { mesh, set(pos, size, color, I) }
//   displayWl(stretch) -> the wavelength (nm) a beam is drawn in when its real wavelength is `stretch` times the
//   laser's: violet-blue at 1x, green, amber, deep red at 2.65x (75% of light speed). The real laser is infrared,
//   so the colours are a stand-in, labelled on screen.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { SPECTRUM } from './sky.js';

export const WL0 = 458, WL75 = 690, STRETCH75 = Math.sqrt(1.75 / 0.25);
export function displayWl(stretch) {
  const u = Math.log(Math.max(stretch, 1)) / Math.log(STRETCH75);
  return WL0 + (WL75 - WL0) * Math.min(1.25, u);
}
export const stretchOf = (beta) => Math.sqrt((1 + beta) / (1 - beta));

// JS twin of wl2rgb (for the overlay colours and lights)
function lobe(w, m, s1, s2) { const s = w < m ? s1 : s2; const d = (w - m) / s; return Math.exp(-0.5 * d * d); }
export function wlColor(wIn) {
  const w = Math.min(700, Math.max(400, wIn));
  const X = 1.056 * lobe(w, 599.8, 37.9, 31.0) + 0.362 * lobe(w, 442.0, 16.0, 26.7) - 0.065 * lobe(w, 501.1, 20.4, 26.2);
  const Y = 0.821 * lobe(w, 568.8, 46.9, 40.5) + 0.286 * lobe(w, 530.9, 16.3, 31.1);
  const Z = 1.217 * lobe(w, 437.0, 11.8, 36.0) + 0.681 * lobe(w, 459.0, 26.0, 13.8);
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, b = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
  r = Math.max(r, 0); g = Math.max(g, 0); b = Math.max(b, 0);
  const m = Math.max(r, g, b, 1e-4);
  const sm = (a, b2, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b2 - a))); return u * u * (3 - 2 * u); };
  const vis = sm(375, 430, wIn) * (0.22 + 0.78 * sm(760, 640, wIn));
  const f = (c) => (c / m * 0.97 + 0.03) * vis;
  return new THREE.Color(f(r), f(g), f(b));
}

export function buildBeam({ segs = 400 } = {}) {
  const geo = new THREE.PlaneGeometry(2, 1, 1, segs);
  geo.translate(0, 0.5, 0);
  const u = {
    uA: { value: new THREE.Vector3(0, -1000, 0) }, uB: { value: new THREE.Vector3() }, uW: { value: 1 }, uHalo: { value: 3.2 },
    uWl: { value: 440 }, uI: { value: 1 }, uLambda: { value: 1.2 }, uPhase: { value: 0 }, uWaves: { value: 0.7 },
    uFade: { value: 400 }, uT: { value: 0 }, uWhite: { value: 0.5 }, uFlare: { value: 1 }, uSoft: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `
      uniform vec3 uA, uB; uniform float uW, uHalo;
      varying float vX, vS, vL; varying vec3 vP;
      void main(){
        vec3 ax = uB - uA; float L = length(ax); vec3 d = ax / L;
        vec3 P = uA + ax * position.y;
        vec3 toCam = normalize(cameraPosition - P);
        vec3 side = cross(d, toCam); float sl = length(side);
        side = sl > 1e-4 ? side / sl : vec3(1., 0., 0.);
        // how side-on we see the beam: end-on views widen the ribbon a little (the column's cross-section)
        P += side * position.x * uW * uHalo;
        vX = position.x * uHalo; vS = (1.0 - position.y) * L; vL = L; vP = P;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: `
      uniform float uWl, uI, uLambda, uPhase, uWaves, uFade, uT, uWhite, uFlare, uHalo, uSoft;
      varying float vX, vS, vL; varying vec3 vP;
      ${NOISE}
      ${SPECTRUM}
      void main(){
        float x = abs(vX);
        float core = sqrt(max(0., 1. - x * x));
        float rim = smoothstep(1.05, 0.7, x);
        float halo = exp(-x * x * 0.9) * 0.10 + exp(-x * 1.8) * 0.04;
        halo *= smoothstep(uHalo, uHalo * 0.6, x);
        float w = 0.5 + 0.5 * cos(6.2831853 * vS / uLambda - uPhase);
        float wave = mix(1.0, 0.35 + 1.25 * w * w * w, uWaves);
        // fine shimmer: dust motes glinting in the beam
        vec2 mc = vec2(vS * 3.0 + uT * 0.7, vX * 3.0);
        vec2 mf = fract(mc) - 0.5;
        float mote = pow(h21(floor(mc)), 30.0) * exp(-dot(mf, mf) * 60.0) * core * 4.0;
        float far = exp(-vS / uFade);
        float flare = exp(-vS * 0.9) * uFlare;
        vec3 col = wl2rgb(uWl);
        float I = (core * rim * wave * 0.9 + halo * (0.6 + 0.4 * wave) + mote) * far + flare * (core * 1.5 + halo * 3.0);
        vec3 c = col * I + vec3(1.0) * pow(core, 10.0) * uWhite * wave * far;
        gl_FragColor = vec4(c * uI, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh, u,
    set(o) {
      if (o.a) u.uA.value.copy(o.a);
      if (o.b) u.uB.value.copy(o.b);
      for (const [k, n] of [['w', 'uW'], ['wl', 'uWl'], ['I', 'uI'], ['lambda', 'uLambda'], ['phase', 'uPhase'], ['waves', 'uWaves'],
        ['fade', 'uFade'], ['t', 'uT'], ['white', 'uWhite'], ['flare', 'uFlare'], ['halo', 'uHalo']]) if (o[k] !== undefined) u[n].value = o[k];
      mesh.visible = (o.I ?? u.uI.value) > 1e-4;
    },
  };
}

export function glowSprite() {
  const u = { uCol: { value: new THREE.Color(1, 1, 1) }, uI: { value: 1 }, uSharp: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0;
      vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
      mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uI, uSharp; varying vec2 vUv;
      void main(){ float r2 = dot(vUv, vUv); float g = exp(-r2 * 6.0 * uSharp) * 1.4 + exp(-r2 * 1.8) * 0.35 + exp(-r2 * 26.0 * uSharp) * 3.0;
        g *= smoothstep(1.0, 0.8, r2);
        gl_FragColor = vec4(uCol * g * uI, 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  return {
    mesh, u,
    set(pos, size, color, I) { mesh.position.copy(pos); mesh.scale.set(size, size, 1); if (color) u.uCol.value.copy(color); u.uI.value = I; mesh.visible = I > 1e-4; },
  };
}
