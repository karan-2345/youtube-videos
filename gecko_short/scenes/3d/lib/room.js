// scenes/3d/lib/room.js -- a warm tropical room at night, seen from below: a lime-plaster ceiling (trowel waves,
// grit, hairline cracks, fine enough for a macro lens on a toe), dark teak beams, a frosted-glass pendant lamp with
// a brass cap and moths circling it, lime-washed walls and a window onto a blue night with palm fronds.
// Units: metres, the ceiling is the plane y = CEIL facing down.
//   buildRoom({ D }) -> { group, CEIL, LAMP, lights, update(t), ceilMat }
import * as THREE from 'three';
import { patch, NOISE } from './common.js';

export const CEIL = 2.6;
export const LAMP = new THREE.Vector3(0.2, 2.53, 0.16);         // the key bulb's filament centre (just off-screen in the hook)
export const LAMP2 = new THREE.Vector3(0.10, 2.545, -0.55);     // a second bulb glowing behind the gecko

const PLASTER = `
  float plasterH(vec2 p, float fw){
    // trowel waves (10 cm), grit (1 mm), sand grains and pores (0.3 mm); heights in metres. Each octave fades out
    // when it gets smaller than a few pixels (fw = metres per pixel), so grazing views don't streak.
    float h = (fbm(p * 7.) - 0.5) * 0.0012;
    h += (fbm(p * 90. + 3.) - 0.5) * 0.00018 * (1. - smoothstep(0.002, 0.006, fw));
    h += (vnoise(p * 900.) - 0.5) * 0.00007 * (1. - smoothstep(0.0002, 0.0008, fw));
    h += (vnoise(p * 3100. + 7.) - 0.5) * 0.00003 * (1. - smoothstep(0.00006, 0.00024, fw));
    return h;
  }
`;

export function ceilingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  patch(m, {
    vHead: 'varying vec3 vW;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;' },
    fHead: `varying vec3 vW; ${PLASTER}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 P = vW.xz;
        float m1 = fbm(P * 2.3), m2 = fbm(P * 21. + 5.);
        vec3 c = mix(vec3(0.66, 0.62, 0.55), vec3(0.76, 0.73, 0.66), m1);
        c *= 0.94 + 0.08 * m2;
        float fwc = length(fwidth(vW));
        c *= 1. + (vnoise(P * 900.) - 0.5) * 0.12 * (1. - smoothstep(0.0002, 0.0008, fwc));
        // faint water stains near the beams and hairline cracks
        c = mix(c, c * vec3(0.86, 0.80, 0.70), smoothstep(0.62, 0.8, fbm(P * 1.3 + 9.)) * 0.5);
        float cr = abs(fbm(P * 4. + vec2(3., 1.)) - 0.5);
        c *= 1. - 0.35 * smoothstep(0.006, 0.0, cr) * smoothstep(0.5, 0.7, fbm(P * 3. + 2.));
        diffuseColor.rgb = c;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          float hh = plasterH(vW.xz, length(fwidth(vW)));
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          vec2 dh = vec2(dFdx(hh), dFdy(hh));
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }`,
    },
  });
  return m;
}

function woodMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 });
  patch(m, {
    vHead: 'varying vec3 vL;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position;' },
    fHead: 'varying vec3 vL;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float r = length(vL.yz + vec2(0.3, 0.2)) * 60. + fbm(vL.xy * vec2(3., 40.)) * 6.;
        float g = smoothstep(0.2, 0.9, sin(r) * 0.5 + 0.5);
        vec3 c = mix(vec3(0.10, 0.055, 0.03), vec3(0.20, 0.11, 0.06), g);
        c *= 0.8 + 0.3 * fbm(vL.xz * vec2(2., 30.) + 4.);
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = 0.45 + 0.2 * fbm(vL.xy * vec2(4., 60.));`,
    },
  });
  return m;
}

function wallMaterial(tint) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  patch(m, {
    vHead: 'varying vec3 vW;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;' },
    fHead: 'varying vec3 vW;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 P = vW.xy + vW.zz;
        vec3 c = mix(vec3(${tint[0]}), vec3(${tint[1]}), fbm(P * 1.7));
        c *= 0.9 + 0.12 * fbm(P * 13.);
        diffuseColor.rgb = c;`,
    },
  });
  return m;
}

/** A night window: deep blue sky with a moon glow and palm fronds swaying (an emissive picture). */
function windowMaterial(D) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uD: { value: D } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float uT, uD; varying vec2 vUv;
      void main(){
        vec2 p = vUv;
        vec3 sky = mix(vec3(0.010, 0.020, 0.060), vec3(0.030, 0.070, 0.170), p.y);
        sky += vec3(0.25, 0.30, 0.40) * 0.35 * exp(-length((p - vec2(0.72, 0.78)) * vec2(1.4, 1.)) * 7.);
        float st = step(0.996, h21(floor(p * vec2(220., 300.)))) * p.y;
        sky += st * 0.4;
        // palm fronds: a dark silhouette swaying slowly (period = the whole film)
        float sway = 0.015 * sin(6.2831853 * uT / uD * 3.) + 0.008 * sin(6.2831853 * uT / uD * 7.);
        vec2 q = p - vec2(0.18 + sway, 0.95);
        float fr = 0.;
        for (int i = 0; i < 9; i++) {
          float a = -2.6 + float(i) * 0.33 + sway * 3.;
          vec2 d = vec2(cos(a), sin(a));
          float s = dot(q, d), w = dot(q, vec2(-d.y, d.x));
          float len = 0.55 + 0.1 * sin(float(i) * 3.1);
          float bend = s * s * 0.35;
          float leaf = step(0., s) * step(s, len) * step(abs(w + bend), 0.012 + 0.05 * s * (1. - s / len) * (0.6 + 0.4 * step(0.5, fract(s * 34.))));
          fr = max(fr, leaf);
        }
        vec3 c = mix(sky, vec3(0.004, 0.006, 0.012), fr);
        // window bars
        float bar = step(abs(p.x - 0.5), 0.012) + step(abs(p.y - 0.5), 0.012);
        c = mix(c, vec3(0.03, 0.02, 0.015), min(bar, 1.));
        gl_FragColor = vec4(c * 1.4, 1.);
      }`,
  });
}

function makeBulb(group, LAMP, S) {
  // the lamp: a bare filament bulb on a short braided cord from a brass ceiling rose
  const brass = new THREE.MeshStandardMaterial({ color: '#B8924E', roughness: 0.28, metalness: 1 });
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.012, 40), brass);
  rose.position.set(LAMP.x, CEIL - 0.006, LAMP.z); group.add(rose);
  const sockTop = LAMP.y + 0.062 * S;
  const cordLen = CEIL - 0.012 - sockTop;
  const cordMat = new THREE.MeshStandardMaterial({ color: '#2A1E16', roughness: 0.7 });
  patch(cordMat, { vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position;' }, fHead: 'varying vec3 vL;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float br = sin(vL.y * 900. + atan(vL.z, vL.x) * 3.) * 0.5 + 0.5; diffuseColor.rgb *= 0.7 + 0.5 * br;` } });
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, cordLen, 12), cordMat);
  cord.position.set(LAMP.x, CEIL - 0.012 - cordLen / 2, LAMP.z); group.add(cord);
  const sock = new THREE.Mesh(new THREE.LatheGeometry([[0.004, 0.034], [0.012, 0.033], [0.0135, 0.028], [0.0135, 0.004], [0.0148, 0.0], [0.0148, -0.006], [0.0125, -0.008]].map(([r, y]) => new THREE.Vector2(r, y)), 40), brass);
  sock.position.set(LAMP.x, LAMP.y + 0.028 * S, LAMP.z); sock.scale.setScalar(S); group.add(sock);
  // the glass: an ST-shaped lathe, clear with a warm sheen (the filament light scattering in it)
  const prof = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, y = 0.020 - u * 0.088;               // from the neck (top) to the tip
    const r = u < 0.18 ? 0.0105 + 0.004 * (u / 0.18) : 0.0145 + 0.0175 * Math.sin(Math.min(1, (u - 0.18) / 0.62) * Math.PI * 0.5) ** 0.8;
    const rr = u > 0.8 ? r * Math.sqrt(Math.max(0, 1 - ((u - 0.8) / 0.2) ** 2)) : r;
    prof.push(new THREE.Vector2(Math.max(rr, 0.0005), y));
  }
  prof.reverse();
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#FFE9C8', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.03, emissive: new THREE.Color('#FFB070'), emissiveIntensity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  patch(glassMat, {
    vHead: 'varying vec3 vN2; varying vec3 vV2;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vN2 = normalMatrix * normal; vV2 = -(modelViewMatrix * vec4(position, 1.)).xyz;' },
    fHead: 'varying vec3 vN2; varying vec3 vV2;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float fr = 1. - abs(dot(normalize(vN2), normalize(vV2)));
      totalEmissiveRadiance *= 0.25 + 2.2 * fr * fr;` },
  });
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glassMat);
  glass.position.copy(LAMP); glass.scale.setScalar(S); glass.renderOrder = 2; group.add(glass);
  // the filament: a squirrel cage of glowing loops on support wires
  const filMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFB15C').multiplyScalar(26) });
  const wireMat = new THREE.MeshStandardMaterial({ color: '#8A7A66', roughness: 0.3, metalness: 1 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0035, 0.03, 16), new THREE.MeshPhysicalMaterial({ color: '#FFF4E4', transparent: true, opacity: 0.35, roughness: 0.05 }));
  stem.position.set(LAMP.x, LAMP.y + 0.008 * S, LAMP.z); stem.scale.setScalar(S); group.add(stem);
  const NF = 8;
  for (let i = 0; i < NF; i++) {
    const a = (i / NF) * Math.PI * 2;
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const u = k / 24, rr = 0.0045 + 0.0035 * Math.sin(Math.PI * u);
      pts.push(new THREE.Vector3(Math.cos(a) * rr, 0.004 - 0.03 * u, Math.sin(a) * rr));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.00045, 5), filMat);
    tube.position.copy(LAMP); tube.scale.setScalar(S); group.add(tube);
    const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.00025, 0.00025, 0.012, 4), wireMat);
    sup.position.copy(LAMP).add(new THREE.Vector3(Math.cos(a) * 0.0045, -0.03, Math.sin(a) * 0.0045).multiplyScalar(S)); sup.scale.setScalar(S); group.add(sup);
  }
  return { glass, rose, cord, sock };

}

export function buildRoom({ D = 70 } = {}) {
  const group = new THREE.Group();
  const ceilMat = ceilingMaterial();
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = CEIL; ceil.receiveShadow = true;
  group.add(ceil);
  // beams along x, under the ceiling
  const wood = woodMaterial();
  for (const z of [-1.15, 0.85, 2.85, -3.15]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 0.17, 0.13), wood);
    b.position.set(0, CEIL - 0.085, z); b.castShadow = true; b.receiveShadow = true; group.add(b);
  }
  // walls: back wall (z = -3.2) with the window, side wall (x = 3.4)
  const wallA = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), wallMaterial(['0.62, 0.55, 0.45', '0.72, 0.65, 0.53']));
  wallA.position.set(0, CEIL - 1.6, -3.4); group.add(wallA);
  const wallB = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), wallMaterial(['0.55, 0.50, 0.42', '0.66, 0.60, 0.50']));
  wallB.rotation.y = -Math.PI / 2; wallB.position.set(3.6, CEIL - 1.6, 0); group.add(wallB);
  const winMat = windowMaterial(D);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), winMat);
  win.position.set(-0.9, CEIL - 1.35, -3.39); group.add(win);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.62, 0.06), wood); frame.position.set(-0.9, CEIL - 1.35, -3.43); group.add(frame);

  const bulbs = [makeBulb(group, LAMP, 0.72), makeBulb(group, LAMP2, 0.72)];
  const globe = bulbs[1].glass;

  // lights: the near bulb is the key (a shadowed spot aimed at the gecko and the ceiling around it, plus an
  // unshadowed point for the rest of the room), the far bulb a warm rim, a cool moonlight from the window, a bounce
  const warm = new THREE.Color('#FFC690');
  const LC = LAMP.clone().add(new THREE.Vector3(0, -0.011, 0));
  const key = new THREE.SpotLight(warm, 0.55, 6, 1.25, 0.7, 2);
  key.position.copy(LC); key.target.position.set(-0.05, CEIL - 0.1, -0.05);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.00008; key.shadow.normalBias = 0.0006;
  key.shadow.camera.near = 0.01; key.shadow.camera.far = 3; key.shadow.radius = 2;
  const fill = new THREE.PointLight(warm, 0.08, 12, 2); fill.position.copy(LC);
  const rim = new THREE.PointLight(warm, 0.35, 12, 2); rim.position.copy(LAMP2).add(new THREE.Vector3(0, -0.011, 0));
  const moon = new THREE.DirectionalLight(new THREE.Color('#7F9FE8'), 0.35); moon.position.set(-0.8, 1.7, -2.5); moon.target.position.set(0, CEIL, 0);
  const amb = new THREE.HemisphereLight(new THREE.Color('#2A2A38'), new THREE.Color('#3A2A1C'), 0.12);
  const bounce = new THREE.DirectionalLight(new THREE.Color('#FFD2A8'), 0.12); bounce.position.set(-0.4, 1.4, 1.5); bounce.target.position.set(0, CEIL, 0);
  group.add(key, key.target, fill, rim, moon, moon.target, amb, bounce, bounce.target);

  // moths around the lamp: a body and two pairs of wings flapping; paths repeat over the film
  const mothMat = new THREE.MeshStandardMaterial({ color: '#C9B89A', roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const moths = [];
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.004, 0, 0.016, -0.012, 0, 0.013, 0, 0, 0, -0.012, 0, 0.013, -0.011, 0, 0.002], 3));
  wingGeo.computeVertexNormals();
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.009, 4, 8), mothMat); body.rotation.z = Math.PI / 2; m.add(body);
    const wl = new THREE.Mesh(wingGeo, mothMat), wr = new THREE.Mesh(wingGeo, mothMat); wr.scale.z = -1;
    m.add(wl, wr); group.add(m);
    moths.push({ g: m, wl, wr, k: [3, 4, 5, 3][i] * (i % 2 ? -1 : 1), ph: i * 1.7, r: 0.04 + (i % 2) * 0.03, y: [-0.02, 0.01, -0.04, 0.0][i], at: i < 2 ? LAMP2 : LAMP });
  }
  const TAU = Math.PI * 2;
  function update(t) {
    winMat.uniforms.uT.value = t;
    for (const mo of moths) {
      const a = TAU * mo.k * t / D + mo.ph, w = TAU * (mo.k * 3) * t / D;
      const r = mo.r + 0.04 * Math.sin(w + mo.ph);
      const L = mo.at, x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r * 1.3, y = Math.min(CEIL - 0.012, L.y + mo.y + 0.03 * Math.sin(w * 1.3 + mo.ph));
      mo.g.position.set(x, y, z);
      mo.g.rotation.set(0.2 * Math.sin(w), -a - Math.PI / 2 + 0.3 * Math.sin(w * 0.7), 0);
      const flap = Math.sin(TAU * Math.round(D * 13) * t / D + mo.ph) * 0.9;   // ~13 beats a second, whole cycles over the film
      mo.wl.rotation.x = flap; mo.wr.rotation.x = -flap;
    }
  }
  return { group, CEIL, LAMP, LAMP2, key, fill, rim, moon, amb, bounce, globe, bulbs, update, ceilMat, ceil };
}

/**
 * A cartoon iron weight stamped "130 kg" (iron at 7.8 g/cm3: a 30 x 24 cm base, 24 cm tall, about the real size),
 * with a ring on top. Origin at the middle of its base; ringY = the top of the ring.
 */
export function buildWeight() {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#2B2D31', roughness: 0.5, metalness: 0.85 });
  patch(iron, { vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position;' }, fHead: `varying vec3 vL;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = fbm(vL.xy * 30. + vL.z * 17.), r = smoothstep(0.62, 0.8, fbm(vL.xz * 9. + vL.y * 5. + 3.));
      diffuseColor.rgb *= 0.8 + 0.35 * n; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.10, 0.05), r * 0.5);`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
      roughnessFactor = 0.42 + 0.3 * fbm(vL.xz * 40. + vL.y * 9.);` } });
  // a four-sided frustum with softened edges: a lathe of a rounded square, profile from the base to the top
  const DZ = 0.8;                                            // the base is 0.24 x 0.19 m, the top 0.16 x 0.13
  const fr = (rt, rb, h) => { const gg = new THREE.CylinderGeometry(rt, rb, h, 4, 6); gg.rotateY(Math.PI / 4); gg.scale(1, 1, DZ); gg.computeVertexNormals(); return gg; };
  const body = new THREE.Mesh(fr(0.115, 0.17, 0.24), iron); body.position.y = 0.12; body.castShadow = true; g.add(body);
  const lip = new THREE.Mesh(fr(0.17, 0.175, 0.022), iron); lip.position.y = 0.011; g.add(lip);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.03, 24), iron); neck.position.y = 0.25; g.add(neck);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 16, 48), iron); ring.position.y = 0.3; g.add(ring);
  // the stamp on the front face
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const cx = cv.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, 512, 256);
  cx.font = '800 128px Inter, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillStyle = '#fff'; cx.fillText('130 kg', 256, 168);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const stampMat = new THREE.MeshStandardMaterial({ color: '#C9C2B4', roughness: 0.35, metalness: 0.9, alphaMap: tex, transparent: true, bumpMap: tex, bumpScale: 2, depthWrite: false });
  const hb = 0.17 * Math.SQRT1_2 * DZ, ht = 0.115 * Math.SQRT1_2 * DZ;       // half-depth at the base and the top
  const slope = Math.atan2(hb - ht, 0.24);
  for (const sd of [1, -1]) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), stampMat);
    st.position.set(0, 0.12, sd * ((hb + ht) / 2 + 0.0012));
    st.rotation.set(sd * slope, sd > 0 ? 0 : Math.PI, 0, 'YXZ'); g.add(st);
  }
  const mats = [iron, stampMat];
  return { group: g, ringY: 0.312, setOpacity(o) { iron.transparent = o < 0.999; iron.opacity = o; stampMat.opacity = o; } };
}

/** An environment map for the room (warm lamp, dark walls, the blue window) for reflections on skin and eyes. */
export function roomEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const sh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; void main(){
      vec3 c = mix(vec3(0.05, 0.04, 0.03), vec3(0.16, 0.13, 0.10), smoothstep(-0.3, 0.9, vD.y));
      c += vec3(9., 5.6, 3.0) * pow(max(dot(vD, normalize(vec3(0.3, 0.1, -0.2))), 0.), 60.);
      c += vec3(0.05, 0.09, 0.22) * smoothstep(0.75, 0.95, dot(vD, normalize(vec3(-0.3, 0.1, -1.))));
      gl_FragColor = vec4(c, 1.); }`,
  }));
  s.add(sh);
  return pm.fromScene(s, 0.02).texture;
}
