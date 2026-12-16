// scenes/3d/lib/inside.js -- inside the tun: big round cells (a soft membrane, a nucleus, granules) in a warm amber
// haze, the last water molecules leaving, floppy protein strands that wriggle and then set, still and glossy, into a
// glass that coats everything (a wave of glass sweeps through, sparkles, every cell gets a clear glassy shell), and a
// slow pulse of life that fades to almost nothing.
// Units: arbitrary (cells 0.5-1.2 across); the camera drifts through a volume about 12 across.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export function buildInside({ seed = 9 } = {}) {
  const rnd = mulberry(seed);
  const group = new THREE.Group();
  const U = { uT: { value: 0 }, uGlass: { value: 0 }, uLife: { value: 1 }, uPulse: { value: 0 }, uFront: { value: -20 }, uPhase: { value: 0 }, uWater: { value: 1 } };

  // ---- cells
  const NCELL = 70;
  const cells = [];
  for (let i = 0; i < NCELL; i++) {
    let p, ok = false, tries = 0, r = 0;
    while (!ok && tries++ < 200) {
      r = 0.45 + rnd() * 0.75;
      p = new THREE.Vector3((rnd() - 0.5) * 9, (rnd() - 0.5) * 9, -rnd() * 26 + 4);
      ok = Math.abs(p.x) > 0.9 || Math.abs(p.y) > 0.9 || p.z < -24;          // keep a tunnel open for the camera
      for (const c of cells) if (c.p.distanceTo(p) < (c.r + r) * 1.05) ok = false;
    }
    cells.push({ p, r, s: rnd() });
  }
  const cellMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aCell; varying vec3 vN, vV, vO; varying vec4 vC; uniform float uPhase, uLife;
      void main(){ vC = aCell; vO = position;
        float wob = 1. + 0.03 * sin(uPhase * 2.3 + aCell.w * 20. + position.y * 3.) * uLife;
        vec4 w = instanceMatrix * vec4(position * wob, 1.);
        vec4 mv = modelViewMatrix * w; vV = -mv.xyz; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${NOISE} uniform float uGlass, uLife, uPulse, uPhase; varying vec3 vN, vV, vO; varying vec4 vC;
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float ndv = abs(dot(n, v)), rim = pow(max(1. - ndv, 0.), 2.2);
        float gran = smoothstep(0.55, 0.85, vnoise3(vO * 7. + vC.w * 30. + vec3(0., uPhase * 0.1, 0.)));
        float nuc = smoothstep(0.55, 0.25, length(vO.xy * 0.9 + vec2(0.15, -0.1) * (vC.w - 0.5)) ) * ndv;
        vec3 warm = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.75, 0.4), vC.w);
        float life = uLife * (0.75 + 0.5 * uPulse);
        vec3 c = warm * (0.08 + 0.35 * ndv) * life + warm * rim * (0.9 + 0.6 * uPulse) * (0.25 + 0.75 * uLife);
        c += vec3(0.6, 0.25, 0.1) * gran * ndv * 0.5 * life;
        c = mix(c, vec3(0.35, 0.12, 0.08) * life, nuc * 0.7);
        float a = clamp(0.2 + rim * 0.8 + gran * 0.2 + nuc * 0.5, 0., 1.);
        gl_FragColor = vec4(c, a);
      }`,
  });
  const cellGeo = new THREE.SphereGeometry(1, 48, 32);
  const cellMesh = new THREE.InstancedMesh(cellGeo, cellMat, NCELL);
  const cv = new Float32Array(NCELL * 4);
  const M = new THREE.Matrix4();
  cells.forEach((c, i) => { M.makeScale(c.r, c.r * (0.9 + 0.2 * c.s), c.r); M.setPosition(c.p); cellMesh.setMatrixAt(i, M); cv.set([c.r, 0, 0, c.s], i * 4); });
  cellGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cv, 4));
  cellMesh.frustumCulled = false;
  group.add(cellMesh);

  // ---- glass shells: clear, glossy coats that grow round every cell as the wave of glass passes
  const shellMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#E8F7FF'), roughness: 0.03, metalness: 0, transparent: true, opacity: 0.0,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, depthWrite: false });
  shellMat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlass = U.uGlass; sh.uniforms.uFront = U.uFront;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = (modelMatrix * instanceMatrix * vec4(position, 1.)).z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlass, uFront; varying float vZ;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float on = (1. - smoothstep(uFront - 0.4, uFront + 0.8, -vZ)) * uGlass;
          float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition))); float rim = pow(max(1. - ndv, 0.), 3.);
          totalEmissiveRadiance += vec3(0.55, 0.85, 1.0) * rim * 1.4 * on;
          diffuseColor.a = (0.08 + rim * 0.55) * on; }`);
  };
  const shells = new THREE.InstancedMesh(cellGeo, shellMat, NCELL);
  cells.forEach((c, i) => { M.makeScale(c.r * 1.16, c.r * 1.16 * (0.9 + 0.2 * c.s), c.r * 1.16); M.setPosition(c.p); shells.setMatrixAt(i, M); });
  shells.frustumCulled = false; shells.renderOrder = 3;
  group.add(shells);

  // ---- protein strands: floppy chains that wriggle (uPhase advances) and stop when the glass sets
  const NS = 90, SEG = 48;
  const sPos = [], sIdx = [], sAttr = [];
  let base = 0;
  for (let i = 0; i < NS; i++) {
    const c = new THREE.Vector3((rnd() - 0.5) * 8, (rnd() - 0.5) * 8, -rnd() * 24 + 3);
    if (Math.abs(c.x) < 0.7 && Math.abs(c.y) < 0.7) c.x += 1.4;
    const pts = [];
    let d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), p = c.clone();
    for (let k = 0; k <= 8; k++) { pts.push(p.clone()); d.add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.9)).normalize(); p.addScaledVector(d, 0.35); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tg = new THREE.TubeGeometry(curve, SEG, 0.028 + rnd() * 0.02, 6, false);
    const tp = tg.attributes.position, nTp = tp.count;
    for (let k = 0; k < nTp; k++) { sPos.push(tp.getX(k), tp.getY(k), tp.getZ(k)); sAttr.push(Math.floor(k / 7) / SEG, i * 0.137 % 1); }
    for (let k = 0; k < tg.index.count; k++) sIdx.push(tg.index.array[k] + base);
    base += nTp;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  sg.setAttribute('aS', new THREE.Float32BufferAttribute(sAttr, 2));
  sg.setIndex(sIdx);
  sg.computeVertexNormals();
  const strandMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${NOISE} attribute vec2 aS; uniform float uPhase; varying vec3 vN, vV; varying float vS; varying float vZ;
      void main(){
        vec3 p = position;
        float ph = uPhase;
        p += vec3(sin(aS.x * 9. + ph * 3.1 + aS.y * 40.), sin(aS.x * 7. + ph * 2.7 + aS.y * 23.), sin(aS.x * 8. + ph * 2.3 + aS.y * 61.)) * 0.08;
        vS = aS.y; vec4 w = modelMatrix * vec4(p, 1.); vZ = w.z;
        vec4 mv = viewMatrix * w; vV = -mv.xyz; vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGlass, uFront, uLife; varying vec3 vN, vV; varying float vS, vZ;
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float ndv = abs(dot(n, v));
        float on = (1. - smoothstep(uFront - 0.4, uFront + 0.8, -vZ)) * uGlass;
        vec3 soft = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.7, 0.3), vS) * (0.25 + 0.6 * ndv) * (0.4 + 0.6 * uLife);
        vec3 glassy = vec3(0.6, 0.9, 1.0) * (0.15 + 0.3 * ndv) + vec3(1.0) * pow(ndv, 40.) * 2.5 + vec3(0.5, 0.85, 1.0) * pow(max(1. - ndv, 0.), 3.) * 1.2;
        gl_FragColor = vec4(mix(soft, glassy, on), 1.);
      }`,
  });
  const strands = new THREE.Mesh(sg, strandMat); strands.frustumCulled = false;
  group.add(strands);

  // ---- water molecules leaving (cyan specks streaming out of the frame)
  const NW = 700, wp = new Float32Array(NW * 3), ws = new Float32Array(NW * 2);
  for (let i = 0; i < NW; i++) { wp.set([(rnd() - 0.5) * 10, (rnd() - 0.5) * 10, -rnd() * 26 + 4], i * 3); ws.set([rnd(), rnd()], i * 2); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aW', new THREE.BufferAttribute(ws, 2));
  const water = new THREE.Points(wg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aW; uniform float uT, uWater; varying float vA;
      void main(){ vec3 p = position; vec3 dir = normalize(vec3(p.xy + 0.001, 0.4));
        float gone = clamp((1. - uWater) * 1.6 - aW.x * 0.6, 0., 1.);
        p += dir * gone * 9. + vec3(sin(uT * 2. + aW.y * 30.), cos(uT * 1.7 + aW.x * 20.), 0.) * 0.05;
        vA = (1. - gone) * (0.4 + 0.6 * aW.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = mv.z < -0.3 ? min((4. + 6. * aW.y) * (6. / -mv.z), 40.) : 0.; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(0.35, 0.8, 1.0) * vA * (1. - d) * 1.6, 1.); }',
  }));
  water.frustumCulled = false;
  group.add(water);

  // ---- sparkles where the glass has formed (tiny glints)
  const NG = 900, gp = new Float32Array(NG * 3), gs = new Float32Array(NG);
  for (let i = 0; i < NG; i++) { gp.set([(rnd() - 0.5) * 9, (rnd() - 0.5) * 9, -rnd() * 26 + 4], i * 3); gs[i] = rnd(); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gg.setAttribute('aG', new THREE.BufferAttribute(gs, 1));
  const glints = new THREE.Points(gg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aG; uniform float uT, uGlass, uFront; varying float vA;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.);
        float on = (1. - smoothstep(uFront - 0.3, uFront + 0.5, -w.z)) * uGlass;
        float tw = pow(max(0.5 + 0.5 * sin(uT * (3. + aG * 5.) + aG * 60.), 0.), 8.);
        float fresh = exp(-abs(-w.z - uFront) * 1.2);
        vA = on * (tw * 0.8 + fresh * 1.5) * (0.3 + aG);
        vec4 mv = viewMatrix * w; gl_PointSize = mv.z < -0.3 ? min((3. + 9. * aG) * (5. / -mv.z), 40.) : 0.; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = abs(q.x) * abs(q.y) * 60. + dot(q, q) * 3.; if (d > 1.) discard; gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * vA * (1. - d) * 2., 1.); }',
  }));
  glints.frustumCulled = false;
  group.add(glints);

  // ---- the haze behind (warm, fading as life slows)
  const haze = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float uLife, uGlass; varying vec3 vD;
      void main(){ float f = fbm(vD.xy * 3. + vD.z);
        vec3 warm = vec3(0.22, 0.07, 0.025) * (0.5 + f) * (0.25 + 0.75 * uLife);
        vec3 cool = vec3(0.02, 0.06, 0.1) * (0.5 + f);
        gl_FragColor = vec4(mix(warm, cool, uGlass * 0.6), 1.); }`,
  }));
  haze.renderOrder = -5;
  group.add(haze);

  return { group, U, cells };
}
