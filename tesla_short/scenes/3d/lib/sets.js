// scenes/3d/lib/sets.js -- the small sets.
//   buildPark()   a night square: an iron swing frame, chains and a wooden seat, bare trees, a gas lamp, railings,
//                 tenement silhouettes with lit windows behind (the swing explains "push in time").
//   buildTower()  a 1930s Art Deco skyscraper of setbacks and piers at dusk (after the Empire State Building, which
//                 Tesla named in 1935), a city of lit blocks round it, a sway in its vertex shader and pulse rings.
//   buildPaper()  a 1935 evening paper on a desk under a lamp: the story told 37 years later.
//   buildBridge() a steel Pratt-truss bridge over a river on a clear morning (the 2006 test): a small black shaker
//                 clamped to a girder, vibration rings running along the steel, the joints warming as each ring dies.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { mergeGeo } from './oscillator.js';

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ==================================================================================================== the park
export function buildPark() {
  const group = new THREE.Group();
  const R = mulberry(3);
  const groundMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), {
    vHead: 'varying vec3 vWp;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWp;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vWp.xz; float g = fbm(p * 0.8);
      vec3 grass = mix(vec3(0.05, 0.07, 0.03), vec3(0.1, 0.11, 0.05), g) * (0.8 + 0.4 * vnoise(p * 30.));
      vec3 dirt = mix(vec3(0.16, 0.13, 0.1), vec3(0.24, 0.2, 0.15), vnoise(p * 6.)) * (0.8 + 0.3 * vnoise(p * 40.));
      float worn = smoothstep(3.2, 1.2, length((p - vec2(0., 0.)) * vec2(0.45, 1.)));
      float path = smoothstep(1.4, 1.0, abs(p.y - 5.5));
      diffuseColor.rgb = mix(grass, dirt, max(worn, path));` },
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), groundMat); ground.receiveShadow = true; group.add(ground);
  const iron = new THREE.MeshStandardMaterial({ color: '#1C1E22', metalness: 0.7, roughness: 0.45 });
  // the A-frames and the top bar (pivot at y = 2.7, along x)
  const PIV = 2.7, CH = 2.15;
  const F = [];
  for (const sx of [-1.4, 1.4]) for (const sz of [-1, 1]) { const l = new THREE.CylinderGeometry(0.035, 0.045, 2.95, 10); l.rotateX(-sz * 0.38); l.translate(sx, PIV / 2, sz * 0.55); F.push(l); }
  F.push(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 12).rotateZ(Math.PI / 2).translate(0, PIV, 0));
  for (const sx of [-1.4, 1.4]) F.push(new THREE.SphereGeometry(0.07, 12, 8).translate(sx, PIV, 0));
  const frame = new THREE.Mesh(mergeGeo(F), iron); frame.castShadow = true; group.add(frame);
  const swing = new THREE.Group(); swing.position.set(0, PIV, 0); group.add(swing);
  const chainMat = new THREE.MeshStandardMaterial({ color: '#8A8A8A', metalness: 0.9, roughness: 0.35 });
  const C = [];
  for (const sx of [-0.28, 0.28]) for (let k = 0; k < 26; k++) { const lk = new THREE.TorusGeometry(0.028, 0.007, 4, 8); lk.rotateY(k % 2 ? Math.PI / 2 : 0); lk.rotateX(Math.PI / 2); lk.rotateX(Math.PI / 2); lk.translate(sx, -0.05 - k * 0.08, 0); C.push(lk); }
  const chains = new THREE.Mesh(mergeGeo(C), chainMat); chains.castShadow = true; swing.add(chains);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.045, 0.24).translate(0, -CH, 0), new THREE.MeshStandardMaterial({ color: '#5A3A22', roughness: 0.7 })); seat.castShadow = true; swing.add(seat);
  // bare trees
  const bark = new THREE.MeshStandardMaterial({ color: '#1A1410', roughness: 0.95 });
  const T = [];
  const branch = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(r * 0.7, r, len, 6); g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); g.translate(p.x, p.y, p.z); T.push(g);
    if (depth <= 0) return;
    for (let k = 0; k < 3; k++) { const d2 = dir.clone().add(new THREE.Vector3(R() - 0.5, R() * 0.4, R() - 0.5).multiplyScalar(1.4)).normalize(); branch(end, d2, len * (0.6 + R() * 0.2), r * 0.6, depth - 1); }
  };
  for (const [x, z] of [[-5.5, -3], [5.2, -4.5], [-8, 3], [7.5, 2.5], [0.5, -8]]) branch(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), 2.6 + R(), 0.16, 4);
  const trees = new THREE.Mesh(mergeGeo(T), bark); trees.castShadow = true; group.add(trees);
  // railings
  const Rl = [];
  for (let x = -14; x <= 14; x += 0.22) Rl.push(new THREE.BoxGeometry(0.025, 1.1, 0.025).translate(x, 0.55, 9), new THREE.ConeGeometry(0.03, 0.08, 4).translate(x, 1.14, 9));
  Rl.push(new THREE.BoxGeometry(28, 0.04, 0.04).translate(0, 0.95, 9), new THREE.BoxGeometry(28, 0.04, 0.04).translate(0, 0.2, 9));
  group.add(new THREE.Mesh(mergeGeo(Rl), iron));
  // a gas lamp
  const post = new THREE.Mesh(mergeGeo([new THREE.CylinderGeometry(0.06, 0.1, 3.6, 10).translate(0, 1.8, 0), new THREE.ConeGeometry(0.3, 0.26, 4).rotateY(Math.PI / 4).translate(0, 4.32, 0)]), iron);
  post.position.set(3.0, 0, 2.0); post.castShadow = true; group.add(post);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.55, 4).rotateY(Math.PI / 4).translate(0, 3.92, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFB45A', emissiveIntensity: 6 }));
  glow.position.copy(post.position); group.add(glow);
  const lamp = new THREE.SpotLight('#FFC890', 55, 20, 1.1, 0.6, 1.6); lamp.position.set(3.0, 3.9, 2.0); lamp.target.position.set(-0.5, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0005;
  group.add(lamp, lamp.target);
  group.add(new THREE.HemisphereLight('#3A4670', '#140E0A', 0.5));
  const moon = new THREE.DirectionalLight('#7A90FF', 0.5); moon.position.set(-6, 8, -4); group.add(moon);
  // the tenements behind (a backdrop with lit windows)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 p = vUv * vec2(90., 30.); vec3 sky = mix(vec3(0.06, 0.08, 0.17), vec3(0.01, 0.015, 0.045), smoothstep(6., 26., p.y));
        float bx = floor(p.x / 9.); float bh = 14. + h(vec2(bx, 2.)) * 6.; vec3 col = sky;
        if (p.y < bh) { col = vec3(0.02, 0.018, 0.022); vec2 wi = floor(vec2(p.x / 1.6, p.y / 3.1)); vec2 wc = fract(vec2(p.x / 1.6, p.y / 3.1));
          float lit = step(0.7, h(wi)) * step(0.25, wc.x) * step(wc.x, 0.75) * step(0.25, wc.y) * step(wc.y, 0.8) * step(4., p.y);
          col += vec3(1.0, 0.6, 0.27) * lit * 1.6; }
        col += vec3(0.8, 0.85, 1.) * step(0.9975, h(floor(p * 6.))) * smoothstep(20., 26., p.y);
        gl_FragColor = vec4(col, 1.); }`,
  }));
  back.position.set(0, 13, -24); group.add(back);
  // push arrows (glowing chevrons) are overlay; the seat's world position for them:
  const seatWorld = new THREE.Vector3();
  function set(o) {
    swing.rotation.x = o.angle ?? 0;
    swing.updateMatrixWorld(true);
    seatWorld.set(0, -CH, 0).applyMatrix4(swing.matrixWorld);
  }
  return { group, set, seatWorld, PIV, CH, swing };
}

// ==================================================================================================== the tower
export function buildTower() {
  const group = new THREE.Group();
  const R = mulberry(11);
  const U = { uSway: { value: 0 }, uT: { value: 0 }, uRing: { value: -1 }, uRingY: { value: 120 } };
  const winMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1 }), {
    uniforms: U,
    vHead: 'uniform float uSway, uT; varying vec3 vWt; varying vec3 vNt;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
        { float k = clamp(position.y / 440., 0., 1.); transformed.x += uSway * k * k * sin(uT * 3.6) * 9.; }`,
      '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWt = position; vNt = normal;' },
    fHead: 'uniform float uRing, uRingY; varying vec3 vWt; varying vec3 vNt; float tLit = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
        vec3 n = normalize(vNt); float al = abs(n.x) > 0.5 ? vWt.z : vWt.x;
        vec3 stone = vec3(0.55, 0.5, 0.44) * (0.85 + 0.2 * vnoise(vWt.xy * 0.3));
        if (n.y < 0.5) {
          float pier = smoothstep(0.08, 0.12, abs(fract(al / 1.6) - 0.5));          // limestone piers between window strips
          float fl = fract(vWt.y / 3.9);
          float win = pier * step(0.18, fl) * step(fl, 0.82);
          vec3 glassC = vec3(0.07, 0.08, 0.1);
          stone = mix(stone, glassC, win);
          vec2 wi = floor(vec2(al / 1.6, vWt.y / 3.9));
          tLit = win * step(0.62, fract(sin(dot(wi, vec2(12.9898, 78.233))) * 43758.5453));
          // the aluminium spandrels
          stone = mix(stone, vec3(0.6, 0.62, 0.66), pier * (step(fl, 0.18) + step(0.82, fl)) * 0.6);
        }
        diffuseColor.rgb = stone;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.4) * tLit * 1.8;
        // the pulse rings climbing the tower from the machine's floor
        if (uRing > 0.) { float d = abs(vWt.y - uRingY); float ring = 0.; for (int k = 0; k < 3; k++) { float r = fract(uRing * 0.8 - float(k) / 3.) * 160.; ring += smoothstep(4., 0., abs(d - r)) * (1. - r / 160.); }
          totalEmissiveRadiance += vec3(0.4, 0.85, 1.0) * ring * 3.; }` },
  });
  // setbacks: [half-width x, half-depth z, y0, y1]
  const tiers = [[61, 30, 0, 22], [50, 25, 22, 80], [42, 21, 80, 250], [36, 18, 250, 300], [30, 15, 300, 320], [22, 12, 320, 345], [14, 9, 345, 365], [9, 9, 365, 381]];
  const G = [];
  for (const [hx, hz, y0, y1] of tiers) {
    const g = new THREE.BoxGeometry(hx * 2, y1 - y0, hz * 2, Math.max(1, Math.round(hx / 3)), Math.max(1, Math.round((y1 - y0) / 8)), Math.max(1, Math.round(hz / 3))); g.translate(0, (y0 + y1) / 2, 0); G.push(g);
    // projecting piers at the corners (vertical fins)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.BoxGeometry(2.2, y1 - y0, 2.2); f.translate(sx * (hx - 0.6), (y0 + y1) / 2, sz * (hz - 0.6)); G.push(f); }
  }
  // the crown: a drum and a mast
  G.push(new THREE.CylinderGeometry(6, 7.5, 16, 16).translate(0, 389, 0), new THREE.CylinderGeometry(3, 5, 22, 12).translate(0, 408, 0), new THREE.CylinderGeometry(0.6, 1.8, 26, 8).translate(0, 432, 0));
  const tower = new THREE.Mesh(mergeGeo(G), winMat); tower.castShadow = true; tower.receiveShadow = true; group.add(tower);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FF3A2A', emissiveIntensity: 8 })); beacon.position.y = 446; group.add(beacon);
  // the city round it
  const NB = 520;
  const cityMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), {
    vHead: 'varying vec3 vWc; varying vec3 vNc;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWc = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vNc = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWc; varying vec3 vNc; float cLit = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
        vec3 n = normalize(vNc); float al = abs(n.x) > 0.5 ? vWc.z : vWc.x;
        vec3 c = vec3(0.22, 0.2, 0.19) * (0.7 + 0.4 * fract(sin(floor(vWc.x / 30.) * 3.1 + floor(vWc.z / 30.) * 7.7) * 437.5));
        if (n.y < 0.5) { vec2 wi = floor(vec2(al / 2.2, vWc.y / 3.6)); vec2 wc = fract(vec2(al / 2.2, vWc.y / 3.6));
          float w = step(0.25, wc.x) * step(wc.x, 0.75) * step(0.25, wc.y) * step(wc.y, 0.8);
          c = mix(c, vec3(0.05), w * 0.8); cLit = w * step(0.66, fract(sin(dot(wi, vec2(12.9898, 78.233))) * 43758.5453)); }
        diffuseColor.rgb = c;`,
      '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * cLit * 1.6;' },
  });
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cityMat, NB);
  let n = 0;
  for (let i = 0; i < 2000 && n < NB; i++) {
    const x = (R() - 0.5) * 1400, z = (R() - 0.5) * 1400;
    if (Math.abs(x) < 80 && Math.abs(z) < 50) continue;
    const d = Math.hypot(x, z);
    const h = 15 + R() * 60 + (R() < 0.12 ? R() * 140 : 0) * Math.exp(-d / 500);
    city.setMatrixAt(n++, new THREE.Matrix4().compose(new THREE.Vector3(Math.round(x / 30) * 30 + (R() - 0.5) * 8, 0, Math.round(z / 30) * 30 + (R() - 0.5) * 8), new THREE.Quaternion(), new THREE.Vector3(18 + R() * 10, h, 18 + R() * 10)));
  }
  city.count = n; city.receiveShadow = true; group.add(city);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#101012', roughness: 0.9 })); group.add(ground);
  const sun = new THREE.DirectionalLight('#FF9A5A', 2.4); sun.position.set(-600, 160, -300); group.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#6A6A9A', '#2A1E1A', 0.7); group.add(hemi);
  // where the machine is (a glowing point on a girder, floor 80)
  const machineAt = new THREE.Vector3(0, 120, 21.2);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#9FE0FF', emissiveIntensity: 12 })); dot.position.copy(machineAt); group.add(dot);
  function set(o) { U.uSway.value = o.sway ?? 0; U.uT.value = o.t ?? 0; U.uRing.value = o.ring ?? -1; dot.material.emissiveIntensity = 8 + 6 * Math.max(0, Math.sin((o.t ?? 0) * 12)); }
  return { group, set, machineAt, U };
}

// ==================================================================================================== the paper
export function buildPaper() {
  const group = new THREE.Group();
  const deskMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), {
    vHead: 'varying vec3 vWd;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWd = (modelMatrix * vec4(transformed, 1.)).xyz;' }, fHead: 'varying vec3 vWd;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float g = vnoise(vec2(vWd.x * 3., vWd.z * 70. + vnoise(vWd.xz * 4.) * 6.)); vec3 c = mix(vec3(0.16, 0.07, 0.035), vec3(0.3, 0.14, 0.07), g);
      c *= 0.8 + 0.3 * vnoise(vWd.xz * 30.); diffuseColor.rgb = c;` },
  });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.4).translate(0, -0.03, 0), deskMat); desk.receiveShadow = true; group.add(desk);
  const tex = canvasTex(1400, 1900, (c, w, h) => {
    c.fillStyle = '#E9DFC6'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 30000; k++) { c.fillStyle = `rgba(120,90,50,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const g = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(110,80,40,0.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#16120E'; c.textAlign = 'center';
    c.font = 'bold 118px Georgia'; c.fillText('THE EVENING CHRONICLE', w / 2, 150);
    c.fillRect(60, 180, w - 120, 6); c.fillRect(60, 250, w - 120, 3);
    c.font = '34px Georgia'; c.fillText('NEW YORK, THURSDAY, JULY 11, 1935          PRICE TWO CENTS', w / 2, 230);
    // the story: a two-column headline in stacked decks (left), the halftone portrait (right of it)
    const L0 = 70, LW = 600;
    c.font = 'bold 92px Georgia';
    ['TESLA, AT 79,', 'TELLS OF HIS', '"EARTHQUAKE"', 'MACHINE'].forEach((ln, k) => c.fillText(ln, L0 + LW / 2, 360 + k * 100));
    c.fillRect(L0 + 150, 690, LW - 300, 3);
    c.font = 'italic 44px Georgia';
    ['Inventor Says Little Device', 'Shook His Loft Building', 'on Houston Street in 1898'].forEach((ln, k) => c.fillText(ln, L0 + LW / 2, 760 + k * 54));
    c.fillRect(L0 + 150, 900, LW - 300, 3);
    c.font = 'bold 40px Georgia';
    ['COULD TOPPLE A TOWER,', 'HE DECLARES'].forEach((ln, k) => c.fillText(ln, L0 + LW / 2, 965 + k * 50));
    // the portrait: a man with parted hair and a moustache, drawn in grey, then screened into halftone dots
    const PX = 720, PY = 300, PW = 610, PH = 760;
    const pc = document.createElement('canvas'); pc.width = PW; pc.height = PH; const p2 = pc.getContext('2d');
    const bg = p2.createLinearGradient(0, 0, PW, PH); bg.addColorStop(0, '#8A8478'); bg.addColorStop(1, '#C8C0B0'); p2.fillStyle = bg; p2.fillRect(0, 0, PW, PH);
    p2.fillStyle = '#1E1C1A'; p2.beginPath(); p2.ellipse(PW / 2, PH + 40, 300, 330, 0, Math.PI, 0); p2.fill();           // coat
    p2.fillStyle = '#E8E4DA'; p2.beginPath(); p2.moveTo(PW / 2 - 70, PH - 250); p2.lineTo(PW / 2 + 70, PH - 250); p2.lineTo(PW / 2, PH - 60); p2.fill();   // collar
    p2.fillStyle = '#2A2622'; p2.beginPath(); p2.moveTo(PW / 2 - 22, PH - 240); p2.lineTo(PW / 2 + 22, PH - 240); p2.lineTo(PW / 2 + 10, PH - 150); p2.lineTo(PW / 2 - 10, PH - 150); p2.fill();  // tie
    const fg = p2.createRadialGradient(PW / 2 - 40, 300, 30, PW / 2, 330, 190); fg.addColorStop(0, '#E2DCD0'); fg.addColorStop(1, '#6A6258');
    p2.fillStyle = '#9A9286'; p2.fillRect(PW / 2 - 55, 420, 110, 110);                                                          // neck
    p2.fillStyle = fg; p2.beginPath(); p2.ellipse(PW / 2, 320, 140, 185, 0, 0, Math.PI * 2); p2.fill();                         // face
    p2.fillStyle = '#141210'; p2.beginPath(); p2.ellipse(PW / 2 - 70, 175, 95, 70, -0.3, 0, Math.PI * 2); p2.fill(); p2.beginPath(); p2.ellipse(PW / 2 + 70, 175, 95, 70, 0.3, 0, Math.PI * 2); p2.fill();   // hair, parted
    p2.strokeStyle = '#D8D2C6'; p2.lineWidth = 6; p2.beginPath(); p2.moveTo(PW / 2, 120); p2.lineTo(PW / 2 + 4, 200); p2.stroke();  // the parting
    p2.fillStyle = '#1A1816'; for (const sx of [-1, 1]) { p2.beginPath(); p2.ellipse(PW / 2 + sx * 50, 300, 20, 9, 0, 0, Math.PI * 2); p2.fill(); p2.fillRect(PW / 2 + sx * 50 - 34, 268, 68, 8); }   // eyes, brows
    p2.beginPath(); p2.moveTo(PW / 2 - 70, 420); p2.quadraticCurveTo(PW / 2, 380, PW / 2 + 70, 420); p2.quadraticCurveTo(PW / 2, 400, PW / 2 - 70, 420); p2.fill();   // moustache
    p2.fillStyle = 'rgba(40,36,30,0.35)'; p2.beginPath(); p2.ellipse(PW / 2 + 10, 360, 16, 40, 0, 0, Math.PI * 2); p2.fill();   // nose shade
    const img = p2.getImageData(0, 0, PW, PH).data;
    c.fillStyle = '#F2EBD8'; c.fillRect(PX, PY, PW, PH);
    c.fillStyle = '#1A1612';
    const cell = 11;
    for (let y = 0; y < PH; y += cell) for (let x = 0; x < PW; x += cell) {
      const i = ((y + cell / 2 | 0) * PW + (x + cell / 2 | 0)) * 4; const lum = (img[i] + img[i + 1] + img[i + 2]) / 765;
      const r = cell * 0.62 * Math.sqrt(1 - lum); if (r < 0.4) continue;
      c.beginPath(); c.arc(PX + x + cell / 2, PY + y + cell / 2, r, 0, Math.PI * 2); c.fill();
    }
    c.lineWidth = 3; c.strokeRect(PX, PY, PW, PH);
    c.font = 'italic 30px Georgia'; c.fillText('NIKOLA TESLA', PX + PW / 2, PY + PH + 42);
    c.fillRect(60, 1140, w - 120, 3);
    // columns of body text (unreadable at this size: grey lines)
    for (let col = 0; col < 4; col++) {
      const x0 = 70 + col * 320;
      for (let y = col < 2 ? 1040 : 1170; y < h - 60; y += 22) {
        if (col < 2 && y < 1140 && col === 1) continue;
        if (y > 1125 && y < 1160) continue;
        const len = 270 - (Math.random() < 0.08 ? Math.random() * 150 : Math.random() * 12);
        c.fillStyle = 'rgba(30,25,20,0.55)'; c.fillRect(x0, y, len, 9);
      }
      if (col < 3) c.fillRect(x0 + 292, 1160, 2, h - 1220);
    }
    c.fillStyle = '#16120E';
  });
  const pg = new THREE.PlaneGeometry(0.56, 0.76, 30, 30); pg.rotateX(-Math.PI / 2);
  const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, 0.004 + 0.02 * Math.pow(Math.abs(x) / 0.28, 3) + 0.01 * Math.sin(z * 9) * 0.3 + (x > 0.2 && z < -0.3 ? 0.03 * (x - 0.2) * (-0.3 - z) * 40 : 0)); }
  pg.computeVertexNormals();
  const paper = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide })); paper.rotation.y = 0.12; paper.castShadow = true; paper.receiveShadow = true; group.add(paper);
  // an inkwell, a pen, a pair of spectacles
  const glass = new THREE.MeshPhysicalMaterial({ color: '#202830', roughness: 0.05, clearcoat: 1, metalness: 0.2 });
  const ink = new THREE.Mesh(mergeGeo([new THREE.CylinderGeometry(0.045, 0.05, 0.06, 6).translate(0, 0.03, 0), new THREE.CylinderGeometry(0.018, 0.02, 0.025, 12).translate(0, 0.07, 0)]), glass); ink.position.set(0.48, 0, -0.22); ink.castShadow = true; group.add(ink);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.16, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.3, metalness: 0.4 })); pen.position.set(0.42, 0.008, 0.1); pen.rotation.y = 0.7; group.add(pen);
  const specs = new THREE.Mesh(mergeGeo([new THREE.TorusGeometry(0.03, 0.002, 6, 24).translate(-0.035, 0, 0), new THREE.TorusGeometry(0.03, 0.002, 6, 24).translate(0.035, 0, 0), new THREE.TorusGeometry(0.008, 0.0018, 6, 12, Math.PI).translate(0, 0.004, 0)]), new THREE.MeshStandardMaterial({ color: '#C9A05A', metalness: 1, roughness: 0.3 }));
  specs.rotation.x = -Math.PI / 2 + 0.1; specs.position.set(-0.36, 0.006, 0.18); specs.rotation.z = 0.5; group.add(specs);
  const lamp = new THREE.SpotLight('#FFD29A', 14, 4, 0.75, 0.6, 1.5); lamp.position.set(-0.5, 0.9, -0.3); lamp.target.position.set(0, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004;
  group.add(lamp, lamp.target, new THREE.HemisphereLight('#3A3040', '#140C06', 0.25));
  return { group, paper };
}

// ==================================================================================================== the bridge
export function buildBridge() {
  const group = new THREE.Group();
  const U = { uT: { value: 0 }, uWave: { value: -1 }, uSrc: { value: new THREE.Vector3(-8, 0, 0) }, uHeat: { value: 0 }, uShake: { value: 0 }, uThermal: { value: 0 } };
  const SPAN = 64, HW = 4.2, HT = 8;
  const steel = patch(new THREE.MeshStandardMaterial({ color: '#56606A', metalness: 0.7, roughness: 0.48 }), {
    uniforms: U,
    vHead: 'uniform float uT, uShake; varying vec3 vWb;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
        { float k = sin(3.14159 * clamp((position.x + ${(SPAN / 2).toFixed(1)}) / ${SPAN.toFixed(1)}, 0., 1.)); transformed.y += uShake * k * sin(uT * 52.) * 0.012; }`,
      '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWb = position;' },
    fHead: `uniform float uWave, uHeat, uThermal; uniform vec3 uSrc; varying vec3 vWb; float bRing = 0., bHeat = 0.;
      vec3 thermal(float x){ x = clamp(x, 0., 1.);
        vec3 c = mix(vec3(0.03, 0.03, 0.22), vec3(0.45, 0.05, 0.55), smoothstep(0., 0.35, x));
        c = mix(c, vec3(1.0, 0.35, 0.03), smoothstep(0.3, 0.7, x)); return mix(c, vec3(1.0, 0.95, 0.55), smoothstep(0.7, 1., x)); }`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.8 + 0.3 * fbm(vWb.xy * 3. + vWb.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.17, 0.09), smoothstep(0.62, 0.85, fbm(vWb.xz * 1.5 + vWb.y)) * 0.5);
        if (uWave > 0.) { float d = distance(vWb.xz, uSrc.xz);
          for (int k = 0; k < 6; k++) { float r = (uWave - float(k) * 0.45) * 22.; if (r < 0.) continue;
            float fade = exp(-r / 26.); bRing += smoothstep(0.9, 0.0, abs(d - r)) * fade;
            bHeat += smoothstep(r, 0., d) * (1. - fade) * 0.25; } }
        // rivet joints glow where each push dies away
        float joint = smoothstep(1.1, 0.25, (0.5 - abs(fract((vWb.x + ${(SPAN / 2).toFixed(1)}) / 8.) - 0.5)) * 8.);
        float node = max(1. - smoothstep(0.2, 1.8, abs(vWb.y)), 1. - smoothstep(0.2, 1.8, abs(vWb.y - ${HT.toFixed(1)})));
        bHeat = clamp(bHeat * joint * node * uHeat * 0.9, 0., 1.);
        // the thermal view (heat exaggerated): cold steel blue, the joints warming where each push dies
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), uThermal);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.35, 0.85, 1.0) * bRing * 2.6 * (1. - uThermal) + thermal(0.12 + 0.85 * bHeat + 0.06 * fbm(vWb.xy * 2.)) * 1.3 * uThermal;` },
  });
  const P = [];
  const beam = (a, b, w = 0.32, d = 0.32) => { const len = a.distanceTo(b); const g = new THREE.BoxGeometry(w, len, d); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); P.push(g); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const NP = 8, dx = SPAN / NP;
  for (const zs of [-HW, HW]) {
    for (let i = 0; i < NP; i++) {
      const xa = -SPAN / 2 + i * dx, xb = xa + dx;
      beam(V(xa, 0, zs), V(xb, 0, zs), 0.5, 0.5);                                // bottom chord
      const ya = i === 0 ? 0 : HT, yb = i === NP - 1 ? 0 : HT;
      if (i > 0 && i < NP - 1) beam(V(xa, HT, zs), V(xb, HT, zs), 0.55, 0.55);    // top chord
      else beam(V(xa, ya, zs), V(xb, yb, zs), 0.55, 0.55);                        // end posts
      if (i > 0) beam(V(xa, 0, zs), V(xa, HT, zs), 0.35, 0.35);                  // verticals
      if (i > 0 && i < NP - 1) { const mid = i < NP / 2; beam(mid ? V(xa, HT, zs) : V(xb, HT, zs), mid ? V(xb, 0, zs) : V(xa, 0, zs), 0.25, 0.25); }   // diagonals
    }
  }
  for (let i = 1; i < NP; i++) { const x = -SPAN / 2 + i * dx; beam(V(x, HT, -HW), V(x, HT, HW), 0.3, 0.3); beam(V(x, -0.3, -HW), V(x, -0.3, HW), 0.5, 0.7); }
  for (let i = 1; i < NP - 1; i++) { const x = -SPAN / 2 + i * dx; beam(V(x, HT, -HW), V(x + dx, HT, HW), 0.12, 0.12); }
  const truss = new THREE.Mesh(mergeGeo(P), steel); truss.castShadow = true; truss.receiveShadow = true; group.add(truss);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(SPAN + 2, 0.3, HW * 2 - 0.6).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ color: '#4A4846', roughness: 0.85 })); deck.receiveShadow = true; group.add(deck);
  const rail = []; for (const zs of [-HW + 0.5, HW - 0.5]) { rail.push(new THREE.BoxGeometry(SPAN, 0.06, 0.06).translate(0, 1.2, zs)); for (let x = -SPAN / 2; x <= SPAN / 2; x += 1.6) rail.push(new THREE.BoxGeometry(0.05, 1.2, 0.05).translate(x, 0.75, zs)); }
  group.add(new THREE.Mesh(mergeGeo(rail), steel));
  // abutments and banks
  const stone = new THREE.MeshStandardMaterial({ color: '#7A746A', roughness: 0.9 });
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(6, 12, HW * 2 + 3).translate(s * (SPAN / 2 + 2.5), -5.8, 0), stone); a.receiveShadow = true; group.add(a); }
  const bankMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), {
    vHead: 'varying vec3 vWk;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWk = (modelMatrix * vec4(transformed, 1.)).xyz;' }, fHead: 'varying vec3 vWk;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb = mix(vec3(0.16, 0.22, 0.08), vec3(0.32, 0.34, 0.16), fbm(vWk.xz * 0.05)) * (0.8 + 0.3 * vnoise(vWk.xz * 0.8)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.32, 0.26), smoothstep(-2., -6., vWk.y));' },
  });
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(400, 600, 60, 80); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + s * 230, z = p.getZ(i); const fromEdge = s * x - (SPAN / 2 + 3); const y = -12 + Math.min(12, Math.max(0, fromEdge) * 0.6) + 25 * Math.max(0, (Math.abs(x) - 120) / 200) * (0.5 + 0.5 * Math.sin(z * 0.02 + s)); p.setY(i, y); }
    g.translate(s * 230, 0, 0); g.computeVertexNormals();
    const b = new THREE.Mesh(g, bankMat); b.receiveShadow = true; group.add(b);
  }
  // the shaker: a small black box clamped to the bottom chord, a cable running off along the deck
  const shaker = new THREE.Group(); shaker.position.set(-8, 0.42, HW - 1.0); group.add(shaker);
  const blk = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.4, metalness: 0.3 });
  shaker.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.18), blk));
  shaker.add(new THREE.Mesh(mergeGeo([new THREE.BoxGeometry(0.5, 0.02, 0.26).translate(0.04, -0.11, 0), new THREE.BoxGeometry(0.03, 0.08, 0.03).translate(-0.19, -0.07, 0.1), new THREE.BoxGeometry(0.03, 0.08, 0.03).translate(-0.19, -0.07, -0.1), new THREE.BoxGeometry(0.03, 0.08, 0.03).translate(0.27, -0.07, 0.1), new THREE.BoxGeometry(0.03, 0.08, 0.03).translate(0.27, -0.07, -0.1)]), new THREE.MeshStandardMaterial({ color: '#C8A020', roughness: 0.5, metalness: 0.3 })));
  shaker.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 16).rotateZ(Math.PI / 2).translate(0.18, 0, 0), new THREE.MeshStandardMaterial({ color: '#C2C4C8', metalness: 1, roughness: 0.25 })));
  const ledM = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FF2A1A', emissiveIntensity: 6 });
  shaker.add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6).translate(-0.08, 0.06, 0.092), ledM));
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.14, 0, 0), V(-0.4, -0.1, -0.2), V(-1.5, -0.25, -0.8), V(-6, -0.25, -1.0)]), 30, 0.01, 6), new THREE.MeshStandardMaterial({ color: '#E0A020', roughness: 0.5 }));
  shaker.add(cable);
  const sun = new THREE.DirectionalLight('#FFD8A8', 3.6); sun.position.set(-70, 32, 80); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 300 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  group.add(sun, sun.target);
  group.add(new THREE.HemisphereLight('#A8C4E8', '#5A5040', 0.9));
  function set(o) { U.uT.value = o.t ?? 0; U.uWave.value = o.wave ?? -1; U.uHeat.value = o.heat ?? 0; U.uShake.value = o.shake ?? 0; U.uThermal.value = o.thermal ?? 0; shaker.position.y = 0.55 + 0.004 * Math.sin((o.t ?? 0) * 80) * (o.shake ?? 0); }
  return { group, set, U, shaker, SPAN, HW, HT };
}
