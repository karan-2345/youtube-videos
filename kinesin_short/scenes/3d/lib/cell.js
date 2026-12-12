// scenes/3d/lib/cell.js -- the inside of a nerve fibre (an axon), in nanometres: the microtubule tracks (one hero
// track built tubulin by tubulin, the rest as lattice-shaded tubes), the axon's membrane and myelin cut open, the
// neighbouring fibres of the nerve for the pull-out, a crowd of floating proteins, neurofilaments, soft bokeh, and
// the backdrop haze.
//
// Units: 1 = 1 nm. Tracks run along x. A tubulin dimer is 8 nm long (two 4 nm monomers, alpha then beta); 13
// protofilaments make the 25 nm tube; the hero kinesin walks on the top protofilament (binding sites every 8 nm).
import * as THREE from 'three';
import { meshSDF, ellipsoid, smin } from './sdf.js';
import { patch, NOISE } from './common.js';

export const MT_R = 12.5;                 // outer radius of a microtubule
export const PF = 13;
const MON_R = 10.2;                       // radius of the monomers' centres
const RISE = 12 / 13;                     // 3-start helix: 0.92 nm axial shift per protofilament
export const SITE_Y = MT_R + 2.3;         // a bound kinesin head's centre above the track's axis
export const siteX = (s) => 8 * s + 2;    // binding site s (between alpha and beta of dimer s, top protofilament)

// ---------------------------------------------------------------- the cutaway corridor
// Background things (tracks, filaments, the crowd) are cut away where they would sit between the camera and the
// subject: a cylinder of radius uCutR round the line of sight, from the lens to uCutF of the way to the target.
// View space; set every frame with setCut(camera, target, radius, frac).
export const CUT = { uCutT: { value: new THREE.Vector3(0, 0, -1) }, uCutR: { value: 0 }, uCutF: { value: 0.85 }, uXEnd: { value: 1e9 } };
const CUT_V = /* glsl */`
  #ifdef USE_INSTANCING
    vWX = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).x;
  #else
    vWX = (modelMatrix * vec4(transformed, 1.)).x;
  #endif`;
const CUT_GLSL = /* glsl */`
  uniform vec3 uCutT; uniform float uCutR, uCutF, uXEnd; varying float vWX;
  bool inCut(vec3 p){
    if (uCutR <= 0.) return false;
    float L = length(uCutT); vec3 d = uCutT / L; float s = dot(p, d);
    if (s < 0. || s > L * uCutF) return false;
    float r = length(p - d * s);
    float k = smoothstep(L * uCutF, L * uCutF * 0.7, s);
    return r < uCutR * (0.6 + 0.4 * k);
  }`;
export function setCut(camera, target, radius, frac = 0.85) {
  CUT.uCutT.value.copy(target).applyMatrix4(camera.matrixWorldInverse);
  CUT.uCutR.value = radius; CUT.uCutF.value = frac;
}

// ---------------------------------------------------------------- shared shading
// "Protein" look: a lumpy molecular surface (screen-space bump from 3D noise), a soft rim, optional glow. Works on
// instanced meshes (instance colour above 1 glows).
const BUMP = /* glsl */`
  vec3 bumpN(vec3 sp, vec3 sn, float hh){
    vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
    float det = dot(sx, r1); vec2 dh = vec2(dFdx(hh), dFdy(hh));
    vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
    return normalize(abs(det) * sn - g);
  }`;
export function proteinMat({ color = '#ffffff', rim = '#9FE8FF', rimAmt = 0.5, bump = 0.5, freq = 1.4, rough = 0.48,
  glow = 0, glowCol = null, clearcoat = 0.25, transparent = false, opacity = 1, vertexColors = false, side = THREE.FrontSide, cut = false } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat, clearcoatRoughness: 0.35,
    transparent, opacity, vertexColors, side });
  const U = { uRim: { value: new THREE.Color(rim) }, uRimAmt: { value: rimAmt }, uBump: { value: bump }, uFreq: { value: freq },
    uGlow: { value: glow }, uGlowCol: { value: new THREE.Color(glowCol || color) } };
  patch(m, {
    uniforms: cut ? { ...U, ...CUT } : U,
    vHead: cut ? 'varying vec3 vObjP; varying float vWX;' : 'varying vec3 vObjP;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
      ${cut ? CUT_V : ''}
      vObjP = position;
      #ifdef USE_INSTANCING
        vObjP += instanceMatrix[3].xyz * 0.173;
      #endif` },
    fHead: `uniform vec3 uRim, uGlowCol; uniform float uRimAmt, uBump, uFreq, uGlow; varying vec3 vObjP; ${BUMP} ${cut ? CUT_GLSL : ''}`,
    frag: {
      '#include <clipping_planes_fragment>': cut ? '#include <clipping_planes_fragment>\n if (vWX > uXEnd || inCut(-vViewPosition)) discard;' : '#include <clipping_planes_fragment>',
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float hh = (vnoise3(vObjP * uFreq) * 0.65 + vnoise3(vObjP * uFreq * 2.3 + 7.) * 0.35) * uBump;
          normal = bumpN(-vViewPosition, normal, hh); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float fr = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.6);
          totalEmissiveRadiance += uRim * fr * uRimAmt + uGlowCol * uGlow;
          #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
            totalEmissiveRadiance += max(vColor.rgb - 1., 0.) * 1.6;
          #endif
        }`,
    },
  });
  m.userData.U = U;
  return m;
}

// ---------------------------------------------------------------- the hero track: tubulin by tubulin
function beanGeo(kind) {
  // a tubulin monomer: about 4 nm along the track, 5 nm deep, 4.6 nm wide, with a knob on the outer face
  const b = kind === 'a' ? 0 : 1;
  const parts = [
    ellipsoid([0, 0, 0], [1.95, 2.45, 2.25]),
    ellipsoid([0.2, 1.4, 0.25], [1.45, 1.25, 1.5]),
    ellipsoid([-0.3, -1.2, -0.3], [1.5, 1.3, 1.6]),
    ellipsoid([0.5 * (b ? -1 : 1), 2.1, -0.6], [0.9, 0.7, 0.9]),
  ];
  const f = (x, y, z) => { let d = 1e9; for (const p of parts) d = smin(d, p(x, y, z), 0.7); return d + 0.07 * Math.sin(x * 3.1 + y * 2.3) * Math.sin(z * 2.7 - y * 1.7); };
  return meshSDF(f, [[-2.8, -3.3, -3.1], [2.8, 3.5, 3.1]], 0.34);
}

export class MTLattice {
  /** A detailed microtubule along x at (y, z), drawn only inside a window of x (filled every frame). */
  constructor(P, { y = 0, z = 0, maxDimers = 150, roll = 0 } = {}) {
    this.y = y; this.z = z; this.roll = roll;
    this.max = maxDimers * PF;
    const matA = proteinMat({ color: '#ffffff', rim: '#7FD8FF', rimAmt: 0.35, bump: 0.16, freq: 0.8, rough: 0.4 });
    this.mats = [matA];
    this.A = new THREE.InstancedMesh(beanGeo('a'), matA, this.max);
    this.B = new THREE.InstancedMesh(beanGeo('b'), matA, this.max);
    for (const m of [this.A, this.B]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.cA = new THREE.Color(P.tub_a); this.cB = new THREE.Color(P.tub_b);
    this.A.setColorAt(0, this.cA); this.B.setColorAt(0, this.cB);
    this.group = new THREE.Group(); this.group.add(this.A, this.B);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1);
    this._e = new THREE.Euler(); this._c = new THREE.Color();
    this.glow = null;          // (dimerIndex, pf) -> extra brightness
  }
  fill(x0, x1) {
    let nA = 0, nB = 0;
    const d0 = Math.floor((x0 - 12) / 8), d1 = Math.ceil((x1 + 4) / 8);
    const cnt = Math.min(d1 - d0, Math.floor(this.max / PF));
    for (let d = d0; d < d0 + cnt; d++) {
      for (let k = 0; k < PF; k++) {
        const th = Math.PI / 2 + this.roll + (k / PF) * Math.PI * 2;
        const cy = Math.sin(th), cz = Math.cos(th);
        const xs = 8 * d + k * RISE;
        for (let ab = 0; ab < 2; ab++) {
          const x = xs + ab * 4;
          this._p.set(x, this.y + cy * MON_R, this.z + cz * MON_R);
          this._e.set(th - Math.PI / 2, 0, 0, 'XYZ');
          this._q.setFromEuler(this._e);
          this._m.compose(this._p, this._q, this._s);
          const g = this.glow ? this.glow(d, k, ab) : 0;
          const base = ab ? this.cB : this.cA;
          this._c.copy(base).multiplyScalar(1 + g);
          if (ab === 0) { this.A.setMatrixAt(nA, this._m); this.A.setColorAt(nA, this._c); nA++; }
          else { this.B.setMatrixAt(nB, this._m); this.B.setColorAt(nB, this._c); nB++; }
        }
      }
    }
    this.A.count = nA; this.B.count = nB;
    for (const m of [this.A, this.B]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  site(s, out = new THREE.Vector3()) { return out.set(siteX(s), this.y + SITE_Y, this.z); }
}

// ---------------------------------------------------------------- the other tracks: shaded tubes
// One instanced open cylinder (length L along x) for every background microtubule; the lattice (13 rows of 4 nm
// beads on a 3-start helix, alpha darker than beta) is drawn in the shader.
export function buildTubes(P, list, L = 9000) {
  const geo = new THREE.CylinderGeometry(MT_R * 0.92, MT_R * 0.92, L, 26, 1, true);
  geo.rotateZ(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0 });
  const U = { uA: { value: new THREE.Color(P.tub_a) }, uB: { value: new THREE.Color(P.tub_b) }, uRim: { value: new THREE.Color('#7FD8FF') } };
  patch(mat, {
    uniforms: { ...U, ...CUT },
    vHead: 'varying vec3 vObj; varying float vWX;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
      ${CUT_V}
      vObj = position;
      #ifdef USE_INSTANCING
        vObj.x += instanceMatrix[3].x;
      #endif` },
    fHead: `uniform vec3 uA, uB, uRim; varying vec3 vObj; ${BUMP} ${CUT_GLSL}`,
    frag: {
      '#include <clipping_planes_fragment>': '#include <clipping_planes_fragment>\n if (vWX > uXEnd || inCut(-vViewPosition)) discard;',
      '#include <color_fragment>': `#include <color_fragment>
        float th = atan(vObj.z, vObj.y);
        float pf = th / 6.2831853 * 13.;
        float ax = (vObj.x + floor(pf) * 0.923) / 4.;
        float par = mod(floor(ax), 2.);
        diffuseColor.rgb = mix(uA, uB, par) * (0.85 + 0.3 * h31(vec3(floor(ax), floor(pf), 3.)));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float fa = fract(ax), fp = fract(pf);
          float hh = sin(3.14159 * fa) * sin(3.14159 * fp);
          hh = hh * 0.55;
          normal = bumpN(-vViewPosition, normal, hh); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += uRim * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.5) * 0.35;`,
    },
  });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4();
  list.forEach((t, i) => { m.makeTranslation(t.x ?? 0, t.y, t.z); mesh.setMatrixAt(i, m); });
  mesh.frustumCulled = false;
  return { mesh, list, U };
}

// ---------------------------------------------------------------- the axon's wall, cut open
// The membrane (a 6 nm bilayer) wrapped in myelin (concentric layers). The top of the tube is cut away above
// y = cutY for x < xEnd, and the whole nerve is cut across at x = xEnd, so the walls show their layers at the cut.
export function buildWall(P, { R = 420, myelin = 18, period = 15, cutY = 150, xEnd = 1600, L = 12000 } = {}) {
  const g = new THREE.Group();
  const Rout = R + 6 + myelin * period;
  const U = { uCutY: { value: cutY }, uXEnd: { value: xEnd }, uOpen: { value: 1 }, uR: { value: R }, uRout: { value: Rout },
    uPeriod: { value: period }, uAlpha: { value: 1 } };
  // inner face of the membrane: lipid heads (a fine bumpy carpet) with embedded proteins, seen from inside
  const inner = new THREE.MeshStandardMaterial({ color: P.membrane, roughness: 0.42, metalness: 0, side: THREE.BackSide });
  patch(inner, {
    uniforms: U,
    vHead: 'varying vec3 vObj;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvObj = position;' },
    fHead: `uniform float uCutY, uXEnd, uOpen; varying vec3 vObj; ${BUMP}`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (uOpen > 0.5 && vObj.y > uCutY && vObj.x < uXEnd) discard;
        if (vObj.x > uXEnd) discard;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float th = atan(vObj.z, vObj.y) * 420.;
          vec2 q = vec2(vObj.x, th) * 0.9;
          float hh = vnoise(q) * 0.6 + vnoise(q * 0.13 + 3.) * 1.4;
          normal = bumpN(-vViewPosition, normal, hh); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float th = atan(vObj.z, vObj.y) * 420.;
          float prot = smoothstep(0.82, 0.9, vnoise(vec2(vObj.x, th) * 0.035));
          totalEmissiveRadiance += vec3(0.25, 0.55, 0.7) * prot * 0.25
            + vec3(0.3, 0.5, 0.65) * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.) * 0.18; }`,
    },
  });
  const tube = new THREE.CylinderGeometry(R, R, L, 160, 1, true); tube.rotateZ(-Math.PI / 2);
  tube.translate(xEnd - L / 2, 0, 0);
  const wallIn = new THREE.Mesh(tube, inner); g.add(wallIn);
  // the outside of the myelin sheath: glossy, creamy, with faint spiral lines
  const outer = new THREE.MeshPhysicalMaterial({ color: P.myelin, roughness: 0.3, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  patch(outer, {
    uniforms: U,
    vHead: 'varying vec3 vObj;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvObj = position;' },
    fHead: `uniform float uCutY, uXEnd, uOpen; varying vec3 vObj; ${BUMP}`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (uOpen > 0.5 && vObj.y > uCutY && vObj.x < uXEnd) discard;
        if (vObj.x > uXEnd) discard;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float hh = vnoise(vec2(vObj.x * 0.01, atan(vObj.z, vObj.y) * 3.)) * 4. + vnoise(vec2(vObj.x * 0.08, atan(vObj.z, vObj.y) * 30.)) * 0.6;
          normal = bumpN(-vViewPosition, normal, hh); }`,
    },
  });
  const tubeO = new THREE.CylinderGeometry(Rout, Rout, L, 200, 1, true); tubeO.rotateZ(-Math.PI / 2);
  tubeO.translate(xEnd - L / 2, 0, 0);
  const wallOut = new THREE.Mesh(tubeO, outer); g.add(wallOut);
  // the cut faces: the layered wall seen edge-on (membrane, then myelin wraps), as a shader on flat strips/rings
  const layerFS = /* glsl */`
    uniform float uR, uRout, uPeriod, uAlpha, uXEnd; varying vec2 vRad; varying float vX;
    float h11(float p){ return fract(sin(p * 127.1) * 43758.5453); }
    void main(){
      if (vX > uXEnd + 0.5) discard;
      float r = vRad.x;
      vec3 c;
      float fw = fwidth(r);
      if (r < uR + 6.) {                                      // the axon's own membrane: two bright head layers
        float u = (r - uR) / 6.;
        c = mix(vec3(0.95, 0.75, 0.55), vec3(0.35, 0.25, 0.3), smoothstep(0.2, 0.45, u) * (1. - smoothstep(0.55, 0.8, u))) * 1.4;
      } else {                                                // myelin: compact wraps, dark line / light line
        float k = (r - uR - 6.) / uPeriod;
        float f = fract(k);
        float line = smoothstep(0.0, 0.12, f) * (1. - smoothstep(0.45, 0.6, f));
        line = mix(line, 0.45, smoothstep(0.15, 0.6, fw / uPeriod));
        float fade = smoothstep(0.15, 0.6, fw / uPeriod);
        c = mix(vec3(0.55, 0.42, 0.36), vec3(1.0, 0.93, 0.82), line) * mix(0.75 + 0.25 * h11(floor(k)), 0.87, fade);
      }
      gl_FragColor = vec4(c * uAlpha, 1.);
    }`;
  const layerMat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aRad; varying vec2 vRad; varying float vX; void main(){ vRad = aRad; vX = (modelMatrix * vec4(position, 1.)).x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: layerFS,
  });
  // strips along the window's two edges (y = cutY, both sides), from the inner to the outer radius
  const strip = (side) => {
    const zi = Math.sqrt(R * R - cutY * cutY), zo = Math.sqrt(Rout * Rout - cutY * cutY);
    const geo = new THREE.BufferGeometry();
    const x0 = xEnd - L, x1 = xEnd, NR = 64;
    const pos = [], rad = [], idx = [];
    for (let i = 0; i <= NR; i++) {
      const z = zi + (zo - zi) * i / NR;
      const r = Math.sqrt(z * z + cutY * cutY);
      pos.push(x0, cutY, side * z, x1, cutY, side * z); rad.push(r, x0, r, x1);
      if (i < NR) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 2));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, layerMat);
  };
  const s1 = strip(1), s2 = strip(-1); g.add(s1, s2);
  // the ring at the end (x = xEnd), the full cross-section of the wall
  const ringGeo = (r0, r1) => {
    const geo = new THREE.BufferGeometry(); const pos = [], rad = [], idx = []; const NA = 220, NR = 48;
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) {
      const r = r0 + (r1 - r0) * i / NR, a = j / NA * Math.PI * 2;
      pos.push(0, Math.cos(a) * r, Math.sin(a) * r); rad.push(r, a * r);
      if (i < NR && j < NA) { const p = i * (NA + 1) + j; idx.push(p, p + 1, p + NA + 2, p, p + NA + 2, p + NA + 1); }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 2)); geo.setIndex(idx);
    return geo;
  };
  const ring = new THREE.Mesh(ringGeo(R, Rout), layerMat); ring.position.x = xEnd; g.add(ring);
  return { group: g, U, R, Rout, wallIn, wallOut, strips: [s1, s2], ring, ringGeo, layerMat };
}

// ---------------------------------------------------------------- the rest of the nerve: neighbouring fibres
// Myelinated fibres packed round the hero fibre, running back along -x from the cut at local x = 0, inside the nerve's
// sheath (perineurium); the cut face shows the cross-section: myelin rings, the axoplasm dotted with microtubule ends,
// the connective tissue between them. Placed with group.position.x = the cut. Seen only in the pull-out.
export function buildBundle(P, rnd, { L = 120000, Rb = 5600 } = {}) {
  const g = new THREE.Group();
  const fibres = [];
  const cells = [];
  for (let ring = 1; ring <= 3; ring++) for (let k = 0; k < 6 * ring; k++) {
    const a = k / (6 * ring) * Math.PI * 2 + ring * 0.4;
    cells.push([Math.cos(a) * ring * 1500, Math.sin(a) * ring * 1500]);
  }
  for (const [cy, cz] of cells) {
    const Ra = 260 + 220 * rnd(), Ro = Ra * (1.45 + 0.2 * rnd());
    const y = cy + (rnd() - 0.5) * 260, z = cz + (rnd() - 0.5) * 260;
    if (Math.sqrt(y * y + z * z) + Ro > Rb * 0.95) continue;
    fibres.push({ y, z, Ra, Ro });
  }
  const sheath = new THREE.MeshPhysicalMaterial({ color: '#B8A898', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const capMat = new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 1 } },
    vertexShader: `attribute vec3 aF; varying vec2 vQ; varying vec3 vF; void main(){ vQ = position.yz; vF = aF; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      uniform float uAlpha; varying vec2 vQ; varying vec3 vF;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec2 d = vQ; float r = length(d), Ra = vF.z;
        float fw = fwidth(r);
        vec3 c;
        if (r < Ra) {
          vec2 g = d / 55.; vec2 i = floor(g), f = fract(g) - 0.5;
          vec2 o = vec2(h21(i), h21(i + 7.)) - 0.5;
          float dot_ = (1. - smoothstep(0.08, 0.16, length(f - o * 0.6))) * step(0.45, h21(i + 3.));
          dot_ = mix(dot_, 0.12, smoothstep(0.1, 0.4, fw / 55.));
          c = vec3(0.04, 0.12, 0.19) + vec3(0.35, 0.8, 0.95) * dot_;
          c += vec3(0.35, 0.45, 0.5) * smoothstep(Ra - 12. - fw, Ra, r);
        } else {
          float k = (r - Ra) / 15.; float f = fract(k);
          float line = smoothstep(0.0, 0.12, f) * (1. - smoothstep(0.45, 0.6, f));
          line = mix(line, 0.45, smoothstep(0.15, 0.6, fw / 15.));
          c = mix(vec3(0.5, 0.38, 0.33), vec3(1.0, 0.92, 0.8), line) * mix(0.85 + 0.15 * h21(vec2(floor(k), Ra)), 0.92, smoothstep(0.15, 0.6, fw / 15.));
        }
        gl_FragColor = vec4(c * uAlpha, 1.);
      }`,
  });
  for (const f of fibres) {
    const cyl = new THREE.CylinderGeometry(f.Ro, f.Ro, L, 72, 1, true); cyl.rotateZ(-Math.PI / 2); cyl.translate(-L / 2, 0, 0);
    const m = new THREE.Mesh(cyl, sheath); m.position.set(0, f.y, f.z); g.add(m);
    const cap = new THREE.CircleGeometry(f.Ro, 96); cap.rotateY(Math.PI / 2);
    const n = cap.attributes.position.count, aF = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { aF[i * 3] = 0; aF[i * 3 + 1] = 0; aF[i * 3 + 2] = f.Ra; }
    cap.setAttribute('aF', new THREE.BufferAttribute(aF, 3));
    const c = new THREE.Mesh(cap, capMat); c.position.set(0.5, f.y, f.z); g.add(c);
  }
  // connective tissue between the fibres (the cut face of it), with the perineurium's layered rim
  const discMat = new THREE.ShaderMaterial({
    uniforms: { uRb: { value: Rb }, uHole: { value: 0 } },
    vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
      uniform float uRb, uHole; varying vec2 vQ;
      void main(){ float r = length(vQ); if (r < uHole) discard;
        float n = fbm(vQ / 260.) * 0.7 + fbm(vQ / 60.) * 0.3;
        vec3 c = mix(vec3(0.13, 0.06, 0.08), vec3(0.32, 0.15, 0.16), n);
        float rim = smoothstep(uRb * 0.955, uRb * 0.965, r);
        float k = (r - uRb * 0.96) / (uRb * 0.008); float fw = fwidth(k);
        float lay = mix(0.5 + 0.5 * sin(k * 6.283), 0.5, smoothstep(0.2, 0.6, fw));
        c = mix(c, mix(vec3(0.62, 0.32, 0.3), vec3(0.92, 0.62, 0.56), lay), rim);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(Rb, 160), discMat); disc.rotation.y = Math.PI / 2; disc.position.x = 0; g.add(disc);
  const perMat = new THREE.MeshPhysicalMaterial({ color: '#B0706A', roughness: 0.5, clearcoat: 0.4 });
  patch(perMat, {
    vHead: 'varying vec3 vObj;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvObj = position;' },
    fHead: `varying vec3 vObj; ${BUMP}`,
    frag: {
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float a = atan(vObj.z, vObj.y);
          float hh = vnoise(vec2(vObj.x * 0.002, a * 6.)) * 30. + vnoise(vec2(vObj.x * 0.02, a * 60.)) * 3.;
          normal = bumpN(-vViewPosition, normal, hh); }`,
    },
  });
  const outerT = new THREE.CylinderGeometry(Rb, Rb, L, 160, 1, true); outerT.rotateZ(-Math.PI / 2); outerT.translate(-L / 2, 0, 0);
  g.add(new THREE.Mesh(outerT, perMat));
  return { group: g, fibres, capMat, discMat };
}

// ---------------------------------------------------------------- the crowd: floating proteins, filaments, bokeh
export function buildCytosol(P, rnd, { n = 900, box = [[-900, -380, -380], [1600, 380, 380]], avoid = [] } = {}) {
  const shapes = [];
  for (let s = 0; s < 5; s++) {
    const r0 = 1.2 + s * 0.9;
    const parts = Array.from({ length: 3 + s }, () => ellipsoid([(rnd() - 0.5) * r0 * 1.6, (rnd() - 0.5) * r0 * 1.6, (rnd() - 0.5) * r0 * 1.6],
      [r0 * (0.5 + 0.5 * rnd()), r0 * (0.5 + 0.5 * rnd()), r0 * (0.5 + 0.5 * rnd())]));
    const f = (x, y, z) => { let d = 1e9; for (const p of parts) d = smin(d, p(x, y, z), r0 * 0.5); return d; };
    const e = r0 * 2.4;
    shapes.push(meshSDF(f, [[-e, -e, -e], [e, e, e]], r0 * 0.28));
  }
  const mat = proteinMat({ color: '#ffffff', rim: '#88CCFF', rimAmt: 0.5, bump: 0.3, freq: 1.4, cut: true });
  const per = Math.ceil(n / shapes.length);
  const meshes = shapes.map((geo) => { const m = new THREE.InstancedMesh(geo, mat, per); m.frustumCulled = false; return m; });
  const items = [];
  const cols = [P.prot1, P.prot2, P.prot3, P.prot4];
  for (let i = 0; i < per * shapes.length; i++) {
    let p;
    for (let tries = 0; tries < 20; tries++) {
      p = new THREE.Vector3(box[0][0] + rnd() * (box[1][0] - box[0][0]), box[0][1] + rnd() * (box[1][1] - box[0][1]), box[0][2] + rnd() * (box[1][2] - box[0][2]));
      if (p.y * p.y + p.z * p.z > 370 * 370) continue;
      if (avoid.some((a) => a(p))) continue;
      break;
    }
    items.push({ p, s: i % shapes.length, k: Math.floor(i / shapes.length), rot: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
      w: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], col: new THREE.Color(cols[i % cols.length]).multiplyScalar(0.55 + 0.5 * rnd()), sc: 0.7 + 0.8 * rnd() });
  }
  items.forEach((it) => meshes[it.s].setColorAt(it.k, it.col));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler();
  const group = new THREE.Group(); meshes.forEach((m) => group.add(m));
  // jiggle: periodic over the video (whole numbers of cycles over D) so the loop is seamless
  function update(t, D, amp = 1) {
    const w0 = (2 * Math.PI) / D;
    for (const it of items) {
      const a = w0 * 23 * t, b = w0 * 31 * t, c = w0 * 17 * t;
      V.set(it.p.x + Math.sin(a + it.w[0]) * 2.2 * amp, it.p.y + Math.sin(b + it.w[1]) * 2.2 * amp, it.p.z + Math.sin(c + it.w[2]) * 2.2 * amp);
      E.set(it.rot.x + Math.sin(a * 0.7 + it.w[1]) * 0.5, it.rot.y + Math.sin(b * 0.6 + it.w[2]) * 0.5, it.rot.z);
      Q.setFromEuler(E); S.setScalar(it.sc);
      M.compose(V, Q, S);
      meshes[it.s].setMatrixAt(it.k, M);
    }
    meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  }
  meshes.forEach((m) => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  return { group, meshes, items, update, mat };
}

/** Neurofilaments: thin wavy fibres with bristly side arms, running roughly along the axon. */
export function buildFilaments(P, rnd, { n = 14, x0 = -2500, x1 = 3000, avoid = () => false } = {}) {
  const group = new THREE.Group();
  const mat = proteinMat({ color: P.nf, rim: '#C9A0FF', rimAmt: 0.4, bump: 0.25, freq: 0.9, cut: true });
  for (let i = 0; i < n; i++) {
    let y, z;
    do { y = (rnd() - 0.5) * 700; z = (rnd() - 0.5) * 700; } while (y * y + z * z > 340 * 340 || (Math.abs(y) < 60 && Math.abs(z) < 60) || avoid(y, z));
    const pts = [];
    const ph = rnd() * 6.28, amp = 10 + 25 * rnd();
    for (let x = x0; x <= x1; x += 150) pts.push(new THREE.Vector3(x, y + Math.sin(x * 0.004 + ph) * amp, z + Math.cos(x * 0.003 + ph * 1.3) * amp));
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 6, 4.5, 7, false), mat));
  }
  return { group, mat };
}

/** Soft out-of-focus specks (bokeh) floating in the haze, as screen-facing points. */
export function buildBokeh(P, rnd, { n = 420, box = [[-1200, -360, -360], [2200, 360, 360]] } = {}) {
  const pos = new Float32Array(n * 3), size = new Float32Array(n), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos.set([box[0][0] + rnd() * (box[1][0] - box[0][0]), box[0][1] + rnd() * (box[1][1] - box[0][1]), box[0][2] + rnd() * (box[1][2] - box[0][2])], i * 3);
    size[i] = 2 + rnd() * 9; seed[i] = rnd() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const U = { uPhase: { value: 0 }, uAlpha: { value: 1 }, uColor: { value: new THREE.Color(P.bokeh) }, uScale: { value: 1 }, uFocus: { value: 120 } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize, aSeed; uniform float uPhase, uScale, uFocus; varying float vA; varying float vBlur;
      void main(){
        vec3 p = position + vec3(sin(uPhase * 3. + aSeed) * 6., sin(uPhase * 4. + aSeed * 0.7) * 6., cos(uPhase * 2. + aSeed * 1.7) * 6.);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float dz = -mv.z;
        float coc = clamp(abs(dz - uFocus) / uFocus, 0., 3.);
        vBlur = coc;
        gl_PointSize = clamp(aSize * uScale * (900. / dz) * (0.6 + coc), 1., 260.);
        vA = (0.35 + 0.65 * fract(aSeed * 7.13)) / (1. + coc * coc * 0.8) * smoothstep(50., 180., dz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying float vA; varying float vBlur;
      void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1.) discard;
        float disk = smoothstep(1., 0.82 - 0.1 * vBlur, d) * (0.75 + 0.25 * smoothstep(0.5, 0.95, d));
        gl_FragColor = vec4(uColor * disk * vA * uAlpha * 0.22, 1.); }`,
  }));
  pts.frustumCulled = false;
  return { points: pts, U };
}

/** The backdrop: a sphere around the camera, deep navy with a teal glow, so the haze has somewhere to go. */
export function buildBackdrop(P) {
  const U = { uTop: { value: new THREE.Color(P.bg_top) }, uLow: { value: new THREE.Color(P.bg_low) }, uGlow: { value: new THREE.Color(P.haze) },
    uGlowDir: { value: new THREE.Vector3(1, 0.15, 0).normalize() }, uAmt: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uTop, uLow, uGlow, uGlowDir; uniform float uAmt; varying vec3 vD;
      void main(){ vec3 c = mix(uLow, uTop, smoothstep(-0.6, 0.8, vD.y));
        float g = abs(dot(vD, uGlowDir)); c += uGlow * (pow(g, 8.) * 0.8 + pow(g, 2.) * 0.25);
        gl_FragColor = vec4(c * uAmt, 1.); }`,
  }));
  mesh.renderOrder = -100; mesh.frustumCulled = false;
  // follow the camera exactly (its own matrices, so it never lags a frame)
  mesh.onBeforeRender = (r, s, cam) => {
    mesh.position.copy(cam.position); mesh.scale.setScalar(cam.far * 0.5);
    mesh.updateMatrixWorld(true);
    mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, mesh.matrixWorld);
  };
  return { mesh, U };
}

export { NOISE };
