// scenes/3d/lib/bench.js -- the workshop bench for the macro shots (metres; the table top is y = 0).
//   pennies  (x = 0)     a sample of the statue's skin (3/32 in = 2.4 mm, patina on top, a bright cut edge) beside
//                        two pennies stacked (2 x 1.52 mm)
//   mould    (x = 0.6)   a copper sheet on a wooden mould, a hammer striking it (repoussé)
//   strap    (x = 1.4)   a patch of skin (inner side) with a copper strap (a "saddle") riveted to it, wrapped round a
//                        flat iron bar of the armature; the bar can slide, rust and thin; salt drifts past
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.49));

export function buildBench(P) {
  const g = new THREE.Group();
  const rnd = mulberry(17);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const wp = { vHead: 'varying vec3 vLp;', fHead: 'varying vec3 vLp;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vLp = (modelMatrix * vec4(transformed, 1.)).xyz;' } };
  const lp = { vHead: 'varying vec3 vLp;', fHead: 'varying vec3 vLp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLp = position;' } };

  // ---- the table and the wall
  const table = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4).rotateX(-Math.PI / 2), patch(new THREE.MeshStandardMaterial({ color: '#7A5233', roughness: 0.6 }), {
    ...lp, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec2 p = vLp.xz; float grain = fbm(vec2(p.x * 3.0, p.y * 90.0)) * 0.6 + fbm(vec2(p.x * 40., p.y * 600.)) * 0.4;
        float ring = sin((p.y + fbm(p * 4.) * 0.05) * 260.) * 0.5 + 0.5;
        diffuseColor.rgb *= 0.65 + 0.35 * grain + 0.12 * ring;
        diffuseColor.rgb *= 0.85 + 0.3 * vnoise(p * 120.); }` },
  }));
  table.position.set(0.8, 0, 0.2); table.receiveShadow = true; g.add(table);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ color: '#2E241C', roughness: 0.9 }));
  wall.position.set(0.8, 1.0, -1.0); g.add(wall);

  // ---- materials
  const patinaM = patch(new THREE.MeshStandardMaterial({ color: '#6FAF93', roughness: 0.7, metalness: 0.1 }), {
    ...lp, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vLp * 400.; float n = vnoise3(p) * 0.5 + vnoise3(p * 2.1) * 0.3 + vnoise3(p * 0.3) * 0.2;
        diffuseColor.rgb = mix(vec3(0.27, 0.52, 0.42), vec3(0.55, 0.78, 0.66), n); }` },
  });
  const copperM = (rough = 0.3, dimple = 0) => patch(new THREE.MeshStandardMaterial({ color: '#D9844A', roughness: rough, metalness: 0.95 }), {
    ...lp, uniforms: { uDim: { value: dimple } }, fHead: 'varying vec3 vLp; uniform float uDim;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vLp; float n = vnoise3(p * 260.) * 0.55 + vnoise3(p * 40.) * 0.45;
        diffuseColor.rgb = mix(vec3(0.70, 0.33, 0.16), vec3(0.95, 0.58, 0.36), n); }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
      if (uDim > 0.) { vec3 q = vLp * 55.; vec3 c = floor(q); vec3 f = fract(q) - 0.5;
        float h = vnoise3(c * 7.3); vec3 d = f + (h - 0.5) * 0.6;
        normal = normalize(normal + (mat3(viewMatrix) * vec3(d.x, 0., d.z)) * uDim * 0.9 * smoothstep(0.55, 0.1, length(d))); }` },
  });
  const brownM = patch(new THREE.MeshStandardMaterial({ color: '#5A3220', roughness: 0.65, metalness: 0.5 }), {
    ...lp, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vLp * 60.; float n = vnoise3(p) * 0.6 + vnoise3(p * 7.) * 0.4; diffuseColor.rgb = mix(vec3(0.22, 0.11, 0.06), vec3(0.42, 0.22, 0.12), n); }` },
  });
  const woodM = patch(new THREE.MeshStandardMaterial({ color: '#A57A4E', roughness: 0.7 }), {
    ...lp, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vLp; float gr = fbm(vec2(p.x * 160., p.z * 6.)) ; diffuseColor.rgb *= 0.7 + 0.45 * gr; }` },
  });

  // ================================================================ A. the skin beside two pennies
  const pen = new THREE.Group(); g.add(pen);
  {
    const T = 0.0024;
    const sample = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.016, T * 0.25, 0.016), patinaM); top.position.y = T * 0.875; sample.add(top);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.016, T * 0.75, 0.016), copperM(0.35)); body.position.y = T * 0.375; sample.add(body);
    sample.position.set(-0.012, 0, 0.0); sample.rotation.y = 0.15;
    sample.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    pen.add(sample);
    const coin = () => {
      const c = new THREE.Group();
      const prof = [[0, 0], [0.0092, 0], [0.00952, 0.0002], [0.00952, 0.00132], [0.0092, 0.00152], [0.0086, 0.00148], [0.0085, 0.00128], [0, 0.00128]].map(([x, y]) => new THREE.Vector2(x, y));
      const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), patch(new THREE.MeshStandardMaterial({ color: '#C97446', roughness: 0.32, metalness: 1.0 }), {
        ...lp, frag: { '#include <color_fragment>': `#include <color_fragment>
          { vec3 p = vLp * 1000.; float r = length(p.xz);
            float relief = smoothstep(7.8, 7.6, r) * (0.5 + 0.5 * sin(atan(p.z, p.x) * 3. + r * 1.3)) * step(1.2, p.y);
            float n = vnoise3(p * 3.);
            diffuseColor.rgb = mix(vec3(0.66, 0.31, 0.15), vec3(0.93, 0.55, 0.33), 0.4 * n + 0.4 * relief); }` },
      }));
      m.castShadow = m.receiveShadow = true; c.add(m);
      return c;
    };
    const c1 = coin(), c2 = coin();
    c1.position.set(0.012, 0, 0.0); c2.position.set(0.0123, 0.00152, 0.0002); c2.rotation.y = 1.3;
    pen.add(c1, c2);
  }

  // ================================================================ B. the mould and the hammer
  const mould = new THREE.Group(); mould.position.set(0.6, 0, 0); g.add(mould);
  const hammer = new THREE.Group();
  const sheetM = copperM(0.28, 1.0);
  {
    // a wooden form (a block with a curved top) and a copper sheet bent over it, part hammered
    const wg = new THREE.PlaneGeometry(0.56, 0.44, 64, 48); wg.rotateX(-Math.PI / 2);
    const bump = (x, z) => 0.075 * Math.cos(x / 0.56 * Math.PI) * Math.cos(z / 0.44 * Math.PI * 0.9) + 0.012 * Math.sin(x * 30) * Math.cos(z * 22);
    for (const [geo, lift] of [[wg, 0]]) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.09 + bump(p.getX(i), p.getZ(i)) + lift); geo.computeVertexNormals(); }
    const block = new THREE.Mesh(RB(0.62, 0.09, 0.5, 0.012), woodM); block.position.y = 0.045; block.castShadow = block.receiveShadow = true; mould.add(block);
    const sg = new THREE.PlaneGeometry(0.5, 0.38, 80, 60); sg.rotateX(-Math.PI / 2);
    { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.093 + bump(p.getX(i), p.getZ(i))); sg.computeVertexNormals(); }
    const top = new THREE.Mesh(wg, woodM); top.receiveShadow = true; mould.add(top);
    const sheet = new THREE.Mesh(sg, sheetM); sheet.material.side = THREE.DoubleSide; sheet.castShadow = sheet.receiveShadow = true; mould.add(sheet);
    mould.userData.surfY = (x, z) => 0.093 + bump(x, z);
    // the hammer: a hickory handle and a round-faced steel head
    const steel = new THREE.MeshStandardMaterial({ color: '#9AA3AA', roughness: 0.3, metalness: 1 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 16), woodM); handle.position.set(0, 0.17, 0); hammer.add(handle);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 24), steel); head.rotation.z = Math.PI / 2; head.position.set(0, 0.34, 0); hammer.add(head);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel); face.rotation.z = Math.PI / 2; face.position.set(-0.055, 0.34, 0); hammer.add(face);
    hammer.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    mould.add(hammer);
  }

  // ================================================================ C. the strap on the bar
  const strap = new THREE.Group(); strap.position.set(1.4, 0.2, 0); g.add(strap);
  const slide = new THREE.Group(); strap.add(slide);                 // the skin and the saddle (they move together)
  const barU = { uRust: { value: 0 }, uThin: { value: 0 }, uSteelB: { value: 0 } };
  {
    const T = 0.0024;
    const skinIn = new THREE.Mesh(RB(0.9, 0.5, T * 2, 0.002), brownM); skinIn.position.z = -T; skinIn.receiveShadow = true; slide.add(skinIn);
    // the saddles: two legs out from the skin over and under the bar, a front band, feet on the skin with rivets
    const cu = copperM(0.38);
    const GAP = 0.03, BW = 0.05, BT = 0.016, ST = 0.003, SW = 0.04;
    const zf = GAP + BT + ST / 2;
    for (const sx of [-0.24, 0, 0.24]) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(RB(SW, ST, zf + ST / 2, 0.001), cu); leg.position.set(sx, s * (BW / 2 + ST / 2 + 0.0008), zf / 2); slide.add(leg);
        const foot = new THREE.Mesh(RB(SW, 0.034, ST, 0.001), cu); foot.position.set(sx, s * (BW / 2 + 0.0175 + 0.0008), ST / 2); slide.add(foot);
        for (const rx of [-0.011, 0.011]) {
          const rv = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), cu); rv.rotation.x = Math.PI / 2; rv.position.set(sx + rx, s * (BW / 2 + 0.022), ST); slide.add(rv);
        }
      }
      const front = new THREE.Mesh(RB(SW, BW + 2 * ST + 0.0016, ST, 0.001), cu); front.position.set(sx, 0, zf); slide.add(front);
    }
    // rivet lines on the skin (the seams between sheets)
    for (const ry of [0.2, -0.2]) for (let k = 0; k < 18; k++) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.004, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), brownM); rv.rotation.x = Math.PI / 2; rv.position.set(-0.425 + k * 0.05, ry, 0); slide.add(rv); }
    slide.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    // the bar (iron): rust, pitting and thinning in the vertex shader
    const bg = new THREE.BoxGeometry(1.2, BW, BT, 240, 12, 4);
    const bar = new THREE.Mesh(bg, patch(new THREE.MeshStandardMaterial({ color: '#3A3836', roughness: 0.5, metalness: 0.7 }), {
      uniforms: barU, vHead: 'uniform float uRust, uThin; varying vec3 vLp; varying float vPit;', fHead: 'uniform float uRust, uThin, uSteelB; varying vec3 vLp; varying float vPit;',
      vert: { '#include <begin_vertex>': `#include <begin_vertex>
        vLp = position;
        { float n = vnoise3b(position * 160.) * 0.6 + vnoise3b(position * 520.) * 0.4; vPit = n;
          float k = uThin * (0.82 + 0.36 * n);
          transformed.z *= 1. - 0.667 * k; transformed.y *= 1. - 0.25 * k;
          transformed.z += ${(0).toFixed(1)}; }` },
      frag: { '#include <color_fragment>': `#include <color_fragment>
        { float n = vnoise3(vLp * 420.) * 0.45 + vnoise3(vLp * 1300.) * 0.3 + vnoise3(vLp * 60.) * 0.25;
          vec3 iron = mix(vec3(0.14, 0.135, 0.13), vec3(0.25, 0.24, 0.23), n);
          float pit = vnoise3(vLp * 700.) * 0.6 + vnoise3(vLp * 2000.) * 0.4;
          float r = smoothstep(0.85 - uRust, 1.05 - uRust, n * 0.8 + pit * 0.4);
          vec3 rust = mix(vec3(0.16, 0.05, 0.015), vec3(0.42, 0.16, 0.05), vnoise3(vLp * 900.) * 0.5 + vnoise3(vLp * 2600.) * 0.5);
          diffuseColor.rgb = mix(iron, rust, r);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.83, 0.86), uSteelB); }`,
        '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.45 + 0.5 * uRust, 0.2, uSteelB);',
        '#include <metalnessmap_fragment>': '#include <metalnessmap_fragment>\n metalnessFactor = mix(0.75 - 0.6 * uRust, 1.0, uSteelB);' },
    }));
    // vnoise3 in the vertex shader (the NOISE block is only added to fragments by patch)
    bar.material.onBeforeCompile = ((orig) => (sh) => { orig(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      float h31b(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float vnoise3b(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        float a = mix(mix(h31b(i), h31b(i + vec3(1,0,0)), f.x), mix(h31b(i + vec3(0,1,0)), h31b(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(h31b(i + vec3(0,0,1)), h31b(i + vec3(1,0,1)), f.x), mix(h31b(i + vec3(0,1,1)), h31b(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z); }`); })(bar.material.onBeforeCompile);
    bar.position.set(0, 0, GAP + BT / 2);
    bar.castShadow = bar.receiveShadow = true;
    strap.add(bar);
    strap.userData.bar = bar;
    const ghostBar = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, BW, BT)), new THREE.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false }));
    ghostBar.position.copy(bar.position); strap.add(ghostBar); strap.userData.ghostBar = ghostBar;
  }
  // salt in the air: sparkling specks drifting past
  const NS = 500;
  const sp = new Float32Array(NS * 3), sr = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) { sr[i * 4] = rnd(); sr[i * 4 + 1] = rnd(); sr[i * 4 + 2] = rnd(); sr[i * 4 + 3] = rnd(); }
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute('aR', new THREE.BufferAttribute(sr, 4));
  const saltU = { uT: { value: 0 }, uOn: { value: 0 }, uPx: { value: 1000 } };
  const salt = new THREE.Points(sgeo, new THREE.ShaderMaterial({
    uniforms: saltU,
    vertexShader: `attribute vec4 aR; uniform float uT, uOn, uPx; varying float vA;
      void main(){
        float ph = fract(aR.x + uT * (0.05 + 0.04 * aR.y));
        vec3 p = vec3(mix(-0.35, 0.35, ph), (aR.y - 0.5) * 0.36 + 0.02 * sin(uT * 1.3 + aR.z * 6.), 0.01 + aR.z * 0.22);
        vA = uOn * smoothstep(0., 0.1, ph) * smoothstep(1., 0.9, ph) * (0.4 + 0.6 * aR.w);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (0.0012 + 0.0016 * aR.w) / -mv.z; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float a = exp(-dot(q, q) * 16.) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * a * 2.2, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  salt.frustumCulled = false; strap.add(salt);

  // ---- light: a warm key, a cool rim, a little fill
  const key = new THREE.SpotLight('#FFD9B0', 5, 6, 0.6, 0.6, 1.6); key.position.set(-0.6, 1.6, 1.4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.00002; key.shadow.normalBias = 0.0005; key.shadow.camera.near = 0.3; key.shadow.camera.far = 5;
  g.add(key, key.target);
  const rim = new THREE.SpotLight('#9EC8FF', 2.5, 6, 0.7, 0.8, 1.6); rim.position.set(1.8, 1.0, -1.2); g.add(rim, rim.target);
  const fill = new THREE.HemisphereLight('#FFE7CC', '#3A2A1E', 0.35); g.add(fill);

  return {
    group: g, pen, mould, hammer, strap, slide, barU, saltU, salt, key, rim, sheetM,
    /** aim the key light at a part of the bench */
    aim(target, spread = 0.5) {
      key.target.position.copy(target); key.position.copy(target).add(V(-0.7, 1.4, 1.3).multiplyScalar(spread * 2));
      key.shadow.camera.near = 0.05; key.shadow.camera.far = 6;
      rim.target.position.copy(target); rim.position.copy(target).add(V(1.4, 0.9, -1.2).multiplyScalar(spread * 2));
    },
  };
}
