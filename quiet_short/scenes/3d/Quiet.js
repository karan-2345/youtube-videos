// scenes/3d/Quiet.js -- "It's so quiet that you can hear your heartbeat": the quietest room on Earth.
//   lib/chamber.js  the wedge-lined room, net, chair, lamp; sound drawn as expanding shells of light
//   lib/body.js, anatomy.js, organs.js, brain.js   the glass figure, its bones, a beating heart, lungs, stomach, brain
//   lib/person.js   dressed people sculpted from the same seamless body
//   lib/echo.js     a normal room where every footstep's ring comes back from the walls (image sources)
//   lib/slit.js     the gap between two wedges with a real 2D wave simulation; the glass fibres that turn sound to heat
//   lib/float.js    the building cut open: concrete, springs, the hanging box, the city at night
//   lib/fx.js       breath, phantom sounds, the volume knob
// Shots (tools/export.py): hook room echo grow slit fiber float body head four myth end.
// The loop: in 'end' the lamp goes out, the person turns to glass and the camera lands on the hook's first frame; one
// heartbeat clock (a whole number of beats in the film) runs through everything.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, patch } from '/scenes/3d/lib/common.js';
import { buildWedges, buildNet, buildChair, buildLamp, buildBubbles, woodMaterial, SH, NSH, BOX } from '/scenes/3d/lib/chamber.js';
import { buildBody, sitPose, pose } from '/scenes/3d/lib/body.js';
import { buildAnatomy } from '/scenes/3d/lib/anatomy.js';
import { buildBrain } from '/scenes/3d/lib/brain.js';
import { buildHeart, buildGut, squeeze, HEART_C } from '/scenes/3d/lib/organs.js';
import { buildPersonKit } from '/scenes/3d/lib/person.js';
import { buildEchoRoom, EU, NSTEP, R as ROOM } from '/scenes/3d/lib/echo.js';
import { buildSlit, buildFibres } from '/scenes/3d/lib/slit.js';
import { buildFloat, F } from '/scenes/3d/lib/float.js';
import { buildWind, buildPhantom, buildKnob, buildNotebook } from '/scenes/3d/lib/fx.js';

// a non-finite or absurd pixel never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, HC = data.heart;
  const Q = new URLSearchParams(location.search), SS = Number(Q.get('ss') || 1.5), COVER = Q.has('cover');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, W / HH, 0.02, 200);
  scene.background = new THREE.Color('#0B0705');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-4) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1];
  const endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a));
  const mix3 = (a, b, u) => a.clone().lerp(b, u);
  const per = (n, t, p = 0) => Math.sin(TAU * (n * t / D + p));                 // anything that sways is periodic in D
  const beat = (t) => { const x = (t - HC.ph) / HC.per, n = Math.floor(x); return { n, s: (x - n) * HC.per }; };

  // ================================================================== the chamber
  const wedges = buildWedges(); scene.add(wedges.group);
  const net = buildNet(); scene.add(net.mesh);
  const walnut = woodMaterial(), chair = buildChair(walnut); scene.add(chair);
  const chairs = [chair]; for (let i = 0; i < 3; i++) { const c = chair.clone(); c.visible = false; scene.add(c); chairs.push(c); }
  const LAMP = V3(0.72, 2.02, -0.35), lamp = buildLamp(LAMP, 3.2); scene.add(lamp.group);
  const key = new THREE.SpotLight('#FFE6C8', 30, 16, 1.35, 0.6, 1.15); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 0.15; key.shadow.camera.far = 14; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.012; key.shadow.radius = 4;
  scene.add(key, key.target);
  const fill = new THREE.PointLight('#FFDDBE', 3, 14, 1.5), rim = new THREE.PointLight('#FFE9D2', 0, 0, 1.6), heartL = new THREE.PointLight('#FFC9A6', 0, 5, 1.8);
  const hemi = new THREE.HemisphereLight('#F2E2CC', '#5A3A26', 0.25); scene.add(fill, rim, heartL, hemi);
  const bubbles = buildBubbles(); scene.add(bubbles.group);
  // plain walls and a floor that parts, for the moment the wedges grow
  const plain = new THREE.Group(); scene.add(plain);
  { const pm = patch(new THREE.MeshStandardMaterial({ color: '#E3D7C6', roughness: 0.95 }), { vHead: 'varying vec3 vWP;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;' }, fHead: 'varying vec3 vWP;', frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.9 + 0.1 * fbm(vWP.xy * 2. + vWP.zz * 1.7); diffuseColor.rgb = mix(vec3(0.030, 0.018, 0.011), diffuseColor.rgb, smoothstep(-0.05, -0.02, vWP.y));   // the pit under the floor is dark' } });
    const w = wedges, dx = 2 * w.X, dy = w.Y1 - w.Y0, dz = w.Z1 - w.Z0, zc = (w.Z0 + w.Z1) / 2, yc = (w.Y0 + w.Y1) / 2;
    const pl = (a, b, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(a, b), pm); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; plain.add(m); };
    pl(dx, dy, 0, yc, w.Z0 + 0.012, 0, 0); pl(dz, dy, -w.X + 0.012, yc, zc, 0, Math.PI / 2); pl(dz, dy, w.X - 0.012, yc, zc, 0, -Math.PI / 2); pl(dx, dz, 0, w.Y1 - 0.012, zc, Math.PI / 2, 0); pl(dx, dz, 0, w.Y0 - 0.01, zc, -Math.PI / 2, 0); }
  const plankM = patch(new THREE.MeshStandardMaterial({ roughness: 0.42 }), { vHead: 'varying vec4 vPk;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vPk = vec4(position.x, position.z, (modelMatrix * vec4(position, 1.)).z, modelMatrix[0][0]);' },
    fHead: 'varying vec4 vPk; float gPk;', frag: { '#include <color_fragment>': `#include <color_fragment>
      { float id = floor((2.5 - vPk.z) / 0.2) + (vPk.w > 0. ? 0. : 37.), jn = 0.5 * (h21(vec2(id, 7.)) - .5) * 2.4, sd = step(jn, vPk.x), tone = h21(vec2(id * 1.7 + 3., sd * 5. + 1.));
        float bend = 0.02 * vnoise(vec2(vPk.x * 1.1 + tone * 30., tone * 9.)), y = vPk.y + bend, cath = abs(y - 0.03 * (tone - .5)) * 26. - 0.5 * vPk.x * (tone - .5);
        float gr = vnoise(vec2(vPk.x * 1.3 + tone * 40., y * 95. + tone * 90.)), ring = vnoise(vec2(cath * 2.2 + tone * 20., vPk.x * 0.35 + tone * 7.)), pore = vnoise(vec2(vPk.x * 22. + tone * 70., y * 520.)); gPk = pore;
        vec3 w = mix(vec3(0.150, 0.082, 0.046), vec3(0.345, 0.205, 0.122), 0.30 * tone + 0.32 * gr + 0.38 * ring) * (0.78 + 0.36 * pore);
        float e = min(0.098 - abs(vPk.y), abs(vPk.x - jn)); w *= 0.3 + 0.7 * smoothstep(0.0004, 0.0028, e); diffuseColor.rgb = w; }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor += 0.22 * (gPk - 0.5);' } });
  const planks = []; { const pg = new THREE.BoxGeometry(3.0, 0.03, 0.196); for (let k = 0; k < 30; k++) for (const s of [-1, 1]) { const m = new THREE.Mesh(pg, plankM); m.castShadow = m.receiveShadow = true; m.position.set(s * 1.5, -0.03, 2.4 - k * 0.2); m.rotation.y = s > 0 ? 0 : Math.PI; plain.add(m); planks.push([m, s, k]); } }

  // ================================================================== the glass figure
  const B = buildBody({ glass: '#F6E3CB', lung: '#F0B795', fat: '#FFD9B0' }, mulberry(3), { h: 0.0046 });
  const bonesA = buildAnatomy(B), heart = buildHeart(), gut = buildGut(), wind = buildWind(B.lungSDF);
  const onBone = (obj, bone, J) => { const g = new THREE.Group(); g.position.set(-J[0], -J[1], -J[2]); g.add(obj); B.bones[bone].add(g); return g; };
  onBone(heart.mesh, 'chest', [0, 1.22, 0]); onBone(gut.group, 'spine', [0, 1.06, 0]); onBone(wind.mesh, 'chest', [0, 1.22, 0]);
  scene.add(B.root);
  bonesA.bones.find((m) => m.name === 'head').visible = false;          // a glass face with a brain, not a skull
  const brain = buildBrain().make();
  brain.mesh.scale.set(0.135, 0.135, 0.148); brain.mesh.position.set(0, 1.648, -0.012); onBone(brain.mesh, 'head', [0, 1.56, 0]);
  const heartW = V3(0, 0, 0);

  // ================================================================== people
  const kit = buildPersonKit();
  const man = kit.make({ sweater: '#DCCDB8', trousers: '#5C4232', shoe: '#3A2417', skin: '#D2A88C', hair: '#2A1A11' });
  const ppl4 = [man, kit.make({ sweater: '#8F674B', trousers: '#CDBDA6', shoe: '#3A2416', skin: '#8C6149', hair: '#17100C', iris: '#3A2416' }),
    kit.make({ woman: true, sweater: '#E9DECD', trousers: '#6B4B36', shoe: '#4A3022', skin: '#E0BDA4', hair: '#6A432A' }), kit.make({ woman: true, sweater: '#7A5239', trousers: '#C6B49B', shoe: '#2A1A11', skin: '#BC917A', hair: '#1E130D', bob: 0.02 })];
  const rep = kit.make({ woman: true, sweater: '#B9977A', trousers: '#4E372A', shoe: '#2A1A11', skin: '#DDB79E', hair: '#4A2E1E', bob: 0.06, narrow: 0.76 });
  for (const p of [...ppl4, rep]) scene.add(p.root);
  const book = buildNotebook(); rep.bones.pelvis.add(book);
  const phantoms = [0, 1, 2].map((i) => { const p = buildPhantom(); p.U.uSeed.value = 3.7 * i + 1; scene.add(p.mesh); return p; });
  const knob = buildKnob(); scene.add(knob.group);

  // ================================================================== the other sets
  const room = buildEchoRoom(), slit = buildSlit(), fibres = buildFibres(), flo = buildFloat();
  for (const s of [room, slit, fibres, flo]) scene.add(s.group);
  const net2 = buildNet(); net2.mesh.geometry = new THREE.PlaneGeometry(4.6, 3.1).rotateX(-Math.PI / 2); net2.mesh.position.set(0, 0, -1.6); flo.hung.add(net2.mesh);

  // ================================================================== sound as light
  const setShell = (i, c, r, w, a) => { SH.uShellC.value[i].copy(c); SH.uShell.value[i].set(r, w, a, 0); };
  function shells(t, amp, bub = 1, speed = 2.3) {
    const b = beat(t);
    for (let i = 0; i < NSH; i++) {
      const lub = i % 2 === 0, age = b.s + (i >> 1) * HC.per - (lub ? 0.02 : 0.32);
      const r = Math.max(0, age) * speed, a = age < 0 ? 0 : (lub ? 1 : 0.5) * Math.exp(-r * 0.42) * Math.min(1, age / 0.05) * (1 - ramp(r, 2.4, 3.9));
      setShell(i, heartW, r, 0.07 + 0.03 * r, a * amp);
      bubbles.set(i, heartW, r, a * amp * bub * 0.55 * (1 - ramp(r, 1.2, 2.2)));
    }
  }
  const noShells = () => { for (let i = 0; i < NSH; i++) { setShell(i, heartW, 0, 0.1, 0); bubbles.set(i, heartW, 0, 0); } };

  // footsteps in the normal room: slow motion, one every STEP seconds, the first on "every step"
  const STEP = 1.2, C_SOUND = 2.5, walkZ = (t) => -2.55 + 0.6 * (t - startOf('echo')), stepAt = (k) => A.step + 0.02 + (k - 1) * STEP;
  const lampK = V3(0.72, 2.02, -0.35);

  // ================================================================== cameras
  const cam = (pos, tgt, fov, dof) => ({ pos, tgt, fov, dof });
  const path = (t, keys) => {                       // [time, pos, target, fov]; eased between keys
    if (t <= keys[0][0]) return cam(keys[0][1].clone(), keys[0][2].clone(), keys[0][3]);
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, p, g, f] = keys[i - 1], [b, q, h, e] = keys[i], u = ramp(t, a, b, (x) => x * x * (3 - 2 * x)); return cam(mix3(p, q, u), mix3(g, h, u), lerp(f, e, u)); }
    const l = keys[keys.length - 1]; return cam(l[1].clone(), l[2].clone(), l[3]);
  };
  const P0 = V3(0.5, 1.2, 2.62), G0 = V3(0.02, 1.0, -0.1);
  const camF = {
    hook: (t) => { const u = ramp(t, 0.5, A.heartbeat + 0.6), v = ramp(t, A.inner - 0.45, endOf('hook') + 0.5), drift = V3(-0.05 * t, 0, -0.045 * t);
      const p1 = V3(0.34, 1.1, 1.95), g1 = V3(0.0, 1.0, 0), p2 = V3(0.24, 0.93, 1.02), g2 = V3(0.01, 0.79, 0.0);
      return cam(mix3(mix3(P0.clone().add(drift.multiplyScalar(1 - u)), p1, u), p2, v), mix3(mix3(G0, g1, u), g2, v), lerp(48, 42, u)); },
    room: (t) => { const u = ramp(t, startOf('room') - 0.8, endOf('room') + 0.8, ease.linear), s = u * u * (3 - 2 * u); return cam(V3(lerp(-1.55, 0.75, s), lerp(1.75, 1.25, s), lerp(4.6, 5.2, s)), V3(lerp(0.12, -0.5, s), lerp(1.2, 1.12, s), -0.6), lerp(44, 41, s)); },
    echo: (t) => { const u = lin(t, startOf('echo') - 0.5, endOf('echo') + 0.5), s = u * u * (3 - 2 * u); return cam(V3(lerp(0.75, -0.45, s), lerp(4.6, 4.05, s), lerp(4.5, 4.75, s)), V3(0, 0.25, lerp(-1.35, -0.85, s)), lerp(45, 43, s)); },
    grow: (t) => path(t, [[startOf('grow') - 0.4, V3(-0.62, 1.5, 3.35), V3(0.05, 1.42, -2), 50], [A.deepw + 0.5, V3(-0.2, 1.5, 2.55), V3(0.05, 1.4, -2), 50], [endOf('grow') + 0.35, V3(0.62, 1.78, -1.2), V3(0.32, 1.76, -3.2), 42]]),
    slit: (t) => { const u = lin(t, startOf('slit') - 0.2, endOf('slit') + 0.2), v = u * (0.75 + 0.25 * u), y = lerp(9.15, 4.35, v), a = u * u * (3 - 2 * u);        // it follows the wave down
      const c = cam(V3(lerp(-1.2, 0.9, a), y + lerp(0.7, -0.15, a), lerp(8.8, 6.6, a)), V3(lerp(-0.1, 0.02, a), y, 0), lerp(40, 36, a)); c.dof = { focus: c.pos.distanceTo(c.tgt), range: 0.5, max: 7 }; return c; },
    fiber: (t) => { const u = lin(t, startOf('fiber') - 0.1, endOf('fiber') + 0.1); return cam(V3(lerp(-0.7, 0.5, u), lerp(1.1, -0.5, u), lerp(9.4, 6.6, u)), V3(0, lerp(0.3, -0.3, u), 0), 44, { focus: lerp(8.9, 6.6, u), range: 1.3, max: 6 }); },
    float: (t) => path(t, [[startOf('float') - 0.3, V3(0.9, 0.9, 9.8), V3(0.25, 0.6, -1), 42], [A.springs + 0.15, V3(1.55, -1.35, 4.3), V3(2.15, -2.05, -0.3), 40], [A.springs + 0.75, V3(1.75, -1.25, 4.4), V3(2.35, -1.95, -0.3), 40], [A.concrete + 0.35, V3(2.6, 1.0, 5.8), V3(3.75, 0.9, -0.3), 40], [A.city + 0.15, V3(1.0, 3.9, 27.0), V3(0, 0.95, -1), 41], [endOf('float') + 0.4, V3(0.2, 3.5, 25.4), V3(0, 0.95, -1), 41]]),
    body: (t) => { const c = path(t, [[startOf('body') - 0.3, V3(-0.95, 1.22, 1.75), V3(0.0, 1.0, 0), 42], [A.inside + 0.1, V3(-0.42, 1.02, 1.12), V3(0.0, 0.93, 0), 38], [A.thumps + 0.02, V3(-0.1, 0.92, 0.56), V3(0.008, 0.86, 0.02), 35], [A.lungs - 0.12, V3(-0.05, 0.91, 0.54), V3(0.01, 0.855, 0.02), 35], [A.wind + 0.05, V3(0.3, 1.02, 0.98), V3(0, 0.965, 0.03), 37], [A.stom + 0.1, V3(0.2, 0.87, 0.6), V3(0.03, 0.735, 0.03), 35], [A.joints - 0.2, V3(0.36, 0.76, 0.74), V3(0.06, 0.66, 0.15), 36], [A.joints + 0.3, V3(0.52, 0.72, 0.86), V3(0.125, 0.5, 0.36), 34], [endOf('body') + 0.3, V3(0.5, 0.7, 0.8), V3(0.125, 0.49, 0.36), 34]]); return c; },
    head: (t) => { const u = lin(t, startOf('head') - 0.3, endOf('head') + 0.5), s = u; return cam(V3(lerp(0.72, 0.5, s), lerp(1.36, 1.31, s), lerp(0.5, 0.66, s)), V3(0.008, lerp(1.17, 1.175, s), 0.04), 41); },
    four: (t) => path(t, [[startOf('four') - 0.4, V3(-0.6, 3.0, 4.7), V3(0.0, 0.72, -0.45), 38], [endOf('four') + 0.4, V3(0.4, 2.7, 4.25), V3(0.0, 0.74, -0.45), 38]]),
    myth: (t) => path(t, [[startOf('myth') - 0.4, V3(1.25, 1.2, 2.55), V3(0.0, 0.98, -0.1), 42], [endOf('myth') + 0.4, V3(-0.75, 1.32, 2.75), V3(0.0, 1.0, -0.1), 42]]),
    end: (t) => { const c = path(t, [[startOf('end') - 0.3, V3(0.95, 1.42, 4.1), V3(0.0, 1.12, -0.3), 46], [A.light + 0.5, V3(0.52, 1.21, 2.68), V3(0.02, 1.0, -0.1), 48], [D, P0, G0, 48]]); return c; },
  };
  const RC = Q.get('cam') ? Q.get('cam').split(',').map(Number) : null;       // ?cam=px,py,pz,tx,ty,tz,fov for close looks
  const cameraFor = (s, t) => (RC ? cam(V3(RC[0], RC[1], RC[2]), V3(RC[3], RC[4], RC[5]), RC[6] || 30) : (camF[s] || camF.hook)(t));

  // ================================================================== type
  const T = {}, el = (k, html, cls) => (T[k] = ov.el(html, 't ' + cls));
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(a <= 0 ? 1 : ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b)));
  const put = (k, t, a, b, x, y, anchor = 'c', f = 0.25) => { const o = fadeWin(t, a, b, f); if (o > 0.003) ov.place(T[k], x, y, { anchor, opacity: o, dy: (1 - ramp(t, a, a + 0.35, ease.out)) * (a <= 0 ? 0 : 14) }); return o; };
  T.plate = ov.el('', 'plate');
  el('hk1', "THE WORLD'S", 'mid2'); el('hk2', 'QUIETEST ROOM', 'title'); T.hk2.style.fontSize = '112px';
  el('ro1', 'MINNEAPOLIS, USA', 'mid2');
  el('dB', '0', 'big'); el('dBu', 'DECIBELS', 'lab2');
  const ticks = [[30, 'WHISPER'], [0, 'FAINTEST<br>SOUND YOU<br>CAN HEAR'], [-24.9, 'THIS ROOM']];
  ticks.forEach(([, s], i) => { el('tk' + i, s, 'lab2'); T['tk' + i].style.textAlign = 'left'; });
  const scaleL = ov.line('#F3ECE0', 5), scaleM = ov.dot('#F3ECE0', 15), tickL = ticks.map(() => ov.line('#F3ECE0', 4)), lead = ov.line('#F3ECE0', 3), leadD = ov.dot('#F3ECE0', 8);
  el('ec1', 'EVERY STEP ECHOES', 'mid2'); el('ec2', 'SOUND SLOWED DOWN', 'lab2'); el('gr1', 'FIBERGLASS WEDGES', 'mid2');
  el('sl1', 'ONE SOUND WAVE', 'mid2'); el('fi1', 'HEAT', 'big'); el('fl1', 'SPRINGS', 'mid2'); el('fl2', 'CONCRETE', 'mid2'); el('fl2b', '30 CM THICK', 'lab2'); el('fl3', 'NOISE STAYS OUT', 'mid2');
  el('bo1', 'HEART', 'title'); el('bo2', 'LUNGS', 'title'); el('bo3', 'STOMACH', 'title'); el('bo4', 'JOINTS', 'title');
  el('he1', 'BRAIN VOLUME', 'mid2'); el('fo1', '3 OUT OF 4', 'big'); el('fo1b', 'HEARD SOUNDS THAT WEREN\'T THERE', 'label'); el('fo2', '4 MINUTES', 'mid2');
  el('my1', '<span class="strk">45 MINUTES</span>', 'title'); el('my2', '3 HOURS', 'big'); el('myc', '0:00', 'mid2');
  const hideSvg = () => { for (const l of [scaleL, scaleM, ...tickL, lead, leadD]) l.setAttribute('opacity', 0); };
  const leader = (from, w, o) => { const s = toScreen(w, camera); lead.setAttribute('points', `${from[0]},${from[1]} ${s.x.toFixed(1)},${s.y.toFixed(1)}`); lead.setAttribute('opacity', o); leadD.setAttribute('cx', s.x.toFixed(1)); leadD.setAttribute('cy', s.y.toFixed(1)); leadD.setAttribute('opacity', o); };
  const clock = (m) => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

  function overlay(t, s) {
    if (RC) return;
    for (const k in T) T[k].style.opacity = 0;
    hideSvg(); if (COVER) { if (Q.get('cover') !== '0') return; }
    if (s === 'hook') { const o = put('hk1', t, 0, 2.95, 540, 318, 'c', 0.35); put('hk2', t, 0, 2.95, 540, 432, 'c', 0.35); T.plate.style.opacity = 0.55 * o; }
    if (s === 'end') { const a = D - 0.0001; void a; }
    if (s === 'room') {
      const e = endOf('room'), a = A.farq - 0.15, o = fadeWin(t, a, e, 0.3); put('ro1', t, A.minn - 0.1, A.farq, 540, 330);
      T.plate.style.opacity = 0.5 * Math.max(o, fadeWin(t, A.minn - 0.1, A.farq + 0.3));
      if (o > 0) {
        const v = lerp(38, -24.9, ramp(t, a + 0.25, A.earw + 0.55, (x) => x * x * (3 - 2 * x))), X = 128, y = (d) => lerp(560, 1190, (38 - d) / 62.9);
        ov.place(T.dB, 540, 330, { anchor: 'c', opacity: o }); T.dB.textContent = (v < 0 ? '−' : '') + Math.abs(v).toFixed(v < -24 ? 1 : 0); ov.place(T.dBu, 540, 452, { anchor: 'c', opacity: o });
        scaleL.setAttribute('points', `${X},${y(38)} ${X},${y(-24.9)}`); scaleL.setAttribute('opacity', o * 0.9); scaleM.setAttribute('cx', X); scaleM.setAttribute('cy', y(v)); scaleM.setAttribute('opacity', o);
        ticks.forEach(([d], i) => { const q = o * (0.45 + 0.55 * ramp(Math.abs(v - d), 9, 0)) * (d < -1 ? ramp(v, -8, -20) : 1); tickL[i].setAttribute('points', `${X - 16},${y(d)} ${X + 22},${y(d)}`); tickL[i].setAttribute('opacity', q); if (q > 0.01) ov.place(T['tk' + i], X + 40, y(d), { anchor: 'l', opacity: q }); });
      } }
    if (s === 'echo') { const o = put('ec1', t, A.step - 0.1, endOf('echo') - 0.1, 540, 330); T.plate.style.opacity = 0.62 * o; put('ec2', t, A.step + 0.5, endOf('echo') - 0.1, 540, 1560); }
    if (s === 'grow') { const o = put('gr1', t, A.deepw - 0.05, endOf('grow') + 0.4, 540, 330); T.plate.style.opacity = 0.5 * o; }
    if (s === 'slit') { const o = put('sl1', t, startOf('slit') + 0.15, A.bounces + 0.1, 540, 330); T.plate.style.opacity = 0.45 * o; }
    if (s === 'fiber') { const o = put('fi1', t, A.heat - 0.12, endOf('fiber') + 0.4, 540, 420); T.plate.style.opacity = 0.4 * o; }
    if (s === 'float') { let o = put('fl1', t, A.springs - 0.05, A.concrete - 0.35, 540, 400); if (o > 0) leader([540, 462], V3(1.45, -2.02, -0.2), o);
      const q = put('fl2', t, A.concrete - 0.1, A.city - 0.35, 540, 380); put('fl2b', t, A.concrete + 0.05, A.city - 0.35, 540, 468); if (q > 0) leader([540, 510], V3(3.98, 1.15, 0), q); o = Math.max(o, q);
      o = Math.max(o, put('fl3', t, A.cant - 0.1, endOf('float') + 0.4, 540, 330)); T.plate.style.opacity = 0.55 * o; }
    if (s === 'body') { T.plate.style.opacity = 0.62 * fadeWin(t, A.thumps - 0.05, endOf('body') + 0.4); put('bo1', t, A.thumps - 0.05, A.lungs - 0.08, 540, 360); put('bo2', t, A.lungs - 0.02, A.stom - 0.15, 540, 360); put('bo3', t, A.stom - 0.05, A.joints - 0.35, 540, 360); put('bo4', t, A.joints - 0.12, endOf('body') + 0.4, 540, 360); }
    if (s === 'head') put('he1', t, A.turnup - 0.1, endOf('head') + 0.4, 540, 330);
    if (s === 'four') { const o = put('fo1', t, A.three4 - 0.05, endOf('four') + 0.4, 540, 340); put('fo1b', t, A.heard - 0.1, A.fourmin - 0.1, 540, 470); put('fo2', t, A.fourmin - 0.02, endOf('four') + 0.4, 540, 490); T.plate.style.opacity = 0.55 * o; }
    if (s === 'myth') { const cl = myClock(t); const o = put('my1', t, A.m45 - 0.08, A.h3 - 0.25, 540, 360); T.my1.firstChild.style.setProperty('--k', ramp(t, A.reporter - 0.35, A.reporter + 0.1, ease.out)); const q = put('my2', t, A.h3 - 0.08, endOf('myth') + 0.4, 540, 380);
      const c = fadeWin(t, startOf('myth') + 0.3, endOf('myth') + 0.4, 0.3); T.myc.textContent = clock(cl); if (c > 0) ov.place(T.myc, 540, q > 0.01 ? 520 : 480, { anchor: 'c', opacity: c * 0.92 }); T.plate.style.opacity = 0.55 * Math.max(o, q, c); }
  }
  const myClock = (t) => (t < A.reporter ? 45 * ramp(t, startOf('myth') + 0.4, A.m45 + 0.5, (x) => x * x * (3 - 2 * x)) : 45 + 135 * ramp(t, A.reporter, A.h3 + 0.15, (x) => x * x * (3 - 2 * x)));

  // ================================================================== one frame
  const DARK = { key: 0.9, fill: 0.25, rim: 0.9, hemi: 0.09, net: 0.1, namb: 0.03 }, LIT = { key: 13, fill: 2.6, rim: 0.7, hemi: 0.3, net: 5, namb: 0.12 };
  function lightRoom(on, dimK = 1) {
    const m = (k) => lerp(DARK[k], LIT[k], on) * (on > 0.01 ? lerp(1, dimK, on) : 1);
    lamp.U.uOn.value = on * dimK; key.intensity = m('key'); fill.intensity = m('fill'); rim.intensity = m('rim'); hemi.intensity = m('hemi'); net.U.uLight.value = m('net'); net.U.uAmb.value = m('namb');
    key.position.copy(LAMP); key.target.position.set(LAMP.x - 0.22, 0, LAMP.z); key.angle = 1.35; fill.position.copy(LAMP).add(V3(0, 0.1, 0)); rim.position.set(-1.4, 1.9, -1.9); net.U.uLamp.value.copy(LAMP); key.color.set('#FFE6C8'); key.shadow.camera.far = 9; key.decay = 1.15;
    if (on > 0.003) { heartL.position.set(-0.7, 1.75, 1.7); heartL.intensity = 2.6 * on * dimK; }        // the light the pale nets and people throw back onto a face
  }
  const shadowRes = (n, nb) => { key.shadow.normalBias = nb; if (key.shadow.mapSize.x === n) return; key.shadow.mapSize.set(n, n); key.shadow.map?.dispose(); key.shadow.map = null; };   // finer for the one close portrait
  let shot = 'hook', dofNow = null, dissolve = null;
  const opac = (p, o) => p.fade(o);

  function update(t, { frameT = t } = {}) {
    shot = shotAt(frameT); const s = shot; dissolve = null; if (s !== 'myth') shadowRes(2048, 0.012);
    const chamberShot = ['hook', 'room', 'grow', 'body', 'head', 'four', 'myth', 'end'].includes(s);
    wedges.group.visible = chamberShot; net.mesh.visible = chamberShot; lamp.group.visible = chamberShot || s === 'float'; plain.visible = s === 'grow'; wedges.faces.front.visible = false; wedges.U.uGrow.value = 1; wedges.U.uAmb.value = 1;
    room.group.visible = s === 'echo'; slit.group.visible = s === 'slit'; fibres.group.visible = s === 'fiber'; flo.group.visible = s === 'float'; knob.group.visible = false;
    for (const p of [...ppl4, rep]) p.root.visible = false; for (const p of phantoms) p.mesh.visible = false;
    chairs.forEach((c, i) => { c.visible = (chamberShot && s !== 'grow' && i === 0) || s === 'four' || (s === 'float' && i === 0); c.position.set(0, 0, 0); c.rotation.y = 0; }); lamp.group.position.set(0, 0, 0);
    heartL.intensity = 0; B.root.visible = false; noShells(); lightRoom(0);

    const b = beat(t), sq = squeeze(b.s, HC.per), breath = 0.5 - 0.5 * Math.cos(TAU * 17 * t / D);
    const glass = (o) => {                 // the glass figure, `o` how much of it is there
      B.root.visible = o > 0.003; if (!B.root.visible) return;
      const kn = s === 'body' ? 0.32 * ramp(t, A.joints - 0.1, A.joints + 0.28) - 0.2 * ramp(t, A.joints + 0.32, A.joints + 0.7) : 0;
      sitPose(B, t, { breath, look: 0.05 * per(9, t), nod: 0.04, knee: kn }); B.carry(HEART_C, 'chest', heartW);
      heart.mesh.visible = o > 0.05; heart.U.uSq.value = sq.sq; heart.U.uAt.value = sq.at; heart.U.uGlow.value = (0.25 + 0.9 * sq.sq) * o; heart.U.uA.value = o * (1 - (s === 'body' ? 0.8 * ramp(t, A.stom - 0.2, A.stom + 0.15) + 0.0 : 0));
      if (o > 0.02) { heartL.position.copy(heartW).add(V3(0, 0.02, 0.12)); heartL.intensity = (0.25 + 0.9 * sq.sq) * o; }
      B.mats.u.uAlpha.value = o; B.mats.ub.uAlpha.value = 0.22 * o; brain.mesh.visible = o > 0.05;
      const bA = s === 'body', inn = s === 'hook' ? ramp(t, A.inner - 0.1, A.inner + 0.5) * (1 - 0) : 0;
      const hl = bA ? ramp(t, A.lungs - 0.15, A.lungs + 0.25) * (1 - ramp(t, A.stom - 0.2, A.stom + 0.2)) : 0, hs = bA ? ramp(t, A.stom - 0.15, A.stom + 0.2) * (1 - ramp(t, A.joints - 0.3, A.joints + 0.1)) : 0, hh = bA ? ramp(t, A.inside, A.thumps) * (1 - ramp(t, A.lungs - 0.1, A.lungs + 0.3)) : 0, hj = bA ? ramp(t, A.joints - 0.25, A.joints + 0.15) : 0;
      B.lungU.uGlow.value = 0.26 + 0.6 * inn + 0.75 * hl - 0.2 * hh; B.lungU.uAlpha.value = o; B.awMat.uniforms.uAlpha.value = (0.3 + 0.4 * inn + 0.45 * hl - 0.2 * hh) * o;
      bonesA.boneU.uAlpha.value = (0.42 - 0.24 * hh - 0.1 * hl + 0.75 * hj) * o; bonesA.boneU.uSolid.value = hj;
      gut.U.uA.value = o; gut.U.uGlow.value = 0.25 + 0.75 * inn + 0.75 * hs; gut.U2.uGlow.value = 0.15 + 0.35 * inn + 0.2 * hs; gut.U.uChurn.value = 0.5 + 1.1 * hs + 0.5 * inn; gut.U.uPh.value = (39 * t / D) % 1; gut.bubbles(39 * 2 * t / D, (0.5 + 0.5 * inn + 0.6 * hs) * o);
      wind.U.uT.value = t; wind.U.uA.value = hl * 1.1 + 0.6 * inn; wind.mesh.visible = wind.U.uA.value > 0.01;
      const kp = B.carry([0.1, 0.505, 0.02], 'shinL', V3(0, 0, 0)), ck = bA ? Math.max(0, 1 - Math.abs(t - A.joints - 0.12) / 0.16) + 0.8 * Math.max(0, 1 - Math.abs(t - A.joints - 0.36) / 0.12) : 0; bonesA.boneU.uHot.value.set(kp.x, kp.y, kp.z, ck * 1.6);
      const hb = s === 'head' ? ramp(t, A.turnup - 0.1, A.volume + 0.5) : 0; brain.U.uTime.value = t * 0.8; brain.U.uWarm.value = 0.05 + 0.28 * hb; brain.U.uCool.value = 0.12 + 0.2 * hb; brain.U.uSpark.value = 0.25 + 1.5 * hb; brain.U.uDiffuse.value = 0.45 + 0.25 * (s === 'head' ? 1 : 0); brain.U.uAlpha.value = o;
    };

    if (s === 'hook') { glass(1); shells(t, 1); }
    else if (s === 'room') {
      lightRoom(1); man.root.position.set(0, 0, 0); man.root.rotation.y = 0; opac(man, 1); sitPose(man, t, { breath, look: 0.3 * Math.sin((t - 5) * 0.55), nod: 0.02 - 0.05 * Math.sin((t - 5) * 0.4) });
    } else if (s === 'echo') { key.decay = 1.6;
      const z = walkZ(t), ph = Math.PI / 2 + Math.PI * (t - A.step - 0.02) / STEP; opac(man, 1); man.root.position.set(0.05, 0, z); man.root.rotation.y = 0; pose(man, t, { walk: 1, phase: ph, idle: 0 });
      for (let i = 0; i < NSTEP; i++) { const base = Math.floor((t - A.step - 0.02) / STEP) + 1, k = base - i, tk = stepAt(k), age = t - tk, on = k >= 1 && age >= 0, r = age * C_SOUND; EU.uStep.value[i].set(0.05 + (k % 2 ? 0.1 : -0.1), walkZ(tk) + 0.42, Math.max(r, 0), on ? Math.min(1, age / 0.06) * Math.exp(-age * 0.42) * (1 - ramp(age, 2.6, 4)) * (i === 0 || k === 1 ? 1 : 0.8) : 0); }
      key.position.set(-4.2, 3.7, 0.9); key.target.position.set(0.7, 0, -1.2); key.angle = 0.75; key.color.set('#FFEBD2'); key.intensity = 175; key.shadow.camera.far = 14; fill.position.set(0.4, 2.7, 0.4); fill.intensity = 7; hemi.intensity = 0.62; rim.position.set(1.2, 2.4, 2.6); rim.intensity = 4;
    } else if (s === 'grow') {
      const g = lin(t, A.walls + 0.25, A.deepw + 0.75); wedges.U.uGrow.value = g; lightRoom(1); hemi.intensity = lerp(0.62, 0.3, g); fill.intensity = lerp(6, 3, g);
      opac(man, 1); man.root.position.set(-0.78, 0, -0.75); man.root.rotation.y = Math.PI - 0.35; pose(man, t, { walk: 0, idle: 0.6, breath }); man.bones.head.rotateY(0.55 * Math.sin((t - A.walls) * 1.5)); man.bones.head.rotateX(-0.22 * ramp(t, A.covered, A.deepw + 0.4)); man.root.updateMatrixWorld(true);
      for (const [m, sd, k] of planks) { const u = ramp(t, A.walls + 0.05 + k * 0.022, A.walls + 1.0 + k * 0.022, ease.inOut); m.position.x = sd * (1.5 + 3.1 * u); m.visible = u < 0.999; }
      net.U.uA.value = ramp(t, A.covered - 0.1, A.covered + 0.6);
    } else if (s === 'slit') { key.decay = 1.6;
      slit.sim.to(lerp(0, 490, lin(t, startOf('slit') + 0.1, endOf('slit')))); slit.U.uAmp.value = 1.2 + 3.2 * lin(t, A.bounces - 0.4, endOf('slit')); slit.U.uHeat.value = 1;
      key.position.set(-5, 14, 9); key.target.position.set(0.5, 4.5, -1); key.angle = 0.7; key.intensity = 900; key.shadow.camera.far = 30; fill.position.set(4, 7, 9); fill.intensity = 16; hemi.intensity = 0.16; rim.position.set(0, 12, -3); rim.intensity = 60;
    } else if (s === 'fiber') {
      const u = lin(t, startOf('fiber') - 0.1, endOf('fiber')); fibres.U.uT.value = t; fibres.U.uFront.value = ramp(t, startOf('fiber') - 0.2, A.heat + 0.1, ease.linear) * 0.95; fibres.U.uShake.value = 1.25 * (1 - ramp(t, A.heat - 0.5, A.heat + 0.35)); fibres.U.uWarm.value = ramp(t, startOf('fiber') + 0.3, A.heat + 0.25); void u;
    } else if (s === 'float') {
      const f0 = startOf('float'), n = t - f0; lightRoom(1);
      const amp = 0.35 + 0.65 * ramp(t, A.city - 0.6, A.city), sx = amp * 0.03 * (Math.sin(n * 31) + 0.5 * Math.sin(n * 47 + 1)), sy = amp * 0.022 * Math.sin(n * 38 + 0.6); flo.set(sx, sy);
      flo.bus.position.set(-13 + (t - A.city + 1.3) * 7.2, flo.GY, -9.6); [[1, -6.5, 14], [1, 8.6, -30], [-1, -7.4, 26]].forEach(([d, v, x0], i) => { flo.cars[i].position.set(x0 + v * n, flo.GY, i === 1 ? -11 + 1.6 : -12.9); flo.cars[i].rotation.y = v > 0 ? 0 : Math.PI; void d; });
      const zc = -1.75; chair.position.set(0, 0, zc); lamp.group.position.set(-0.2, 0, zc + 0.3); opac(man, 1); man.root.position.set(0, 0, zc); man.root.rotation.y = 0; sitPose(man, t, { breath, look: 0.15 * Math.sin(n), nod: 0.03 });
      key.position.set(LAMP.x - 0.2, LAMP.y, LAMP.z + zc + 0.3); key.target.position.set(0.3, 0, zc - 0.05); fill.position.copy(key.position); net2.U.uLamp.value.copy(key.position); net2.U.uLight.value = 5; net2.U.uAmb.value = 0.1; key.intensity = 10; fill.intensity = 2.4; rim.position.set(-3, 9.5, 11); rim.intensity = 150; hemi.intensity = 0.42;
      for (let i = 0; i < 3; i++) { const P = 0.62, a0 = A.city - 1.0, k = Math.floor((t - a0) / P) - i, tk = a0 + k * P, age = t - tk, on = t > a0 && k >= 0; const src = V3(-13 + (tk - A.city + 1.3) * 7.2, flo.GY + 0.8, -9.6), r = age * 9; setShell(i, src, r, 0.28 + 0.02 * r, on ? 1.25 * Math.exp(-r * 0.05) * Math.min(1, age / 0.1) * (1 - ramp(r, 11, 17)) : 0); bubbles.set(i, src, r, on ? 0.35 * Math.exp(-r * 0.12) * (1 - ramp(r, 5, 9)) : 0); }
      flo.wedgeU.uAmb.value = 1; flo.noise.uT.value = n; flo.noise.uA.value = 0.6 * ramp(t, A.concrete - 0.2, A.concrete + 0.4);
    } else if (s === 'body') { glass(1); shells(t, 1 - 0.35 * ramp(t, A.lungs, A.stom), 0.8 * (1 - ramp(t, A.lungs - 0.2, A.lungs + 0.4))); }
    else if (s === 'head') { glass(1); shells(t, 0.45, 0);
      knob.group.visible = true; const v = lerp(0.18, 0.96, ramp(t, A.turnup - 0.12, A.volume + 0.45)); knob.set(v); }
    else if (s === 'four') {
      lightRoom(1, 0.62); lamp.group.position.set(-0.72, 0, 2.2); key.position.set(-0.2, 2.35, 1.75); key.target.position.set(0, 0, -0.7); fill.position.set(0.3, 2.2, 1.7); net.U.uLamp.value.copy(key.position); const pos = [[-0.5, 0.35], [0.5, 0.1], [-0.5, -1.1], [0.52, -1.3]], ry = [0.12, -0.14, 0.08, -0.1], order = [0, 1, 3];
      ppl4.forEach((p, i) => { chairs[i].position.set(pos[i][0], 0, pos[i][1]); chairs[i].rotation.y = ry[i]; p.root.position.set(pos[i][0], 0, pos[i][1]); p.root.rotation.y = ry[i]; opac(p, 1); const j = order.indexOf(i), h = j < 0 ? 0 : ramp(t, A.heard - 0.55 + j * 0.28, A.heard + 0.2 + j * 0.28);
        sitPose(p, t, { breath: 0.5 - 0.5 * Math.cos(TAU * (t * 0.24 + i * 0.3)), look: 0.1 * Math.sin(t * 0.7 + i * 2) + h * 0.55 * Math.sin((t - A.heard) * 1.9 + i * 1.7), nod: 0.05 - 0.1 * h * Math.sin(t * 1.1 + i) });
        if (j >= 0) { const ph = phantoms[j]; ph.mesh.visible = h > 0.01; ph.U.uA.value = h * 1.25; ph.U.uT.value = t; p.bones.head.getWorldPosition(ph.mesh.position); ph.mesh.position.y += 0.09; } });
    } else if (s === 'myth') {
      const m = myClock(t), k = m / 9; lightRoom(1, 0.8); shadowRes(4096, 0.03); heartL.position.set(0.35, 1.5, 1.9); heartL.intensity = 5.5; opac(rep, 1); rep.root.position.set(0, 0, 0); rep.root.rotation.y = 0;
      const w = (n) => Math.sin(k * n) * 0.5 + 0.5, fid = Math.sin(k * 1.3) * Math.sin(k * 0.71), hp = (sd, wr) => { const x = 0.12 * sd; return { p: [x - 0.03 * sd * w(1.1), 0.668 + 0.05 * wr, 0.21 + 0.05 * w(0.9)], f: [-0.35 * sd, -0.12, 0.93], n: [0.1 * sd, -1, -0.1] }; };
      sitPose(rep, t, { breath, lean: 0.1 + 0.16 * fid, look: 0.42 * Math.sin(k * 0.83), nod: 0.12 + 0.12 * Math.sin(k * 1.17), sway: 0.05 * Math.sin(k * 0.6), hands: [hp(1, 0), { p: [-0.05 + 0.02 * Math.sin(k * 6), 0.70, 0.25], f: [0.25, -0.35, 0.9], n: [0.3, -0.9, -0.2] }] });
      book.position.set(0.02, 0.118, 0.33); book.rotation.set(0.1, 0.12, 0);
    } else if (s === 'end') {
      const on = 1 - ramp(t, A.light - 0.02, A.light + 0.1, ease.linear), gl = ramp(t, A.light + 0.1, A.light + 0.95); lightRoom(on);
      // the man dissolves into the glass figure as two whole pictures (runtime's look.mix): faded as a see-through mesh he hid the glass body behind him, and it popped in when he was gone
      if (gl > 0.002) { glass(1); heartL.intensity *= gl; } shells(t, gl); opac(man, 1); man.root.visible = gl < 0.998; if (gl > 0.002 && gl < 0.998) dissolve = { m: gl };
      const sd = ramp(t, A.sitd - 0.55, A.sitd + 0.5, (x) => x * x * (3 - 2 * x)); man.root.position.set(0, 0, 0); man.root.rotation.y = 0;
      sitDown(man, sd, t, breath);
    }
    if (net.mesh.visible && s !== 'grow') net.U.uA.value = 1;
    const c = cameraFor(s, t); dofNow = c.dof || null;
    camera.position.copy(c.pos); camera.fov = c.fov; camera.up.set(0, 1, 0); camera.lookAt(c.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if (knob.group.visible) { const K = V3(-0.072, -0.018, -0.62).applyMatrix4(camera.matrixWorld); knob.group.position.copy(K); knob.group.quaternion.copy(camera.quaternion); knob.group.rotateY(0.16); knob.group.rotateX(-0.2); knob.group.scale.setScalar(0.062 * (0.6 + 0.4 * ramp(t, startOf('head') + 0.2, A.turnup + 0.1))); }
    scene.updateMatrixWorld(true); overlay(t, s);
  }

  /** from standing in front of the chair to sitting on it */
  const qa = new THREE.Quaternion(), store = {};
  function sitDown(p, u, t, breath) {
    pose(p, t, { walk: 0, idle: 0.4, breath }); const a = {}; for (const k in p.bones) a[k] = p.bones[k].quaternion.clone(); const pa = p.bones.pelvis.position.clone(); pa.z += 0.24;
    sitPose(p, t, { breath, look: 0.05 * per(9, t), nod: 0.04 }); if (u >= 0.999) return; const lean = Math.sin(u * Math.PI);
    for (const k in p.bones) { qa.copy(p.bones[k].quaternion); p.bones[k].quaternion.copy(a[k]).slerp(qa, u); }
    p.bones.pelvis.position.lerpVectors(pa, p.bones.pelvis.position, u); p.bones.pelvis.position.z -= 0.05 * lean; p.bones.spine.rotateX(0.35 * lean); p.bones.chest.rotateX(0.2 * lean);
    // keep the feet on the floor: hips and knees follow the height of the pelvis
    const hip = p.bones.pelvis.position.y - 0.025, zf = 0.42 - p.bones.pelvis.position.z, L1 = 0.42, L2 = 0.42, ay = 0.092, dy = hip - ay, dz = Math.max(0.02, zf - 0.05), d = Math.min(Math.hypot(dy, dz), 0.8395), al = Math.atan2(dz, dy), be = Math.acos(clamp01((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), kn = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)))), px = new THREE.Euler().setFromQuaternion(p.bones.pelvis.quaternion).x;
    for (const L of ['L', 'R']) { const sg = L === 'L' ? 1 : -1; p.bones['thigh' + L].quaternion.setFromEuler(new THREE.Euler(-(al + be) - px, sg * 0.1 * u, 0)); p.bones['shin' + L].quaternion.setFromEuler(new THREE.Euler(kn, 0, 0)); p.bones['foot' + L].quaternion.setFromEuler(new THREE.Euler(al + be - kn, sg * 0.12 * u, 0)); }
    p.root.updateMatrixWorld(true);
  }
  void store;

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.parent?.name || m.type) + ': ' + (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog).slice(0, 600)); } }); return out; };
  window.dbg = { cam: (t) => { const s = shotAt(t), c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray(), tgt: c.tgt.toArray(), fov: c.fov }; }, info: () => renderer.info.render };
  const select = (i) => { if (dissolve) { man.root.visible = i !== 1; B.root.visible = i !== 0; } };
  return { scene, camera, camera2: camera, select, update, blurSamples: () => (Q.has('ss') && !Q.has('mb') ? 1 : 2),
    post: { ss: SS, msaa: 0, grain: 0.022, vignette: 0.34, bloom: 0.16, bloomThreshold: 1.0, samples: 2, bg: 0x0b0705 },
    look: () => ({ mix: dissolve ? { m: dissolve.m, dof: dofNow || undefined } : undefined, dof: dofNow || undefined, exposure: { echo: 0.92, float: 1.05, room: 1.1, myth: 1.1, four: 1.15, grow: 1.05 }[shot] ?? 1.0 }) };
}
void BOX; void F; void ROOM;
