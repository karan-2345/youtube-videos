// scenes/3d/lib/space.js -- low Earth orbit: the Earth as a backdrop that travels with the camera (real coastlines,
// deserts and forests by latitude, ice caps, moving clouds, the sun's glint on the sea, city lights on the night side,
// a blue limb of air that turns orange at the terminator), stars, the sun with a glare, a FOTON-style capsule with its
// open sample box (BIOPAN), and the plasma of re-entry.
import * as THREE from 'three';
import { NOISE, patch } from './common.js';

const FBM3 = `
  float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.07 + 13.7; a *= .5; } return s; }`;

// ---------------------------------------------------------------- the Earth backdrop
export function buildEarth({ R = 600, tex } = {}) {
  tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 8;
  const U = {
    uLand: { value: tex }, uSun: { value: new THREE.Vector3(0.5, 0.4, -0.7).normalize() }, uCloudT: { value: 0 },
    uSpin: { value: 0 }, uTilt: { value: 0.35 }, uSunCol: { value: new THREE.Color(1.0, 0.97, 0.92) }, uExpo: { value: 1 },
    uCenter: { value: new THREE.Vector3() }, uR: { value: R }, uAirK: { value: 0.0075 },
  };
  const vs = `varying vec3 vN, vPos, vObj; varying vec2 vUv;
    uniform float uSpin, uTilt;
    void main(){ vUv = uv;
      vObj = position / length(position);
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.); vPos = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  const earthMat = new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: false,
    vertexShader: vs,
    fragmentShader: `${NOISE}
      float fbmk(vec3 p, int oct){ float a = .5, s = 0., n = 0.; for (int i = 0; i < 10; i++){ if (i >= oct) break; s += a * vnoise3(p); n += a; p = p * 2.13 + 11.7; a *= .5; } return s / n; }
      uniform sampler2D uLand; uniform vec3 uSun, uSunCol; uniform float uCloudT, uExpo;
      varying vec3 vN, vPos, vObj; varying vec2 vUv;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vPos), L = normalize(uSun);
        vec3 Ld = texture2D(uLand, vUv).rgb;
        vec3 P = vObj;
        // a coastline with detail finer than the map: perturb the land threshold with small-scale noise
        float cn = fbmk(P * 160., 5) - 0.5;
        float land = smoothstep(0.42, 0.58, Ld.r + cn * 0.35), coast = Ld.g;
        float lat = (vUv.y - 0.5) * 180.;
        float r1 = fbmk(P * 9., 4), r2 = fbmk(P * 70. + 3., 5), r3 = fbmk(P * 420. + 9., 4), r4 = vnoise3(P * 2400.);
        float arid = smoothstep(8., 18., abs(lat)) * smoothstep(38., 26., abs(lat));
        vec3 forest = vec3(0.045, 0.09, 0.03), sav = vec3(0.24, 0.21, 0.1), desert = vec3(0.7, 0.47, 0.25), rock = vec3(0.36, 0.25, 0.16),
             tundra = vec3(0.25, 0.24, 0.2), ice = vec3(0.92, 0.95, 1.0);
        float wet = r1 + (r2 - 0.5) * 0.6 - arid * 0.45;
        vec3 lc = mix(desert, sav, smoothstep(0.32, 0.5, wet));
        lc = mix(lc, forest, smoothstep(0.48, 0.62, wet));
        lc = mix(lc, rock, smoothstep(0.55, 0.75, r3) * 0.55 * (1. - smoothstep(0.5, 0.62, wet)));           // ridges, wadis
        lc = mix(lc, desert * vec3(1.1, 0.95, 0.8), smoothstep(0.6, 0.85, r2) * arid * 0.6);                    // sand seas
        lc = mix(lc, tundra, smoothstep(50., 62., abs(lat) + r1 * 8.));
        lc = mix(lc, ice, smoothstep(64., 72., abs(lat) + (r1 - 0.5) * 14.));
        lc *= 0.72 + 0.4 * r3 + 0.14 * r4;
        vec3 deep = vec3(0.004, 0.022, 0.07), shal = vec3(0.012, 0.13, 0.19);
        vec3 oc = mix(deep, shal, smoothstep(0.1, 0.75, coast) * (1. - land)) * (0.85 + 0.3 * r2);
        vec3 alb = mix(oc, lc, land);
        // clouds: big weather systems from warped low-frequency noise, broken into cumulus fields up close
        vec3 Pc = P + vec3(uCloudT, 0., uCloudT * 0.3);
        float w = fbmk(Pc * 4.5, 4);
        float sys = fbmk(Pc * 3.4 + w * 1.7 + vec3(0., 3., 0.), 5);
        float band = 0.47 + 0.07 * cos(radians(lat) * 6.);
        float cu = fbmk(Pc * 140. + w * 3., 6);
        float fine = vnoise3(Pc * 1300.);
        float dens = sys * 0.75 + (cu - 0.5) * 0.55 + (fine - 0.5) * 0.08;
        float cov = smoothstep(band - 0.03, band + 0.11, dens);
        float thin = smoothstep(band - 0.12, band, dens) * 0.35 * smoothstep(0.55, 0.75, fbmk(Pc * 30. + 5., 4));   // cirrus veils
        cov = clamp(max(cov, thin), 0., 1.);
        float ndl = dot(N, L);
        float day = smoothstep(-0.1, 0.2, ndl);
        // cloud shadows: sample the cloud field a little toward the sun
        float sh = smoothstep(band - 0.03, band + 0.11, fbmk((Pc + L * 0.004) * 3.4 + w * 1.7 + vec3(0., 3., 0.), 5) * 0.75 + (cu - 0.5) * 0.55);
        vec3 col = alb * max(ndl, 0.) * 1.6 * uSunCol * (1. - 0.55 * sh * (1. - cov));
        vec3 H = normalize(L + V);
        float glint = pow(max(dot(N, H), 0.), 500.) * 2.2 + pow(max(dot(N, H), 0.), 80.) * 0.025;
        col += uSunCol * glint * (1. - land) * (1. - cov) * step(0., ndl);
        float lump = 0.82 + 0.3 * (cu - 0.5) * 2. + 0.12 * fine;
        vec3 cl = vec3(1.0, 0.99, 0.97) * (max(ndl, 0.) * 1.12 * lump + 0.02) * mix(vec3(1.0, 0.7, 0.45), vec3(1.), smoothstep(0.0, 0.3, ndl));
        col = mix(col, cl, cov * 0.97);
        float city = smoothstep(0.72, 0.95, vnoise3(P * 900.)) * smoothstep(0.42, 0.72, fbmk(P * 60., 4)) * land * (1. - smoothstep(58., 68., abs(lat)));
        col += vec3(1.0, 0.6, 0.22) * city * (1. - day) * 1.2 * (1. - cov * 0.85);
        float fr = pow(max(1. - max(dot(N, V), 0.), 0.), 4.);
        col = mix(col, vec3(0.3, 0.55, 1.0) * day, fr * 0.2);
        gl_FragColor = vec4(col * uExpo, 1.);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 128), earthMat);
  earth.renderOrder = -20; earth.frustumCulled = false;
  const spin = new THREE.Group(); spin.add(earth);
  const tilt = new THREE.Group(); tilt.add(spin);
  // the air: a shell lit along each view ray by how close the ray passes the ground (optical depth) and by the sun
  const airMat = new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: 'varying vec3 vPos; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun, uCenter; uniform float uR, uExpo, uAirK; varying vec3 vPos;
      void main(){
        vec3 o = cameraPosition, d = normalize(vPos - cameraPosition), oc = o - uCenter;
        float Ra = uR * 1.06, Hs = uR * 0.011;
        float b = dot(oc, d), c = dot(oc, oc) - Ra * Ra, disc = b * b - c;
        if (disc < 0.) { gl_FragColor = vec4(0.); return; }
        float t0 = max(-b - sqrt(disc), 0.), t1 = -b + sqrt(disc);
        float cg = dot(oc, oc) - uR * uR, dg = b * b - cg;
        if (dg > 0.) { float tg = -b - sqrt(dg); if (tg > 0.) t1 = min(t1, tg); }
        vec3 L = normalize(uSun), acc = vec3(0.);
        float dt = (t1 - t0) / 14.;
        for (int i = 0; i < 14; i++) {
          vec3 p = o + d * (t0 + (float(i) + 0.5) * dt);
          vec3 q = p - uCenter; float r = length(q);
          float dens = exp(-max(r - uR, 0.) / Hs);
          float s = dot(q / r, L);
          vec3 cc = mix(vec3(1.1, 0.4, 0.12), vec3(0.3, 0.56, 1.15), smoothstep(-0.06, 0.3, s));
          acc += cc * dens * smoothstep(-0.22, 0.12, s) * dt;
        }
        float ahead = pow(max(dot(d, L), 0.), 6.);
        gl_FragColor = vec4(acc * uAirK * (1. + ahead * 1.5) * uExpo, 1.);
      }`,
  });
  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 128, 64), airMat);
  air.renderOrder = -19; air.frustumCulled = false;
  const group = new THREE.Group(); group.add(tilt, air);

  // stars (a fixed sphere around the camera) and the sun with its glare
  const NS = 5000, sp = new Float32Array(NS * 3), sa = new Float32Array(NS);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < NS; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    sp.set([Math.cos(a) * r * 3000, z * 3000, Math.sin(a) * r * 3000], i * 3); sa[i] = Math.pow(rnd(), 6);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aB', new THREE.BufferAttribute(sa, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 1 } }, depthWrite: false, depthTest: true, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aB; varying float vB; void main(){ vB = aB; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = 1.5 + 3. * aB; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uAmt; varying float vB; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(0.75, 0.85, 1.) * (0.15 + 2.5 * vB) * (1. - d) * uAmt, 1.); }',
  }));
  stars.renderOrder = -30; stars.frustumCulled = false;
  const sunU = { uAmt: { value: 1 }, uAspect: { value: 1 } };
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: sunU, depthWrite: false, depthTest: true, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uAmt; varying vec2 vUv;
      void main(){
        vec2 q = vUv * 2.; float r = length(q);
        float core = exp(-r * r * 900.) * 60. + exp(-r * r * 60.) * 1.2 + exp(-r * 7.) * 0.25;
        float streak = exp(-abs(q.y) * 220.) * exp(-abs(q.x) * 2.2) * 1.4;
        float a = atan(q.y, q.x);
        float rays = pow(max(abs(cos(a * 6.)), 0.), 40.) * exp(-r * 9.) * 0.6 + pow(max(abs(cos(a * 6. + 0.26)), 0.), 60.) * exp(-r * 6.) * 0.3;
        vec3 c = vec3(1.0, 0.95, 0.85) * core + vec3(0.75, 0.85, 1.0) * streak + vec3(1.0, 0.9, 0.75) * rays;
        gl_FragColor = vec4(c * uAmt, 1.);
      }`,
  }));
  sun.renderOrder = -18; sun.frustumCulled = false;
  group.add(stars, sun);

  const v = new THREE.Vector3(), down = new THREE.Vector3();
  /** Pose the backdrop for a camera: alt = height above the ground (in backdrop units), downDir = toward the Earth. */
  const rt = new THREE.Vector3();
  const qA = new THREE.Quaternion(), qH = new THREE.Quaternion(), n0 = new THREE.Vector3(), upW = new THREE.Vector3();
  function place(camera, { alt = 40, downDir = new THREE.Vector3(0, -1, 0), fwd = 0, side = 0, lat = 20, lon = -12, heading = 0, cloudT = 0, sunDir, sunSize = 260 } = {}) {
    camera.getWorldDirection(v); v.y = 0; v.normalize();
    rt.set(-v.z, 0, v.x);
    down.copy(downDir).normalize().addScaledVector(v, fwd).addScaledVector(rt, side).normalize();
    const c = camera.position.clone().addScaledVector(down, R + alt);
    tilt.position.copy(c); air.position.copy(c);
    U.uCenter.value.copy(c);
    // SphereGeometry: (lat, lon) -> (-cos(phi) cos(lat), sin(lat), sin(phi) cos(lat)) with phi = lon + 180 deg
    const la = lat * Math.PI / 180, ph = (lon + 180) * Math.PI / 180;
    n0.set(-Math.cos(ph) * Math.cos(la), Math.sin(la), Math.sin(ph) * Math.cos(la));
    upW.copy(down).negate();
    qA.setFromUnitVectors(n0, upW); qH.setFromAxisAngle(upW, heading);
    spin.rotation.set(0, 0, 0); tilt.rotation.set(0, 0, 0);
    tilt.quaternion.copy(qH).multiply(qA);
    U.uCloudT.value = cloudT;
    if (sunDir) U.uSun.value.copy(sunDir).normalize();
    stars.position.copy(camera.position);
    sun.position.copy(camera.position).addScaledVector(U.uSun.value, 2500);
    sun.quaternion.copy(camera.quaternion);
    sun.scale.setScalar(sunSize * 2500 / 1000);
    for (const m of [earth, air, stars, sun]) m.updateMatrixWorld(true);
  }
  return { group, U, place, earth, air, stars, sun, sunU, R };
}

// ---------------------------------------------------------------- the capsule (a FOTON-style recoverable satellite)
function mliMaterial(color, rough = 0.32) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), metalness: 1, roughness: rough, envMapIntensity: 1.3 });
  return patch(m, {
    vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' },
    fHead: 'varying vec3 vO;',
    frag: {
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 g = vec3(0.);
          for (int i = 0; i < 3; i++) {
            float f = 14. * pow(2.6, float(i));
            vec3 q = vO * f; float e = 0.12;
            float c0 = abs(vnoise3(q) - 0.5);
            g += vec3(abs(vnoise3(q + vec3(e, 0., 0.)) - 0.5) - c0, abs(vnoise3(q + vec3(0., e, 0.)) - 0.5) - c0, abs(vnoise3(q + vec3(0., 0., e)) - 0.5) - c0) / e * (0.55 / (1. + float(i)));
          }
          normal = normalize(normal + (viewMatrix * vec4(g, 0.)).xyz * 0.35); }`,
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.85 + 0.3 * vnoise3(vO * 4.);`,
    },
  });
}

export function buildCapsule() {
  const g = new THREE.Group();
  // the descent sphere: dark ablative coat with panel seams, a white thermal blanket cap
  const heat = { value: 0 };
  const shellMat = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#4A4136'), roughness: 0.82, metalness: 0.05, envMapIntensity: 0.5 }), {
    uniforms: { uHeat: heat },
    vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' },
    fHead: 'varying vec3 vO; uniform float uHeat;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 n = normalize(vO); float lat = asin(n.y), lon = atan(n.z, n.x);
          float seam = max(1. - smoothstep(0.0, 0.012, abs(fract(lat / 0.3927) - 0.5) * 0.3927 * 2.),
                           (1. - smoothstep(0.0, 0.012, abs(fract(lon / 0.5236) - 0.5) * 0.5236 * 2. * cos(lat))) * step(-0.6, n.y));
          float mott = vnoise3(vO * 6.) * 0.5 + vnoise3(vO * 23.) * 0.3;
          diffuseColor.rgb *= 0.7 + 0.55 * mott;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.78, 0.74), smoothstep(0.7, 0.74, n.y));
          diffuseColor.rgb *= mix(vec3(1.), vec3(0.75, 0.62, 0.5), smoothstep(0.2, -0.8, n.y));       // scorched below
          diffuseColor.rgb *= 1. - seam * 0.55; }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { vec3 n = normalize(vO); float hot = smoothstep(0.1, -0.9, n.y) * uHeat;
          float fl = 0.7 + 0.6 * vnoise3(vO * 9. + uHeat * 20.);
          totalEmissiveRadiance += mix(vec3(1.0, 0.25, 0.04), vec3(1.0, 0.75, 0.4), hot) * hot * hot * 9. * fl; }`,
    },
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.15, 96, 64), shellMat); g.add(sphere);
  const silver = new THREE.MeshStandardMaterial({ color: '#B9BCC2', metalness: 1, roughness: 0.28 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.045, 12, 96), silver); band.rotation.x = Math.PI / 2; band.position.y = -0.35; g.add(band);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 40), new THREE.MeshStandardMaterial({ color: '#6A665E', roughness: 0.6, metalness: 0.3 }));
  hatch.position.set(0, 0.25, 1.11); hatch.rotation.x = Math.PI / 2 - 0.22; g.add(hatch);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), silver); b.position.set(Math.cos(a) * 0.29, 0.25 + Math.sin(a) * 0.29 * Math.cos(0.22), 1.14 - Math.sin(a) * 0.06); g.add(b); }
  // the service module underneath: gold foil, a skirt, nozzles
  const gold = mliMaterial('#C9A24A');
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.5, 64, 4, true), gold); svc.position.y = -1.85; g.add(svc);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 0.7, 64, 2, true), mliMaterial('#B8BBC0', 0.25)); skirt.position.y = -2.95; g.add(skirt);
  const lid = new THREE.Mesh(new THREE.CircleGeometry(1.25, 64), mliMaterial('#A9ACB0', 0.3)); lid.rotation.x = Math.PI / 2; lid.position.y = -1.1; g.add(lid);
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2 + 0.4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.7), new THREE.MeshStandardMaterial({ color: '#E8E6E0', roughness: 0.5 }));
    fin.position.set(Math.cos(a) * 1.42, -1.85, Math.sin(a) * 1.42); fin.rotation.y = -a; g.add(fin);
  }
  // the battery module on top and antennas
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.7, 48), mliMaterial('#D9D6CF', 0.45)); bat.position.y = 1.35; g.add(bat);
  for (const [x, z, l] of [[0.4, 0.2, 1.6], [-0.35, -0.3, 1.3], [0.1, -0.45, 0.9]]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, l, 6), silver); r.position.set(x, 1.7 + l / 2, z); g.add(r);
  }
  // BIOPAN: a clamshell box on the sphere's flank, open to space, its sample tray in the sun
  const biopan = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.13, 48), silver); biopan.add(base);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 48), new THREE.MeshStandardMaterial({ color: '#C8A050', metalness: 1, roughness: 0.3 }));
  tray.position.y = 0.07; biopan.add(tray);
  const wellMat = new THREE.MeshStandardMaterial({ color: '#2A2420', roughness: 0.7, emissive: new THREE.Color('#FFB060'), emissiveIntensity: 0.25 });
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (i * i + j * j > 10) continue;
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 14), wellMat); w.position.set(i * 0.05, 0.08, j * 0.05); biopan.add(w);
  }
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.07, -0.25); biopan.add(lidPivot);
  const lidM = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 48, 1, false), silver); lidM.position.set(0, 0.03, 0.25); lidPivot.add(lidM);
  lidPivot.rotation.x = -1.95;
  biopan.position.set(0.0, 0.62, 0.95); biopan.lookAt(new THREE.Vector3(0, 0.62, 0.95).multiplyScalar(2)); biopan.rotateX(Math.PI / 2);
  g.add(biopan);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, sphere, biopan, lidPivot, heat };
}

// ---------------------------------------------------------------- re-entry: the glowing shock layer and the trail
export function buildPlasma() {
  const U = { uT: { value: 0 }, uAmt: { value: 1 } };
  const group = new THREE.Group();
  const vs = 'varying vec3 vO, vN, vV; void main(){ vO = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  // the bow shock in front of the heat shield (the capsule falls toward its -y)
  const shock = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, ...add, vertexShader: vs,
    fragmentShader: `${NOISE}${FBM3} uniform float uT, uAmt; varying vec3 vO, vN, vV;
      void main(){
        float ndv = abs(dot(normalize(vN), normalize(vV)));
        float n = fbm3(vO * 4. + vec3(0., uT * 9., 0.));
        float core = smoothstep(-0.3, -1.0, vO.y);
        float a = (0.5 * pow(max(1. - ndv, 0.), 1.2) + core * 1.6) * (0.6 + 0.7 * n);
        vec3 c = mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.85, 0.6), core);
        gl_FragColor = vec4(c * a * 1.9 * uAmt, 1.);
      }`,
  }));
  shock.scale.set(1.45, 0.85, 1.45); shock.position.y = -0.4;
  group.add(shock);
  // the trail: a widening sheath of plasma streaming back up past the capsule
  const trailGeo = new THREE.CylinderGeometry(4.2, 1.55, 20, 64, 40, true); trailGeo.translate(0, 9.6, 0);
  const trail = new THREE.Mesh(trailGeo, new THREE.ShaderMaterial({
    uniforms: U, ...add, vertexShader: vs,
    fragmentShader: `${NOISE}${FBM3} uniform float uT, uAmt; varying vec3 vO, vN, vV;
      void main(){
        float y = (vO.y + 0.4) / 20.;
        float ang = atan(vO.z, vO.x);
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float streak = fbm3(vec3(cos(ang) * 3., vO.y * 0.12 - uT * 7., sin(ang) * 3.));
        float n = smoothstep(0.35, 0.8, streak);
        float a = smoothstep(1.0, 0.0, y) * smoothstep(0.0, 0.04, y) * (0.12 + 1.1 * n) * (1.2 - facing);
        vec3 c = mix(vec3(1.0, 0.62, 0.25), vec3(0.95, 0.2, 0.35), smoothstep(0.02, 0.5, y));
        gl_FragColor = vec4(c * a * 1.6 * uAmt, 1.);
      }`,
  }));
  group.add(trail);
  // a hot glow at the shield for the bloom
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: U, ...add,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv - .5; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * 7.; gl_Position = projectionMatrix * c; }',
    fragmentShader: 'uniform float uAmt; varying vec2 vUv; void main(){ float r = length(vUv) * 2.; gl_FragColor = vec4(vec3(1.0, 0.55, 0.25) * (exp(-r * r * 12.) * 2.5 + exp(-r * 4.) * 0.4) * uAmt, 1.); }',
  }));
  glow.position.y = -1.2; glow.frustumCulled = false;
  group.add(glow);
  // sparks shed from the heat shield
  const NP = 1400, pp = new Float32Array(NP * 3), ps = new Float32Array(NP);
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < NP; i++) { const a = rnd() * 6.283, r = 0.6 + rnd() * 1.2; pp.set([Math.cos(a) * r, rnd(), Math.sin(a) * r], i * 3); ps[i] = rnd(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('aS', new THREE.BufferAttribute(ps, 1));
  const sparks = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform float uT; varying float vA;
      void main(){ float k = fract(position.y + uT * (1.2 + aS));
        vec3 p = vec3(position.x * (1. + k * 2.2), -0.6 + k * 20., position.z * (1. + k * 2.2));
        vA = (1. - k) * (0.3 + aS);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (2. + 6. * aS) * (25. / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform float uAmt; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(1.0, 0.65, 0.3) * vA * (1. - d) * 4. * uAmt, 1.); }',
  }));
  sparks.frustumCulled = false;
  group.add(sparks);
  return { group, U, shock, trail, sparks, glow };
}
