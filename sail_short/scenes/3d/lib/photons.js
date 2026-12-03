// scenes/3d/lib/photons.js -- the light the sail scatters, and the dust it flies through.
//   buildScatter(R, heightAt, n) -> { mesh, u, set({...}) }
//     Streaks of scattered light leaving the sail's lit (rear) face. Each is sent out in the SAIL's frame with a
//     cos^2 law over the rear hemisphere (the scattering law that reproduces the paper's 3/4 c crossover); the shader
//     turns each direction into the direction seen FROM EARTH with the aberration formula
//         cos th = (cos th' + beta) / (1 + beta cos th')
//     and colours it with its Doppler factor D = gamma (1 + beta cos th'). This is a direction diagram: the streaks
//     fly out from the sail along their Earth-frame directions (rear-pointing ones start across the face, sideways
//     ones at the rim, so none crosses the film).
//   buildDust(n, box) -> { mesh, set({t, speed, I, beamR}) }   specks streaming past (periodic over the video).
import * as THREE from 'three';
import { mulberry } from './common.js';
import { SPECTRUM } from './sky.js';

export const DISPLAY_WL = `
  float displayWl(float s){ float u = log(max(s, 1.0)) / log(2.6457513); return 458.0 + 232.0 * min(1.25, u); }
`;

export function buildScatter(R, heightAt, n = 1500, seed = 5, D = 60, period = 1.5) {
  const base = new THREE.PlaneGeometry(2, 1); base.translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.attributes.position = base.attributes.position;
  const rnd = mulberry(seed);
  const aDir = new Float32Array(n * 3), aOrg = new Float32Array(n * 3), aPh = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const mu = Math.cbrt(rnd());                 // power ~ cos^2 over the rear hemisphere
    const s = Math.sqrt(Math.max(0, 1 - mu * mu)), phi = rnd() * Math.PI * 2;
    aDir.set([s * Math.cos(phi), -mu, s * Math.sin(phi)], i * 3);
    const r = R * Math.min(0.99, 0.15 + 0.84 * Math.pow(s, 0.7) * (0.7 + 0.3 * rnd()));
    aOrg.set([r * Math.cos(phi), heightAt(r) - 0.015, r * Math.sin(phi)], i * 3);
    aPh.set([rnd(), 0.55 + 0.9 * rnd(), Math.max(1, Math.round(D / (period * (0.8 + 0.4 * rnd())))), rnd()], i * 4);
  }
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(aDir, 3));
  geo.setAttribute('aOrg', new THREE.InstancedBufferAttribute(aOrg, 3));
  geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 4));
  geo.instanceCount = n;
  const u = {
    uBeta: { value: 0 }, uT: { value: 0 }, uPeriod: { value: 1.6 }, uReach: { value: 7 }, uLen: { value: 0.9 }, uW: { value: 0.022 },
    uI: { value: 1 }, uStretch: { value: 1 }, uDensity: { value: 1 }, uFrozen: { value: 0 }, uHueShift: { value: 1 }, uD: { value: D },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `
      attribute vec3 aDir, aOrg; attribute vec4 aPh;
      uniform float uBeta, uT, uPeriod, uReach, uLen, uW, uStretch, uDensity, uHueShift, uD;
      varying float vX, vY, vA; varying vec3 vCol;
      ${SPECTRUM}
      ${DISPLAY_WL}
      void main(){
        float c0 = aDir.y;
        float cb = (c0 + uBeta) / (1.0 + uBeta * c0);
        float sb = sqrt(max(0.0, 1.0 - cb * cb));
        vec2 az = aDir.xz; float al = length(az); az = al > 1e-5 ? az / al : vec2(1.0, 0.0);
        vec3 dir = vec3(az.x * sb, cb, az.y * sb);
        float g = 1.0 / sqrt(1.0 - uBeta * uBeta);
        float D = g * (1.0 + uBeta * c0);
        float age = fract(uT * aPh.z / uD + aPh.x);
        float dist = age * uReach * (uD / (aPh.z * uPeriod));
        vec3 head = aOrg + dir * dist;
        float len = min(uLen * aPh.y, dist);
        vec3 P = head - dir * len * (1.0 - position.y);
        vec3 toCam = normalize(cameraPosition - P);
        vec3 side = cross(dir, toCam); float sl = length(side); side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
        P += side * position.x * uW * aPh.y;
        vX = position.x; vY = position.y;
        float show = step(aPh.w, uDensity);
        vA = show * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.55, 1.0, age)) * clamp(pow(D, 2.0), 0.15, 3.0);
        vCol = wl2rgb(mix(560.0, displayWl(uStretch / D), uHueShift));
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: `
      uniform float uI; varying float vX, vY, vA; varying vec3 vCol;
      void main(){
        float a = exp(-vX * vX * 5.0) * (0.15 + 0.85 * vY * vY) * vA;
        gl_FragColor = vec4(vCol * a * uI + vec3(1.0) * exp(-vX * vX * 18.0) * vY * vY * vY * vA * uI * 0.6, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh, u,
    set(o) {
      for (const [k, nm] of [['beta', 'uBeta'], ['t', 'uT'], ['I', 'uI'], ['stretch', 'uStretch'], ['density', 'uDensity'], ['reach', 'uReach'],
        ['len', 'uLen'], ['w', 'uW'], ['period', 'uPeriod'], ['hue', 'uHueShift']]) if (o[k] !== undefined) u[nm].value = o[k];
      mesh.visible = u.uI.value > 1e-4 && u.uDensity.value > 0;
    },
  };
}

export function buildDust(n = 700, box = [14, 36, 14], seed = 9) {
  const base = new THREE.PlaneGeometry(2, 1); base.translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.attributes.position = base.attributes.position;
  const rnd = mulberry(seed);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([(rnd() - 0.5) * box[0], rnd(), (rnd() - 0.5) * box[2], 0.4 + rnd()], i * 4);
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
  geo.instanceCount = n;
  const u = { uY: { value: 0 }, uH: { value: box[1] }, uLen: { value: 0.6 }, uI: { value: 1 }, uBeamR: { value: 2.3 }, uCol: { value: new THREE.Color(0.6, 0.65, 1) },
    uYc: { value: -6 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 aP; uniform float uY, uH, uLen, uYc, uBeamR; varying float vY, vX, vB;
      void main(){
        float y = uYc + (fract(aP.y - uY / uH) - 0.5) * uH;
        vec3 head = vec3(aP.x, y, aP.z), dir = vec3(0.0, -1.0, 0.0);
        vec3 P = head - dir * uLen * aP.w * (1.0 - position.y);
        vec3 toCam = normalize(cameraPosition - P);
        vec3 side = normalize(cross(dir, toCam) + 1e-5);
        P += side * position.x * 0.012 * aP.w;
        float rb = length(vec2(aP.x, aP.z));
        vB = (0.12 + 2.5 * smoothstep(uBeamR * 1.3, uBeamR * 0.8, rb)) * aP.w * smoothstep(uH * 0.5, uH * 0.3, abs(y - uYc));
        vX = position.x; vY = position.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: `uniform float uI; uniform vec3 uCol; varying float vY, vX, vB;
      void main(){ float a = exp(-vX * vX * 4.0) * sin(vY * 3.14159) * vB; gl_FragColor = vec4(uCol * a * uI, 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh, u,
    set({ y, len, I, col, yc, beamR }) {
      if (y !== undefined) u.uY.value = y; if (len !== undefined) u.uLen.value = len; if (I !== undefined) u.uI.value = I;
      if (col) u.uCol.value.copy(col); if (yc !== undefined) u.uYc.value = yc; if (beamR !== undefined) u.uBeamR.value = beamR;
      mesh.visible = u.uI.value > 1e-4;
    },
  };
}
