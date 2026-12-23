// scenes/3d/lib/chamber.js -- the anechoic chamber: walls, ceiling and under-floor of brown fiberglass wedges
// (instanced modules of three, turned a quarter from one to the next), a steel-cable net to stand on, a walnut chair
// and a bare bulb on a cord.
//
// Metres. The net is y = 0; the wedge tips box is x +-2.1, y -0.35..2.65, z -2.7..2.1; the wedges are 0.9 m deep.
// Sound made visible: up to four expanding shells of light (SH.uShell*), which light only the outer part of the wedges
// they reach and die there.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

export const DEEP = 0.9, MOD = 0.6;
export const BOX = { x: 2.1, y0: -0.35, y1: 2.65, z0: -2.7, z1: 2.1 };

// ---------------------------------------------------------------- shells of sound (shared by every surface that shows them)
export const NSH = 4;
export const SH = {
  uShellC: { value: Array.from({ length: NSH }, () => new THREE.Vector3()) },     // centre
  uShell: { value: Array.from({ length: NSH }, () => new THREE.Vector4(0, 0.1, 0, 0)) },   // radius, width, strength, -
  uShellCol: { value: new THREE.Color('#FFE9CF') },
};
export const SHELL_GLSL = `
  uniform vec3 uShellC[${NSH}]; uniform vec4 uShell[${NSH}]; uniform vec3 uShellCol;
  float shellAt(vec3 p, vec3 n){
    float s = 0.;
    for (int i = 0; i < ${NSH}; i++) {
      if (uShell[i].z < 0.001) continue;
      vec3 d = p - uShellC[i]; float r = length(d);
      float k = (r - uShell[i].x) / uShell[i].y;
      float wave = exp(-k * k) + 0.35 * exp(-(k + 2.6) * (k + 2.6) * 0.8);       // the front and a fainter one behind it
      s += uShell[i].z * wave * (0.25 + 0.75 * max(dot(n, -d / max(r, 1e-3)), 0.));
    }
    return s;
  }`;

// ---------------------------------------------------------------- one module: three wedges side by side
function moduleGeo(rows = 8) {
  const pos = [], nor = [], idx = [], per = [];
  const half = 0.292, base = 0.16, tipW = 0.007;
  for (let w = 0; w < 3; w++) {
    const cx = (w - 1) * 0.2;
    const start = pos.length / 3;
    const P = 16;                                     // points round the section: a rounded rectangle
    for (let j = 0; j <= rows + 1; j++) {
      const u = Math.min(j / rows, 1), top = j === rows + 1;
      const y = u < 0.12 ? base * u / 0.12 : base + (DEEP - base) * Math.pow((u - 0.12) / 0.88, 0.96);
      const h = Math.max(0, (y - base) / (DEEP - base));
      const hw = top ? 0.0005 : (0.0955 * (1 - h) + tipW * h) * (h > 0.985 ? 0.8 : 1);
      const hd = half - 0.006 * h - (top ? 0.006 : 0);
      const r = Math.min(0.012, hw * 0.9);
      for (let i = 0; i < P; i++) {
        // the corners take 3 points each, the long sides one in between
        const q = Math.floor(i / 4), f = i % 4;
        const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
        let x, z, nx, nz;
        if (f < 3) {
          const a = (q * 0.5 + f * 0.25) * Math.PI;
          nx = Math.cos(a); nz = Math.sin(a);
          x = sx * (hw - r) + nx * r; z = sz * (hd - r) + nz * r;
        } else { const a = (q * 0.5 + 0.5) * Math.PI; nx = Math.cos(a); nz = Math.sin(a); x = Math.abs(nx) > 0.5 ? nx * hw : 0; z = Math.abs(nz) > 0.5 ? nz * hd : 0; }
        const slope = h > 0 ? (0.0955 - tipW) / (DEEP - base) : 0;
        const n = new THREE.Vector3(nx, Math.abs(nx) * slope + (top ? 3 : 0), nz).normalize();
        pos.push(cx + x, top ? y + 0.004 : y, z); nor.push(n.x, n.y, n.z);
      }
    }
    for (let j = 0; j <= rows; j++) for (let i = 0; i < P; i++) {
      const a = start + j * P + i, b = start + j * P + (i + 1) % P, c = a + P, d = b + P;
      idx.push(a, c, b, b, c, d);
    }
    const c0 = pos.length / 3; pos.push(cx, DEEP + 0.004, 0); nor.push(0, 1, 0);
    for (let i = 0; i < P; i++) idx.push(start + (rows + 1) * P + i, c0, start + (rows + 1) * P + (i + 1) % P);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

export function wedgeMaterial({ grow = false } = {}) {
  const U = { ...SH, uGrow: { value: 1 }, uAmb: { value: 1 }, uBrown: { value: new THREE.Color('#7C5A44') }, uTip: { value: new THREE.Color('#B4937A') } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  patch(m, {
    uniforms: U,
    vHead: 'attribute vec2 aVar; uniform float uGrow; varying vec3 vL; varying vec3 vWP; varying vec2 vVar; varying vec3 vWN;',
    vert: {
      '#include <begin_vertex>': `#include <begin_vertex>
        vL = position; vVar = aVar;
        { float g = clamp(uGrow * 2.2 - aVar.y * 1.2, 0., 1.); g = 1. - pow(1. - g, 3.); g *= 1. + 0.05 * sin(g * 3.1416);
          transformed.y *= max(g, 0.002); }`,
      '#include <worldpos_vertex>': `#include <worldpos_vertex>
        { vec4 q = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          q = instanceMatrix * q; vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
          #else
          vWN = normalize(mat3(modelMatrix) * objectNormal);
          #endif
          vWP = (modelMatrix * q).xyz; }`,
    },
    fHead: `varying vec3 vL; varying vec3 vWP; varying vec2 vVar; varying vec3 vWN; uniform float uAmb; uniform vec3 uBrown, uTip; ${SHELL_GLSL} float gOcc = 1.;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float hh = clamp(vL.y / ${DEEP.toFixed(2)}, 0., 1.);
        // glass wool under a thin woven scrim: long soft fibres, clumps, a fine weave, a little wear on the tips
        float fib = vnoise3(vWP * vec3(38., 150., 38.) + vVar.x * 40.), clump = vnoise3(vWP * 9. + vVar.x * 17.), fine = vnoise3(vWP * 260.);
        vec3 wc = mix(uBrown, uTip, smoothstep(0.72, 1., hh) * (0.35 + 0.65 * fine));
        wc *= (0.72 + 0.34 * fib) * (0.8 + 0.4 * clump) * (0.86 + 0.28 * fine) * (0.88 + 0.26 * vVar.x);
        diffuseColor.rgb = wc;
        // the gap between two wedges swallows light like it swallows sound
        gOcc = mix(0.07, 1., pow(smoothstep(0.02, 1., hh), 1.1)) * mix(1., 0.82, smoothstep(0.2, 0.29, abs(vL.z)) * (1. - hh));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 bp = vWP * vec3(60., 190., 60.); float b0 = vnoise3(bp);
          vec3 bg = vec3(vnoise3(bp + vec3(.35, 0., 0.)) - b0, vnoise3(bp + vec3(0., .35, 0.)) - b0, vnoise3(bp + vec3(0., 0., .35)) - b0);
          normal = normalize(normal - mat3(viewMatrix) * bg * 0.9); }`,
      '#include <opaque_fragment>': `
        outgoingLight *= gOcc * uAmb;
        outgoingLight += diffuseColor.rgb * uShellCol * shellAt(vWP, vWN) * mix(0.12, 1.5, smoothstep(0.25, 1., hh)) * 2.6;
        #include <opaque_fragment>`,
    },
  });
  m.userData.U = U;
  return m;
}

function depthMat(U) {        // the shadow pass must grow with the wedges
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.onBeforeCompile = (sh) => {
    sh.uniforms.uGrow = U.uGrow;
    sh.vertexShader = 'attribute vec2 aVar; uniform float uGrow;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float g = clamp(uGrow * 2.2 - aVar.y * 1.2, 0., 1.); g = 1. - pow(1. - g, 3.); transformed.y *= max(g, 0.002); }`);
  };
  return d;
}

/** The six faces, each its own InstancedMesh, so a cutaway can hide one. */
export function buildWedges() {
  const geo = moduleGeo(), mat = wedgeMaterial(), U = mat.userData.U, dm = depthMat(U);
  const g = new THREE.Group(), faces = {}, r = mulberry(11);
  const X = BOX.x + DEEP, Y0 = BOX.y0 - DEEP, Y1 = BOX.y1 + DEEP, Z0 = BOX.z0 - DEEP, Z1 = BOX.z1 + DEEP;
  const face = (name, nu, nv, frame) => {
    const gg = geo.clone(), n = nu * nv, v = new Float32Array(n * 2), m = new THREE.InstancedMesh(gg, mat, n);
    const M = new THREE.Matrix4(), T = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      frame(M, (i + 0.5) * MOD, (j + 0.5) * MOD);
      if ((i + j) % 2) M.multiply(T.makeRotationY(Math.PI / 2));
      m.setMatrixAt(k, M);
      const cu = (i + 0.5) / nu - 0.5, cv = (j + 0.5) / nv - 0.5;
      v[k * 2] = r(); v[k * 2 + 1] = Math.min(1, Math.sqrt(cu * cu + cv * cv) * 1.15 + 0.18 * r());     // growth runs outwards
      k++;
    }
    gg.setAttribute('aVar', new THREE.InstancedBufferAttribute(v, 2));
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = dm;
    faces[name] = m; g.add(m);
  };
  const basis = (M, ux, uy, uz, p) => M.makeBasis(new THREE.Vector3(...ux), new THREE.Vector3(...uy), new THREE.Vector3(...uz)).setPosition(...p);
  face('back', 10, 8, (M, u, v) => basis(M, [1, 0, 0], [0, 0, 1], [0, -1, 0], [-X + u, Y0 + v, Z0]));
  face('front', 10, 8, (M, u, v) => basis(M, [-1, 0, 0], [0, 0, -1], [0, -1, 0], [X - u, Y0 + v, Z1]));
  face('left', 8, 8, (M, u, v) => basis(M, [0, 0, -1], [1, 0, 0], [0, -1, 0], [-X, Y0 + v, BOX.z0 + u]));
  face('right', 8, 8, (M, u, v) => basis(M, [0, 0, 1], [-1, 0, 0], [0, -1, 0], [X, Y0 + v, BOX.z0 + u]));
  face('floor', 7, 8, (M, u, v) => basis(M, [1, 0, 0], [0, 1, 0], [0, 0, 1], [-BOX.x + u, Y0, BOX.z0 + v]));
  face('ceil', 7, 8, (M, u, v) => basis(M, [1, 0, 0], [0, -1, 0], [0, 0, -1], [-BOX.x + u, Y1, BOX.z0 + v]));
  return { group: g, faces, U, mat, X, Y0, Y1, Z0, Z1 };
}

// ---------------------------------------------------------------- the cable net (analytic lines, so it never shimmers)
export function buildNet() {
  const U = { ...SH, uLamp: { value: new THREE.Vector3() }, uLight: { value: 1 }, uAmb: { value: 0.1 }, uCol: { value: new THREE.Color('#D9CCBC') }, uA: { value: 1 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * BOX.x + 0.5, BOX.z1 - BOX.z0 + 0.5).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform vec3 uLamp, uCol; uniform float uLight, uAmb, uA; ${SHELL_GLSL}
      float wire(float x, float s, float w){ float f = fwidth(x) + 1e-5, d = abs(fract(x / s + 0.5) - 0.5) * s;
        return clamp((w + f * 0.5 - d) / f, 0., 1.) * min(1., w * 2.2 / f + 0.25); }
      void main(){
        float a = max(wire(vW.x, 0.05, 0.0014), wire(vW.z, 0.05, 0.0014));
        vec3 L = uLamp - vW; float d2 = dot(L, L);
        float li = uLight * max(L.y, 0.) / (sqrt(d2) * (0.6 + d2)) + uAmb;
        vec3 c = uCol * (li + shellAt(vW, vec3(0., 1., 0.)) * 1.6);
        gl_FragColor = vec4(c, a * uA * 0.95);
      }`,
  }));
  m.position.set(0, 0, (BOX.z0 + BOX.z1) / 2); m.renderOrder = 2;
  return { mesh: m, U };
}

// ---------------------------------------------------------------- walnut
export function woodMaterial(hex = '#4E3727', dark = '#2A1B12', scale = 1) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  return patch(m, {
    uniforms: { uW1: { value: new THREE.Color(hex) }, uW2: { value: new THREE.Color(dark) }, uWS: { value: scale }, ...SH },
    vHead: 'varying vec3 vOP; varying vec3 vWP; varying vec3 vWN;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;',
      '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `varying vec3 vOP; varying vec3 vWP; varying vec3 vWN; uniform vec3 uW1, uW2; uniform float uWS; float gGrain = 0.; ${SHELL_GLSL}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vOP * uWS; float warp = vnoise3(p * vec3(3., 1.2, 3.)) * 2.;
        float ring = sin((p.x * 26. + p.z * 34. + p.y * 3. + warp * 3.2)) * 0.5 + 0.5;
        float pore = vnoise3(p * vec3(420., 26., 420.));
        gGrain = pore; diffuseColor.rgb = mix(uW1, uW2, 0.65 * smoothstep(0.25, 0.95, ring)) * (0.72 + 0.42 * pore); }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + 0.25 * (gGrain - 0.5), 0.1, 1.);',
      '#include <opaque_fragment>': 'outgoingLight += diffuseColor.rgb * uShellCol * shellAt(vWP, vWN) * 2.2;\n#include <opaque_fragment>' },
  });
}

function rbox(w, h, d, r = 0.008, seg = 3) {        // a box with softened edges
  const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r;
  s.moveTo(-x, -y - r); s.lineTo(x, -y - r); s.absarc(x, -y, r, -Math.PI / 2, 0); s.lineTo(x + r, y); s.absarc(x, y, r, 0, Math.PI / 2);
  s.lineTo(-x, y + r); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.lineTo(-x - r, -y); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * r * 0.6, bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.6, bevelOffset: -r * 0.6, bevelSegments: seg, curveSegments: 5 });
  g.rotateX(-Math.PI / 2); g.translate(0, r * 0.6 - h / 2, 0);
  return g;
}

/** A plain mid-century chair, seat top at y = 0.43, facing +z. */
export function buildChair(mat) {
  const g = new THREE.Group();
  const add = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const seat = rbox(0.45, 0.032, 0.44, 0.03);
  const sp = seat.attributes.position;                                       // a shallow saddle
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) / 0.225, z = sp.getZ(i) / 0.22; if (sp.getY(i) > 0) sp.setY(i, sp.getY(i) - 0.012 * Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z)); }
  seat.computeVertexNormals(); add(seat, 0, 0.414, 0.02);
  const leg = (r0, r1, h) => { const c = new THREE.CylinderGeometry(r0, r1, h, 16); return c; };
  for (const s of [-1, 1]) {
    add(leg(0.019, 0.012, 0.42), s * 0.19, 0.205, 0.2, -0.1, 0, s * 0.1);
    add(leg(0.019, 0.012, 0.42), s * 0.18, 0.205, -0.17, 0.14, 0, s * 0.08);
    add(leg(0.013, 0.018, 0.46), s * 0.185, 0.63, -0.215, -0.14, 0, s * -0.02);        // back posts
    add(leg(0.009, 0.009, 0.36), s * 0.2, 0.2, 0.02, Math.PI / 2, 0, 0);
  }
  add(leg(0.009, 0.009, 0.37), 0, 0.24, -0.19, 0, 0, Math.PI / 2);
  const back = new THREE.CylinderGeometry(0.42, 0.42, 0.15, 40, 1, true, Math.PI - 0.52, 1.04);        // a bent backrest
  const bo = new THREE.CylinderGeometry(0.436, 0.436, 0.15, 40, 1, true, Math.PI - 0.52, 1.04);
  for (const [b, side] of [[back, THREE.DoubleSide], [bo, THREE.DoubleSide]]) { const m = add(b, 0, 0.79, 0.165, -0.12); m.material = mat; void side; }
  for (const y of [0.075, -0.075]) { const rim = new THREE.TorusGeometry(0.428, 0.008, 8, 40, 1.04); rim.rotateX(Math.PI / 2); rim.rotateY(Math.PI / 2 + 0.52); const m = add(rim, 0, 0.79 + y, 0.165 + y * 0.12, -0.12); void m; }
  return g;
}

// ---------------------------------------------------------------- the lamp: a frosted globe on a cloth cord
export function buildLamp(pos, top) {
  const g = new THREE.Group();
  const U = { uOn: { value: 1 } };
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 32, 24), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uOn; varying vec3 vN, vV; void main(){ float n = max(dot(normalize(vN), normalize(vV)), 0.);
      vec3 hot = vec3(1., 0.9, 0.76) * (2.2 + 4.5 * pow(n, 3.)); vec3 off = vec3(0.09, 0.075, 0.062) * (0.4 + 0.8 * pow(1. - n, 2.));
      gl_FragColor = vec4(mix(off, hot, uOn), 1.); }` }));
  bulb.position.copy(pos);
  const dark = new THREE.MeshStandardMaterial({ color: '#2A1C13', roughness: 0.5 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.07, 20), dark); cap.position.copy(pos).add(new THREE.Vector3(0, 0.085, 0));
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, top - pos.y - 0.1, 8), dark); cord.position.set(pos.x, (top + pos.y + 0.12) / 2, pos.z);
  g.add(bulb, cap, cord);
  return { group: g, U, bulb };
}

/** A visible bubble of sound in the air: only its limb shows (one per shell). */
export function buildBubbles() {
  const g = new THREE.Group(), list = [];
  for (let i = 0; i < NSH; i++) {
    const U = { uA: { value: 0 }, uCol: SH.uShellCol, uPow: { value: 6 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
      vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uA, uPow; uniform vec3 uCol; varying vec3 vN, vV; void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); float e = pow(max(f, 0.), uPow) * smoothstep(1., 0.93, f); gl_FragColor = vec4(uCol * e * uA, 1.); }' }));
    m.visible = false; m.renderOrder = 30; m.frustumCulled = false; g.add(m); list.push({ m, U });
  }
  return { group: g, set(i, c, r, a) { const b = list[i]; b.m.visible = a > 0.002 && r > 0.02; b.m.position.copy(c); b.m.scale.setScalar(Math.max(r, 1e-3)); b.U.uA.value = a; } };
}
