// scenes/3d/lib/space.js -- the James Webb Space Telescope (schematic): 18 gold hexagonal segments, the secondary
// mirror on three struts, the five-layer sunshield, the bus; and a starfield. Metres inside a group scaled x100.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { MODE } from './comb.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const SEG = 1.32;      // flat-to-flat, m

/** The 18 segment centres: flat-top hexagons in the two rings round an empty centre (columns of 3, 4, 4, 4, 3). */
export function segmentCentres() {
  const out = [], s = SEG + 0.012;
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    if (ring < 1 || ring > 2) continue;
    out.push([s * Math.sqrt(3) / 2 * q, s * (r + q / 2)]);
  }
  return out;
}

export function buildJWST() {
  const root = new THREE.Group();
  const g = new THREE.Group(); g.scale.setScalar(100); root.add(g);
  // segments: hex prisms (flat-top), the face on a shallow paraboloid
  const hex = new THREE.CylinderGeometry(SEG / Math.sqrt(3), SEG / Math.sqrt(3), 0.08, 6, 1);
  hex.rotateX(Math.PI / 2); hex.rotateZ(Math.PI / 6);   // axis along z, flat top
  const gold = new THREE.MeshPhysicalMaterial({ color: '#F0B440', metalness: 1.0, roughness: 0.16, clearcoat: 0.3, envMapIntensity: 1.0 });
  const U = { uFlash: { value: 0 }, ...MODE };
  gold.userData.U = U;
  patch(gold, { uniforms: U, vHead: 'attribute float aIdx; varying float vIdx; varying vec3 vL;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vIdx = aIdx; vL = position;' },
    fHead: 'uniform float uFlash; varying float vIdx; varying vec3 vL;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.92 + 0.08 * vnoise3(vL * 30.0);
        if (vL.z < 0.0) diffuseColor.rgb = vec3(0.05);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float on = clamp(uFlash - vIdx, 0.0, 1.0); float pulse = on * exp(-max(0.0, uFlash - vIdx) * 1.2);
          totalEmissiveRadiance += vec3(1.0, 0.66, 0.2) * (pulse * 1.1 + on * 0.13) * step(0.0, vL.z); }`,
    } });
  const C = segmentCentres();
  // order: lit in a sweep round the rings (inner ring first)
  const order = C.map((c, i) => ({ i, ring: Math.hypot(c[0], c[1]) > 1.6 ? 1 : 0, a: Math.atan2(c[1], c[0]) })).sort((p, q) => p.ring - q.ring || p.a - q.a);
  const idx = new Float32Array(C.length); order.forEach((o, k) => { idx[o.i] = k; });
  hex.setAttribute('aIdx', new THREE.InstancedBufferAttribute(idx, 1));
  const segs = new THREE.InstancedMesh(hex, gold, C.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  C.forEach(([x, y], k) => {
    const r2 = x * x + y * y, z = r2 / (4 * 131.4) * 1.0;      // f = 131.4 m (exaggerated cup is invisible anyway)
    const n = V3(-x / (2 * 131.4), -y / (2 * 131.4), 1).normalize();
    q.setFromUnitVectors(V3(0, 0, 1), n);
    m4.compose(V3(x, y, z), q, V3(1, 1, 1)); segs.setMatrixAt(k, m4);
  });
  const mirror = new THREE.Group(); mirror.add(segs); g.add(mirror);
  mirror.position.set(0, 1.6, 0); mirror.rotation.x = -0.08;
  // backplane and struts
  const dark = new THREE.MeshStandardMaterial({ color: '#1A1C20', roughness: 0.6, metalness: 0.5 });
  const bp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.6, 0.6), dark); bp.position.set(0, 0, -0.5); mirror.add(bp);
  const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.12, 32), new THREE.MeshPhysicalMaterial({ color: '#F2C25A', metalness: 1, roughness: 0.15 }));
  sm.rotation.x = Math.PI / 2; sm.position.set(0, 0, 7.1); mirror.add(sm);
  const strutM = new THREE.MeshStandardMaterial({ color: '#2A2C30', roughness: 0.5, metalness: 0.4 });
  for (const [x, y] of [[0, -3.2], [-2.9, 1.9], [2.9, 1.9]]) {
    const a = V3(x, y, 0.2), b = V3(0, 0, 7.05);
    const d = b.clone().sub(a); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, d.length(), 8), strutM);
    s.position.copy(a.clone().add(b).multiplyScalar(0.5)); s.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); mirror.add(s);
  }
  // sunshield: five stacked kite-shaped layers (silver-violet Kapton), the telescope stands on top of it
  const shieldM = new THREE.MeshPhysicalMaterial({ color: '#C9B6D9', metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide, iridescence: 0.5, envMapIntensity: 1.2 });
  const kite = new THREE.Shape(); kite.moveTo(-10.5, 0); kite.lineTo(-3.5, 7.0); kite.lineTo(3.5, 7.0); kite.lineTo(10.5, 0); kite.lineTo(3.5, -7.0); kite.lineTo(-3.5, -7.0); kite.lineTo(-10.5, 0);
  for (let k = 0; k < 5; k++) {
    const s = 1 - k * 0.035;
    const layer = new THREE.Mesh(new THREE.ShapeGeometry(kite), shieldM);
    layer.rotation.x = -Math.PI / 2; layer.position.set(0, -3.6 - k * 0.28, 0.5); layer.scale.set(s, s, 1);
    // a little sag and wrinkle
    const p = layer.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.12 * Math.sin(p.getX(i) * 1.7 + k) * Math.cos(p.getY(i) * 1.3));
    layer.geometry.computeVertexNormals();
    g.add(layer);
  }
  const bus = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.6), new THREE.MeshStandardMaterial({ color: '#B89A55', roughness: 0.4, metalness: 0.7 })); bus.position.set(0, -5.4, 0.5); g.add(bus);
  const solar = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 1.9), new THREE.MeshStandardMaterial({ color: '#1A2A55', roughness: 0.3, metalness: 0.6 })); solar.position.set(0, -6.3, -2.2); solar.rotation.x = 0.3; g.add(solar);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.2, 12), dark); tower.position.set(0, -2.6, -0.4); g.add(tower);
  return { root, g, mirror, segs, gold, C, order };
}

export function starfield(n = 4000) {
  const r = mulberry(99), pos = new Float32Array(n * 3), b = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    let x = s * Math.cos(a), y = u, z = s * Math.sin(a);
    // a faint band (the Milky Way): pull a third of the stars towards a great circle
    if (k % 3 === 0) { const t = (r() - 0.5) * 0.25; y = y * 0.15 + t; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; }
    pos.set([x * 100, y * 100, z * 100], 3 * k); b[k] = Math.pow(r(), 6) * 3 + 0.25;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('b', new THREE.BufferAttribute(b, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 1 } },
    vertexShader: 'attribute float b; varying float vB; void main(){ vB = b; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; gl_PointSize = 1.5 + b * 1.6; }',
    fragmentShader: 'uniform float uOp; varying float vB; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * vB * a * uOp, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -9;
  return pts;
}
