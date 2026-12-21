// scenes/3d/lib/oscillator.js -- Tesla's steam oscillator (after US patent 514,169, 1894), small enough for a coat
// pocket, clamped to the flange of an iron H-beam. A brass cylinder with bolted flanges and domed caps, a steel piston
// rod driving a heavy reciprocating weight between guide rods, a copper steam line with a red speed valve, a pressure
// gauge, a glass oil cup, a maker's plate. A cutaway sweep opens the front half (glowing cut edge) to show the piston
// and the steam filling one chamber and then the other. Steam puffs from the exhaust on every stroke.
//   Local frame: the beam flange is the plane z = 0 (the machine sits at +z), the cylinder axis is x, up is y.
//   buildOscillator() -> { group, set({ phase, cut, steam, glow, broken, gauge }), U, parts }
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

const L = 0.15, R = 0.042, CZ = 0.1;       // cylinder length, radius, axis distance from the flange

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function mergeGeo(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of arrs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
const along = (g) => { g.rotateZ(-Math.PI / 2); return g; };       // a y-axis primitive turned to lie along x

function hexNut(r, h) { return new THREE.CylinderGeometry(r, r, h, 6); }

export function buildOscillator() {
  const group = new THREE.Group();
  const U = { uCut: { value: 0 }, uGlow: { value: 0 }, uT: { value: 0 } };
  // ---------------------------------------------------------------- materials
  const CUT_GLSL = `uniform float uCut; varying vec3 vOPo;
    float cutK(){ float edge = mix(-0.14, 0.2, uCut); return (vOPo.z > ${CZ.toFixed(3)} - 0.001 && vOPo.x < edge && uCut > 0.001) ? 1. : 0.; }`;
  const cutPatch = (mat, extraFrag = '') => patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vOPo;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOPo = position;' },
    fHead: CUT_GLSL + ' float cutEdge = 0.;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (cutK() > 0.5) discard;
        { float edge = mix(-0.14, 0.2, uCut); cutEdge = (uCut > 0.001 && uCut < 0.999 && vOPo.z > ${CZ.toFixed(3)} - 0.004) ? smoothstep(0.012, 0.0, abs(vOPo.x - edge)) : 0.; }`,
      '#include <color_fragment>': `#include <color_fragment>
        ${extraFrag}
        if (!gl_FrontFacing) diffuseColor.rgb *= 0.35;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.45, 0.12) * 6. * cutEdge;`,
    },
  });
  const brass = cutPatch(new THREE.MeshPhysicalMaterial({ color: '#C9A05A', metalness: 1, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide }),
    `float tn = fbm(vOPo.xy * 90. + vOPo.z * 40.);
     diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.5, 0.36), smoothstep(0.45, 0.8, tn) * 0.8);   // tarnish
     diffuseColor.rgb *= 0.92 + 0.12 * vnoise(vec2(vOPo.x * 900., atan(vOPo.y, vOPo.z - ${CZ.toFixed(3)}) * 3.));   // lathe marks`);
  brass.onBeforeCompile = ((ob) => (sh) => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\n roughnessFactor = 0.22 + 0.3 * smoothstep(0.4, 0.85, fbm(vOPo.xy * 70. + 3.));'); })(brass.onBeforeCompile);
  const steel = cutPatch(new THREE.MeshPhysicalMaterial({ color: '#9A9CA2', metalness: 1, roughness: 0.28, side: THREE.DoubleSide }),
    'diffuseColor.rgb *= 0.85 + 0.2 * vnoise(vOPo.xy * 300.);');
  const iron = new THREE.MeshStandardMaterial({ color: '#2B2B2E', metalness: 0.75, roughness: 0.62 });
  patch(iron, { vHead: 'varying vec3 vOPi;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOPi = position;' }, fHead: 'varying vec3 vOPi;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.7 + 0.5 * fbm(vOPi.xy * 160. + vOPi.z * 90.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.1, 0.05), smoothstep(0.62, 0.85, fbm(vOPi.xz * 60.)) * 0.6);' } });
  const copper = new THREE.MeshPhysicalMaterial({ color: '#A8603F', metalness: 1, roughness: 0.42, clearcoat: 0.1 });
  const red = new THREE.MeshPhysicalMaterial({ color: '#9A1E14', metalness: 0.2, roughness: 0.35, clearcoat: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false });
  const oil = new THREE.MeshStandardMaterial({ color: '#7A4210', roughness: 0.2, emissive: '#3A1A04', emissiveIntensity: 0.4 });

  // ---------------------------------------------------------------- the clamp (against the flange) and the saddle
  const ironParts = [];
  const back = new THREE.BoxGeometry(0.15, 0.13, 0.03); back.translate(0, 0, -0.03); ironParts.push(back);         // behind the flange
  const front = new THREE.BoxGeometry(0.16, 0.12, 0.035); front.translate(0, 0, 0.0185); ironParts.push(front);
  const saddle = new THREE.BoxGeometry(0.11, 0.05, CZ - 0.03); saddle.translate(0, -0.035, 0.036 + (CZ - 0.03) / 2 - 0.0); ironParts.push(saddle);
  const cradle = new THREE.CylinderGeometry(R + 0.008, R + 0.008, 0.1, 24, 1, true, Math.PI * 0.55, Math.PI * 0.9); along(cradle); cradle.translate(0, 0, CZ); ironParts.push(cradle);
  for (const sx of [-1, 1]) { const rib = new THREE.BoxGeometry(0.012, 0.07, CZ - 0.02); rib.translate(sx * 0.045, -0.03, 0.03 + (CZ - 0.02) / 2); ironParts.push(rib); }
  const ironMesh = new THREE.Mesh(mergeGeo(ironParts), iron); ironMesh.castShadow = true; ironMesh.receiveShadow = true; group.add(ironMesh);
  // clamp bolts through the flange, with nuts on both sides
  const boltParts = [];
  for (const [bx, by] of [[-0.062, 0.045], [0.062, 0.045], [-0.062, -0.045], [0.062, -0.045]]) {
    const rod = new THREE.CylinderGeometry(0.0065, 0.0065, 0.11, 10); rod.rotateX(Math.PI / 2); rod.translate(bx, by, -0.005); boltParts.push(rod);
    for (const z of [0.041, -0.05]) { const n = hexNut(0.012, 0.012); n.rotateX(Math.PI / 2); n.translate(bx, by, z); boltParts.push(n); const w = new THREE.CylinderGeometry(0.015, 0.015, 0.003, 16); w.rotateX(Math.PI / 2); w.translate(bx, by, z + (z > 0 ? -0.007 : 0.007)); boltParts.push(w); }
  }
  const boltMesh = new THREE.Mesh(mergeGeo(boltParts), steel); boltMesh.castShadow = true; group.add(boltMesh);

  // ---------------------------------------------------------------- the brass body
  const B = [];
  const shell = new THREE.CylinderGeometry(R, R, L, 48, 6, true); along(shell); shell.translate(0, 0, CZ); B.push(shell);
  const inner = new THREE.CylinderGeometry(R - 0.004, R - 0.004, L, 48, 1, true); along(inner); inner.translate(0, 0, CZ);
  const ip = inner.attributes.normal; for (let i = 0; i < ip.count; i++) ip.setXYZ(i, -ip.getX(i), -ip.getY(i), -ip.getZ(i)); B.push(inner);
  for (const sx of [-1, 1]) {
    const fl = new THREE.CylinderGeometry(R + 0.014, R + 0.014, 0.012, 48); along(fl); fl.translate(sx * (L / 2 - 0.006), 0, CZ); B.push(fl);
    const ring = new THREE.TorusGeometry(R + 0.002, 0.003, 8, 48); ring.rotateY(Math.PI / 2); ring.translate(sx * (L / 2 - 0.028), 0, CZ); B.push(ring);
    const capG = new THREE.SphereGeometry(R + 0.004, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.32); capG.rotateZ(-sx * Math.PI / 2); capG.scale(0.55, 1, 1); capG.translate(sx * (L / 2 - 0.004), 0, CZ); B.push(capG);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2; const hb = hexNut(0.0055, 0.006); along(hb); hb.translate(sx * (L / 2 + 0.003), Math.cos(a) * (R + 0.008), CZ + Math.sin(a) * (R + 0.008)); B.push(hb); }
  }
  // bosses for the steam line, the gauge and the exhaust
  const boss1 = new THREE.CylinderGeometry(0.013, 0.015, 0.02, 16); boss1.translate(-0.03, R + 0.006, CZ); B.push(boss1);
  const boss2 = new THREE.CylinderGeometry(0.01, 0.012, 0.016, 16); boss2.translate(0.035, R + 0.004, CZ); B.push(boss2);
  const boss3 = new THREE.CylinderGeometry(0.011, 0.013, 0.02, 16); boss3.translate(0.0, -R - 0.006, CZ); B.push(boss3);
  // the guide rods' end bracket (+x)
  const brk = new THREE.BoxGeometry(0.01, 0.09, 0.03); brk.translate(L / 2 + 0.09, 0, CZ); B.push(brk);
  const brassMesh = new THREE.Mesh(mergeGeo(B), brass); brassMesh.castShadow = true; brassMesh.receiveShadow = true; group.add(brassMesh);
  // guide rods
  const G = [];
  for (const sy of [-1, 1]) { const g = new THREE.CylinderGeometry(0.004, 0.004, 0.1, 10); along(g); g.translate(L / 2 + 0.04, sy * 0.035, CZ); G.push(g); }
  const guide = new THREE.Mesh(mergeGeo(G), steel); guide.castShadow = true; group.add(guide);
  // the piston rod and the heavy weight (moved each frame)
  const mover = new THREE.Group(); group.add(mover);
  const rod = new THREE.Mesh(along(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 12)).translate(0.0, 0, 0), steel); mover.add(rod);
  const weight = new THREE.Mesh(mergeGeo([along(new THREE.CylinderGeometry(0.033, 0.033, 0.03, 32)), along(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 32)).translate(0.012, 0, 0), along(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 32)).translate(-0.012, 0, 0)]), steel);
  weight.castShadow = true; mover.add(weight);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.08, 0.016), steel); mover.add(slide);
  // inside: the piston and the two steam chambers (seen in the cutaway)
  const piston = new THREE.Mesh(mergeGeo([along(new THREE.CylinderGeometry(R - 0.005, R - 0.005, 0.022, 32)), along(new THREE.TorusGeometry(R - 0.005, 0.0015, 6, 32).rotateX(Math.PI / 2)).translate(0, 0, 0)]), steel);
  group.add(piston);
  const steamMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uT: U.uT },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uA, uT; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
      void main(){ float n = 0.6 + 0.4 * sin(vP.x * 160. + uT * 30.) * sin(vP.y * 140. - uT * 21.);
        gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * uA * n * 1.6, uA * 0.55 * n); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const chambers = [0, 1].map(() => { const m = new THREE.Mesh(along(new THREE.CylinderGeometry(R - 0.006, R - 0.006, 1, 32, 1, false)), steamMat.clone()); m.material.uniforms.uT = U.uT; group.add(m); return m; });

  // ---------------------------------------------------------------- the steam line, the valve, the gauge, the oil cup
  const pipe = [];
  const p1 = new THREE.CylinderGeometry(0.011, 0.011, 0.05, 14); p1.translate(-0.03, R + 0.04, CZ); pipe.push(p1);
  const elbow = new THREE.TorusGeometry(0.03, 0.011, 10, 20, Math.PI / 2); elbow.rotateY(Math.PI / 2); elbow.rotateX(Math.PI); elbow.translate(-0.03, R + 0.065, CZ + 0.03); pipe.push(elbow);
  void elbow;
  const p2 = new THREE.CylinderGeometry(0.011, 0.011, 3.0, 14); p2.translate(-0.03, R + 0.075 + 1.5, CZ + 0.03); pipe.push(p2);
  const pipeMesh = new THREE.Mesh(mergeGeo([p1, p2]), copper); pipeMesh.castShadow = true; group.add(pipeMesh);
  const elbowMesh = new THREE.Mesh(mergeGeo([new THREE.SphereGeometry(0.015, 14, 10).translate(-0.03, R + 0.075, CZ + 0.0), new THREE.CylinderGeometry(0.011, 0.011, 0.04, 12).rotateX(Math.PI / 2).translate(-0.03, R + 0.075, CZ + 0.02), new THREE.SphereGeometry(0.015, 14, 10).translate(-0.03, R + 0.075, CZ + 0.03)]), copper);
  group.add(elbowMesh);
  // valve body and the red handwheel (it turns when Tesla opens the steam)
  const vb = new THREE.Mesh(mergeGeo([new THREE.SphereGeometry(0.016, 16, 12).translate(-0.03, R + 0.15, CZ + 0.03), new THREE.CylinderGeometry(0.005, 0.005, 0.04, 10).rotateX(Math.PI / 2).translate(-0.03, R + 0.15, CZ + 0.05)]), brass);
  group.add(vb);
  const wheel = new THREE.Group(); wheel.position.set(-0.03, R + 0.15, CZ + 0.072); group.add(wheel);
  const wParts = [new THREE.TorusGeometry(0.028, 0.0045, 10, 32)];
  for (let k = 0; k < 5; k++) { const s = new THREE.CylinderGeometry(0.0025, 0.0025, 0.056, 6); s.rotateZ(k / 5 * Math.PI); wParts.push(s); }
  wParts.push(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 12).rotateX(Math.PI / 2));
  const wheelMesh = new THREE.Mesh(mergeGeo(wParts), red); wheelMesh.castShadow = true; wheel.add(wheelMesh);
  // the pressure gauge
  const gaugeTex = canvasTex(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(128, 118, 10, 128, 128, 128); g.addColorStop(0, '#F6EEDA'); g.addColorStop(1, '#D9CBA8');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#2A2018'; c.lineWidth = 3;
    for (let k = 0; k <= 40; k++) { const a = (-225 + k * 270 / 40) * Math.PI / 180; const r0 = k % 5 ? 98 : 88; c.beginPath(); c.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); c.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); c.stroke(); }
    c.fillStyle = '#2A2018'; c.font = 'bold 22px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let k = 0; k <= 8; k++) { const a = (-225 + k * 270 / 8) * Math.PI / 180; c.fillText(String(k * 10), 128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); }
    c.fillStyle = '#A0281C'; c.beginPath(); c.arc(128, 128, 110, (-225 + 230) * Math.PI / 180, 45 * Math.PI / 180); c.lineTo(128, 128); c.fill();
    c.fillStyle = '#F2EAD6'; c.beginPath(); c.arc(128, 128, 98, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2A2018'; c.font = 'italic 18px Georgia'; c.fillText('LBS', 128, 175);
    for (let k = 0; k <= 8; k++) { const a = (-225 + k * 270 / 8) * Math.PI / 180; c.font = 'bold 22px Georgia'; c.fillText(String(k * 10), 128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72); }
    c.strokeStyle = '#2A2018'; c.lineWidth = 3;
    for (let k = 0; k <= 40; k++) { const a = (-225 + k * 270 / 40) * Math.PI / 180; const r0 = k % 5 ? 88 : 80; c.beginPath(); c.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); c.lineTo(128 + Math.cos(a) * 97, 128 + Math.sin(a) * 97); c.stroke(); }
  });
  const gauge = new THREE.Group(); gauge.position.set(0.035, R + 0.05, CZ); group.add(gauge);
  gauge.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.035, 8).translate(0, -0.02, 0), brass));
  const gcase = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 32).rotateX(Math.PI / 2), brass); gcase.castShadow = true; gauge.add(gcase);
  const gface = new THREE.Mesh(new THREE.CircleGeometry(0.0225, 32), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.5 })); gface.position.z = 0.0072; gauge.add(gface);
  const gglass = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 8, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2).scale(1, 1, 0.3), glass); gglass.position.z = 0.0065; gauge.add(gglass);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.019, 0.0008).translate(0, 0.008, 0), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4 })); needle.position.z = 0.008; gauge.add(needle);
  // the oil cup
  const cup = new THREE.Group(); cup.position.set(-0.062, R + 0.006, CZ); group.add(cup);
  cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.012, 14).translate(0, 0.006, 0), brass));
  cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 18, 1, true).translate(0, 0.027, 0), glass));
  const oilM = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.018, 18).translate(0, 0.021, 0), oil); cup.add(oilM);
  cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.005, 18).translate(0, 0.044, 0), brass));
  // the maker's plate
  const plateTex = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#B8904A'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#5A3E18'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#4A3010'; c.font = 'bold 44px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N. TESLA', w / 2, 46); c.font = 'bold 30px Georgia'; c.fillText('PATENTED FEB. 6, 1894', w / 2, 92);
    for (const x of [26, w - 26]) { c.fillStyle = '#6A4A1A'; c.beginPath(); c.arc(x, h / 2, 9, 0, 7); c.fill(); }
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.0175), new THREE.MeshPhysicalMaterial({ map: plateTex, metalness: 0.8, roughness: 0.38, clearcoat: 0.3 }));
  plate.position.set(-0.02, -0.006, CZ + R + 0.0012); group.add(plate);
  const plateR = 0.7; void plateR;
  // the exhaust stub (steam puffs leave from here)
  const exhaust = new THREE.Vector3(0.0, -R - 0.02, CZ);

  // ---------------------------------------------------------------- steam puffs (instanced billboards on a clock)
  const NP = 90;
  const puffGeo = new THREE.InstancedBufferGeometry(); puffGeo.copy(new THREE.PlaneGeometry(1, 1)); puffGeo.instanceCount = NP;
  const pr = mulberry(5), aP = new Float32Array(NP * 4);
  for (let i = 0; i < NP; i++) { aP[i * 4] = pr(); aP[i * 4 + 1] = pr(); aP[i * 4 + 2] = pr(); aP[i * 4 + 3] = i / NP; }
  puffGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  const puffMat = new THREE.ShaderMaterial({
    uniforms: { uPh: { value: 0 }, uAmt: { value: 1 }, uOrigin: { value: exhaust.clone() }, uLight: { value: new THREE.Color('#FFE2B8') } },
    vertexShader: `attribute vec4 aP; uniform float uPh, uAmt; uniform vec3 uOrigin; varying float vA; varying vec2 vUv;
      void main(){ vUv = uv;
        float life = fract(uPh * 0.5 + aP.w);                           // two strokes per puff cycle
        vec3 dir = normalize(vec3((aP.x - 0.5) * 1.6, -1.0 - aP.y * 0.4, 0.1 + aP.z * 0.35));
        vec3 c = uOrigin + dir * (0.015 + life * 0.16) + vec3(0., life * life * 0.2, 0.);
        vec4 mv = modelViewMatrix * vec4(c, 1.);
        float s = 0.012 + life * 0.075;
        mv.xy += position.xy * s;
        vA = smoothstep(0.0, 0.08, life) * (1. - life) * uAmt;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uLight; varying float vA; varying vec2 vUv;
      void main(){ vec2 p = vUv - .5; float r = length(p); float a = smoothstep(.5, .0, r); a *= a * vA;
        gl_FragColor = vec4(uLight * 0.9, a * 0.45); }`,
    transparent: true, depthWrite: false,
  });
  const puffs = new THREE.Mesh(puffGeo, puffMat); puffs.frustumCulled = false; group.add(puffs);

  const parts = [ironMesh, boltMesh, brassMesh, guide, rod, weight, slide, piston, pipeMesh, elbowMesh, vb, wheelMesh, gcase, gface, needle, plate, cup];
  /** o: { phase (strokes, continuous), cut 0..1, steam 0..1, wheel (rad), gauge 0..1, hide } */
  function set(o) {
    const ph = o.phase ?? 0;
    const s = Math.sin(ph * Math.PI * 2);
    const x = s * 0.018;                                  // the stroke
    rod.position.set(L / 2 + 0.01 + x, 0, CZ);
    weight.position.set(L / 2 + 0.075 + x, 0, CZ);
    slide.position.set(L / 2 + 0.05 + x, 0, CZ);
    piston.position.set(x * 1.0 - 0.01, 0, CZ);
    // chambers: steam pushes in on one side, then the other
    const xl = -L / 2 + 0.012, xr = L / 2 - 0.012, pl = piston.position.x - 0.011, prr = piston.position.x + 0.011;
    chambers[0].scale.set(1, Math.max(0.001, pl - xl), 1); chambers[0].position.set((xl + pl) / 2, 0, CZ);
    chambers[1].scale.set(1, Math.max(0.001, xr - prr), 1); chambers[1].position.set((prr + xr) / 2, 0, CZ);
    const c = o.cut ?? 0;
    chambers[0].material.uniforms.uA.value = c * (0.25 + 0.75 * Math.max(0, Math.cos(ph * Math.PI * 2)));
    chambers[1].material.uniforms.uA.value = c * (0.25 + 0.75 * Math.max(0, -Math.cos(ph * Math.PI * 2)));
    chambers.forEach((m) => (m.visible = c > 0.01));
    piston.visible = c > 0.01;
    U.uCut.value = c;
    U.uT.value = o.t ?? 0;
    wheel.rotation.z = o.wheel ?? 0;
    needle.rotation.z = 2.35 - (o.gauge ?? 0.5) * 4.7 * 0.62 + 0.03 * Math.sin(ph * 12.6);
    puffMat.uniforms.uPh.value = ph; puffMat.uniforms.uAmt.value = o.steam ?? 1;
    puffs.visible = (o.steam ?? 1) > 0.01;
    const br = !!o.broken;
    for (const m of [rod, weight, slide, needle, gface, gcase, gglass, wheelMesh, oilM]) m.visible = !br;
    brassMesh.rotation.set(br ? 0.18 : 0, br ? -0.25 : 0, br ? -0.32 : 0); brassMesh.position.set(br ? 0.01 : 0, br ? -0.02 : 0, br ? 0.03 : 0);
    guide.visible = !br; plate.rotation.z = br ? -0.3 : 0;
    group.visible = !o.hide;
  }
  set({});
  return { group, set, U, parts, exhaust, CZ, L, R };
}
