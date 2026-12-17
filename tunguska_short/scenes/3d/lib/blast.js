// scenes/3d/lib/blast.js -- the fireball and everything it does to the sky.
//   buildMeteor()   the glowing head, its plasma tail and the long smoke trail behind it (camera-facing ribbons)
//   buildBurst()    the flash, the fireball (a displaced, cooling sphere that turns to smoke), the shock bubble, and
//                   the wall of dust and debris that the blast front drives across the forest
//   buildSmokes()   smoke columns rising from the burnt forest (aerial shots)
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { FOG, fogU, heightAt } from './world.js';

const ribbonVS = `
  uniform vec3 uHead, uDir; uniform float uLen, uW0, uW1, uSpeed, uSince;
  varying vec2 vUv; varying float vAge, vD;
  void main(){
    float s = position.x;                 // 0 at the head .. 1 at the far end
    float d = s * uLen;
    vec3 P = uHead - uDir * d;
    vec3 V = normalize(cameraPosition - P);
    vec3 side = normalize(cross(uDir, V));
    vAge = d / uSpeed + uSince;           // seconds since the head passed this point
    float w = mix(uW0, uW1, s) + 9. * sqrt(max(vAge, 0.)) * step(0.5, uW1 - uW0 + 1.);
    vUv = vec2(s, position.y); vD = d;
    gl_Position = projectionMatrix * viewMatrix * vec4(P + side * position.y * w, 1.);
  }`;

function strip(n) {
  const g = new THREE.PlaneGeometry(1, 2, n, 8);
  g.translate(0.5, 0, 0);
  return g;
}

export function buildMeteor() {
  const group = new THREE.Group();
  const U = {
    uHead: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uSpeed: { value: 300 }, uSince: { value: 0 },
    uT: { value: 0 }, uGlow: { value: 1 }, uFade: { value: 1 }, uLit: { value: new THREE.Color(1, 0.8, 0.6) }, uBurstK: { value: 0 },
  };
  // the smoke trail: grows wider with age, billows, glows orange close to the head
  const trailU = { ...U, ...fogU, uLen: { value: 4000 }, uW0: { value: 14 }, uW1: { value: 40 } };
  const trail = new THREE.Mesh(strip(260), new THREE.ShaderMaterial({
    uniforms: trailU, transparent: true, depthWrite: false,
    vertexShader: ribbonVS.replace('varying float vAge, vD;', 'varying float vAge, vD; varying vec3 vWP;')
      .replace('gl_Position =', 'vWP = P + side * position.y * w; gl_Position ='),
    fragmentShader: `uniform float uT, uGlow, uFade, uBurstK; uniform vec3 uLit; varying vec2 vUv; varying float vAge, vD; varying vec3 vWP;
      ${NOISE} ${FOG}
      float fbm4(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
      void main(){
        float y = vUv.y;
        float n = fbm4(vec2(vD * 0.03 - uT * 0.05, y * 2.2 + vAge * 0.15)) ;
        float edge = 1. - smoothstep(0.35 + 0.45 * n, 1.0, abs(y));
        float a = edge * smoothstep(0.0, 0.02, vUv.x) * (0.7 + 0.3 * n) * uFade;
        a *= 1. - smoothstep(0.75, 1.0, vUv.x);
        // lit side vs shadow side (sunlight from above-right), plus the head's orange glow and the flash
        vec3 c = mix(vec3(0.22, 0.2, 0.2), vec3(0.75, 0.62, 0.52) * uLit, 0.35 + 0.5 * n + 0.25 * y);
        float hot = exp(-max(vAge, 0.) * 2.2) * uGlow;
        c += vec3(4.0, 1.6, 0.45) * hot * (0.6 + 0.6 * n);
        c += vec3(2.0, 1.4, 0.9) * uBurstK * (0.5 + n);
        c = fogIt(c, vWP);
        gl_FragColor = vec4(c, a * 0.85);
      }`,
  }));
  trail.frustumCulled = false; trail.renderOrder = 2;
  // the plasma tail: short, white-hot to orange, additive
  const tailU = { ...U, uLen: { value: 900 }, uW0: { value: 44 }, uW1: { value: 3 } };
  const tail = new THREE.Mesh(strip(40), new THREE.ShaderMaterial({
    uniforms: tailU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: ribbonVS.replace('+ 2.5 * sqrt(max(vAge, 0.)) * step(0.5, uW1 - uW0 + 1.)', ''),
    fragmentShader: `uniform float uGlow, uT; varying vec2 vUv; ${NOISE}
      void main(){
        float s = vUv.x, y = abs(vUv.y);
        float core = exp(-y * y * 6.) * (1. - s);
        float flick = 0.8 + 0.4 * vnoise(vec2(s * 14. - uT * 30., vUv.y * 3.));
        vec3 c = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.45, 0.12), smoothstep(0.0, 0.6, s)) * core * flick;
        gl_FragColor = vec4(c * 30. * uGlow, 1.);
      }`,
  }));
  tail.frustumCulled = false; tail.renderOrder = 3;
  // the head: a camera-facing glow (HDR, so the bloom makes it blinding)
  const head = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { ...U, uSize: { value: 60 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uSize; varying vec2 vUv;
      void main(){ vUv = position.xy * 2.; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGlow, uT; varying vec2 vUv;
      void main(){ float r = length(vUv); float a = exp(-r * r * 400.) * 160. + exp(-r * 10.) * 5. + exp(-r * 3.4) * 0.6;
        a += exp(-abs(vUv.y) * 90.) * exp(-abs(vUv.x) * 2.2) * 3.;           // a horizontal lens streak
        a *= 1. - smoothstep(0.85, 1., r);
        vec3 c = mix(vec3(1., 0.55, 0.2), vec3(1., 0.97, 0.9), exp(-r * 6.));
        gl_FragColor = vec4(c * a * uGlow, 1.); }`,
  }));
  head.frustumCulled = false; head.renderOrder = 4;
  group.add(trail, tail, head);
  return {
    group, U, trailU, tailU, head, trail, tail,
    /** head position, flight direction (unit, the way it moves), speed (units/s), time since the head passed the
     *  head point (0 while flying; > 0 after the burst, when the head stays at the burst point) */
    set({ pos, dir, speed, since = 0, t, glow = 1, fade = 1, burstK = 0, trailLen = 4000, size = 60 }) {
      for (const u of [U, trailU, tailU]) { u.uHead.value.copy(pos); u.uDir.value.copy(dir); u.uSpeed.value = speed; u.uSince.value = since; u.uT.value = t; }
      head.position.copy(pos); head.material.uniforms.uSize.value = size;
      U.uGlow.value = glow; trailU.uFade.value = fade; trailU.uGlow.value = glow > 0 ? 1 : Math.max(0, 1 - since); trailU.uBurstK.value = burstK;
      trailU.uLen.value = trailLen;
      head.visible = glow > 0.001; tail.visible = glow > 0.001;
    },
  };
}

export function buildBurst() {
  const group = new THREE.Group();
  const U = { ...fogU, uDt: { value: -1 }, uT: { value: 0 }, uHeat: { value: 1 }, uSmoke: { value: 0 }, uSunCol: { value: new THREE.Color(1, 0.8, 0.6) } };
  // the fireball: three nested, noise-displaced shells with soft edges (a cheap volume), white-hot inside, orange at
  // the rim, cooling into a towering, sunlit cloud of dark smoke with glowing seams
  const FBV = `${NOISE} uniform float uDt, uT, uLayer; varying vec3 vN, vW, vO; varying float vDisp;
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.07 + 7.1; a *= .5; } return s; }
      void main(){
        vec3 p = normalize(position);
        vec3 flow = vec3(0., -uDt * 0.45, 0.) + uLayer * 3.7;
        float d = fbm3(p * 2.6 + flow) ;
        float d2 = fbm3(p * 7. + flow * 1.6 + 11.);
        vDisp = d;
        vec3 q = p * (1. + 0.42 * (d - 0.5) + 0.14 * (d2 - 0.5));
        q.y *= 0.9 + 0.15 * smoothstep(0., 4., uDt);                 // it rises and stretches upward as it cools
        q.y += 0.12 * max(q.y, 0.) * smoothstep(1., 5., uDt);
        vO = p;
        vec4 w = modelMatrix * vec4(q, 1.); vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * p);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`;
  const FBF = `uniform float uDt, uHeat, uSmoke, uLayer; uniform vec3 uSunCol; varying vec3 vN, vW, vO; varying float vDisp;
      ${NOISE} ${FOG}
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.07 + 7.1; a *= .5; } return s; }
      vec3 bb(float T){ return mix(mix(vec3(0.5, 0.04, 0.01), vec3(1.0, 0.36, 0.06), smoothstep(0.0, 0.45, T)), vec3(1.0, 0.93, 0.8), smoothstep(0.5, 1.0, T)); }
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float mu = max(dot(N, V), 0.);
        float n = fbm3(vO * 6. + vec3(0., -uDt * 0.6, 0.) + uLayer * 5.);
        float inner = 1. - uLayer * 0.5;                              // the inner shells stay hotter
        float T = clamp(uHeat * inner * (0.45 + 0.75 * n + 0.3 * mu) - 0.3 * (1. - mu) - 0.15 * uLayer, 0., 1.);
        vec3 emit = bb(T) * (1.2 + 22. * T * T * uHeat);
        float lit = clamp(dot(N, normalize(uSunDir)) * 0.6 + 0.4, 0., 1.);
        vec3 smoke = mix(vec3(0.05, 0.04, 0.04), vec3(0.62, 0.5, 0.42) * uSunCol, lit * (0.35 + 0.65 * n));
        smoke += bb(0.3) * smoothstep(0.6, 0.85, n) * 2.5 * smoothstep(0.0, 0.6, uSmoke) * (1. - uSmoke) * (1. - uLayer * 0.5);
        float sm = smoothstep(n - 0.12, n + 0.12, uSmoke * 1.5 - 0.3);   // smoke patches spread over the fire
        vec3 c = mix(emit, smoke, sm);
        float edge = smoothstep(0.0, 0.22 + 0.12 * uLayer, mu * (0.75 + 0.5 * n));
        float a = edge * (uLayer > 1.5 ? 0.9 : 1.);
        c = mix(c, fogIt(c, vW), sm * 0.6);
        gl_FragColor = vec4(c, a);
      }`;
  const fb = new THREE.Group();
  const shells = [];
  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 36), new THREE.ShaderMaterial({
      uniforms: { ...U, uLayer: { value: k } }, transparent: true, depthWrite: false, vertexShader: FBV, fragmentShader: FBF }));
    m.scale.setScalar([0.62, 0.82, 1.0][k]); m.frustumCulled = false; m.renderOrder = 5 + (2 - k) * 0.1;
    fb.add(m); shells.push(m);
  }
  // the flash: a huge additive glow at the burst point
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0 }, uSize: { value: 2000 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uSize; varying vec2 vUv;
      void main(){ vUv = position.xy * 2.; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uI; varying vec2 vUv;
      void main(){ float r = length(vUv); float a = exp(-r * r * 30.) * 20. + exp(-r * 6.) * 2. + exp(-r * 2.2) * 0.35; a *= 1. - smoothstep(0.8, 1., r);
        gl_FragColor = vec4(vec3(1., 0.92, 0.8) * a * uI, 1.); }`,
  }));
  flash.frustumCulled = false; flash.renderOrder = 6;
  // the shock bubble: a thin bright shell where the air is compressed
  const shockU = { uA: { value: 0 }, uT: { value: 0 }, uFloor: { value: -30 } };
  const shock = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.ShaderMaterial({
    uniforms: shockU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN, vW, vO; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uA, uT, uFloor; varying vec3 vN, vW, vO; ${NOISE}
      void main(){ if (vW.y < uFloor) discard; vec3 V = normalize(cameraPosition - vW); float rim = 1. - abs(dot(normalize(vN), V));
        float n = vnoise3(vO * 12. + uT);
        float a = pow(rim, 7.) * (1.2 + 1.6 * n) + pow(rim, 2.) * 0.05;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.9) * a * uA * (0.6 + 0.8 * n), 1.); }`,
  }));
  shock.frustumCulled = false; shock.renderOrder = 7;
  // the dust wall at the front: three concentric bands of billowing debris
  const wallU = { ...fogU, uR: { value: 0 }, uH: { value: 40 }, uT: { value: 0 }, uA: { value: 0 }, uLitDir: { value: new THREE.Vector3(0, 1, 0) }, uFlashI: { value: 0 } };
  const walls = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 256, 12, true); g.translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...wallU, uK: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `uniform float uR, uH, uK, uT; varying vec3 vW; varying vec2 vUv; varying float vY;
        void main(){ float rr = uR - uK * 9. - uK * uK * 6.; vec3 p = vec3(position.x * rr, position.y * uH * (1. + 0.6 * uK), position.z * rr);
          vY = position.y; vUv = vec2(atan(position.z, position.x), position.y);
          vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uT, uA, uK, uR, uFlashI; uniform vec3 uLitDir; varying vec3 vW; varying vec2 vUv; varying float vY;
        ${NOISE} ${FOG}
        float fbm4(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
        void main(){
          float arc = vUv.x * uR;
          float n = fbm4(vec2(arc * 0.06 + uK * 13., vY * 2.6 - uT * 0.9 * (1. + uK)));
          float dens = smoothstep(0.25 + 0.55 * vY, 0.75 + 0.25 * vY, n + 0.32 - 0.25 * uK);
          dens *= 1. - smoothstep(0.5, 1.0, vY);
          vec3 c = mix(vec3(0.16, 0.12, 0.09), vec3(0.62, 0.5, 0.4), n);
          c *= 0.6 + 0.9 * uFlashI;
          c = fogIt(c, vW);
          gl_FragColor = vec4(c, dens * uA * (0.85 - 0.2 * uK));
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = 8 + k;
    walls.push(m);
  }
  group.add(fb, flash, shock, ...walls);
  return {
    group, U, fb, flash, shock, walls, wallU,
    set({ B, dt, t, front, K, wallH = 40, wallA = 1, flashI = null, shockA = null }) {
      U.uDt.value = dt; U.uT.value = t;
      const on = dt > 0;
      // fireball: grows fast, rises, cools, turns to smoke
      const R = 330 * (1 - Math.exp(-Math.max(dt, 0) * 2.2)) + 38 * Math.max(dt, 0);
      fb.visible = on; fb.position.set(B.x, B.y + 26 * Math.max(dt, 0) + 4 * Math.max(dt, 0) ** 2, B.z); fb.scale.set(R, R, R);
      U.uHeat.value = Math.exp(-Math.max(dt, 0) * 0.55);
      U.uSmoke.value = THREE.MathUtils.smoothstep(dt, 1.6, 5.5);
      flash.visible = on; flash.position.copy(B);
      flash.material.uniforms.uI.value = flashI ?? (on ? 1.6 * Math.exp(-dt * 5) + 0.1 * Math.exp(-dt * 0.5) : 0);
      flash.material.uniforms.uSize.value = 1300 + 500 * Math.min(dt, 2);
      const Rs = K * Math.pow(Math.max(dt, 0), 0.55);
      shock.visible = on; shock.position.copy(B); shock.scale.setScalar(Math.max(Rs, 1));
      shock.material.uniforms.uA.value = shockA ?? (on ? 0.1 * Math.exp(-dt * 2.0) : 0); shock.material.uniforms.uT.value = t;
      wallU.uR.value = Math.max(front, 0); wallU.uT.value = t; wallU.uH.value = wallH; wallU.uA.value = front > 0 ? wallA : 0;
      for (const w of walls) { w.visible = front > 0 && wallA > 0.001; w.position.set(B.x, 0, B.z);
        w.material.uniforms.uR.value = Math.max(front, 0); w.material.uniforms.uT.value = t; w.material.uniforms.uH.value = wallH; w.material.uniforms.uA.value = wallA; }
    },
  };
}

/** Smoke columns rising from fires in the burnt forest. */
export function buildSmokes(n = 40, R = 900, seed = 3) {
  const r = mulberry(seed);
  const geo = new THREE.PlaneGeometry(1, 1, 1, 8); geo.translate(0, 0.5, 0);
  const ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; ig.attributes.position = geo.attributes.position; ig.attributes.uv = geo.attributes.uv;
  const D = new Float32Array(n * 4), Y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = r() * 6.283, rr = R * Math.sqrt(r()); const x = rr * Math.cos(a), z = rr * Math.sin(a); D.set([x, z, 0.6 + 0.8 * r(), r() * 100], i * 4); Y[i] = heightAt(x, z); }
  ig.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4));
  ig.setAttribute('iY', new THREE.InstancedBufferAttribute(Y, 1));
  ig.instanceCount = n;
  const U = { ...fogU, uT: { value: 0 }, uA: { value: 1 }, uH: { value: 300 } };
  const m = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iD; attribute float iY; uniform float uH, uT; varying vec2 vUv; varying float vS; varying vec3 vW;
      float hgt(vec2 p){ return 0.; }
      void main(){ vUv = uv; vS = iD.w;
        vec3 base = vec3(iD.x, iY, iD.y);
        float y = position.y * uH * iD.z;
        vec3 drift = vec3(0.35, 0., -0.12) * y;              // the morning breeze bends the columns
        vec3 V = normalize(cameraPosition - base); vec3 side = normalize(cross(vec3(0., 1., 0.), V));
        float w = (40. + 0.5 * y) * iD.z;
        vec3 P = base + drift + vec3(0., y, 0.) + side * position.x * w;
        vW = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
    fragmentShader: `uniform float uT, uA; varying vec2 vUv; varying float vS; varying vec3 vW; ${NOISE} ${FOG}
      float fbm4(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
      void main(){
        vec2 q = vec2(vUv.x * 2.2 + vS, vUv.y * 4.5 - uT * 0.35);
        float n = fbm4(q + 0.6 * vec2(fbm4(q * 1.7 + 3.), fbm4(q * 1.7 + 9.)));
        float x = abs(vUv.x - 0.5) * 2.;
        float body = 1. - smoothstep(0.2, 1.0, x + 0.55 * (n - 0.5));
        float a = body * smoothstep(0.0, 0.1, vUv.y) * (1. - smoothstep(0.35, 1.0, vUv.y)) * smoothstep(0.3, 0.7, n) * uA;
        vec3 c = mix(vec3(0.13, 0.12, 0.12), vec3(0.5, 0.44, 0.4), n * 0.7 + vUv.y * 0.3);
        c += vec3(1.4, 0.45, 0.1) * (1. - smoothstep(0.0, 0.06, vUv.y)) * 0.6;
        gl_FragColor = vec4(fogIt(c, vW), a * 0.55); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 1;
  return { mesh: m, U };
}

/** Needles, twigs and bark blown past the camera when the front arrives (each flake leaves when the front reaches it). */
export function buildDebris(n = 1600, seed = 21) {
  const r = mulberry(seed);
  const geo = new THREE.PlaneGeometry(1, 1);
  const ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; ig.attributes.position = geo.attributes.position;
  const D = new Float32Array(n * 4), E = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { D.set([r() * 2 - 1, r(), r() * 2 - 1, r()], i * 4); E.set([r(), r(), r(), r()], i * 4); }
  ig.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4)); ig.setAttribute('iE', new THREE.InstancedBufferAttribute(E, 4));
  ig.instanceCount = n;
  const U = { ...fogU, uC: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(60, 12, 60) }, uDir: { value: new THREE.Vector3(1, 0, 0) },
    uFront: { value: -1e9 }, uSpeed: { value: 330 }, uK: { value: 1 }, uOrigin: { value: new THREE.Vector3() } };
  const m = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iD, iE; uniform vec3 uC, uBox, uDir, uOrigin; uniform float uFront, uSpeed, uK; varying float vA; varying vec2 vUv; varying vec3 vW;
      void main(){
        vec3 p0 = uC + vec3(iD.x * uBox.x, iD.y * uBox.y, iD.z * uBox.z);
        float r0 = length(p0.xz - uOrigin.xz);
        float since = (uFront - r0) / uSpeed;                   // seconds since the front passed this flake
        float s = max(since, 0.);
        vec3 out1 = normalize(vec3(p0.x - uOrigin.x, 0., p0.z - uOrigin.z));
        vec3 p = p0 + out1 * (s * (60. + 140. * iE.x) - s * s * 25.) + vec3(0., s * (6. + 14. * iE.y) - s * s * 6., 0.);
        p += vec3(sin(s * 9. + iE.z * 30.), cos(s * 7. + iE.w * 20.), sin(s * 8. + iE.x * 10.)) * s * 2.;
        vA = step(0., since) * (1. - smoothstep(1.2, 2.2, s)) * uK;
        vUv = position.xy + 0.5;
        vec4 mv = viewMatrix * vec4(p, 1.);
        float sz = 0.025 + 0.07 * iE.w * iE.w;
        float ang = s * (10. + 20. * iE.z) + iE.x * 6.;
        vec2 q = position.xy * vec2(sz * (iE.y > 0.6 ? 4. : 1.), sz);
        mv.xy += vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
        vW = p;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; varying vec2 vUv; varying vec3 vW; ${FOG}
      void main(){ if (vA < 0.01) discard; float d = length(vUv - 0.5); if (d > 0.5) discard;
        vec3 c = mix(vec3(0.04, 0.035, 0.03), vec3(0.09, 0.1, 0.05), step(0.7, fract(vW.x * 3.1)));
        gl_FragColor = vec4(fogIt(c, vW), vA); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 11;
  return { mesh: m, U };
}

/** Dust kicked up behind a passing front: soft puffs that appear when the front reaches them, rush on with it, swell
 *  and fade (box around uC; the front moves along uDir at uSpeed from uStart). */
export function buildPuffs(n = 500, seed = 33) {
  const r = mulberry(seed);
  const geo = new THREE.PlaneGeometry(1, 1);
  const ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; ig.attributes.position = geo.attributes.position;
  const D = new Float32Array(n * 4), E = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { D.set([r() * 2 - 1, Math.pow(r(), 2.5), r() * 2 - 1, r()], i * 4); E.set([r(), r(), r(), r()], i * 4); }
  ig.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4)); ig.setAttribute('iE', new THREE.InstancedBufferAttribute(E, 4));
  ig.instanceCount = n;
  const U = { ...fogU, uC: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(5, 1, 5) }, uDir: { value: new THREE.Vector3(0, 0, 1) },
    uT: { value: 0 }, uStart: { value: 0 }, uSpeed: { value: 34 }, uDrift: { value: 3 }, uSize: { value: 0.4 }, uA: { value: 1 }, uLife: { value: 2.5 },
    uCol: { value: new THREE.Color('#7A6650') } };
  const m = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iD, iE; uniform vec3 uC, uBox, uDir; uniform float uT, uStart, uSpeed, uDrift, uSize, uLife; varying float vA; varying vec2 vUv; varying vec3 vW; varying float vN;
      void main(){
        vec3 p0 = uC + vec3(iD.x * uBox.x, iD.y * uBox.y, iD.z * uBox.z);
        float along = dot(p0 - uC, uDir) + dot(uBox, abs(uDir));        // distance from the box's entry face
        float since = uT - uStart - along / uSpeed;
        float s = max(since, 0.);
        vec3 p = p0 + uDir * uDrift * (1. - exp(-s * 1.5)) * (0.6 + 0.8 * iE.x) + vec3(0., s * 0.25 * uSize * (1. + iE.y), 0.);
        p += vec3(sin(s * 2. + iE.z * 30.), 0., cos(s * 1.7 + iE.w * 20.)) * s * 0.08 * uSize;
        vA = step(0., since) * smoothstep(0., 0.12, s) * (1. - smoothstep(uLife * 0.4, uLife, s));
        vUv = position.xy + 0.5; vN = iE.w;
        vec4 mv = viewMatrix * vec4(p, 1.);
        mv.xy += position.xy * uSize * (0.6 + 0.8 * iE.y) * (0.5 + 1.2 * (1. - exp(-s * 1.2)));
        vW = p;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uA; uniform vec3 uCol; varying float vA; varying vec2 vUv; varying vec3 vW; varying float vN; ${NOISE} ${FOG}
      void main(){ vec2 q = vUv - 0.5; float d = length(q);
        float n = vnoise(vUv * 4. + vN * 50.) * 0.6 + vnoise(vUv * 9. + vN * 20.) * 0.4;
        float a = exp(-d * d * 9.) * smoothstep(0.25, 0.7, n) * vA * uA;
        if (a < 0.004) discard;
        vec3 c = uCol * (0.7 + 0.6 * n);
        gl_FragColor = vec4(fogIt(c, vW), a * 0.8); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 12;
  return { mesh: m, U };
}
