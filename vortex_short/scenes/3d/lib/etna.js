// scenes/3d/lib/etna.js -- the summit of Mount Etna (real relief, tools/etna.py; the open vent on it is modelled) above a sea of cloud,
// and the box with a round hole that smoke rings come out of. Units on the mountain: 1 = 100 m, y = 0 at the vent's rim.
import * as THREE from 'three';
import { NOISE, fbm } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const SUN = V3(-.78, .30, .36).normalize();
const SKY = `uniform vec3 uSunD; uniform float uTm; ${NOISE}
  vec3 skyC(vec3 d){ float y = max(d.y, 0.); vec3 c = mix(vec3(.50, .62, .72), vec3(.055, .17, .36), pow(clamp(y * 1.9, 0., 1.), .62)); float s = max(dot(d, uSunD), 0.); c += vec3(1., .72, .48) * (.10 * pow(s, 4.) + .30 * pow(s, 24.)); return c; }`;

export async function buildEtna() {
  const j = await (await fetch('/assets/etna/etna.json')).json(), H = new Float32Array(await (await fetch('/assets/etna/height.bin')).arrayBuffer()), n = j.n, g = new THREE.Group();
  const U = { uSunD: { value: SUN }, uTm: { value: 0 } }, X0 = 164, Z0 = -375;                 // the vent, metres from the middle of the tile
  const hAt = (x, z) => { const a = Math.min(n - 2, Math.max(0, (x / j.side + .5) * (n - 1))), b = Math.min(n - 2, Math.max(0, (z / j.side + .5) * (n - 1))), i = Math.floor(a), k = Math.floor(b), u = a - i, v = b - k; return (H[k * n + i] * (1 - u) + H[k * n + i + 1] * u) * (1 - v) + (H[(k + 1) * n + i] * (1 - u) + H[(k + 1) * n + i + 1] * u) * v; };
  const top = hAt(X0, Z0), R = 460, geo = new THREE.PlaneGeometry(1, 1, R, R), P = geo.attributes.position;
  for (let q = 0; q < P.count; q++) { let u = P.getX(q) * 2, v = P.getY(q) * 2; u = Math.sign(u) * Math.abs(u) ** 2.0; v = Math.sign(v) * Math.abs(v) ** 2.0;        // finer near the vent
    const x = u * 3800, z = v * 3800, d = Math.sqrt(x * x + z * z), an = Math.atan2(z, x); let h = hAt(X0 + x, Z0 + z) - top;
    const wob = 1 + .16 * (fbm(Math.cos(an) * 2.2 + 5, Math.sin(an) * 2.2, 3) - .5) * 2, r = 62 * wob, k = d / r;                                        // a young cone with an open vent
    const cone = k < 1 ? -52 * (1 - Math.min(1, k * k * 1.02)) : -26 * (1 - Math.exp(-(d - r) / 46)); const w = Math.exp(-((d / 190) ** 3)); h = h * (1 - w) + w * cone + (1 - w) * -16;
    h += (fbm(x / 34 + 20, z / 34, 4) - .5) * 15 * Math.min(1, Math.abs(k - 1) * 1.2 + .25) + (fbm(x / 9 + 3, z / 9, 3) - .5) * 4.2 + (fbm(x / 210 + 9, z / 210 + 4, 4) - .5) * 60 * Math.min(1, d / 700); P.setXYZ(q, x / 100, h / 100, z / 100); }
  const ix = geo.index.array; for (let q = 0; q < ix.length; q += 3) { const a = ix[q + 1]; ix[q + 1] = ix[q + 2]; ix[q + 2] = a; } geo.computeVertexNormals(); { const N = geo.attributes.normal; let up = 0; for (let q = 0; q < N.count; q += 97) up += Math.sign(N.getY(q)); if (up < 0) { for (let q = 0; q < ix.length; q += 3) { const a = ix[q + 1]; ix[q + 1] = ix[q + 2]; ix[q + 2] = a; } geo.computeVertexNormals(); } }
  const land = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'varying vec3 vN, vW; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vW; ${SKY}
      void main(){ vec3 n = normalize(vN); float fw = length(fwidth(vW.xz)); vec3 g = vec3(0.); float a = .55, f = 9.; for (int i = 0; i < 5; i++) { float w = smoothstep(.5, .15, fw * f); vec2 e = vec2(.25, 0.); float h0 = vnoise(vW.xz * f); g += a * w * vec3(vnoise((vW.xz + e.xy / f) * f) - h0, 0., vnoise((vW.xz + e.yx / f) * f) - h0) * 4.; a *= .72; f *= 2.3; } n = normalize(n - g * .55);
        float r = length(vW.xz), tone = fbm(vW.xz * 3.1), t2 = fbm(vW.xz * 11. + 4.); vec3 ash = mix(vec3(.022, .023, .026), vec3(.060, .058, .058), tone) * (.7 + .6 * t2); float red = smoothstep(.56, .74, fbm(vW.xz * 2.2 + 9.)) * smoothstep(1.9, .6, r); ash = mix(ash, vec3(.13, .055, .038), red * .55);
        float sn = smoothstep(.48, .60, fbm(vW.xz * 1.9 + 2.) * .7 + t2 * .3 + .10 * n.y) * smoothstep(.74, .90, n.y) * smoothstep(1.0, 2.2, r); ash = mix(ash, vec3(.62, .67, .74), sn * .85);
        float l = max(dot(n, uSunD), 0.); vec3 c = ash * (vec3(3.6, 2.75, 2.05) * l + vec3(.34, .50, .72) * (.45 + .55 * n.y)); float d = length(vW - cameraPosition); float in_ = smoothstep(.62, .20, r) * smoothstep(-.05, -.45, vW.y); c *= 1. - .75 * in_;
        vec3 v = normalize(vW - cameraPosition); c = mix(c, vec3(.46, .57, .67), 1. - exp(-d * .012)); gl_FragColor = vec4(c, 1.); }` }));
  g.add(land);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 900., 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }',
    fragmentShader: `varying vec3 vD; ${SKY}
      void main(){ vec3 d = normalize(vD), c = skyC(d);
        if (d.y > .01) { vec2 q = d.xz / (d.y + .12); float w = fbm(q * vec2(.9, 2.4) + vec2(uTm * .01, 3.)), k = smoothstep(.50, .82, w) * smoothstep(.02, .30, d.y) * .30; c = mix(c, vec3(.92, .90, .90), k); }
        // the sea of cloud below the summit
        if (d.y < .02) { vec2 q = d.xz / max(-d.y + .022, .004) * 14.; float fade = smoothstep(-.004, -.09, d.y), h = fbm(q * .055 + 7.), h2 = fbm((q + uSunD.xz * 5.) * .055 + 7.); vec3 cl = mix(vec3(.42, .52, .64), vec3(1.05, .93, .82), clamp(.55 + (h - h2) * 5., 0., 1.)); c = mix(c, mix(vec3(.50, .62, .72), cl, fade), smoothstep(.02, -.006, d.y)); }
        gl_FragColor = vec4(c, 1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = -90; g.add(dome); return { group: g, set(t) { U.uTm.value = t; } };
}

/** a plain dark box with a round hole of the solver's size in its lid (lid at y = 0, facing +y) */
export function buildBox(env) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#6b6761', roughness: .8, metalness: 0 }), inn = new THREE.MeshStandardMaterial({ color: '#0a0b0c', roughness: 1, side: THREE.BackSide }), w = 1.35;
  const s = new THREE.Shape(); s.moveTo(-w, -w); s.lineTo(w, -w); s.lineTo(w, w); s.lineTo(-w, w); s.closePath(); const h = new THREE.Path(); h.moveTo(.5, 0); h.absarc(0, 0, .5, 0, Math.PI * 2, true); s.holes.push(h);
  const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 96 }), m); lid.rotation.x = -Math.PI / 2; lid.position.y = -.083; g.add(lid);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2 * w - .04, 2.4, 2 * w - .04), [m, m, inn, m, m, m]); body.material[2] = new THREE.MeshBasicMaterial({ visible: false }); body.position.y = -1.29; g.add(body); const b2 = new THREE.Mesh(new THREE.BoxGeometry(2 * w - .12, 2.3, 2 * w - .12), inn); b2.position.y = -1.25; g.add(b2); return g;
}
