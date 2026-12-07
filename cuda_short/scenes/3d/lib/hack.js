// scenes/3d/lib/hack.js -- "scientists disguised their maths as pictures": a rain of glowing digits bounces off a
// force field round the card ("graphics only"), then the digits fly into a grid and become the pixels of a picture in a
// gold frame, which gets a fake glasses-nose-and-moustache disguise and slides into the card.
//   buildDigits(N, shield, pic) -> { mesh, U }   (all motion in the vertex shader, a pure function of U.uT)
//   buildShield(R) -> { mesh, U }                 (hex force field with impact ripples)
//   buildFrame(w, h) / buildDisguise() -> groups
import * as THREE from 'three';
import { mulberry, NOISE } from './common.js';

const GLYPHS = '0123456789+×=.πΣ';

function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 96px "JetBrains Mono"';
  [...GLYPHS].forEach((ch, i) => { const x = (i % 4) * 128 + 64, y = Math.floor(i / 4) * 128 + 68; g.fillText(ch, x, y); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** shield: { c: Vector3, R }; pic: { cols, rows, w, h } (cells laid out in the picture's own plane, centred on 0) */
export function buildDigits(N, shield, pic) {
  const r = mulberry(909);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const aP0 = new Float32Array(N * 3), aV = new Float32Array(N * 3), aHit = new Float32Array(N * 4), aV2 = new Float32Array(N * 3);
  const aCell = new Float32Array(N * 2), aRnd = new Float32Array(N * 4);
  const C = shield.c, R = shield.R;
  const hits = [];
  for (let i = 0; i < N; i++) {
    // start above the field, falling, aimed inside its silhouette
    const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * R * 0.92;
    const x = C.x + Math.cos(ang) * rad, z = C.z + Math.sin(ang) * rad * 0.8;
    const delay = r() * 1.9;                                 // when it enters, seconds after the rain starts
    const y0 = C.y + R + 3.2 + r() * 1.2;
    const v = new THREE.Vector3((r() - 0.5) * 0.5, -(4.2 + r() * 1.4), (r() - 0.5) * 0.3);
    // ray / sphere: p(t) = p0 + v t
    const p0 = new THREE.Vector3(x, y0, z);
    const oc = p0.clone().sub(C);
    const a = v.dot(v), b = 2 * oc.dot(v), c = oc.dot(oc) - R * R;
    const disc = b * b - 4 * a * c;
    const th = disc > 0 ? (-b - Math.sqrt(disc)) / (2 * a) : 99;
    const hit = p0.clone().addScaledVector(v, th);
    const n = hit.clone().sub(C).normalize();
    const v2 = v.clone().reflect(n).multiplyScalar(0.55 + r() * 0.25);
    v2.x += (r() - 0.5) * 1.2; v2.z += (r() - 0.5) * 0.8;
    aP0.set([x, y0, z], i * 3); aV.set([v.x, v.y, v.z], i * 3); aV2.set([v2.x, v2.y, v2.z], i * 3);
    aHit.set([hit.x, hit.y, hit.z, th + delay], i * 4);
    if (th < 50) hits.push({ n: n.clone(), t: th + delay });
    const col = i % pic.cols, row = Math.floor(i / pic.cols) % pic.rows;
    aCell.set([(col + 0.5) / pic.cols - 0.5, (row + 0.5) / pic.rows - 0.5], i * 2);
    aRnd.set([delay, r(), Math.floor(r() * GLYPHS.length), r()], i * 4);
  }
  geo.setAttribute('aP0', new THREE.InstancedBufferAttribute(aP0, 3));
  geo.setAttribute('aV', new THREE.InstancedBufferAttribute(aV, 3));
  geo.setAttribute('aV2', new THREE.InstancedBufferAttribute(aV2, 3));
  geo.setAttribute('aHit', new THREE.InstancedBufferAttribute(aHit, 4));
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 2));
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(aRnd, 4));
  geo.instanceCount = N;
  const U = {
    uT: { value: -1 },            // seconds since the rain started
    uGather: { value: 0 },        // 0 = free fall / bounce, 1 = in the picture grid
    uSolid: { value: 0 },         // glyph -> solid pixel of the picture
    uPicPos: { value: new THREE.Vector3() }, uPicScale: { value: 1 }, uPicW: { value: new THREE.Vector2(pic.w, pic.h) },
    uCellSize: { value: pic.w / pic.cols },
    uAtlas: { value: atlas() }, uAlpha: { value: 1 }, uGlow: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 aP0, aV, aV2; attribute vec4 aHit, aRnd; attribute vec2 aCell;
      uniform float uT, uGather, uSolid, uPicScale, uCellSize; uniform vec3 uPicPos; uniform vec2 uPicW;
      varying vec2 vUv; varying float vGlyph, vA; varying vec2 vCell; varying float vRnd;
      void main(){
        float tau = uT - aRnd.x;
        float th = aHit.w - aRnd.x;
        vec3 p;
        if (tau < th) p = aP0 + aV * max(tau, -2.0);
        else { float s = tau - th; p = aHit.xyz + aV2 * s + vec3(0., -4.0, 0.) * s * s * 0.5; }
        // gather into the picture grid (staggered)
        float g = clamp(uGather * 1.6 - aRnd.y * 0.6, 0., 1.);
        g = g * g * (3. - 2. * g);
        vec3 cellP = uPicPos + vec3(aCell * uPicW * uPicScale, 0.02);
        vec3 mid = mix(p, cellP, 0.5) + vec3(0., 0.6 * (1. - abs(aCell.x)), 0.4);
        vec3 q = mix(mix(p, mid, g), mix(mid, cellP, g), g);
        float size = mix(0.16 + 0.06 * aRnd.w, uCellSize * uPicScale * 1.02, g);
        // billboard toward the camera
        vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float spin = (1. - g) * (aRnd.y - 0.5) * 2.0 * max(tau, 0.);
        vec2 pp = position.xy; pp = vec2(pp.x * cos(spin) - pp.y * sin(spin), pp.x * sin(spin) + pp.y * cos(spin));
        vec3 wp = q + (camR * pp.x + camU * pp.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
        vUv = uv; vGlyph = aRnd.z; vCell = aCell; vRnd = aRnd.y;
        vA = step(-0.05, tau) * (1. - g * 0.0);
        vA *= max(step(0.5, uGather), 1. - smoothstep(-0.2, -6.0, p.y - 0.0));
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform float uSolid, uAlpha, uGlow, uGather;
      varying vec2 vUv; varying float vGlyph, vA; varying vec2 vCell; varying float vRnd;
      ${NOISE}
      vec3 heat(float v){ return mix(mix(vec3(0.05, 0.12, 0.9), vec3(0.1, 1.0, 0.55), smoothstep(0., .5, v)), vec3(1.0, 0.82, 0.12), smoothstep(.5, 1., v)); }
      void main(){
        vec2 cell = vec2(mod(vGlyph, 4.), floor(vGlyph / 4.));
        vec2 auv = (cell + vec2(vUv.x, 1. - vUv.y)) / 4.;
        auv.y = 1. - auv.y;
        float gl = texture2D(uAtlas, auv).r;
        vec3 glyphC = mix(vec3(0.6, 1.0, 0.24), vec3(0.22, 0.84, 1.0), step(0.55, vRnd)) * 2.2;
        float v = fbm(vCell * vec2(4.0, 3.0) + 1.7) * 1.2 - 0.1 + 0.18 * sin(vCell.x * 9.) * cos(vCell.y * 7.);
        vec3 pix = heat(clamp(v, 0., 1.)) * 1.25;
        vec2 f = abs(vUv - 0.5);
        float sq = smoothstep(0.5, 0.44, max(f.x, f.y));
        vec3 c = mix(glyphC * gl, pix * sq, uSolid);
        float a = mix(gl, sq, uSolid);
        gl_FragColor = vec4(c * vA * uAlpha * uGlow, 1.);
        if (a * vA * uAlpha < 0.01) discard;
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  hits.sort((a, b) => a.t - b.t);
  return { mesh, U, hits };
}

/** a force field: hex cells, a fresnel rim, ripples from a few impact points; colour and strength from uniforms */
export function buildShield(R, impacts) {
  const U = {
    uA: { value: 0 }, uT: { value: 0 }, uColor: { value: new THREE.Color('#FF3D8B') },
    uImp: { value: impacts.map((p) => new THREE.Vector4(p.x, p.y, p.z, p.w)) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN, vP, vV; void main(){ vN = normalize(normalMatrix * normal); vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uA, uT; uniform vec3 uColor; uniform vec4 uImp[8];
      varying vec3 vN, vP, vV;
      float hexd(vec2 p){ p = abs(p); return max(dot(p, normalize(vec2(1., 1.732))), p.x); }
      void main(){
        float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2);
        vec3 n = normalize(vP);
        vec2 uv = vec2(atan(n.z, n.x) * 3.2, n.y * 5.5);
        vec2 r = vec2(1., 1.732), h = r * 0.5;
        vec2 a = mod(uv, r) - h, b = mod(uv - h, r) - h;
        vec2 g = dot(a, a) < dot(b, b) ? a : b;
        float edge = smoothstep(0.42, 0.5, hexd(g));
        float rip = 0.;
        for (int i = 0; i < 8; i++) {
          float s = uT - uImp[i].w;
          if (s > 0. && s < 1.2) { float d = acos(clamp(dot(n, normalize(uImp[i].xyz)), -1., 1.)); rip += smoothstep(0.12, 0.0, abs(d - s * 1.6)) * (1. - s / 1.2); }
        }
        float k = (0.03 + 0.9 * fr) * (0.25 + 0.75 * edge) + rip * (0.6 + edge);
        gl_FragColor = vec4(uColor * k * uA * 1.6, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), mat);
  return { mesh, U };
}

/** an ornate gold picture frame round a w x h opening, with a dark backing */
export function buildFrame(w, h) {
  const g = new THREE.Group();
  const gold = new THREE.MeshPhysicalMaterial({ color: '#E0A93A', metalness: 1, roughness: 0.22, clearcoat: 0.6 });
  const inner = new THREE.MeshPhysicalMaterial({ color: '#8C5A1C', metalness: 1, roughness: 0.35 });
  const b = 0.16, d = 0.12;
  // four bevelled bars, overlapping at the corners, with an inner lip and corner rosettes
  const bar = (bw, bh, x, y) => {
    const s = new THREE.Shape(); s.moveTo(-bw / 2, -bh / 2); s.lineTo(bw / 2, -bh / 2); s.lineTo(bw / 2, bh / 2); s.lineTo(-bw / 2, bh / 2);
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 3 });
    const m = new THREE.Mesh(geo, gold); m.position.set(x, y, -d / 2); g.add(m);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(bw === w + 2 * b ? w + 0.04 : 0.03, bh === b ? 0.03 : h + 0.04, 0.05), inner);
    lip.position.set(x === 0 ? 0 : x - Math.sign(x) * (b / 2 - 0.015), y === 0 ? 0 : y - Math.sign(y) * (b / 2 - 0.015), d * 0.7); g.add(lip);
  };
  bar(w + 2 * b, b, 0, h / 2 + b / 2); bar(w + 2 * b, b, 0, -h / 2 - b / 2);
  bar(b, h, -w / 2 - b / 2, 0); bar(b, h, w / 2 + b / 2, 0);
  // corner rosettes
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const ro = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 12), gold); ro.scale.z = 0.6; ro.position.set(sx * (w / 2 + b / 2), sy * (h / 2 + b / 2), d * 0.75); g.add(ro);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), new THREE.MeshStandardMaterial({ color: '#05060A', roughness: 0.9 }));
  back.position.z = -0.01; g.add(back);
  return { group: g, gold };
}

/** Groucho glasses: thick black rims, bushy eyebrows, a big pink nose and a moustache. About 1.1 wide. */
export function buildDisguise() {
  const g = new THREE.Group();
  const black = new THREE.MeshPhysicalMaterial({ color: '#0B0B0D', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const hair = new THREE.MeshStandardMaterial({ color: '#17110D', roughness: 0.85 });
  const skin = new THREE.MeshPhysicalMaterial({ color: '#F2A08A', roughness: 0.45, sheen: 0.6, sheenColor: new THREE.Color('#FFD0C0'), clearcoat: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.05, transmission: 0.9, thickness: 0.02, transparent: true, opacity: 0.35 });
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 18, 48), black); rim.position.set(s * 0.27, 0, 0); g.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 40), glass); lens.position.set(s * 0.27, 0, -0.005); g.add(lens);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), black); arm.position.set(s * 0.53, 0.06, -0.04); g.add(arm);
    // a bushy brow: a fat bent capsule
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 6, 14), hair);
    brow.rotation.z = Math.PI / 2 + s * 0.18; brow.position.set(s * 0.27, 0.27, 0.03); brow.scale.set(1, 1, 0.7); g.add(brow);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 10, 24, Math.PI), black); bridge.position.set(0, 0.02, 0); g.add(bridge);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), skin); nose.scale.set(0.85, 1.15, 1.0); nose.position.set(0, -0.17, 0.1); g.add(nose);
  for (const s of [-1, 1]) { const nos = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), skin); nos.position.set(s * 0.085, -0.27, 0.07); g.add(nos); }
  // the moustache: a handlebar shape, extruded and bevelled
  const m = new THREE.Shape();
  m.moveTo(0, 0.03);
  m.bezierCurveTo(0.08, 0.1, 0.22, 0.08, 0.3, 0.0);
  m.bezierCurveTo(0.36, -0.06, 0.42, -0.04, 0.45, 0.04);
  m.bezierCurveTo(0.44, -0.08, 0.36, -0.14, 0.27, -0.1);
  m.bezierCurveTo(0.17, -0.07, 0.08, -0.1, 0, -0.05);
  m.bezierCurveTo(-0.08, -0.1, -0.17, -0.07, -0.27, -0.1);
  m.bezierCurveTo(-0.36, -0.14, -0.44, -0.08, -0.45, 0.04);
  m.bezierCurveTo(-0.42, -0.04, -0.36, -0.06, -0.3, 0.0);
  m.bezierCurveTo(-0.22, 0.08, -0.08, 0.1, 0, 0.03);
  const mg = new THREE.ExtrudeGeometry(m, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 4, curveSegments: 16 });
  const mo = new THREE.Mesh(mg, hair); mo.position.set(0, -0.36, 0.02); g.add(mo);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
