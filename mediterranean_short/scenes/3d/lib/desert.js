// scenes/3d/lib/desert.js -- the floor of the drained sea: a white salt plain (metres), a still brine lake that mirrors
// the sky, and an island standing over it as a mountain, green above its old shoreline and bare below.
import * as THREE from 'three';
import { NOISE, patch, fbm, vnoise } from './common.js';

export const DU = { uT: { value: 0 }, uSun: { value: new THREE.Vector3(0.62, 0.50, 0.36).normalize() }, uCamD: { value: new THREE.Vector3() }, uGhost: { value: 0 } };
export const SHORE = 1500;            // the old sea level, metres above the plain (drawn, not to scale)
const SKYD = `
  vec3 skyD(vec3 d){ float h = abs(d.y); float s = max(dot(normalize(vec3(d.x, h, d.z)), uSun), 0.); vec3 c = mix(vec3(0.80, 0.70, 0.56), vec3(0.34, 0.48, 0.61), smoothstep(0.0, 0.26, h)); c = mix(c, vec3(0.085, 0.19, 0.335), smoothstep(0.18, 0.8, h));
    c += vec3(1.0, 0.80, 0.55) * (pow(s, 6.) * 0.20 + pow(s, 90.) * 0.6); vec2 q = d.xz / (h + 0.13); float n = fbm(q * vec2(0.5, 1.5) + vec2(uT * 0.012, 4.)) * 0.65 + fbm(q * vec2(1.8, 4.5) + 7.) * 0.35; c = mix(c, vec3(0.98, 0.92, 0.83), smoothstep(0.52, 0.82, n) * smoothstep(0.03, 0.16, h) * 0.55); return c; }
  vec3 hazeD(vec3 c, vec3 P){ vec3 v = P - uCamD; float d = length(v); vec3 e = v / d; e.y = 0.025; return mix(c, skyD(normalize(e)) * 0.95, 1. - exp(-pow(d / 30000., 1.3))); }`;
export const lakeEdge = (x) => -58 + 14 * Math.sin(x * 0.021 + 1) + 6 * Math.sin(x * 0.067);

export function buildDesert() {
  const group = new THREE.Group(); group.name = 'desert';
  const LAKE = 'float lakeZ(float x){ return -58. + 14. * sin(x * 0.021 + 1.) + 6. * sin(x * 0.067); }';
  // ---------------------------------------------------------------- the salt crust: polygons with raised, broken rims
  const CR = `${LAKE}
    vec2 h22(vec2 p){ return vec2(h21(p), h21(p + 19.7)); }
    float poly(vec2 p){ p += (vec2(vnoise(p * 1.3), vnoise(p * 1.3 + 5.)) - 0.5) * 0.55; vec2 n = floor(p), f = fract(p), mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(i, j), r = g + h22(n + g) - f; float d = dot(r, r); if (d < md){ md = d; mr = r; } }
      md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ vec2 g = vec2(i, j), r = g + h22(n + g) - f; if (dot(mr - r, mr - r) > 1e-4) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); } return md; }
    float salt(vec2 p, float d){ float e = poly(p * 0.62); float rim = exp(-e * e * 190.) * (0.55 + 0.9 * vnoise(p * 5.)); float k = smoothstep(40., 8., d); float g = (fbm(p * 9.) * 0.30 + vnoise(p * 46.) * 0.10 * smoothstep(14., 3., d)) * k; return rim * 0.95 * smoothstep(170., 40., d) + g + 0.35 * fbm(p * 0.8); }`;
  const gm = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), { uniforms: DU, vHead: 'varying vec3 vWP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.)).xyz;' },
    fHead: `varying vec3 vWP; uniform float uT; uniform vec3 uSun, uCamD; ${CR} ${SKYD} float gS = 0.;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        float dG = length(uCamD - vWP); float lk = lakeZ(vWP.x); if (vWP.z < lk + (vnoise(vWP.xz * 0.7) - 0.5) * 2.5) discard; gS = salt(vWP.xz, dG);
        float bnd = smoothstep(16., 0., vWP.z - lk), stain = fbm(vWP.xz * 0.045); vec3 c = mix(vec3(0.80, 0.765, 0.71), vec3(0.97, 0.96, 0.93), smoothstep(0.10, 0.75, gS)); c = mix(c, vec3(0.66, 0.55, 0.42), smoothstep(0.55, 0.8, stain) * 0.28); c = mix(c, vec3(0.66, 0.43, 0.35), bnd * 0.5); diffuseColor.rgb = c;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float e = 0.01 + dG * 0.0014; float a = salt(vWP.xz + vec2(e, 0.), dG), b = salt(vWP.xz + vec2(0., e), dG); vec3 nw = normalize(vec3(-(a - gS) / e * 0.085, 1., -(b - gS) / e * 0.085)); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`,
      '#include <opaque_fragment>': '#include <opaque_fragment>\n { float gl = step(0.9965, h21(floor(vWP.xz * 90.))) * smoothstep(12., 2., dG); gl_FragColor.rgb += vec3(1.2, 1.1, 0.95) * gl * 0.6; gl_FragColor.rgb = hazeD(gl_FragColor.rgb, vWP); }' } });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 4000), gm); ground.receiveShadow = true; ground.frustumCulled = false; group.add(ground);
  // ---------------------------------------------------------------- the island: ridged relief, seen from its foot
  const N = 420, M = 200, SX = 15000, SZ = 6800, g = new THREE.PlaneGeometry(SX, SZ, N, M).rotateX(-Math.PI / 2), p = g.attributes.position;
  const ridg = (x, y) => { let s = 0, a = 0.5, f = 1, w = 1; for (let o = 0; o < 7; o++) { let n = 1 - Math.abs(vnoise(x * f + o * 7.1, y * f + o * 3.7) * 2 - 1); n = n * n * w; w = Math.min(1, n * 1.9); s += a * n; f *= 2.05; a *= 0.5; } return s; };
  const hh = (x, z) => { const u = (x - 900) / 6100, v = (z - 300) / 2900, d = Math.sqrt(u * u + v * v), body = Math.exp(-((d * 1.12) ** 3.2)); const pk = Math.exp(-(((x - 1300) / 1500) ** 2) - ((z / 1200) ** 2)); const pk2 = Math.exp(-(((x + 1900) / 1100) ** 2) - (((z + 300) / 1000) ** 2)); const r = ridg(x / 2300 + 3.3, z / 2300 + 1.1); return Math.max(-60, body * (1380 + 900 * r + 1250 * pk * (0.45 + r) + 620 * pk2 * (0.4 + r)) - 120 + 60 * fbm(x / 400, z / 400)); };
  for (let i = 0; i < p.count; i++) p.setY(i, hh(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const im = new THREE.ShaderMaterial({ uniforms: DU, side: THREE.DoubleSide, vertexShader: 'varying vec3 vWP, vN; varying float vH; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; vH = position.y; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT, uGhost; uniform vec3 uSun, uCamD; varying vec3 vWP, vN; varying float vH; ${NOISE} ${SKYD}
      float rg(vec3 q){ float s = 0., a = 0.5; for (int i = 0; i < 6; i++){ s += a * (1. - abs(vnoise3(q) * 2. - 1.)); q = q * 2.07 + 3.1; a *= 0.56; } return s; }
      void main(){ vec3 P = vWP; P.y = vH; vec3 q = vec3(P.x * 0.0046 + 0.5 * fbm(P.xy * 0.002), P.y * 0.00085, P.z * 0.0046); float e = 0.10, r0 = rg(q); vec3 n = normalize(normalize(vN) - vec3(rg(q + vec3(e, 0., 0.)) - r0, rg(q + vec3(0., e, 0.)) - r0, rg(q + vec3(0., 0., e)) - r0) / e * 0.62);
        float n1 = fbm(P.xz * 0.004), sl = n.y; vec3 rock = mix(vec3(0.120, 0.090, 0.062), vec3(0.36, 0.275, 0.185), smoothstep(0.35, 0.85, r0)); float tier = smoothstep(0.1, 0.9, sin(vH * 0.052 + n1 * 5.) * 0.5 + 0.5); rock *= 0.78 + 0.34 * tier;
        float low = smoothstep(460., 20., vH + (n1 - 0.4) * 500.); rock = mix(rock, vec3(0.62, 0.56, 0.48) * (0.6 + 0.5 * r0), low * smoothstep(0.35, 0.8, sl) * 0.85);
        float up = smoothstep(${SHORE}. - 25., ${SHORE}. + 35., vH + (fbm(P.xz * 0.02) - 0.45) * 60.); vec3 green = mix(vec3(0.060, 0.080, 0.032), vec3(0.17, 0.17, 0.075), smoothstep(0.35, 0.7, fbm(P.xz * 0.018))); green = mix(green, vec3(0.40, 0.36, 0.29), smoothstep(0.62, 0.40, sl) * 0.7);
        vec3 alb = mix(rock, green, up); alb = mix(alb, vec3(0.80, 0.74, 0.63), exp(-pow((vH - ${SHORE}.) / 26., 2.)) * 0.75);
        float d = max(dot(n, uSun), 0.) * smoothstep(-0.05, 0.25, dot(normalize(vN), uSun)); vec3 c = alb * (vec3(1.0, 0.82, 0.60) * d * 2.7 + vec3(0.42, 0.53, 0.66) * (0.5 + 0.5 * n.y) * 0.42 * (0.55 + 0.45 * smoothstep(0.3, 0.8, r0)));
        c = hazeD(c, vWP); c += vec3(0.95, 0.80, 0.55) * uGhost * exp(-pow((vH - ${SHORE}.) / 14., 2.)) * 0.55;
        gl_FragColor = vec4(min(c, vec3(6.)), 1.); }` });
  const isl = new THREE.Mesh(g, im); isl.position.set(300, 0, -8300); isl.frustumCulled = false; group.add(isl);
  const mir = new THREE.Mesh(g, im); mir.position.copy(isl.position); mir.scale.y = -1; mir.frustumCulled = false; group.add(mir);        // its reflection, seen through the lake
  // ---------------------------------------------------------------- the brine: a thin tint over the mirrored world
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(60000, 9000, 1, 1).rotateX(-Math.PI / 2).translate(0, -0.05, -4430), new THREE.ShaderMaterial({ uniforms: DU, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vWP; void main(){ vWP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; uniform vec3 uSun, uCamD; varying vec3 vWP; ${NOISE} ${LAKE} ${SKYD} void main(){ float s = lakeZ(vWP.x) - vWP.z; if (s < -3.) discard; vec3 V = normalize(uCamD - vWP); float F = 0.12 + 0.88 * pow(1. - max(V.y, 0.), 4.); float sh = smoothstep(75., 0., s), n = fbm(vWP.xz * vec2(0.02, 0.10) + uT * 0.05);
      vec3 b = mix(vec3(0.20, 0.27, 0.26), vec3(0.64, 0.42, 0.35), sh * 0.9); b = mix(b, vec3(0.88, 0.84, 0.77), smoothstep(5., -1., s + (n - 0.4) * 8.) * 0.8); float a = clamp((1. - F) * 0.8 + 0.34 + sh * 0.25 + smoothstep(0.50, 0.75, n) * 0.13, 0., 0.95); gl_FragColor = vec4(hazeD(b, vWP), a); }` })); lake.renderOrder = 2; lake.frustumCulled = false; group.add(lake);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ uniforms: DU, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `uniform float uT; uniform vec3 uSun, uCamD; varying vec3 vD; ${NOISE} ${SKYD} void main(){ gl_FragColor = vec4(skyD(normalize(vD)), 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -10; group.add(dome);
  return { group, isl };
}
