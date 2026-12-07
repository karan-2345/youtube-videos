// scenes/3d/lib/room.js -- 2012, night: a student's bedroom. A desk against the back wall with a monitor (a live
// training screen, then the ImageNet results), keyboard, mug, an arm lamp; a PC with a glass side and two blower-style
// gaming cards working inside it; the student, seen from behind (a silhouette in a hoodie, lit by the screen); a
// window with moonlight, a light shaft and dust; a bed, shelves, posters. Local coordinates: floor y = 0, back wall
// z = -2.2, left wall x = -2.6 (window), right wall x = 2.6 (bed).
//   buildRoom() -> { group, screen: { draw(t, mode, k) }, setT(t), pc, lights }
import * as THREE from 'three';
import { mulberry, patch, NOISE, canvasTex } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function woodMat(color, { rough = 0.6, plank = 0.18, along = 'x', grain = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: 0 });
  return patch(m, {
    vHead: 'varying vec3 vL;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvL = position;' },
    fHead: 'varying vec3 vL; uniform float uPlank, uGrain;',
    uniforms: { uPlank: { value: plank }, uGrain: { value: grain } },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 pq = ${along === 'x' ? 'vec2(vL.x, vL.z)' : 'vec2(vL.z, vL.x)'};
      float row = floor(pq.y / uPlank);
      float seam = smoothstep(0.0, 0.035, abs(fract(pq.y / uPlank) - 0.5) * 2. - 0.95);
      float butt = 1. - (1. - smoothstep(0.0, 0.02, abs(fract(pq.x / 1.9 + h21(vec2(row, 3.))) - 0.5) * 2. - 0.99));
      float grain = vnoise(vec2(pq.x * 1.5, pq.y * 60.)) * 0.55 + vnoise(vec2(pq.x * 0.4, row * 7.)) * 0.45;
      diffuseColor.rgb *= (0.75 + 0.35 * h21(vec2(row, 1.))) * (0.82 + 0.3 * grain * uGrain) * mix(0.4, 1., (1. - seam) * butt);` },
  });
}

/** painted plaster: a faint roll texture and a darker skirting band */
function plasterMat(color) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.92 });
  return patch(m, {
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvW = position;' },
    fHead: 'varying vec3 vW;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb *= 0.9 + 0.12 * vnoise(vW.xy * 7. + vW.z * 5.) + 0.05 * vnoise(vW.xy * 40. + vW.z * 31.);` },
  });
}

export function lightShaft(len, r0, r1, color = '#9FC2FF', strength = 0.3) {
  const g = new THREE.CylinderGeometry(r0, r1, len, 4, 1, true);
  g.rotateY(Math.PI / 4); g.translate(0, -len / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color(color) }, uS: { value: strength }, uLen: { value: len } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NOISE} uniform float uT, uS, uLen; uniform vec3 uCol; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float along = clamp(-vP.y / uLen, 0., 1.);
        float side = abs(dot(normalize(vN), normalize(vV)));
        float a = uS * smoothstep(0.0, 0.7, side) * (1. - along) * (0.7 + 0.6 * vnoise3(vP * 4.0 + vec3(0., uT * 0.15, 0.)));
        gl_FragColor = vec4(uCol * a, 0.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5;
  return mesh;
}

export function motes(n, box, color = '#BFD4FF') {
  const g = new THREE.BufferGeometry();
  const r = mulberry(n);
  const p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = box[0] + r() * (box[3] - box[0]); p[i * 3 + 1] = box[1] + r() * (box[4] - box[1]); p[i * 3 + 2] = box[2] + r() * (box[5] - box[2]); s[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uScale: { value: 1000 }, uCol: { value: new THREE.Color(color) }, uA: { value: 0.5 } },
    vertexShader: `attribute float seed; uniform float uT, uScale; varying float vA;
      void main(){ vec3 q = position + vec3(sin(uT * 0.3 + seed * 40.) * 0.08, sin(uT * 0.21 + seed * 17.) * 0.06, cos(uT * 0.27 + seed * 23.) * 0.08);
        vec4 mv = modelViewMatrix * vec4(q, 1.); gl_PointSize = clamp(uScale * (0.002 + 0.003 * seed) / -mv.z, 0., 10.);
        vA = 0.4 + 0.6 * fract(seed * 7.3); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q,q) * 4.; if (r > 1.) discard; gl_FragColor = vec4(uCol * uA * vA * (1. - r), 0.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return pts;
}

// ---------------------------------------------------------------- the monitor's screen
function drawPhoto(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, s, s); g.clip();
  const sky = { cat: ['#C9B79C', '#8E7A62'], car: ['#9CC8F0', '#5C88B8'], mush: ['#3F5A2C', '#1F3018'], ship: ['#F2B27A', '#5D7FB0'] }[kind];
  const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); g.fillStyle = gr; g.fillRect(0, 0, s, s);
  const c = s / 2;
  if (kind === 'cat') {
    g.fillStyle = '#E08A3C'; g.beginPath(); g.arc(c, c + 10, s * 0.3, 0, 7); g.fill();
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(c + sx * s * 0.27, c - s * 0.05); g.lineTo(c + sx * s * 0.16, c - s * 0.36); g.lineTo(c + sx * s * 0.04, c - s * 0.16); g.fill(); }
    g.fillStyle = '#1C2A12'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(c + sx * s * 0.11, c + 2, s * 0.035, s * 0.06, 0, 0, 7); g.fill(); }
    g.fillStyle = '#F0B8A8'; g.beginPath(); g.moveTo(c - 6, c + s * 0.1); g.lineTo(c + 6, c + s * 0.1); g.lineTo(c, c + s * 0.15); g.fill();
  } else if (kind === 'car') {
    g.fillStyle = '#444'; g.fillRect(0, s * 0.75, s, s * 0.25);
    g.fillStyle = '#D23A2E'; g.beginPath(); g.roundRect(s * 0.1, s * 0.5, s * 0.8, s * 0.2, 12); g.fill();
    g.beginPath(); g.roundRect(s * 0.25, s * 0.36, s * 0.45, s * 0.2, 14); g.fill();
    g.fillStyle = '#BFE3FF'; g.fillRect(s * 0.3, s * 0.4, s * 0.16, s * 0.1); g.fillRect(s * 0.5, s * 0.4, s * 0.15, s * 0.1);
    g.fillStyle = '#111'; for (const xx of [0.27, 0.73]) { g.beginPath(); g.arc(s * xx, s * 0.72, s * 0.08, 0, 7); g.fill(); }
  } else if (kind === 'mush') {
    g.fillStyle = '#EDE3CF'; g.fillRect(c - s * 0.07, c, s * 0.14, s * 0.32);
    g.fillStyle = '#D0362A'; g.beginPath(); g.ellipse(c, c + 4, s * 0.32, s * 0.2, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#FFF'; for (const [a, b, r] of [[-0.15, -0.06, 0.04], [0.08, -0.1, 0.035], [0.2, -0.02, 0.03], [-0.02, -0.02, 0.03]]) { g.beginPath(); g.arc(c + a * s, c + b * s, r * s, 0, 7); g.fill(); }
    g.fillStyle = '#2E4A1E'; g.fillRect(0, s * 0.82, s, s * 0.18);
  } else {
    g.fillStyle = '#3B5E92'; g.fillRect(0, s * 0.62, s, s * 0.38);
    g.fillStyle = '#F7E6C8'; g.beginPath(); g.moveTo(c, s * 0.15); g.lineTo(c, s * 0.55); g.lineTo(c + s * 0.3, s * 0.55); g.fill();
    g.beginPath(); g.moveTo(c - 4, s * 0.22); g.lineTo(c - 4, s * 0.55); g.lineTo(c - s * 0.22, s * 0.55); g.fill();
    g.fillStyle = '#5A3A22'; g.beginPath(); g.moveTo(s * 0.2, s * 0.58); g.lineTo(s * 0.8, s * 0.58); g.lineTo(s * 0.7, s * 0.68); g.lineTo(s * 0.3, s * 0.68); g.fill();
  }
  g.restore();
}

function buildScreen() {
  const W = 1280, H = 800;
  const tex = canvasTex(W, H, () => {}, { aniso: 8 });
  const g = tex.userData.ctx;
  let last = '';
  const mono = (sz, w = 600) => `${w} ${sz}px "JetBrains Mono"`;
  const sans = (sz, w = 800) => `${w} ${sz}px Inter`;
  /** mode 'train' (k = progress 0..1) or 'score' (k = bars 0..1, p = photos 0..1, s = stamp) */
  function draw(t, mode, k = 0, p = 0) {
    const key = `${mode}|${Math.round(t * 30)}|${k.toFixed(3)}|${p.toFixed(3)}`;
    if (key === last) return; last = key;
    g.fillStyle = '#0B0F16'; g.fillRect(0, 0, W, H);
    if (mode === 'train') {
      g.fillStyle = '#141B26'; g.fillRect(0, 0, W, 64);
      g.fillStyle = '#9BFF3C'; g.font = mono(34, 700); g.fillText('cuda-convnet  ·  training on 2 GPUs', 28, 44);
      // loss curve
      const x0 = 60, y0 = 120, w = 700, h = 380;
      g.strokeStyle = '#2A3446'; g.lineWidth = 2; g.strokeRect(x0, y0, w, h);
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x0, y0 + i * h / 4); g.lineTo(x0 + w, y0 + i * h / 4); g.stroke(); }
      g.strokeStyle = '#38D6FF'; g.lineWidth = 6; g.beginPath();
      const n = Math.max(2, Math.floor(120 * k));
      for (let i = 0; i < n; i++) {
        const u = i / 119, v = 0.92 * Math.exp(-u * 3.2) + 0.08 + 0.03 * Math.sin(i * 1.7) * (1 - u);
        const X = x0 + u * w, Y = y0 + (1 - v) * h * 0.95 + 8;
        if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
      }
      g.stroke();
      g.fillStyle = '#C9D3E0'; g.font = mono(30); g.fillText('error', x0, y0 - 18);
      g.fillText(`epoch ${String(1 + Math.floor(89 * k)).padStart(2, ' ')} / 90`, x0 + 420, y0 - 18);
      // image tiles being classified
      const kinds = ['cat', 'car', 'mush', 'ship'];
      for (let i = 0; i < 8; i++) {
        const xx = 800 + (i % 2) * 220, yy = 100 + Math.floor(i / 2) * 160;
        drawPhoto(g, kinds[(i + Math.floor(t * 6)) % 4], xx, yy, 140);
        g.strokeStyle = (i + Math.floor(t * 6)) % 3 ? '#9BFF3C' : '#FF3D8B'; g.lineWidth = 4; g.strokeRect(xx, yy, 140, 140);
      }
      // GPU meters
      for (let i = 0; i < 2; i++) {
        const yy = 560 + i * 90;
        g.fillStyle = '#C9D3E0'; g.font = mono(32, 700); g.fillText(`GPU ${i}`, 60, yy + 34);
        g.fillStyle = '#1A2230'; g.fillRect(200, yy, 520, 44);
        const util = 0.94 + 0.05 * Math.sin(t * 9 + i * 2);
        const gr = g.createLinearGradient(200, 0, 720, 0); gr.addColorStop(0, '#2E9E3A'); gr.addColorStop(1, '#9BFF3C');
        g.fillStyle = gr; g.fillRect(200, yy, 520 * util, 44);
        g.fillStyle = '#F4F7FB'; g.fillText(`${Math.round(util * 100)}%`, 740, yy + 34);
      }
    } else {
      g.fillStyle = '#F4F7FB'; g.font = sans(54); g.fillText('ImageNet 2012 · photo test', 50, 86);
      g.fillStyle = '#7D8899'; g.font = sans(34, 600); g.fillText('mistakes (top-5 error) — lower is better', 50, 136);
      // photos with labels
      const kinds = [['cat', 'cat'], ['car', 'car'], ['mush', 'mushroom'], ['ship', 'sailboat']];
      kinds.forEach(([kd, label], i) => {
        const a = Math.min(1, Math.max(0, p * 4 - i));
        if (a <= 0) return;
        g.globalAlpha = a;
        const xx = 60 + i * 300, yy = 168;
        drawPhoto(g, kd, xx, yy, 160);
        g.fillStyle = '#9BFF3C'; g.font = sans(36); g.fillText(`${label} ✓`, xx, yy + 202);
        g.globalAlpha = 1;
      });
      // the two bars
      const bars = [['AlexNet (2 gaming cards)', 15.3, '#9BFF3C'], ['next best', 26.2, '#FF3D8B']];
      bars.forEach(([name, v, c], i) => {
        const yy = 460 + i * 165;
        const kk = Math.min(1, Math.max(0, k * 1.6 - (1 - i) * 0.6));
        g.fillStyle = '#C9D3E0'; g.font = sans(40, 700); g.fillText(name, 50, yy);
        g.fillStyle = '#1A2230'; g.fillRect(50, yy + 18, 1000, 86);
        g.fillStyle = c; g.fillRect(50, yy + 18, 1000 * (v / 30) * kk, 86);
        if (kk > 0.95) { g.fillStyle = '#F4F7FB'; g.font = sans(72); g.fillText(`${v}%`, 70 + 1000 * (v / 30), yy + 88); }
      });
    }
    tex.needsUpdate = true;
  }
  return { tex, draw, aspect: W / H };
}

// ---------------------------------------------------------------- a blower-style gaming card, side view (2012 look)
function blowerCard(M) {
  const g = new THREE.Group();
  const L = 0.27, Hh = 0.11, T = 0.038;
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(L, Hh * 0.82, T), M.shroud); shroud.position.set(0, Hh * 0.06, 0); g.add(shroud);
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(L + 0.01, Hh, 0.004), M.pcb); pcb.position.set(0.005, 0, -T / 2 - 0.003); g.add(pcb);
  // silver diagonal accents and a glowing logo strip on the side we see
  for (const [x, w] of [[-0.06, 0.03], [-0.02, 0.012]]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(w, Hh * 0.84, 0.002), M.silver); a.rotation.z = 0.5; a.position.set(x, Hh * 0.06, T / 2 + 0.001); g.add(a);
  }
  const logo = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.002), M.logo); logo.position.set(0.06, Hh * 0.3, T / 2 + 0.0015); g.add(logo);
  // the fan at the back end (seen through a hole in the top edge) and the bracket at the front
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 24), M.dark); fan.rotation.x = Math.PI / 2; fan.position.set(0.09, Hh * 0.06, T / 2 + 0.002); g.add(fan);
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.12, 0.04), M.silver); br.position.set(-L / 2 - 0.004, 0.0, 0); g.add(br);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function buildRoom() {
  const group = new THREE.Group();
  const r = mulberry(2012);
  const add = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const RW = 2.6, RD = 2.2, RH = 2.7;
  // ---- shell
  const wallM = plasterMat('#2B3442');
  const floorM = woodMat('#6B4A30', { rough: 0.45, plank: 0.16 });
  add(new THREE.BoxGeometry(RW * 2, 0.05, RD * 2 + 2), floorM, 0, -0.025, 0.5);
  add(new THREE.BoxGeometry(RW * 2, 0.05, RD * 2 + 2), plasterMat('#232A35'), 0, RH + 0.025, 0.5);
  add(new THREE.BoxGeometry(RW * 2, RH, 0.08), wallM, 0, RH / 2, -RD - 0.04);
  add(new THREE.BoxGeometry(0.08, RH, RD * 2 + 2), wallM, RW + 0.04, RH / 2, 0.5);
  add(new THREE.BoxGeometry(RW * 2, RH, 0.08), wallM, 0, RH / 2, RD + 1.6);
  // left wall with a window opening (z -1.3..-0.1, y 1.0..2.15)
  const wz0 = -1.3, wz1 = -0.1, wy0 = 1.0, wy1 = 2.15, lx = -RW - 0.04;
  add(new THREE.BoxGeometry(0.08, RH, wz0 + RD), wallM, lx, RH / 2, (-RD + wz0) / 2);
  add(new THREE.BoxGeometry(0.08, RH, RD + 1.6 - wz1), wallM, lx, RH / 2, (wz1 + RD + 1.6) / 2);
  add(new THREE.BoxGeometry(0.08, wy0, wz1 - wz0), wallM, lx, wy0 / 2, (wz0 + wz1) / 2);
  add(new THREE.BoxGeometry(0.08, RH - wy1, wz1 - wz0), wallM, lx, (wy1 + RH) / 2, (wz0 + wz1) / 2);
  // skirting
  const skirtM = new THREE.MeshStandardMaterial({ color: '#7E8086', roughness: 0.6 });
  add(new THREE.BoxGeometry(RW * 2, 0.09, 0.02), skirtM, 0, 0.045, -RD + 0.01);
  add(new THREE.BoxGeometry(0.02, 0.09, RD * 2 + 1.6), skirtM, RW - 0.01, 0.045, 0.3);
  // window: frame, mullions, sill, and the night outside (a city skyline under the moon)
  const frameM = new THREE.MeshStandardMaterial({ color: '#E6E4DE', roughness: 0.5 });
  const wcx = lx + 0.02, wcz = (wz0 + wz1) / 2, wcy = (wy0 + wy1) / 2, ww = wz1 - wz0, wh = wy1 - wy0;
  for (const [dz, dy, sz, sy] of [[0, wh / 2, ww + 0.08, 0.05], [0, -wh / 2, ww + 0.08, 0.05], [ww / 2, 0, 0.05, wh], [-ww / 2, 0, 0.05, wh], [0, 0, 0.035, wh], [0, 0.1, ww, 0.035]]) {
    add(new THREE.BoxGeometry(0.09, sy, sz), frameM, wcx, wcy + dy, wcz + dz);
  }
  add(new THREE.BoxGeometry(0.2, 0.035, ww + 0.2), frameM, lx + 0.08, wy0 - 0.02, wcz);
  const night = canvasTex(1024, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#050A1C'); gr.addColorStop(0.6, '#14204A'); gr.addColorStop(1, '#2A2A55'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * w, r() * h * 0.6, 1.5, 1.5); }
    // the moon
    const mg = g.createRadialGradient(700, 230, 10, 700, 230, 220); mg.addColorStop(0, 'rgba(220,230,255,0.9)'); mg.addColorStop(0.25, 'rgba(160,190,255,0.25)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mg; g.fillRect(0, 0, w, h); g.fillStyle = '#F2F4FF'; g.beginPath(); g.arc(700, 230, 52, 0, 7); g.fill();
    // skyline with lit windows
    let x = 0;
    while (x < w) {
      const bw = 50 + r() * 110, bh = 180 + r() * 380;
      g.fillStyle = '#070912'; g.fillRect(x, h - bh, bw, bh);
      for (let yy = h - bh + 14; yy < h - 10; yy += 22) for (let xx = x + 8; xx < x + bw - 10; xx += 16) if (r() < 0.32) { g.fillStyle = r() < 0.8 ? '#FFC96B' : '#9FD8FF'; g.fillRect(xx, yy, 7, 10); }
      x += bw + 4;
    }
  });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: night, toneMapped: true }));
  outside.position.set(lx - 1.6, 1.6, wcz); outside.rotation.y = Math.PI / 2; group.add(outside);
  // curtains: folded cloth either side of the window
  const curtainM = new THREE.MeshStandardMaterial({ color: '#2D3B5E', roughness: 0.85, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const cg = new THREE.PlaneGeometry(0.45, 2.3, 40, 1);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 50) * 0.035);
    cg.computeVertexNormals();
    const cm = new THREE.Mesh(cg, curtainM); cm.rotation.y = Math.PI / 2; cm.position.set(lx + 0.12, 1.42, wcz + s * (ww / 2 + 0.18)); cm.castShadow = true; group.add(cm);
  }
  const rod = add(new THREE.CylinderGeometry(0.012, 0.012, ww + 1.0, 8), new THREE.MeshStandardMaterial({ color: '#888', metalness: 0.8, roughness: 0.3 }), lx + 0.12, 2.6, wcz); rod.rotation.x = Math.PI / 2;
  // ---- the desk
  const deskM = woodMat('#3E2A1E', { rough: 0.35, plank: 0.7 });
  const legM = new THREE.MeshStandardMaterial({ color: '#1A1C20', roughness: 0.4, metalness: 0.6 });
  const DX0 = -1.45, DX1 = 1.1, DY = 0.75, DZ = -1.85;
  add(new THREE.BoxGeometry(DX1 - DX0, 0.035, 0.7), deskM, (DX0 + DX1) / 2, DY, DZ);
  for (const x of [DX0 + 0.04, DX1 - 0.04]) for (const z of [DZ - 0.31, DZ + 0.31]) add(new THREE.BoxGeometry(0.04, DY, 0.04), legM, x, DY / 2, z);
  // monitor
  const MX = -0.42, MY = 1.13, MZ = -2.0, SW = 0.62, SH = SW / 1.6;
  const bezelM = new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.35, metalness: 0.2 });
  add(new THREE.BoxGeometry(SW + 0.04, SH + 0.05, 0.035), bezelM, MX, MY, MZ);
  add(new THREE.BoxGeometry(0.05, 0.3, 0.03), bezelM, MX, DY + 0.15, MZ - 0.04);
  add(new THREE.BoxGeometry(0.24, 0.012, 0.17), bezelM, MX, DY + 0.024, MZ - 0.02);
  const screen = buildScreen();
  const scrM = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), scrM); scr.position.set(MX, MY + 0.005, MZ + 0.019); group.add(scr);
  const screenLight = new THREE.PointLight('#AFC8FF', 1.4, 3.0, 1.6); screenLight.position.set(MX, MY, MZ + 0.35); group.add(screenLight);
  // keyboard, mouse, mug, papers
  const kbTex = canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#16181C'; g.fillRect(0, 0, w, h); for (let row = 0; row < 5; row++) for (let i = 0; i < 15; i++) { g.fillStyle = '#2A2E35'; g.fillRect(8 + i * 33, 8 + row * 30, 28, 25); } });
  add(new THREE.BoxGeometry(0.44, 0.018, 0.14), new THREE.MeshStandardMaterial({ map: kbTex, roughness: 0.5 }), MX, DY + 0.027, -1.62);
  add(new THREE.CapsuleGeometry(0.022, 0.035, 4, 10), bezelM, MX + 0.33, DY + 0.03, -1.6).rotation.x = Math.PI / 2;
  const mugG = new THREE.LatheGeometry([V(0, 0, 0), V(0.04, 0, 0), V(0.042, 0.004, 0), V(0.042, 0.1, 0), V(0.037, 0.1, 0), V(0.037, 0.01, 0)].map((p) => new THREE.Vector2(p.x, p.y)), 24);
  add(mugG, new THREE.MeshPhysicalMaterial({ color: '#C23B2E', roughness: 0.25, clearcoat: 1 }), -1.05, DY + 0.018, -1.62);
  for (let i = 0; i < 5; i++) { const pp = add(new THREE.BoxGeometry(0.21, 0.003, 0.29), new THREE.MeshStandardMaterial({ color: '#E8E6DF', roughness: 0.9 }), -1.15 + r() * 0.05, DY + 0.02 + i * 0.004, -1.95 + r() * 0.05); pp.rotation.y = (r() - 0.5) * 0.3; }
  // books on the desk
  for (let i = 0; i < 7; i++) { const bw = 0.03 + r() * 0.03, bh = 0.2 + r() * 0.08; add(new THREE.BoxGeometry(bw, bh, 0.16), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(r(), 0.4, 0.25 + r() * 0.15), roughness: 0.7 }), -1.38 + i * 0.045, DY + 0.018 + bh / 2, -2.07); }
  // arm lamp, warm
  const lampM = new THREE.MeshStandardMaterial({ color: '#1C1E22', roughness: 0.3, metalness: 0.7 });
  add(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 24), lampM, -0.95, DY + 0.028, -2.0);
  const arm1 = add(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), lampM, -0.93, DY + 0.22, -1.98); arm1.rotation.z = -0.25;
  const arm2 = add(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8), lampM, -0.82, DY + 0.5, -1.9); arm2.rotation.z = 1.1;
  const shade = add(new THREE.ConeGeometry(0.075, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#1C1E22', roughness: 0.3, metalness: 0.7, side: THREE.DoubleSide }), -0.66, DY + 0.5, -1.85); shade.rotation.z = 0.6;
  const bulb = add(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFC27A').multiplyScalar(4), toneMapped: false }), -0.645, DY + 0.46, -1.85);
  bulb.castShadow = false;
  const lamp = new THREE.PointLight('#FFB566', 1.1, 2.6, 1.8); lamp.position.set(-0.63, DY + 0.4, -1.82); group.add(lamp);
  // ---- the PC: a tower on the desk, glass side toward the room, two cards working inside
  const pc = new THREE.Group(); pc.position.set(0.72, DY + 0.0175, -1.86); group.add(pc);
  const caseM = new THREE.MeshStandardMaterial({ color: '#0E0F12', roughness: 0.35, metalness: 0.6 });
  const CW = 0.46, CH = 0.48, CT = 0.21;
  add(new THREE.BoxGeometry(CW, 0.012, CT), caseM, 0, 0.006, 0, pc);
  add(new THREE.BoxGeometry(CW, 0.012, CT), caseM, 0, CH - 0.006, 0, pc);
  add(new THREE.BoxGeometry(0.012, CH, CT), caseM, -CW / 2 + 0.006, CH / 2, 0, pc);
  add(new THREE.BoxGeometry(0.02, CH, CT), caseM, CW / 2 - 0.01, CH / 2, 0, pc);
  add(new THREE.BoxGeometry(CW, CH, 0.008), caseM, 0, CH / 2, -CT / 2 + 0.004, pc);
  const mbTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#123018'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(200,170,80,0.35)'; g.lineWidth = 1.5;
    for (let i = 0; i < 120; i++) { g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 200, y); g.lineTo(x + (r() - 0.5) * 200, y + (r() - 0.5) * 200); g.stroke(); }
    g.fillStyle = '#0A0A0A'; for (let i = 0; i < 4; i++) g.fillRect(60, 250 + i * 50, 380, 18);
    g.fillStyle = '#B8B8B8'; g.fillRect(300, 60, 120, 120);
  });
  add(new THREE.BoxGeometry(CW - 0.06, CH - 0.06, 0.004), new THREE.MeshStandardMaterial({ map: mbTex, roughness: 0.6 }), 0.0, CH / 2 + 0.01, -CT / 2 + 0.012, pc);
  // CPU cooler and RAM
  const coolM = new THREE.MeshStandardMaterial({ color: '#9AA3AE', roughness: 0.35, metalness: 0.9 });
  add(new THREE.BoxGeometry(0.11, 0.11, 0.1), coolM, 0.03, CH - 0.14, -0.04, pc);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.008, 0.12, 0.03), new THREE.MeshStandardMaterial({ color: '#1A1A1E', roughness: 0.4, metalness: 0.5 }), 0.13 + i * 0.016, CH - 0.15, -0.075, pc);
  // PSU at the bottom
  add(new THREE.BoxGeometry(0.16, 0.085, 0.15), caseM, 0.12, 0.055, -0.02, pc);
  // the two cards, horizontal, one above the other
  const cardM = {
    shroud: new THREE.MeshPhysicalMaterial({ color: '#2A2D33', roughness: 0.3, metalness: 0.6, clearcoat: 0.8 }),
    pcb: new THREE.MeshStandardMaterial({ color: '#0B2A12', roughness: 0.6 }),
    silver: new THREE.MeshStandardMaterial({ color: '#B8C0CA', roughness: 0.25, metalness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: '#08080A', roughness: 0.5 }),
    logo: new THREE.MeshBasicMaterial({ color: new THREE.Color('#9BFF3C').multiplyScalar(2.4), toneMapped: false }),
  };
  const cards = [];
  for (const [i, y] of [[0, 0.19], [1, 0.29]].map((a) => a)) {
    const c = blowerCard(cardM); c.position.set(-0.04, y, 0.0); pc.add(c); cards.push(c); void i;
  }
  // front intake fans with blue LED rings
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38D6FF').multiplyScalar(2.2), toneMapped: false });
  for (const y of [0.15, 0.33]) { const fr = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.004, 8, 40), ringM); fr.rotation.y = Math.PI / 2; fr.position.set(-CW / 2 + 0.02, y, 0); pc.add(fr); }
  // the inside glow and the tempered glass side
  const pcLight = new THREE.PointLight('#7FE8FF', 2.2, 1.2, 1.5); pcLight.position.set(0, 0.25, 0.02); pc.add(pcLight);
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#202530', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.5 });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(CW - 0.02, CH - 0.02), glassM); gl.position.set(0, CH / 2, CT / 2); pc.add(gl);
  // ---- the student: seen from behind on a chair, hood down, lit by the screen
  const chairM = new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.6 });
  const stu = new THREE.Group(); stu.position.set(MX + 0.02, 0, -1.05); group.add(stu);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 10), legM, 0, 0.21, 0, stu);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = add(new THREE.BoxGeometry(0.3, 0.025, 0.04), legM, Math.cos(a) * 0.14, 0.04, Math.sin(a) * 0.14, stu); l.rotation.y = -a; }
  add(new THREE.BoxGeometry(0.48, 0.08, 0.46), chairM, 0, 0.47, 0, stu);
  const back = add(new THREE.BoxGeometry(0.46, 0.55, 0.06), chairM, 0, 0.82, 0.24, stu); back.rotation.x = 0.08;
  const hoodie = new THREE.MeshStandardMaterial({ color: '#4A5262', roughness: 0.85 });
  const skin = new THREE.MeshStandardMaterial({ color: '#C99A7E', roughness: 0.7 });
  const hairM = new THREE.MeshStandardMaterial({ color: '#1A1310', roughness: 0.9 });
  const torso = add(new THREE.CapsuleGeometry(0.17, 0.32, 6, 16), hoodie, 0, 0.82, 0.03, stu); torso.scale.set(1.15, 1, 0.75); torso.rotation.x = -0.12;
  const hood = add(new THREE.TorusGeometry(0.11, 0.05, 10, 24), hoodie, 0, 1.1, 0.12, stu); hood.rotation.x = Math.PI / 2.4;
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 12), skin, 0, 1.13, 0.0, stu);
  const head = add(new THREE.SphereGeometry(0.105, 28, 20), skin, 0, 1.26, -0.02, stu); head.scale.set(0.92, 1.1, 1);
  const hair = add(new THREE.SphereGeometry(0.112, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM, 0, 1.27, -0.005, stu); hair.rotation.x = 0.5; hair.scale.set(0.95, 1.1, 1.02);
  for (const s of [-1, 1]) {
    const up = add(new THREE.CapsuleGeometry(0.055, 0.25, 4, 10), hoodie, s * 0.22, 0.86, -0.08, stu); up.rotation.set(0.9, 0, s * 0.2);
    const lo = add(new THREE.CapsuleGeometry(0.045, 0.24, 4, 10), hoodie, s * 0.16, 0.8, -0.36, stu); lo.rotation.set(1.45, 0, -s * 0.35);
    add(new THREE.SphereGeometry(0.04, 12, 10), skin, s * 0.1, 0.79, -0.53, stu);
  }
  // ---- bed along the right wall
  const bedX = 1.85;
  add(new THREE.BoxGeometry(1.1, 0.3, 2.0), new THREE.MeshStandardMaterial({ color: '#2A2016', roughness: 0.6 }), bedX, 0.15, -1.1);
  add(new THREE.BoxGeometry(1.04, 0.16, 1.95), new THREE.MeshStandardMaterial({ color: '#C8CCD6', roughness: 0.9 }), bedX, 0.38, -1.1);
  const blG = new THREE.PlaneGeometry(1.12, 1.4, 40, 40); blG.rotateX(-Math.PI / 2);
  { const p = blG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.04 * Math.sin(x * 9 + z * 3) * Math.sin(z * 5) + 0.02 * Math.sin(z * 17 + x * 4) - 0.1 * Math.max(0, Math.abs(x) - 0.48) * 8); } blG.computeVertexNormals(); }
  add(blG, new THREE.MeshStandardMaterial({ color: '#3A4E7A', roughness: 0.92, side: THREE.DoubleSide }), bedX, 0.48, -0.75);
  const pil = add(new THREE.SphereGeometry(0.25, 20, 12), new THREE.MeshStandardMaterial({ color: '#E4E6EC', roughness: 0.9 }), bedX, 0.52, -1.85); pil.scale.set(1.6, 0.4, 0.8);
  add(new THREE.BoxGeometry(1.1, 0.75, 0.06), new THREE.MeshStandardMaterial({ color: '#2A2016', roughness: 0.6 }), bedX, 0.38, -2.12);
  // ---- shelf with books and posters on the back wall
  add(new THREE.BoxGeometry(0.9, 0.025, 0.22), deskM, 1.65, 1.6, -2.08);
  for (let i = 0; i < 16; i++) { const bw = 0.025 + r() * 0.03, bh = 0.16 + r() * 0.1; add(new THREE.BoxGeometry(bw, bh, 0.16), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(r(), 0.45, 0.2 + r() * 0.2), roughness: 0.7 }), 1.25 + i * 0.05, 1.61 + bh / 2, -2.07); }
  const poster = (draw, w, h, x, y, z, ry = 0) => { const tx = canvasTex(512, Math.round(512 * h / w), draw); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; group.add(m); };
  poster((g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0B1030'); gr.addColorStop(1, '#3A1650'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${r()})`; g.fillRect(r() * w, r() * h, 2, 2); } g.fillStyle = '#E9B04A'; g.beginPath(); g.arc(w * 0.6, h * 0.45, w * 0.22, 0, 7); g.fill(); g.strokeStyle = '#F5D9A0'; g.lineWidth = 8; g.beginPath(); g.ellipse(w * 0.6, h * 0.45, w * 0.38, w * 0.08, -0.3, 0, 7); g.stroke(); }, 0.5, 0.7, 0.55, 1.75, -2.155);
  poster((g, w, h) => { g.fillStyle = '#EDE8DA'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 5; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(80 + i * 115, 90 + j * 140, 22, 0, 7); g.stroke(); if (i < 3) for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(102 + i * 115, 90 + j * 140); g.lineTo(58 + (i + 1) * 115, 90 + k * 140); g.stroke(); } } }, 0.42, 0.6, -1.85, 1.65, -2.155);
  // rug
  add(new THREE.CylinderGeometry(0.9, 0.9, 0.01, 48), new THREE.MeshStandardMaterial({ color: '#4A2E3A', roughness: 1 }), 0.1, 0.006, -0.6).scale.set(1.3, 1, 0.9);
  // ---- moonlight through the window, a shaft and dust
  const moon = new THREE.DirectionalLight('#9DB8FF', 2.1);
  moon.position.set(-5.5, 4.0, wcz + 0.8); moon.target.position.set(0.2, 0, wcz - 0.2);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 }); moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.02;
  group.add(moon, moon.target);
  const shaft = lightShaft(3.2, 0.55, 0.75, '#8FB0FF', 0.12);
  shaft.position.set(lx - 0.05, wcy + 0.1, wcz); shaft.rotation.z = Math.atan2(5.5, 4.0) * 0.82; shaft.scale.set(1, 1, 1.0); group.add(shaft);
  const dust = motes(500, [-2.4, 0.2, -1.6, -0.4, 2.2, 0.2], '#B8CCFF'); group.add(dust);
  const amb = new THREE.HemisphereLight('#4A5A80', '#140F0C', 0.6); group.add(amb);
  // a cool back light so the student reads against the screen
  const backL = new THREE.PointLight('#7F9CFF', 1.6, 3.5, 1.5); backL.position.set(0.6, 1.9, 0.2); group.add(backL);
  const fanRot = [];
  function setT(t) { shaft.material.uniforms.uT.value = t; dust.material.uniforms.uT.value = t; cardM.logo.color.set('#9BFF3C').multiplyScalar(2.0 + 0.5 * Math.sin(t * 5)); }
  void fanRot;
  return { group, screen, setT, pc, cards, screenPos: V(MX, MY, MZ + 0.02), screenSize: [SW, SH], scrM, lights: { moon, lamp, screenLight, pcLight }, dust };
}
