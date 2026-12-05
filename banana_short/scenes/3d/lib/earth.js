// scenes/3d/lib/earth.js -- a modern night-blue globe for the trade and the spread: real coastlines (assets/land.png,
// from Natural Earth via tools/landmap.py), deep sea, dark green land with relief, a thin atmosphere; shipping arcs
// that grow from the banana exporters to the importers, and pulsing markers (TR4 reaching a country).
//   buildEarth() -> { group, spin, R, ll(lat, lon, r), toWorld(lat, lon), arc(from, to), marker(lat, lon, color), U, stars }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export function buildEarth() {
  const R = 1;
  const group = new THREE.Group();
  const tilt = new THREE.Group(); group.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const tex = new THREE.TextureLoader().load('/assets/land.png');
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
  const U = { uLand: { value: tex }, uBelt: { value: 0 }, uRedA: { value: 0 }, uTime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUv2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUv2 = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform sampler2D uLand; uniform float uBelt, uTime; varying vec2 vUv2;
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 L = texture2D(uLand, vUv2).rgb;
        float land = smoothstep(0.35, 0.65, L.r), shallow = smoothstep(0.05, 0.6, L.g) * (1. - land);
        float lat = (vUv2.y - 0.5) * 180., lon = (vUv2.x - 0.5) * 360.;
        vec3 sea = mix(lin(vec3(0.03, 0.08, 0.16)), lin(vec3(0.06, 0.2, 0.3)), shallow);
        sea *= 0.85 + 0.25 * fbm(vUv2 * vec2(60., 30.));
        float dry = smoothstep(12., 28., abs(lat)) * smoothstep(42., 30., abs(lat));
        vec3 grn = mix(lin(vec3(0.16, 0.3, 0.12)), lin(vec3(0.24, 0.36, 0.16)), fbm(vUv2 * vec2(90., 45.)));
        vec3 ld = mix(grn, lin(vec3(0.5, 0.42, 0.26)), dry * 0.75 * smoothstep(0.4, 0.7, fbm(vUv2 * vec2(30., 15.) + 3.)));
        ld *= 0.75 + 0.5 * L.b;
        ld = mix(ld, lin(vec3(0.85, 0.88, 0.92)), smoothstep(62., 72., abs(lat)));
        // the banana belt (the tropics): land there turns warmer when uBelt is on
        float belt = 1. - smoothstep(20., 26., abs(lat));
        ld = mix(ld, ld * vec3(1.35, 1.25, 0.6), belt * uBelt * 0.8);
        vec3 c = mix(sea, ld, land);
        // graticule (faint) and the two tropics (dashed)
        float gl = min(abs(fract(lat / 15. + 0.5) - 0.5) * 15., abs(fract(lon / 15. + 0.5) - 0.5) * 15. * cos(radians(lat)));
        c = mix(c, c * 1.6 + vec3(0.01, 0.02, 0.03), (1. - smoothstep(0.0, 0.12, gl)) * 0.35);
        float tr = (1. - smoothstep(0.1, 0.3, abs(abs(lat) - 23.44))) * step(0.5, fract(lon / 3.));
        c = mix(c, lin(vec3(1.0, 0.85, 0.3)), tr * uBelt * 0.7);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.72, 0.9, smoothstep(0.35, 0.65, texture2D(uLand, vUv2).r));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 L2 = texture2D(uLand, vUv2).rgb; float edge = 1. - smoothstep(0.0, 0.2, abs(L2.r - 0.5));
          totalEmissiveRadiance += vec3(0.25, 0.6, 0.75) * edge * 0.12; }`);
  };
  mat.customProgramCacheKey = () => 'earth';
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 96), mat);
  spin.add(sphere);
  // the atmosphere: a thin fresnel shell
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.025, 96, 48), new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color('#5FB4FF') }, uSun: { value: new THREE.Vector3(-0.6, 0.5, 0.7).normalize() } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vWN; void main(){ vN = normalize(normalMatrix * normal); vWN = normalize(mat3(modelMatrix) * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uCol, uSun; varying vec3 vN; varying vec3 vV; varying vec3 vWN;
      void main(){ float f = 1. - abs(dot(vN, vV)); float lit = 0.35 + 0.65 * smoothstep(-0.4, 0.6, dot(vWN, uSun));
        gl_FragColor = vec4(uCol * pow(f, 3.5) * 1.6 * lit, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  }));
  tilt.add(atm);
  // stars
  const NS = 1600, rs = mulberry(19), sp = new Float32Array(NS * 3), sb = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const u = rs() * 2 - 1, a = rs() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    sp.set([Math.cos(a) * r * 60, u * 60, Math.sin(a) * r * 60], i * 3); sb[i] = Math.pow(rs(), 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aB', new THREE.BufferAttribute(sb, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 } },
    vertexShader: 'attribute float aB; uniform float uPx; varying float vB; void main(){ vB = aB; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uPx * (1.2 + 2.4 * aB); }',
    fragmentShader: 'varying float vB; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(0.75, 0.85, 1.0) * (0.25 + 1.2 * vB) * (1. - 2. * d), 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.frustumCulled = false; group.add(stars);

  const ll = (lat, lon, r = R) => {
    const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(-Math.cos(th) * Math.sin(phi) * r, Math.cos(phi) * r, Math.sin(th) * Math.sin(phi) * r);
  };
  // shipping arcs: a great circle lifted off the surface, revealed by uProg, with bright "cargo" dashes flowing along
  const arcs = [];
  function arc(a, b, color = '#FFD23A') {
    const A = ll(...a, 1), B = ll(...b, 1), ang = A.angleTo(B), N = 96, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = new THREE.Vector3().copy(A).multiplyScalar(Math.sin((1 - u) * ang)).addScaledVector(B, Math.sin(u * ang)).divideScalar(Math.sin(ang));
      pts.push(p.normalize().multiplyScalar(R * (1.004 + 0.22 * ang / Math.PI * Math.sin(Math.PI * u))));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 160, 0.0045, 6, false);
    const m = new THREE.ShaderMaterial({
      uniforms: { uProg: { value: 0 }, uCol: { value: new THREE.Color(color) }, uOp: { value: 1 }, uT: { value: 0 } },
      vertexShader: 'varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uProg, uOp, uT; uniform vec3 uCol; varying float vU;
        void main(){ if (vU > uProg) discard; float head = exp(-pow((uProg - vU) / 0.03, 2.)) * step(uProg, 0.999);
          float dash = smoothstep(0.75, 0.95, fract(vU * 9. - uT * 0.9));
          gl_FragColor = vec4(uCol * (0.55 + 1.6 * dash + 4. * head) * uOp, 1.); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(g, m); spin.add(mesh);
    const o = { mesh, m, curve }; arcs.push(o); return o;
  }
  // markers: a glowing dot with rings that ripple out
  function marker(lat, lon, color = '#FF3A20', size = 0.12) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uPh: { value: 0 }, uCol: { value: new THREE.Color(color) }, uBig: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uA, uPh, uBig; uniform vec3 uCol; varying vec2 vUv;
        void main(){ float d = length(vUv - 0.5) * 2.;
          float dot0 = 1. - smoothstep(0.1, 0.16, d);
          float core = exp(-d * d / 0.02);
          float ring = 0.;
          for (int k = 0; k < 3; k++) { float r = fract(uPh - float(k) / 3.); ring += exp(-pow((d - r * (0.85 + 0.15 * uBig)) / 0.035, 2.)) * (1. - r); }
          float halo = exp(-d * d / (0.05 + 0.08 * uBig)) * (0.35 + 0.4 * uBig);
          float a = (dot0 * 1.6 + core * 1.5 + ring * 1.2 + halo) * uA * (1. - smoothstep(0.75, 1.0, d));
          gl_FragColor = vec4(uCol * a * 1.8, 1.); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
    const p = ll(lat, lon, R * 1.003);
    mesh.position.copy(p); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize());
    spin.add(mesh);
    return { mesh, m, lat, lon };
  }
  function setSpin(lonFacing, latFacing = 0) {
    spin.rotation.y = -(lonFacing + 90) * Math.PI / 180;
    tilt.rotation.x = latFacing * Math.PI / 180;
  }
  function toWorld(lat, lon, r = R * 1.01) { spin.updateMatrixWorld(true); return spin.localToWorld(ll(lat, lon, r)); }
  return { group, tilt, spin, sphere, atm, stars, R, ll, arc, arcs, marker, setSpin, toWorld, U };
}
