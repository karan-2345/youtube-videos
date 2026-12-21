// scenes/3d/lib/fx.js -- the sledgehammer and what it does: brass and steel debris (gears, nuts, shards, the gauge
// glass) thrown out ballistically with bounces on the floor, sparks as velocity-stretched streaks, a burst of steam,
// and the hammer itself (an ash handle, a forged head). Everything is a closed-form function of the time since impact,
// so the same pieces can fly back together at the end (time run backwards).
//   buildHammer() -> Group (head at +y, the grip at the origin)
//   buildDebris(origin, floorY) -> { group, set(dt, opts) }
import * as THREE from 'three';
import { mulberry, patch } from './common.js';
import { mergeGeo } from './oscillator.js';

export function buildHammer() {
  const g = new THREE.Group();
  const ash = patch(new THREE.MeshStandardMaterial({ color: '#7E5E3C', roughness: 0.62 }), {
    vHead: 'varying vec3 vOPh;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOPh = position;' }, fHead: 'varying vec3 vOPh;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.75 + 0.35 * vnoise(vec2(atan(vOPh.z, vOPh.x) * 2., vOPh.y * 60.)); diffuseColor.rgb *= 1. - 0.35 * smoothstep(0.25, 0.0, vOPh.y);' },
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.9, 14).translate(0, 0.42, 0), ash); handle.castShadow = true; g.add(handle);
  const steel = patch(new THREE.MeshPhysicalMaterial({ color: '#5A5C60', metalness: 1, roughness: 0.42 }), {
    vHead: 'varying vec3 vOPs;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOPs = position;' }, fHead: 'varying vec3 vOPs;',
    frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.6 + 0.6 * fbm(vOPs.xy * 80. + vOPs.z * 50.);' },
  });
  const head = new THREE.Mesh(mergeGeo([new THREE.BoxGeometry(0.24, 0.085, 0.085), new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateZ(Math.PI / 2).translate(0.13, 0, 0), new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateZ(Math.PI / 2).translate(-0.13, 0, 0)]), steel);
  head.position.y = 0.86; head.castShadow = true; g.add(head);
  g.userData.headOffset = new THREE.Vector3(0, 0.86, 0);
  return g;
}

export function buildDebris(origin, floorY = 0) {
  const group = new THREE.Group();
  const R = mulberry(77);
  const brass = new THREE.MeshPhysicalMaterial({ color: '#C9A05A', metalness: 1, roughness: 0.3, clearcoat: 0.3 });
  const steel = new THREE.MeshPhysicalMaterial({ color: '#9A9CA2', metalness: 1, roughness: 0.3 });
  const red = new THREE.MeshPhysicalMaterial({ color: '#9A1E14', roughness: 0.4, clearcoat: 0.5 });
  const gearGeo = (() => { const parts = [new THREE.CylinderGeometry(0.02, 0.02, 0.006, 20)]; for (let k = 0; k < 12; k++) { const t = new THREE.BoxGeometry(0.006, 0.006, 0.007); t.translate(0.022, 0, 0); t.rotateY(k / 12 * Math.PI * 2); parts.push(t); } return mergeGeo(parts); })();
  const nutGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.007, 6);
  const shardGeo = (() => { const g = new THREE.IcosahedronGeometry(0.018, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1.6 + Math.sin(i) * 0.5), p.getY(i) * 0.25, p.getZ(i) * (1 + Math.cos(i * 3) * 0.4)); g.computeVertexNormals(); return g; })();
  const boltGeo = mergeGeo([new THREE.CylinderGeometry(0.004, 0.004, 0.04, 8), new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6).translate(0, 0.022, 0)]);
  const kinds = [[gearGeo, brass, 10], [nutGeo, steel, 16], [shardGeo, brass, 22], [boltGeo, steel, 12], [shardGeo, red, 5]];
  const sets = kinds.map(([geo, mat, n]) => {
    const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; group.add(m);
    const P = Array.from({ length: n }, () => {
      const a = R() * Math.PI * 2, up = 0.4 + R() * 1.0;
      const sp = 1.2 + R() * 2.6;
      return { v: new THREE.Vector3(Math.cos(a) * sp, up * sp * 0.8, Math.abs(Math.sin(a)) * sp * 0.9 + 0.3), spin: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(30), o: new THREE.Vector3((R() - 0.5) * 0.12, (R() - 0.5) * 0.06, (R() - 0.5) * 0.05), s: 0.7 + R() * 0.8 };
    });
    return { m, P };
  });
  // sparks: velocity-stretched additive streaks
  const NS = 160;
  const sGeo = new THREE.InstancedBufferGeometry(); sGeo.copy(new THREE.PlaneGeometry(1, 1)); sGeo.instanceCount = NS;
  const aS = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) { aS[i * 4] = R() * Math.PI * 2; aS[i * 4 + 1] = R(); aS[i * 4 + 2] = R(); aS[i * 4 + 3] = R(); }
  sGeo.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 4));
  const sMat = new THREE.ShaderMaterial({
    uniforms: { uDt: { value: -1 }, uO: { value: origin.clone() }, uFloor: { value: floorY } },
    vertexShader: `attribute vec4 aS; uniform float uDt, uFloor; uniform vec3 uO; varying float vA; varying vec2 vUv; varying float vHot;
      vec3 posAt(float t){ float sp = 2.5 + aS.y * 6.; vec3 v = vec3(cos(aS.x) * sp, (0.2 + aS.z * 1.2) * sp * 0.7, abs(sin(aS.x)) * sp * 0.8 + 0.8);
        vec3 p = uO + v * t + vec3(0., -4.9 * t * t, 0.); p.y = max(p.y, uFloor + 0.005); return p; }
      void main(){ vUv = uv; float life = 0.12 + aS.w * 0.55; float t = uDt;
        vA = step(0., t) * smoothstep(life, 0., t); vHot = 1. - t / life;
        vec3 a = posAt(max(t, 0.)), b = posAt(max(t - 0.011, 0.));
        vec4 va = modelViewMatrix * vec4(a, 1.), vb = modelViewMatrix * vec4(b, 1.);
        vec2 d = va.xy - vb.xy; float L = length(d) + 1e-5; vec2 dir = d / L; vec2 nrm = vec2(-dir.y, dir.x);
        vec4 mv = mix(vb, va, uv.x); mv.xy += nrm * (uv.y - 0.5) * 0.004;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying vec2 vUv; varying float vHot;
      void main(){ float e = 1. - abs(vUv.y - 0.5) * 2.; vec3 c = mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.9, 0.6), vHot);
        gl_FragColor = vec4(c * e * vA * 7., 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Mesh(sGeo, sMat); sparks.frustumCulled = false; group.add(sparks);
  // the steam burst
  const NB = 40;
  const bGeo = new THREE.InstancedBufferGeometry(); bGeo.copy(new THREE.PlaneGeometry(1, 1)); bGeo.instanceCount = NB;
  const aB = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) { aB[i * 4] = R() - 0.5; aB[i * 4 + 1] = R() * 0.8; aB[i * 4 + 2] = R(); aB[i * 4 + 3] = R(); }
  bGeo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
  const bMat = new THREE.ShaderMaterial({
    uniforms: { uDt: { value: -1 }, uO: { value: origin.clone() } },
    vertexShader: `attribute vec4 aB; uniform float uDt; uniform vec3 uO; varying float vA; varying vec2 vUv; varying vec2 vSeed;
      void main(){ vUv = uv; vSeed = aB.zw * 17.3 + vec2(max(uDt, 0.) * 0.35); float t = max(uDt, 0.); vec3 dir = normalize(vec3(aB.x * 2., aB.y, aB.z + 0.3));
        float r = (1. - exp(-t * 3.)) * (0.4 + aB.w * 0.7);
        vec3 c = uO + dir * r + vec3(0., t * 0.25, 0.);
        vec4 mv = modelViewMatrix * vec4(c, 1.); mv.xy += position.xy * (0.05 + r * 0.7);
        vA = step(0., uDt) * exp(-t * 1.5) * smoothstep(0., 0.05, t); gl_Position = projectionMatrix * mv; }`,
    // billows: soft round puffs broken up by a little value noise, so the cloud doesn't read as a smudge on the lens
    fragmentShader: `varying float vA; varying vec2 vUv; varying vec2 vSeed;
      float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float r = length(vUv - .5); float a = smoothstep(.5, 0.05, r);
        float n = 0.6 * vn(vUv * 4. + vSeed) + 0.4 * vn(vUv * 9. - vSeed);
        a *= smoothstep(0.25, 0.75, n + 0.35 * (1. - 2. * r));
        a *= vA * 0.3; gl_FragColor = vec4(vec3(0.95, 0.9, 0.85), a); }`,
    transparent: true, depthWrite: false,
  });
  const burst = new THREE.Mesh(bGeo, bMat); burst.frustumCulled = false; group.add(burst);
  const flash = new THREE.PointLight('#FFD8A0', 0, 6, 1.5); flash.position.copy(origin).add(new THREE.Vector3(0, 0.1, 0.3)); group.add(flash);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // ballistic with floor bounces (restitution 0.35, sliding friction), closed form per bounce
  function flight(p0, v0, t, out) {
    let p = p0.clone(), v = v0.clone(), tt = t, g = 9.8, b = 0;
    while (tt > 0 && b < 4) {
      // time to hit the floor
      const a = -0.5 * g, bb = v.y, c = p.y - floorY;
      const disc = bb * bb - 4 * a * c; const th = disc > 0 ? (-bb - Math.sqrt(disc)) / (2 * a) : 1e9;
      const step = Math.min(tt, th > 1e-4 ? th : 1e9);
      p.addScaledVector(v, step); p.y -= 0.5 * g * step * step; v.y -= g * step;
      tt -= step;
      if (tt > 0) { v.y = -v.y * 0.35; v.x *= 0.55; v.z *= 0.55; p.y = floorY + 1e-4; b++; if (Math.abs(v.y) < 0.3) { v.y = 0; break; } }
    }
    if (tt > 0) { const slide = Math.min(tt, 0.6); p.x += v.x * slide * 0.5; p.z += v.z * slide * 0.5; p.y = Math.max(p.y, floorY); }
    out.copy(p); return b;
  }
  /** dt: seconds since impact (<0: nothing). opts.sparks/steam toggles (off when running backwards) */
  function set(dt, opts = {}) {
    group.visible = dt > 0;
    sMat.uniforms.uDt.value = opts.sparks === false ? -1 : dt;
    bMat.uniforms.uDt.value = opts.steam === false ? -1 : dt;
    flash.intensity = dt > 0 && opts.sparks !== false ? 7 * Math.exp(-dt * 14) : 0;
    for (const { m, P: list } of sets) {
      list.forEach((d, i) => {
        if (dt <= 0) { m.setMatrixAt(i, M.makeScale(0, 0, 0)); return; }
        const bounces = flight(origin.clone().add(d.o), d.v, dt, P);
        const spinT = Math.min(dt, 0.25 + bounces * 0.2) + Math.max(0, dt - 0.6) * 0.05;
        E.set(d.spin.x * spinT, d.spin.y * spinT, d.spin.z * spinT); Q.setFromEuler(E);
        M.compose(P, Q, S.setScalar(d.s)); m.setMatrixAt(i, M);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  }
  set(-1);
  return { group, set, flash };
}
