// scenes/3d/lib/snow.js -- the plateau: a radial snow field (dense near the station, out to the horizon) with
// sastrugi (wind-carved ridges), drifts against whatever stands on it, grain, blue-white colour variation and glitter
// (view-dependent sparkle of the ice grains); and two clouds of drifting ice crystals ("diamond dust") that wrap round
// the camera, sparkle as they turn and are lit only near the lights (lamps, the torch beam).
import * as THREE from 'three';
import { patch, fbm, vnoise } from './common.js';

const WIND = new THREE.Vector2(1, 0.35).normalize();     // the prevailing wind (sastrugi run along it)

/** Height of the snow (metres) at x, z. `drifts`: [{x, z, r, h, sx, sz}] bumps against buildings. */
export function makeHeight(drifts = []) {
  return (x, z) => {
    const u = x * WIND.x + z * WIND.y, v = -x * WIND.y + z * WIND.x;
    let h = 0.9 * (fbm(x * 0.004 + 3, z * 0.004 + 9, 3) - 0.5) + 0.25 * (fbm(x * 0.03, z * 0.03, 3) - 0.5);
    // sastrugi: ridges stretched along the wind
    const s = fbm(u * 0.09, v * 0.6 + 4, 3);
    h += 0.22 * Math.pow(Math.max(0, s - 0.45), 1.3) * 2;
    for (const d of drifts) {
      const dx = (x - d.x) / (d.sx || d.r), dz = (z - d.z) / (d.sz || d.r);
      const q = dx * dx + dz * dz;
      if (q < 4) h += d.h * Math.exp(-q * 1.6);
    }
    return h;
  };
}

export function buildSnow({ height, Rmax = 5000 }) {
  // concentric rings: 6 cm spacing near the middle, metres far away
  const rings = [], segs = 360;
  let r = 0.06;
  while (r < Rmax) { rings.push(r); r *= r < 12 ? 1.035 : 1.05; }
  const nV = 1 + rings.length * segs;
  const pos = new Float32Array(nV * 3);
  pos[1] = height(0, 0);
  for (let i = 0; i < rings.length; i++) for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2 + i * 0.013, x = Math.cos(a) * rings[i], z = Math.sin(a) * rings[i];
    const k = 1 + i * segs + j;
    pos[k * 3] = x; pos[k * 3 + 1] = height(x, z) * Math.min(1, 1.6 - rings[i] / 3500); pos[k * 3 + 2] = z;
  }
  const idx = [];
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < segs; j++) {
    const a = 1 + i * segs + j, b = 1 + i * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const U = { uGlit: { value: 1 }, uWarm: { value: 0 }, uWarmC: { value: new THREE.Vector3(0, 0, 0) }, uT: { value: 0 } };
  const mat = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#EEF3FA'), roughness: 0.82, metalness: 0 }), {
    uniforms: U,
    vHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vWp; uniform float uGlit, uWarm, uT; uniform vec3 uWarmC;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec2 sastr(vec2 p){ vec2 w = normalize(vec2(1., .35)); return vec2(dot(p, w), dot(p, vec2(-w.y, w.x))); }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float dcam = length(vWp - cameraPosition);
        vec2 sw = sastr(vWp.xz);
        float var = fbm(vWp.xz * 0.35) * 0.6 + fbm(vWp.xz * 3.1) * 0.4;
        diffuseColor.rgb *= mix(vec3(0.86, 0.9, 0.97), vec3(1.02, 1.01, 1.0), var);
        diffuseColor.rgb *= 0.92 + 0.08 * smoothstep(0.3, 0.7, fbm(vec2(sw.x * 0.4, sw.y * 3.)));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          float fine = smoothstep(30., 2., dcam);
          float e = 0.02;
          vec2 p = vec2(sw.x * 0.7, sw.y * 4.5);
          float h0 = fbm(p), hx = fbm(p + vec2(e, 0.)), hz = fbm(p + vec2(0., e));
          vec2 g = vec2(hx - h0, hz - h0) / e * 0.06;
          vec2 q = vWp.xz * 38.;
          float g0 = vnoise(q), gx = vnoise(q + vec2(.3, 0.)), gz = vnoise(q + vec2(0., .3));
          g += vec2(gx - g0, gz - g0) * 0.35 * fine;
          vec3 nW = normalize(vec3(-g.x, 1., -g.y));
          vec3 nV = normalize((viewMatrix * vec4(nW, 0.)).xyz);
          normal = normalize(mix(normal, normalize(normal + (nV - (viewMatrix * vec4(0.,1.,0.,0.)).xyz)), 1.));
        }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        {
          // glitter: grains whose facets catch a light toward the eye (quantised view so it twinkles as we move)
          float cell = dcam < 3. ? 220. : dcam < 25. ? 60. : 14.;
          vec2 c = floor(vWp.xz * cell);
          vec3 vq = floor(normalize(cameraPosition - vWp) * 9.);
          float r = hs(c + vq.xz * 17.3 + vq.y * 3.1);
          float sp = smoothstep(0.9965, 1., r) * uGlit * smoothstep(400., 5., dcam);
          totalEmissiveRadiance += vec3(0.9, 0.95, 1.1) * sp * 2.2;
          // the warmth leaving the snow (radiate shot): a soft thermal glow that fades as the heat escapes
          float wq = fbm(vWp.xz * 0.9 + uWarmC.xy) * 0.7 + 0.3 * fbm(vWp.xz * 4.);
          totalEmissiveRadiance += mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.55, 0.12), smoothstep(0.4, 0.8, wq)) * uWarm * smoothstep(0.3, 0.7, wq) * 2.4 * smoothstep(40., 2., dcam);
          diffuseColor.rgb *= 1. - 0.55 * uWarm;
        }`,
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, U };
}

/** Drifting ice crystals in a box of `size` metres that wraps round the camera. lights: up to 4 {pos, col, range,
 *  dir?, cos?} (a spot has dir and cos). Velocities are whole box-lengths over the film, so the loop is seamless. */
export function buildDust({ n = 5000, size = 14, D, wind = [1.2, -0.25, 0.4], seed = 1, sizePx = 2.2, near = false }) {
  const rnd = (() => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
  const p0 = new Float32Array(n * 3), rr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p0[i * 3] = rnd() * size; p0[i * 3 + 1] = rnd() * size; p0[i * 3 + 2] = rnd() * size;
    rr[i * 4] = rnd(); rr[i * 4 + 1] = rnd(); rr[i * 4 + 2] = rnd(); rr[i * 4 + 3] = rnd();
  }
  // whole wraps over the film
  const vel = wind.map((w) => Math.round((w * D) / size) * size / D);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p0, 3));
  geo.setAttribute('rr', new THREE.BufferAttribute(rr, 4));
  const U = {
    uT: { value: 0 }, uD: { value: D }, uSize: { value: size }, uVel: { value: new THREE.Vector3(...vel) },
    uCam: { value: new THREE.Vector3() }, uPx: { value: sizePx }, uAmb: { value: 0.05 }, uOpacity: { value: 1 },
    uLP: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, -999, 0)) },
    uLC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0)) },
    uLD: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -1, 0, -2)) },   // dir xyz, cos (-2 = point light)
    uLR: { value: [10, 10, 10, 10] },
    uH: { value: 1080 * 1.5 / 2 / Math.tan((36 / 2) * Math.PI / 180) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 rr;
      uniform float uT, uD, uSize, uPx, uAmb, uH;
      uniform vec3 uVel, uCam;
      uniform vec3 uLP[4]; uniform vec3 uLC[4]; uniform vec4 uLD[4]; uniform float uLR[4];
      varying vec3 vC; varying float vA;
      void main(){
        vec3 base = uCam - vec3(uSize * 0.5);
        // a little swirl on top of the steady wind (periodic over the film)
        float ph = 6.2831853 * uT / uD;
        vec3 sw = vec3(sin(ph * 3. + rr.x * 6.28), sin(ph * 2. + rr.y * 6.28) * 0.6, cos(ph * 3. + rr.z * 6.28)) * 0.25;
        vec3 p = mod(position + uVel * uT + sw - base, vec3(uSize)) + base;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        // light reaching this crystal
        vec3 L = vec3(uAmb);
        for (int i = 0; i < 4; i++){
          vec3 dl = p - uLP[i]; float r = length(dl);
          float fall = 1. / (1. + r * r / (uLR[i] * uLR[i]) * 4.);
          float cone = uLD[i].w < -1.5 ? 1. : smoothstep(uLD[i].w, uLD[i].w + 0.04, dot(dl / max(r, 1e-3), uLD[i].xyz));
          L += uLC[i] * fall * cone;
        }
        // glint as the plate turns: brief flashes, periodic
        float glint = pow(max(0., sin(ph * (7. + floor(rr.w * 9.)) + rr.x * 40.)), 30.) * 5.;
        vC = L * (0.35 + glint) * (0.4 + rr.y);
        float s = uPx * (0.6 + 1.4 * rr.z * rr.z) * uH / max(d, 0.05) * 0.0016;
        gl_PointSize = d < 0.12 ? 0. : clamp(s, 0.7, 26.);
        // fade at the box edges (no popping as crystals wrap) and very close
        vec3 q = abs((p - uCam) / (uSize * 0.5));
        vA = (1. - smoothstep(0.75, 1., max(q.x, max(q.y, q.z)))) * smoothstep(0.12, 0.4, d);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      varying vec3 vC; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float r2 = dot(c, c) * 4.;
        float a = exp(-r2 * 3.) * vA * uOpacity;
        gl_FragColor = vec4(vC * a, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = 5;
  return { pts, U, setLights(list) {
    for (let i = 0; i < 4; i++) {
      const l = list[i];
      if (!l) { U.uLC.value[i].set(0, 0, 0); continue; }
      U.uLP.value[i].copy(l.pos); U.uLC.value[i].set(l.col.r * l.k, l.col.g * l.k, l.col.b * l.k); U.uLR.value[i] = l.range;
      if (l.dir) U.uLD.value[i].set(l.dir.x, l.dir.y, l.dir.z, l.cos); else U.uLD.value[i].set(0, -1, 0, -2);
    }
  } };
}
