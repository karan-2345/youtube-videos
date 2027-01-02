// scenes/3d/lib/drops.js -- drops, bubbles and spray as camera-facing sprites that stretch along their own motion.
//   buildDrops(cap) -> { mesh, begin(), add(x, y, z, r, dx, dy, dz, alpha, kind), commit() }
//   kind 0: a water drop in the air (bends the light: bright foot, dark crown, sun glint)   1: a bubble under water
//   kind 2 (1.6 dark .. 2.4 bright): soft spray / mist                                                       3: white foam blob
import * as THREE from 'three';

export function buildDrops(cap, { order = 6, name = 'drops', sky = '#9fc4e8', low = '#2c4632' } = {}) {
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), aV = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), aA = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  g.setAttribute('aP', aP); g.setAttribute('aV', aV); g.setAttribute('aA', aA); g.instanceCount = 0; for (const a of [aP, aV, aA]) a.setUsage(THREE.DynamicDrawUsage);
  const U = { uSky: { value: new THREE.Color(sky) }, uLow: { value: new THREE.Color(low) }, uLit: { value: 1 }, uMin: { value: .0011 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec4 aP, aV; attribute float aA; varying vec2 vQ; varying float vA, vK, vL; uniform float uMin;
      void main(){ vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.); vec3 v = mat3(modelViewMatrix) * aV.xyz; vec2 d = v.xy - mv.xy / min(mv.z, -.01) * v.z; float l = length(d); vec2 u = l > 1e-7 ? d / l : vec2(1., 0.);
        float r = max(aP.w, -mv.z * uMin); vA = aA * min(1., aP.w / r); vK = aV.w; vQ = position.xy; float L = min(l * .5, r * 9.); vL = L / r; vA *= 1. / (1. + .35 * vL);
        mv.xy += u * position.x * (r + L) + vec2(-u.y, u.x) * position.y * r; gl_Position = (aA <= .002 || mv.z > -.08) ? vec4(0., 0., -2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vK, vL; uniform vec3 uSky, uLow; uniform float uLit;
      void main(){ vec2 q = vec2(sign(vQ.x) * max(abs(vQ.x) * (1. + vL) - vL, 0.), vQ.y); float r = length(q); if (r > 1.) discard; float z = sqrt(max(1. - r * r, 0.)); vec3 c; float a;
        if (vK < .5) { float f = pow(1. - z, 2.); c = mix(uSky * 1.35, uLow * .8, smoothstep(-.7, .75, q.y)); c = mix(c, uSky * 1.25, f * .7); c += vec3(2.4) * smoothstep(.30, .08, length(q - vec2(-.32, .42))) + vec3(.7) * smoothstep(.5, .1, length(q - vec2(.25, -.5))); a = smoothstep(1., .8, r) * .92; }
        else if (vK < 1.5) { float rim = smoothstep(.45, .95, r); c = mix(vec3(.30, .55, .85), vec3(.92, .98, 1.05), rim); c += vec3(2.) * smoothstep(.34, .08, length(q - vec2(-.35, .4))); a = smoothstep(1., .86, r) * mix(.38, .95, rim); }
        else if (vK < 2.5) { c = vec3(.86, .92, .98) * (1. + .8 * (vK - 2.)); a = pow(1. - r, 1.6) * .5; }
        else { c = vec3(.90, .95, 1.) * (.82 + .25 * vQ.y); a = smoothstep(1., .45, r); }
        a *= vA; if (a < .004) discard; gl_FragColor = vec4(c * uLit, a); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.name = name; let n = 0;
  return { mesh, U, begin() { n = 0; }, add(x, y, z, r, dx, dy, dz, a, k = 0) { if (n >= cap || a <= .002) return; aP.setXYZW(n, x, y, z, r); aV.setXYZW(n, dx, dy, dz, k); aA.setX(n, a); n++; }, get count() { return n; },
    commit() { g.instanceCount = n; for (const a of [aP, aV, aA]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } };
}
