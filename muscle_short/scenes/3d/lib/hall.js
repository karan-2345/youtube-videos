// scenes/3d/lib/hall.js -- the workshop every machine of the film stands in: a tall brick-and-plaster hall in soft daylight, steel windows, a concrete floor, a long
// oak bench with quiet things on it far behind (always out of focus). 1 unit = 10 cm. The wall in the middle is plain, so a title has a calm place.
import * as THREE from 'three';
import { NOISE, hsh } from './common.js';
import { box, cyl, merge, mesh, lathe } from './parts.js';

export const WALL_Z = -46;
export function buildHall(G, m) {
  const g = new THREE.Group(), U = { uWarm: { value: 1 }, uDim: { value: 1 } }, W = [[-27, 11.5, 15, 29], [27, 11.5, 15, 29]];      // windows: x, y of the sill, width, height
  // the wall: painted plaster, a darker band at the foot, daylight that falls off from the windows; bricks where the plaster has never been
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(220, 80, 22, 8).translate(0, 40, WALL_Z), new THREE.ShaderMaterial({ uniforms: { ...U, tG: { value: G } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform float uWarm, uDim; uniform sampler2D tG; ${NOISE}
      float win(vec2 p, vec2 c, vec2 h){ vec2 d = max(abs(p - c) - h, 0.); return exp(-dot(d, d) * .006); }
      void main(){ vec2 p = vP.xy; vec3 up = vec3(.205, .196, .176), low = vec3(.060, .082, .082); float gr = texture2D(tG, p * .021).r * .5 + texture2D(tG, p * .09).g * .5; vec3 c = mix(low, up, smoothstep(9.2, 9.5, p.y)); c *= .86 + .28 * gr; c *= mix(1., .72, smoothstep(.35, .0, abs(p.y - 9.35)));
        float l = .46 + .62 * (win(p, vec2(-27., 26.), vec2(7.5, 14.5)) + win(p, vec2(27., 26.), vec2(7.5, 14.5))) + .30 * exp(-pow((p.x) / 24., 2.) - pow((p.y - 22.) / 22., 2.)); l *= smoothstep(-6., 16., p.y) * .45 + .55; l *= smoothstep(78., 34., p.y) * .6 + .4;
        gl_FragColor = vec4(c * l * mix(vec3(.92, .98, 1.06), vec3(1.06, 1., .92), .5 * uWarm) * uDim, 1.); }` })); g.add(wall);
  // the windows: panes of bright sky behind steel bars, set into the wall
  const pane = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vU; varying vec3 vP; uniform float uDim; ${NOISE} void main(){ vec3 c = mix(vec3(.62, .66, .66), vec3(.74, .84, .94), smoothstep(.05, .9, vU.y)); float t = smoothstep(.30, .22, vU.y + .10 * fbm(vP.xy * .25)); c = mix(c, vec3(.27, .32, .29), t * .8); vec2 q = floor(vP.xy / vec2(3.75, 4.833)); c *= .92 + .12 * h21(q); gl_FragColor = vec4(c * .95 * uDim, 1.); }` });
  const bars = [], sills = []; for (const [x, y, w, h] of W) { g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, WALL_Z + .05), pane)); for (let i = 0; i <= 4; i++) bars.push(box(i % 4 ? .30 : .7, h, .5, x - w / 2 + i * w / 4, y + h / 2, WALL_Z + .3)); for (let j = 0; j <= 6; j++) bars.push(box(w, j % 6 ? .30 : .7, .5, x, y + j * h / 6, WALL_Z + .3)); sills.push(box(w + 2.4, .8, 2.2, x, y - .6, WALL_Z + 1)); }
  g.add(mesh(merge(bars), m.frame, false, false), mesh(merge(sills), m.plaster, false, true));
  // steel columns and a beam that carry the roof
  const ib = (w, h, d, t) => merge([box(w, h, t, 0, h / 2, -d / 2 + t / 2), box(w, h, t, 0, h / 2, d / 2 - t / 2), box(t, h, d, 0, h / 2, 0)]), col = []; for (const x of [-48, -12.5, 12.5, 48]) col.push(ib(2.4, 62, 2.8, .36).translate(x, 0, WALL_Z + 2.2)); col.push(box(140, 3.2, 1.2, 0, 50, WALL_Z + 2.2)); g.add(mesh(merge(col), m.frame, false, true));
  // the floor
  const fm = new THREE.MeshStandardMaterial({ color: '#3b3d3c', roughness: .82, metalness: 0, envMapIntensity: .45 }); fm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, { tG: { value: G } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tG; uniform float uDim;')
    .replace('#include <color_fragment>', `#include <color_fragment>\n { float a = texture2D(tG, vW.xz * .013).r, b = texture2D(tG, vW.xz * .07).g, c = texture2D(tG, vW.xz * .31).b; diffuseColor.rgb *= .74 + .30 * a + .16 * b + .10 * c; vec2 j = abs(fract(vW.xz / 30. + .5) - .5) * 30.; diffuseColor.rgb *= mix(.55, 1., smoothstep(.03, .14, min(j.x, j.y))); }`)
    .replace('#include <opaque_fragment>', `{ float q = exp(-pow((abs(vW.x) - 27.) / 11., 2.)) * smoothstep(-46., -20., vW.z) * smoothstep(26., -14., vW.z); outgoingLight += vec3(.060, .062, .060) * q; outgoingLight *= uDim; }\n#include <opaque_fragment>`); };
  const fl = []; for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) fl.push(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2).translate(-100 + i * 20, 0, -40 + j * 20)); const floor = mesh(merge(fl), fm, false, true); g.add(floor);
  // the long bench under the windows and what stands on it, never in focus
  const oak = [], iron = [], grey = [], dark = [], brass = []; for (const s of [-1, 1]) { oak.push(box(26, 1.1, 7, s * 27, 8.6, WALL_Z + 5.5, .15)); for (const x of [-12, 0, 12]) iron.push(box(.9, 8, .9, s * 27 + x, 4, WALL_Z + 3), box(.9, 8, .9, s * 27 + x, 4, WALL_Z + 8)); iron.push(box(25, .6, .6, s * 27, 1.8, WALL_Z + 8)); }
  for (let i = 0; i < 5; i++) grey.push(box(6.6, 1.35, 5.6, 20, 1.2 + i * 1.5, WALL_Z + 5.6, .1)); dark.push(box(4, 2.4, 3, -33, 10.4, WALL_Z + 5.4, .2), cyl(.7, 3.4, -33, 12, WALL_Z + 5.4, 'x'), box(1.4, 3.2, 3.4, -35, 11.5, WALL_Z + 5.4, .2)); for (let i = 0; i < 6; i++) grey.push(cyl(.55 + .25 * hsh(i, 1), 2 + 1.6 * hsh(i, 2), -25 + i * 1.9, 10.1 + .8 * hsh(i, 2), WALL_Z + 4 + hsh(i, 3))); brass.push(lathe([[0, 9.2], [1.5, 9.2], [1.5, 9.5], [.5, 9.9], [.4, 13.4], [0, 13.5]], 24).translate(34, 0, WALL_Z + 5), cyl(1.1, 2.1, 24, 10.3, WALL_Z + 5)); dark.push(box(5, 3.4, 3.6, 30, 11, WALL_Z + 5, .3), box(2.2, 1.6, 2.4, 19.5, 10, WALL_Z + 5, .2));
  g.add(mesh(merge(oak), m.oak, false, true), mesh(merge(iron), m.frame, false, false), mesh(merge(grey), m.grey, false, false), mesh(merge(dark), m.cast, false, false), mesh(merge(brass), m.brass, false, false));
  // two lamps on long rods
  const lamp = []; for (const x of [-20, 20]) lamp.push(cyl(.12, 24, x, 62, -24), lathe([[.5, 50.6], [4.0, 48.0], [4.15, 48.0], [.7, 50.9]], 40).translate(x, 0, -24)); g.add(mesh(merge(lamp), m.cast, false, false));
  return { group: g, U, floor };
}

/** a bench top in the foreground for the small demonstrations: oak, its top at y = 0 */
export function buildBench(m, { w = 46, d = 22, h = 1.3 } = {}) { const g = new THREE.Group(), L = []; for (let i = 0; i < 4; i++) L.push(box(w, h, d / 4 - .03, 0, -h / 2, -d / 2 + d / 8 + i * d / 4, .06)); g.add(mesh(merge(L), m.oak), mesh(merge([box(w - 2, 1.6, d - 2, 0, -h - .8, 0)]), m.frame)); return g; }
