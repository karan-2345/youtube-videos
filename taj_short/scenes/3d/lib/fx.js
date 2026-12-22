// scenes/3d/lib/fx.js -- camera-facing soft sprites (dust, spray, smoke, flames), from the Derinkuyu Short. Every emitter
// is a pure function of t (deterministic, loopable).
import * as THREE from 'three';

export function buildPuffs(cap, { additive = false, name = 'puffs' } = {}) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);   // xyz, size
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);   // rgb, alpha
  const aR = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);   // rotation, seed
  g.setAttribute('aP', aP); g.setAttribute('aC', aC); g.setAttribute('aR', aR); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
      attribute vec4 aP; attribute vec4 aC; attribute vec2 aR; varying vec2 vUv; varying vec4 vC; varying float vS;
      void main(){
        vUv = uv; vC = aC; vS = aR.y;
        vec4 mv = viewMatrix * vec4(aP.xyz, 1.);
        float c = cos(aR.x), s = sin(aR.x);
        vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * aP.w;
        mv.xy += q;
        gl_Position = (aC.a <= 0.002 || mv.z > -0.15) ? vec4(0., 0., -2., 1.) : projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec4 vC; varying float vS;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 d = vUv - 0.5; float r = length(d) * 2.;
        float n = vn(vUv * 4. + vS * 17.) * 0.6 + vn(vUv * 9. + vS * 7.) * 0.4;
        float a = smoothstep(1., 0.25, r + (n - 0.5) * 0.6);
        a *= vC.a; if (a <= 0.003) discard;
        ${additive ? 'gl_FragColor = vec4(vC.rgb * a, 1.);' : 'gl_FragColor = vec4(vC.rgb, a);'}
      }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = name;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(x, y, z, size, r, gg, b, a, rot = 0, seed = 0) { if (a <= 0.002 || n >= cap) return; aP.setXYZW(n, x, y, z, size); aC.setXYZW(n, r, gg, b, a); aR.setXY(n, rot, seed); n++; },
    commit() { g.instanceCount = n; aP.needsUpdate = true; aC.needsUpdate = true; aR.needsUpdate = true; },
  };
}
