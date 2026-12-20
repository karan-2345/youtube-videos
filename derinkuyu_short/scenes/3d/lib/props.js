// scenes/3d/lib/props.js -- what fills the city: oil lamps and their flames, rolling stone doors, the 1963 cellar wall,
// stair steps, the kitchen's clay oven, jars, sacks, kilims, straw, benches; tools (sledgehammer, lantern, pick, bucket,
// torches); the water at the bottom of the deep well.
//
// Static things take the rock's baked light (city.bakeGeo + the prop variant of the rock shader); moving things take the
// lamp slots (underLit). Flames are camera-facing instanced quads, additive, switched by floor.
import * as THREE from 'three';
import { mulberry, patch } from './common.js';
import { underLit } from './lamplight.js';
import { LV, ROOMS, TUNNELS, DOORS, DOOR_R, DOOR_T, OVEN, SHAFTS, WATER_Y, floorOf, roomById } from './layout.js';
import { restX, doorZ } from './city.js';

const C3 = (h) => new THREE.Color(h);
/** A non-indexed geometry with a per-vertex colour attribute aCol (for the baked prop shader). */
function painted(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = typeof hex === 'string' ? C3(hex) : hex, n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('aCol', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
function mergeAttr(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const names = ['position', 'normal', 'aCol'], out = new THREE.BufferGeometry();
  for (const k of names) {
    const a = new Float32Array(n * 3); let o = 0;
    for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, 3));
  }
  return out;
}
const TUFF = new THREE.Color(0.7, 0.7, 0.7);         // the prop shader's code for "use the tuff texture"
const boxAt = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };

// ---------------------------------------------------------------- flames (lamps, torches, the lantern, the oven)
export function buildFlames(cap) {
  const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3), aS = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
  g.setAttribute('aC', aC); g.setAttribute('aS', aS); g.instanceCount = 0;
  const U = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aC; attribute vec4 aS; varying vec2 vUv; varying vec4 vS;
      void main(){
        vUv = uv; vS = aS;
        vec4 mv = viewMatrix * vec4(aC, 1.);
        float glow = step(0.5, aS.w);                      // kind: 0 flame (anchored at its foot), 1 glow (centred)
        vec2 q = position.xy; if (glow > 0.5) q.y -= 0.5;
        mv.xy += q * aS.xy;
        mv.z += 0.02;
        gl_Position = aS.z <= 0.001 ? vec4(0., 0., -2., 1.) : projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv; varying vec4 vS;
      void main(){
        float seed = fract(vS.w) * 100.;
        if (vS.w >= 0.5) {                                   // soft round glow
          vec2 d = vUv - 0.5; float r = length(d) * 2.;
          float k = exp(-r * r * 4.) - 0.018; if (k <= 0.) discard;
          gl_FragColor = vec4(vec3(1.0, 0.55, 0.22) * k * vS.z * 0.45, 1.); return;
        }
        float y = vUv.y, t = uTime * (1. + fract(seed * 1.7) * 0.4);
        float sway = (sin(t * 7.1 + seed) * 0.6 + sin(t * 13.3 + seed * 2.) * 0.4) * 0.09 * y * y;
        float x = (vUv.x - 0.5) + sway;
        float w = 0.48 * pow(max(y, 0.), 0.45) * pow(max(1. - y, 0.), 0.9) * (1. + 0.12 * sin(t * 17. + seed * 3.));
        float a = smoothstep(w, w * 0.25, abs(x)) * smoothstep(0., 0.06, y);
        if (a <= 0.003) discard;
        float core = smoothstep(w * 0.6, 0., abs(x)) * smoothstep(0.75, 0.15, y);
        vec3 c = mix(vec3(1.0, 0.32, 0.06), vec3(1.0, 0.86, 0.6), core);
        c = mix(c, vec3(0.35, 0.45, 1.0), smoothstep(0.12, 0.0, y) * 0.6);
        gl_FragColor = vec4(c * a * vS.z * 2.2, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'flames';
  let n = 0;
  return {
    mesh, U,
    begin() { n = 0; },
    /** a flame of width w, height h standing at (x, y, z); glow adds a halo of radius rg */
    add(x, y, z, w, h, k, seed = 0, rg = 0) {
      if (k <= 0.002 || n >= cap - 2) return;
      aC.setXYZ(n, x, y, z); aS.setXYZW(n, w, h, k, (seed * 0.137) % 0.49); n++;
      if (rg > 0) { aC.setXYZ(n, x, y + h * 0.4, z); aS.setXYZW(n, rg, rg, k, 0.5 + (seed * 0.137) % 0.49); n++; }
    },
    commit() { g.instanceCount = n; aC.needsUpdate = true; aS.needsUpdate = true; },
  };
}

// ---------------------------------------------------------------- moving stone (doors, wall blocks): tuff with a chisel bump
export function stoneStd(U, { color = 0xffffff, rough = 0.95, whitewash = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: true });
  return underLit(mat, U, {
    vHead: 'varying vec3 vOP2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP2 = position;' }, fHead: 'varying vec3 vOP2;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float big = vnoise3(vOP2 * 1.6), fine = vnoise3(vOP2 * 9.), sp = vnoise3(vOP2 * 23.);
          diffuseColor.rgb *= mix(vec3(0.92, 0.88, 0.82), vec3(1.06, 1.0, 0.94), big) * (0.9 + 0.14 * fine);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.88, 0.82), smoothstep(0.86, 0.93, sp) * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.28, 0.26), smoothstep(0.1, 0.04, sp) * 0.5); }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float h = vnoise3(vOP2 * 7.) * 0.6 + vnoise3(vOP2 * 23.) * 0.3; vec3 p = vOP2;
          vec3 dpdx = dFdx(p), dpdy = dFdy(p); float dhdx = dFdx(h), dhdy = dFdy(h);
          vec3 N = normal; vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx); float det = dot(dpdx, r1);
          normal = normalize(abs(det) * N - 0.012 * sign(det) * (dhdx * r1 + dhdy * r2)); }`,
    },
  });
}

// ---------------------------------------------------------------- the rolling stones
export function buildDoors(U) {
  const group = new THREE.Group(); group.name = 'doors';
  const prof = [];
  const R = DOOR_R, T = DOOR_T;
  // a thick millstone: bevelled, slightly irregular rim, a hole through the middle (for the bar that moved it)
  prof.push(new THREE.Vector2(0.11, -T / 2), new THREE.Vector2(R - 0.06, -T / 2), new THREE.Vector2(R, -T / 2 + 0.07), new THREE.Vector2(R + 0.01, 0),
    new THREE.Vector2(R, T / 2 - 0.07), new THREE.Vector2(R - 0.06, T / 2), new THREE.Vector2(0.11, T / 2), new THREE.Vector2(0.09, 0), new THREE.Vector2(0.11, -T / 2));
  const geo = new THREE.LatheGeometry(prof, 40);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.sqrt(x * x + z * z); const a = Math.atan2(z, x); const k = r > 0.5 ? 1 + 0.025 * Math.sin(a * 5 + 1) + 0.015 * Math.sin(a * 13) : 1; p.setX(i, x * k); p.setZ(i, z * k); } }
  geo.rotateX(Math.PI / 2); geo.computeVertexNormals();
  const col = new Float32Array(geo.attributes.position.count * 3).fill(0); for (let i = 0; i < col.length; i += 3) { col[i] = 0.74; col[i + 1] = 0.63; col[i + 2] = 0.5; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = stoneStd(U);
  const doors = DOORS.map((d) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.name = 'door-' + d.room;
    group.add(m);
    return { d, m, yF: floorOf(roomById[d.room]) };
  });
  /** k: 0 open (resting beside the doorway) .. 1 rolled across it */
  function set(i, k) {
    const { d, m, yF } = doors[i];
    const x0 = restX(d), x = x0 + (d.x - x0) * k;
    m.position.set(x, yF + DOOR_R - 0.1, doorZ(d));
    m.rotation.set(0, 0, -(x - x0) / DOOR_R);
  }
  doors.forEach((_, i) => set(i, 0));
  return { group, doors, set };
}

// ---------------------------------------------------------------- the cellar wall of 1963 (cut stone, whitewashed on the cellar side)
export function buildWall(U, { x = -8.4, y0 = -3.4, z0 = -0.8, z1 = 0.0, h = 2.0, t = 0.32 } = {}) {
  const r = mulberry(63);
  const blocks = [];
  const rows = 7, rh = h / rows;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * 0.22;
    let z = z0 - off;
    while (z < z1 - 0.02) {
      const w = 0.34 + r() * 0.16, za = Math.max(z, z0), zb = Math.min(z + w, z1 - 0.003);
      if (zb - za > 0.06) blocks.push({ x, y: y0 + rh * (j + 0.5), z: (za + zb) / 2, w: zb - za, h: rh - 0.02, t: t - 0.02 * r(), j, seed: r() });
      z += w;
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + 0.04 * Math.sin(i * 1.7)), p.getY(i), p.getZ(i)); geo.computeVertexNormals(); }
  // whitewash on the -x face (the cellar side), stone elsewhere
  const n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const wsh = geo.attributes.normal.getX(i) < -0.5; col[i * 3] = wsh ? 0.6 : 0.56; col[i * 3 + 1] = wsh ? 0.56 : 0.46; col[i * 3 + 2] = wsh ? 0.5 : 0.36; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = stoneStd(U);
  const mesh = new THREE.InstancedMesh(geo, mat, blocks.length); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'wall';
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // the burst: each block gets a launch (mostly +x, into the tunnel) and tumbles down to the floor of the tunnel
  for (const b of blocks) {
    b.vx = 0.7 + 1.3 * b.seed + (b.j > 2 && b.j < 6 ? 0.6 : 0); b.vy = 0.6 + 1.4 * ((b.seed * 7) % 1); b.vz = (((b.seed * 13) % 1) - 0.5) * 1.6;
    b.spin = [(((b.seed * 3) % 1) - 0.5) * 9, (((b.seed * 5) % 1) - 0.5) * 6, (((b.seed * 11) % 1) - 0.5) * 9];
    b.delay = Math.max(0, (b.j - 3) * 0.015) + Math.abs(b.z + 0.4) * 0.05;
  }
  /** crack: 0..1 (the first blows: blocks shudder, a few shift); burst: seconds since the wall gave way (< 0 = standing) */
  function set(crack, burst) {
    blocks.forEach((b, i) => {
      let x = b.x, y = b.y, z = b.z; E.set(0, 0, 0);
      const cen = Math.exp(-((b.j - 3.2) ** 2 + ((b.z + 0.4) / 0.35) ** 2) / 4);
      x += crack * cen * 0.05 * (0.5 + b.seed); E.z = crack * cen * 0.06 * (b.seed - 0.5);
      if (burst > b.delay && cen > 0.08) {
        const s = burst - b.delay, floorY = y0 - 0.25 * Math.min(1, Math.max(0, (x - (-8.4)) / 2.5)) + b.h * 0.5;
        const tl = Math.max(0.01, (b.vy + Math.sqrt(b.vy * b.vy + 2 * 9.8 * Math.max(0.01, y - floorY))) / 9.8);  // time to land
        const st = Math.min(s, tl), slide = Math.max(0, s - tl);
        // each block lands on its own spot of the tunnel floor (no pile of blocks inside each other)
        const xt = -8.05 + 0.9 * ((b.seed * 17.3) % 1), zt = -0.8 + 0.55 * ((b.seed * 29.1) % 1);
        x += (xt - x) * (st / tl) + 0.06 * (1 - Math.exp(-slide * 4)); z += (zt - z) * (st / tl);
        y = s < tl ? y + b.vy * st - 4.9 * st * st : floorY + 0.0;
        const spin = Math.min(s, tl + 0.15);
        E.set(b.spin[0] * spin, b.spin[1] * spin, b.spin[2] * spin);
        if (s > tl) { E.x = Math.round(E.x / (Math.PI / 2)) * (Math.PI / 2) * Math.min(1, (s - tl) * 6) + E.x * (1 - Math.min(1, (s - tl) * 6)); E.z = Math.round(E.z / (Math.PI / 2)) * (Math.PI / 2) * Math.min(1, (s - tl) * 6) + E.z * (1 - Math.min(1, (s - tl) * 6)); }
        z = Math.min(Math.max(z, -0.95 + b.w / 2), -0.06 - b.w / 2);
      }
      Q.setFromEuler(E); P.set(x, y, z); S.set(b.t, b.h, b.w);
      M.compose(P, Q, S); mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  set(0, -1);
  return { mesh, set, blocks };
}

// ---------------------------------------------------------------- static furnishings, all with baked light
export function buildFurnishings(city) {
  const r = mulberry(85);
  const parts = [];
  const add = (g, c) => parts.push(painted(g, c));
  // stair steps in the sloping tunnels (cut through like the rock: flipped so the visible side is the back face)
  const steps = [];
  for (const t of TUNNELS) {
    if (!t.stairs) continue;
    const dx = t.b[0] - t.a[0], dy = t.b[1] - t.a[1], L = Math.abs(dx);
    const n = Math.max(2, Math.round(Math.abs(dy) / 0.24)), rise = dy / n, run = dx / n;
    const z0 = t.a[2] - t.w / 2 + 0.02, z1 = Math.min(-0.004, t.a[2] + t.w / 2 - 0.02);
    for (let i = 0; i < n; i++) {
      const xa = t.a[0] + run * i, xb = xa + run, top = t.a[1] + rise * (i + (dy < 0 ? 1 : 0)) + (dy < 0 ? 0 : 0);
      const yTop = dy < 0 ? t.a[1] + rise * (i + 1) + 0.0 : t.a[1] + rise * i;
      const yLow = t.solid ?? Math.min(t.a[1] + rise * i, t.a[1] + rise * (i + 1)) - 0.12;
      // a stair that runs on into a room stops at its wall (no steps floating in the room)
      const xm = (xa + xb) / 2, ym = (yTop + yLow) / 2;
      if (t.solid === undefined && ROOMS.some((rm) => xm > rm.x0 + 0.05 && xm < rm.x1 - 0.05 && ym > floorOf(rm) - 0.3 && ym < floorOf(rm) + rm.h)) continue;
      const g = boxAt(Math.min(xa, xb), yLow, z0, Math.max(xa, xb), Math.max(yTop, yLow + 0.05) + (dy < 0 ? -rise * 0.0 : 0) + 0.0, z1);
      steps.push(painted(g, TUFF));
      void top; void L;
    }
  }
  // furnishings by room
  for (const rm of ROOMS) {
    const yF = floorOf(rm), w = rm.x1 - rm.x0, zb = rm.zb;
    if (rm.kind === 'live' || rm.kind === 'school') {
      // a sleeping bench of rock along the back wall with kilims and a bolster
      const bx0 = rm.x0 + 0.5, bx1 = rm.x0 + 0.5 + Math.min(3.2, w * 0.45);
      steps.push(painted(boxAt(bx0, yF - 0.05, zb + 0.25, bx1, yF + 0.42, zb + 1.05), TUFF));
      const kc = ['#8A2A1E', '#2E3F66', '#B8862E', '#6A2A3A', '#3E5A3A'];
      for (let k = 0; k < 6; k++) { const c = kc[(k + Math.floor(r() * 5)) % 5]; add(boxAt(bx0 + 0.05, yF + 0.42, zb + 0.28 + k * 0.125, bx1 - 0.05, yF + 0.46, zb + 0.4 + k * 0.125), k % 2 ? c : '#D8C8A8'); }
      const bol = new THREE.CapsuleGeometry(0.12, bx1 - bx0 - 0.4, 3, 8); bol.rotateZ(Math.PI / 2); bol.translate((bx0 + bx1) / 2, yF + 0.56, zb + 0.4); add(bol, '#7A3A2A');
      // a floor kilim in the middle of the room with a striped border
      const kx0 = rm.x0 + w * 0.42, kx1 = Math.min(rm.x1 - 0.6, kx0 + 2.4), kz0 = zb + 1.6, kz1 = Math.min(-0.3, kz0 + 2.6);
      add(boxAt(kx0, yF - 0.02, kz0, kx1, yF + 0.012, kz1), kc[Math.floor(r() * 5)]);
      for (let k = 0; k < 5; k++) add(boxAt(kx0 + 0.12, yF + 0.012, kz0 + 0.2 + k * (kz1 - kz0 - 0.4) / 5, kx1 - 0.12, yF + 0.016, kz0 + 0.32 + k * (kz1 - kz0 - 0.4) / 5), k % 2 ? '#D8C8A8' : '#2E3F66');
      // a water jar, a basket, a low table
      const jar = jarGeo(0.18 + r() * 0.06, 0.5 + r() * 0.15); jar.translate(rm.x1 - 0.6, yF, zb + 0.55); add(jar, '#A0583A');
      const bsk = new THREE.CylinderGeometry(0.2, 0.15, 0.22, 14); bsk.translate(rm.x1 - 1.2, yF + 0.11, zb + 0.6); add(bsk, '#B89A5E');
      const tbl = new THREE.CylinderGeometry(0.4, 0.4, 0.06, 16); tbl.translate(kx0 + 0.9, yF + 0.3, kz0 + 1.2); add(tbl, '#5A3A22');
      const tl = new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8); tl.translate(kx0 + 0.9, yF + 0.13, kz0 + 1.2); add(tl, '#4A2E1A');
    }
    if (rm.kind === 'jars' || rm.kind === 'store' || rm.kind === 'press' || rm.kind === 'cellar') {
      const n = Math.floor(w / 0.75);
      for (let k = 0; k < n; k++) {
        if (r() < 0.25) continue;
        const x = rm.x0 + 0.45 + k * (w - 0.9) / Math.max(1, n - 1);
        if (DOORS.some((d) => d.room === rm.id && Math.abs(x - d.x) < 1.5)) continue;
        if (rm.kind === 'cellar' && x > rm.x1 - 1.6) continue;
        const big = rm.kind === 'jars' ? 0.3 : 0.22;
        const jar = jarGeo(big + r() * 0.08, big * 3 + r() * 0.25); jar.translate(x, yF, zb + 0.45 + r() * 0.2); add(jar, ['#A65E3C', '#9A5434', '#B06A44', '#8A4A2E'][k % 4]);
        if (r() < 0.5) { const sk = new THREE.SphereGeometry(0.28, 12, 8); sk.scale(1, 0.75, 0.9); sk.translate(x + 0.35, yF + 0.2, zb + 1.2 + r() * 0.4); add(sk, '#B8A47E'); }
      }
      if (rm.kind === 'press') {   // a rock-cut grape press: a basin and a trough
        steps.push(painted(boxAt(rm.x0 + 1.2, yF - 0.05, zb + 0.4, rm.x0 + 3.6, yF + 0.5, zb + 2.6), TUFF));
        add(boxAt(rm.x0 + 1.35, yF + 0.5, zb + 0.55, rm.x0 + 3.45, yF + 0.52, zb + 2.45), '#4A2030');
        const beam = new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8); beam.rotateZ(Math.PI / 2); beam.translate(rm.x0 + 2.4, yF + 1.7, zb + 1.5); add(beam, '#4A3220');
      }
    }
    if (rm.kind === 'stable') {
      // straw on the floor, a few bales
      for (let k = 0; k < 9; k++) { const sx = rm.x0 + 0.6 + r() * (w - 1.2), sz = zb + 0.6 + r() * (-0.6 - zb - 0.6), s = 0.5 + r() * 0.7;
        const st = new THREE.SphereGeometry(s, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2); { const q = st.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)); q.setY(i, q.getY(i) * (0.85 + 0.3 * Math.sin(a * 5 + k))); } } st.scale(1.3, 0.16, 0.8); st.translate(sx, yF - 0.01 + k * 0.001, sz); add(st, ['#B8A060', '#A89050', '#C4AE70'][k % 3]); }
      for (let k = 0; k < 3; k++) add(boxAt(rm.x1 - 1.4, yF, zb + 0.4 + k * 0.7, rm.x1 - 0.4, yF + 0.45, zb + 1.0 + k * 0.7), '#B89E5E');
    }
    if (rm.kind === 'kitchen') {
      // a shelf of pots, a grinding stone, a water jar, firewood
      steps.push(painted(boxAt(rm.x1 - 2.8, yF - 0.05, zb + 0.2, rm.x1 - 0.4, yF + 0.75, zb + 0.75), TUFF));
      for (let k = 0; k < 5; k++) { const p = jarGeo(0.11 + 0.03 * (k % 2), 0.28); p.translate(rm.x1 - 2.6 + k * 0.48, yF + 0.75, zb + 0.48); add(p, k % 2 ? '#8A4A2E' : '#A0583A'); }
      const qs = new THREE.CylinderGeometry(0.32, 0.34, 0.12, 18); qs.translate(rm.x0 + 1.0, yF + 0.06, -1.6); add(qs, '#8A8278');
      const qs2 = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 18); qs2.translate(rm.x0 + 1.0, yF + 0.17, -1.6); add(qs2, '#7A746C');
      for (let k = 0; k < 7; k++) { const lg = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6); lg.rotateZ(Math.PI / 2); lg.rotateY(r() * 0.3); lg.translate(OVEN.x + 1.8, yF + 0.06 + (k % 3) * 0.1, zb + 0.5 + Math.floor(k / 3) * 0.11 + (k % 3) * 0.05); add(lg, '#5A3E26'); }
      const wj = jarGeo(0.24, 0.66); wj.translate(rm.x0 + 0.6, yF, zb + 0.5); add(wj, '#9A5434');
    }
    if (rm.kind === 'chapel') {
      steps.push(painted(boxAt((rm.x0 + rm.x1) / 2 - 0.6, yF - 0.05, zb - 2.6, (rm.x0 + rm.x1) / 2 + 0.6, yF + 1.0, zb - 1.9), TUFF));
    }
  }
  // the tandir: a clay cylinder sunk in the floor, its rim just above, black with use inside
  const ov = new THREE.LatheGeometry([new THREE.Vector2(OVEN.r + 0.08, -0.05), new THREE.Vector2(OVEN.r + 0.1, 0.22), new THREE.Vector2(OVEN.r + 0.02, 0.3), new THREE.Vector2(OVEN.r - 0.06, 0.28), new THREE.Vector2(OVEN.r - 0.12, -0.3)], 28);
  ov.translate(OVEN.x, LV[2], OVEN.z); add(ov, '#A87656');
  const shelfs = [];
  for (const l of city.lamps) {
    if (!/^s\d|^c\d|^st|^long/.test(l.room)) continue;
    shelfs.push(painted(boxAt(l.x - 0.16, l.y - 0.2, l.z - 0.1, l.x + 0.16, l.y - 0.12, l.z + 0.16), TUFF));
  }
  // clay lamps
  const lampG = new THREE.LatheGeometry([new THREE.Vector2(0.0, 0), new THREE.Vector2(0.045, 0.005), new THREE.Vector2(0.055, 0.025), new THREE.Vector2(0.03, 0.04), new THREE.Vector2(0.012, 0.035)], 12);
  for (const l of city.lamps) { const g = lampG.clone(); const spout = new THREE.CylinderGeometry(0.012, 0.018, 0.05, 6); spout.rotateZ(Math.PI / 2); spout.translate(0.05, 0.03, 0);
    g.translate(l.x, l.y - 0.12, l.z + 0.02); spout.translate(l.x, l.y - 0.12, l.z + 0.02); add(g, '#8A5A3A'); add(spout, '#8A5A3A'); }
  const furn = mergeAttr(parts.map((g) => (g.attributes.normal ? g : (g.computeVertexNormals(), g))));
  const stepG = mergeAttr([...steps, ...shelfs].map((g) => g));
  const bF = city.bakeGeo(furn, { dirty: false }), bS = city.bakeGeo(stepG, { dirty: false });
  const matF = city.rock.prop(), matS = city.rock.prop();
  const mF = new THREE.Mesh(bF, matF), mS = new THREE.Mesh(bS, matS);
  mF.name = 'furnishings'; mS.name = 'steps';
  const group = new THREE.Group(); group.add(mF, mS);
  return { group, furn: mF, steps: mS };
}
function jarGeo(r, h) {
  const p = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.55, 0.0), new THREE.Vector2(r * 0.95, h * 0.25), new THREE.Vector2(r, h * 0.5), new THREE.Vector2(r * 0.8, h * 0.78),
    new THREE.Vector2(r * 0.42, h * 0.9), new THREE.Vector2(r * 0.45, h), new THREE.Vector2(r * 0.38, h * 0.98)];
  const g = new THREE.LatheGeometry(p, 16); return g;
}

// ---------------------------------------------------------------- tools (moving; lamp-lit)
export function buildTools(U) {
  const std = (c, rough = 0.8, metal = 0) => underLit(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }), U);
  const wood = std(0x6a4a2e, 0.85), iron = std(0x3a3836, 0.45, 0.7), rope = std(0x9a8462, 0.95), clay = std(0x9a5a3a, 0.9);
  // sledgehammer: handle along -y from the grip
  const hammer = new THREE.Group();
  { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.85, 8), wood); h.position.y = -0.3; hammer.add(h);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.24), iron); hd.position.y = -0.7; hd.rotation.x = Math.PI / 2; hd.rotation.z = 0; hammer.add(hd); }
  // 1960s hurricane lantern: tin base and cap, a glass globe glowing, a wire bail (hangs from the hand)
  const lantern = new THREE.Group();
  const globeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.72, 0.4).multiplyScalar(2.2), transparent: true, opacity: 0.85 });
  { const tin = std(0x6a5a3a, 0.5, 0.6);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.07, 16), tin); base.position.y = -0.27; lantern.add(base);
    const glob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), globeMat); glob.scale.set(1, 1.35, 1); glob.position.y = -0.17; lantern.add(glob);
    const capm = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.06, 16), tin); capm.position.y = -0.06; lantern.add(capm);
    for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 4), tin); g.position.set(s * 0.07, -0.17, 0); lantern.add(g); }
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.004, 4, 16, Math.PI), tin); bail.position.y = -0.04; bail.rotation.z = 0; lantern.add(bail); }
  // pick (for the carvers)
  const pick = new THREE.Group();
  { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.7, 8), wood); h.position.y = -0.22; pick.add(h);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.26, 6), iron); hd.rotation.z = -Math.PI / 2; hd.position.set(0.12, -0.55, 0); pick.add(hd);
    const hd2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.05), iron); hd2.position.set(-0.03, -0.55, 0); pick.add(hd2); }
  // a wooden bucket on a rope (the rope is a thin cylinder stretched from the shaft mouth)
  const bucket = new THREE.Group();
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 14, 1, true), wood); b.material.side = THREE.DoubleSide; bucket.add(b);
    const bt = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14), wood); bt.rotation.x = -Math.PI / 2; bt.position.y = -0.12; bucket.add(bt);
    for (const y of [-0.08, 0.08]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.14 + y * 0.12, 0.008, 4, 18), iron); hoop.rotation.x = Math.PI / 2; hoop.position.y = y; bucket.add(hoop); }
    const ha = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.006, 4, 16, Math.PI), iron); ha.position.y = 0.13; bucket.add(ha); }
  const ropeM = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), rope); ropeM.name = 'rope';
  // torch (raiders): a stick wrapped in pitch-soaked rags
  const torchG = () => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.62, 6), wood); s.position.y = -0.12; g.add(s);
    const rag = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.14, 8), std(0x1a1410, 0.9)); rag.position.y = 0.22; g.add(rag); return g; };
  // flatbread and dough
  const bread = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.015, 18), std(0xd8a868, 0.9));
  void clay;
  return { hammer, lantern, globeMat, pick, bucket, rope: ropeM, torchG, bread };
}

/** Put an object in a hand: the hand matrix (figures.handM) then a local offset/rotation. */
export function inHand(obj, handM, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
  obj.matrixAutoUpdate = false;
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
  m.setPosition(x, y, z);
  obj.matrix.multiplyMatrices(handM, m);
  obj.matrixWorldNeedsUpdate = true;
}

// ---------------------------------------------------------------- water in the deep well (a dark disc that catches the light)
export function buildWater(U) {
  const s = SHAFTS[0];
  const Uw = { uTime: { value: 0 }, uRip: { value: -9 }, uWell: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 0.08, metalness: 0.0 });
  underLit(mat, U, {
    uniforms: Uw, fHead: 'uniform float uTime, uRip, uWell;',
    frag: {
      '#include <clipping_planes_fragment>': '#include <clipping_planes_fragment>\n if (vUW.z > -0.01) discard;',
      // the daylight that falls down the shaft lands on the water: a rippling bright pool, caustics, a teal body
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      { vec2 q = vUW.xz - vec2(${s.x.toFixed(2)}, ${s.z.toFixed(2)}); float r = length(q); float a = uTime - uRip;
        float ring = a > 0. ? exp(-pow(r - a * 0.35, 2.) * 60.) * exp(-a * 1.4) : 0.;
        vec2 cq = q * 9.; float c = sin(cq.x + sin(cq.y * 1.3 + uTime * 1.7)) * sin(cq.y + sin(cq.x * 1.1 - uTime * 1.3));
        float spot = smoothstep(0.48, 0.12, r);
        totalEmissiveRadiance += uWell * (vec3(0.012, 0.05, 0.06) + vec3(0.55, 0.75, 0.85) * spot * (0.55 + 0.45 * c * c) + vec3(0.6, 0.8, 0.9) * ring * 1.5); }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
      { vec2 q = vUW.xz - vec2(${s.x.toFixed(2)}, ${s.z.toFixed(2)}); float r = length(q); float a = uTime - uRip;
        float w = a > 0. ? sin(r * 40. - a * 14.) * exp(-a * 1.6) * exp(-pow(r - a * 0.35, 2.) * 30.) : 0.;
        w += 0.15 * sin(r * 25. - uTime * 3.);
        vec3 g = vec3(q.x, 0., q.y) / max(r, 0.001) * w * 0.25; normal = normalize(normal + (viewMatrix * vec4(g, 0.)).xyz); }` },
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(s.r + 0.02, 32), mat); m.rotation.x = -Math.PI / 2; m.position.set(s.x, WATER_Y, s.z); m.name = 'water';
  // the water's body seen through the cut: a teal pane from the surface down to the bottom of the shaft
  const depth = 2.2, body = new THREE.Mesh(new THREE.PlaneGeometry(2 * s.r + 0.3, depth), new THREE.ShaderMaterial({
    uniforms: Uw, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime, uWell; varying vec2 vP;
      void main(){ float d = ${(depth / 2).toFixed(2)} - vP.y; float lit = exp(-d * 1.6) * (0.75 + 0.25 * sin(vP.x * 14. + uTime * 2.) * sin(vP.y * 9. - uTime * 1.4));
        vec3 c = vec3(0.01, 0.04, 0.05) + vec3(0.05, 0.19, 0.23) * lit * (0.3 + 0.7 * uWell);
        c += vec3(0.5, 0.75, 0.85) * smoothstep(0.03, 0.0, d) * 0.6 * uWell;
        gl_FragColor = vec4(c, 0.9); }`,
  }));
  body.position.set(s.x, WATER_Y - depth / 2, -0.004); body.renderOrder = 3; body.name = 'waterBody';
  const g = new THREE.Group(); g.add(m, body); g.name = 'well';
  return { mesh: g, U: Uw };
}

export { painted, mergeAttr, boxAt, TUFF };
