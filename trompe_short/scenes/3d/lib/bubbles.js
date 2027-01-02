// scenes/3d/lib/bubbles.js -- the air in the water: spheres drawn on cards, each squeezed by the depth it is at (Boyle), white at the surface and crimson under pressure.
//   buildBubbles(cap) -> { mesh, U, begin(), add(x, y, z, r, press, alpha, seed, fog), commit() };   stream(B, { S, ... }): what the down pipe carries at travel S
import * as THREE from 'three';
import { hsh } from './common.js';
import { XD, RD, YP, LC, CH, squeeze } from './plan.js';

const cl = (x) => Math.min(1, Math.max(0, x)), sm = (x, a, b) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, u) => a + (b - a) * u, fr = (x) => x - Math.floor(x);
export function buildBubbles(cap = 5000) {
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('aP', aP); g.setAttribute('aQ', aQ); for (const a of [aP, aQ]) a.setUsage(THREE.DynamicDrawUsage);
  const U = { uT: { value: 0 }, uCrim: { value: new THREE.Color('#c8142a') }, uSc: { value: new THREE.Vector3(.018, .088, .205) }, uMin: { value: .0010 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec4 aP, aQ; varying vec2 vQ; varying vec4 vB; varying float vPx; uniform float uMin; void main(){ vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.); float r = max(aP.w, -mv.z * uMin); vQ = position.xy * 1.12; vB = aQ; vB.y *= min(1., aP.w / r * 1.2); vPx = -mv.z * .0011 / r; mv.xy += position.xy * 1.12 * r; gl_Position = aQ.y <= .002 || mv.z > -.1 ? vec4(0., 0., -2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vB; varying float vPx; uniform float uT; uniform vec3 uCrim, uSc;
      void main(){ float a = atan(vQ.y, vQ.x), sd = vB.z * 6.28, big = smoothstep(.06, .004, vPx), wob = mix(.10, .045, vB.x); vec2 q = vQ * vec2(1. - .5 * wob, 1. + 1.6 * wob); float R = 1. + wob * (.40 * sin(a * 2. + sd + uT * 7.) + .30 * sin(a * 3. - sd * 3. + uT * 9.3)); float r = length(q) / R; if (r > 1.) discard; float z = sqrt(max(1. - r * r, 0.)), e = clamp(vPx * 1.6, .015, .6); vec3 N = vec3(q / R, z);
        float rim = smoothstep(.52, .97, r), edge = smoothstep(1., 1. - e, r);                                                    // looking through it: the world upside down, a bright ring where the light bounces off the inside
        vec3 white = vec3(.70, .82, .92); vec3 thru = mix(uSc * 2.6, uSc * .9, smoothstep(-.7, .6, N.y)); vec3 c = mix(thru, white, rim * (.55 + .45 * smoothstep(-.9, .7, N.y + .4 * N.x)));
        c += vec3(.55, .62, .68) * smoothstep(.62, .80, r) * smoothstep(.98, .88, r) * smoothstep(.1, .9, dot(normalize(N.xy + 1e-5), normalize(vec2(-.5, -.85))));
        float p = smoothstep(.02, .80, vB.x); vec3 air = mix(uCrim * .30, uCrim * .92, smoothstep(-.9, .9, N.y * .8 + .35 * z)) + vec3(.16, .015, .02) * smoothstep(.60, .86, r) * smoothstep(1., .9, r) * smoothstep(.2, -.9, N.y); c = mix(c, air + .07 * rim * white, p * (.97 - .10 * rim));
        float h = smoothstep(.30, .05, length(N.xy - vec2(.34, .46))); c += vec3(1.25, 1.2, 1.1) * h * mix(1., .42, p) * (.35 + .65 * big); c += vec3(.35) * smoothstep(.16, .03, length(N.xy - vec2(-.42, -.40))) * big;
        float al = mix(mix(.34, .95, rim), .93, p * .9) * edge; c = mix(c, uSc * 1.1, vB.w); al *= mix(1., .75, vB.w) * vB.y; if (al < .004) discard; gl_FragColor = vec4(c, al); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; let n = 0;
  return { mesh, U, begin() { n = 0; }, add(x, y, z, r, p = 0, a = 1, seed = 0, fog = 0) { if (n >= cap || a <= .002) return; aP.setXYZW(n, x, y, z, r); aQ.setXYZW(n, p, a, seed, fog); n++; }, get count() { return n; },
    commit() { g.instanceCount = n; mesh.visible = n > 0; for (const a of [aP, aQ]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } } };
}
export const TUBES = 14, RT = .58, YO = -2.70, LP = YO - YP, LCH = 20, LT = LP + LCH;      // the ring of air tubes: how many, on which radius, where they end; the way down the pipe, and through the chamber
export const tubeAngle = (k) => (k + .5) / TUBES * 2 * Math.PI;
/** how red a bubble is at height y */
export const redness = (y) => Math.pow(cl((-y - 3) / 40), .8);
/** everything the down pipe carries when its water has travelled S metres: steady, the same bubbles for ever. from / to: only this stretch of the way (s); n: how many on the whole way */
export const roof = (x) => { const r = 2.5, dx = Math.max(0, Math.abs(x - (CH.x0 + CH.x1) / 2) - ((CH.x1 - CH.x0) / 2 - r)); return CH.y1 - r + Math.sqrt(Math.max(0, r * r - dx * dx)) - .22; };
export function stream(B, { S, n = 3500, size = 1, from = 0, to = LT, chamber = true, press = 1, fade = 1, y0 = -99, y1 = 99, zMax = RD, ch = 1, lev = LC, pipe = YP }) {
  const L = chamber ? LT : LP;
  for (let i = 0; i < n; i++) { const s = fr((S / L) + hsh(i, 1) + i * .618034) * L; if (s < from || s > to) continue; const k = i % TUBES, h2 = hsh(i, 2), h3 = hsh(i, 3), h4 = hsh(i, 4), r0 = (.030 + .082 * h2 * h2 * h2 + .016 * h3) * size, a0 = tubeAngle(k), a1 = h3 * 6.283, w = sm(s, .3, 4.5);
    if (s < LP) { const y = YO - s; if (y < y0 || y > y1 || y < pipe + .05) continue; const r = r0 * squeeze(y), R1 = (RD - r0 - .03) * Math.sqrt(h4); let x = mix(Math.cos(a0) * RT, Math.cos(a1) * R1, w), z = mix(Math.sin(a0) * RT, Math.sin(a1) * R1, w); const m = .06 * sm(s, .2, 2); x += m * Math.sin(y * 1.9 + i * 2.4); z += m * Math.cos(y * 1.6 + i * 1.7); const q = Math.sqrt(x * x + z * z), lim = RD - r - .015; if (q > lim) { x *= lim / q; z *= lim / q; } if (z > zMax) continue;
      B.add(XD + x, y, z, r, redness(y) * press, fade * sm(s, 0, .12), h2, .62 * (1 - Math.exp(-Math.max(0, RD * .6 - z) * .75))); }
    else if (chamber && y0 < CH.y1) { if (hsh(i, 7) > ch * ch * 1.02) continue; const u = (s - LP) / LCH * (1 + .45 * h2), v = Math.min(1, u); if (u > 1) continue; const a = a1, side = Math.cos(a) >= 0 ? 1 : -1, reach = (side > 0 ? CH.x1 - .55 - XD : XD - CH.x0 - .5) * (.28 + .72 * h4) * ch, e = 1 - (1 - v) ** 2.2, R1 = (RD + .25) * Math.sqrt(h4), x = XD + mix(Math.cos(a1) * R1, side * reach * (.35 + .65 * Math.abs(Math.cos(a))), e), z = mix(Math.sin(a1) * R1, (-2.5 * Math.abs(Math.sin(a)) * (.2 + .8 * h3)) * ch - .12, sm(v, 0, .6)), dip = YP - .30 - .85 * (1 - h2) * Math.sin(Math.min(1, v * 2.3) * Math.PI / 2), topY = mix(-45, Math.min(lev, roof(x)) - .03, ch); let y = mix(mix(YP, dip, sm(v, 0, .34)), topY, sm(v, .22 + .1 * h3, 1) ** 1.25); const r = r0 * squeeze(y) * 1.05; if (z > .0) continue;
      B.add(x + .05 * Math.sin(v * 21 + i), y, z, r, redness(y) * press, fade * (1 - sm(v, .965, 1)), h2, .80 * (1 - Math.exp(z * .42))); } }
}
