// scenes/3d/lib/chamber.js -- the test chamber: a steel vessel with the dried tun on a glass stage, and four ordeals,
// each with its own light: a ring of heating coils glowing through red to white with heat shimmer rising (boiling heat),
// frost crystals and a cold mist in blue light (almost absolute zero), a massive piston coming down with the walls
// groaning (pressure), and streaks of radiation from an emitter with a green-violet glow (radiation).
// Units: the tun is about 0.6 long; the stage is at y = GROUND.
import * as THREE from 'three';
import { NOISE, patch, mulberry } from './common.js';
import { GROUND } from './bear.js';

export function buildChamber() {
  const rnd = mulberry(23);
  const g = new THREE.Group();
  const U = { uT: { value: 0 }, uHeat: { value: 0 }, uCold: { value: 0 }, uRad: { value: 0 }, uPress: { value: 0 } };
  // the vessel: brushed steel wall panels with rivets, seen from inside
  const steel = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#8A9099'), metalness: 0.9, roughness: 0.38, side: THREE.BackSide }), {
    uniforms: U,
    vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' },
    fHead: 'varying vec3 vO; uniform float uHeat, uCold, uRad;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float a = atan(vO.z, vO.x) * 8. / 3.14159; float y = vO.y * 1.2;
          vec2 pnl = vec2(a, y); vec2 f = fract(pnl), id = floor(pnl);
          float seam = 1. - smoothstep(0.0, 0.03, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
          vec2 rv = abs(f - vec2(0.5)); float rivet = 1. - smoothstep(0.02, 0.035, length(vec2(rv.x - 0.44, mod(f.y, 0.2) - 0.1)));
          float brush = vnoise(vec2(a * 3., y * 160.)) * 0.15 + vnoise(id * 7.) * 0.15;
          diffuseColor.rgb *= (0.75 + brush) * (1. - seam * 0.6) + rivet * 0.3; }`,
    },
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 9, 96, 8, true), steel); wall.position.y = 2.5; g.add(wall);
  const floorM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#3A3F46'), metalness: 0.8, roughness: 0.45 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 64), floorM); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; g.add(floor);
  // the stage: a turned steel pedestal with a glass slide on top
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 1.32, 64), new THREE.MeshStandardMaterial({ color: '#9AA1AA', metalness: 1, roughness: 0.25 }));
  ped.position.y = GROUND - 0.67; g.add(ped);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.8), new THREE.MeshPhysicalMaterial({ color: '#CFE8F0', roughness: 0.05, transparent: true, opacity: 0.4, clearcoat: 1 }));
  slide.position.y = GROUND - 0.015; g.add(slide);
  // heating coils: a helix ring round the stage
  const pts = []; for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI * 2 * 1, r = 1.35 + 0.08 * Math.sin(i / 400 * Math.PI * 2 * 22); pts.push(new THREE.Vector3(Math.cos(a) * r, GROUND - 0.12 + 0.08 * Math.cos(i / 400 * Math.PI * 2 * 22), Math.sin(a) * r)); }
  const coilMat = patch(new THREE.MeshStandardMaterial({ color: '#4A3A34', metalness: 0.6, roughness: 0.5 }), {
    uniforms: U, fHead: 'uniform float uHeat;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      totalEmissiveRadiance += mix(vec3(1.0, 0.12, 0.02), vec3(1.0, 0.7, 0.35), uHeat * uHeat) * uHeat * uHeat * 14.;` },
  });
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 600, 0.035, 8, true), coilMat); g.add(coil);
  // heat shimmer: rising soft streaks
  const NH = 260, hp = new Float32Array(NH * 3), hs = new Float32Array(NH);
  for (let i = 0; i < NH; i++) { const a = rnd() * 6.283, r = rnd() * 1.6; hp.set([Math.cos(a) * r, rnd(), Math.sin(a) * r], i * 3); hs[i] = rnd(); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('aS', new THREE.BufferAttribute(hs, 1));
  const shimmer = new THREE.Points(hg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform float uT, uHeat; varying float vA;
      void main(){ float k = fract(position.y + uT * (0.35 + 0.4 * aS));
        vec3 p = vec3(position.x + sin(uT * 3. + aS * 20.) * 0.06, ${GROUND.toFixed(3)} + k * 2.6, position.z);
        vA = uHeat * sin(k * 3.14159) * (0.3 + aS);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (14. + 30. * aS) * (3. / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(1.0, 0.45, 0.15) * vA * (1. - d) * (1. - d) * 0.35, 1.); }',
  }));
  shimmer.frustumCulled = false; g.add(shimmer);
  // cold: frost crystals on the slide and the tun, and a rolling mist
  const NC = 700;
  const cg = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1); cg.translate(0, 0.5, 0);
  const crystals = new THREE.InstancedMesh(cg, new THREE.MeshPhysicalMaterial({ color: '#DDF2FF', roughness: 0.06, clearcoat: 1, emissive: new THREE.Color('#6FB8F0'), emissiveIntensity: 0.35, envMapIntensity: 2 }), NC);
  const cry = [];
  for (let i = 0; i < NC; i++) {
    const onTun = i < 260;
    let pos, nrm;
    if (onTun) { const u = rnd() * 2 - 1, a = rnd() * Math.PI; nrm = new THREE.Vector3(u * 0.9, Math.sin(a), Math.cos(a)).normalize(); pos = new THREE.Vector3(nrm.x * 0.28, GROUND + 0.13 + nrm.y * 0.12, nrm.z * 0.19); }
    else { const a = rnd() * 6.283, r = 0.3 + Math.pow(rnd(), 0.8) * 0.75; pos = new THREE.Vector3(Math.cos(a) * r * 1.6, GROUND, Math.sin(a) * r * 0.8); nrm = new THREE.Vector3((rnd() - 0.5) * 1.4, 1, (rnd() - 0.5) * 1.4).normalize(); }
    const needle = rnd() < 0.75;
    cry.push({ pos, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm), len: needle ? 0.02 + rnd() * 0.07 : 0.006 + rnd() * 0.01, wid: needle ? 0.004 + rnd() * 0.004 : 0.02 + rnd() * 0.03, th: rnd() });
  }
  const cM = new THREE.Matrix4(), cS = new THREE.Vector3();
  function setFrost(f) {
    crystals.visible = f > 0.01;
    for (let i = 0; i < NC; i++) { const c = cry[i], k = Math.max(0, Math.min(1, (f - c.th * 0.4) / 0.6)); cS.set(c.wid * k, c.len * k, c.wid * k); cM.compose(c.pos, c.q, cS); crystals.setMatrixAt(i, cM); }
    crystals.instanceMatrix.needsUpdate = true;
  }
  g.add(crystals);
  const NM = 160, mp = new Float32Array(NM * 3), ms = new Float32Array(NM);
  for (let i = 0; i < NM; i++) { const a = rnd() * 6.283, r = 0.4 + rnd() * 2.2; mp.set([Math.cos(a) * r, GROUND + rnd() * 0.5, Math.sin(a) * r], i * 3); ms[i] = rnd(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aS', new THREE.BufferAttribute(ms, 1));
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform float uT, uCold; varying float vA;
      void main(){ vec3 p = position; float a = uT * (0.15 + 0.2 * aS) + aS * 6.; p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
        vA = uCold * (0.3 + 0.7 * aS);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (60. + 120. * aS) * (3. / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(0.55, 0.78, 1.0) * vA * (1. - d) * (1. - d) * 0.12, 1.); }',
  }));
  mist.frustumCulled = false; g.add(mist);
  // pressure: a massive piston above the stage
  const piston = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 6, 48), new THREE.MeshStandardMaterial({ color: '#B7BEC7', metalness: 1, roughness: 0.18 }));
  rod.position.y = 3.6; piston.add(rod);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.45, 64), new THREE.MeshStandardMaterial({ color: '#7D848D', metalness: 1, roughness: 0.3 }));
  head.position.y = 0.32; piston.add(head);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), new THREE.MeshStandardMaterial({ color: '#5A6068', metalness: 1, roughness: 0.4 })); b.position.set(Math.cos(a) * 0.9, 0.57, Math.sin(a) * 0.9); piston.add(b); }
  piston.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(piston);
  // radiation: an emitter in the wall and streaks flying at the stage
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.6, 32), patch(new THREE.MeshStandardMaterial({ color: '#2A2F35', metalness: 0.8, roughness: 0.4 }), {
    uniforms: U, fHead: 'uniform float uRad;',
    frag: { '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.55, 1.0, 0.3) * uRad * 6.;' },
  }));
  emitter.position.set(-3.2, 1.6, -3.3); emitter.lookAt(0, GROUND + 0.1, 0); emitter.rotateX(Math.PI / 2); g.add(emitter);
  const NR = 260, rp = new Float32Array(NR * 2 * 3), rs = new Float32Array(NR * 2 * 3);
  for (let i = 0; i < NR; i++) {
    const x = (rnd() - 0.5) * 0.9, y = (rnd() - 0.5) * 0.9, z = rnd(), sp = rnd(), c = rnd();
    for (let e = 0; e < 2; e++) { rp.set([x, y, z], (i * 2 + e) * 3); rs.set([sp, c, e], (i * 2 + e) * 3); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('aS', new THREE.BufferAttribute(rs, 3));
  const src = emitter.position.clone(), dst = new THREE.Vector3(0, GROUND + 0.12, 0);
  const rays = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
    uniforms: { ...U, uSrc: { value: src }, uDst: { value: dst } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aS; uniform float uT, uRad; uniform vec3 uSrc, uDst; varying float vA; varying vec3 vC;
      void main(){ float k = fract(position.z + uT * (1.3 + aS.x * 1.2)) - aS.z * 0.07;
        vec3 dir = uDst - uSrc; vec3 side = normalize(cross(dir, vec3(0., 1., 0.))), up = normalize(cross(side, dir));
        vec3 p = uSrc + dir * k * 1.15 + (side * position.x + up * position.y) * (0.15 + k * 0.5);
        vA = uRad * (0.5 + aS.y) * smoothstep(0., 0.1, k) * (1. - smoothstep(0.9, 1.1, k)) * (1. - aS.z * 0.8);
        vC = mix(vec3(0.45, 1.0, 0.3), vec3(0.75, 0.45, 1.0), step(0.6, aS.y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * vA * 3., 1.); }',
  }));
  rays.frustumCulled = false; g.add(rays);
  g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.receiveShadow = true; });
  return { group: g, U, piston, setFrost, coil, emitter, slide };
}
