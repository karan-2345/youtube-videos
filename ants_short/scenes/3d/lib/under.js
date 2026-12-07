// scenes/3d/lib/under.js -- inside the nest at ant scale (units: millimetres).
// A fungus-garden chamber: walls of packed soil pellets, two tunnel mouths, and the garden itself, a sponge of fungus
// (a warped gyroid inside a lumpy blob) dotted with the white clusters of swollen fungus tips the ants eat, fresh leaf
// pulp on top, old brown garden below. The queen in a hollow of the garden with her attendants, workers tending it, a
// mould patch being weeded out. The same room re-dressed as a rubbish dump: a heap of spent garden and waste, with
// the old, dark workers who work there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { meshSDF, ellipsoid, smin, smax } from './sdf.js';
import { patch, patchW, NOISE, mulberry, vnoise as jvn, fbm as jfbm } from './common.js';
import { antGeometry, antMaterial, AntCrowd, fragmentGeometry, leafMaterial } from './ant.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const ROOM = { rx: 175, ry: 128, rz: 175, floor: -80 };

// a cheap 3D value noise for geometry
function h3(x, y, z) { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, u) => a + (b - a) * u;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy),
           L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}

const roomSDF = ellipsoid([0, 0, 0], [ROOM.rx, ROOM.ry, ROOM.rz]);

// ---------------------------------------------------------------- the garden's distance field
function gardenSDF() {
  const parts = [ellipsoid([0, -62, 0], [152, 100, 146]), ellipsoid([-55, -20, 30], [70, 52, 70]), ellipsoid([60, -26, -35], [72, 50, 66]),
    ellipsoid([15, -18, 70], [58, 44, 54]), ellipsoid([-40, -30, -75], [62, 46, 50])];
  const f = 2 * Math.PI / 27;
  return (x, y, z) => {
    let b = 1e9; for (const p of parts) b = smin(b, p(x, y, z), 18);
    b += (vn3(x * 0.05, y * 0.05, z * 0.05) - 0.5) * 9;
    b = smax(b, roomSDF(x, y, z) + 3, 6);
    b = Math.max(b, ROOM.floor + 0.5 - y);
    if (b > 8) return b;
    // the sponge: a warped gyroid, solid where g > -0.55 (a labyrinth of holes through it)
    const wx = x * f + 0.7 * Math.sin(y * f * 0.41 + 1.3) + 0.5 * Math.sin(z * f * 0.23);
    const wy = y * f + 0.7 * Math.sin(z * f * 0.37 + 2.1) + 0.5 * Math.sin(x * f * 0.29);
    const wz = z * f + 0.7 * Math.sin(x * f * 0.43 + 0.4) + 0.5 * Math.sin(y * f * 0.31);
    const g = Math.sin(wx) * Math.cos(wy) + Math.sin(wy) * Math.cos(wz) + Math.sin(wz) * Math.cos(wx);
    const th = -0.5 + 0.35 * (vn3(x * 0.03 + 5, y * 0.03, z * 0.03) - 0.5);
    const dp = -(g - th) / (f * 1.6);
    return smax(b, dp, 1.5);
  };
}

export function buildUnder({ seed = 9 } = {}) {
  const group = new THREE.Group();
  const R = mulberry(seed);
  const U = { uTime: { value: 0 }, uGrowY: { value: 999 }, uMould: { value: new THREE.Vector4(0, 0, 0, 0) }, uDump: { value: 0 } };

  // ------------------------------------------------ the room: packed pellet walls (BackSide), two tunnel mouths
  const MOUTHS = [[V3(-0.95, -0.1, -0.3).normalize(), 22], [V3(0.55, 0.25, -0.8).normalize(), 18]];
  {
    const g = new THREE.SphereGeometry(1, 160, 110);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = V3(p.getX(i), p.getY(i), p.getZ(i));
      const n = 1 + (jfbm(d.x * 3 + d.z * 2 + 7, d.y * 3 - d.z, 4) - 0.5) * 0.12;
      let x = d.x * ROOM.rx * n, y = d.y * ROOM.ry * n, z = d.z * ROOM.rz * n;
      if (y < ROOM.floor) y = ROOM.floor - 2 + (jvn(x * 0.05, z * 0.05) - 0.5) * 3;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const mouthU = MOUTHS.map(([d, r]) => new THREE.Vector4(d.x, d.y, d.z, r));
    const m = patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.BackSide }), {
      uniforms: { uMouth: { value: mouthU }, uDump: U.uDump },
      fHead: `uniform vec4 uMouth[2]; uniform float uDump;
        float cells(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.;
          for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++){
            vec3 o = vec3(float(a), float(b), float(c)); vec3 r = o + vec3(h31(i + o), h31(i + o + 7.1), h31(i + o + 3.7)) - f;
            d = min(d, dot(r, r)); }
          return sqrt(d); }`,
      frag: {
        '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
          for (int i = 0; i < 2; i++) { vec3 d = normalize(vW); float a = acos(clamp(dot(d, uMouth[i].xyz), -1., 1.)) * length(vW); if (a < uMouth[i].w) discard; }`,
        '#include <color_fragment>': `#include <color_fragment>
          { float c = cells(vW * 0.42);                         // pellets about 2.4 mm across, pressed into the wall
            float c2 = cells(vW * 0.15 + 3.0);
            vec3 base = mix(vec3(0.36, 0.13, 0.06), vec3(0.55, 0.23, 0.11), vnoise3(vW * 0.06));
            base = mix(base, vec3(0.25, 0.17, 0.12), uDump * 0.6);
            base *= 0.62 + 0.55 * smoothstep(0.15, 0.75, c);
            base *= 0.85 + 0.2 * c2;
            diffuseColor.rgb = base; }`,
      },
    });
    const room = new THREE.Mesh(g, m);
    room.receiveShadow = true;
    group.add(room);
    // the tunnels out of the mouths: dark throats
    for (const [d, r] of MOUTHS) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 0.8, 160, 24, 1, true),
        patchW(new THREE.MeshStandardMaterial({ color: '#3A170A', roughness: 1, side: THREE.BackSide }), {
          fHead: '', frag: { '#include <color_fragment>': `#include <color_fragment>
            diffuseColor.rgb *= 0.5 + 0.5 * vnoise3(vW * 0.4); ` } }));
      const at = V3(d.x * ROOM.rx, d.y * ROOM.ry, d.z * ROOM.rz).multiplyScalar(0.98);
      tube.position.copy(at).addScaledVector(d, 78);
      tube.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
      tube.receiveShadow = true;
      group.add(tube);
    }
  }

  // ------------------------------------------------ the garden
  const G = gardenSDF();
  const garden = new THREE.Group(); group.add(garden);
  const gGeo = meshSDF(G, [[-165, ROOM.floor - 1, -160], [165, 60, 160]], 2.3);
  const gMat = patchW(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.78, sheen: 1.0, sheenRoughness: 0.45, sheenColor: new THREE.Color('#FFF6E0'), side: THREE.DoubleSide }), {
    uniforms: U,
    vHead: 'uniform float uGrowY, uTime; varying float vGrow;',
    vBegin: `{ float gr = clamp((uGrowY - position.y) / 26.0 + (vnoise3(position * 0.08) - 0.5) * 0.9, 0.0, 1.0);
        vGrow = gr; transformed -= objectNormal * (1.0 - gr) * 3.2; }`,
    fHead: `uniform float uGrowY, uTime; uniform vec4 uMould; varying float vGrow;
      float gMould = 0.0;
      float fz(vec3 p){ return vnoise3(p * 2.2) * 0.5 + vnoise3(p * 5.3) * 0.3 + vnoise3(p * 11.0) * 0.2; }`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (vGrow < 0.03) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vW;
          float age = smoothstep(30.0, -70.0, p.y + (vnoise3(p * 0.04) - 0.5) * 30.0);  // old garden below
          vec3 fresh = vec3(0.93, 0.90, 0.80), old = vec3(0.52, 0.40, 0.26);
          vec3 c = mix(fresh, old, age * 0.85);
          float fuzz = fz(p);
          c *= 0.74 + 0.42 * fuzz;
          // the mycelium's mottling: cream, buff and grey patches, darker in the folds
          float mot = vnoise3(p * 0.16 + 3.0);
          c *= mix(vec3(1.0), vec3(0.86, 0.80, 0.70), smoothstep(0.4, 0.8, mot));
          c *= mix(vec3(1.0), vec3(0.80, 0.82, 0.84), smoothstep(0.55, 0.85, vnoise3(p * 0.07 + 11.0)) * 0.6);
          // hyphal sparkle: tiny bright threads catching the light
          c += vec3(0.10, 0.09, 0.07) * smoothstep(0.86, 0.95, vnoise3(p * 9.0));
          // fresh leaf pulp worked in on top: green-grey flecks
          float pulp = smoothstep(0.62, 0.78, vnoise3(p * 0.35 + 9.0)) * smoothstep(-5.0, 30.0, p.y);
          c = mix(c, vec3(0.30, 0.38, 0.18), pulp * 0.7);
          // the mould being weeded: a dark, grey-green fuzzy patch
          float md = length(p - uMould.xyz);
          float mk = (1.0 - smoothstep(uMould.w * 0.6, uMould.w, md + (vnoise3(p * 0.6) - 0.5) * 4.0)) * step(0.01, uMould.w);
          c = mix(c, vec3(0.08, 0.10, 0.07) * (0.6 + 0.8 * fuzz), mk); gMould = mk;
          // new growth at the front glows a little whiter
          c = mix(c, vec3(1.0, 0.98, 0.92), (1.0 - smoothstep(0.0, 0.6, vGrow)) * 0.5);
          if (!gl_FrontFacing) c *= 0.8;
          diffuseColor.rgb = c; }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.85, 0.65) * 0.05;`,
      '#include <lights_physical_fragment>': `#include <lights_physical_fragment>
        material.sheenColor *= 1.0 - 0.9 * gMould;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { // fuzzy relief: a bump from the same noise, in view space (screen derivatives)
          vec3 pp = -vViewPosition;
          float h = fz(vW) * 0.9 + vnoise3(vW * 0.5) * 1.6;
          vec3 dpx = dFdx(pp), dpy = dFdy(pp);
          float hx = dFdx(h), hy = dFdy(h);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (hx * r1 + hy * r2);
          normal = normalize(abs(det) * normal - grad * 0.55); }`,
    },
  });
  const gMesh = new THREE.Mesh(gGeo, gMat);
  gMesh.castShadow = true; gMesh.receiveShadow = true;
  // the shadow grows with the garden: without this the not-yet-grown top shades the inside of the sponge
  gMesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
    uniforms: U,
    vHead: `${NOISE}\nuniform float uGrowY; varying float vGrow;`,
    fHead: 'varying float vGrow;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
      vGrow = clamp((uGrowY - position.y) / 26.0 + (vnoise3(position * 0.08) - 0.5) * 0.9, 0.0, 1.0);
      transformed -= normal * (1.0 - vGrow) * 3.2;` },
    frag: { '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
      if (vGrow < 0.03) discard;` },
  });
  garden.add(gMesh);

  // the garden's top as a height map (for ants walking on it), holes bridged
  const HM = { x0: -160, z0: -160, step: 2.5, n: 129 };
  const hmap = new Float32Array(HM.n * HM.n);
  for (let j = 0; j < HM.n; j++) for (let i = 0; i < HM.n; i++) {
    const x = HM.x0 + i * HM.step, z = HM.z0 + j * HM.step;
    let y = 60; while (y > ROOM.floor && G(x, y, z) > 0) y -= 0.7;
    hmap[i + j * HM.n] = y;
  }
  const hm2 = new Float32Array(hmap.length);
  for (let j = 0; j < HM.n; j++) for (let i = 0; i < HM.n; i++) {
    let m = -1e9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const ii = Math.min(HM.n - 1, Math.max(0, i + a)), jj = Math.min(HM.n - 1, Math.max(0, j + b)); m = Math.max(m, hmap[ii + jj * HM.n]); }
    hm2[i + j * HM.n] = m;
  }
  const topH = (x, z) => {
    const fx = (x - HM.x0) / HM.step, fz = (z - HM.z0) / HM.step;
    const i = Math.min(HM.n - 2, Math.max(0, Math.floor(fx))), j = Math.min(HM.n - 2, Math.max(0, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const a = hm2[i + j * HM.n], b = hm2[i + 1 + j * HM.n], c = hm2[i + (j + 1) * HM.n], d = hm2[i + 1 + (j + 1) * HM.n];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v - 0.6;
  };

  // gongylidia: clusters of swollen white hyphal tips on the garden's surface
  const pos = gGeo.attributes.position, nrm = gGeo.attributes.normal;
  const surf = [];
  for (let i = 0; i < pos.count; i += 1) if (nrm.getY(i) > 0.25) surf.push(i);
  const clusterGeo = (() => {
    const parts = [];
    const r = mulberry(4);
    for (let k = 0; k < 9; k++) {
      const s = new THREE.SphereGeometry(0.34 + r() * 0.22, 8, 6);
      const a = r() * 6.28, rr = k === 0 ? 0 : 0.35 + r() * 0.45;
      s.translate(Math.cos(a) * rr, 0.25 + r() * 0.35 + (k === 0 ? 0.3 : 0), Math.sin(a) * rr);
      s.deleteAttribute('uv'); parts.push(s);
    }
    return mergeGeometries(parts);
  })();
  const gonMat = patchW(new THREE.MeshPhysicalMaterial({ color: '#F6F2E4', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: new THREE.Color('#2A2418') }), {
    uniforms: U,
    vHead: 'uniform float uGrowY;',
    vBegin: `#ifdef USE_INSTANCING
        { float iy = instanceMatrix[3].y; float gr = clamp((uGrowY - iy) / 26.0 - 0.3, 0.0, 1.0); transformed *= gr; }
      #endif`,
  });
  const NG = 3800;
  const gon = new THREE.InstancedMesh(clusterGeo, gonMat, NG);
  {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let k = 0; k < NG; k++) {
      const i = surf[Math.floor(R() * surf.length)];
      const p = V3(pos.getX(i), pos.getY(i), pos.getZ(i)), n = V3(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      q.setFromUnitVectors(V3(0, 1, 0), n);
      const s = (0.8 + R() * 0.9) * (p.y > -20 ? 1 : 0.7);
      M.compose(p.addScaledVector(n, -0.2), q, V3(s, s, s));
      gon.setMatrixAt(k, M); gon.setColorAt(k, c.setRGB(1, 0.98 - R() * 0.05, 0.92 - R() * 0.08));
    }
    gon.castShadow = false; gon.receiveShadow = true;
    garden.add(gon);
  }
  // fresh leaf pulp: small green-grey dabs on the top
  {
    const geo = new THREE.IcosahedronGeometry(1, 2); geo.scale(1, 0.6, 0.85);
    const im = new THREE.InstancedMesh(geo, patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), { uniforms: U, vHead: 'uniform float uGrowY;', vBegin: `#ifdef USE_INSTANCING
        { float iy = instanceMatrix[3].y; transformed *= clamp((uGrowY - iy) / 26.0 - 0.3, 0.0, 1.0); }
      #endif` }), 420);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    let k = 0;
    while (k < 420) {
      const i = surf[Math.floor(R() * surf.length)];
      if (pos.getY(i) < 0 || nrm.getY(i) < 0.7) continue;
      const s = 0.7 + R() * 1.4;
      q.setFromUnitVectors(V3(0, 1, 0), V3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)));
      M.compose(V3(pos.getX(i), pos.getY(i) - 0.3, pos.getZ(i)), q, V3(s, s, s));
      im.setMatrixAt(k, M); im.setColorAt(k, c.setRGB(0.16 + R() * 0.1, 0.24 + R() * 0.1, 0.08 + R() * 0.05)); k++;
    }
    im.receiveShadow = true;
    garden.add(im);
  }

  // ------------------------------------------------ the dump: a heap of spent garden and waste (dump mode only)
  const dump = new THREE.Group(); group.add(dump);
  const heapH = (x, z) => {
    const r = Math.sqrt(x * x + (z + 10) * (z + 10));
    return ROOM.floor + 105 * Math.exp(-(r * r) / (2 * 85 * 85)) + (jfbm(x * 0.04 + 1, z * 0.04, 4) - 0.5) * 16 + 6;
  };
  {
    const g = new THREE.PlaneGeometry(330, 330, 200, 200); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heapH(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), {
      frag: { '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vW; float n = vnoise3(p * 0.5), n2 = vnoise3(p * 1.7 + 4.0), n3 = vnoise3(p * 0.08);
          vec3 c = mix(vec3(0.13, 0.09, 0.06), vec3(0.32, 0.24, 0.16), n);
          c = mix(c, vec3(0.42, 0.38, 0.30), smoothstep(0.7, 0.85, n2) * 0.7);       // spent fungus, grey
          c = mix(c, vec3(0.20, 0.24, 0.16), smoothstep(0.6, 0.8, n3) * 0.5);        // mould
          diffuseColor.rgb = c; }` },
    });
    const heap = new THREE.Mesh(g, m); heap.receiveShadow = true; dump.add(heap);
    // crumbs and lumps of waste on it
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), 3200);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    const cols = ['#2A1C12', '#3E2C1C', '#5A4A38', '#6E6656', '#1C1A14', '#4A3A20', '#3A4430'];
    for (let k = 0; k < 3200; k++) {
      const x = (R() - 0.5) * 300, z = (R() - 0.5) * 300;
      const s = R() < 0.9 ? 0.7 + R() * 1.8 : 2.5 + R() * 3;
      e.set(R() * 6, R() * 6, R() * 6); q.setFromEuler(e);
      M.compose(V3(x, heapH(x, z) + s * 0.3, z), q, V3(s, s * 0.7, s));
      im.setMatrixAt(k, M); im.setColorAt(k, c.set(cols[Math.floor(R() * cols.length)]).multiplyScalar(0.7 + R() * 0.5));
    }
    im.castShadow = true; im.receiveShadow = true;
    dump.add(im);
  }

  // ------------------------------------------------ ants: workers, the queen, a few heroes; the piece they carry
  const antGeo = antGeometry({ h: 0.2, radial: 6 });
  const crowd = new AntCrowd(antGeo, antMaterial(), 260);
  group.add(crowd.mesh);
  const queenGeo = antGeometry({ h: 0.3, radial: 8, queen: true });
  const queen = new AntCrowd(queenGeo, antMaterial({ roughness: 0.35 }), 1);
  group.add(queen.mesh);
  // a held leaf piece (chewing), a gongylidia cluster being eaten, a mould crumb being carried out, a waste pellet
  const pieceLeaf = new THREE.Mesh(fragmentGeometry(7), leafMaterial({ color: '#4C8A2A', back: 0.25 }));
  const pulp = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#4E6A2A', roughness: 0.35, clearcoat: 0.8 }));
  const mouthful = new THREE.Mesh(clusterGeo, new THREE.MeshPhysicalMaterial({ color: '#F6F2E4', roughness: 0.28, clearcoat: 0.6, emissive: new THREE.Color('#2A2418') }));
  const crumb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), {
    frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb = vec3(0.16, 0.19, 0.14) * (0.6 + 0.8 * vnoise3(vW * 3.0));` } }));
  const pellet = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#2E2216', roughness: 0.95 }));
  for (const m of [pieceLeaf, pulp, mouthful, crumb, pellet]) { m.castShadow = true; m.receiveShadow = true; m.visible = false; group.add(m); }

  // the workers on the garden: tending in place (a step forward and back, antennae busy)
  const workers = [];
  {
    let k = 0;
    while (workers.length < 150 && k < 20000) {
      k++;
      const x = (R() - 0.5) * 290, z = (R() - 0.5) * 290;
      if (x * x / (150 * 150) + z * z / (145 * 145) > 0.8) continue;
      const y = topH(x, z);
      if (y < -40) continue;
      const minim = R() < 0.35;
      workers.push({ x, z, yaw: R() * 6.28, size: minim ? 0.35 + R() * 0.12 : 0.6 + R() * 0.45, ph: R() * 6.28, f: 0.4 + R() * 0.8, reach: 1 + R() * 2.5, tint: 0.95 + R() * 0.1 });
    }
  }
  // old workers on the heap (dump mode): darker, slower
  const old = [];
  for (let k = 0; k < 70; k++) {
    const a = R() * 6.28, r = R() * 120;
    old.push({ x: Math.cos(a) * r, z: Math.sin(a) * r - 10, yaw: R() * 6.28, size: 0.75 + R() * 0.35, ph: R() * 6.28, f: 0.25 + R() * 0.4, reach: 3 + R() * 6, tint: 0.42 + R() * 0.12, turn: (R() - 0.5) * 0.6 });
  }
  const QUEEN = { x: 52, z: 38, yaw: 2.6, size: 1.35 };

  const STRIDE = 4.9;
  const tmp = new THREE.Matrix4(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), tp = new THREE.Vector3();
  /** Put a world-space object in an ant's mandibles: local offset (ant mm), extra rotation, scale. */
  function inJaws(obj, idx, local, scale, rot = null, crowdRef = crowd) {
    crowdRef.matrixOf(idx, tmp);
    const L = new THREE.Matrix4().makeTranslation(local.x, local.y, local.z);
    if (rot) L.multiply(new THREE.Matrix4().makeRotationFromEuler(rot));
    L.scale(V3(scale, scale, scale));
    tmp.multiply(L);
    tmp.decompose(obj.position, obj.quaternion, obj.scale);
    obj.visible = scale > 0.001;
  }
  function slopeAt(x, z, yaw, size) {
    const fx = Math.cos(yaw) * 4 * size, fz = -Math.sin(yaw) * 4 * size;
    const hf = topH(x + fx, z + fz), hb = topH(x - fx, z - fz);
    return { y: Math.max(topH(x, z), (hf + hb) / 2), pitch: Math.atan2(hf - hb, 8 * size) * 0.7 };
  }

  /**
   * mode 'garden' | 'dump'. heroes: list of {pos, yaw, pitch, scale, phase, amp, ant, mand, tint} placed as given.
   * walkers: list of {path: (t) -> {x, z}, size, tint, ...} that walk on the garden or heap.
   */
  function update(t, { mode = 'garden', grow = 1, mould = null, heroes = [], walkers = [], queenOn = true, crowdOn = true, clear = [] } = {}) {
    U.uTime.value = t;
    U.uGrowY.value = grow >= 1 ? 999 : lerpN(ROOM.floor - 30, 80, grow);
    U.uDump.value = mode === 'dump' ? 1 : 0;
    if (mould) U.uMould.value.set(mould.x, mould.y, mould.z, mould.r); else U.uMould.value.set(0, 0, 0, 0);
    garden.visible = mode === 'garden'; dump.visible = mode === 'dump';
    for (const m of [pieceLeaf, pulp, mouthful, crumb, pellet]) m.visible = false;
    crowd.begin(); queen.begin();
    if (mode === 'garden' && crowdOn) {
      const gy = U.uGrowY.value;
      for (const w of workers) {
        const y0 = topH(w.x, w.z);
        if (y0 > gy - 10) continue;                       // not yet grown under it
        let blocked = false; for (const c of clear) if ((w.x - c.x) * (w.x - c.x) + (w.z - c.z) * (w.z - c.z) < c.r * c.r) blocked = true;
        if (blocked) continue;
        const step = Math.sin(t * w.f + w.ph) * w.reach;
        const yaw = w.yaw + 0.25 * Math.sin(t * w.f * 0.7 + w.ph * 2);
        const x = w.x + Math.cos(yaw) * step, z = w.z - Math.sin(yaw) * step;
        const s = slopeAt(x, z, yaw, w.size);
        crowd.put(V3(x, s.y, z), yaw, { pitch: s.pitch, scale: w.size, phase: step / (STRIDE * w.size) * 6.28, amp: 0.36, ant: t * 7 + w.ph, mand: 0.15 + 0.15 * Math.sin(t * 5 + w.ph), tint: w.tint });
      }
      if (queenOn) {
        const s = slopeAt(QUEEN.x, QUEEN.z, QUEEN.yaw, 1.6);
        queen.put(V3(QUEEN.x, s.y + 0.3, QUEEN.z), QUEEN.yaw, { pitch: s.pitch * 0.5, scale: QUEEN.size, phase: 0, amp: 0.0, ant: t * 3, mand: 0.05 });
        // her attendants: a ring of workers facing her, grooming; minims riding on her
        for (let k = 0; k < 9; k++) {
          const a = QUEEN.yaw + (k / 9) * 6.28 + 0.3 * Math.sin(t * 0.5 + k);
          const rr = 15 + 3 * Math.sin(k * 2.1) + 1.2 * Math.sin(t * 1.7 + k);
          const ax = QUEEN.x + Math.cos(a) * rr * 1.25 - Math.cos(QUEEN.yaw) * 4, az = QUEEN.z - Math.sin(a) * rr * 0.85 + Math.sin(QUEEN.yaw) * 4;
          const yaw = Math.atan2(-(QUEEN.z - az), QUEEN.x - ax);
          const s2 = slopeAt(ax, az, yaw, 0.8);
          crowd.put(V3(ax, s2.y, az), yaw, { pitch: s2.pitch + 0.1, scale: 0.75 + 0.1 * Math.sin(k * 3.3), phase: Math.sin(t * 2 + k) * 0.6, amp: 0.3, ant: t * 13 + k, mand: 0.2 + 0.2 * Math.sin(t * 9 + k) });
        }
        queen.matrixOf(0, tmp);
        for (let k = 0; k < 5; k++) {
          const lx = -9.5 + k * 1.4 + 0.5 * Math.sin(t * 0.9 + k), lz = (k % 2 ? 1.5 : -1.3);
          const ly = 2.7 + 3.0 * Math.sqrt(Math.max(0, 1 - ((lx + 6.4) / 4.4) ** 2 - (lz / 3.1) ** 2)) + 0.15;
          const lp = V3(lx, ly, lz);
          const wp = lp.clone().applyMatrix4(tmp);
          crowd.put(wp, QUEEN.yaw + (k % 2 ? 0.6 : -0.7) + 0.4 * Math.sin(t * 1.3 + k), { pitch: -0.2, scale: 0.3, phase: t * 3 + k, amp: 0.25, ant: t * 12 + k, mand: 0.2 });
        }
      }
    }
    if (mode === 'dump') {
      for (const w of old) {
        const step = Math.sin(t * w.f + w.ph) * w.reach;
        const yaw = w.yaw + w.turn * Math.sin(t * 0.3 + w.ph);
        const x = w.x + Math.cos(yaw) * step, z = w.z - Math.sin(yaw) * step;
        const fx = Math.cos(yaw) * 4 * w.size, fz = -Math.sin(yaw) * 4 * w.size;
        const pitch = Math.atan2(heapH(x + fx, z + fz) - heapH(x - fx, z - fz), 8 * w.size) * 0.8;
        crowd.put(V3(x, heapH(x, z) + 0.4, z), yaw, { pitch, scale: w.size, phase: step / (STRIDE * w.size) * 6.28, amp: 0.34, ant: t * 4 + w.ph, mand: 0.15, tint: w.tint });
      }
    }
    const heroIdx = [];
    for (const h of heroes) heroIdx.push(crowd.put(h.pos, h.yaw, h));
    for (const w of walkers) {
      const p = w.path(t), p2 = w.path(t + 0.05);
      const yaw = Math.atan2(-(p2.z - p.z), p2.x - p.x);
      const hgt = mode === 'dump' ? (x, z) => heapH(x, z) + 0.4 : topH;
      const fx = Math.cos(yaw) * 4 * w.size, fz = -Math.sin(yaw) * 4 * w.size;
      const pitch = Math.atan2(hgt(p.x + fx, p.z + fz) - hgt(p.x - fx, p.z - fz), 8 * w.size) * 0.8;
      const y = Math.max(hgt(p.x, p.z), (hgt(p.x + fx, p.z + fz) + hgt(p.x - fx, p.z - fz)) / 2);
      heroIdx.push(crowd.put(V3(p.x, y, p.z), yaw, { pitch, scale: w.size, phase: (p.d ?? 0) / (STRIDE * w.size) * 6.28, amp: 0.36, ant: t * 9, mand: w.mand ?? 0.05, tint: w.tint ?? 1 }));
    }
    crowd.commit(); queen.commit();
    queen.mesh.visible = mode === 'garden' && queenOn;
    return heroIdx;
  }
  const lerpN = (a, b, u) => a + (b - a) * u;

  /** The garden's real top surface near (x, z): the highest upward-facing vertex within r mm. */
  function surfacePoint(x, z, r = 4) {
    let best = null;
    for (const i of surf) {
      const dx = pos.getX(i) - x, dz = pos.getZ(i) - z;
      if (dx * dx + dz * dz > r * r || nrm.getY(i) < 0.6) continue;
      if (!best || pos.getY(i) > best.y) best = V3(pos.getX(i), pos.getY(i), pos.getZ(i));
    }
    return best || V3(x, topH(x, z), z);
  }
  return { group, U, update, topH, surfacePoint, heapH, inJaws, pieceLeaf, pulp, mouthful, crumb, pellet, crowd, queen, QUEEN, garden, dump, workers, gon };
}
