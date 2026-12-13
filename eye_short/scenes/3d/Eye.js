// scenes/3d/Eye.js -- "If your eyes were a camera": one continuous 3D film, cut on the words.
//   iris      extreme macro of a living iris whose pupil is a camera aperture (frame 0 already moving; it snaps on
//             "camera"); the camera dives through the pupil
//   dive      inside the eye: the retina as a sensor, cones with red/green/blue tips like pixels, "576 MP"
//   versus    the eye against a flagship phone: 576 vs 200
//   holeview  the world as you see it (a golden-hour meadow); a black hole opens in it, then the brain paints it over
//   card      the blind-spot test, drawn exactly where facts.py checks it (cross x=150, dot x=930, y=760)
//   xray      the eye from behind, glass-like: the fibres run to the disc and out along the optic nerve
//   disc      down on the retina: the crater with no sensors, fibres diving out of the eye
//   fill/cta  the card again: what the brain shows (the grid carried through), then like / comment GONE / send
//   meadow    only a thumb-sized spot is sharp, the rest blurs
//   saccade   the eye jumps three times a second; the sharp snapshots are stitched; two flat views merge into 3D
//   robot     a robot head with one camera eye; its event-camera view: only what changes sparkles
//   head      a glass head, the pathway from the eyes to the back of the brain lights up; the camera returns to
//             the eye and lands exactly on frame 0 (loop)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { buildEye } from '/scenes/3d/lib/eye.js';
import { buildStudio } from '/scenes/3d/lib/studio.js';
import { buildRetina, DISC } from '/scenes/3d/lib/retina.js';
import { buildWorld } from '/scenes/3d/lib/world.js';
import { buildView } from '/scenes/3d/lib/view.js';
import { buildPhone, buildTestCard, buildRobot, buildHand } from '/scenes/3d/lib/props.js';
import { buildHead, EYES } from '/scenes/3d/lib/head.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

export async function setup({ renderer, data, overlay: ov, W, H }) {
  const A = data.anchors, P = data.palette, D = data.duration, F = data.facts;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 5000);
  scene.add(camera);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1];
  const endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const pulse = (t, t0, up = 0.06, down = 0.5) => (t < t0 ? 0 : t < t0 + up ? (t - t0) / up : Math.exp(-(t - t0 - up) / down));
  const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(ramp(t, a, a + fi, ease.out), 1 - ramp(t, b - fo, b, ease.inOut));

  // ================================================================== sets
  const studio = buildStudio(P, mulberry(7)); studio.group.position.y = -6; scene.add(studio.group);
  const eye = buildEye(P); scene.add(eye.group);
  const eyeL = buildEye(P); scene.add(eyeL.group);                 // the head's other eye (only in the last shots)
  const head = buildHead(eye.lights); scene.add(head.group);
  head.group.position.copy(EYES[0]).multiplyScalar(-1);            // the right eye socket sits on the hero eye
  eyeL.group.position.copy(EYES[1]).sub(EYES[0]);
  const phone = buildPhone(env); scene.add(phone.group);
  phone.group.position.set(6.1, -4.7, -1.2);                     // its camera bump sits right beside the eye: true scale
  const robot = buildRobot(env); scene.add(robot.group);
  const ROBOT = V3(80, 0, 0); robot.group.position.copy(ROBOT);
  const studioLights = new THREE.Group(); scene.add(studioLights);
  const key = new THREE.DirectionalLight(new THREE.Color(1.0, 0.97, 0.92), 2.4); key.position.set(-6, 9, 9); studioLights.add(key);
  const rimA = new THREE.DirectionalLight(new THREE.Color(0.3, 1.0, 1.0), 2.2); rimA.position.set(9, 2, -6); studioLights.add(rimA);
  const rimB = new THREE.DirectionalLight(new THREE.Color(1.0, 0.6, 0.25), 2.0); rimB.position.set(-9, -2, -5); studioLights.add(rimB);
  studioLights.add(new THREE.HemisphereLight(new THREE.Color('#2A3A50'), new THREE.Color('#0A0806'), 0.6));
  const keyR = key.clone(); keyR.position.set(-10, 12, 14).add(ROBOT); keyR.target.position.copy(ROBOT); studioLights.add(keyR, keyR.target);

  const retina = buildRetina(P);
  const RET = V3(0, -1500, 0); retina.group.position.copy(RET); scene.add(retina.group);
  const retBack = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.008, 0.006), side: THREE.BackSide }));
  retina.group.add(retBack);

  const world = buildWorld(P);
  const hand = buildHand(); world.scene.add(hand.group);
  const view = buildView(renderer, W, H, Math.min(SS, 1.25));
  scene.add(view.quad);
  const worldCam = new THREE.PerspectiveCamera(28, W / H, 0.03, 6000);
  const worldCamB = worldCam.clone();
  const card = buildTestCard(F); scene.add(card.quad);

  // stereo panels: the left and right eye's flat pictures, floating in the dark (camera space)
  const panelMat = (tex, tint) => new THREE.ShaderMaterial({
    uniforms: { tex: { value: tex }, tint: { value: new THREE.Color(tint) }, amt: { value: 1 }, mixW: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tex; uniform vec3 tint; uniform float amt, mixW; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb; c = mix(c, c * tint, mixW);
        vec2 e = min(vUv, 1. - vUv); float edge = smoothstep(0.0, 0.01, min(e.x, e.y));
        c += vec3(0.6, 0.9, 1.0) * (1. - smoothstep(0.0, 0.006, min(e.x, e.y))) * 0.5;
        gl_FragColor = vec4(c * amt * edge, 1.); }`,
  });
  const stereo = new THREE.Group(); camera.add(stereo);
  const pL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6), panelMat(view.rtA.texture, '#FF5050'));
  const pR = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6), panelMat(view.rtB.texture, '#40F0FF'));
  pL.renderOrder = pR.renderOrder = 60; stereo.add(pL, pR);

  // ================================================================== overlay
  const OV = {};
  const el = (k, html, cls) => (OV[k] = ov.el(html, 't ' + cls));
  const put = (d, x, y, a, { s = 1, anchor = 'c', dy = 0 } = {}) => {
    if (a <= 0.001) { d.style.opacity = 0; return null; }
    const r = ov.place(d, x, y, { anchor, opacity: a, dy });
    if (s !== 1) d.style.transform += ` scale(${s.toFixed(4)})`;
    return r;
  };
  ov.root.insertAdjacentHTML('beforeend', `<style>
    .t { text-shadow: 0 0 30px rgba(0,0,0,.9), 0 3px 8px rgba(0,0,0,.8); transform-origin: center center; }
    .teal { color: var(--cool); } .red { color: var(--accent); } .gold { color: var(--gold); }
    .num { display:inline-block; width:62px; height:62px; line-height:62px; border-radius:50%; background: var(--cool); color:#04141A; font-size:40px; margin-right:22px; text-shadow:none; vertical-align: 6px; }
    .badge { display:flex; flex-direction:column; align-items:center; gap:14px; }
    .disc { width:168px; height:168px; border-radius:50%; background: rgba(8,12,18,.82); border: 4px solid rgba(255,255,255,.18);
            display:flex; align-items:center; justify-content:center; box-shadow: 0 12px 40px rgba(0,0,0,.6), inset 0 0 30px rgba(70,230,214,.12); }
    .blab { font-size: 40px; letter-spacing: .03em; }
    .track { width: 820px; height: 58px; border-radius: 29px; background: rgba(6,10,16,.55); border: 2px solid rgba(255,255,255,.14); overflow: hidden; }
    .bar { height: 58px; border-radius: 29px; }
    .step { font-size: 46px; }
    .chip { background: rgba(255,255,255,.95); color:#111; text-shadow:none; border-radius: 40px; padding: 10px 30px; font-size:52px; }
    .plate2 { position:absolute; left:0; top:0; width:1080px; height:820px; background: linear-gradient(to bottom, rgba(2,4,8,.5), rgba(2,4,8,.22) 62%, rgba(2,4,8,0)); }
  </style>`);
  ov.root.insertAdjacentHTML('beforeend', `<style>
    #afb { position:absolute; left:0; top:0; opacity:0; color:#fff; filter: drop-shadow(0 0 7px rgba(0,0,0,.85)); }
    #afb i { position:absolute; width:78px; height:78px; border:0 solid currentColor; }
    #afb i:nth-child(1){ left:0; top:0; border-left-width:7px; border-top-width:7px; border-top-left-radius:12px; }
    #afb i:nth-child(2){ right:0; top:0; border-right-width:7px; border-top-width:7px; border-top-right-radius:12px; }
    #afb i:nth-child(3){ left:0; bottom:0; border-left-width:7px; border-bottom-width:7px; border-bottom-left-radius:12px; }
    #afb i:nth-child(4){ right:0; bottom:0; border-right-width:7px; border-bottom-width:7px; border-bottom-right-radius:12px; }
    #afb b { position:absolute; left:50%; top:50%; background: currentColor; border-radius:3px; }
    #afb b:nth-of-type(1){ width:46px; height:5px; margin:-2.5px 0 0 -23px; }
    #afb b:nth-of-type(2){ width:5px; height:46px; margin:-23px 0 0 -2.5px; }
  </style><div id="afb"><i></i><i></i><i></i><i></i><b></b><b></b></div>`);
  const AFB = document.getElementById('afb');
  const plate = document.createElement('div'); plate.className = 'plate2'; plate.style.opacity = 0; ov.root.insertBefore(plate, ov.root.firstChild);
  el('hk1', 'IF YOUR EYE WERE<br>A CAMERA', 'mid');
  el('hk576', '<span class="teal">576</span>', 'huge');
  el('hkMP', 'MEGAPIXELS', 'small');
  el('hkEst', 'A FAMOUS ESTIMATE', 'label');
  el('vsT', 'BEATS EVERY PHONE', 'small');
  el('barP', '<div class="track"><div class="bar" style="width:0px;background:linear-gradient(90deg,#6E7782,#B7C0CA)"></div></div>', '');
  el('barE', '<div class="track"><div class="bar" style="width:0px;background:linear-gradient(90deg,#1E9C93,#46E6D6);box-shadow:0 0 34px rgba(70,230,214,.55)"></div></div>', '');
  el('barPl', 'BEST PHONE <span style="color:#C9D1D9">200 MP</span>', 'label');
  el('barEl', 'YOUR EYE <span class="teal">576 MP</span>', 'label');
  el('holeT', '<span class="red">A HOLE</span>', 'title');
  el('holeL', 'IN EACH EYE, RIGHT NOW', 'sub');
  el('bsL', 'BLIND SPOT', 'label');
  el('brainT', '<span class="gold">YOUR BRAIN</span>', 'title');
  el('brainL', 'PAINTS OVER IT', 'sub');
  el('tryT', 'TRY IT', 'title');
  el('s1', '<span class="num">1</span>CLOSE YOUR LEFT EYE', 'small step');
  el('s2', '<span class="num">2</span>STARE AT THE +', 'small step');
  el('s3', '<span class="num">3</span>BRING YOUR PHONE CLOSER', 'small step');
  el('s4', 'UNTIL THE <span class="red">RED DOT</span> VANISHES', 'small');
  el('nerveT', 'OPTIC NERVE', 'mid');
  el('nerveL', 'ABOUT A MILLION FIBRES LEAVE HERE', 'sub');
  el('noT', '<span class="red">NO LIGHT SENSORS</span>', 'mid');
  el('noL', 'THE BLIND SPOT', 'sub');
  el('fillT', '<span class="gold">YOUR BRAIN</span>', 'title');
  el('fillL', 'CARRIES THE LINES THROUGH', 'sub');
  el('vanT', 'DID IT VANISH?', 'mid');
  const heart = '<svg width="86" height="78" viewBox="0 0 24 22"><path d="M12 21s-7.5-4.6-10-9.4C.3 8 2.2 3.5 6.3 3.1 8.6 2.9 10.6 4.2 12 6c1.4-1.8 3.4-3.1 5.7-2.9 4.1.4 6 4.9 4.3 8.5C19.5 16.4 12 21 12 21z" fill="#FF3B4E"/></svg>';
  const bubble = '<svg width="86" height="80" viewBox="0 0 24 22"><path d="M3 2h18a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4H3a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#F7F3EC"/></svg>';
  const share = '<svg width="84" height="80" viewBox="0 0 24 22"><path d="M14 2l9 8-9 8v-5c-6 0-10 2-13 7 1-7 5-12 13-13V2z" fill="#46E6D6"/></svg>';
  el('bLike', `<div class="badge"><div class="disc">${heart}</div><div class="blab">LIKE</div></div>`, '');
  el('bCom', `<div class="badge"><div class="disc">${bubble}</div><div class="blab">COMMENT</div></div>`, '');
  el('bShare', `<div class="badge"><div class="disc">${share}</div><div class="blab">SEND TO A FRIEND</div></div>`, '');
  el('chip', '<div class="chip">GONE</div>', '');
  el('trickT', 'AND THAT\'S NOT EVEN<br>THE BIGGEST TRICK', 'small');
  el('sharpT', '<span class="teal">SHARP</span>', 'mid');
  el('sharpL', 'ABOUT YOUR THUMB AT ARM\'S LENGTH', 'sub');
  el('ringL', 'SHARP', 'label');
  el('blurT', 'EVERYTHING ELSE: <span style="color:#AFC3D0">BLURRY</span>', 'small');
  el('jumpT', '<span class="teal">3</span> JUMPS A SECOND', 'mid');
  el('stitchL', 'STITCHED INTO ONE PICTURE', 'sub');
  el('leftL', 'LEFT EYE', 'label'); el('rightL', 'RIGHT EYE', 'label');
  el('flatT', 'TWO FLAT PICTURES', 'small');
  el('d3', '<span class="teal">3D</span>', 'huge');
  el('robotT', 'ROBOT EYES', 'title');
  el('robotL', 'ARE COPYING US', 'sub');
  el('evT', 'EVENT CAMERA', 'mid');
  el('evL', 'ONLY SEES WHAT CHANGES', 'sub');
  el('notT', 'NOT MORE <span class="strike" style="--sw:0px">MEGAPIXELS</span>', 'small');
  el('bestT', 'THE BEST CAMERA YOU OWN', 'small');
  el('brainT2', '<span class="gold">YOUR BRAIN</span>', 'title');
  const sacPath = ov.line('rgba(70,230,214,0.9)', 4); sacPath.setAttribute('stroke-dasharray', '2 12');

  // ================================================================== eye animation (periodic over D where it matters)
  // the autofocus "hunt" of the hook: a stepped value in [-1, 1], 4 steps a second and a whole number of steps over
  // the film (so it is the same at t = 0 and t = D); it locks at TL (beep-beep) and the shutter snaps on "camera"
  const HN = Math.round(4 * D);
  const hsh = (i, s) => { const j = ((i % HN) + HN) % HN, x = Math.sin(j * 127.1 + s * 311.7 + 11.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const hunt = (t, s = 0) => { const q = t / D * HN, i = Math.floor(q); return lerp(hsh(i, s), hsh(i + 1, s), ease.out(clamp01((q - i) / 0.3))); };
  const TL = A.camera0 - 0.26;
  const lockK = (t) => (t < startOf('versus') ? ramp(t, TL, TL + 0.1, ease.out) : 0);
  function animateEye(t) {
    const P_ = (k, ph) => Math.sin(TAU * k * t / D + ph);
    let pupil = 0.205 + 0.008 * P_(5, 0.4) + 0.004 * P_(13, 1.1);
    pupil -= 0.03 * pulse(t, A.camera0 + 0.05, 0.08, 0.6);                          // the flash on "camera"
    const dive = ramp(t, startOf('dive') + 0.1, startOf('dive') + 0.62, ease.in);
    if (t < startOf('versus')) pupil += 0.15 * dive;
    // the blades hunt in and out with the autofocus box from frame 0, settle on the lock, snap shut on "camera"
    const base = 0.72 + (0.12 * hunt(t, 0) + 0.02 * P_(29, 0.7)) * (1 - lockK(t));
    let ap = base - (base - 0.17) * pulse(t, A.camera0, 0.06, 0.12);
    eye.IU.uBladeRot.value = 0.35 + 0.8 * (0.72 - ap) + 0.05 * P_(2, 0);              // blades turn as they close
    ap = lerp(ap, 1, ramp(t, startOf('dive'), startOf('dive') + 0.35));
    if (t > startOf('versus')) ap = lerp(1, base, ramp(t, startOf('return'), D - 1.2));
    eye.IU.uPupil.value = pupil; eye.IU.uAperture.value = ap;
    // the retina's red glow brightens through the opening pupil as we dive in
    eye.IU.uGlowIn.value = 1 + (t < startOf('versus') ? 12 * ramp(t, startOf('dive'), A.have + 0.55, ease.in) : 0);
    eyeL.IU.uPupil.value = pupil; eyeL.IU.uAperture.value = 1;
    // tiny fixational movements (periodic over the film)
    eye.group.rotation.set(0.012 * P_(7, 0.3) + 0.006 * P_(17, 2), 0.016 * P_(6, 1.2) + 0.006 * P_(19, 0.2), 0);
    eyeL.group.rotation.copy(eye.group.rotation);
  }

  // ================================================================== cameras
  const irisCam = (tau) => { const r = 0.045 - 0.035 * tau;
    return { pos: V3(0.045 + 0.018 * Math.sin(tau * 0.7), 0.03 + 0.012 * Math.sin(tau * 0.9 + 1), 3.62 - 0.24 * tau),
      tgt: V3(0, 0, 0.95), fov: 30, up: V3(Math.sin(r), Math.cos(r), 0) }; };
  function cam(shot, t) {
    const s0 = startOf(shot), s1 = endOf(shot), u = clamp01((t - s0) / (s1 - s0));
    switch (shot) {
      case 'iris': return irisCam(t);
      case 'dive': {
        if (t < A.have + 0.62) {
          const c = irisCam(t), k = ramp(t, s0, A.have + 0.62, ease.in);
          c.pos.z = lerp(c.pos.z, 0.92, k); c.pos.x *= 1 - k; c.pos.y *= 1 - k; c.tgt.z = lerp(0.95, -0.2, k); c.fov = lerp(30, 44, k);
          return c;
        }
        const k = ramp(t, A.have + 0.62, s1, ease.out);
        return { pos: V3(lerp(0, 4, k), lerp(85, 11, k), lerp(42, 32, k)).add(RET), tgt: V3(0, 0, lerp(20, 6, k)).add(RET), fov: lerp(46, 40, k), up: V3(0, 0, -1) };
      }
      case 'versus': {
        const a = lerp(-0.2, 0.08, ease.inOut(u)), R = lerp(40, 36, ease.inOut(u));
        const tg = V3(3.0, 0.4, -0.6);
        return { pos: V3(Math.sin(a) * R, 5 + 1.5 * u, Math.cos(a) * R).add(tg), tgt: tg, fov: 30 };
      }
      case 'xray': {
        const a = lerp(-2.25, -2.0, ease.inOut(u));
        return { pos: V3(Math.sin(a) * 7.5, 1.8, Math.cos(a) * 7.5), tgt: V3(-0.6, 0, -1.3), fov: 32 };
      }
      case 'disc': {
        const k = ease.inOut(u);
        return { pos: V3(lerp(16, 3, k), lerp(16, 8.5, k), lerp(-8, -24, k)).add(RET), tgt: V3(DISC.x, -1, DISC.z).add(RET), fov: 42 };
      }
      case 'robot': {
        const a = lerp(0.5, 0.22, ease.inOut(u)), R = lerp(84, 74, ease.inOut(u));
        const tg = V3(0, 3.5, 0).add(ROBOT);
        return { pos: V3(Math.sin(a) * R, 6 + 3 * u, Math.cos(a) * R).add(tg), tgt: tg, fov: 30 };
      }
      case 'head': {
        const a = lerp(-0.58, -0.36, ease.inOut(u)), el = lerp(0.42, 0.33, ease.inOut(u)), R = 50;
        const C = V3(3.15, 2.2, -6.8);
        return { pos: V3(Math.sin(a) * Math.cos(el) * R, Math.sin(el) * R, Math.cos(a) * Math.cos(el) * R).add(C), tgt: C, fov: 30 };
      }
      case 'return': {
        if (t >= D - 1.0) return irisCam(t - D);
        const c0 = cam('head', s0 - 1e-4), land = irisCam(t - D);
        const mid = { pos: V3(0.4, 0.4, 14), tgt: V3(0, 0, 0.9) };
        const k1 = ramp(t, s0, s0 + 1.4, ease.inOut), k2 = ramp(t, s0 + 1.0, D - 1.0, ease.inOut);
        const pos = c0.pos.clone().lerp(mid.pos, k1).lerp(land.pos, k2);
        const tgt = c0.tgt.clone().lerp(mid.tgt, k1).lerp(land.tgt, k2);
        return { pos, tgt, fov: 30, up: V3(0, 1, 0).lerp(land.up, k2).normalize() };
      }
    }
    return { pos: V3(0, 0, 10), tgt: V3(0, 0, 0), fov: 30 };
  }

  // the world camera for the view shots (metres; eye height 1.6)
  function worldCamFor(shot, t) {
    const base = { pos: V3(0, 1.6, 0), tgt: V3(0, 0, -30), fov: 28 };
    if (shot === 'holeview') { const u = ramp(t, startOf('holeview'), endOf('holeview'), ease.linear); base.pos.x = -0.3 + 0.5 * u; base.tgt.x = 1.5 - 2 * u; }
    if (shot === 'card' || shot === 'fill' || shot === 'cta') { base.pos.x = 0.2; base.tgt.x = -0.5; }
    if (shot === 'meadow') { const u = ramp(t, startOf('meadow'), endOf('meadow'), ease.inOut); base.pos.z = -0.2 * u; base.tgt.y = -0.4 * u; }
    if (shot === 'saccade' || shot === 'stereo') { base.pos.z = -0.2; base.tgt.y = -0.4; }
    if (shot === 'depth') {
      const u = ramp(t, A.w3d - 0.2, endOf('depth'), ease.inOut);
      const a = lerp(-0.28, 0.32, u);
      base.pos.set(Math.sin(a) * 6, 1.4 + 0.25 * u, -0.2 - 6 + Math.cos(a) * 6); base.tgt.set(0, 0.6, -6 - 4 * u); base.fov = lerp(28, 36, u);
    }
    if (shot === 'events') { base.pos.set(0.4, 1.15, -0.5); base.tgt.set(-0.2, 0.75, -9); base.fov = 32; }
    return base;
  }
  const setCam = (c, cm) => {
    cm.position.copy(c.pos); cm.up.copy(c.up || V3(0, 1, 0)); cm.lookAt(c.tgt);
    if (cm.fov !== c.fov) { cm.fov = c.fov; cm.updateProjectionMatrix(); }
    cm.updateMatrixWorld(true);
  };

  const VIEW = new Set(['holeview', 'card', 'fill', 'cta', 'meadow', 'saccade', 'stereo', 'depth', 'events']);
  const SAC = [[540, 980], [250, 1120], [780, 760], [430, 640], [880, 1180], [180, 760], [640, 1300], [940, 560], [360, 1000], [700, 1050]];
  const HX = 780, HY = 820, HR = 118;

  // ================================================================== update
  function update(t, opts = {}) {
    const frameT = opts.frameT ?? t;
    const shot = shotAt(frameT)[0];
    const isView = VIEW.has(shot);
    const inRet = shot === 'disc' || (shot === 'dive' && t >= A.have + 0.62);
    animateEye(t);
    studio.BU.uTime.value = TAU * 2 * t / D;
    // --- visibility of the sets
    studio.group.visible = !isView && !inRet;
    studioLights.visible = studio.group.visible;
    eye.group.visible = ['iris', 'dive', 'versus', 'xray', 'head', 'return'].includes(shot) && !inRet;
    eyeL.group.visible = shot === 'head' || shot === 'return';
    head.group.visible = shot === 'head' || shot === 'return';
    phone.group.visible = shot === 'versus';
    robot.group.visible = shot === 'robot';
    retina.group.visible = inRet;
    view.quad.visible = isView && shot !== 'stereo';
    card.quad.visible = ['card', 'fill', 'cta'].includes(shot);
    stereo.visible = shot === 'stereo' || (shot === 'depth' && t < A.w3d + 0.3);

    // --- per-set animation
    eye.SU.uXray.value = shot === 'xray' ? ramp(t, startOf('xray'), startOf('xray') + 0.5) : 0;
    eye.SU.uFibres.value = shot === 'xray' ? ramp(t, A.nerve - 0.1, A.leaves) : 0;
    eye.SU.uPulse.value = t * 0.8;
    eye.CU.uWin.value = 1 + 2.5 * pulse(t, A.camera0, 0.03, 0.18);
    phone.group.rotation.set(-0.06, -0.32 + 0.12 * ramp(t, startOf('versus'), endOf('versus')), 0.05);
    eye.nerve.visible = shot === 'xray'; eyeL.nerve.visible = false;
    robot.LU.uTime.value = t;
    robot.LU.uGlow.value = ramp(t, A.copying - 0.2, A.copying + 0.4);
    robot.LU.uOpen.value = 0.35 + 0.5 * ramp(t, A.copying - 0.1, A.copying + 0.5, ease.out);
    robot.group.rotation.y = 0.1 * Math.sin(t * 0.6);
    retina.U.uTime.value = t; retina.U.uPulse.value = t * 0.9;
    retina.U.uGlow.value = shot === 'dive' ? 0.4 + 0.9 * ramp(t, A.have + 0.6, A.n576 + 0.6) : 1;
    retina.U.uRing.value = shot === 'disc' ? ramp(t, A.nolight - 0.1, A.nolight + 0.3) * (0.75 + 0.25 * Math.sin(t * 12)) : 0;
    retina.U.uLightPos.value.set(0, 60, -10).add(RET);
    head.U.uPulse.value = t * 0.9;
    head.U.uPath.value = ramp(t, startOf('head') + 0.2, A.brain3 + 0.2, ease.inOut);
    head.U.uGlow.value = 0.25 + 1.0 * ramp(t, A.really - 0.2, A.brain3 + 0.3);
    const headFade = shot === 'return' ? 1 - ramp(t, startOf('return') + 0.2, startOf('return') + 1.2, ease.inOut) : 1;
    head.U.uAmt.value = headFade;
    eyeL.group.visible = eyeL.group.visible && headFade > 0.02;

    // --- the camera
    if (!isView) setCam(cam(shot, t), camera);
    else setCam({ pos: V3(0, 0, 10), tgt: V3(0, 0, 0), fov: 30 }, camera);

    // --- hand: the thumbnail at arm's length, rising on "thumb"
    {
      const rise = 1 - ramp(t, A.thumb - 0.55, A.thumb + 0.25, ease.out);
      hand.group.position.set(0.024, 1.47 - 0.25 * (shot === 'meadow' ? rise : 0), -0.82);
      hand.group.rotation.set(0.1, -0.15, 0.06);
      if (shot === 'saccade') hand.group.position.y -= 0.35 * ramp(t, startOf('saccade'), startOf('saccade') + 0.6, ease.inOut);
      hand.group.updateMatrixWorld(true);
    }

    // --- the view (render the world into textures; skipped on the final DOM-only update)
    const VU = view.U;
    VU.uTime.value = t;
    const wc = worldCamFor(shot, t);
    setCam(wc, worldCam);
    if (isView && opts.sub !== false) {
      hand.group.visible = (shot === 'meadow' || shot === 'saccade') && !Q.get('nohand');
      world.U.uWind.value = shot === 'events' ? 1.25 : 1.0;
      if (shot === 'stereo' || (shot === 'depth' && t < A.w3d + 0.3)) {
        const off = 0.32;
        worldCamB.copy(worldCam);
        worldCam.position.x -= off; worldCamB.position.x += off;
        worldCam.lookAt(wc.tgt); worldCamB.lookAt(wc.tgt);
        worldCam.updateMatrixWorld(true); worldCamB.updateMatrixWorld(true);
        view.render(world, worldCam, t, { camB: worldCamB, blur: false });
        setCam(wc, worldCam);
        if (shot === 'depth') view.render(world, worldCam, t, { blur: false });
      } else if (shot === 'events') {
        view.render(world, worldCam, t, { prevT: t - 2.5 / 60, blur: false });
      } else {
        view.render(world, worldCam, t, { blur: (shot === 'meadow' || shot === 'saccade') && !Q.get('noblur') });
      }
    }

    // --- view shader state per shot
    VU.uHoleOpen.value = 0; VU.uHoleFill.value = 0; VU.uHoleRing.value = 0; VU.uPeri.value = 0; VU.uFovRing.value = 0;
    VU.uAllSharp.value = 0; VU.uEvent.value = 0; VU.uAmt.value = 1;
    for (let i = 0; i < view.NT; i++) VU.uTileAmt.value[i] = 0;
    VU.uHole.value.set(HX, HY, HR);
    if (shot === 'holeview') {
      VU.uHoleOpen.value = ramp(t, A.holeW - 0.05, A.holeW + 0.35, ease.out);
      VU.uHoleRing.value = win(t, A.holeW + 0.25, A.hiding + 0.6, 0.2, 0.4);
      VU.uHoleFill.value = ramp(t, A.brain0 + 0.1, A.fromyou + 0.3, ease.inOut);
    }
    let nail = { x: 540, y: 960 };
    if (shot === 'meadow' || shot === 'saccade') {
      nail = toScreen(V3(-0.022, 0.081, 0.021).applyMatrix4(hand.group.matrixWorld), worldCam);
      VU.uFov.value.set(nail.x, nail.y - 140, 92);                 // the sharp spot sits just above the thumb: as wide as it
      if (shot === 'meadow') {
        VU.uPeri.value = ramp(t, A.everything - 0.1, A.blurry + 0.3, ease.inOut);
        VU.uFovRing.value = win(t, A.sharp1 - 0.15, endOf('meadow') + 0.2, 0.25, 0.01);
      } else {
        VU.uPeri.value = 1 - ramp(t, A.snapshots, A.both - 0.1, ease.inOut);
        const t0 = A.jump - 0.05;
        let fx = 540, fy = 980;
        for (let i = 0; i < SAC.length; i++) {
          const ti = t0 + i / 3;
          if (t >= ti) {
            const k = ramp(t, ti, ti + 0.05, ease.inOut);
            const [px, py] = i ? SAC[i - 1] : [540, 980];
            fx = lerp(px, SAC[i][0], k); fy = lerp(py, SAC[i][1], k);
            VU.uTileAmt.value[i] = ramp(t, ti + 0.05, ti + 0.15);
            VU.uTiles.value[i].set(SAC[i][0], SAC[i][1], 120 + 260 * ramp(t, A.stitches, A.snapshots + 0.3, ease.inOut));
          }
        }
        VU.uFov.value.set(fx, fy, 92);
        VU.uFovRing.value = 1 - ramp(t, A.stitches, A.stitches + 0.3);
        VU.uAllSharp.value = ramp(t, A.snapshots, A.both - 0.1, ease.inOut);
      }
    }
    if (shot === 'depth') VU.uAmt.value = ramp(t, A.w3d - 0.15, A.w3d + 0.25);
    if (shot === 'events') VU.uEvent.value = ramp(t, startOf('events') + 0.2, startOf('events') + 0.55);
    // stereo panels in camera space: apart, tinted red/cyan as they slide together, then the real 3D view
    {
      const sep = shot === 'stereo' ? lerp(0.1, 0.27, ramp(t, startOf('stereo'), startOf('stereo') + 0.5, ease.out))
        : lerp(0.27, 0.0, ramp(t, startOf('depth'), A.w3d - 0.05, ease.inOut));
      const tilt = shot === 'stereo' ? 0.25 : 0.25 * (1 - ramp(t, startOf('depth'), A.w3d - 0.05));
      const kz = shot === 'stereo' ? 0.52 : lerp(0.52, 1.139, ramp(t, startOf('depth'), A.w3d - 0.05, ease.inOut));
      pL.scale.setScalar(kz); pR.scale.setScalar(kz);
      pL.position.set(-sep, -0.05 * (1.139 - kz) / 0.62, -3.4); pR.position.set(sep, -0.05 * (1.139 - kz) / 0.62, -3.4);
      pL.rotation.y = tilt; pR.rotation.y = -tilt;
      pL.material.uniforms.mixW.value = pR.material.uniforms.mixW.value = shot === 'depth' ? ramp(t, startOf('depth') + 0.1, A.w3d - 0.3) : 0;
      const pa = shot === 'depth' ? (0.6 + 0.4 * (1 - ramp(t, startOf('depth'), A.w3d - 0.3))) * (1 - ramp(t, A.w3d - 0.05, A.w3d + 0.3)) : 1;
      pL.material.uniforms.amt.value = pR.material.uniforms.amt.value = pa;
    }
    // the test card
    {
      const CU = card.U;
      CU.uTime.value = t;
      CU.uAmt.value = shot === 'card' ? ramp(t, startOf('card'), startOf('card') + 0.35, ease.out) : 1;
      CU.uDotAmt.value = shot === 'fill' ? 1 - ramp(t, A.paints - 0.1, A.paints + 0.55, ease.inOut) : shot === 'cta' ? ramp(t, startOf('cta'), startOf('cta') + 0.35) : 1;
      CU.uPulse.value = shot === 'card' ? win(t, A.reddot - 0.6, A.disappears, 0.2, 0.3) * (0.6 + 0.4 * Math.sin(t * 9)) : 0;
    }

    const drawAF = (ot, force) => { // the autofocus box: hunts round the pupil from frame 0, locks (teal) at TL, rides the dive in, back at the end
      let op = Math.max(1 - ramp(ot, startOf('dive') + 0.1, startOf('dive') + 0.42, ease.in), ramp(ot, D - 0.75, D - 0.05, ease.inOut));
      if (force) op = 1;
      else if (!(shot === 'iris' || shot === 'dive' || (shot === 'return' && ot > D - 1.0))) op = 0;
      if (op > 0.001) {
        eye.group.updateMatrixWorld(true);
        const c = toScreen(eye.iris.localToWorld(V3(0, 0, 0)), camera);
        const e = toScreen(eye.iris.localToWorld(V3(eye.IU.uPupil.value, 0, 0)), camera);
        const R = Math.sqrt((e.x - c.x) * (e.x - c.x) + (e.y - c.y) * (e.y - c.y));
        const lk = force ? 1 : lockK(ot);
        const hs = R * (lerp(1.36 + 0.22 * hunt(ot, 1), 1.16, lk) - 0.07 * Math.exp(-(((ot - TL - 0.13) / 0.05) ** 2)) * (ot < startOf('versus') && !force ? 1 : 0));
        const dx = R * 0.2 * hunt(ot, 2) * (1 - lk), dy = R * 0.16 * hunt(ot, 3) * (1 - lk);
        const blink = !force && ot > TL + 0.1 && ot < TL + 0.34 && Math.floor((ot - TL - 0.1) / 0.06) % 2 === 0 ? 0.3 : 1;
        AFB.style.width = AFB.style.height = `${(2 * hs).toFixed(1)}px`;
        AFB.style.transform = `translate(${(c.x + dx - hs).toFixed(1)}px, ${(c.y + dy - hs).toFixed(1)}px)`;
        const g = Math.round(255 + (70 - 255) * lk), gg = Math.round(255 + (230 - 255) * lk), gb = Math.round(255 + (214 - 255) * lk);
        AFB.style.color = `rgb(${g},${gg},${gb})`;
        AFB.style.filter = lk > 0.01 ? `drop-shadow(0 0 7px rgba(0,0,0,.85)) drop-shadow(0 0 ${(16 * lk).toFixed(1)}px rgba(70,230,214,${(0.9 * lk).toFixed(2)}))` : '';
        AFB.style.opacity = (op * blink).toFixed(3);
      } else AFB.style.opacity = 0;
    };
    if (Q.has('cover')) {                                   // the cover: the picture only (tools/cover.py adds the title)
      for (const k in OV) OV[k].style.opacity = 0;
      plate.style.opacity = 0; drawAF(frameT, true); sacPath.style.opacity = 0;
      return;
    }
    // ================================================================ overlay
    const ot = frameT;
    const a = (k, x, y, op, o) => put(OV[k], x, y, op, o);
    const pop = (t0) => 0.85 + 0.15 * ease.out(clamp01((ot - t0) / 0.25)) + 0.06 * Math.exp(-((ot - t0 - 0.2) ** 2) / 0.01);
    const cardish = ['card', 'fill', 'cta'].includes(shot);
    plate.style.opacity = cardish ? 0 : isView && !['events', 'stereo'].includes(shot) ? 0.9 : 0.35;
    // hook
    drawAF(ot, false);
    const hk1 = Math.max(win(ot, -1, A.n576 - 0.1, 0.01, 0.25), ramp(ot, D - 0.75, D - 0.05, ease.inOut));
    a('hk1', 540, 360, hk1);
    OV.hk576.firstChild.textContent = String(Math.round(576 * ease.out(ramp(ot, A.n576 - 0.05, A.mega + 0.3))));
    a('hk576', 540, 400, win(ot, A.n576 - 0.08, startOf('versus') - 0.02, 0.12, 0.15), { s: pop(A.n576 - 0.08) });
    a('hkMP', 540, 560, win(ot, A.mega - 0.05, startOf('versus') - 0.02, 0.2, 0.15));
    a('hkEst', 540, 640, win(ot, A.mega + 0.4, startOf('versus') - 0.02, 0.3, 0.15));
    // versus bars
    const vs = shot === 'versus' ? 1 : 0;
    a('vsT', 540, 300, vs * win(ot, A.beats - 0.1, endOf('versus'), 0.2, 0.2));
    const gp = ramp(ot, A.beats, A.beats + 0.5, ease.out), ge = ramp(ot, A.phone0, A.made + 0.2, ease.out);
    OV.barP.querySelector('.bar').style.width = `${Math.round(820 * 200 / 576 * gp)}px`;
    OV.barE.querySelector('.bar').style.width = `${Math.round(820 * ge)}px`;
    a('barPl', 130, 400, vs * ramp(ot, A.beats, A.beats + 0.2), { anchor: 'l' });
    a('barP', 130, 455, vs * ramp(ot, A.beats, A.beats + 0.2), { anchor: 'l' });
    a('barEl', 130, 545, vs * ramp(ot, A.phone0, A.phone0 + 0.2), { anchor: 'l' });
    a('barE', 130, 600, vs * ramp(ot, A.phone0, A.phone0 + 0.2), { anchor: 'l' });
    // the hole
    const hv = shot === 'holeview';
    a('holeT', 540, 330, hv ? win(ot, A.holeW, A.brain0 - 0.05, 0.15, 0.15) : 0, { s: pop(A.holeW) });
    a('holeL', 540, 445, hv ? win(ot, A.holeW + 0.25, A.brain0 - 0.05, 0.2, 0.15) : 0);
    a('bsL', HX, HY + HR + 70, hv ? win(ot, A.holeW + 0.4, A.hiding + 0.5, 0.2, 0.3) : 0);
    a('brainT', 540, 330, hv ? win(ot, A.brain0, endOf('holeview') + 0.1, 0.15, 0.2) : 0, { s: pop(A.brain0) });
    a('brainL', 540, 445, hv ? win(ot, A.hiding, endOf('holeview') + 0.1, 0.2, 0.2) : 0);
    // the test
    const inCard = shot === 'card';
    a('tryT', 540, 290, inCard ? win(ot, A.test - 0.15, endOf('card') + 0.1, 0.2, 0.15) : 0, { s: pop(A.test - 0.15) });
    a('s1', 110, 430, inCard ? ramp(ot, A.close - 0.1, A.close + 0.15) : 0, { anchor: 'l' });
    a('s2', 110, 515, inCard ? ramp(ot, A.stare - 0.1, A.stare + 0.15) : 0, { anchor: 'l' });
    a('s3', 110, 600, inCard ? ramp(ot, A.slowly - 0.1, A.slowly + 0.15) : 0, { anchor: 'l' });
    a('s4', 540, 1000, inCard ? ramp(ot, A.until - 0.1, A.until + 0.2) : 0);
    // the nerve, the disc
    a('nerveT', 540, 300, shot === 'xray' ? win(ot, A.nerve - 0.1, endOf('xray'), 0.2, 0.15) : 0, { s: pop(A.nerve - 0.1) });
    a('nerveL', 540, 400, shot === 'xray' ? win(ot, A.leaves, endOf('xray'), 0.2, 0.15) : 0);
    a('noT', 540, 300, shot === 'disc' ? win(ot, A.nolight - 0.05, endOf('disc'), 0.15, 0.15) : 0, { s: pop(A.nolight - 0.05) });
    a('noL', 540, 400, shot === 'disc' ? win(ot, A.sensors, endOf('disc'), 0.2, 0.15) : 0);
    a('fillT', 540, 300, shot === 'fill' ? win(ot, A.paints - 0.2, endOf('fill'), 0.15, 0.15) : 0, { s: pop(A.paints - 0.2) });
    a('fillL', 540, 410, shot === 'fill' ? win(ot, A.paints + 0.1, endOf('fill'), 0.2, 0.15) : 0);
    // the call to action
    const inCta = shot === 'cta';
    a('vanT', 540, 290, inCta ? win(ot, A.vanished - 0.15, endOf('cta') + 0.1, 0.2, 0.2) : 0, { s: pop(A.vanished - 0.15) });
    a('bLike', 220, 500, inCta ? ramp(ot, A.like - 0.1, A.like + 0.12) : 0, { s: pop(A.like - 0.1) });
    a('bCom', 540, 500, inCta ? ramp(ot, A.typegone - 0.1, A.typegone + 0.12) : 0, { s: pop(A.typegone - 0.1) });
    a('chip', 540, 1010, inCta ? ramp(ot, A.typegone + 0.1, A.typegone + 0.3) : 0, { s: pop(A.typegone + 0.1) });
    a('bShare', 860, 500, inCta ? ramp(ot, A.send - 0.1, A.send + 0.12) : 0, { s: pop(A.send - 0.1) });
    // the sharp spot
    const md = shot === 'meadow';
    a('trickT', 540, 330, md ? win(ot, A.notEven - 0.1, A.only1, 0.2, 0.2) : 0);
    a('sharpT', 540, 310, md ? win(ot, A.sharp1 - 0.1, endOf('meadow') + 0.1, 0.15, 0.15) : 0, { s: pop(A.sharp1 - 0.1) });
    a('sharpL', 540, 415, md ? win(ot, A.thumb - 0.2, endOf('meadow') + 0.1, 0.2, 0.15) : 0);
    a('blurT', 540, 520, md ? win(ot, A.everything, endOf('meadow') + 0.1, 0.2, 0.15) : 0);
    a('ringL', VU.uFov.value.x, VU.uFov.value.y - 128, md ? win(ot, A.sharp1, endOf('meadow') + 0.1, 0.2, 0.15) : 0);
    // the jumps
    a('jumpT', 540, 310, shot === 'saccade' ? win(ot, A.jump - 0.1, endOf('saccade') + 0.1, 0.15, 0.15) : 0, { s: pop(A.jump - 0.1) });
    a('stitchL', 540, 415, shot === 'saccade' ? win(ot, A.stitches - 0.1, endOf('saccade') + 0.1, 0.2, 0.15) : 0);
    if (shot === 'saccade') {
      const pts = [[540, 980]];
      for (let i = 0; i < SAC.length; i++) if (ot >= A.jump - 0.05 + i / 3) pts.push(SAC[i]);
      sacPath.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
      sacPath.style.opacity = 1 - ramp(ot, A.stitches, A.stitches + 0.3);
    } else sacPath.style.opacity = 0;
    // two eyes, 3D
    const stOn = shot === 'stereo' || (shot === 'depth' && ot < A.w3d - 0.1);
    if (stOn) {
      stereo.updateMatrixWorld(true);
      const sl = toScreen(V3(0, 0.88, 0).applyMatrix4(pL.matrixWorld), camera), sr = toScreen(V3(0, 0.88, 0).applyMatrix4(pR.matrixWorld), camera);
      const lo = shot === 'stereo' ? ramp(ot, startOf('stereo') + 0.2, startOf('stereo') + 0.4) : 1 - ramp(ot, startOf('depth'), startOf('depth') + 0.3);
      a('leftL', sl.x, sl.y - 30, lo); a('rightL', sr.x, sr.y - 30, lo);
    } else { OV.leftL.style.opacity = 0; OV.rightL.style.opacity = 0; }
    a('flatT', 540, 300, stOn ? win(ot, startOf('stereo') + 0.1, A.w3d - 0.1, 0.2, 0.15) : 0);
    a('d3', 540, 420, shot === 'depth' ? win(ot, A.w3d - 0.05, endOf('depth') + 0.1, 0.15, 0.2) : 0, { s: pop(A.w3d - 0.05) });
    // robots
    a('robotT', 540, 300, shot === 'robot' ? win(ot, A.robot - 0.2, endOf('robot') + 0.1, 0.2, 0.15) : 0, { s: pop(A.robot - 0.2) });
    a('robotL', 540, 405, shot === 'robot' ? win(ot, A.copying - 0.1, endOf('robot') + 0.1, 0.2, 0.15) : 0);
    a('evT', 540, 300, shot === 'events' ? win(ot, A.cameras - 0.1, endOf('events') + 0.1, 0.15, 0.15) : 0, { s: pop(A.cameras - 0.1) });
    a('evL', 540, 400, shot === 'events' ? win(ot, A.notice - 0.1, endOf('events') + 0.1, 0.2, 0.15) : 0);
    const stk = OV.notT.querySelector('.strike');
    stk.style.setProperty('--sw', `${Math.round(stk.offsetWidth * ramp(ot, A.adding, A.megapix2 + 0.3, ease.inOut))}px`);
    a('notT', 540, 520, shot === 'events' ? win(ot, A.instead - 0.1, endOf('events') + 0.1, 0.2, 0.15) : 0);
    // the brain
    a('bestT', 540, 290, shot === 'head' ? win(ot, A.best - 0.1, endOf('head') - 0.05, 0.2, 0.2) : 0);
    a('brainT2', 540, 400, (shot === 'head' || shot === 'return') ? win(ot, A.brain3 - 0.1, A.forget, 0.15, 0.3) : 0, { s: pop(A.brain3 - 0.1) });
  }

  // ================================================================== debug hooks
  window.shaderErrors = () => { const out = []; const chk = (sc) => sc.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); chk(scene); chk(world.scene); return out; };
  renderer.debug.checkShaderErrors = true;
  window.dbg = { view, world, hand, worldCam, shot: (t) => shotAt(t)[0], cam: (t) => { const c = cam(shotAt(t)[0], t); return { pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; } };

  return {
    scene, camera, update,
    post: { ss: SS, msaa: 4, samples: 1, shutter: 0.5, grain: 0.028, vignette: 0.32, exposure: 1.0, bloom: 0.14, bloomThreshold: 1.4, bg: P.bg },
    blurSamples(t) {
      const s = shotAt(t)[0];
      if (VIEW.has(s)) return 1;
      const fast = (t > startOf('dive') && t < A.have + 0.7) || (t > startOf('return') && t < D - 0.9) || Math.abs(t - A.camera0) < 0.2;
      return fast ? Math.max(1, Number(Q.get('blur') ?? 4)) : Math.max(1, Number(Q.get('blur') ?? 2));
    },
    look(t) {
      const s = shotAt(t)[0];
      const lk = { exposure: 1.0 + 0.35 * pulse(t, A.camera0, 0.02, 0.12), bloom: 0.14 };
      if (s === 'dive' && t >= A.have + 0.62) { lk.bloom = 0.35; lk.exposure = 1.1; }
      if (s === 'disc') lk.bloom = 0.3;
      if (s === 'card' || s === 'fill' || s === 'cta') { lk.bloom = 0.0; lk.grain = 0.012; }
      if (s === 'events') { lk.bloom = 0.45; lk.bloomThreshold = 0.8; }
      if (s === 'head' || s === 'return') lk.bloom = 0.22;
      // a quick dip through black where the dive leaves the eye for the retina
      lk.fade = Math.max(0, 1 - Math.abs(t - (A.have + 0.62)) / 0.12) * 0.9;
      lk.fadeColor = '#000000';
      return lk;
    },
  };
}
