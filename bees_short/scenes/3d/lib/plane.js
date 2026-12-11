// scenes/3d/lib/plane.js -- an airliner above the clouds at sunset, its cabin cut open, and one floor panel in the
// aisle opened to show its honeycomb core. Modelled in metres inside a group scaled x100 (the world is in
// centimetres). The fuselage axis is x (nose at +x), up is y; the cut-away is on the +z side.
import * as THREE from 'three';
import { patch } from './common.js';
import { MODE, buildComb, waxMaterial } from './comb.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const R0 = 1.98;                                              // fuselage radius (m)
export const CUT = { x0: -3.2, x1: 3.2, z: 0.35, y: -1.7 };   // the opening in the skin (plane-local metres)
export const FLOOR_Y = -0.62;                                 // top of the cabin floor
export const PANEL = { x: 0.6, z: 0.0, hole: 0.2 };          // the opened floor panel, in the aisle
const THERM = (h) => `#include <dithering_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${h.toFixed(2)}), uTherm);`;

function fuselageGeometry() {
  const pts = [];
  const L = 37;
  for (let k = 0; k <= 74; k++) {
    const x = -L / 2 + L * k / 74;
    let r = R0;
    if (x > 12.5) { const u = (x - 12.5) / 6; r = R0 * Math.sqrt(Math.max(0, 1 - u * u)); }
    if (x < -10) { const u = (-10 - x) / 8.5; r = R0 * (1 - 0.82 * u * u); }
    pts.push(new THREE.Vector2(Math.max(0.02, r), x));
  }
  const g = new THREE.LatheGeometry(pts, 96);
  g.rotateZ(-Math.PI / 2);                    // lathe axis y -> x
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x < -10) p.setY(i, p.getY(i) + 0.028 * (x + 10) ** 2); }
  g.computeVertexNormals();
  return g;
}

export function buildPlane() {
  const root = new THREE.Group();
  const g = new THREE.Group(); g.scale.setScalar(100); root.add(g);
  // ---- fuselage: white, windows, a blue cheat line; opened on the near side (shader discard)
  const fm = new THREE.MeshPhysicalMaterial({ color: '#F2F4F6', roughness: 0.3, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.15, side: THREE.DoubleSide });
  patch(fm, { uniforms: { ...MODE },
    vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position;' },
    fHead: 'varying vec3 vL; uniform float uTherm;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (vL.x > ${CUT.x0.toFixed(2)} && vL.x < ${CUT.x1.toFixed(2)} && vL.z > ${CUT.z.toFixed(2)} && vL.y > ${CUT.y.toFixed(2)}) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        { float wx = mod(vL.x + 0.26, 0.53) - 0.265; float wy = vL.y - 0.3;
          float win = step(length(max(abs(vec2(wx, wy)) - vec2(0.07, 0.12), 0.0)), 0.06) * step(-11.0, vL.x) * step(vL.x, 11.5) * step(0.5, abs(vL.z));
          float door = step(abs(vL.x - 10.2), 0.45) * step(abs(vL.y + 0.1), 0.95) * (1.0 - step(abs(vL.x - 10.2), 0.43) * step(abs(vL.y + 0.1), 0.93));
          if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.8, 0.79, 0.76) * (0.92 + 0.08 * step(0.5, fract(vL.x * 1.9)));
          else {
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.65, 0.69), smoothstep(-1.1, -1.5, vL.y));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.18, 0.48), step(abs(vL.y + 0.32), 0.05) * step(0.5, abs(vL.z)));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.04, 0.06), win);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.52, 0.56), door);
          }
        }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float wx = mod(vL.x + 0.26, 0.53) - 0.265; float wy = vL.y - 0.3;
          float win = step(length(max(abs(vec2(wx, wy)) - vec2(0.07, 0.12), 0.0)), 0.06) * step(-11.0, vL.x) * step(vL.x, 11.5) * step(0.5, abs(vL.z));
          totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * win * 0.55 * float(gl_FrontFacing); }`,
      '#include <dithering_fragment>': THERM(0.3),
    } });
  const fus = new THREE.Mesh(fuselageGeometry(), fm); g.add(fus);
  // the cut: frame arcs at both ends of the opening, a few frames (ribs) inside, the two longitudinal cut edges
  const edgeM = new THREE.MeshStandardMaterial({ color: '#A7AFB8', roughness: 0.45, metalness: 0.7 });
  const ribM = new THREE.MeshStandardMaterial({ color: '#8E969F', roughness: 0.5, metalness: 0.6 });
  const p0 = -Math.asin(-CUT.y / R0), p1 = Math.acos(CUT.z / R0);
  // a torus arc lies in its xy plane from angle 0; turned so it runs over the opening (y = R sin a, z = R cos a)
  const arc = (r, tube, m) => {
    const geo = new THREE.TorusGeometry(r, tube, 6, 72, p1 - p0); geo.rotateZ(p0); geo.rotateY(-Math.PI / 2);
    return new THREE.Mesh(geo, m);
  };
  for (const x of [CUT.x0, CUT.x1]) { const a = arc(R0, 0.035, edgeM); a.position.x = x; g.add(a); }
  for (let x = CUT.x0 + 0.53; x < CUT.x1 - 0.2; x += 0.53) { const a = arc(R0 - 0.06, 0.03, ribM); a.position.x = x; g.add(a); }
  for (const [y, z] of [[Math.sqrt(R0 * R0 - CUT.z * CUT.z), CUT.z], [CUT.y, Math.sqrt(R0 * R0 - CUT.y * CUT.y)]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(CUT.x1 - CUT.x0, 0.05, 0.05), edgeM); b.position.set(0, y, z); g.add(b);
  }
  // ---- wings, engines, tail
  const white = new THREE.MeshStandardMaterial({ color: '#E9ECEF', roughness: 0.35, metalness: 0.1 });
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(-6.5, 16.5); wingShape.lineTo(-8.0, 16.5); wingShape.lineTo(-5.4, 0); wingShape.lineTo(0, 0);
  const wingG = new THREE.ExtrudeGeometry(wingShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  wingG.rotateX(Math.PI / 2);
  const nacM = new THREE.MeshStandardMaterial({ color: '#D9DDE2', roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide });
  const fanM = new THREE.MeshStandardMaterial({ color: '#202428', roughness: 0.5, metalness: 0.5 });
  for (const sd of [-1, 1]) {
    const w = new THREE.Mesh(wingG, white); w.position.set(2.8, -1.25, 0); w.scale.set(1, 1, sd); w.rotation.x = sd * 0.06; g.add(w);
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 4.0, 40, 1, true), nacM);
    eng.rotation.z = Math.PI / 2; eng.position.set(3.4, -2.3, sd * 5.8); g.add(eng);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.88, 40), fanM); fan.rotation.y = Math.PI / 2; fan.position.set(5.1, -2.3, sd * 5.8); g.add(fan);
    const pyl = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 0.22), white); pyl.position.set(3.2, -1.6, sd * 5.8); g.add(pyl);
  }
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-4.2, 6.2); fin.lineTo(-6.4, 6.2); fin.lineTo(-6.8, 0); fin.lineTo(0, 0);
  const finM = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.3, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#1C3F8C', roughness: 0.4 }));
  finM.position.set(-11.0, 1.3, -0.15); g.add(finM);
  const stab = new THREE.Shape(); stab.moveTo(0, 0); stab.lineTo(-2.6, 5.6); stab.lineTo(-3.8, 5.6); stab.lineTo(-3.6, 0); stab.lineTo(0, 0);
  const stabG = new THREE.ExtrudeGeometry(stab, { depth: 0.18, bevelEnabled: false }); stabG.rotateX(Math.PI / 2);
  for (const sd of [-1, 1]) { const s = new THREE.Mesh(stabG, white); s.position.set(-13.2, 0.95, 0); s.scale.z = sd; g.add(s); }
  // ---- the cabin: a floor with one panel opened, seats, bins, lights; crates in the hold below
  const cabin = new THREE.Group(); g.add(cabin);
  const carpet = new THREE.MeshStandardMaterial({ color: '#3B4352', roughness: 0.95 });
  patch(carpet, { uniforms: { ...MODE }, vHead: 'varying vec3 vL2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL2 = position;' },
    fHead: 'varying vec3 vL2; uniform float uTherm;', frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb *= 0.85 + 0.15 * vnoise3(vL2 * 300.0);` } });
  const fs = new THREE.Shape(); fs.moveTo(-12, -1.8); fs.lineTo(12, -1.8); fs.lineTo(12, 1.8); fs.lineTo(-12, 1.8); fs.lineTo(-12, -1.8);
  const hh = PANEL.hole / 2, hole = new THREE.Path();
  hole.moveTo(PANEL.x - hh, PANEL.z - hh); hole.lineTo(PANEL.x - hh, PANEL.z + hh); hole.lineTo(PANEL.x + hh, PANEL.z + hh); hole.lineTo(PANEL.x + hh, PANEL.z - hh); hole.lineTo(PANEL.x - hh, PANEL.z - hh);
  fs.holes.push(hole);
  const floorG = new THREE.ExtrudeGeometry(fs, { depth: 0.012, bevelEnabled: false });
  floorG.rotateX(Math.PI / 2);                  // shape (x, y) -> (x, 0, y); the extrusion goes down
  const floor = new THREE.Mesh(floorG, carpet); floor.position.y = FLOOR_Y; cabin.add(floor);
  const beamM = new THREE.MeshStandardMaterial({ color: '#7C858E', roughness: 0.5, metalness: 0.7 });
  for (let x = -6; x <= 7; x += 0.53) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 3.6), beamM); b.position.set(x, FLOOR_Y - 0.092, 0); cabin.add(b); }
  const seatM = new THREE.MeshStandardMaterial({ color: '#2B4C8C', roughness: 0.82 });
  const seatFrame = new THREE.MeshStandardMaterial({ color: '#8A9099', roughness: 0.4, metalness: 0.6 });
  const cushion = new THREE.BoxGeometry(0.46, 0.12, 0.44), backG = new THREE.BoxGeometry(0.1, 0.66, 0.44), leg = new THREE.BoxGeometry(0.04, 0.38, 0.04), headG = new THREE.BoxGeometry(0.12, 0.16, 0.3);
  const rows = [];
  for (let r = 0; r < 17; r++) for (const z of [-1.39, -0.92, -0.45, 0.45, 0.92, 1.39]) rows.push([-6.2 + r * 0.81, z]);
  const seatI = new THREE.InstancedMesh(cushion, seatM, rows.length), backI = new THREE.InstancedMesh(backG, seatM, rows.length);
  const legI = new THREE.InstancedMesh(leg, seatFrame, rows.length), headI = new THREE.InstancedMesh(headG, new THREE.MeshStandardMaterial({ color: '#E8E4DA', roughness: 0.8 }), rows.length);
  const m4 = new THREE.Matrix4(), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12));
  rows.forEach(([x, z], k) => {
    seatI.setMatrixAt(k, m4.makeTranslation(x, FLOOR_Y + 0.44, z));
    backI.setMatrixAt(k, m4.compose(V3(x - 0.27, FLOOR_Y + 0.8, z), tilt, V3(1, 1, 1)));
    headI.setMatrixAt(k, m4.compose(V3(x - 0.31, FLOOR_Y + 1.06, z), tilt, V3(1, 1, 1)));
    legI.setMatrixAt(k, m4.makeTranslation(x, FLOOR_Y + 0.19, z));
  });
  cabin.add(seatI, backI, legI, headI);
  const binM = new THREE.MeshStandardMaterial({ color: '#E6E3DC', roughness: 0.6 });
  for (const [sd, a, b] of [[-1, -6.5, 11.5], [1, -6.5, CUT.x0], [1, CUT.x1, 11.5]]) {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.42, 0.62), binM); bin.position.set((a + b) / 2, 1.15, sd * 1.25); bin.rotation.x = sd * 0.25; cabin.add(bin);
  }
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(18, 0.02, 1.4), new THREE.MeshStandardMaterial({ color: '#EDEAE4', roughness: 0.7 })); ceil.position.set(0, 1.62, 0); cabin.add(ceil);
  const ceilLight = new THREE.Mesh(new THREE.BoxGeometry(18, 0.012, 0.32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE7C2').multiplyScalar(2.2) })); ceilLight.position.set(0, 1.6, 0); cabin.add(ceilLight);
  const crate = new THREE.MeshStandardMaterial({ color: '#7D8892', roughness: 0.6, metalness: 0.4 });
  for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 1.4), crate); c.position.set(-5 + k * 1.6, -1.25, -0.25); cabin.add(c); }
  // ---- the floor panel: a honeycomb core (built in cm at scale 0.01) on a bottom skin; the cut-out lid beside it
  const panel = new THREE.Group(); panel.position.set(PANEL.x, FLOOR_Y - 0.012, PANEL.z); g.add(panel);
  const nomex = waxMaterial({ color: '#C08A2A', rim: '#E2B458', glow: 0.05, rough: 0.55, D: 1.0, ao: 0.4 });
  const half = PANEL.hole * 50 + 1.0;          // cm
  const core = buildComb({ cols: Math.ceil(half * 2 / 0.55) + 4, rows: Math.ceil(half * 2 / 0.476) + 4, i0: -Math.ceil(half / 0.55) - 2, j0: -Math.ceil(half / 0.476) - 2,
    inside: (x, y) => Math.min(half - Math.abs(x), half - Math.abs(y)), front: 0.01, D: 1.0, wall: 0.02, bead: 0.014, waxMat: nomex, fill: () => ({ kind: 'empty' }) });
  core.bases.visible = false; core.fills.visible = false; core.caps.visible = false;
  const coreG = new THREE.Group(); coreG.add(core.group); coreG.scale.setScalar(0.01); coreG.rotation.x = -Math.PI / 2; panel.add(coreG);
  const skin = new THREE.MeshStandardMaterial({ color: '#9C7E4C', roughness: 0.55, side: THREE.DoubleSide });
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(PANEL.hole + 0.02, 0.0015, PANEL.hole + 0.02), skin); bottom.position.y = -0.001; panel.add(bottom);
  const lid = new THREE.Group();
  const lidCarpet = new THREE.Mesh(new THREE.BoxGeometry(PANEL.hole, 0.004, PANEL.hole), carpet); lidCarpet.position.y = 0.008; lid.add(lidCarpet);
  const lidSkin = new THREE.Mesh(new THREE.BoxGeometry(PANEL.hole, 0.012, PANEL.hole), skin); lid.add(lidSkin);
  lid.position.set(PANEL.x - 0.3, FLOOR_Y + 0.1, PANEL.z + 0.05); lid.rotation.set(0.1, 0.25, 1.15); g.add(lid);
  return { root, g, fus, cabin, panel, core, nomex };
}

/** Sunset sky with a sea of clouds far below, all in one shader (a dome that follows the camera). */
export function buildSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: V3(-0.86, 0.1, -0.5).normalize() }, uT: { value: 0 }, uH: { value: 150000 }, uFade: { value: 0 }, uTherm: MODE.uTherm },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uSun; uniform float uT, uH, uFade, uTherm; varying vec3 vD;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a * n2(p); p = p * 2.03 + vec2(13.1, 7.7); a *= .5; } return s; }
      vec3 skyCol(vec3 d){
        float y = d.y;
        vec3 c = mix(vec3(0.95, 0.42, 0.17), vec3(0.16, 0.26, 0.52), smoothstep(0.0, 0.42, y));
        c = mix(c, vec3(0.03, 0.06, 0.18), smoothstep(0.4, 1.0, y));
        float s = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.55, 0.25) * (pow(s, 14.0) * 0.4 + pow(s, 90.0) * 0.9) + vec3(1.0, 0.85, 0.6) * pow(s, 2500.0) * 40.0;
        return c;
      }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = skyCol(vec3(d.x, max(d.y, 0.0), d.z));
        if (d.y < 0.0) {
          float t = uH / max(-d.y, 0.002);
          vec2 p = d.xz * t * 0.000022 + vec2(-uT * 0.5, uT * 0.05);
          vec2 w = vec2(fb(p * 0.7 + 3.0), fb(p * 0.7 + 9.0));
          float dn = fb(p + w * 0.9), dn2 = fb(p * 3.1 + 7.0);
          float cov = smoothstep(0.42, 0.66, dn);
          float lit = clamp(0.5 + (dn - fb(p + w * 0.9 + uSun.xz * 0.08)) * 6.0, 0.0, 1.0);
          vec3 top = mix(vec3(0.92, 0.52, 0.3), vec3(1.0, 0.72, 0.5), dn2);
          vec3 shade = vec3(0.26, 0.2, 0.32);
          vec3 cl = mix(shade, top, clamp(lit * 0.75 + dn2 * 0.4, 0.0, 1.0));
          vec3 sea = vec3(0.09, 0.07, 0.13);
          vec3 gnd = mix(sea, cl, cov);
          float haze = 1.0 - exp(-t * 0.0000011);
          vec3 hz = skyCol(vec3(d.x, 0.02, d.z)) * 0.8;
          c = mix(gnd, hz, clamp(haze, 0.0, 1.0));
          c = mix(c, skyCol(vec3(d.x, 0.0, d.z)), smoothstep(-0.02, 0.0, d.y));
        }
        c = mix(c, vec3(0.0, 0.0, 0.004), uFade);
        gl_FragColor = vec4(mix(c, vec3(0.08), uTherm), 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m);
  sky.renderOrder = -10; sky.frustumCulled = false;
  return { sky, m };
}
