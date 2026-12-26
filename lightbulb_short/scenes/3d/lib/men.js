// scenes/3d/lib/men.js -- the men of the cartel: black suits, crimson ties, leather gloves, and a glowing light bulb for a head.
//   const kit = await loadMen();  kit.suit(n) instanced suits;  kit.man() -> { group, bulb, set({ heat, nod, turn }) };  kit.glove('glove' | 'cup')
import * as THREE from 'three';
import { NOISE, patch } from './common.js';
import { makeBulb, ROOM } from './bulb.js';

export function suitMat({ jacket = '#0c0d11', lapel = '#08080a', shirt = '#efe7e2', tie = '#a30c18', collar = '#f3ece8', glove = '#0a0a0c', stripe = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0, sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color('#34363e'), side: THREE.DoubleSide });
  const C = (c) => new THREE.Color(c);
  return patch(m, { uniforms: { uC: { value: [C(jacket), C(lapel), C(shirt), C(tie), C(collar), C(glove)] }, uStripe: { value: stripe } }, vHead: 'attribute float reg; varying float vR; varying vec3 vQ;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vR = reg; vQ = position;' },
    fHead: 'varying float vR; varying vec3 vQ; uniform vec3 uC[6]; uniform float uStripe; float gRo = .8, gHt = 0.;', frag: {
      '#include <color_fragment>': `#include <color_fragment>
      { int r = int(vR + .5); vec3 p = vQ; float fw = length(fwidth(p)); vec3 c = uC[r]; float n = vnoise3(p * .35);
        if (r == 0) { float k = 1. - smoothstep(.012, .045, fw); float tw = .5 + .5 * sin((p.x + p.y + p.z * .6) * 42.); c *= mix(1., .72 + .5 * tw, k) * (.85 + .3 * n); bool arm = abs(p.x) > 17.5 || p.z > 13.; float u = arm ? atan(p.y - 26., p.x - sign(p.x) * 22.) * 3.6 : p.x * .62; float st = abs(fract(u) - .5); c = mix(c, vec3(.13, .13, .145), uStripe * (arm ? .16 : .50) * smoothstep(.49 - min(fw * .8, .3), .50, st)); gRo = .86; gHt = .012 * tw * k + .03 * vnoise3(p * 2.2); }
        else if (r == 1) { gRo = .42; c *= .9 + .2 * n; } else if (r == 2) { float k = 1. - smoothstep(.02, .06, fw); c *= .93 + .07 * sin(p.x * 60.) * sin(p.y * 60.) * k; if (abs(p.x) < .16) c *= .8; gRo = .7; }
        else if (r == 3) { float d = sin((p.x * .9 + p.y) * 7.5); float k = 1. - smoothstep(.06, .2, fw); c *= mix(1., .80 + .30 * smoothstep(-.2, .2, d), k); gRo = .38; gHt = .01 * d * k; }
        else if (r == 4) gRo = .55; else { float w = vnoise3(p * vec3(3.2, 3.2, 1.6)), g = vnoise3(p * 9.); c *= .7 + .6 * w; gRo = .30 + .22 * g; gHt = .05 * w + .012 * g; }
        diffuseColor.rgb = c; }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = gRo;',
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1); vec3 g = sign(dt) * (dFdx(gHt) * R1 + dFdy(gHt) * R2); normal = normalize(abs(dt) * normal - g); }` } });
}
let KIT = null;
export async function loadMen() {
  if (KIT) return KIT; const J = await (await fetch('/assets/men/men.json')).json(), G = {};
  for (const n of ['suit', 'suitlo', 'glove', 'glovelo', 'cup']) { const B = await (await fetch(`/assets/men/${n}.bin`)).arrayBuffer(), a = J[n], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B, a.pos.off, a.pos.len), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B, a.nor.off, a.nor.len), 3)); g.setAttribute('reg', new THREE.BufferAttribute(new Float32Array(B, a.reg.off, a.reg.len), 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(B, a.idx.off, a.idx.len), 1)); G[n] = g; }
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; }, WR = new THREE.Vector3(...J.wrist);
  const dark = suitMat();
  /** gloves on a suit's wrists, laid on the table in front */
  const gloves = (m = dark, k = 0, lo = false) => { const g = new THREE.Group(); for (const s of [-1, 1]) { const h = mesh(lo ? G.glovelo : G.glove, m); h.position.set(s * (WR.x - 0.6), WR.y - 2.1, WR.z + 1.4); h.rotation.y = -s * (0.42 + 0.12 * Math.sin(k * 2.3 + s)); h.scale.set(s > 0 ? -1 : 1, 1, 1); g.add(h); } return g; };
  KIT = { G, J, dark, gloves, suit: (m = dark) => mesh(G.suit, m), glove: (k = 'glove', m = dark) => mesh(G[k], m),
    man({ lo = false, turns = 60, k = 0, mat = dark, hands = true, scale = 3.05, room = ROOM(), shape = 'pear', light = 0 } = {}) {
      const g = new THREE.Group(), body = mesh(lo ? G.suitlo : G.suit, mat), neck = new THREE.Group(), b = makeBulb({ shape, room, order: 10, coil: { turns, R: 0.10, r: 0.024, seg: 12, ring: 6 } }); g.add(body); if (hands) g.add(gloves(mat, k, lo)); neck.position.set(0, 60.5, 0.4); b.group.scale.setScalar(scale); b.group.position.y = 7.4; neck.add(b.group); g.add(neck); let pl = null; if (light) { pl = new THREE.PointLight('#ffe0d2', 0, 0, 1.15); pl.position.set(0, 7.4 + 6.3 * scale, 0); neck.add(pl); } b.base.traverse((o) => { o.castShadow = true; });
      return { group: g, body, neck, bulb: b, light: pl, set({ heat = 1, nod = 0, turn = 0, tilt = 0, ...o } = {}) { neck.rotation.set(nod, turn, tilt, 'YXZ'); b.set({ heat, ...o }); if (pl) pl.intensity = light * (o.lit ?? Math.pow(Math.max(0, heat), 3.2)); } };
    } };
  return KIT;
}
void NOISE;
