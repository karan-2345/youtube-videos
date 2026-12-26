// scenes/3d/lib/fx.js -- things that move with the air: wind streaks over the hull, billows of mist and smoke, loose papers.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** thin streaks; each frame give list(i) -> [centre, axis (half its length), width, alpha] */
export class Streaks {
  constructor(n, color = '#ffffff') {
    this.n = n; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('iC', this.c); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 iC, iA; attribute vec2 iB; varying vec2 vQ; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(iC + iA * position.x, 1.); vec3 t = normalize(mat3(modelViewMatrix) * iA), s = cross(t, normalize(mv.xyz)); s /= max(length(s), .2); float px = -mv.z * .0009; mv.xyz += s * position.y * max(iB.x, px); vQ = position.xy; vA = iB.y * min(1., iB.x / px) * smoothstep(8., 40., -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uCol; varying vec2 vQ; varying float vA; void main(){ float a = vA * (1. - vQ.y * vQ.y) * (1. - vQ.x * vQ.x); if (a < .004) discard; gl_FragColor = vec4(uCol, a); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  fill(f) { for (let i = 0; i < this.n; i++) { const [c, a, w, k] = f(i); this.c.setXYZ(i, c.x, c.y, c.z); this.a.setXYZ(i, a.x, a.y, a.z); this.b.setXY(i, w, k); } this.c.needsUpdate = this.a.needsUpdate = this.b.needsUpdate = true; }
}
/** soft billows; f(i) -> [centre, size, turn, alpha] */
export class Puffs {
  constructor(n, { color = '#ffffff', dark = '#aeb6c0', order = 18 } = {}) {
    this.n = n; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iC', this.c); g.setAttribute('iB', this.b);
    this.U = { uCol: { value: new THREE.Color(color) }, uDark: { value: new THREE.Color(dark) }, uT: { value: 0 }, uUp: { value: V(0.4, 0.8, 0) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, vertexShader: 'attribute vec3 iC; attribute vec4 iB; varying vec2 vQ; varying vec4 vB; void main(){ vec4 mv = modelViewMatrix * vec4(iC, 1.); float c = cos(iB.y), s = sin(iB.y); mv.xy += mat2(c, s, -s, c) * position.xy * iB.x; vQ = position.xy; vB = iB; vB.z *= smoothstep(.25, 1.1, -mv.z / iB.x); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 uCol, uDark; uniform float uT; varying vec2 vQ; varying vec4 vB; ${NOISE} float f3(vec3 p){ return vnoise3(p) * .5 + vnoise3(p * 2.1 + 3.) * .27 + vnoise3(p * 4.3 + 7.) * .15 + vnoise3(p * 8.7 + 1.) * .08; } void main(){ float d = length(vQ); if (d > 1.) discard; vec3 p = vec3(vQ * 1.7 + vB.w * 17., uT * .9 + vB.w * 5.); float n = f3(p), n2 = f3(p + vec3(.16, .24, 0.)); float a = smoothstep(.95, .15, d + (n - .5) * 1.5) * vB.z; if (a < .004) discard; gl_FragColor = vec4(mix(uDark, uCol, clamp(.55 + (n - n2) * 4.5, 0., 1.)), a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  fill(t, f) { this.U.uT.value = t; for (let i = 0; i < this.n; i++) { const [c, s, r, a] = f(i); this.c.setXYZ(i, c.x, c.y, c.z); this.b.setXYZW(i, s, r, a, (i * 0.618034) % 1); } this.c.needsUpdate = this.b.needsUpdate = true; }
}
/** loose sheets of paper that curl as they fly; f(i) -> Matrix4 */
export class Papers {
  constructor(n, seed = 4) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 360; const g = c.getContext('2d'), R = mulberry(seed); g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 256, 360); g.fillStyle = '#5b5c60'; for (let y = 30; y < 335; y += 13) { let x = 24; while (x < 226) { const w = 8 + R() * 34; if (x + w > 232) break; if (R() > 0.12) g.fillRect(x, y, w, 3.6); x += w + 6; } } g.fillStyle = '#a80d18'; g.fillRect(24, 14, 90, 7); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const p = new THREE.PlaneGeometry(21, 29.7, 14, 18), m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, side: THREE.DoubleSide }); this.U = { uPT: { value: 0 } };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform float uPT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float id = float(gl_InstanceID); float k = sin(uPT * 9. + id * 2.1); transformed.z += .030 * k * position.x * position.x + .018 * cos(uPT * 7. + id) * position.y * position.y + .8 * sin(position.y * .4 + uPT * 24. + id * 3.); }'); };
    this.mesh = new THREE.InstancedMesh(p, m, n); this.n = n; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  fill(t, f) { this.U.uPT.value = t; for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, f(i)); this.mesh.instanceMatrix.needsUpdate = true; }
}
