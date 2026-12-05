// scenes/3d/lib/sphere.js -- the giant sphere every shell is cut from, and the orange it turns into.
//
// layoutPatches(halves, R, toward) places every shell half on one sphere (greedy, no overlaps, the most visible
// side first): a rotation per half about the sphere's centre. buildSphere(R, layout) draws the sphere: a glowing
// glass lantern with a faint grid, every half's outline drawn on it as a line of light (uCut: how much of each
// outline is drawn), the holes left where a half has been lifted out (uOut), and the orange it becomes (uOrange):
// dimpled peel, white pith round the holes, the fruit inside.
import * as THREE from 'three';
import { NOISE } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function inside(p, pl, margin = 0) {
  return p.dot(pl.n1) > margin && p.dot(pl.n2) > margin && p.dot(pl.n3) - pl.d3 > margin && p.dot(pl.cen) > 0.2;
}

export function layoutPatches(halves, toward) {
  const N = 900, dirs = [];
  for (let i = 0; i < N; i++) {                      // Fibonacci directions, sorted: facing `toward` first
    const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    dirs.push(V3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const tw = toward.clone().normalize();
  const score = (d) => -d.dot(tw) + 0.25 * Math.abs(d.y - 0.15);
  dirs.sort((a, b) => score(a) - score(b));
  const order = halves.map((h, i) => i).sort((a, b) => halves[b].size - halves[a].size);
  const placed = [];
  const out = new Array(halves.length);
  for (const i of order) {
    const h = halves[i];
    let done = false;
    for (const d of dirs) {
      for (let k = 0; k < 10 && !done; k++) {
        const roll = k / 10 * Math.PI * 2 + (h.mirror ? 0.3 : 0);
        const q = new THREE.Quaternion().setFromUnitVectors(h.centroid, d);
        q.premultiply(new THREE.Quaternion().setFromAxisAngle(d, roll));
        const pl = { n1: h.planes.n1.clone().applyQuaternion(q), n2: h.planes.n2.clone().applyQuaternion(q),
          n3: h.planes.n3.clone().applyQuaternion(q), d3: h.planes.d3, cen: d.clone() };
        const S = h.samples.map((s) => s.clone().applyQuaternion(q));
        let ok = true;
        for (const o of placed) {
          if (o.cen.dot(d) < 0.2) continue;
          if (S.some((s) => inside(s, o.pl, -0.035)) || o.S.some((s) => inside(s, pl, -0.035))) { ok = false; break; }
        }
        if (ok) { placed.push({ pl, S, cen: d }); out[i] = { q, pl, dir: d.clone() }; done = true; }
      }
      if (done) break;
    }
    if (!done) throw new Error('no room on the sphere for ' + h.name);
  }
  return out;
}

export function buildSphere(R, layout) {
  const n = layout.length;
  const U = {
    uPA: { value: layout.map((l) => new THREE.Vector4(l.pl.n1.x, l.pl.n1.y, l.pl.n1.z, 0)) },
    uPB: { value: layout.map((l) => new THREE.Vector4(l.pl.n2.x, l.pl.n2.y, l.pl.n2.z, 0)) },
    uPC: { value: layout.map((l) => new THREE.Vector4(l.pl.n3.x, l.pl.n3.y, l.pl.n3.z, l.pl.d3)) },
    uPD: { value: layout.map((l) => new THREE.Vector4(l.dir.x, l.dir.y, l.dir.z, 0)) },
    uCut: { value: new Float32Array(n) }, uOut: { value: new Float32Array(n) },
    uGlow: { value: 1 }, uOrange: { value: 0 }, uOn: { value: 0 }, uTime: { value: 0 }, uLines: { value: 0 },
    uSunDir: { value: V3(0.5, 0.5, 0.5).normalize() }, uSunCol: { value: new THREE.Color('#FFD2A0') }, uAmb: { value: new THREE.Color('#40507A') },
    uDissolve: { value: 0 }, uFruit: { value: 0 },
  };
  const vs = `varying vec3 vN; varying vec3 vWP; varying vec3 vLP;
    void main(){ vLP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  const fs = `${NOISE}
    #define NP ${n}
    uniform vec4 uPA[NP], uPB[NP], uPC[NP], uPD[NP]; uniform float uCut[NP], uOut[NP];
    uniform float uGlow, uOrange, uOn, uTime, uLines, uDissolve; uniform vec3 uSunDir, uSunCol, uAmb;
    varying vec3 vN; varying vec3 vWP; varying vec3 vLP;
    void main(){
      vec3 p = normalize(vLP);
      float line = 0., hole = 0., rimD = 1.;
      for (int i = 0; i < NP; i++) {
        float hemi = dot(p, uPD[i].xyz);
        if (hemi < 0.25) continue;
        float a = dot(p, uPA[i].xyz), b = dot(p, uPB[i].xyz), c = dot(p, uPC[i].xyz) - uPC[i].w;
        float sd = min(a, min(b, c));
        // the outline is drawn round the patch (angle about its centre) as uCut goes 0 -> 1
        vec3 e1 = normalize(uPA[i].xyz - uPD[i].xyz * dot(uPA[i].xyz, uPD[i].xyz)); vec3 e2 = cross(uPD[i].xyz, e1);
        float ang = atan(dot(p, e2), dot(p, e1)) / 6.2831853 + 0.5;
        float drawn = step(ang, uCut[i]);
        float hd = (ang - uCut[i]) * 40.; float head = exp(-hd * hd) * step(0.001, uCut[i]) * step(uCut[i], 0.999);
        float w = 0.0032;
        float ln = exp(-(sd * sd) / (w * w)) * (drawn + head * 3.);
        line = max(line, ln * (1. + head * 2.));
        if (sd > 0. && uOut[i] > 0.5) { hole = 1.; rimD = min(rimD, sd); }
      }
      // dissolve (the orange goes away after the pieces leave)
      if (uDissolve > 0. && vnoise3(vLP * 9.) < uDissolve) discard;
      vec3 V = normalize(cameraPosition - vWP);
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
      float fr = pow(1. - abs(dot(N, V)), 2.5);
      // ---- the lantern: warm glass, brighter at the rim, a faint lat/long grid, slow shimmer
      vec2 ll = vec2(atan(p.z, p.x), asin(clamp(p.y, -1., 1.)));
      vec2 gg = ll / vec2(3.14159 / 18., 3.14159 / 18.);
      vec2 gf = abs(fract(gg) - 0.5); vec2 gw = fwidth(gg) + 1e-4;
      float grid = max(1. - smoothstep(0., gw.x * 1.5, 0.5 - gf.x), 1. - smoothstep(0., gw.y * 1.5, 0.5 - gf.y));
      float shimmer = 0.8 + 0.2 * vnoise3(p * 5. + vec3(0., uTime * 0.25, 0.));
      vec3 glowC = vec3(1.0, 0.62, 0.30);
      vec3 lantern = glowC * (0.18 + 1.6 * fr) * shimmer + vec3(1.0, 0.85, 0.65) * grid * 0.35 * uLines;
      float la = 0.35 + 0.6 * fr;
      if (!gl_FrontFacing) { lantern = glowC * (0.55 + 0.4 * shimmer); la = 0.5; }
      // ---- the orange: dimpled peel lit by the sun, the pith and fruit in the holes
      vec3 dimp = vec3(vnoise3(p * 220.), vnoise3(p * 220. + 17.), vnoise3(p * 220. + 31.)) - 0.5;
      vec3 No = normalize(N + dimp * 0.35);
      float dif = max(dot(No, uSunDir), 0.);
      float spec = pow(max(dot(reflect(-uSunDir, No), V), 0.), 40.) * 0.5;
      vec3 peelC = mix(vec3(0.95, 0.42, 0.04), vec3(1.0, 0.55, 0.1), vnoise3(p * 14.));
      vec3 orangeC = peelC * (uAmb * 0.6 + uSunCol * dif * 1.2) + uSunCol * spec;
      if (!gl_FrontFacing) orangeC = vec3(1.0, 0.78, 0.45) * 0.5;
      vec3 col = mix(lantern * uGlow, orangeC, uOrange);
      float alpha = mix(la, 1., uOrange);
      // the outline (glows), and the holes: in the lantern a bright opening; in the orange, white pith then fruit
      if (hole > 0.5) {
        if (gl_FrontFacing) discard;
      }
      col += vec3(1.0, 0.8, 0.5) * line * 4.0 * uOn * (1. - uOrange * 0.7);
      alpha = max(alpha, line * uOn);
      gl_FragColor = vec4(col, alpha * uOn);
    }`;
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, extensions: { derivatives: true } });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 100), m);
  mesh.renderOrder = 2;
  // the inner pith ring seen through a hole in the orange: a slightly smaller, opaque sphere (fruit), only for the orange
  const fruitM = new THREE.MeshStandardMaterial({ color: 0xF7A23A, roughness: 0.45, emissive: 0x6A2A00, emissiveIntensity: 0.4 });
  const fruit = new THREE.Mesh(new THREE.SphereGeometry(R * 0.96, 96, 64), fruitM);
  fruitM.onBeforeCompile = (sh) => {
    sh.uniforms.uFr = U.uOrange; sh.uniforms.uDis = U.uDissolve; sh.uniforms.uFruit = U.uFruit;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = normalize(position);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vFP; uniform float uFr, uDis, uFruit;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vnoise3(vFP * 9.) < max(uDis, 1. - uFruit)) discard;
        // segments of the fruit: wedges round the axis, juicy cells
        float a = atan(vFP.z, vFP.x) / 6.2831853 * 11.;
        float wedge = smoothstep(0.0, 0.06, abs(fract(a) - 0.5) - 0.0) ;
        float cells = vnoise3(vFP * 160.);
        diffuseColor.rgb = mix(vec3(1.0, 0.93, 0.80), vec3(0.98, 0.55, 0.12) * (0.85 + 0.3 * cells), smoothstep(0.02, 0.12, abs(fract(a) - 0.5)));`);
  };
  fruit.visible = false;
  return { mesh, fruit, U, layout };
}
