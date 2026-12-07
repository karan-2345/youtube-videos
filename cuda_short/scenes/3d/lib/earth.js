// scenes/3d/lib/earth.js -- the Earth at night from space: real coastlines (assets/land.png), city lights where people
// actually live (a few dozen population hot spots shape the light), a thin dawn crescent and a blue atmosphere on the
// limb, and a field of stars. City lights can twinkle (uSum: "everyone does one sum a second").
//   buildEarth(R) -> { group, spin, U, stars }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

// [lat, lon, radius (deg), weight]: rough population centres (the light follows people)
const HOT = [
  [50, 8, 9, 1.0], [52, 0, 4, 0.8], [45, 12, 5, 0.8], [40, -4, 6, 0.6], [55, 38, 9, 0.7], [48, 25, 7, 0.55],
  [24, 79, 9, 1.0], [20, 75, 6, 0.8], [26, 87, 5, 0.9], [31, 115, 9, 1.0], [37, 117, 5, 0.8], [23, 113, 4, 0.9],
  [35, 137, 4, 1.0], [37, 127, 3, 0.9], [-7, 110, 4, 0.9], [14, 101, 4, 0.5], [21, 106, 3, 0.6], [15, 121, 3, 0.5],
  [30, 31, 3, 0.9], [7, 5, 5, 0.6], [33, 47, 6, 0.5], [25, 50, 3, 0.6], [33, 70, 4, 0.6], [39, 34, 5, 0.6],
  [40, -80, 8, 1.0], [34, -117, 4, 0.9], [42, -88, 5, 0.8], [30, -95, 5, 0.7], [47, -122, 3, 0.6], [19, -99, 4, 0.8],
  [-23, -46, 5, 0.9], [-34, -58, 4, 0.6], [4, -74, 3, 0.4], [-33, 151, 3, 0.5], [-26, 28, 4, 0.5], [-1, 37, 4, 0.4],
];

export function buildEarth(R = 5) {
  const group = new THREE.Group();
  const spin = new THREE.Group(); group.add(spin);
  const tex = new THREE.TextureLoader().load('/assets/land.png');
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
  const U = {
    uLand: { value: tex }, uSun: { value: new THREE.Vector3(1, 0.2, -0.6).normalize() }, uT: { value: 0 }, uSum: { value: 0 },
    uCity: { value: 1 }, uHot: { value: HOT.map((h) => new THREE.Vector4(...h)) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vW, vV;
      void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D uLand; uniform vec3 uSun; uniform float uT, uSum, uCity; uniform vec4 uHot[${HOT.length}];
      varying vec2 vUv; varying vec3 vN, vW, vV;
      ${NOISE}
      void main(){
        vec3 L = texture2D(uLand, vUv).rgb;
        float land = smoothstep(0.35, 0.65, L.r), coast = smoothstep(0.08, 0.6, L.g);
        float lat = (vUv.y - 0.5) * 180., lon = (vUv.x - 0.5) * 360.;
        // population density from the hot spots
        float dens = 0.;
        for (int i = 0; i < ${HOT.length}; i++) {
          vec2 d = vec2((lon - uHot[i].y) * cos(radians(lat)), lat - uHot[i].x);
          dens += uHot[i].w * exp(-dot(d, d) / (uHot[i].z * uHot[i].z));
        }
        dens = clamp(dens, 0., 1.3);
        // city clusters: bright cores in fine noise, roads of faint light between them
        vec2 q = vec2(lon * 2.2, lat * 2.2);
        float n1 = vnoise(q * 3.0), n2 = vnoise(q * 9.0 + 7.), n3 = h21(floor(q * 14.));
        float cities = smoothstep(0.62, 0.95, n1 * 0.55 + n2 * 0.45) * (0.6 + 0.8 * n3);
        float dust = step(0.86 - 0.25 * dens, n3) * 0.5;
        float light = land * (cities * dens * 2.2 + dust * dens * 0.9 + 0.04 * dens) * mix(0.6, 1.0, coast);
        // one sum a second: lights blink on and off at random
        float blink = step(0.5, h21(floor(q * 14.) + floor(uT * 6. + n3 * 6.)));
        light *= mix(1., 0.35 + 1.5 * blink, uSum);
        vec3 N = normalize(vN), V = normalize(vV), S = normalize(uSun);
        float day = smoothstep(-0.12, 0.25, dot(N, S));
        vec3 dayC = mix(vec3(0.02, 0.06, 0.16), vec3(0.16, 0.2, 0.1) * (0.8 + 0.4 * fbm(q * 0.5)), land) * 1.6;
        dayC += vec3(0.6, 0.7, 0.8) * pow(max(dot(reflect(-S, N), V), 0.), 40.) * (1. - land) * 0.8;
        vec3 night = mix(vec3(0.004, 0.008, 0.02), vec3(0.012, 0.012, 0.016), land);
        vec3 c = mix(night, dayC * max(dot(N, S), 0.), day);
        c += vec3(1.0, 0.62, 0.28) * light * 2.6 * uCity * (1. - day);
        // atmosphere on the limb
        float fr = pow(1. - max(dot(N, V), 0.), 3.0);
        c += vec3(0.25, 0.5, 1.0) * fr * (0.15 + 1.3 * smoothstep(-0.3, 0.6, dot(N, S)));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 96), mat);
  spin.add(earth);
  // the outer glow (back faces of a slightly bigger sphere)
  const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 96, 48), new THREE.ShaderMaterial({
    uniforms: { uSun: U.uSun },
    vertexShader: 'varying vec3 vN, vV; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vN, vV;
      void main(){ float f = dot(normalize(vN), normalize(vV)); float a = pow(clamp(1. + f, 0., 1.), 6.);
        float s = 0.25 + 1.6 * smoothstep(-0.4, 0.7, dot(normalize(vN), normalize(uSun)));
        gl_FragColor = vec4(vec3(0.3, 0.55, 1.0) * a * s, 1.); }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  group.add(halo);
  // stars
  const r = mulberry(4242), NS = 4000;
  const sp = new Float32Array(NS * 3), sb = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    sp.set([Math.cos(a) * s * 300, u * 300, Math.sin(a) * s * 300], i * 3); sb[i] = Math.pow(r(), 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aB', new THREE.BufferAttribute(sb, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: 'attribute float aB; uniform float uScale; varying float vB; void main(){ vB = aB; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = (1.2 + 3.0 * aB) * uScale; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vB; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(0.75, 0.82, 1.0) * (0.25 + 2.2 * vB) * (1. - d), 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.frustumCulled = false;
  group.add(stars);
  return { group, spin, U, stars, earth };
}
