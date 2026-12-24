// scenes/3d/lib/finger.js -- the tip of a little finger (1 unit = 1 mm), nail up, with a drop of sea water on the nail.
//   buildFinger(renderer) -> { scene, seat (where the jellyfish floats inside the drop), update(t) }
// The finger lies along +z towards the camera, as if it were your own: nail 9.6 mm wide, drop 9 mm, jellyfish about 3 mm.
import * as THREE from 'three';
import { roundCone, smin, smax } from './sdf.js';
import { meshSparse } from './mesh.js';
import { patch } from './common.js';
import { makeEnv, backdrop, lamp } from './env.js';

const cl = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const NW = 4.75, Z0 = -6.6, Z1 = 5.0;                                  // nail: half width, free edge, cuticle
const nailY = (x, z) => 5.05 - x * x * 0.066 - 0.0009 * x ** 4 - 0.010 * (z - 1.5) ** 2 - (z < -4 ? 0.03 * (z + 4) ** 2 : 0);
/** signed distance (in plan) to the nail's outline: a rounded front and a rounder cuticle */
function outline(x, z) { const w = NW * (1 - 0.018 * (z + 1)); const f = Math.sqrt((x / w) ** 2 * 0.55 + 1e-9); const zf = Z0 + 1.7 * (x / w) ** 2 * 0.9, zc = Z1 - 2.6 * Math.pow(Math.abs(x) / w, 2.4); void f; return Math.max(Math.abs(x) - w, zf - z, z - zc); }
export function buildFinger(renderer) {
  const scene = new THREE.Scene(), warm = { top: '#4A3A2E', mid: '#2A1F17', low: '#120C08', boxes: [[[-0.5, 0.9, -0.4], 0.30, '#FFF1DE', 5], [[0.9, 0.35, -0.5], 0.24, '#FFD9B0', 3.4], [[0.1, 0.5, 1], 0.5, '#CBB79F', 0.5]] };
  scene.environment = makeEnv(renderer, warm); scene.environmentIntensity = 0.55;
  scene.add(backdrop({ top: '#2B2019', mid: '#3A2A1E', low: '#0F0A07', boxes: [[[-0.10, -0.42, -1], 0.05, '#D8B48C', 0.30], [[0.12, -0.50, -1], 0.038, '#E9D2B4', 0.32], [[-0.13, -0.66, -1], 0.056, '#8A6546', 0.42], [[0.06, -0.36, -1], 0.030, '#C79B70', 0.34], [[0.17, -0.72, -1], 0.050, '#B78A62', 0.34], [[-0.24, -0.52, -1], 0.044, '#C79B70', 0.30], [[0.28, -0.58, -1], 0.060, '#8E6646', 0.40], [[0.00, -0.58, -1], 0.034, '#A9764C', 0.34], [[-0.30, -0.80, -1], 0.05, '#D9B68F', 0.28], [[0.30, -0.92, -1], 0.046, '#B98B62', 0.32], [[-0.18, -0.30, -1], 0.04, '#8E6646', 0.36]] }));
  const key = lamp('#FFEFDC', 2.5, [-16, 34, -14], 17), rim = new THREE.DirectionalLight('#FFD2A6', 1.5); rim.position.set(30, 14, -22); scene.add(key, rim, new THREE.HemisphereLight('#BFA88E', '#3A2417', 0.35));
  // ---- the finger as a distance field: pad, joint, folds of skin around the nail, creases over the joint
  const pad = roundCone([0, -1.0, 0.2], [0, -0.7, 14], 6.0, 7.0), joint = roundCone([0, -0.8, 14], [0, -1.6, 46], 7.05, 7.7);
  const f = (x, y, z) => {
    const yy = y > -1 ? -1 + (y + 1) * 1.06 : y; let d = smin(pad(x, yy, z), joint(x, yy, z), 3);
    const o = outline(x, z), ny = nailY(x, z);                          // the folds stand up around the nail and roll over its edge
    const ridge = Math.sqrt((o - 0.55) ** 2 + (y - (ny - 0.22 + (z > 2 ? 0.10 * ss(2, 5, z) : 0))) ** 2) - (0.62 + 0.10 * ss(1, 5, z)); if (z > -4.4) d = smin(d, ridge + 0.9 * ss(-2.2, -4.4, z), 1.1);
    d = smax(d, -smax(o + 0.02, -(y - ny + 0.10), 0.12), 0.22);          // the bed the nail lies in
    const c = z - 14.6, cr = Math.exp(-(((x) / 6.4) ** 4)) * ss(-1, 3, y); d += cr * (0.20 * Math.exp(-(((c + 0.12 * Math.sin(x * 0.9)) / 0.33) ** 2)) + 0.15 * Math.exp(-(((c - 1.5 - 0.15 * Math.sin(x * 1.1 + 1)) / 0.28) ** 2)) + 0.13 * Math.exp(-(((c + 1.7 + 0.10 * Math.sin(x * 1.3)) / 0.26) ** 2)) + 0.10 * Math.exp(-(((c - 3.0 - 0.2 * Math.sin(x * 0.7)) / 0.25) ** 2)) - 0.16 * Math.exp(-((c / 3.6) ** 2)));
    return d;
  };
  const { geo } = meshSparse(f, [[-10, -9.6, -8], [10, 8, 34]], 0.17);
  const wrapSkin = { '#include <lights_fragment_end>': `#include <lights_fragment_end>
      { vec3 Ls = normalize((viewMatrix * vec4(-16., 34., -14., 0.)).xyz); float nl = dot(normal, Ls); float w = smoothstep(-.35, .25, nl) * (1. - smoothstep(.05, .55, nl)); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.80, .32, .19) * w * .40; float rimK = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.95, .50, .33) * rimK * .32; }` };
  const skin = new THREE.Mesh(geo, patch(new THREE.MeshPhysicalMaterial({ roughness: 0.52, clearcoat: 0.10, clearcoatRoughness: 0.45, specularIntensity: 0.6 }), { vHead: 'varying vec3 vP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position;' },
    fHead: `varying vec3 vP; vec2 vorS(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), k = i + o, q = o + vec2(h21(k), h21(k + 31.7)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(sqrt(a), sqrt(b) - sqrt(a)); }
      float skH(vec3 p, float fw){ vec2 q = vec2(atan(p.x, p.y + 1.) * 6.5, p.z); float fine = 1. - smoothstep(.2, .8, fw * 5.); vec2 v = vorS(q * vec2(4.6, 3.1) + .5 * vnoise(q * 2.)); float h = smoothstep(0., .30, v.y) * .0085 * fine; v = vorS(q * vec2(9.3, 6.4)); h += smoothstep(0., .3, v.y) * .004 * (1. - smoothstep(.2, .8, fw * 9.)); h += .030 * vnoise(q * vec2(.7, 2.2)); h -= .022 * smoothstep(.72, .95, vnoise(q * vec2(.6, 4.5) + 9.)); return h; }`,
    frag: { '#include <color_fragment>': `{ float n = fbm(vP.xz * .35 + 4.), m = vnoise3(vP * 2.4); vec3 a = mix(vec3(.30, .150, .092), vec3(.43, .245, .160), n * .8 + .2 * m); float tip = smoothstep(2., -7., vP.z), jo = exp(-pow((vP.z - 15.) / 4.5, 2.)); a = mix(a, vec3(.45, .205, .135), tip * .45 + jo * .30); a *= .90 + .2 * vnoise3(vP * 7.); diffuseColor.rgb = a; }`,
      '#include <normal_fragment_maps>': `{ float fw = length(fwidth(vP)); float h = skH(vP, fw); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g * 1.3); }`, ...wrapSkin } }));
  skin.castShadow = skin.receiveShadow = true; scene.add(skin);
  // ---- the nail: a curved plate with a free edge, moon and fine ridges; wet and lit through the drop
  const nu = 60, nv = 80, P = [], UV = [], I = []; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const x0 = (j / nu * 2 - 1), w = NW + 0.10, zf = Z0 + 1.0 * x0 * x0 + 1.9 * x0 ** 6 + 0.05, zc = Z1 - 2.6 * Math.pow(Math.abs(x0), 2.4) + 0.35, z = zf + (zc - zf) * (i / nv), x = x0 * w * (1 - 0.018 * (z + 1)); const e = Math.min(i / nv * 14, 1); P.push(x, nailY(x, z) + 0.07 * Math.sqrt(1 - (1 - e) ** 2) - (i === 0 ? 0.28 : 0), z); UV.push(x0, i / nv); if (i < nv && j < nu) { const k = i * (nu + 1) + j; I.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); } }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); ng.setIndex(I); ng.computeVertexNormals();
  const DR = 4.05, DH = 3.75, DC = new THREE.Vector3(0, 0, -0.9), DU = { uDC: { value: DC }, uT: { value: 0 } };
  const nail = new THREE.Mesh(ng, patch(new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.16, side: THREE.DoubleSide }), { uniforms: DU, vHead: 'varying vec3 vP; varying vec2 vQ;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position; vQ = uv;' }, fHead: 'varying vec3 vP; varying vec2 vQ; uniform vec3 uDC; uniform float uT;',
    frag: { '#include <color_fragment>': `{ vec3 a = mix(vec3(.50, .265, .200), vec3(.58, .345, .265), vnoise(vQ * vec2(3., 4.))); a = mix(a, vec3(.72, .57, .48), smoothstep(.10, .02, length((vQ - vec2(0., 1.06)) * vec2(.42, 1.)) - .20)); a = mix(a, vec3(.74, .65, .55), smoothstep(.165, .135, vQ.y + .02 * vQ.x * vQ.x)); a = mix(a, vec3(.70, .36, .27), smoothstep(.80, 1., abs(vQ.x)) * .5); a *= .96 + .07 * vnoise(vec2(vQ.x * 60., vQ.y * 2.));
        vec2 q = (vP.xz - uDC.xz); float r = length(q) / ${DR.toFixed(2)}; float in_ = smoothstep(1.03, .97, r); a = mix(a, a * vec3(.74, .62, .56), in_); diffuseColor.rgb = a;
        // light gathered by the drop: a bright crescent on the side away from the lamp
        vec2 l = normalize(vec2(.42, .55)); float cr = smoothstep(.34, .0, abs(length(q / ${DR.toFixed(2)} - l * .22) - .56)) * smoothstep(.25, .95, dot(normalize(q + 1e-4), l)); totalCaus = in_ * cr * (.8 + .4 * vnoise(q * 2.2 + vec2(uT * .8, -uT * .6))); float sh = smoothstep(1.22, 1., r) * (1. - in_); diffuseColor.rgb *= 1. - .30 * sh; }`,
      '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1., .74, .55) * totalCaus * .42;' } }));
  nail.material.customProgramCacheKey = () => 'nail1'; { const o = nail.material.onBeforeCompile; nail.material.onBeforeCompile = (s) => { o(s); s.fragmentShader = s.fragmentShader.replace('uniform vec3 uDC;', 'uniform vec3 uDC; float totalCaus = 0.;'); }; } nail.receiveShadow = true; scene.add(nail);
  // ---- the drop: clear water; only its skin shows (reflections, a dark line at the rim, the bright far side)
  const dn = 96, dm = 48, DP = [], DI = []; for (let i = 0; i <= dm; i++) for (let j = 0; j <= dn; j++) { const a = j / dn * Math.PI * 2, s = i / dm, th = s * 1.72, R = Math.pow(Math.sin(Math.min(th, Math.PI / 2)), 0.92) * (th > Math.PI / 2 ? 1 - 0.55 * (1 - Math.cos(th - Math.PI / 2)) : 1), c = Math.cos(th), x = Math.cos(a) * R * DR, z = DC.z + Math.sin(a) * R * DR * 1.02, base = nailY(x, z); DP.push(x, base + 0.06 + (c > 0 ? 0.52 + (DH - 0.52) * Math.pow(c, 0.92) - (nailY(x, z) - 5.0) * Math.pow(c, 0.5) : 0.52 * (1 - cl(-c / 0.149))), z); if (i < dm && j < dn) { const k = i * (dn + 1) + j; DI.push(k, k + 1, k + dn + 1, k + 1, k + dn + 2, k + dn + 1); } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(DP, 3)); dg.setIndex(DI); dg.computeVertexNormals();
  const drop = new THREE.Mesh(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: DU.uT }, vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW, vN; uniform float uT;
      vec3 env(vec3 d){ vec3 c = mix(vec3(.030, .020, .013), vec3(.10, .072, .052), smoothstep(-.1, .9, d.y)); vec3 k = normalize(vec3(-.42, .80, -.42)); vec3 a = normalize(cross(k, vec3(0., 0., 1.))), b = cross(k, a); vec2 q = vec2(dot(d, a), dot(d, b)) / max(dot(d, k), .01); float w = smoothstep(.40, .34, abs(q.x)) * smoothstep(.52, .46, abs(q.y)) * step(0., dot(d, k)); w *= 1. - .8 * smoothstep(.035, .02, min(abs(q.x), abs(q.y))); c += vec3(6., 5.5, 4.8) * w; c += vec3(3.2, 2.3, 1.5) * smoothstep(.93, .97, dot(d, normalize(vec3(.9, .35, -.5)))); return c; }
      void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float nv = dot(N, V), F = .02 + .98 * pow(1. - nv, 5.); vec3 r = env(reflect(-V, N)) * F; float edge = smoothstep(.42, .05, nv); vec3 bend = env(refract(-V, N, .75)); vec3 c = r + bend * edge * .22 + vec3(.30, .20, .14) * pow(1. - nv, 2.5) * .5; gl_FragColor = vec4(min(c, vec3(24.)), edge * .55); }` })); drop.renderOrder = 80; scene.add(drop);
  return { scene, seat: new THREE.Vector3(0, nailY(0, DC.z) + 1.35, DC.z), update(t) { DU.uT.value = t; } };
}
