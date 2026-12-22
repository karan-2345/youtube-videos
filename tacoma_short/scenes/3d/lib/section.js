// scenes/3d/lib/section.js -- the explainer set: a slice of Gertie's deck seen end-on in a dark navy studio (the
// channel's colours), with the wind drawn as glowing streamlines flowing across it (+z) and the swirls that peel off
// its downstream edge. The streamlines are contours of a stream function: a uniform wind bent round the deck
// (an ellipse that turns with the deck) plus a street of point vortices shed alternately from the top and bottom
// edges and carried downstream. Push arrows on the deck's edges show the wind pushing each twist along.
//   buildSection() -> { group, set({ t, th, shedT, shed, streams, push, pushAmt, sweep }) }
import * as THREE from 'three';
import { patch } from './common.js';
import { HW } from './bridge.js';

const NV = 24;          // vortices drawn at once

export function buildSection() {
  const group = new THREE.Group();
  // ---------------------------------------------------------------- the studio: a curved backdrop with a faint grid
  const back = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; void main(){
      vec3 top = vec3(0.012, 0.016, 0.045), mid = vec3(0.025, 0.035, 0.09), low = vec3(0.006, 0.008, 0.02);
      vec3 c = mix(low, mid, smoothstep(-0.5, 0.0, vD.y)); c = mix(c, top, smoothstep(0.1, 0.8, vD.y));
      c += vec3(0.09, 0.05, 0.2) * exp(-pow(length(vD.xy - vec2(-0.3, 0.15)) * 2.2, 2.)) * 0.35;
      gl_FragColor = vec4(c, 1.); }`,
  }));
  back.renderOrder = -10; group.add(back);
  const floorU = { uT: { value: 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2).translate(0, -26, 0), patch(new THREE.MeshStandardMaterial({ color: '#0A0E1C', roughness: 0.35, metalness: 0.2 }), {
    uniforms: floorU, vHead: 'varying vec3 vFW;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vFW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vFW;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      { vec2 g = abs(fract(vFW.xz / 5.) - 0.5) * 5.; float l = smoothstep(0.08, 0.0, min(g.x, g.y));
        totalEmissiveRadiance += vec3(0.12, 0.3, 0.55) * l * 0.35 * exp(-length(vFW.xz) * 0.012); }` },
  }));
  floor.receiveShadow = true; group.add(floor);

  // ---------------------------------------------------------------- the deck slice (the real section: 8-ft plate
  // girders, the road between them, floor beams, the railing) -- it turns about x
  const deck = new THREE.Group(); group.add(deck);
  const steel = patch(new THREE.MeshStandardMaterial({ color: '#7C8A82', metalness: 0.4, roughness: 0.5 }), {
    vHead: 'varying vec3 vSP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vSP = position;' }, fHead: 'varying vec3 vSP;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.85 + 0.25 * fbm(vSP.xy * 0.8 + vSP.z * 0.4);' },
  });
  const cutM = new THREE.MeshStandardMaterial({ color: '#C8D2D0', emissive: '#5FE3FF', emissiveIntensity: 0.25, metalness: 0.2, roughness: 0.4 });
  const roadM = new THREE.MeshStandardMaterial({ color: '#6A6864', roughness: 0.8 });
  const LEN = 22;
  const add = (g, m) => { const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; deck.add(me); return me; };
  add(new THREE.BoxGeometry(LEN, 0.28, 8.7).translate(0, 0.66, 0), roadM);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(LEN, 0.46, 1.5).translate(0, 0.82, s * 5.05), roadM);
    add(new THREE.BoxGeometry(LEN, 2.44, 0.12).translate(0, 0.58, s * HW), steel);
    add(new THREE.BoxGeometry(LEN, 0.07, 0.62).translate(0, 1.78, s * HW), steel);
    add(new THREE.BoxGeometry(LEN, 0.07, 0.62).translate(0, -0.62, s * HW), steel);
    for (let x = -LEN / 2 + 1.5; x < LEN / 2; x += 3.05) for (const f of [-1, 1]) add(new THREE.BoxGeometry(0.18, 2.3, 0.14).translate(x, 0.58, s * HW + f * 0.12), steel);
    add(new THREE.BoxGeometry(LEN, 0.08, 0.08).translate(0, 2.42, s * (HW - 0.05)), steel);
    for (let x = -LEN / 2 + 0.6; x < LEN / 2; x += 2.4) add(new THREE.BoxGeometry(0.07, 0.62, 0.07).translate(x, 2.1, s * (HW - 0.05)), steel);
  }
  for (let x = -LEN / 2 + 1.2; x < LEN / 2; x += 3.6) add(new THREE.BoxGeometry(0.35, 1.3, 2 * HW - 0.1).translate(x, -0.15, 0), steel);
  // the cut face, glowing softly so the H shape reads end-on
  const face = new THREE.Group(); deck.add(face);
  const fz = -LEN / 2 - 0.02;            // the cut face looks at -x, where the camera is
  face.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 8.7).translate(fz, 0.66, 0), cutM));
  for (const s of [-1, 1]) {
    face.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.44, 0.14).translate(fz, 0.58, s * HW), cutM));
    face.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.64).translate(fz, 1.78, s * HW), cutM));
    face.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.64).translate(fz, -0.62, s * HW), cutM));
    face.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 1.5).translate(fz, 0.82, s * 5.05), cutM));
  }
  deck.position.y = -0.6;           // turn about the section's middle

  // ---------------------------------------------------------------- push arrows (yellow, the long video's accent)
  const arrowM = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#F2DDB0', emissiveIntensity: 2.6, transparent: true, opacity: 1, depthWrite: false });
  const arrows = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group();
    a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.2, 12).translate(0, 1.6, 0), arrowM));
    a.add(new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 16).translate(0, 4.0, 0), arrowM));
    a.position.set(-LEN / 2 + 2, 0, s * (HW - 0.6)); deck.add(a); arrows.push(a);
  }

  // ---------------------------------------------------------------- the streamline sheet (in front of the cut)
  const SU = {
    uT: { value: 0 }, uTh: { value: 0 }, uU: { value: 18 }, uV: { value: Array.from({ length: NV }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uOn: { value: 1 }, uSwirl: { value: 1 }, uHot: { value: 0 }, uSweep: { value: 1 },
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(150, 54).rotateY(-Math.PI / 2).translate(-LEN / 2 - 0.35, 0, 25), new THREE.ShaderMaterial({
    uniforms: SU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = vec2(position.z, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT, uTh, uU, uOn, uSwirl, uHot, uSweep; uniform vec4 uV[${NV}]; varying vec2 vP;
      void main(){
        vec2 p = vP - vec2(0., -0.6);
        // the deck as an ellipse that turns with it (body frame)
        float c = cos(uTh), s = sin(uTh);
        vec2 b = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
        vec2 e = b / vec2(${(HW + 0.4).toFixed(2)}, 1.6);
        float r2 = dot(e, e);
        if (r2 < 1.0) discard;
        // a uniform wind (psi = U y far away) bent round the body: psi = 0 on its outline
        float psi = uU * p.y * (1. - 1. / r2);
        float om = 0.;
        for (int i = 0; i < ${NV}; i++) {
          vec4 v = uV[i]; if (v.w == 0.) continue;
          vec2 d = p - v.xy; float cr = 0.9 + v.z;
          psi += uSwirl * v.w / 6.2832 * 0.5 * log(dot(d, d) + cr * cr);
          om += abs(v.w) * exp(-dot(d, d) / (cr * cr * 1.6)) / (cr * cr);
        }
        // contours of psi = streamlines; dashes that flow downstream
        float q = psi / (uU * 1.7);
        float w = fwidth(q) * 1.2;
        float d = abs(fract(q + 0.5) - 0.5);
        float line = 1. - smoothstep(0.5 * w + 0.02, 1.5 * w + 0.05, d);
        float dash = 0.45 + 0.55 * smoothstep(0.2, 0.8, fract((p.x - uT * uU * 0.9) / 7. + floor(q) * 0.37));
        float edge = smoothstep(-70., -55., p.x) * smoothstep(118., 95., p.x) * smoothstep(27., 20., abs(p.y));
        vec3 cyan = vec3(0.37, 0.89, 1.0), purp = vec3(0.62, 0.42, 1.0), hot = vec3(0.95, 0.85, 0.62);
        float sw = smoothstep(0., 1., om * 0.5);
        vec3 col = mix(cyan, purp, clamp(sw * 1.3, 0., 1.));
        col = mix(col, hot, uHot * smoothstep(9., 3., length(e * vec2(${(HW + 0.4).toFixed(2)}, 1.6)) - ${(HW).toFixed(2)}) * 0.8);
        float a = line * dash * edge * uOn * (0.75 + 0.8 * sw) * smoothstep(0., 8., -70. + 190. * uSweep - p.x);
        // the swirl cores glow
        a += sw * 0.18 * uOn * uSwirl * edge;
        gl_FragColor = vec4(col * a * 1.6, a);
      }`,
  }));
  sheet.renderOrder = 5; group.add(sheet);

  // ---------------------------------------------------------------- lights (on the set; the scene turns them on)
  const key = new THREE.DirectionalLight('#DDE8FF', 4.0); key.position.set(-40, 30, -20); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
  const rim = new THREE.DirectionalLight('#9B6BFF', 2.6); rim.position.set(-30, 12, 40);
  const fill = new THREE.HemisphereLight('#2A3A70', '#05060C', 0.8);
  group.add(key, key.target, rim, fill);

  /** o: { t, th (rad), Tshed (s), U, shedFrom (s), swirl 0..1, on 0..1, push (signed, -1..1), pushAmt 0..1, hot, sweep 0..1 } */
  function set(o) {
    SU.uT.value = o.t; SU.uTh.value = o.th ?? 0; SU.uU.value = o.U ?? 18; SU.uOn.value = o.on ?? 1; SU.uSwirl.value = o.swirl ?? 1;
    SU.uHot.value = o.hot ?? 0; SU.uSweep.value = o.sweep ?? 1;
    deck.rotation.x = -(o.th ?? 0);
    // the vortex street: one swirl every Tshed, alternately from the top and bottom of the downstream edge
    const Ts = o.Tshed ?? 0.88, U = o.U ?? 18, t = o.t, t0 = o.shedFrom ?? -1e9;
    const k1 = Math.floor(t / Ts);
    for (let j = 0; j < NV; j++) {
      const k = k1 - j, tk = k * Ts, age = t - tk;
      if (tk < t0 || age < 0) { SU.uV.value[j].set(0, 0, 0, 0); continue; }
      const top = (k & 1) === 0 ? 1 : -1;
      const grow = Math.min(1, age / 0.5);
      const x = HW + 1.5 + 0.85 * U * age, y = -0.6 + top * (2.4 + 1.2 * Math.min(1, age / 2)) * 0.8;
      const G = -top * 85 * grow * Math.exp(-age / 7);
      SU.uV.value[j].set(x, y, 0.8 + age * 0.35, G);
    }
    const p = o.push ?? 0, pa = o.pushAmt ?? 0;
    arrows.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;                 // -z edge / +z edge; th > 0 lifts +z
      const dir = s * p;                          // > 0: this edge is being pushed up
      a.rotation.x = dir >= 0 ? 0 : Math.PI;
      a.position.y = dir >= 0 ? 1.6 : -0.9;
      const k = Math.max(0, Math.abs(dir)) * pa;
      a.scale.setScalar(0.25 + 0.95 * k);
      a.visible = k > 0.02;
    });
    arrowM.opacity = 1;
  }
  return { group, set, deck, sheet, LEN, key };
}
