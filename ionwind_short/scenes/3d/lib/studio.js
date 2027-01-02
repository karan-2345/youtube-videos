// scenes/3d/lib/studio.js -- the house studio (kit/look), sized for a machine about 20 units tall: a plain blue-grey wall with a soft pool of light, a plain
// matte floor in the same grey, and the softboxes that satin steel reflects. Nothing in the room has a colour, so the only colours in the film are on the air.
import * as THREE from 'three';
import { mulberry } from './common.js';

/** softer shadows the further the thing that casts them is from the ground (from inksticker_short). Call it before any material compiles. */
export function softShadows() {
  const c = THREE.ShaderChunk.shadowmap_pars_fragment, a = c.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = c.indexOf(') * 0.2;', a); if (a < 0 || b < 0) throw new Error('shadow chunk changed');
  THREE.ShaderChunk.shadowmap_pars_fragment = c.slice(0, a) + `
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize; float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, wide = shadowRadius * texelSize.x, hit = 0., high = 0.;
				for ( int i = 0; i < 7; i ++ ) { vec2 o = shadowCoord.xy + vogelDiskSample( i, 7, phi ) * wide; float h = 1. - texture( shadowMap, vec3( o, shadowCoord.z ) ); hit += h; if ( h > 0. ) high += .10 * h + .30 * ( 1. - texture( shadowMap, vec3( o, shadowCoord.z - .012 ) ) ) + .60 * ( 1. - texture( shadowMap, vec3( o, shadowCoord.z - .045 ) ) ); }
				if ( hit > .001 ) { float r = max( 1.6 * texelSize.x, wide * clamp( high / hit, .05, 1. ) ); shadow = 0.; for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi + 1.3 ) * r, shadowCoord.z ) ); shadow /= 12.; }
` + c.slice(b + ') * 0.2;'.length);
}

const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
export function buildEnv(renderer) {
  const s = new THREE.Scene(), add = (w, h, d, x, y, z, m, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.z = rz; s.add(q); return q; };
  // the wall behind the camera is what every front face reflects: a big soft gradient card with a dark band through it
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 24, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = vP.y / 12.; vec3 c = mix(vec3(.022, .025, .029), vec3(.10, .112, .125), smoothstep(-.9, 1., h));
      if (vP.z > 14.9) { float x = vP.x / 15., g = smoothstep(-.75, .95, h * .85 - x * .45); c = mix(vec3(.022, .025, .030), vec3(.50, .52, .55), g * g); c *= 1. - .80 * smoothstep(.16, .0, abs(h * .9 - x * .5 - .12)); }
      if (vP.y < -11.9) c = vec3(.030, .032, .036); gl_FragColor = vec4(c, 1.); }` })));
  add(.1, 15, 7, -14.6, 2.5, 2, basic('#f4f8ff', 8)); add(.1, 17, 1.5, 14.6, 1, -5, basic('#fff4e8', 11)); add(.1, 9, 2.6, 14.6, 2.5, 6, basic('#f6f8ff', 3.4));   // key box, a warm strip behind right, fill
  add(12, .1, 5, -1, 11.8, 2, basic('#ffffff', 6)); add(2.2, 13, .1, 8.0, 1.5, 14.6, basic('#ffffff', 4.6), .16); add(9, 1.1, .1, -6, 8.5, 14.6, basic('#ffffff', 5), .10);
  add(1.0, 14, .1, -8, 2, -14.6, basic('#e8f0ff', 6)); add(1.0, 14, .1, 7, 2, -14.6, basic('#e8f0ff', 5));
  const g = new THREE.PMREMGenerator(renderer), env = g.fromScene(s, .030, .1, 100).texture; g.dispose(); return env;
}

export function grainTex(seed = 4, n = 256, oct = [6, 14, 40, 96]) {
  const R = mulberry(seed), a = new Uint8Array(n * n * 4), L = oct.map((m) => { const g = Float32Array.from({ length: m * m }, R); return (x, y) => { const fx = x * m, fy = y * m, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[(r % m) * m + p % m]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, x = i / n, y = j / n; for (let c = 0; c < 4; c++) a[k + c] = 255 * L[c](x, y); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}


export const BACK = `uniform float uDim; vec3 back(vec3 d){ float h = d.y; vec3 c = mix(vec3(.0200, .0232, .0268), vec3(.0068, .0082, .0100), smoothstep(-.04, .70, h)); float az = atan(d.x, -d.z);
    c += vec3(.047, .055, .064) * exp(-pow(abs(az + .06) / .80, 2.) - pow(abs(h - .06) / .40, 2.));                      // the pool of light behind the machine
    for (int i = 0; i < 6; i++) { float a = -1.62 + .68 * float(i) + .12 * sin(float(i) * 2.4), w = .055 + .02 * sin(float(i) * 1.7), q = smoothstep(w + .06, w - .03, abs(az - a)) * smoothstep(-.06, .10, h) * smoothstep(.74, .50, h); c += vec3(.030, .035, .041) * q * (.55 + .45 * sin(float(i) * 3.1 + 1.)); }
    return c * uDim; }`;
/** y: the height of the floor. U.uDim: how bright the wall is; F.uFloor: how bright the floor is (it goes down for the views from above) */
export function buildStudio(G, y = -7) {
  const g = new THREE.Group(), U = { uDim: { value: 1 } }, F = { uFloor: { value: 1 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(95, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP; ${BACK} void main(){ gl_FragColor = vec4(back(normalize(vP - cameraPosition)), 1.); }` })); dome.renderOrder = -10; g.add(dome);
  const m = new THREE.MeshStandardMaterial({ color: '#1b1f22', roughness: .80, metalness: 0, envMapIntensity: .55 }); m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, F, { tG: { value: G } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tG; uniform float uFloor; ${BACK}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor += (texture2D(tG, vW.xz * .05).g - .5) * .14 + (texture2D(tG, vW.xz * .21).b - .5) * .08;')
      .replace('#include <opaque_fragment>', '{ float d = length(vW.xz); vec3 v = normalize(vW - cameraPosition); outgoingLight = mix(outgoingLight * uFloor, back(normalize(vec3(v.x, .004, v.z))), smoothstep(9., 34., d)); }\n#include <opaque_fragment>'); };
  const floor = new THREE.Mesh(new THREE.RingGeometry(.01, 92, 96, 10).rotateX(-Math.PI / 2), m); floor.position.y = y; floor.receiveShadow = true; g.add(floor);
  return { group: g, floor, dome, U, F };
}
