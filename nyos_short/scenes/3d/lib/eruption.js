// scenes/3d/lib/eruption.js -- the lake's eruption: a column of water and foam ~100 m high, spray falling back,
// and the gas billowing out of it (SHOWN as pale fog), rising, then sinking onto the lake.
//   update(age, cfg)  age = seconds since the burst (< 0: nothing yet)
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export function columnHeight(age) {
  if (age < 0) return 0;
  const up = 1 - Math.pow(1 - Math.min(age / 1.8, 1), 2.2);          // 0 -> 1 in 1.8 s
  const down = age < 3.2 ? 1 : Math.max(0, 1 - (age - 3.2) / 3.0);
  return 105 * up * down * down;
}

export function buildEruption({ scale = 1, nSpray = 2600, nGas = 220, seed = 3 } = {}) {
  const group = new THREE.Group();
  const U = {
    uAge: { value: -1 }, uTime: { value: 0 }, uH: { value: 0 }, uMoonDir: { value: new THREE.Vector3(0, 0.3, -1) },
    uLight: { value: new THREE.Color(0.6, 0.7, 1) }, uAmb: { value: new THREE.Color(0.05, 0.07, 0.12) },
    uGasCol: { value: new THREE.Color('#A9E4FF') }, uGasA: { value: 1 }, uScale: { value: scale }, uGlow: { value: 0.12 },
    uRed: { value: 0 },
  };
  // ---- the column: a lathe of foam, frayed at the top
  const prof = [];
  for (let i = 0; i <= 24; i++) { const y = i / 24; prof.push(new THREE.Vector2(0.17 + 0.12 * y + 0.18 * Math.pow(y, 4.) + 0.04 * Math.sin(y * 9.0) * y, y)); }
  prof.push(new THREE.Vector2(0.001, 1.02));
  const cg = new THREE.LatheGeometry(prof, 64);
  const colMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${NOISE}
      uniform float uH, uTime, uScale; varying vec3 vW; varying vec3 vN; varying float vY;
      void main(){
        vec3 p = position;
        float w = 1. + 0.35 * (vnoise3(vec3(p.x * 3., p.y * 6. - uTime * 3., p.z * 3.)) - 0.5) * 2.;
        p.xz *= w * 100. * uScale;
        p.y *= uH;
        vY = position.y;
        vec4 wp = modelMatrix * vec4(p, 1.);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `${NOISE}
      uniform float uH, uTime, uScale, uRed; uniform vec3 uMoonDir, uLight, uAmb; varying vec3 vW; varying vec3 vN; varying float vY;
      void main(){
        if (uH < 0.5) discard;
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vN);
        float streak = vnoise3(vec3(vW.x * 0.05 / uScale, vW.y * 0.012 / uScale - uTime * 1.6, vW.z * 0.05 / uScale));
        float fine = vnoise3(vW * 0.25 / uScale + vec3(0., -uTime * 4., 0.));
        float edge = pow(max(dot(N, V), 0.), 0.6);
        float a = edge * (0.55 + 0.45 * streak) * smoothstep(1.02, 0.7, vY + (fine - 0.5) * 0.3);
        a *= 0.7;
        float lit = 0.35 + 0.65 * max(dot(N, normalize(uMoonDir)), 0.);
        float fwd = pow(max(dot(-V, normalize(uMoonDir)), 0.), 4.);
        vec3 foam = mix(vec3(0.92, 0.96, 1.0), vec3(0.75, 0.55, 0.45), uRed * 0.6);
        vec3 col = foam * (uLight * (lit * 0.45 + fwd * 0.6) + uAmb * 2.0) * (0.8 + 0.4 * fine);
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const column = new THREE.Mesh(cg, colMat);
  column.frustumCulled = false; column.renderOrder = 7;
  group.add(column);
  // ---- spray: ballistic drops and foam blobs, drawn as soft streaks along their velocity
  const r = mulberry(seed);
  const quad = () => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  const sg = quad();
  const sa = new Float32Array(nSpray * 4), sb = new Float32Array(nSpray * 4);
  for (let i = 0; i < nSpray; i++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 22;
    const vUp = 14 + r() * 38, vOut = 1 + r() * 7 + rr * 0.12;
    sa.set([Math.cos(a) * rr, Math.sin(a) * rr, vUp, vOut], i * 4);
    sb.set([a, r() * 1.4, 0.6 + r() * 2.2, r()], i * 4);          // angle, launch delay, size, rnd
  }
  sg.setAttribute('aA', new THREE.InstancedBufferAttribute(sa, 4));
  sg.setAttribute('aB', new THREE.InstancedBufferAttribute(sb, 4));
  sg.instanceCount = nSpray;
  const sprayMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      uniform float uAge, uScale; attribute vec4 aA, aB; varying vec2 vUv; varying float vA;
      vec3 posAt(float t){
        float g = 13.0;
        vec2 dir = vec2(cos(aB.x), sin(aB.x));
        vec3 p = vec3(aA.x, 0., aA.y);
        p.xz += dir * aA.w * t;
        p.y = aA.z * t - 0.5 * g * t * t;
        return p;
      }
      void main(){
        float t = uAge - aB.y;
        vA = 0.;
        vec3 p = posAt(max(t, 0.)), p2 = posAt(max(t - 0.06, 0.));
        if (t <= 0. || p.y < -1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        p *= uScale; p2 *= uScale;
        vec4 wp = modelMatrix * vec4(p, 1.), wp2 = modelMatrix * vec4(p2, 1.);
        vec4 c1 = projectionMatrix * viewMatrix * wp, c2 = projectionMatrix * viewMatrix * wp2;
        vec2 s1 = c1.xy / c1.w, s2 = c2.xy / c2.w;
        vec2 d = s1 - s2; float L = length(d); vec2 dir = L > 1e-5 ? d / L : vec2(0., 1.);
        vec2 nrm = vec2(-dir.y, dir.x);
        float size = aB.z * uScale * 2.2 / c1.w;
        vec2 o = nrm * position.x * size + dir * (position.y * (size + L * 0.5));
        gl_Position = vec4((s1 + s2) * 0.5 + o, c1.z / c1.w, 1.) * c1.w;
        vUv = position.xy;
        vA = smoothstep(0., 0.3, t) * (1. - smoothstep(5., 7.5, t));
      }`,
    fragmentShader: `
      uniform vec3 uLight, uAmb; uniform float uRed; varying vec2 vUv; varying float vA;
      void main(){
        float a = smoothstep(1., 0.2, length(vUv)) * vA * 0.75;
        if (a < 0.003) discard;
        vec3 c = mix(vec3(0.9, 0.95, 1.0), vec3(0.8, 0.6, 0.5), uRed * 0.5) * (uLight * 0.8 + uAmb * 3.);
        gl_FragColor = vec4(c * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const spray = new THREE.Mesh(sg, sprayMat);
  spray.frustumCulled = false; spray.renderOrder = 8;
  group.add(spray);
  // ---- gas billows: rise with the column, swell, then sink and spread over the lake
  const gg = quad();
  const ga = new Float32Array(nGas * 4), gb = new Float32Array(nGas * 4);
  for (let i = 0; i < nGas; i++) {
    const a = r() * Math.PI * 2;
    ga.set([a, 30 + r() * 140, 40 + r() * 330, 26 + r() * 46], i * 4);     // angle, peak height, final radius, size
    gb.set([r() * 1.6, r(), r(), r()], i * 4);                             // delay, rnd...
  }
  gg.setAttribute('aA', new THREE.InstancedBufferAttribute(ga, 4));
  gg.setAttribute('aB', new THREE.InstancedBufferAttribute(gb, 4));
  gg.instanceCount = nGas;
  const gasMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      uniform float uAge, uScale, uTime; attribute vec4 aA, aB; varying vec2 vUv; varying float vA; varying vec3 vW; varying float vR;
      void main(){
        float t = uAge - 0.25 - aB.x;
        vA = 0.;
        if (t <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float rise = 1. - exp(-t * 1.3);
        float sink = smoothstep(2.0, 6.5, t);
        float y = aA.y * rise * (1. - sink * 0.82) + 6.;
        float rad = aA.z * (1. - exp(-t * 0.45)) * (0.3 + 0.7 * smoothstep(0.5, 5., t));
        vec3 c = vec3(cos(aA.x) * rad, y, sin(aA.x) * rad);
        float s = aA.w * (0.5 + 0.9 * (1. - exp(-t * 0.7))) * (1. + 0.4 * sink);
        c *= uScale; s *= uScale;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float rot = aB.y * 6.28 + uTime * (aB.z - 0.5) * 0.4;
        vec2 p = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * position.xy;
        vec4 wp = modelMatrix * vec4(c + (right * p.x + up * p.y) * s, 1.);
        vW = wp.xyz; vUv = position.xy; vR = aB.w;
        vA = smoothstep(0., 0.6, t) * (1. - 0.5 * smoothstep(5., 9., t));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `${NOISE}
      uniform vec3 uGasCol, uMoonDir, uLight, uAmb; uniform float uGasA, uTime, uGlow; varying vec2 vUv; varying float vA; varying vec3 vW; varying float vR;
      void main(){
        float rr = length(vUv);
        if (rr > 1. || vA < 0.003) discard;
        float n = fbm(vUv * 2.0 + vR * 17. + uTime * 0.12) * 0.7 + vnoise(vUv * 5.5 - uTime * 0.3) * 0.3;
        float a = smoothstep(1., 0.1, rr) * smoothstep(0.38, 0.78, n) * vA * 0.22 * uGasA;
        vec3 V = normalize(vW - cameraPosition);
        float fwd = pow(max(dot(V, normalize(uMoonDir)), 0.), 5.);
        vec3 col = uGasCol * (uAmb * 2.0 + uLight * (0.25 + 0.6 * fwd)) + uGasCol * uGlow * 0.6;
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const gas = new THREE.Mesh(gg, gasMat);
  gas.frustumCulled = false; gas.renderOrder = 6;
  group.add(gas);
  return {
    group, U, column, spray, gas,
    update(age, t) {
      U.uAge.value = age; U.uTime.value = t; U.uH.value = columnHeight(age);
      column.visible = U.uH.value > 0.5;
      spray.visible = age > 0 && age < 9;
      gas.visible = age > 0;
    },
  };
}

/** The degassing fountain: a steady jet of water and gas from the pipe (~45 m), with spray falling back. */
export function buildJet({ n = 1800, H = 45, seed = 12 } = {}) {
  const r = mulberry(seed);
  const U = { uTime: { value: 0 }, uOn: { value: 1 }, uLight: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.3, 0.35, 0.4) }, uH: { value: H } };
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([r() * 6.283, r(), 0.85 + r() * 0.3, r()], i * 4);   // angle, phase, speed factor, rnd
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      uniform float uTime, uH, uOn; attribute vec4 aA; varying vec2 vUv; varying float vA;
      vec3 posAt(float t){
        float g = 9.81; float v0 = sqrt(2. * g * uH) * aA.z;
        float out1 = 0.6 + aA.w * 2.2;
        return vec3(cos(aA.x) * out1 * t, v0 * t - 0.5 * g * t * t, sin(aA.x) * out1 * t);
      }
      void main(){
        float T = 2. * sqrt(2. * uH / 9.81) * 1.1;
        float t = mod(uTime + aA.y * T, T);
        vec3 p = posAt(t), p2 = posAt(max(t - 0.05, 0.));
        vA = 0.;
        if (p.y < 0. || uOn < 0.01) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec4 c1 = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.), c2 = projectionMatrix * viewMatrix * modelMatrix * vec4(p2, 1.);
        vec2 s1 = c1.xy / c1.w, s2 = c2.xy / c2.w, d = s1 - s2; float L = length(d); vec2 dir = L > 1e-5 ? d / L : vec2(0., 1.);
        vec2 nrm = vec2(-dir.y, dir.x);
        float size = (0.35 + aA.w * 0.6) * 2.2 / c1.w;
        vec2 o = nrm * position.x * size + dir * position.y * (size + L * 0.5);
        gl_Position = vec4((s1 + s2) * 0.5 + o, c1.z / c1.w, 1.) * c1.w;
        vUv = position.xy; vA = uOn * (0.5 + 0.5 * smoothstep(uH * 0.9, uH * 0.3, p.y));
      }`,
    fragmentShader: `
      uniform vec3 uLight, uAmb; varying vec2 vUv; varying float vA;
      void main(){ float a = smoothstep(1., 0.15, length(vUv)) * vA * 0.7; if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * (uLight * 0.75 + uAmb) * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const jet = new THREE.Mesh(g, mat); jet.frustumCulled = false; jet.renderOrder = 8;
  // the core: a thin white column
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, H * 0.92, 16, 1, true), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vN; varying vec3 vW; varying float vY; void main(){ vY = position.y; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}
      uniform vec3 uLight, uAmb; uniform float uTime, uH, uOn; varying vec3 vN; varying vec3 vW; varying float vY;
      void main(){ vec3 V = normalize(cameraPosition - vW); float e = pow(abs(dot(normalize(vN), V)), 0.8);
        float s = vnoise(vec2(atan(vN.z, vN.x) * 4., vW.y * 0.4 - uTime * 6.));
        float a = e * (0.5 + 0.5 * s) * smoothstep(uH * 0.46, uH * 0.2, vY) * uOn * 0.85;
        gl_FragColor = vec4(vec3(0.96, 0.98, 1.) * (uLight * 0.8 + uAmb) * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  core.position.y = H * 0.46; core.renderOrder = 8;
  const group = new THREE.Group(); group.add(jet, core);
  return { group, U };
}

/** The raft that holds the degassing pipe: a deck on floats, a rail, the pipe's mouth. */
export function buildRaft() {
  const group = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9, 0.35, 9), new THREE.MeshStandardMaterial({ color: '#8C8F94', roughness: 0.6, metalness: 0.4 }));
  deck.position.y = 0.9; group.add(deck);
  const floatMat = new THREE.MeshStandardMaterial({ color: '#E7B21E', roughness: 0.45 });
  for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6], [0, -3.6], [0, 3.6], [-3.6, 0], [3.6, 0]]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.6, 18), floatMat); f.rotation.z = Math.PI / 2; f.position.set(x, 0.35, z); group.add(f);
  }
  const railMat = new THREE.MeshStandardMaterial({ color: '#D8DCE0', roughness: 0.5, metalness: 0.5 });
  for (let k = 0; k < 4; k++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(9, 0.08, 0.08), railMat); r.position.y = 2.0;
    const a = k * Math.PI / 2; r.position.x = Math.sin(a) * 4.5; r.position.z = Math.cos(a) * 4.5; r.rotation.y = a + Math.PI / 2; group.add(r);
  }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 3.2, 20), new THREE.MeshStandardMaterial({ color: '#3A3E44', roughness: 0.5, metalness: 0.6 }));
  pipe.position.y = 1.6; group.add(pipe);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return group;
}
