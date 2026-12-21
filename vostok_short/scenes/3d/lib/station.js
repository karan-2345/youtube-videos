// scenes/3d/lib/station.js -- a small inland polar station at night (not a likeness of the real buildings):
//   a long red-orange main building on stilts with lit windows and people moving behind them, two snow-buried older
//   huts with glowing windows and steaming chimneys, a fuel depot, a big tracked snow tractor, two red-and-white radio
//   masts with blinking lamps, a weather mast with spinning anemometer cups, a louvered white thermometer screen and the
//   hero: a big alcohol thermometer on its post (enamel scale in °C, red column, frost that grows on the glass).
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const SCALE = { top: 10, bot: -100, y0: -0.205, y1: 0.205 };   // thermometer: °C at the ends of the scale (local y)
export const tempY = (T) => SCALE.y0 + (T - SCALE.bot) / (SCALE.top - SCALE.bot) * (SCALE.y1 - SCALE.y0);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- materials
function frostedPaint(hex, { rough = 0.6, ribs = 0, frost = 0.5 } = {}) {
  return patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: 0.15 }), {
    uniforms: { uRibs: { value: ribs }, uFrostAmt: { value: frost } },
    vHead: 'varying vec3 vWp; varying vec3 vWn;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWp; varying vec3 vWn; uniform float uRibs, uFrostAmt;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float along = abs(vWn.x) > abs(vWn.z) ? vWp.z : vWp.x;
        float grime = fbm(vWp.xy * 1.7 + vWp.zx * 0.9);
        diffuseColor.rgb *= 0.82 + 0.25 * grime;
        // frost and wind-packed snow: on the windward side, low down, and in the ribs' grooves
        float fr = smoothstep(0.35, 0.75, fbm(vWp.xz * 3.1 + vWp.y * 2.3) * 0.8 + 0.35 * smoothstep(1.4, 0.0, vWp.y) + 0.25 * max(vWn.x, 0.)) * uFrostAmt;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.98), fr);
        float ribK = uRibs;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.85, fr);',
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        if (ribK > 0.){
          float s = sin(along * 6.2831 / ribK);
          vec3 tW = abs(vWn.x) > abs(vWn.z) ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
          normal = normalize(normal + (viewMatrix * vec4(tW * s * 0.35, 0.)).xyz);
        }`,
    },
  });
}

function snowMat() {
  return patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#EEF3FA'), roughness: 0.85 }), {
    vHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWp; float hs2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    frag: {
      '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.9 + 0.12 * fbm(vWp.xz * 2.5 + vWp.y);',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        vec3 vq = floor(normalize(cameraPosition - vWp) * 9.);
        float r = hs2(floor(vWp.xz * 90. + vWp.y * 37.) + vq.xz * 17.3);
        totalEmissiveRadiance += vec3(1.) * smoothstep(0.997, 1., r) * 1.6 * smoothstep(60., 3., length(cameraPosition - vWp));`,
    },
  });
}

function windowMat(seed, { lit = 1 } = {}) {
  // a warm room seen through frosty glass: a lamp gradient, curtains, a shelf, ice in the corners
  const U = { uLit: { value: lit }, uSeed: { value: seed }, uPeople: { value: 0 }, uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      uniform float uLit, uSeed, uPeople, uT; varying vec2 vUv;
      float h(float x){ return fract(sin(x * 91.7 + uSeed * 13.1) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        float a = fract(sin(dot(i, vec2(12.9, 78.2))) * 43758.5), b = fract(sin(dot(i + vec2(1, 0), vec2(12.9, 78.2))) * 43758.5);
        float c = fract(sin(dot(i + vec2(0, 1), vec2(12.9, 78.2))) * 43758.5), d = fract(sin(dot(i + 1., vec2(12.9, 78.2))) * 43758.5);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      void main(){
        vec2 u = vUv;
        vec3 warm = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.78, 0.45), u.y);
        float lamp = exp(-pow(length((u - vec2(0.3 + 0.4 * h(1.), 0.85)) * vec2(1.3, 2.)), 2.) * 2.5);
        vec3 c = warm * (0.28 + 1.1 * lamp) * (0.75 + 0.25 * sin(u.y * 3.1));
        // curtains at the sides
        float cur = smoothstep(0.16, 0.1, u.x) + smoothstep(0.84, 0.9, u.x);
        c = mix(c, vec3(0.55, 0.16, 0.08) * (0.7 + 0.3 * sin(u.x * 90.)), clamp(cur, 0., 1.) * 0.85);
        // a shelf and a silhouette moving across (periodic)
        c *= 1. - 0.55 * step(abs(u.y - 0.62), 0.02) * step(0.2, u.x) * step(u.x, 0.8);
        float px = fract(h(3.) + uT * (0.05 + 0.05 * h(5.)));
        float body = smoothstep(0.13, 0.1, abs(u.x - px * 0.8 - 0.1)) * smoothstep(0.65, 0.55, u.y);
        float head = smoothstep(0.075, 0.06, length((u - vec2(px * 0.8 + 0.1, 0.7)) * vec2(1., 1.4)));
        c *= 1. - 0.75 * clamp(body + head, 0., 1.) * uPeople;
        // mullions
        float m = step(abs(u.x - 0.5), 0.018) + step(abs(u.y - 0.5), 0.022);
        c *= 1. - 0.85 * clamp(m, 0., 1.);
        // frost creeping in from the corners
        vec2 e = min(u, 1. - u);
        float fr = smoothstep(0.16, 0.02, min(e.x, e.y) - 0.08 * n2(u * 18.) ) ;
        c = mix(c, vec3(0.9, 0.82, 0.75) * 0.8, fr * 0.7);
        gl_FragColor = vec4(c * vec3(1.0, 0.82, 0.62) * 0.95 * uLit, 1.);
      }`,
  });
  return { mat, U };
}

// ---------------------------------------------------------------- the station
export function buildStation({ height }) {
  const g = new THREE.Group();
  const rnd = mulberry(11);
  const red = frostedPaint('#B3402A', { ribs: 0.28, frost: 0.55 });
  const white = frostedPaint('#D9DDE2', { ribs: 0, frost: 0.35, rough: 0.5 });
  const steel = frostedPaint('#3A4048', { rough: 0.45, frost: 0.4 });
  const snow = snowMat();
  const windows = [], lights = [], steam = [];
  const at = (o, x, z, dy = 0) => { o.position.set(x, height(x, z) + dy, z); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; b.receiveShadow = true; return b; };

  // ---- main building: 42 x 12 x 6 m on 2 m stilts, long side facing the screen (+z)
  const main = new THREE.Group(); at(main, -8, -48);
  const body = box(42, 6, 12, red); body.position.y = 2 + 3; main.add(body);
  const roofSnow = box(42.6, 0.7, 12.6, snow); roofSnow.position.y = 8.35; main.add(roofSnow);
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), snow); s.scale.set(4 + rnd() * 3, 0.7 + rnd() * 0.4, 3); s.position.set(-18 + i * 7.2 + rnd() * 2, 8.6, (rnd() - 0.5) * 6); main.add(s); }
  for (let i = 0; i < 8; i++) for (const zz of [-5, 5]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.4, 10), steel); st.position.set(-19 + i * 5.4, 1.0, zz); st.castShadow = true; main.add(st); }
  const trimB = box(42.4, 0.35, 12.4, white); trimB.position.y = 2.1; main.add(trimB);
  const trimT = box(42.4, 0.35, 12.4, white); trimT.position.y = 7.9; main.add(trimT);
  for (let i = 0; i < 9; i++) {
    const w = windowMat(i + 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4), w.mat);
    m.position.set(-17 + i * 4.3, 5.2, 6.05); main.add(m); windows.push(w);
    const fr = box(2.3, 1.7, 0.1, white); fr.position.set(m.position.x, 5.2, 5.97); main.add(fr);
    const sill = box(2.4, 0.08, 0.3, white); sill.position.set(m.position.x, 4.47, 6.1); main.add(sill);
    const sn = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), snow); sn.scale.set(1.1, 0.06, 0.16); sn.position.set(m.position.x, 4.53, 6.12); main.add(sn);
  }
  // the door, its stair and a lamp above it
  const door = box(1.4, 2.4, 0.2, white); door.position.set(13, 3.3, 6.05); main.add(door);
  const stair = box(1.8, 0.2, 4, steel); stair.position.set(13, 1.1, 8.0); stair.rotation.x = -0.45; main.add(stair);
  const lampD = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6, 3) })); lampD.position.set(13, 5.0, 6.3); main.add(lampD);
  // the name, in white letters on the facade
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, map: canvasTex(1024, 148, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#F4F1EA'; c.font = 'bold 128px Inter, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ВОСТОК', w / 2, h / 2 + 6);
  }) }));
  sign.position.set(-6, 7.1, 6.04); main.add(sign);
  // drifts against the building
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), snow); s.scale.set(4 + rnd() * 2, 1.2 + rnd() * 0.8, 2.5); s.position.set(-18 + i * 6, 0.2, 7.5 + rnd()); s.receiveShadow = true; main.add(s); }
  // vents and stacks
  for (const [x, z] of [[-14, -2], [4, 2], [16, -3]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 2.6, 12), steel); c.position.set(x, 9.5, z); main.add(c); steam.push(V3(-8 + x, height(-8, -48) + 10.8, -48 + z)); }
  g.add(main);

  // ---- two older huts buried to the roofline
  for (const [x, z, rot, s] of [[24, -36, 0.25, 1], [-38, -62, -0.3, 0.9]]) {
    const hut = new THREE.Group(); at(hut, x, z, -1.2); hut.rotation.y = rot;
    const hb = box(14 * s, 3.2, 8 * s, frostedPaint('#5C3B2A', { frost: 0.8 })); hb.position.y = 1.6; hut.add(hb);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), snow); mound.scale.set(9.5 * s, 2.5, 6.5 * s); mound.position.y = 0.6; mound.receiveShadow = true; hut.add(mound);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6.2 * s, 1.6, 4, 1), snow); roof.rotation.y = Math.PI / 4; roof.scale.set(1.6, 1, 0.9); roof.position.y = 3.9; hut.add(roof);
    for (let i = 0; i < 3; i++) { const w = windowMat(20 + i + x); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), w.mat); m.position.set(-4 * s + i * 4 * s, 2.5, 4.02 * s); hut.add(m); windows.push(w); }
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 10), steel); ch.position.set(3 * s, 5, -1); hut.add(ch);
    g.add(hut); hut.updateMatrixWorld(true); steam.push(V3(3 * s, 6.2, -1).applyMatrix4(hut.matrixWorld));
  }

  // ---- fuel depot: horizontal tanks with frost
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 7, 24), white); t.rotation.z = Math.PI / 2; t.castShadow = true;
    at(t, 34, -58 + i * 3.4, 1.7); g.add(t);
  }

  // ---- the tracked tractor (cab, engine, two tracks, a light bar)
  const trac = new THREE.Group(); at(trac, -22, -20); trac.rotation.y = 0.5;
  const orange = frostedPaint('#C2501E', { frost: 0.6 });
  const tb = box(4.2, 1.6, 7.5, orange); tb.position.y = 1.9; trac.add(tb);
  const cab = box(3.4, 1.8, 2.6, orange); cab.position.set(0, 3.5, 1.8); trac.add(cab);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.1), new THREE.MeshStandardMaterial({ color: '#1A2430', roughness: 0.08, metalness: 0.6, envMapIntensity: 2 })); glass.position.set(0, 3.7, 3.11); trac.add(glass);
  for (const sx of [-1.9, 1.9]) {
    const tr = box(1.3, 1.4, 8.2, frostedPaint('#22262B', { frost: 0.9, ribs: 0.35 })); tr.position.set(sx, 0.8, 0); trac.add(tr);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7.5, 6) })); bar.position.set(0, 4.5, 3.0); trac.add(bar);
  const snowT = box(3.5, 0.3, 2.7, snow); snowT.position.set(0, 4.55, 1.8); trac.add(snowT);
  g.add(trac);

  // ---- radio masts: lattice in red/white bands, guy wires, blinking lamps
  const masts = [];
  const latticeR = frostedPaint('#C73A2A', { frost: 0.5 }), latticeW = frostedPaint('#E8E8E8', { frost: 0.3 });
  for (const [x, z, H] of [[14, -82, 30], [-34, -34, 22]]) {
    const m = new THREE.Group(); at(m, x, z);
    const seg = 2.0, legs = 3, r = 0.45;
    for (let k = 0; k < H / seg; k++) {
      const mat = Math.floor(k / 2) % 2 ? latticeW : latticeR;
      for (let l = 0; l < legs; l++) {
        const a = (l / legs) * Math.PI * 2, b = ((l + 1) / legs) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, seg, 5), mat); leg.position.set(Math.cos(a) * r, k * seg + seg / 2, Math.sin(a) * r); m.add(leg);
        const p0 = V3(Math.cos(a) * r, k * seg, Math.sin(a) * r), p1 = V3(Math.cos(b) * r, k * seg + seg, Math.sin(b) * r);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, p0.distanceTo(p1), 4), mat);
        br.position.copy(p0).add(p1).multiplyScalar(0.5); br.quaternion.setFromUnitVectors(V3(0, 1, 0), p1.clone().sub(p0).normalize()); m.add(br);
      }
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 0.8, 0.4) })); lamp.position.y = H + 0.2; m.add(lamp);
    const lamp2 = lamp.clone(); lamp2.position.y = H * 0.5; m.add(lamp2);
    const wires = [];
    for (let l = 0; l < 3; l++) { const a = l * 2.094 + 0.3; wires.push(V3(0, H * 0.9, 0), V3(Math.cos(a) * H * 0.6, 0, Math.sin(a) * H * 0.6)); }
    m.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wires), new THREE.LineBasicMaterial({ color: '#4A5560', transparent: true, opacity: 0.6 })));
    g.add(m); masts.push({ lamp, lamp2 });
  }

  // ---- weather mast with anemometer cups and a wind vane
  const wm = new THREE.Group(); at(wm, 4.5, -4);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 8, 10), steel); pole.position.y = 4; pole.castShadow = true; wm.add(pole);
  const cups = new THREE.Group(); cups.position.y = 8.1; wm.add(cups);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4), steel); arm.rotation.z = Math.PI / 2; arm.position.set(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15); arm.rotation.y = -a; cups.add(arm);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI), white); cup.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); cup.rotation.y = -a; cups.add(cup);
  }
  const vane = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.01), white); vane.position.set(0.2, 7.7, 0); wm.add(vane);
  g.add(wm);

  // ---- floodlights on poles (their beams are drawn as soft cones)
  const floods = [];
  for (const [x, z, aimx, aimz] of [[-3, -26, 0, 0], [18, -14, 6, 4]]) {
    const p = new THREE.Group(); at(p, x, z);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 8), steel); pl.position.y = 3.5; p.add(pl);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 11, 7) })); head.position.y = 7.1; p.add(head);
    g.add(p);
    const pos = V3(x, height(x, z) + 7.1, z), aim = V3(aimx, height(aimx, aimz), aimz);
    head.lookAt(aim);
    floods.push({ pos, aim, head });
  }

  // ---- the thermometer screen (louvered box on legs) and the hero thermometer on its post
  const screen = new THREE.Group(); at(screen, 1.5, -0.7); screen.rotation.y = -0.3;
  const louv = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.012, 0.07), white, 4 * 14);
  { let k = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let s = 0; s < 4; s++) for (let i = 0; i < 14; i++) {
      const ang = (s / 4) * Math.PI * 2; e.set(0.75, ang, 0, 'YXZ'); q.setFromEuler(e);
      const off = V3(0, 0, 0.36).applyAxisAngle(V3(0, 1, 0), ang);
      m4.compose(V3(off.x, 1.25 + i * 0.05, off.z), q, V3(1, 1, 1)); louv.setMatrixAt(k++, m4);
    } }
  louv.castShadow = true; screen.add(louv);
  const sroof = box(0.95, 0.06, 0.95, white); sroof.position.y = 2.0; screen.add(sroof);
  const sroof2 = box(0.85, 0.04, 0.85, white); sroof2.position.y = 1.93; screen.add(sroof2);
  const ssnow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), snow); ssnow.scale.set(0.5, 0.09, 0.5); ssnow.position.y = 2.04; screen.add(ssnow);
  const sfloor = box(0.75, 0.04, 0.75, white); sfloor.position.y = 1.2; screen.add(sfloor);
  for (const [x, z] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) { const l = box(0.05, 1.25, 0.05, white); l.position.set(x, 0.6, z); screen.add(l); }
  g.add(screen);

  const thermo = buildThermometer();
  const post = new THREE.Group(); at(post, 0, 0);
  const wood = frostedPaint('#4A3A2C', { frost: 0.7, rough: 0.8 });
  const pst = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.1), wood); pst.position.y = 1.05; pst.castShadow = true; post.add(pst);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), snow); cap.scale.set(0.08, 0.035, 0.08); cap.position.y = 2.11; post.add(cap);
  thermo.group.position.set(0, 1.62, 0.062); post.add(thermo.group);
  g.add(post);

  return { group: g, windows, masts, cups, steam, floods, thermo, post, screen, trac, main };
}

// ---------------------------------------------------------------- the thermometer
export function buildThermometer() {
  const g = new THREE.Group();
  // enamel scale with ticks every degree, numbers every ten, the Mars average marked in rust red
  const scaleTex = canvasTex(1024, 4096, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#E4DED0'); grd.addColorStop(0.5, '#F4F0E6'); grd.addColorStop(1, '#E2DCCD');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) { c.fillStyle = `rgba(${120 + Math.random() * 60},${110 + Math.random() * 50},${90},${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    const yOf = (T) => h * (1 - (0.5 + tempY(T) / 0.5));       // plate is 0.5 m tall, centred
    const cx = w * 0.5, gap = 52;
    c.fillStyle = '#17181B'; c.textBaseline = 'middle';
    for (let T = 10; T >= -100; T--) {
      const y = yOf(T), big = T % 10 === 0, mid = T % 5 === 0, L = big ? 150 : mid ? 100 : 60, th = big ? 9 : mid ? 6 : 4;
      c.fillRect(cx + gap, y - th / 2, L, th);
      c.fillRect(cx - gap - L, y - th / 2, L, th);
      if (big) {
        c.font = '700 112px Inter, Arial'; c.textAlign = 'right';
        c.fillText(T < 0 ? '−' + (-T) : String(T), cx - gap - 170, y + 4);
      }
    }
    // Mars average (-60 °C): a rust mark on the right
    const ym = yOf(-60);
    c.fillStyle = '#B83A1E'; c.fillRect(cx + gap, ym - 7, 230, 14);
    c.beginPath(); c.arc(cx + gap + 262, ym, 30, 0, Math.PI * 2); c.fill();
    c.font = '800 62px Inter, Arial'; c.textAlign = 'left'; c.fillText('MARS', cx + gap + 172, ym - 66); c.fillText('AVG', cx + gap + 172, ym + 70);
    c.fillStyle = '#17181B'; c.font = '800 150px Inter, Arial'; c.textAlign = 'center'; c.fillText('°C', cx, yOf(10) - 150);
    c.font = '600 44px Inter, Arial'; c.fillText('SPIRIT · −100…+10', cx, yOf(-100) + 175);
    // white enamel stripe behind the bore
    c.fillStyle = '#FFFFFF'; c.fillRect(cx - 30, yOf(10) - 60, 60, yOf(-100) - yOf(10) + 140);
  });
  const U = { uFrost: { value: 0.3 }, uT: { value: 0 } };
  const frostF = `
    float frostMask(vec2 p, float k){
      // feathery crystals from the edges inward
      float r = fbm(p * 9.) * 0.6 + fbm(p * 31.) * 0.4;
      float fern = 1. - abs(fbm(p * 22. + vec2(fbm(p * 6.) * 3.)) * 2. - 1.);
      fern = pow(fern, 6.);
      float edge = min(min(vFUv.x, 1. - vFUv.x) * 2.2, min(vFUv.y, 1. - vFUv.y) * 1.2);
      float m = smoothstep(k, k - 0.25, edge + 0.35 * r);
      return clamp(m * (0.45 + 0.9 * fern), 0., 1.);
    }`;
  const plateMat = patch(new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.32, metalness: 0.0 }), {
    uniforms: U, vHead: 'varying vec2 vFUv;', vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vFUv = uv;' }, fHead: `varying vec2 vFUv; uniform float uFrost, uT; ${frostF}`,
    frag: {
      '#include <color_fragment>': '#include <color_fragment>\n float fm = frostMask(vFUv * vec2(1., 8.), uFrost); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 1.0), fm * 0.92); diffuseColor.rgb *= vec3(0.94, 0.97, 1.03);',
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.6, fm);',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float sp = fract(sin(dot(floor(vFUv * vec2(160., 1280.)), vec2(12.98, 78.23))) * 43758.5);
        totalEmissiveRadiance += vec3(0.8, 0.9, 1.0) * smoothstep(0.995, 1., sp) * fm * 1.5;`,
    },
  });
  // plate with rounded corners
  const shape = new THREE.Shape(); const pw = 0.062, ph = 0.25, r = 0.02;
  shape.moveTo(-pw + r, -ph); shape.lineTo(pw - r, -ph); shape.quadraticCurveTo(pw, -ph, pw, -ph + r); shape.lineTo(pw, ph - r); shape.quadraticCurveTo(pw, ph, pw - r, ph);
  shape.lineTo(-pw + r, ph); shape.quadraticCurveTo(-pw, ph, -pw, ph - r); shape.lineTo(-pw, -ph + r); shape.quadraticCurveTo(-pw, -ph, -pw + r, -ph);
  const pg = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3 });
  // uv: map x,y in the plate to 0..1
  { const p = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + pw) / (2 * pw), (p.getY(i) + ph) / (2 * ph)); }
  const plate = new THREE.Mesh(pg, plateMat); plate.position.z = -0.006; plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
  // aluminium frame, screws
  const alu = new THREE.MeshStandardMaterial({ color: '#B9BEC4', roughness: 0.28, metalness: 1 });
  for (const y of [-0.235, 0.235]) for (const x of [-0.045, 0.045]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 16), alu); s.rotation.x = Math.PI / 2; s.position.set(x, y, 0.003); g.add(s); }
  // glass tube, bulb, clips
  const glassMat = patch(new THREE.MeshPhysicalMaterial({ color: '#F4FBFF', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1, envMapIntensity: 1.6, depthWrite: false }), {
    uniforms: U, vHead: 'varying vec2 vFUv;', vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vFUv = uv;' }, fHead: `varying vec2 vFUv; uniform float uFrost, uT; ${frostF}`,
    frag: {
      '#include <color_fragment>': '#include <color_fragment>\n float fm = frostMask(vFUv * vec2(1., 6.) + 0.3, uFrost * 0.9) * smoothstep(0.3, 0.9, vFUv.y + 0.2 * fbm(vFUv * 9.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 1.0), fm); diffuseColor.a = mix(diffuseColor.a, 0.6, fm * 0.9);',
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.55, fm);',
    },
  });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.44, 32, 1, true), glassMat); tube.position.set(0, 0.01, 0.012); g.add(tube);
  const tcap = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassMat); tcap.position.set(0, 0.23, 0.012); g.add(tcap);
  const bulbG = new THREE.Mesh(new THREE.SphereGeometry(0.011, 32, 16), glassMat); bulbG.scale.set(1, 1.5, 1); bulbG.position.set(0, -0.228, 0.012); g.add(bulbG);
  const redMat = new THREE.MeshStandardMaterial({ color: '#E0101C', roughness: 0.15, metalness: 0, emissive: new THREE.Color('#B0040E'), emissiveIntensity: 0.9 });
  const bulbR = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 24, 12), redMat); bulbR.scale.set(1, 1.5, 1); bulbR.position.copy(bulbG.position); g.add(bulbR);
  const colGeo = new THREE.CylinderGeometry(0.0029, 0.0029, 1, 16); colGeo.translate(0, 0.5, 0);
  const column = new THREE.Mesh(colGeo, redMat); column.position.set(0, -0.215, 0.012); g.add(column);
  const menis = new THREE.Mesh(new THREE.SphereGeometry(0.0029, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), redMat); menis.scale.y = 0.6; g.add(menis);
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.43, 8), new THREE.MeshBasicMaterial({ color: '#C9D4DC', transparent: true, opacity: 0.35 })); bore.position.set(0, 0.01, 0.012); g.add(bore);
  for (const y of [0.16, -0.13]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0018, 8, 24, Math.PI), alu); c.position.set(0, y, 0.012); g.add(c); }
  {
    const nd = 900, ng = new THREE.ConeGeometry(0.0007, 1, 4); ng.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(ng, new THREE.MeshStandardMaterial({ color: '#EEF6FF', roughness: 0.25, metalness: 0, emissive: new THREE.Color('#203048'), envMapIntensity: 2 }), nd);
    const rr = mulberry(5), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < nd; i++) {
      const side = rr() < 0.8 ? (rr() < 0.5 ? -1 : 1) : 0;
      let x, y, dir;
      if (side) { x = side * (pw + 0.0005); y = -ph + rr() * 2 * ph; dir = V3(side, (rr() - 0.5) * 1.2, (rr() - 0.3) * 0.8); }
      else { x = -pw + rr() * 2 * pw; y = ph + 0.0005; dir = V3((rr() - 0.5) * 1.2, 1, (rr() - 0.3) * 0.8); }
      const len = 0.0015 + Math.pow(rr(), 3.5) * 0.014 * (0.5 + 0.5 * Math.sin(y * 90 + x * 50));
      q.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
      m4.compose(V3(x, y, 0.001 + rr() * 0.004), q, V3(1 + rr(), len, 1 + rr())); im.setMatrixAt(i, m4);
    }
    g.add(im);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.material !== glassMat && o.material !== redMat && o !== bore; });
  function setTemp(T) {
    const y = tempY(T);
    column.scale.y = Math.max(0.001, y + 0.215); menis.position.set(0, y, 0.012);
  }
  setTemp(-50);
  return { group: g, U, setTemp, plate, column };
}
