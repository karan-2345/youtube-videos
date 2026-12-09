// scenes/3d/lib/lab.js -- the studio table (its own set, far below the city):
//   tank   a glass tank of water: a chunk of heavy stone drops in and sinks; a lump of pumice drops in, dips and
//          bobs back up to float. Ripple rings, a splash, bubbles.
//   rust   a modern reinforced-concrete beam end: its steel bars rust, swell and crack the concrete, a corner spalls
//          off; beside it a block of Roman concrete with nothing inside to rust.
// Local units: metres, table top at y = 0.
import * as THREE from 'three';
import { patch, mulberry, NOISE } from './common.js';

function rock(r, seed, squash = 1, rough = 0.35) {
  const g = new THREE.IcosahedronGeometry(r, 4);
  const p = g.attributes.position, rnd = mulberry(seed);
  const o = [rnd() * 10, rnd() * 10, rnd() * 10];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const k = 1 + rough * (Math.sin(n.x * 3.1 + o[0]) * Math.sin(n.y * 2.7 + o[1]) * Math.sin(n.z * 3.3 + o[2])) + 0.08 * Math.sin(n.x * 9 + n.z * 7 + o[0]);
    v.multiplyScalar(k); v.y *= squash; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function concreteMat(kind) {
  // kind 0: modern grey concrete; its bars rust, swell and crack it (uRust 0..1). kind 1: Roman concrete (chunks of
  // tuff, broken brick and pumice in lime mortar), nothing inside it to rust. Both read vOp in the beam's own frame:
  // the beam is 0.5 x 0.5 x 1.0 with its end face at z = +0.5 and its bars at x, y = +-0.14.
  const U = { uRust: { value: 0 }, uGlow: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  patch(m, {
    uniforms: U,
    vHead: 'varying vec3 vOp; varying vec3 vNo;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvOp = position; vNo = normal;' },
    fHead: `varying vec3 vOp; varying vec3 vNo; uniform float uRust, uGlow;
      vec3 vcell(vec2 p){ vec2 g = floor(p), f = fract(p); float F1 = 9., F2 = 9.; vec2 id = vec2(0.);
        for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 o = vec2(float(i), float(j)); vec2 c = o + vec2(h21(g+o), h21(g+o+3.1)) * 0.8 + 0.1 - f; float d = dot(c,c);
          if (d < F1) { F2 = F1; F1 = d; id = g + o; } else if (d < F2) F2 = d; }
        return vec3(sqrt(F2) - sqrt(F1), h21(id + 7.7), h21(id + 1.3)); }
      // a jagged crack from point b along dir, out to length L: 1 on the crack
      float crackRay(vec2 q, vec2 b, vec2 dir, float L, float w, float seed){
        vec2 d = q - b; float s = dot(d, dir); float pp = dot(d, vec2(-dir.y, dir.x));
        pp += 0.018 * (vnoise(vec2(s * 38. + seed, seed)) - 0.5) + 0.008 * (vnoise(vec2(s * 120. + seed, 3.)) - 0.5);
        float on = 1. - smoothstep(w * 0.4, w, abs(pp));
        return on * step(0.018, s) * (1. - smoothstep(L - 0.02, L, s)); }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 q = abs(vNo.z) > 0.5 ? vOp.xy : (abs(vNo.x) > 0.5 ? vOp.zy : vOp.xz);
        vec3 c;
        ${kind === 0 ? `
        // smooth modern grey concrete: fine sand, small air holes, faint form-board lines
        c = vec3(0.52, 0.52, 0.51) * (0.9 + 0.12 * fbm(q * 16.) + 0.04 * vnoise(q * 140.)) * (1. - 0.45 * step(0.86, vnoise(q * 110.)));
        float onEnd = step(0.5, vNo.z), onTop = step(0.5, vNo.y), onSide = step(0.5, abs(vNo.x));
        float R = uRust;
        float crack = 0., stain = 0., streak = 0.;
        // the end face: rust rings round each bar, cracks racing out to the nearest edges
        for (int i = 0; i < 4; i++) {
          vec2 sg = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < 0.5 ? -1. : 1.);
          vec2 b = sg * 0.14; float fi = float(i);
          float d = length(vOp.xy - b);
          stain = max(stain, onEnd * (1. - smoothstep(0.02, 0.03 + 0.13 * R, d + 0.03 * fbm(vOp.xy * 22. + fi))));
          float L = 0.2 * smoothstep(0.15, 0.85, R);
          crack = max(crack, onEnd * crackRay(vOp.xy, b, vec2(sg.x, 0.), L, 0.007, fi * 3.1));
          crack = max(crack, onEnd * crackRay(vOp.xy, b, vec2(0., sg.y), L, 0.007, fi * 5.7 + 1.));
          crack = max(crack, onEnd * crackRay(vOp.xy, b, normalize(sg), L * 1.2, 0.006, fi * 2.3 + 2.));
        }
        // the top and the sides: a crack along the line of each bar, growing back from the end, rust bleeding down
        float back = 0.5 - vOp.z;                                  // distance back from the end face
        float reach = 0.85 * smoothstep(0.3, 1., R);
        float jx = 0.012 * (vnoise(vec2(vOp.z * 30., 1.)) - 0.5) + 0.006 * (vnoise(vec2(vOp.z * 90., 4.)) - 0.5);
        float lineTop = min(abs(vOp.x - 0.14 + jx), abs(vOp.x + 0.14 + jx));
        float lineSide = min(abs(vOp.y - 0.14 + jx), abs(vOp.y + 0.14 + jx));
        float grow = 1. - smoothstep(reach - 0.05, reach, back);
        crack = max(crack, onTop * (1. - smoothstep(0.002, 0.006, lineTop)) * grow);
        crack = max(crack, onSide * (1. - smoothstep(0.002, 0.006, lineSide)) * grow);
        // streaks: rust runs down the sides from the cracks
        float col = smoothstep(0.5, 0.85, fbm(vec2(vOp.z * 26., vOp.y * 1.2)));
        streak = onSide * grow * col * step(vOp.y, 0.14) * smoothstep(-0.25, 0.1, vOp.y) * R;
        streak += onTop * grow * (1. - smoothstep(0.004, 0.03, lineTop)) * R * 0.8;
        vec3 rustC = vec3(0.50, 0.24, 0.10) * (0.75 + 0.4 * fbm(q * 34.));
        c = mix(c, rustC, clamp(stain * R * 0.95 + streak * 0.75, 0., 1.));
        c *= 1. - 0.82 * clamp(crack, 0., 1.);
        ` : `
        // Roman concrete: fist-sized chunks of tuff, broken brick and a little pumice set in grey-beige lime mortar
        c = vec3(0.70, 0.67, 0.60) * (0.86 + 0.18 * fbm(q * 14.) + 0.05 * vnoise(q * 160.));
        // chunks: angular broken pieces packed close, lime mortar showing between them; some cells left as mortar
        vec2 qq = q * 13. + vec2(vNo.x * 3.7, vNo.z * 5.1);
        vec3 vc = vcell(qq);
        float gap = 0.1 + 0.1 * vnoise(qq * 0.7 + 4.);
        float piece = smoothstep(gap, gap + 0.035, vc.x + 0.07 * (vnoise(qq * 6.) - 0.5) + 0.03 * (vnoise(qq * 19.) - 0.5));
        piece *= step(0.16, vc.z);
        float h = vc.y;
        vec3 pc = h < 0.3 ? vec3(0.62, 0.50, 0.30) : (h < 0.52 ? vec3(0.50, 0.47, 0.42) : (h < 0.76 ? vec3(0.56, 0.24, 0.15) : vec3(0.80, 0.78, 0.72)));
        pc *= 0.8 + 0.3 * fbm(qq * 3. + h * 9.) + 0.06 * vnoise(qq * 30.);
        if (h >= 0.76) pc *= 1. - 0.3 * smoothstep(0.6, 0.8, vnoise(qq * 22.));
        c *= 0.86; pc *= 0.86;
        c = mix(c, pc, piece);
        `}
        diffuseColor.rgb = c;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * uGlow * 0.10;`,
    },
  });
  m.userData.U = U;
  return m;
}

/** A soft studio backdrop: a lit patch in the middle falling off to near black at the edges (unlit, no banding). */
function backdrop(w, h, c0, c1) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { c0: { value: new THREE.Color(c0) }, c1: { value: new THREE.Color(c1) } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 c0, c1; varying vec2 vU;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 p = (vU - vec2(0.5, 0.42)) * vec2(2.2, 1.6); float k = exp(-dot(p, p) * 2.2);
        gl_FragColor = vec4(mix(c1, c0, k) + (hh(gl_FragCoord.xy) - 0.5) / 255., 1.); }`,
  }));
}

export function buildLab(P) {
  const group = new THREE.Group();
  // table and backdrop
  const slate = new THREE.MeshStandardMaterial({ color: '#2A2C2E', roughness: 0.55 });
  patch(slate, { vHead: 'varying vec3 vW;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;' }, fHead: 'varying vec3 vW;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.8 + 0.3 * fbm(vW.xz * 3.) + 0.05 * vnoise(vW.xz * 80.);' } });
  const table = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 3), slate); table.position.y = -0.05; table.receiveShadow = true; group.add(table);
  const back = backdrop(3.2, 2.8, '#3C4148', '#0E1013'); back.position.set(0, 0.55, -1.6); group.add(back);
  const back2 = backdrop(3.8, 2.8, '#46413B', '#0E1013'); back2.position.set(2.7, 0.55, -1.75); group.add(back2);
  const key = new THREE.SpotLight('#FFE8C8', 40, 12, 0.55, 0.6, 1.5); key.position.set(-1.6, 3.2, 2.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004; group.add(key, key.target);
  const key2 = new THREE.SpotLight('#FFE6C4', 24, 12, 0.5, 0.65, 1.5); key2.position.set(1.0, 3.0, 2.6); key2.target.position.set(2.7, 0.2, 0);
  key2.castShadow = true; key2.shadow.mapSize.set(1024, 1024); key2.shadow.bias = -0.0004; group.add(key2, key2.target);
  const rim = new THREE.DirectionalLight('#9CC6FF', 1.2); rim.position.set(2, 2, -3); group.add(rim);
  const fill = new THREE.HemisphereLight('#B8C4D4', '#3A3430', 0.35); group.add(fill);

  // ---------------------------------------------------------------- the tank
  const TW = 0.7, TD = 0.42, TH = 0.52, WL = 0.43;
  const tank = new THREE.Group(); group.add(tank);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#C4D8DC', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.07, envMapIntensity: 0.9, depthWrite: false });
  for (const [w, h, d, x, y, z] of [[TW, TH, 0.008, 0, TH / 2, TD / 2], [TW, TH, 0.008, 0, TH / 2, -TD / 2], [0.008, TH, TD, TW / 2, TH / 2, 0], [0.008, TH, TD, -TW / 2, TH / 2, 0]]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass); pane.position.set(x, y, z); pane.renderOrder = 3; tank.add(pane);
  }
  const frameM = new THREE.MeshStandardMaterial({ color: '#2A2A2A', roughness: 0.4, metalness: 0.6 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.014, TH, 0.014), frameM); e.position.set(sx * TW / 2, TH / 2, sz * TD / 2); tank.add(e); }
  for (const y of [0.007, TH]) for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(TW, 0.014, 0.014), frameM); e.position.set(0, y, sz * TD / 2); tank.add(e); }
  for (const y of [0.007, TH]) for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, TD), frameM); e.position.set(sx * TW / 2, y, 0); tank.add(e); }
  const sand = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.02, 0.025, TD - 0.02), new THREE.MeshStandardMaterial({ color: '#B9AC92', roughness: 1 })); sand.position.y = 0.0125; tank.add(sand);
  const waterVol = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.016, WL - 0.025, TD - 0.016),
    new THREE.MeshStandardMaterial({ color: '#2F7F94', roughness: 0.7, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 0.2 }));
  waterVol.position.y = 0.025 + (WL - 0.025) / 2; waterVol.renderOrder = 2; tank.add(waterVol);
  // the surface, with ripple rings from two impacts
  const SU = { uT: { value: 0 }, uI0: { value: new THREE.Vector4(0, 0, -99, 0) }, uI1: { value: new THREE.Vector4(0, 0, -99, 0) } };
  const surfM = new THREE.MeshStandardMaterial({ color: '#7CC4D6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false, envMapIntensity: 2.0 });
  const rip = `
    float ripple(vec2 p, vec4 I, float t){ float age = t - I.z; if (age < 0. || age > 3.5) return 0.;
      float r = length(p - I.xy); return I.w * 0.012 * exp(-age * 1.6) * exp(-r * 4.) * sin(r * 70. - age * 16.) * smoothstep(0., 0.05, age * 0.35 - r * 0.0 + 0.0) * step(r, age * 0.35 + 0.02); }`;
  patch(surfM, {
    uniforms: SU,
    vHead: `uniform float uT; uniform vec4 uI0, uI1; ${rip}`,
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
      float hh = ripple(position.xy, uI0, uT) + ripple(position.xy, uI1, uT);
      transformed.z += hh;
      float e = 0.004;
      float hx = ripple(position.xy + vec2(e, 0.), uI0, uT) + ripple(position.xy + vec2(e, 0.), uI1, uT);
      float hy = ripple(position.xy + vec2(0., e), uI0, uT) + ripple(position.xy + vec2(0., e), uI1, uT);
      vec3 nn = normalize(vec3(-(hx - hh) / e, -(hy - hh) / e, 1.));
      vNormal = normalMatrix * nn;` },
  });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(TW - 0.016, TD - 0.016, 90, 60), surfM);
  surf.rotation.x = -Math.PI / 2; surf.position.y = WL; surf.renderOrder = 4; tank.add(surf);
  // the stones
  const heavyM = new THREE.MeshStandardMaterial({ color: '#3B3834', roughness: 0.62 });
  patch(heavyM, { vHead: 'varying vec3 vOp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvOp = position;' }, fHead: 'varying vec3 vOp;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.75 + 0.4 * fbm(vOp.xy * 40. + vOp.z * 20.) + 0.15 * step(0.8, vnoise(vOp.xz * 300.));' } });
  const pumM = new THREE.MeshStandardMaterial({ color: '#E6E1D6', roughness: 0.95 });
  patch(pumM, { vHead: 'varying vec3 vOp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvOp = position;' }, fHead: 'varying vec3 vOp;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n float pit = smoothstep(0.5, 0.72, vnoise3(vOp * 160.)) + 0.6 * smoothstep(0.6, 0.8, vnoise3(vOp * 60. + 3.));\n diffuseColor.rgb *= (0.92 + 0.1 * fbm(vOp.xy * 30.)) * (1. - 0.6 * clamp(pit, 0., 1.));' } });
  const heavy = new THREE.Mesh(rock(0.07, 3, 0.85, 0.3), heavyM); heavy.castShadow = true; tank.add(heavy);
  const pumice = new THREE.Mesh(rock(0.085, 7, 0.8, 0.4), pumM); pumice.castShadow = true; tank.add(pumice);
  // bubbles and splash drops (points)
  const NB = 60, bg = new THREE.BufferGeometry(), bp = new Float32Array(NB * 3);
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const bubbles = new THREE.Points(bg, new THREE.PointsMaterial({ color: '#E8F6FF', size: 0.012, transparent: true, opacity: 0.8, depthWrite: false }));
  bubbles.frustumCulled = false; tank.add(bubbles);
  const rb = mulberry(17); const bseed = Array.from({ length: NB }, () => [rb(), rb(), rb(), rb()]);

  /** t: film time; t1: heavy stone release; t2: pumice release. */
  function setTank(t, t1, t2) {
    const g = 9.81, y0 = 0.78;
    // heavy: free fall to the surface, then sinks at ~0.5 m/s to the sand
    const hit1 = t1 + Math.sqrt(2 * (y0 - WL) / g);
    let hy;
    if (t < t1) hy = y0 + 0.3; else if (t < hit1) hy = y0 - 0.5 * g * (t - t1) ** 2;
    else hy = Math.max(0.025 + 0.06, WL - 0.55 * (t - hit1) * (1 - Math.exp(-(t - hit1) * 4)) - 0.04 * (1 - Math.exp(-(t - hit1) * 8)));
    heavy.position.set(-0.15, hy, 0.02); heavy.rotation.set(0.4 + Math.min(t - t1, 1.2) * 1.2, 0.3, 0.2);
    heavy.visible = t > t1 - 0.4;
    // pumice: falls, plunges, bobs back to float a quarter submerged (damped oscillation)
    const hit2 = t2 + Math.sqrt(2 * (y0 - WL) / g);
    let py;
    const floatY = WL + 0.02;
    if (t < t2) py = y0 + 0.3; else if (t < hit2) py = y0 - 0.5 * g * (t - t2) ** 2;
    else { const a = t - hit2; py = floatY - 0.1 * Math.exp(-a * 2.6) * Math.sin(a * 7.5 + 0.2) - 0.02 * Math.exp(-a * 5); }
    pumice.position.set(0.16, py, -0.01); pumice.rotation.set(0.2 + 0.15 * Math.sin(t * 1.3), 0.6 + 0.2 * Math.sin(t * 0.9), 0.1 * Math.sin(t * 1.7));
    pumice.visible = t > t2 - 0.4;
    SU.uT.value = t;
    SU.uI0.value.set(-0.15, -0.02, hit1, 1.0);
    SU.uI1.value.set(0.16, 0.01, hit2, 0.8);
    // bubbles off the heavy stone as it sinks
    for (let i = 0; i < NB; i++) {
      const [a, b, c, d] = bseed[i];
      const born = hit1 + a * 1.0, age = t - born;
      if (age < 0 || age > 1.6) { bp[i * 3 + 1] = -10; continue; }
      const yy = Math.min(WL - 0.005, (hy + 0.02) + age * (0.18 + 0.12 * b));
      bp[i * 3] = -0.15 + (c - 0.5) * 0.08 + 0.01 * Math.sin(age * 12 + d * 6); bp[i * 3 + 1] = yy; bp[i * 3 + 2] = 0.02 + (d - 0.5) * 0.06;
      if (yy >= WL - 0.006) bp[i * 3 + 1] = -10;
    }
    bg.attributes.position.needsUpdate = true;
    return { heavy: heavy.position.clone(), pumice: pumice.position.clone() };
  }

  // ---------------------------------------------------------------- the beam end and the Roman block
  const rust = new THREE.Group(); rust.position.set(2.2, 0, 0); group.add(rust);
  const modM = concreteMat(0);
  // the beam's own frame: 0.5 x 0.5 x 1.0 centred on the origin, the end face at z = +0.5. The corner over the
  // (+x, +y) bar is a separate piece that breaks away; the beam is built round the gap it leaves.
  const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const CX = 0.07, CY = 0.075, CZ = 0.34;
  const beamParts = [box(-0.25, 0.25, -0.25, 0.25, -0.5, CZ), box(-0.25, CX, -0.25, 0.25, CZ, 0.5), box(CX, 0.25, -0.25, CY, CZ, 0.5)];
  const beam = new THREE.Group(); beam.position.set(0, 0.25, -0.25); rust.add(beam);
  for (const g of beamParts) { const m = new THREE.Mesh(g, modM); m.castShadow = true; m.receiveShadow = true; beam.add(m); }
  const barM = new THREE.MeshStandardMaterial({ color: '#7A7C80', roughness: 0.4, metalness: 0.85 });
  const bars = [];
  for (const [x, y] of [[-0.14, -0.14], [-0.14, 0.14], [0.14, -0.14], [0.14, 0.14]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.04, 16), barM); b.rotation.x = Math.PI / 2; b.position.set(x, y, 0.02); beam.add(b); bars.push(b);
  }
  const spall = new THREE.Mesh(box(CX, 0.25, CY, 0.25, CZ, 0.5), modM); spall.castShadow = true; beam.add(spall);
  const romM = concreteMat(1);
  const roman = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), romM); roman.position.set(0.95, 0.25, 0.0); roman.castShadow = true; roman.receiveShadow = true; rust.add(roman);
  function setRust(t, t0, t1) {
    const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    const k = u * u * (3 - 2 * u);
    modM.userData.U.uRust.value = k;
    barM.color.set('#7A7C80').lerp(new THREE.Color('#6A3418'), k); barM.metalness = 0.85 - 0.7 * k; barM.roughness = 0.4 + 0.5 * k;
    for (const b of bars) b.scale.set(1 + 0.5 * k, 1, 1 + 0.5 * k);
    // the corner breaks away when the rust is far enough along: a nudge, then it tips and falls to the table
    const s = Math.max(0, t - (t0 + 0.72 * (t1 - t0)));
    const fall = Math.max(0, s - 0.12);
    const yFloor = -0.25 - CY + 0.002;
    spall.position.set(0.02 * Math.min(s, 0.12) / 0.12 + 0.09 * fall, Math.max(yFloor, -4.9 * fall * fall), 0.015 * Math.min(s, 0.12) / 0.12 + 0.16 * fall);
    spall.rotation.set(-0.9 * Math.min(fall * 2.2, 1), 0.15 * Math.min(fall, 1), -0.5 * Math.min(fall * 2.2, 1));
  }
  return { group, setTank, setRust, tank, rust, roman, romanU: romM.userData.U, key, WL };
}
