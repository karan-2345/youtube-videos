// scenes/3d/lib/life.js -- life at -80 °C:
//   a polar worker in a red quilted suit (hood with a fur ruff, goggles, mittens, padded boots) on a small rig of
//   groups, with poses for holding a torch and throwing a pot of boiling water;
//   the throw: hot water fanning out of the pot and flashing into a glittering cloud of ice crystals that drifts away;
//   a frosted fuel drum on a cradle whose tap oozes diesel thick as jelly into a pan;
//   a frosted steel pipe in a vice that snaps under a hammer, with flying shards and a puff of frost.
import * as THREE from 'three';
import { patch, mulberry, NOISE } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

function suitMat(hex, { quilt = 0.11, rough = 0.62 } = {}) {
  return patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: 0, envMapIntensity: 0.6 }), {
    uniforms: { uQ: { value: quilt } },
    vHead: 'varying vec3 vOp;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOp = position;' },
    fHead: 'varying vec3 vOp; uniform float uQ;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float wv = vnoise(vOp.xy * 900.) * 0.5 + vnoise(vOp.zy * 900.) * 0.5;
        diffuseColor.rgb *= 0.9 + 0.14 * wv;
        float frostS = smoothstep(0.55, 0.85, fbm(vOp.xz * 40. + vOp.y * 30.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.9, 0.97), frostS * 0.35);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        if (uQ > 0.){ float q = sin(vOp.y * 6.2831 / uQ); normal = normalize(normal + (viewMatrix * vec4(0., q * 0.5, 0., 0.)).xyz * (1. - abs(q)) ); }`,
    },
  });
}

export function buildPerson() {
  const root = new THREE.Group();
  const red = suitMat('#C42A1F'), navy = suitMat('#1D2738', { quilt: 0.0, rough: 0.75 }), boot = suitMat('#E9E6DE', { quilt: 0.0, rough: 0.5 });
  const fur = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#C9B79A'), roughness: 0.95 }), {
    vHead: 'varying vec3 vOp;' + NOISE, vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOp = position; transformed += normal * 0.018 * (vnoise(position.xy * 160.) + vnoise(position.zy * 140.) - 0.6);' },
    fHead: 'varying vec3 vOp;', frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.6 + 0.6 * vnoise(vOp.xz * 300. + vOp.y * 200.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.), 0.3 * smoothstep(0.6, 0.9, vnoise(vOp.xy * 120.)));' },
  });
  const refl = new THREE.MeshStandardMaterial({ color: '#B8BEC6', roughness: 0.25, metalness: 0.8 });
  const lens = new THREE.MeshStandardMaterial({ color: '#E08A2A', roughness: 0.05, metalness: 0.9, envMapIntensity: 3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#0B0D12', roughness: 0.8 });
  const M = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const J = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
  const hips = J(root, 0, 0.95, 0);
  const spine = J(hips, 0, 0.08, 0);
  // parka body: a lathe that flares at the hem
  const prof = [[0.0, -0.42], [0.2, -0.42], [0.235, -0.36], [0.215, -0.15], [0.205, 0.05], [0.225, 0.25], [0.21, 0.38], [0.15, 0.47], [0.08, 0.5], [0, 0.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = M(new THREE.LatheGeometry(prof, 28), red, spine, 0, 0.12, 0); torso.scale.set(1, 1, 0.78);
  const zip = M(new THREE.BoxGeometry(0.012, 0.82, 0.01), refl, spine, 0, 0.12, 0.175);
  for (const y of [-0.05, 0.12]) { const b = M(new THREE.TorusGeometry(0.212, 0.012, 6, 28), refl, spine, 0, y, 0); b.rotation.x = Math.PI / 2; b.scale.set(1, 0.78, 1); }
  const chest = J(spine, 0, 0.4, 0);
  const neck = J(chest, 0, 0.1, 0);
  const head = J(neck, 0, 0.12, 0.0);
  const hood = M(new THREE.SphereGeometry(0.155, 24, 16), red, head, 0, 0.02, -0.01); hood.scale.set(1, 1.12, 1.08);
  const face = M(new THREE.SphereGeometry(0.1, 20, 12), dark, head, 0, 0.0, 0.07); face.scale.set(0.95, 1.1, 0.6);
  const ruff = M(new THREE.TorusGeometry(0.115, 0.045, 12, 30), fur, head, 0, 0.0, 0.1); ruff.scale.set(1, 1.2, 0.8);
  const gog = M(new THREE.CapsuleGeometry(0.035, 0.1, 4, 12), lens, head, 0, 0.03, 0.115); gog.rotation.z = Math.PI / 2; gog.scale.set(1, 1, 0.6);
  // arms
  const arm = (s) => {
    const sh = J(chest, s * 0.215, 0.0, 0);
    M(new THREE.SphereGeometry(0.09, 16, 12), red, sh);
    const up = J(sh, 0, 0, 0); M(cap(0.075, 0.2), red, up, 0, -0.15, 0);
    M(new THREE.TorusGeometry(0.075, 0.01, 6, 20), refl, up, 0, -0.1, 0).rotation.x = Math.PI / 2;
    const el = J(up, 0, -0.3, 0); const fo = M(cap(0.068, 0.18), red, el, 0, -0.13, 0);
    const hand = J(el, 0, -0.29, 0); M(new THREE.SphereGeometry(0.065, 14, 10), navy, hand).scale.set(1, 1.25, 0.9);
    return { sh, up, el, hand };
  };
  const R = arm(-1), Lf = arm(1);
  // legs
  const leg = (s) => {
    const hp = J(hips, s * 0.11, -0.02, 0);
    const th = J(hp, 0, 0, 0); M(cap(0.095, 0.3), navy, th, 0, -0.22, 0);
    const kn = J(th, 0, -0.45, 0); M(cap(0.085, 0.3), navy, kn, 0, -0.2, 0);
    const ft = J(kn, 0, -0.42, 0); const b = M(new THREE.CapsuleGeometry(0.075, 0.14, 4, 12), boot, ft, 0, -0.04, 0.05); b.rotation.x = Math.PI / 2; b.scale.set(1.15, 1, 1.05);
    return { hp, th, kn, ft };
  };
  const LL = leg(-1), LR = leg(1);
  // the pot of boiling water (right hand) and a torch (left)
  const metal = new THREE.MeshStandardMaterial({ color: '#AEB4BA', roughness: 0.3, metalness: 1 });
  const pot = new THREE.Group(); R.hand.add(pot); pot.position.set(0, -0.06, 0.08);
  M(new THREE.CylinderGeometry(0.1, 0.085, 0.13, 24, 1, true), metal, pot, 0, 0, 0.12).material.side = THREE.DoubleSide;
  M(new THREE.CircleGeometry(0.085, 24), metal, pot, 0, -0.065, 0.12).rotation.x = Math.PI / 2;
  M(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), dark, pot, 0, 0, 0.0).rotation.x = Math.PI / 2;
  const water = M(new THREE.CircleGeometry(0.093, 24), new THREE.MeshStandardMaterial({ color: '#9CC8E8', roughness: 0.05, metalness: 0.2, emissive: new THREE.Color('#203040') }), pot, 0, 0.03, 0.12); water.rotation.x = -Math.PI / 2;
  const torchG = new THREE.Group(); Lf.hand.add(torchG); torchG.position.set(0, -0.05, 0.03);
  M(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 12), dark, torchG, 0, 0, 0.08).rotation.x = Math.PI / 2;
  const tl = M(new THREE.CircleGeometry(0.024, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(10, 9, 7) }), torchG, 0, 0, 0.181);

  const E = (o, x, y, z) => o.rotation.set(x, y, z);
  function pose(name, k = 0) {
    for (const j of [hips, spine, chest, neck, head, R.sh, R.up, R.el, Lf.sh, Lf.up, Lf.el, LL.th, LL.kn, LR.th, LR.kn, LL.ft, LR.ft]) j.rotation.set(0, 0, 0);
    hips.position.y = 0.95;
    E(LL.th, 0.05, 0, 0.04); E(LR.th, -0.05, 0, -0.04); E(LL.kn, 0.06, 0, 0); E(LR.kn, 0.06, 0, 0);
    E(Lf.up, 0.1, 0, 0.18); E(R.up, 0.1, 0, -0.18); E(Lf.el, -0.3, 0, 0); E(R.el, -0.3, 0, 0);
    pot.visible = name === 'throw'; torchG.visible = name === 'torch';
    if (name === 'torch') {
      // reading the thermometer: left arm raised with the torch, head tilted down a little
      E(Lf.up, -1.25, 0.2, 0.15); E(Lf.el, -0.55, 0, 0); E(Lf.hand, 0.2, 0, 0); E(head, 0.18 + 0.03 * Math.sin(k * 6.28), -0.15, 0);
      E(R.up, 0.15, 0, -0.2);
    }
    if (name === 'throw') {
      // k: 0 hold, 0.35 wound back, 0.55 release (pot swung forward and up), 1 follow-through
      const back = smooth(0.0, 0.35, k) * (1 - smooth(0.38, 0.55, k));
      const fwd = smooth(0.38, 0.58, k);
      const fol = smooth(0.58, 1.0, k);
      const sw = -1.9 * fwd + 0.9 * back - 0.25 * fol;               // shoulder pitch: back is +, forward/up is -
      E(R.up, sw, 0.1, -0.25 - 0.2 * fwd);
      E(R.el, -0.35 + 0.25 * fwd, 0, 0);
      E(R.hand, -0.6 * fwd + 0.5 * back, 0, 0);
      E(spine, 0.12 * back - 0.18 * fwd, 0.35 * back - 0.25 * fwd, 0);
      E(Lf.up, 0.4 * fwd - 0.3 * back, 0, 0.4);
      E(LL.th, -0.25, 0, 0.06); E(LR.th, 0.2 + 0.1 * fwd, 0, -0.06); E(LR.kn, 0.25, 0, 0); E(LL.kn, 0.1, 0, 0);
      hips.position.y = 0.93 - 0.03 * back;
      E(head, -0.1 * fwd, 0, 0);
    }
  }
  pose('stand');
  return { group: root, pose, pot, potMouth: () => pot.localToWorld(V3(0, 0.07, 0.12)), torchTip: () => torchG.localToWorld(V3(0, 0, 0.19)), torchDir: () => { const a = torchG.localToWorld(V3(0, 0, 0)), b = torchG.localToWorld(V3(0, 0, 1)); return b.sub(a).normalize(); } };
}

/** The throw: n droplets leave the pot mouth between t0 and t0+spread along `dir`; each flashes to ice after a short
 *  flight and blooms into a puff that drifts downwind and fades. Positions are a closed-form function of time. */
export function buildIceCloud({ n = 5200, seed = 4 } = {}) {
  const r = mulberry(seed);
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    // release delay, speed factor, spread angles; flash delay, puff size, brightness, drift
    a[i * 4] = Math.pow(r(), 1.4) * 0.22; a[i * 4 + 1] = 0.55 + r() * 0.65; a[i * 4 + 2] = (r() - 0.5) * 0.9; a[i * 4 + 3] = (r() - 0.5) * 0.55;
    b[i * 4] = 0.05 + Math.pow(r(), 2) * 0.35; b[i * 4 + 1] = r(); b[i * 4 + 2] = r(); b[i * 4 + 3] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('ra', new THREE.BufferAttribute(a, 4)); geo.setAttribute('rb', new THREE.BufferAttribute(b, 4));
  const U = { uT: { value: -1 }, uO: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(1, 0.6, 0) }, uSide: { value: new THREE.Vector3(0, 0, 1) },
    uSpeed: { value: 6.5 }, uWind: { value: new THREE.Vector3(0.9, 0.05, 0.3) }, uH: { value: 1080 * 1.5 / 2 / Math.tan(18 * Math.PI / 180) },
    uLP: { value: new THREE.Vector3() }, uLC: { value: new THREE.Vector3(1, 0.8, 0.55) }, uAmb: { value: 0.25 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 ra, rb; uniform float uT, uSpeed, uH, uAmb; uniform vec3 uO, uDir, uSide, uWind, uLP, uLC;
      varying vec4 vC; varying float vSoft;
      void main(){
        float t = uT - ra.x;
        if (t <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec4(0.); return; }
        vec3 up = vec3(0., 1., 0.);
        vec3 d = normalize(uDir + uSide * ra.z + up * ra.w);
        float v0 = uSpeed * ra.y;
        // flight with drag (k) and gravity, then the puff drifting downwind
        float k = mix(1.2, 3.8, rb.y);
        float s = (1. - exp(-k * t)) / k;
        vec3 p = uO + d * v0 * s + vec3(0., -4.9, 0.) * t * t * (1. - smoothstep(rb.x, rb.x + 0.4, t)) * 0.6 + uWind * max(t - rb.x, 0.) * (0.6 + rb.z);
        p += vec3(sin(t * 3. + rb.w * 20.), sin(t * 2.3 + rb.z * 14.) * 0.6, cos(t * 2.7 + rb.y * 17.)) * 0.12 * smoothstep(0., 1.5, t);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float flash = smoothstep(rb.x, rb.x + 0.12, t);                 // water -> ice
        float grow = mix(0.012, 0.09 + 0.16 * rb.y, smoothstep(rb.x, rb.x + 0.9, t)) * (1. + 0.4 * t);
        float fade = 1. - smoothstep(1.6 + 2. * rb.w, 4.5 + 2. * rb.w, t);
        float dl = length(p - uLP);
        vec3 L = vec3(uAmb) + uLC * 3.2 / (1. + dl * dl * 0.02);
        vec3 water = vec3(0.55, 0.75, 0.95) * 0.6;
        vec3 ice = vec3(0.95, 0.97, 1.0);
        float glint = pow(max(0., sin(t * (20. + 30. * rb.z) + rb.w * 60.)), 24.) * 4. * flash;
        float a = mix(0.25, 0.09, flash) * fade / (1. + grow * 6.);
        vC = vec4(mix(water, ice, flash) * L * (1. + glint), a);
        vSoft = flash;
        float px = grow * uH / max(-mv.z, 0.1);
        gl_PointSize = -mv.z < 0.2 ? 0. : clamp(px, 1., 140.);
      }`,
    fragmentShader: /* glsl */`
      varying vec4 vC; varying float vSoft;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float r2 = dot(c, c) * 4.;
        float a = mix(exp(-r2 * 6.), exp(-r2 * 2.2), vSoft) * vC.a;
        gl_FragColor = vec4(vC.rgb, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 6;
  return { pts, U };
}

/** Steam rising from the pot (soft puffs, periodic). */
export function buildSteam({ n = 220, seed = 9 } = {}) {
  const r = mulberry(seed), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('ra', new THREE.BufferAttribute(a, 4));
  const U = { uT: { value: 0 }, uO: { value: new THREE.Vector3() }, uK: { value: 1 }, uH: { value: 1080 * 1.5 / 2 / Math.tan(18 * Math.PI / 180) }, uCol: { value: new THREE.Vector3(1, 0.9, 0.8) }, uScale: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 ra; uniform float uT, uK, uH, uScale; uniform vec3 uO, uCol; varying float vA; varying vec3 vCc;
      void main(){
        float life = 1.6 + ra.x * 1.4;
        float tt = mod(uT * 0.7 + ra.y * life, life);
        vec3 p = uO + uScale * vec3((ra.z - 0.5) * 0.08 + tt * 0.25 * (ra.w - 0.3), tt * 0.35, (ra.w - 0.5) * 0.08 + sin(tt * 3. + ra.x * 9.) * 0.05);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vA = uK * smoothstep(0., 0.3, tt) * (1. - smoothstep(0.5, 1., tt / life)) * 0.05;
        vCc = uCol;
        gl_PointSize = -mv.z < 0.2 ? 0. : clamp(uScale * (0.05 + tt * 0.12) * uH / -mv.z, 1., 120.);
      }`,
    fragmentShader: 'varying float vA; varying vec3 vCc; void main(){ vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 10.) * vA; gl_FragColor = vec4(vCc, a); }',
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return { pts, U };
}

// ---------------------------------------------------------------- diesel like jelly
export function buildDrum() {
  const g = new THREE.Group();
  const paint = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#2A5A8C'), roughness: 0.45, metalness: 0.5 }), {
    vHead: 'varying vec3 vOp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOp = position;' }, fHead: 'varying vec3 vOp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float fr = smoothstep(0.4, 0.75, fbm(vOp.xy * 14. + vOp.z * 9.) * 0.7 + 0.3 * fbm(vOp.zx * 40.));
      diffuseColor.rgb *= 0.75 + 0.4 * fbm(vOp.xz * 6.);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0), fr * 0.85);`,
    '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.85, fr);' },
  });
  const steel = new THREE.MeshStandardMaterial({ color: '#7D848C', roughness: 0.35, metalness: 1 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 48, 1), paint); drum.rotation.z = Math.PI / 2; drum.position.y = 0.62; drum.castShadow = true; g.add(drum);
  for (const x of [-0.42, -0.15, 0.15, 0.42]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.012, 8, 48), paint); r.rotation.y = Math.PI / 2; r.position.set(x, 0.62, 0); g.add(r); }
  for (const x of [-0.3, 0.3]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.6), steel); c.position.set(x, 0.18, 0); c.castShadow = true; g.add(c); }
  // tap on the end cap
  const tap = new THREE.Group(); tap.position.set(0.45, 0.48, 0.0); g.add(tap);
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 16), steel); tb.rotation.z = Math.PI / 2; tb.position.x = 0.03; tap.add(tb);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.08, 16), steel); sp.position.set(0.065, -0.04, 0); tap.add(sp);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.12), new THREE.MeshStandardMaterial({ color: '#C21E1E', roughness: 0.5 })); lever.position.set(0.05, 0.035, 0.03); tap.add(lever);
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.06, 32, 1, true), steel); pan.material = steel.clone(); pan.material.side = THREE.DoubleSide; pan.position.set(0.515, 0.03, 0); g.add(pan);
  const panB = new THREE.Mesh(new THREE.CircleGeometry(0.14, 32), steel); panB.rotation.x = -Math.PI / 2; panB.position.set(0.515, 0.003, 0); g.add(panB);
  // the goo: a lathe re-shaped each frame (a thick neck from the spout to a hanging drop), and a heap in the pan
  const gooMat = patch(new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#C8892A'), roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color('#FFE0A0'), emissive: new THREE.Color('#3A1C02') }), {
    vHead: 'varying vec3 vOp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOp = position;' }, fHead: 'varying vec3 vOp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float wax = smoothstep(0.45, 0.8, fbm(vOp.xy * 60. + vOp.z * 40.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.85, 0.62), wax * 0.6);` },
  });
  const N = 40, prof = [];
  for (let i = 0; i <= N; i++) prof.push(new THREE.Vector2(0.01, -i / N));
  const gooGeo = new THREE.LatheGeometry(prof, 28);
  const goo = new THREE.Mesh(gooGeo, gooMat); goo.position.set(0.515, 0.44, 0); goo.castShadow = true; g.add(goo);
  const heap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16), gooMat); heap.position.set(0.515, 0.012, 0); g.add(heap);
  function setGoo(k) {
    // k 0..1: the neck stretches, a drop forms and sags; the heap grows
    const len = 0.1 + 0.3 * k, drop = 0.03 + 0.022 * k;
    const p = gooGeo.attributes.position, segs = 29;
    for (let i = 0; i <= N; i++) {
      const u = i / N, y = -u * len;
      const neck = 0.016 * (1 - u) + 0.006 + 0.004 * Math.sin(u * 20 + k * 6);
      const bulb = drop * Math.sqrt(Math.max(0, 1 - Math.pow((u - (1 - drop * 1.2 / len)) / (drop * 1.2 / len), 2)));
      const r = Math.max(neck, bulb, 0.0005);
      for (let j = 0; j < segs; j++) {
        const idx = j * (N + 1) + i;
        const a = (j / (segs - 1)) * Math.PI * 2;
        p.setXYZ(idx, Math.sin(a) * r, y, Math.cos(a) * r);
      }
    }
    p.needsUpdate = true; gooGeo.computeVertexNormals();
    heap.scale.set(0.9 + 0.3 * k, 0.25 + 0.25 * k, 0.9 + 0.3 * k);
  }
  setGoo(0);
  return { group: g, setGoo, tap };
}

// ---------------------------------------------------------------- metal that cracks
export function buildPipe() {
  const g = new THREE.Group();
  const steelF = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#8A9198'), roughness: 0.38, metalness: 1 }), {
    vHead: 'varying vec3 vOp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOp = position;' }, fHead: 'varying vec3 vOp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float fr = smoothstep(0.42, 0.78, fbm(vOp.xz * 30. + vOp.y * 24.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), fr * 0.9);`,
    '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.9, fr); ',
    '#include <metalnessmap_fragment>': '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0., fr);' },
  });
  const fresh = new THREE.MeshStandardMaterial({ color: '#C8CDD2', roughness: 0.55, metalness: 1 });
  // two halves with a jagged break at x = 0
  const half = (s) => {
    const geo = new THREE.CylinderGeometry(0.045, 0.045, 0.6, 40, 24, false);
    geo.rotateZ(Math.PI / 2); geo.translate(s * 0.3, 0, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (Math.abs(x) < 0.03) { const a = Math.atan2(z, y); p.setX(i, 0.012 * Math.sin(a * 5) + 0.006 * Math.sin(a * 13 + 1) + s * 0.0005); }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, [steelF, fresh, fresh]); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m); g.add(grp); return grp;
  };
  const A = half(-1), B = half(1);
  // the vice jaws holding the left half, and a hammer
  const dark = new THREE.MeshStandardMaterial({ color: '#2B3036', roughness: 0.5, metalness: 0.7 });
  const vice = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), dark); vice.position.set(-0.42, -0.05, 0); vice.castShadow = true; g.add(vice);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.6), new THREE.MeshStandardMaterial({ color: '#3A2E24', roughness: 0.9 })); bench.position.set(-0.2, -0.19, 0); bench.receiveShadow = true; g.add(bench);
  const hammer = new THREE.Group(); g.add(hammer);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.16), dark); hh.position.set(0, 0.42, 0); hammer.add(hh);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 10), new THREE.MeshStandardMaterial({ color: '#6B4426', roughness: 0.7 })); hd.position.set(0, 0.21, 0); hammer.add(hd);
  hammer.position.set(0.08, 0.06, 0.0);
  // shards
  const r = mulberry(3), shards = [];
  const sg = new THREE.TetrahedronGeometry(0.008, 0);
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(sg, fresh); m.castShadow = true; g.add(m);
    shards.push({ m, v: V3((r() - 0.5) * 1.2, 0.6 + r() * 1.4, (r() - 0.2) * 1.0), w: V3(r() * 20, r() * 20, r() * 20), s: 0.15 + r() * 0.45 });
  }
  function set(k, tHit) {
    // k = seconds from the hit (negative before it)
    hammer.rotation.z = k < 0 ? lerpN(-1.3, 0.0, clamp01(1 + k / 0.35) ** 2) : -0.1 * Math.exp(-k * 6) - 0.25 * smooth(0.05, 0.6, k);
    const sep = k > 0 ? smooth(0, 0.5, k) : 0;
    B.position.set(0.02 * sep, -0.12 * sep * sep, 0.03 * sep); B.rotation.set(0.0, 0.1 * sep, -0.35 * sep);
    A.rotation.z = 0.04 * sep;
    for (const s of shards) {
      s.m.visible = k > 0 && k < 1.2;
      const tt = Math.max(0, k);
      s.m.position.set(s.v.x * tt, s.v.y * tt - 4.9 * tt * tt, s.v.z * tt);
      s.m.rotation.set(s.w.x * tt, s.w.y * tt, s.w.z * tt); s.m.scale.setScalar(s.s);
    }
  }
  set(-1);
  return { group: g, set };
}
const lerpN = (a, b, k) => a + (b - a) * k;
