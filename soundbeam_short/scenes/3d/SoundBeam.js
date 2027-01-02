// scenes/3d/SoundBeam.js -- directional sound: three people side by side, and only one of them hears the music. setup(ctx) -> { scene, camera, update(t), post, look }
// Colours: crimson = music you can hear, blue = ultrasound nobody hears; everything else is quiet plaster, concrete, metal, cloth and skin. Units: cm.
import * as THREE from 'three';
import { mesh, cl, mix, lin, sm, hsh } from './lib/common.js';
import { buildType } from './lib/type.js';
import { buildEnv, grainTex } from './lib/studio.js';
import { buildMats } from './lib/materials.js';
import { buildPeople, V } from './lib/people.js';
import { hairLights } from './lib/human.js';
import { buildHall } from './sets/hall.js';
import { buildEmitter, buildRippleTank } from './sets/engine.js';
import { buildLab } from './sets/lab.js';
import { buildMuseum } from './sets/museum.js';

export async function setup({ renderer, data, overlay: ov }) {
  const A = new Proxy(data.anchors, { get: (o, k) => { if (typeof k === 'string' && !(k in o)) throw new Error('no anchor ' + k); return o[k]; } }), D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };      // a shot's start and end
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 2, 4000);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');      // no NaN or Inf pixels
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), env = buildEnv(renderer), m = buildMats(G), PP = await buildPeople();
  /** the music in the beam, as loud as the listener (the camera) hears it: 0..1 */
  const hear = (t) => { const K = data.hear; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; return mix(K[i][1], K[i + 1][1], sm(t, K[i][0], K[i + 1][0])); };
  const X = { made: {}, renderer, data, A, D, st, en, G, env, m, PP, camera, B: data.beat, hear, Q };
  const SETS = { disc: 'emitter', array: 'ripple', hide: 'lab', swell: 'lab', strange: 'lab', peaks: 'lab', bend: 'lab', out: 'lab', museum: 'museum', quiet: 'museum' }; for (const [n] of CUTS) SETS[n] ||= 'hall';
  const MAKE = { emitter: buildEmitter, ripple: buildRippleTank, hall: buildHall, lab: buildLab, museum: buildMuseum }, made = X.made; let cur = null, lookNow = {}, cam = null;
  const scr = (x, y, z) => { const p = V(x, y, z).project(camera); return [540 + 540 * p.x, 960 - 960 * p.y]; };      // a point of the scene on the screen, for labels
  const type = buildType({ ov, data, A, st, en, D, scr, X });                    // titles, labels, counters (the captions are tools/captions.py)
  const setCam = (c) => { if (camera.fov !== c.fov) camera.fov = c.fov; camera.near = c.near ?? 2; camera.far = c.far ?? 4000; camera.up.set(...(c.up || [0, 1, 0])); camera.position.set(...c.p); camera.lookAt(...c.at); if (c.roll) camera.rotateZ(c.roll); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), n = SETS[s]; if (!made[n]) made[n] = await MAKE[n](X); cur = made[n]; cam = cur.cam(s, t);
    if (Q.get('cam')) { const c = Q.get('cam').split(',').map(Number); cam = { ...cam, p: c.slice(0, 3), at: c.slice(3, 6), fov: c[6] || cam.fov, up: null }; } setCam(cam);
    if (typeOnly) { type.draw(t, s); return; }                               // the lettering alone: only the camera has to be right (for labels that point at things)
    lookNow = cur.up(s, t, frameT) || {}; if (Q.get('track')) { const [w, az, el, d, f] = Q.get('track').split(','), p = PP.made[w], h = p.at('head', 0, 78, 6).multiplyScalar(p.scale).applyQuaternion(p.group.quaternion).add(p.group.position), a = az * Math.PI / 180 + p.group.rotation.y, e = el * Math.PI / 180; cam = { p: [h.x + d * Math.sin(a) * Math.cos(e), h.y + d * Math.sin(e), h.z + d * Math.cos(a) * Math.cos(e)], at: h.toArray(), fov: +f }; setCam(cam); }      // a test camera that follows somebody's head
    if (cam.dof && !lookNow.dof) lookNow.dof = cam.dof; hairLights(cur.scene, cur.amb); cur.scene.updateMatrixWorld(true);
    if (Q.get('type') !== 'none') type.draw(t, s);
  }
  window.dbg = { cam: (t) => (made[SETS[shotAt(t)]] ? made[SETS[shotAt(t)]].cam(shotAt(t), t) : null), X, get set() { return cur; }, V, THREE };
  return { get scene() { return cur.scene; }, camera, update, blurSamples: (t) => { const o = SETS[shotAt(t)]; return +(Q.get('samples') || (made[o] && made[o].samples ? made[o].samples(shotAt(t), t) : 2)); },
    post: { ss: +(Q.get('ss') || 1.25), msaa: 0, grain: .016, vignette: .20, bloom: .06, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true }, look: (t) => ({ exposure: 1.3, ...lookNow }) };
}
