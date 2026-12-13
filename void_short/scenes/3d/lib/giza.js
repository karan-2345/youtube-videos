// scenes/3d/lib/giza.js -- the Giza plateau at blue hour: a starry sky with the last glow of dusk in the west and
// Cairo's orange haze in the north-east, the floodlit sand, and Khafre's and Menkaure's pyramids behind Khufu's.
import * as THREE from 'three';
import { NOISE, patch, fbm } from './common.js';
import { buildPyramidSolid } from './khufu.js';

export const KHAFRE = { x: -330, z: 360, base: 215, height: 143.5, top: 136.4, casing: 120 };
export const MENKAURE = { x: -560, z: 770, base: 103, height: 65, top: 61 };

export function buildNightSky(P) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(P.sky_top) }, mid: { value: new THREE.Color(P.sky_mid) }, low: { value: new THREE.Color(P.sky_low) },
      dusk: { value: new THREE.Color(P.dusk) }, city: { value: new THREE.Color(P.city) },
      duskDir: { value: new THREE.Vector3(-0.75, 0, 0.66).normalize() }, cityDir: { value: new THREE.Vector3(0.6, 0, -0.8).normalize() },
      moonDir: { value: new THREE.Vector3(-0.35, 0.62, -0.7).normalize() }, uT: { value: 0 }, uStars: { value: 1 },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, mid, low, dusk, city, duskDir, cityDir, moonDir; uniform float uT, uStars; varying vec3 vD;
      ${NOISE}
      void main(){
        vec3 d = normalize(vD);
        float h = d.y;
        vec3 c = mix(low, mid, smoothstep(-0.02, 0.18, h));
        c = mix(c, top, smoothstep(0.15, 0.75, h));
        // dusk in the west-south-west, Cairo's glow in the north-east (both hug the horizon)
        float dw = max(dot(normalize(vec3(d.x, 0., d.z)), duskDir), 0.);
        c += dusk * pow(dw, 4.) * exp(-max(h, 0.) * 22.) * 0.5;
        float cw = max(dot(normalize(vec3(d.x, 0., d.z)), cityDir), 0.);
        c += city * pow(cw, 2.) * exp(-max(h, 0.) * 14.) * 0.5;
        // stars (fixed in the sky), fading toward the glowing horizon
        vec3 q = d * 420.;
        vec3 cell = floor(q); vec3 f = fract(q) - .5;
        float r = h31(cell);
        float star = step(0.9965, r) * smoothstep(0.42, 0.0, length(f)) * (0.4 + 1.6 * h31(cell + 7.)) ;
        star *= 0.75 + 0.25 * sin(uT * 3. + r * 400.);
        c += vec3(0.85, 0.9, 1.0) * star * smoothstep(0.03, 0.3, h) * uStars * 2.2;
        // a faint milky band
        float band = exp(-pow(dot(d, normalize(vec3(0.3, 0.5, 0.8))), 2.) * 18.) * fbm(d.xz * 6. + d.y * 3.);
        c += vec3(0.25, 0.3, 0.45) * band * 0.08 * smoothstep(0.1, 0.5, h) * uStars;
        // the moon, high in the north
        float md = dot(d, moonDir);
        c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.99985, 0.99992, md) * 6. + pow(max(md, 0.), 400.) * 0.25 + pow(max(md, 0.), 30.) * 0.04);
        c = mix(c, low * 0.6, smoothstep(0.0, -0.25, h));
        gl_FragColor = vec4(c, 1.);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

export function groundH(x, z) {
  // flat plateau near the pyramids, low dunes and rock further out
  const d = Math.min(Math.max(Math.abs(x), Math.abs(z)) - 140, Math.max(Math.abs(x - KHAFRE.x), Math.abs(z - KHAFRE.z)) - 140,
    Math.max(Math.abs(x - MENKAURE.x), Math.abs(z - MENKAURE.z)) - 80);
  const k = Math.min(1, Math.max(0, d / 160));
  return k * k * (5 * Math.max(0, fbm(x * 0.004, z * 0.005) - 0.35) * 2 + 1.2 * fbm(x * 0.02 + 3, z * 0.02)) + 0.3 * fbm(x * 0.05, z * 0.05) - 0.25;
}

export function buildGround(P, U) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  patch(mat, {
    uniforms: Object.assign({}, { cSand: { value: new THREE.Color(P.sand) }, cDark: { value: new THREE.Color(P.sand_dark) },
      uFloodCol: U.uFloodCol, uFlood: U.uFlood, uXray: U.uXray }),
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vW; uniform vec3 cSand, cDark, uFloodCol; uniform float uFlood, uXray;
      float boxD(vec2 p, vec2 c, float b){ vec2 q = abs(p - c) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vW.xz;
        float n = fbm(p * 0.03), n2 = vnoise(p * 1.3), n3 = vnoise(p * 7.0);
        float rip = sin(dot(p, vec2(0.4, 2.2)) * 3.6 + n * 10.);
        vec3 c = mix(cDark, cSand, 0.5 + 0.35 * n + 0.07 * rip);
        c *= 0.92 + 0.1 * n3;
        // scattered limestone rubble on the plateau
        c = mix(c, c * 0.7, step(0.8, vnoise(p * 0.6)) * 0.4);
        diffuseColor.rgb *= c;
        float dP = min(boxD(p, vec2(0.), 115.), min(boxD(p, vec2(${KHAFRE.x.toFixed(1)}, ${KHAFRE.z.toFixed(1)}), 107.), boxD(p, vec2(${MENKAURE.x.toFixed(1)}, ${MENKAURE.z.toFixed(1)}), 52.)));
        float vPool = exp(-max(dP, 0.) / 35.);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec2 q = vW.xz; float a = dot(q, vec2(0.4, 2.2)) * 3.6 + fbm(q * 0.03) * 10.;
          vec3 vt = normalize((viewMatrix * vec4(normalize(vec3(0.4, 0., 2.2)), 0.)).xyz);
          normal = normalize(normal - vt * cos(a) * 0.1); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uFloodCol * uFlood * vPool * 0.12;
        { float sp = step(0.996, vnoise(vW.xz * 37.0)); totalEmissiveRadiance += vec3(1.0, 0.9, 0.8) * sp * 0.08; }`,
    },
  });
  const g = new THREE.PlaneGeometry(9000, 9000, 300, 300); g.rotateX(-Math.PI / 2);
  // denser near the pyramids: squeeze the grid toward the origin
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const s = (v) => Math.sign(v) * Math.pow(Math.abs(v) / 4500, 2.2) * 4500;
    const nx = s(x), nz = s(z);
    p.setXYZ(i, nx, groundH(nx, nz), nz);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  return { mesh, mat };
}

export function buildOthers(P, U) {
  const grp = new THREE.Group();
  const kh = buildPyramidSolid(P, U, { base: KHAFRE.base, height: KHAFRE.height, top: KHAFRE.top, casing: KHAFRE.casing, tint: P.lime });
  kh.position.set(KHAFRE.x, 0, KHAFRE.z); grp.add(kh);
  const mk = buildPyramidSolid(P, U, { base: MENKAURE.base, height: MENKAURE.height, top: MENKAURE.top, tint: P.granite_out });
  mk.position.set(MENKAURE.x, 0, MENKAURE.z); grp.add(mk);
  return grp;
}
