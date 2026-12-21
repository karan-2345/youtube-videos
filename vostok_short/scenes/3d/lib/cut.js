// scenes/3d/lib/cut.js -- a cut-open slab of the East Antarctic ice sheet (1 unit = 100 m, so 37.7 units of ice; the
// width is squeezed, "not to scale"): the station tiny on top, 3,769 m of ice in layers (snow, firn, bubbly glacier
// ice, dust bands, clear deep ice, refrozen lake ice at the bottom), the borehole, the hidden lake (dark blue-green
// water with drifting motes and light), the rock basin with the Earth's heat glowing beneath, and two water cubes for
// the comparison with Lake Ontario (volumes as cubes).
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export const CUT = { ice: 37.7, lake: 6.5, w: 70, d: 26 };

export function buildCut() {
  const g = new THREE.Group();
  const { ice, lake, w, d } = CUT;
  const U = { uT: { value: 0 }, uGlow: { value: 1 }, uHeat: { value: 0 }, uOrigin: { value: new THREE.Vector3() } };
  // ---- the ice block: top at y=0, bottom at y=-ice; the front face (z = d/2) is the cut
  const faceMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'uniform vec3 uOrigin; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - uOrigin; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform float uT, uGlow; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float bandAt(float y, float d){ float q = (y - d) / 0.16; return exp(-q * q); }
      void main(){
        vec3 P = vP;
        float yy = -P.y;
        float depth = clamp(yy / ${ice.toFixed(2)}, 0., 1.);
        // layers, gently folded deeper down
        float fold = (fbm(vec2(P.x * 0.03 + 2., 1.)) - 0.5) * 2.2 * depth * depth + (fbm(vec2(P.x * 0.12, 5.)) - 0.5) * 0.25;
        float y2 = yy + fold;
        float fine = sin(y2 * mix(14., 3.5, depth) * 6.2831) * 0.5 + 0.5;
        float broad = fbm(vec2(P.x * 0.02, y2 * 0.9));
        vec3 firn = vec3(0.86, 0.91, 0.97), glac = vec3(0.4, 0.62, 0.86), deep = vec3(0.12, 0.33, 0.6), accr = vec3(0.1, 0.42, 0.56);
        vec3 c = mix(firn, glac, smoothstep(0.0, 0.035, depth));
        c = mix(c, deep, smoothstep(0.15, 0.9, depth));
        c = mix(c, accr, smoothstep(0.955, 0.985, depth));
        c *= 0.78 + 0.22 * fine * (1. - 0.6 * depth) + 0.45 * (broad - 0.5) + 0.12 * sin(y2 * 0.9 + broad * 3.);
        // dust and ash bands from old eruptions and dusty ice ages
        float dust = 0.;
        for (int i = 0; i < 7; i++){ float d = 3.1 + float(i) * 4.7 + 0.8 * sin(float(i) * 3.7); dust += bandAt(y2, d) * (0.55 + 0.45 * fbm(vec2(P.x * 0.3, float(i)))); }
        c = mix(c, vec3(0.3, 0.3, 0.33) * (0.6 + 0.4 * depth), clamp(dust, 0., 1.) * 0.55 * (1. - smoothstep(0.93, 0.96, depth)));
        // bubbles: tiny bright specks, fading out below ~1.2 km
        vec2 q = P.xy * 7.;
        vec2 cell = floor(q); vec2 f = fract(q) - 0.5 - (vec2(hs(cell + 3.), hs(cell + 7.)) - 0.5) * 0.7;
        float bub = smoothstep(0.06, 0.0, length(f)) * step(0.72 + 0.28 * smoothstep(0.02, 0.32, depth), hs(cell));
        c += vec3(0.75, 0.85, 0.95) * bub * 0.55;
        // light scattering down from the surface and a cold inner glow
        c *= 0.75 + 0.45 * exp(-yy / 9.);
        c += vec3(0.02, 0.1, 0.2) * uGlow * fbm(P.xy * 0.06 + vec2(uT * 0.01, 0.)) * (0.4 + depth);
        // the snow on top
        c = mix(c, vec3(0.94, 0.96, 1.0), smoothstep(-0.5, 0.05, P.y) * 0.85);
        // a polished, wet-looking cut: a soft sheen at grazing angles
        float fr = pow(1. - max(dot(vN, vV), 0.), 4.);
        c += vec3(0.25, 0.4, 0.55) * fr * 0.35;
        float face = smoothstep(0.5, 0.9, vN.z);
        c = mix(c * vec3(0.5, 0.62, 0.78), c, face);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const block = new THREE.Mesh(new THREE.BoxGeometry(w, ice, d), faceMat); block.position.y = -ice / 2; g.add(block);
  // a thin glassy sheen on the face (reflections and a cold rim)
  // ---- snow on top with a ridge line, the tiny station and its lights
  const topMat = new THREE.MeshStandardMaterial({ color: '#E8EEF6', roughness: 0.8 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), topMat); top.position.y = 0.15; g.add(top);
  const st = new THREE.Group(); st.position.set(-6, 0.3, 2); g.add(st);
  const red = new THREE.MeshStandardMaterial({ color: '#B3402A', roughness: 0.6 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.7), red); b1.position.y = 0.4; st.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.6), new THREE.MeshStandardMaterial({ color: '#5C3B2A', roughness: 0.8 })); b2.position.set(2.0, 0.15, -0.6); st.add(b2);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), new THREE.MeshStandardMaterial({ color: '#C73A2A' })); mast.position.set(-1.6, 1.1, -0.6); st.add(mast);
  const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.2) });
  for (let i = 0; i < 6; i++) { const wdw = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), winM); wdw.position.set(-1 + i * 0.4, 0.45, 0.352); st.add(wdw); }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.5, 0.3) })); lamp.position.set(-1.6, 2.25, -0.6); st.add(lamp);
  // ---- the borehole on the face: a dark thread from the station down to the lake
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, ice, 8), new THREE.MeshBasicMaterial({ color: '#203040', transparent: true, opacity: 0.8 }));
  bore.position.set(-5.2, -ice / 2, d / 2 + 0.02); g.add(bore);
  // ---- the lake: a water body under the ice (its own cut face), the ice ceiling's underside, motes
  const waterMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'uniform vec3 uOrigin; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - uOrigin; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform float uT, uHeat; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float k = clamp((vP.y + ${(ice + lake).toFixed(2)}) / ${lake.toFixed(2)}, 0., 1.);   // 0 bottom, 1 top (local)
        vec3 c = mix(vec3(0.0, 0.02, 0.05), vec3(0.02, 0.2, 0.28), pow(k, 1.8));
        c += vec3(0.1, 0.5, 0.6) * pow(k, 14.) * 0.6;
        float rays = pow(fbm(vec2(vP.x * 0.4 - vP.y * 0.15, uT * 0.05)), 3.) * smoothstep(0.2, 1., k);
        c += vec3(0.05, 0.3, 0.35) * rays * 0.8;
        // caustic shimmer from light in the ice above, drifting
        vec2 q = vP.xz * 0.6 + vec2(vP.y * 0.3);
        float ca = pow(abs(sin(fbm(q + uT * 0.12) * 12.)), 8.) * 0.5 + pow(abs(sin(fbm(q * 1.7 - uT * 0.09) * 9.)), 10.) * 0.4;
        c += vec3(0.1, 0.45, 0.5) * ca * smoothstep(0.3, 1., k) * 0.6;
        // the heat from below
        c += vec3(0.6, 0.16, 0.02) * uHeat * pow(1. - k, 3.) * (0.6 + 0.4 * fbm(vP.xz * 0.2 + uT * 0.05));
        float face = smoothstep(0.5, 0.9, vN.z);
        c *= mix(0.5, 1., face);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const LW = w * 0.82;
  const water = new THREE.Mesh(new THREE.BoxGeometry(LW, lake, d * 0.9), waterMat); water.position.set(4, -ice - lake / 2, -d * 0.05); g.add(water);
  // rock basin around and under the lake
  const rockMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'uniform vec3 uOrigin; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - uOrigin; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform float uT, uHeat; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float n = fbm(vP.xy * 0.25) * 0.55 + fbm(vP.xy * 1.6) * 0.3 + fbm(vP.xy * 7.) * 0.15;
        vec3 c = mix(vec3(0.05, 0.05, 0.06), vec3(0.2, 0.18, 0.17), n);
        float crack = smoothstep(0.012, 0.0, abs(fbm(vP.xy * 0.35 + 3.) - 0.5)) * 0.6;
        c *= 1. - 0.5 * crack;
        float depth = -vP.y - ${(ice + lake).toFixed(2)};
        float glow = smoothstep(3., 20., depth) * (0.4 + 0.6 * fbm(vP.xy * 0.25 + vec2(0., uT * 0.05)));
        c += vec3(1.0, 0.28, 0.04) * uHeat * glow * 0.55 + vec3(1., 0.4, 0.1) * uHeat * crack * smoothstep(6., 20., depth) * 0.5;
        float face = smoothstep(0.5, 0.9, vN.z);
        c *= mix(0.5, 1., face);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  // rock: everything from the ice base down, minus the lake (two side walls and a floor)
  const rockH = 22;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, rockH, d), rockMat); floor.position.y = -ice - lake - rockH / 2; g.add(floor);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry((w - LW) / 2 + 4 - 4, lake, d), rockMat);
  const leftW = (w / 2) + (4 - LW / 2); // from -w/2 to the lake's left edge
  sideL.geometry = new THREE.BoxGeometry(leftW, lake, d); sideL.position.set(-w / 2 + leftW / 2, -ice - lake / 2, 0); g.add(sideL);
  const rightW = w / 2 - (4 + LW / 2);
  const sideR = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.1, rightW), lake, d), rockMat); sideR.position.set(w / 2 - rightW / 2, -ice - lake / 2, 0); g.add(sideR);
  // motes in the lake
  const rnd = mulberry(8), nM = 900, mp = new Float32Array(nM * 3);
  for (let i = 0; i < nM; i++) { mp[i * 3] = 4 + (rnd() - 0.5) * LW; mp[i * 3 + 1] = -ice - lake * rnd(); mp[i * 3 + 2] = d * 0.45 + 0.2 + rnd() * 5; }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: new THREE.Color(0.4, 0.9, 1.0), size: 0.07, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(motes);
  // ---- the comparison cubes (volumes): Lake Vostok 5,400 km3 vs Lake Ontario 1,640 km3 -> edge 17.5 : 11.8
  const cubeMat = (c1) => new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(c1) }, uO: { value: 0 }, uFill: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vV; void main(){ vL = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */`
      uniform vec3 uC; uniform float uO, uFill; varying vec3 vL; varying vec3 vN; varying vec3 vV;
      void main(){
        if (vL.y > uFill - 0.5) discard;
        float fr = pow(1. - abs(dot(vN, vV)), 2.);
        vec3 a = abs(vL);
        float edge = smoothstep(0.47, 0.5, max(max(min(a.x, a.y), min(a.y, a.z)), min(a.x, a.z)));
        vec3 c = uC * (0.35 + 0.9 * fr) + vec3(0.7, 0.95, 1.) * edge * 0.9;
        gl_FragColor = vec4(c, (0.35 + 0.5 * fr + 0.6 * edge) * uO);
      }`,
  });
  const cubeV = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), cubeMat('#1D8FB0')); cubeV.scale.setScalar(10.5);
  const cubeO = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), cubeMat('#3A7FD0')); cubeO.scale.setScalar(7.08);
  const cubes = new THREE.Group(); cubes.add(cubeV, cubeO); g.add(cubes);
  cubeV.renderOrder = 8; cubeO.renderOrder = 8;
  return { group: g, U, st, cubes, cubeV, cubeO, motes, water, lamp };
}
