// scenes/3d/lib/code.js -- CUDA made visible: a floating glass code panel (JetBrains Mono, syntax colours, typed out
// as a function of time), thread sparks (thousands of copies of the kernel raining from the panel into the cores),
// and squads of 32 light-figures marching in perfect step (warps).
import * as THREE from 'three';
import { mulberry } from './common.js';

const C = { kw: '#FF5FA2', ty: '#38D6FF', fn: '#FFD166', num: '#FF9F43', com: '#6F8F7A', id: '#E8EEF6', op: '#9BFF3C', pun: '#AEB8C6' };
export const CODE = [
  [['__global__', C.kw]],
  [['void ', C.ty], ['brighten', C.fn], ['(', C.pun], ['float', C.ty], [' *px', C.id], [')', C.pun]],
  [['{', C.pun]],
  [['  int', C.ty], [' i = ', C.id], ['blockIdx.x', C.id]],
  [['        * ', C.pun], ['blockDim.x', C.id]],
  [['        + ', C.pun], ['threadIdx.x', C.op], [';', C.pun]],
  [['  px[i] = px[i] * ', C.id], ['2.0f', C.num], [';', C.pun]],
  [['}', C.pun]],
  [['', C.id]],
  [['// thousands of threads:', C.com]],
  [['brighten', C.fn], ['<<<', C.op], ['1024', C.num], [', ', C.pun], ['256', C.num], ['>>>', C.op], ['(px);', C.id]],
];
export const CODE_CHARS = CODE.reduce((n, l) => n + l.reduce((m, t) => m + t[0].length, 0) + 1, 0);

export function buildCodePanel({ w = 3.3, h = 3.6 } = {}) {
  const cw = 1024, ch = 1118;
  const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const group = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: '#0A1020', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.72, clearcoat: 1 }));
  group.add(back);
  const faceM = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceM); face.position.z = 0.01; group.add(face);
  // a glowing frame
  const frameM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38D6FF').multiplyScalar(2.2), toneMapped: false });
  const bar = (bw, bh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.02), frameM); m.position.set(x, y, 0.005); group.add(m); };
  bar(w, 0.025, 0, h / 2); bar(w, 0.025, 0, -h / 2); bar(0.025, h, -w / 2, 0); bar(0.025, h, w / 2, 0);
  let last = '';
  /** chars typed (0..CODE_CHARS), hl: { lines: [a, b], k } highlight box, label: title bar text */
  function draw(chars, hl = null, title = 'kernel.cu') {
    const key = `${Math.floor(chars)}|${hl ? hl.lines.join(',') + ':' + hl.k.toFixed(2) : ''}|${title}`;
    if (key === last) return;
    last = key;
    g.clearRect(0, 0, cw, ch);
    // title bar
    g.fillStyle = 'rgba(56,214,255,0.10)'; g.fillRect(0, 0, cw, 64);
    for (const [i, cc] of ['#FF5F57', '#FEBC2E', '#28C840'].entries()) { g.fillStyle = cc; g.beginPath(); g.arc(36 + i * 34, 32, 10, 0, 6.3); g.fill(); }
    g.font = '600 30px "JetBrains Mono"'; g.fillStyle = '#AEB8C6'; g.fillText(title, 150, 42);
    const lh = 86, x0 = 76, y0 = 150;
    g.font = '600 42px "JetBrains Mono"';
    const cwid = g.measureText('M').width;
    if (hl && hl.k > 0) {
      const [a, b] = hl.lines;
      g.fillStyle = `rgba(155,255,60,${0.16 * hl.k})`; g.strokeStyle = `rgba(155,255,60,${0.9 * hl.k})`; g.lineWidth = 4;
      g.beginPath(); g.roundRect(x0 - 26, y0 + a * lh - 58, cw - 2 * x0 + 44, (b - a + 1) * lh + 12, 16); g.fill(); g.stroke();
    }
    let n = 0;
    CODE.forEach((line, i) => {
      let x = x0;
      g.fillStyle = '#4A5568'; g.font = '500 28px "JetBrains Mono"'; g.fillText(String(i + 1).padStart(2, ' '), 8, y0 + i * lh);
      g.font = '600 42px "JetBrains Mono"';
      for (const [txt, color] of line) {
        const k = Math.max(0, Math.min(txt.length, Math.floor(chars - n)));
        if (k > 0) { g.fillStyle = color; g.fillText(txt.slice(0, k), x, y0 + i * lh); }
        x += cwid * txt.length; n += txt.length;
      }
      if (chars >= n && chars < n + 1.5 && Math.floor(chars * 3) % 2 === 0) { g.fillStyle = '#E8EEF6'; g.fillRect(x + 2, y0 + i * lh - 36, 5, 46); }
      n += 1;
    });
    tex.needsUpdate = true;
  }
  draw(0);
  return { group, draw, w, h, frameM, faceM, back };
}

/** Thread sparks: N points flying from the panel down to the cores. uT drives them; each has its own delay. */
export function buildSparks(N, from, to, { color = '#9BFF3C', size = 26 } = {}) {
  const r = mulberry(77);
  const a0 = new Float32Array(N * 3), a1 = new Float32Array(N * 3), ad = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const s = from(r), e = to(r, i);
    a0.set([s.x, s.y, s.z], i * 3); a1.set([e.x, e.y, e.z], i * 3); ad.set([r(), r()], i * 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(a0, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(a1, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(ad, 2));
  const U = { uT: { value: -1 }, uSize: { value: size }, uColor: { value: new THREE.Color(color) }, uColor2: { value: new THREE.Color('#38D6FF') }, uSpread: { value: 0.9 }, uScale: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aEnd; attribute vec2 aRnd; uniform float uT, uSize, uSpread, uScale; varying float vA; varying float vMix;
      void main(){
        float u = clamp((uT - aRnd.x * uSpread) / 0.55, 0., 1.);
        float e = u * u * (3. - 2. * u);
        vec3 p = mix(position, aEnd, e);
        p.y += sin(u * 3.14159) * (0.8 + aRnd.y * 1.2);
        vA = step(0.001, u) * (1. - smoothstep(0.85, 1.0, u)) ;
        vMix = aRnd.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uScale * (0.6 + 0.8 * aRnd.y) / -mv.z * (vA > 0. ? 1. : 0.);
      }`,
    fragmentShader: `
      uniform vec3 uColor, uColor2; varying float vA; varying float vMix;
      void main(){
        vec2 q = gl_PointCoord - .5; float d = length(q);
        float a = smoothstep(0.5, 0.0, d); a = a * a;
        gl_FragColor = vec4(mix(uColor, uColor2, vMix * 0.6) * 3.0 * a * vA, 1.);
      }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return { points: pts, U };
}

/** Squads of 32 light-figures in 4 ranks of 8; every figure of every squad steps at the same instant. */
export function buildWarps(nSquads = 8) {
  const N = nSquads * 32;
  const body = new THREE.CapsuleGeometry(0.026, 0.075, 4, 10); body.translate(0, 0.064, 0);
  const head = new THREE.SphereGeometry(0.024, 14, 10); head.translate(0, 0.152, 0);
  const bodyM = new THREE.MeshStandardMaterial({ color: '#AEBBCC', roughness: 0.25, metalness: 0.6, emissive: new THREE.Color('#38D6FF'), emissiveIntensity: 0.35 });
  const headM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9BFF3C').multiplyScalar(3.2), toneMapped: false });
  const bodies = new THREE.InstancedMesh(body, bodyM, N), heads = new THREE.InstancedMesh(head, headM, N);
  bodies.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  /** squads: [{ x0, z, dir }] in die coordinates; phase: steps taken (fractional); stepLen */
  function pose(squads, phase, stepLen = 0.11, on = 1) {
    const n = Math.floor(phase), f = phase - n;
    const k = Math.min(1, Math.max(0, (f - 0.5) * 2)), ek = k * k * (3 - 2 * k);
    const adv = (n + ek) * stepLen;
    const hop = Math.sin(k * Math.PI) * 0.035;
    let i = 0;
    for (const sq of squads) {
      for (let r2 = 0; r2 < 4; r2++) for (let c = 0; c < 8; c++) {
        p.set(sq.x0 + adv * sq.dir - r2 * 0.13 * sq.dir, 0.1 + hop, sq.z + (c - 3.5) * 0.1);
        q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.12 * Math.sin(Math.min(1, Math.max(0, (f - 0.5) * 2)) * Math.PI) * sq.dir);
        s.setScalar(on);
        m4.compose(p, q, s); bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); i++;
      }
    }
    bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  }
  return { bodies, heads, pose, N, headM, bodyM };
}
