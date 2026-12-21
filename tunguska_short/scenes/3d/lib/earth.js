// scenes/3d/lib/earth.js -- Earth from space: real coastlines (world-atlas land-50m -> assets/land.png), oceans with a
// sun glint, deserts / forests / ice by latitude, drifting procedural clouds, city lights on the night side, and an
// atmosphere rim (blue by day, orange at the terminator).
//   buildEarth(R) -> { group, u, setSun(dir), set({t, spin}) , site(lat, lon) -> world position }
import * as THREE from 'three';
import { NOISE } from './common.js';

export function buildEarth(R = 600) {
  const group = new THREE.Group();
  const spin = new THREE.Group(); group.add(spin);
  const tex = new THREE.TextureLoader().load('/assets/land.png');
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
  const u = { uLand: { value: tex }, uSun: { value: new THREE.Vector3(1, 0.2, 0.3).normalize() }, uT: { value: 0 }, uCity: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vW, vObj;
      void main(){ vUv = uv; vObj = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uLand; uniform vec3 uSun; uniform float uT, uCity; varying vec2 vUv; varying vec3 vN, vW, vObj;
      ${NOISE}
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uSun);
        vec3 Lt = texture2D(uLand, vUv).rgb;
        float land = smoothstep(0.3, 0.7, Lt.r), shelf = Lt.g * (1.0 - land);
        float lat = (vUv.y - 0.5) * 180.0;
        float al = abs(lat);
        float n = fbm3(vObj * 14.0), n2 = fbm3(vObj * 45.0 + 3.0);
        // land colours: ice caps, deserts in the subtropics, forests and grass elsewhere
        vec3 forest = mix(vec3(0.05, 0.11, 0.04), vec3(0.13, 0.17, 0.07), n);
        vec3 desert = mix(vec3(0.42, 0.3, 0.18), vec3(0.55, 0.42, 0.26), n2);
        float dry = smoothstep(0.2, 0.8, n * 0.9 + 0.5 * (1.0 - smoothstep(12.0, 22.0, abs(al - 26.0))));
        vec3 lc = mix(forest, desert, dry * 0.9);
        lc = mix(lc, vec3(0.85, 0.88, 0.92), smoothstep(64.0, 72.0, al + n * 6.0));
        lc *= 0.8 + 0.4 * n2;
        vec3 ocean = mix(vec3(0.006, 0.02, 0.055), vec3(0.02, 0.09, 0.14), shelf * 0.8 + 0.2 * n2);
        vec3 alb = mix(ocean, lc, land);
        // clouds (they drift slowly)
        vec3 cp = vObj * 3.2 + vec3(uT * 0.004, 0.0, 0.0);
        float cl = fbm3(cp + 0.6 * vec3(fbm3(cp * 2.0), fbm3(cp * 2.0 + 5.0), 0.0));
        cl = smoothstep(0.48, 0.75, cl + 0.12 * (1.0 - smoothstep(0.0, 18.0, abs(al - 55.0))) - 0.08 * (1.0 - smoothstep(0.0, 14.0, abs(al - 25.0))));
        float ndl = dot(N, L);
        float day = smoothstep(-0.12, 0.25, ndl);
        vec3 col = alb * max(ndl, 0.0) * 2.4;
        // sun glint on water
        vec3 H = normalize(L + V);
        col += vec3(1.0, 0.9, 0.75) * pow(max(dot(N, H), 0.0), 140.0) * 3.0 * (1.0 - land) * (1.0 - cl) * day;
        col = mix(col, vec3(1.0) * max(ndl, 0.0) * 2.2 + vec3(0.02, 0.03, 0.05), cl * 0.92);
        // terminator warmth
        col *= mix(vec3(1.0), vec3(1.4, 0.75, 0.45), smoothstep(0.25, 0.0, ndl) * day);
        // city lights on the night side
        float pop = smoothstep(0.58, 0.86, fbm3(vObj * 150.0)) * smoothstep(0.35, 0.75, fbm3(vObj * 12.0 + 2.0)) * (1.0 - smoothstep(62.0, 70.0, al));
        float dots = pow(h31(floor(vObj * 2600.0)), 8.0);
        float night = 1.0 - smoothstep(-0.2, 0.05, ndl);
        col += vec3(1.0, 0.62, 0.28) * land * pop * (0.12 + 2.4 * dots) * night * (1.0 - cl * 0.7) * 1.1 * uCity;
        // a thin blue haze toward the limb
        float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col += vec3(0.25, 0.5, 1.0) * fr * 0.6 * smoothstep(-0.1, 0.4, ndl);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 96), mat);
  spin.add(sphere);
  // atmosphere shell
  const am = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun; varying vec3 vN, vW;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float rim = 1.0 - abs(dot(N, V));
        float ndl = dot(N, normalize(uSun));
        float a = pow(rim, 5.0) * 2.2 + pow(rim, 12.0) * 2.0;
        vec3 c = mix(vec3(1.0, 0.45, 0.2), vec3(0.3, 0.6, 1.0), smoothstep(-0.05, 0.3, ndl)) * a * smoothstep(-0.35, 0.1, ndl);
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 128, 64), am);
  group.add(atmo);
  const front = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 128, 64), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun; varying vec3 vN, vW;
      void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float rim = 1.0 - max(dot(N, V), 0.0);
        float ndl = dot(N, normalize(uSun));
        vec3 c = mix(vec3(1.0, 0.5, 0.25), vec3(0.35, 0.62, 1.0), smoothstep(-0.05, 0.3, ndl)) * pow(rim, 3.0) * 0.9 * smoothstep(-0.3, 0.15, ndl);
        gl_FragColor = vec4(c, 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  group.add(front);
  return {
    group, spin, sphere, u, R,
    setSun(dir) { u.uSun.value.copy(dir).normalize(); },
    set({ t = 0, spin: s = 0 }) { u.uT.value = t; spin.rotation.y = s; },
    // world position of a place on the surface (lat, lon in degrees)
    site(lat, lon, h = 0) {
      const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon);
      // three.js sphere uv: u = 0.5 + atan2(-z... ) -- use the geometry's mapping: x = -cos(phi) sin(theta)... sample directly
      const v = new THREE.Vector3(-Math.cos(la) * Math.cos(lo + Math.PI), Math.sin(la), Math.cos(la) * Math.sin(lo + Math.PI)).multiplyScalar(R + h);
      sphere.updateMatrixWorld(true);
      return v.applyMatrix4(sphere.matrixWorld);
    },
  };
}
