// scenes/3d/lib/mound.js -- the cathedral mound.
//
//   moundRadius(theta, y)  the mound's outline: a main spire with fused pinnacles and a flared footing, fluted and
//                          lumpy (JS; the mesh, the cut cap and the cut's outline all use it, so they meet exactly).
//   buildMound(P)          { mesh, material, cap, flow, blueprint, R, H, apex, set(t, opts) }
//     mesh        laterite with pellet-scale bumps that resolve down to the millimetre near the tip, rain streaks,
//                 dust on what faces up, and fresh wet mud at the top (where the hero termite works).
//     cap         the cut face of the mound and the ground (plane z = 0): the central chimney, the conduits under
//                 the skin, the cross-tunnels, a maze of fine galleries, and the nest underground with its chambers
//                 and fungus combs. Tunnels can glow (the "tiny tunnels" beat).
//     flow        air in the tunnels: points that run up the conduits and down the chimney by day, the other way at
//                 night, and stale air that leaves through the walls.
//     blueprint   a cyan line drawing of the mound that burns away ("without a single plan").
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, smooth } from './common.js';

const C = (h) => new THREE.Color(h);
export const H_MAIN = 6.0;

const SPIRES = [
  { d: 0.0, phi: 0.0, rb: 1.35, h: H_MAIN, tip: 0.13, p: 1.05 },
  { d: 0.9, phi: 0.75, rb: 0.75, h: 4.7, tip: 0.07, p: 1.1 },
  { d: 1.0, phi: 2.3, rb: 0.62, h: 3.5, tip: 0.07, p: 1.0 },
  { d: 0.82, phi: 3.7, rb: 0.8, h: 5.15, tip: 0.07, p: 1.15 },
  { d: 1.2, phi: 5.0, rb: 0.6, h: 3.0, tip: 0.06, p: 1.0 },
  { d: 1.45, phi: 1.5, rb: 0.5, h: 2.1, tip: 0.06, p: 0.95 },
  { d: 1.4, phi: 4.35, rb: 0.48, h: 2.5, tip: 0.06, p: 0.95 },
  { d: 0.75, phi: 5.75, rb: 0.5, h: 4.0, tip: 0.06, p: 1.1 },
  { d: 1.65, phi: 3.0, rb: 0.42, h: 1.5, tip: 0.06, p: 0.9 },
];

function spireR(sp, y) {
  if (y > sp.h) return -1;
  const yt = sp.h - sp.tip;
  if (y > yt) return Math.sqrt(Math.max(0, sp.tip * sp.tip - (y - yt) * (y - yt)));
  const u = Math.max(0, y) / yt;
  return sp.tip + (sp.rb - sp.tip) * Math.pow(1 - u, sp.p);
}
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

// a small JS 3D value noise
function h3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy),
    L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}
export function fbm3(x, y, z, o = 4) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vn3(x, y, z); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; z = z * 2.03 + 3.1; a *= 0.5; } return s; }

/** The mound's radius at angle theta (x = R cos, z = R sin) and height y (m). */
export function moundRadius(theta, y) {
  let R = Math.max(0, spireR(SPIRES[0], y));
  for (let k = 1; k < SPIRES.length; k++) {
    const sp = SPIRES[k], r = spireR(sp, y);
    if (r <= 0) continue;
    const dl = theta - sp.phi, a = sp.d * Math.cos(dl), b = sp.d * Math.sin(dl);
    if (r * r <= b * b) continue;
    const q = Math.sqrt(r * r - b * b), far = a + q, near = a - q;
    if (near < R + 0.12) R = smax(R, far, 0.22);
  }
  const sk = 2.75 * Math.exp(-Math.max(0, y) / 0.36) + (y < 0 ? -y * 1.5 : 0);
  R = y < 2.5 ? smax(R, sk, 0.4) : Math.max(R, sk);
  if (y >= H_MAIN) return 0;
  const amp = smooth(0.16, 0.6, R) * (1 - smooth(H_MAIN - 0.35, H_MAIN - 0.12, y));
  const cx = Math.cos(theta) * Math.max(R, 0.3), cz = Math.sin(theta) * Math.max(R, 0.3);
  const n1 = fbm3(cx * 0.9 + 7, y * 0.5, cz * 0.9 - 3, 4);
  const n2 = fbm3(cx * 3.1 + 1, y * 1.5, cz * 3.1 + 2, 3);
  const fl = vn3(cx * 7 + 3, y * 0.7, cz * 7 - 5) + 0.5 * vn3(cx * 15, y * 1.4 + 4, cz * 15);
  const kn = vn3(cx * 5.5 - 2, y * 5.5, cz * 5.5 + 9);
  R += amp * (0.34 * (n1 - 0.5) + 0.13 * (n2 - 0.5) + 0.05 * (fl - 0.75));
  return Math.max(0, R);
}

const NT = 288, NY = 340, Y0 = -0.5;
const yOf = (j) => j === 0 ? Y0 : (H_MAIN) * (1 - Math.pow(1 - (j - 1) / (NY - 1), 1.75));

export function buildMound(P, renderer) {
  // ---------------------------------------------------------------- the mesh
  const pos = new Float32Array((NY * NT + 1) * 3), idx = [];
  for (let j = 0; j < NY; j++) {
    const y = yOf(j);
    for (let k = 0; k < NT; k++) {
      const th = k / NT * Math.PI * 2, R = moundRadius(th, y);
      pos.set([R * Math.cos(th), y, R * Math.sin(th)], (j * NT + k) * 3);
    }
  }
  const apexI = NY * NT; pos.set([0, H_MAIN, 0], apexI * 3);
  for (let j = 0; j < NY - 1; j++) for (let k = 0; k < NT; k++) {
    const a = j * NT + k, b = j * NT + (k + 1) % NT, c = (j + 1) * NT + k, d = (j + 1) * NT + (k + 1) % NT;
    idx.push(a, c, b, b, c, d);
  }
  for (let k = 0; k < NT; k++) idx.push((NY - 1) * NT + k, apexI, (NY - 1) * NT + (k + 1) % NT);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const U = {
    uTip: { value: new THREE.Vector3(0, H_MAIN, 0) }, uWetTop: { value: 0.05 }, uDust: { value: 1 },
    uSoilA: { value: C('#A4532A') }, uSoilB: { value: C('#C98049') }, uSoilC: { value: C('#7E3E1E') }, uDustCol: { value: C('#D9A86F') },
    uWetCol: { value: C('#4E2814') },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${NOISE}
      ${BUMP}
      uniform vec3 uTip, uSoilA, uSoilB, uSoilC, uDustCol, uWetCol; uniform float uWetTop, uDust;
      varying vec3 vObj; varying vec3 vObjN;
      float gW(float lam, float fw){ return smoothstep(1.2 * fw, 4.0 * fw, lam); }
      // pellet relief on one projection plane: each cell a rounded lump of soil
      float pellets(vec2 q){ vec2 c = cell2(q + vec2(vnoise(q * 0.3), vnoise(q * 0.3 + 7.)) * 1.2); float d = c.x / (0.62 + 0.25 * c.y); return sqrt(max(0., 1. - d * d)) * (0.55 + 0.6 * c.y); }
      float pelId;
      float pellets2(vec2 q){ vec2 c = cell2(q + vec2(vnoise(q * 0.4), vnoise(q * 0.4 + 3.)) * 0.9); pelId = c.y; float d = c.x / (0.58 + 0.2 * c.y); return sqrt(max(0., 1. - d * d)); }
      float hgt; float cellId; float wet; float cav;
      void surface(vec3 p, vec3 n, float fw){
        vec3 an = abs(n); vec3 w = pow(an, vec3(4.)); w /= (w.x + w.y + w.z);
        float h = 0.;
        float lumps = 0.55 * (vnoise3(p * 3.1) - 0.5) + 0.35 * (vnoise3(p * 9.0 + 3.7) - 0.5);
        h += 0.012 * (vnoise3(p * 9.0 + 3.7) - 0.5) * gW(0.11, fw);
        h += 0.005 * (vnoise3(p * 31.0 + 1.3) - 0.5) * gW(0.03, fw);
        // vertical rain rills on the walls
        float rill = vnoise3(vec3(p.x * 22., p.y * 0.9, p.z * 22.));
        float rl = smoothstep(0.6, 0.92, rill) * (1. - an.y);
        h -= 0.006 * rl * gW(0.05, fw);
        // cracks in the dry crust (cells of a few centimetres)
        float crk = 0.;
        {
          float gc = gW(0.02, fw);
          if (gc > 0.01) {
            vec3 q = p * 18.;
            vec2 c1 = w.x > 0.33 ? cell2(q.yz) : (w.z > 0.33 ? cell2(q.xy) : cell2(q.xz));
            vec2 qq = (w.x > 0.33 ? q.yz : (w.z > 0.33 ? q.xy : q.xz)) * 1.0;
            vec2 c2 = cell2(qq + 0.37);
            float e = abs(c1.x - c2.x);
            crk = (1. - smoothstep(0.0, 0.05, e)) * gc * smoothstep(0.45, 0.7, vnoise3(p * 6.));
            h -= 0.002 * crk;
          }
        }
        // pellet scale (about 4 mm), triplanar, only where it can be seen
        float g = gW(0.004, fw);
        float pel = 0.;
        if (g > 0.01) {
          vec3 q = (p - uTip) * 260.;
          if (w.x > 0.05) pel += w.x * pellets(q.yz);
          if (w.y > 0.05) pel += w.y * pellets(q.xz);
          if (w.z > 0.05) pel += w.z * pellets(q.xy);
          h += 0.00045 * pel * g;
        }
        // single pellets (about a millimetre, what one worker carries), where the camera is close
        float g3 = gW(0.0011, fw);
        float pel2 = 0.;
        if (g3 > 0.01) {
          vec3 q = (p - uTip) * 900.;
          float id2 = 0.;
          if (w.x > 0.05) { pel2 += w.x * pellets2(q.yz); id2 += w.x * pelId; }
          if (w.y > 0.05) { pel2 += w.y * pellets2(q.xz); id2 += w.y * pelId; }
          if (w.z > 0.05) { pel2 += w.z * pellets2(q.xy); id2 += w.z * pelId; }
          h += 0.00016 * pel2 * g3;
          pel = mix(pel, 0.35 + 0.5 * id2 + 0.3 * pel2, g3);
        }
        // grains (well under a millimetre)
        float g2 = gW(0.0012, fw);
        if (g2 > 0.01) h += 0.00005 * (vnoise3((p - uTip) * 5200.) - 0.5) * g2;
        cav = 0.;
        hgt = h;
        cellId = pel * g + (1. - g) * 0.5;
        cav = max(crk * 0.8, rl * 0.35);
        if (g3 > 0.01) cav = max(cav, (1. - smoothstep(0.0, 0.45, pel2)) * 0.45 * g3);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fw = length(fwidth(vObj));
        surface(vObj, normalize(vObjN), fw);
        float n1 = vnoise3(vObj * 1.7), n2 = vnoise3(vObj * 6.3 + 2.);
        vec3 col = mix(uSoilA, uSoilB, smoothstep(0.3, 0.75, n1));
        col = mix(col, uSoilC, smoothstep(0.5, 0.9, vnoise3(vObj * 2.2 + 2.)) * 0.3);
        col = mix(col, uDustCol, smoothstep(0.35, 0.95, normalize(vObjN).y) * 0.55 * uDust);
        col *= 0.9 + 0.16 * cellId;
        // vertical stains from rain, and a paler dusty crust in patches
        float st = vnoise3(vec3(vObj.x * 9., vObj.y * 0.6, vObj.z * 9.));
        col *= 0.86 + 0.24 * st;
        col *= 0.9 + 0.25 * vnoise3(vObj * 31.);
        col *= 1. - 0.5 * cav;
        // fresh, wet mud at the very top of the spire, where the workers are building
        wet = smoothstep(uTip.y - uWetTop, uTip.y - uWetTop * 0.25, vObj.y) * (0.65 + 0.35 * vnoise3(vObj * 40.));
        col = mix(col, uWetCol, wet * 0.7);
        // the footing darkens where it meets the ground
        col *= 0.75 + 0.25 * smoothstep(-0.05, 0.5, vObj.y);
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.95, 0.55, wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, hgt, 1.0);');
  };
  mat.customProgramCacheKey = () => 'mound';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;

  // ---------------------------------------------------------------- the cut face (plane z = 0)
  // outline of the cut: right side x = R(0, y), left side x = -R(pi, y); a texture for the shader too
  const NS = 512;
  const prof = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) {
    const y = i / (NS - 1) * H_MAIN;
    prof[i * 4] = moundRadius(0, y); prof[i * 4 + 1] = moundRadius(Math.PI, y);
  }
  const profTex = new THREE.DataTexture(prof, NS, 1, THREE.RGBAFormat, THREE.FloatType);
  profTex.minFilter = profTex.magFilter = THREE.LinearFilter; profTex.needsUpdate = true;

  const capU = {
    uProf: { value: profTex }, uGlow: { value: 0 }, uGlowCol: { value: C('#FFB067') }, uNestGlow: { value: 0 },
    uSoilA: U.uSoilA, uSoilB: U.uSoilB, uSoilC: U.uSoilC, uTime: { value: 0 },
  };
  const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide });
  capMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, capU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${NOISE}
      ${BUMP}
      uniform sampler2D uProf; uniform float uGlow, uNestGlow, uTime; uniform vec3 uGlowCol, uSoilA, uSoilB, uSoilC;
      varying vec3 vW;
      float hole; float hgt2; float tunnelMask; float comb; float inMound;
      vec2 prof(float y){ return texture2D(uProf, vec2(clamp(y / ${H_MAIN.toFixed(1)}, 0., 1.) * (${NS - 1}.0 / ${NS}.0) + 0.5 / ${NS}.0, 0.5)).rg; }
      float chan(float d, float w, float aa){ return 1. - smoothstep(w - aa, w + aa, d); }
      void section(vec2 p, float aa){
        hole = 0.; comb = 0.;
        vec2 pr = prof(max(p.y, 0.));
        float inside = p.y > -0.02 ? step(-pr.y, p.x) * step(p.x, pr.x) : 0.;
        inMound = inside;
        float sR = pr.x - p.x, sL = p.x + pr.y;                    // depth under the skin, right / left
        float skin = min(sR, sL);
        // central chimney (wavy, narrowing upwards)
        float cy = clamp(p.y, 0., 4.9);
        float cx = 0.07 * sin(p.y * 1.9) + 0.03 * sin(p.y * 5.3);
        float cw = 0.2 * pow(max(0., 1. - cy / 5.1), 0.55) + 0.03;
        float chim = chan(abs(p.x - cx), cw, aa) * smoothstep(-0.9, -0.6, p.y) * (1. - smoothstep(4.75, 4.95, p.y));
        // conduits under the skin
        float cond = chan(abs(skin - 0.2 - 0.03 * sin(p.y * 7.)), 0.045 + 0.01 * sin(p.y * 3.), aa) * smoothstep(0.05, 0.25, p.y) * (1. - smoothstep(4.9, 5.4, p.y)) * inside;
        // cross tunnels from the chimney to the conduits
        float cross = 0.;
        for (int i = 0; i < 6; i++) {
          float yy = 0.45 + float(i) * 0.78 + 0.08 * sin(float(i) * 3.1);
          float wy = yy + 0.12 * sin(p.x * 3.3 + float(i)) + 0.18 * (abs(p.x) / 1.5);
          cross = max(cross, chan(abs(p.y - wy), 0.028, aa) * step(abs(p.x - cx), max(0., min(pr.x, pr.y)) - 0.15));
        }
        cross *= inside;
        // fine galleries: a maze from ridged noise
        float m1 = abs(vnoise(p * 7.) - 0.5), m2 = abs(vnoise(p * 15. + 3.) - 0.5);
        float maze = max(chan(m1, 0.022, aa * 2.), chan(m2, 0.016, aa * 3.) * 0.85) * inside * step(0.09, skin);
        float tun = max(max(chim, cond), max(cross, maze));
        // the nest underground: an ellipse of chambers
        vec2 q = (p - vec2(0., -0.95)) / vec2(1.55, 0.78);
        float nest = 1. - smoothstep(0.92, 1.0, length(q));
        vec2 cc = cell2(p * vec2(4.2, 5.2));
        float cellWall = smoothstep(0.32, 0.4, cc.x);
        float chamber = nest * cellWall;
        comb = chamber * step(0.45, cc.y);
        hole = max(tun, chamber * (1. - comb * 0.8));
        tunnelMask = max(tun, chamber);
        hgt2 = -hole * 0.6 + 0.08 * vnoise(p * 60.) + comb * 0.3 * vnoise(p * 90.);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float aa = length(fwidth(vW.xy)) * 1.2;
        section(vW.xy, aa);
        float n1 = vnoise(vW.xy * 2.3), n2 = vnoise(vW.xy * 9.);
        vec3 col;
        if (vW.y > 0.0 && inMound > 0.5) {
          col = mix(uSoilA, uSoilB, smoothstep(0.3, 0.8, n1)) * (0.85 + 0.25 * n2);
        } else {
          // soil layers: dark topsoil, red laterite, pale calcrete nodules deeper down
          float d = -vW.y + 0.15 * (n1 - 0.5);
          col = mix(vec3(0.33, 0.2, 0.12), uSoilA * 0.92, smoothstep(0.1, 0.5, d));
          col = mix(col, vec3(0.78, 0.6, 0.42), smoothstep(0.55, 0.8, vnoise(vW.xy * 5.)) * smoothstep(1.8, 2.6, d) * 0.7);
          col *= 0.85 + 0.25 * n2;
        }
        col = mix(col, vec3(0.06, 0.035, 0.02), hole * 0.88);
        col = mix(col, vec3(0.7, 0.58, 0.4) * (0.8 + 0.4 * vnoise(vW.xy * 70.)), comb * 0.9);
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, hgt2 * 0.02, 1.0);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float edge = tunnelMask * (0.55 + 0.45 * sin(vW.y * 6. - uTime * 3.)) ;
          totalEmissiveRadiance += uGlowCol * edge * uGlow * 0.9 * (1. - comb);
          totalEmissiveRadiance += vec3(1.0, 0.85, 0.6) * comb * uNestGlow * 0.8; }`);
  };
  capMat.customProgramCacheKey = () => 'moundcap';

  return { mesh, mat, U, geo, profTex, capMat, capU, apex: new THREE.Vector3(0, H_MAIN, 0) };
}

/** The cut-face geometry for a ground line g(x) (terrain height along z = 0), from x0 to x1, down to depth. */
export function capGeometry(groundY, x0 = -30, x1 = 30, depth = -4.5) {
  const pts = [];
  pts.push(new THREE.Vector2(x0, depth), new THREE.Vector2(x1, depth));
  const N = 160;
  const rB = moundRadius(0, 0.02), lB = moundRadius(Math.PI, 0.02);
  for (let i = 0; i <= N; i++) { const x = x1 + (rB - x1) * i / N; pts.push(new THREE.Vector2(x, groundY(x))); }
  const M = 220;
  for (let i = 0; i <= M; i++) { const y = 0.02 + (H_MAIN - 0.02) * (1 - Math.pow(1 - i / M, 1.6)); pts.push(new THREE.Vector2(moundRadius(0, y), y)); }
  for (let i = M; i >= 0; i--) { const y = 0.02 + (H_MAIN - 0.02) * (1 - Math.pow(1 - i / M, 1.6)); pts.push(new THREE.Vector2(-moundRadius(Math.PI, y), y)); }
  for (let i = 0; i <= N; i++) { const x = -lB + (x0 + lB) * i / N; pts.push(new THREE.Vector2(x, groundY(x))); }
  const shape = new THREE.Shape(pts);
  const g = new THREE.ShapeGeometry(shape, 1);
  return g;
}

/** Air in the tunnels: two loops (right and left halves). flow.set(s, mode) */
export function buildFlow(n = 900) {
  // a loop in the right half: up the conduit, over the top to the chimney, down the chimney, back out at the bottom
  const right = [];
  const cond = (y) => moundRadius(0, y) - 0.2;
  for (let i = 0; i <= 40; i++) { const y = 0.3 + 4.9 * i / 40; right.push([cond(y), y]); }
  right.push([0.35, 5.15], [0.1, 4.85]);
  for (let i = 0; i <= 30; i++) { const y = 4.75 - 5.2 * i / 30; right.push([0.07 * Math.sin(y * 1.9) + 0.03 * Math.sin(y * 5.3), y]); }
  right.push([0.5, -0.65], [1.1, -0.35], [cond(0.3), 0.3]);
  const lens = [0]; for (let i = 1; i < right.length; i++) lens.push(lens[i - 1] + Math.hypot(right[i][0] - right[i - 1][0], right[i][1] - right[i - 1][1]));
  const total = lens[lens.length - 1];
  const at = (s) => {
    const d = ((s % 1) + 1) % 1 * total;
    let i = 1; while (i < lens.length - 1 && lens[i] < d) i++;
    const u = (d - lens[i - 1]) / (lens[i] - lens[i - 1]);
    return [right[i - 1][0] + (right[i][0] - right[i - 1][0]) * u, right[i - 1][1] + (right[i][1] - right[i - 1][1]) * u];
  };
  const rnd = mulberry(77);
  const seeds = Array.from({ length: n }, () => ({ s: rnd(), side: rnd() < 0.5 ? 1 : -1, jx: (rnd() - 0.5) * 0.05, jy: (rnd() - 0.5) * 0.05, sz: 0.5 + rnd(), stale: rnd() }));
  const geo = new THREE.BufferGeometry();
  const P = new Float32Array(n * 3), A = new Float32Array(n * 2);
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(A, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 20);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: C('#FFA458') }, uCol2: { value: C('#D2A6FF') }, uOp: { value: 0 }, uPx: { value: 44 } },
    vertexShader: `attribute vec2 aInfo; varying float vK; varying float vS; uniform float uPx;
      void main(){ vK = aInfo.y; vS = aInfo.x; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * aInfo.x / -mv.z; }`,
    fragmentShader: `uniform vec3 uCol, uCol2; uniform float uOp; varying float vK; varying float vS;
      void main(){ vec2 d = gl_PointCoord - .5; float r = length(d); float a = smoothstep(0.5, 0.0, r);
        vec3 c = mix(uCol, uCol2, vK); gl_FragColor = vec4(c * (2.2 + 3. * smoothstep(0.25, 0., r)) * a * uOp, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points, mat,
    /** s: how far the air has moved round the loop (in loops); stale: 0..1 how much stale air is leaving */
    set(s, stale = 0, z = 0.03) {
      for (let i = 0; i < n; i++) {
        const sd = seeds[i];
        let [x, y] = at(sd.s + s);
        x = x * sd.side + sd.jx; y += sd.jy;
        let k = 0;
        if (stale > 0 && sd.stale < 0.35) {
          // stale air: drifts out through the wall from the conduit, then away
          const ph = ((sd.s * 7.3 + s * 3.0) % 1 + 1) % 1;
          const yy = 0.6 + sd.s * 4.2, xr = moundRadius(sd.side > 0 ? 0 : Math.PI, yy) - 0.2;
          x = sd.side * (xr + ph * 1.4) + sd.jx; y = yy + ph * 0.6 + sd.jy;
          k = 1;
          A[i * 2] = sd.sz * stale * (1 - ph * 0.6) * 2.6;
        } else A[i * 2] = sd.sz;
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
        A[i * 2 + 1] = k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aInfo.needsUpdate = true;
    },
  };
}

/** A blueprint of the mound: cyan rings and meridians that burn away from the top down. */
export function buildBlueprint() {
  const pos = [], rnd = [];
  const r = mulberry(5);
  const ring = (y, s = 1.004) => { const N = 120; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, b = (k + 1) / N * Math.PI * 2; const ra = moundRadius(a, y) * s, rb = moundRadius(b, y) * s; pos.push(ra * Math.cos(a), y, ra * Math.sin(a), rb * Math.cos(b), y, rb * Math.sin(b)); const q = r(); rnd.push(q, q); } };
  for (let j = 0; j < 26; j++) ring(0.05 + j * 0.23);
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * Math.PI * 2;
    for (let j = 0; j < 60; j++) { const y0 = j / 60 * H_MAIN, y1 = (j + 1) / 60 * H_MAIN; const r0 = moundRadius(a, y0) * 1.004, r1 = moundRadius(a, y1) * 1.004; if (r0 < 0.01 && r1 < 0.01) continue; pos.push(r0 * Math.cos(a), y0, r0 * Math.sin(a), r1 * Math.cos(a), y1, r1 * Math.sin(a)); const q = r(); rnd.push(q, q); }
  }
  // ground grid
  for (let i = -8; i <= 8; i++) { pos.push(i * 0.5, 0.01, -4, i * 0.5, 0.01, 4, -4, 0.01, i * 0.5, 4, 0.01, i * 0.5); const q = r(); rnd.push(q, q, q, q); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0 }, uBurn: { value: 0 }, uCol: { value: C('#2FB8FF') } },
    vertexShader: 'attribute float aR; varying float vR; varying float vY; void main(){ vR = aR; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOp, uBurn; uniform vec3 uCol; varying float vR; varying float vY;
      void main(){ float k = uBurn * 1.6 - (1. - vY / 6.) * 0.6 - vR * 0.3; if (k > 0.5) discard;
        float ember = smoothstep(0.25, 0.5, k); vec3 c = mix(uCol, vec3(1.0, 0.45, 0.2), ember) * (0.9 + 4. * ember);
        gl_FragColor = vec4(c * uOp, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  return { lines, mat };
}
