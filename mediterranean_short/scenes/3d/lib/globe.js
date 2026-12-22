// scenes/3d/lib/globe.js -- the Mediterranean as real relief on the curved Earth, with a sea level that can move.
//   1 unit = 100 km. +x east, -z north, y up at (LON0, LAT0). Heights are exaggerated VE times.
//   assets/relief (tools/bake.py): med.png height + baked shadow/sky light, mask.png which water is which, land.jpg colours.
import * as THREE from 'three';
import { NOISE } from './common.js';

export const R = 63.71, VE = 11, LON0 = 8, LAT0 = 37.5;
const BOX = [-13, 39, 49, 27], K = VE / 1e5, D2R = Math.PI / 180;
/** lon, lat (degrees), height (m, exaggerated here) -> scene position */
export function geo(lon, lat, m = 0) {
  const r = R + m * K, a = (lon - LON0) * D2R, b = lat * D2R, c = LAT0 * D2R;
  const x = Math.cos(b) * Math.sin(a), y0 = Math.sin(b), z0 = Math.cos(b) * Math.cos(a);
  return new THREE.Vector3(x * r, (y0 * Math.sin(c) + z0 * Math.cos(c)) * r - R, (z0 * Math.sin(c) - y0 * Math.cos(c)) * r);
}
export const GU = {
  uL: { value: 0 }, uGate: { value: 0 }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(-0.62, 0.52, 0.58).normalize() }, uCam: { value: new THREE.Vector3() },
  uFlow: { value: 0 }, uHeat: { value: 0 }, uGlow: { value: 0 }, uWet: { value: 0 }, uCrack: { value: 0 },
};
const GEO = `
  const float R = ${R.toFixed(3)}, K = ${K.toExponential(6)};
  vec3 geo(vec2 ll, float m){ float a = (ll.x - ${LON0.toFixed(1)}) * 0.01745329, b = ll.y * 0.01745329, c = ${(LAT0 * D2R).toFixed(7)}; float r = R + m * K;
    vec3 q = vec3(cos(b) * sin(a), sin(b), cos(b) * cos(a)); return vec3(q.x * r, (q.y * sin(c) + q.z * cos(c)) * r - R, (q.z * sin(c) - q.y * cos(c)) * r); }
  // the land bridge that closes the strait
  float gateK(vec2 ll){ vec2 d = (ll - vec2(-5.62, 35.95)) / vec2(0.42, 0.62); return exp(-pow(dot(d, d), 1.5)); }`;
const AIR = `
  vec3 air(vec3 c, vec3 P){ float d = length(P - uCam); float k = 1. - exp(-pow(max(d - 6., 0.) / 46., 1.5)); return mix(c, vec3(0.42, 0.53, 0.63), k * 0.8); }`;

const img = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
function pixels(i) { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; }
function ctex(i, srgb = true) { const t = new THREE.Texture(i); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }

export async function buildGlobe() {
  const B = '/assets/relief/';
  const [iM, iK, iL, iE, iG] = await Promise.all(['med.png', 'mask.png', 'land.jpg', 'earth.jpg', 'globe.png'].map((f) => img(B + f)));
  const W = iM.width, H = iM.height, px = pixels(iM), N = W * H;
  // height, baked sun, baked sky light in a half-float texture; the relief's normal in another
  const hm = new Float32Array(N), a = new Uint16Array(N * 4), nn = new Uint8Array(N * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N; i++) { hm[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 6 - 6000; const b = px[i * 4 + 2]; a[i * 4] = half(hm[i]); a[i * 4 + 1] = half((b >> 4) / 15); a[i * 4 + 2] = half((b & 15) / 15); a[i * 4 + 3] = 15360; }
  const dz = 22 / H * 1.1132;
  for (let y = 0; y < H; y++) { const lat = 49 - 22 * y / (H - 1), dx = 52 / W * 1.1132 * Math.cos(lat * D2R);
    for (let x = 0; x < W; x++) { const i = y * W + x, l = hm[y * W + Math.max(x - 1, 0)], r = hm[y * W + Math.min(x + 1, W - 1)], u = hm[Math.max(y - 1, 0) * W + x], d = hm[Math.min(y + 1, H - 1) * W + x];
      const nx = (l - r) * K / (2 * dx), nz = (u - d) * K / (2 * dz), q = 1 / Math.sqrt(nx * nx + nz * nz + 1); nn[i * 4] = 127.5 + 127.5 * nx * q; nn[i * 4 + 1] = 127.5 + 127.5 * nz * q; nn[i * 4 + 2] = 255 * q; nn[i * 4 + 3] = 255; } }
  const tH = new THREE.DataTexture(a, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
  const tN = new THREE.DataTexture(nn, W, H); tN.magFilter = THREE.LinearFilter; tN.minFilter = THREE.LinearMipmapLinearFilter; tN.generateMipmaps = true; tN.anisotropy = 8; tN.needsUpdate = true;
  const tL = ctex(iL), tM = ctex(iK, false), tE = ctex(iE);
  tL.flipY = tM.flipY = tE.flipY = false;
  const gp = pixels(iG), GW = iG.width, GH = iG.height, ga = new Uint16Array(GW * GH * 4);
  for (let i = 0; i < GW * GH; i++) { ga[i * 4] = half((gp[i * 4] * 256 + gp[i * 4 + 1]) / 6 - 6000); ga[i * 4 + 3] = 15360; }
  const tG = new THREE.DataTexture(ga, GW, GH, THREE.RGBAFormat, THREE.HalfFloatType); tG.minFilter = tG.magFilter = THREE.LinearFilter; tG.wrapS = THREE.RepeatWrapping; tG.needsUpdate = true;

  const group = new THREE.Group(); group.name = 'globe';
  const LOOK = `
    vec3 lightIt(vec3 alb, vec3 n, vec3 up, float sh, float ao){ float d = max(dot(n, uSun), 0.) * sh; return alb * (vec3(1.0, 0.90, 0.75) * d * 3.1 + vec3(0.50, 0.62, 0.78) * ao * 0.62 + vec3(0.42, 0.33, 0.22) * (1. - ao) * 0.18); }
    vec3 water(vec3 P, vec3 up, float dep, vec3 bed, float brine, vec2 ll){
      vec3 V = normalize(uCam - P); float dist = length(uCam - P);
      vec3 deep = mix(vec3(0.010, 0.045, 0.092), vec3(0.055, 0.125, 0.125), brine), mid = mix(vec3(0.030, 0.100, 0.140), vec3(0.20, 0.27, 0.22), brine);
      vec3 c = mix(mid, deep, 1. - exp(-dep / mix(650., 420., brine))); c = mix(bed * vec3(0.55, 0.85, 0.80), c, 1. - exp(-dep / mix(70., 110., brine)));
      vec2 q = ll * vec2(26., 31.); float fade = smoothstep(26., 4., dist);
      float n1 = vnoise(q + uT * 0.35) - vnoise(q + vec2(0.7, 0.) + uT * 0.35), n2 = vnoise(q * 1.7 - uT * 0.3) - vnoise(q * 1.7 + vec2(0., 0.7) - uT * 0.3);
      vec3 N = normalize(up + vec3(n1, 0., n2) * 0.10 * fade); vec3 Rf = reflect(-V, N);
      float F = 0.02 + 0.55 * pow(max(1. - max(dot(N, V), 0.), 0.), 4.5); c = mix(c, vec3(0.40, 0.52, 0.62), F * 0.75);
      float s = max(dot(Rf, uSun), 0.); c += vec3(1.0, 0.86, 0.66) * (pow(s, 26.) * 0.28 + pow(s, 260.) * 1.1);
      return c; }`;
  // ------------------------------------------------------------ the detailed region
  const RX = 1040, RY = 500, g = new THREE.PlaneGeometry(1, 1, RX, RY); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 0.5, 0.5 - p.getY(i), 0); }
  const m = new THREE.ShaderMaterial({ uniforms: { ...GU, tH: { value: tH }, tN: { value: tN }, tL: { value: tL }, tM: { value: tM } },
    vertexShader: `uniform sampler2D tH, tM; uniform float uL, uGate; varying vec2 vUv, vLL; varying vec3 vP; ${GEO}
      void main(){ vUv = position.xy; vLL = vec2(mix(${BOX[0]}., ${BOX[1]}., vUv.x), mix(${BOX[2]}., ${BOX[3]}., vUv.y));
        float h = texture2D(tH, vUv).r; vec3 k = texture2D(tM, vUv).rgb; float gk = gateK(vLL) * uGate; h = mix(h, max(h, 420.), smoothstep(0.1, 0.75, gk));
        float md = smoothstep(0.3, 0.6, k.r); if (md > 0.5) h = max(h, uL); else if (k.g > 0.4) h = max(h, 0.);
        vP = geo(vLL, h); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `uniform sampler2D tH, tN, tL, tM; uniform float uL, uGate, uT, uFlow, uHeat, uGlow; uniform vec3 uSun, uCam; varying vec2 vUv, vLL; varying vec3 vP; ${NOISE} ${GEO} ${AIR} ${LOOK}
      void main(){
        vec4 H = texture2D(tH, vUv); vec3 k = texture2D(tM, vUv).rgb; float h = H.r, sh = H.g, ao = H.b, gk = smoothstep(0.1, 0.75, gateK(vLL) * uGate);
        vec3 up = normalize(vP + vec3(0., R, 0.)), east = normalize(cross(vec3(0., ${Math.cos(LAT0 * D2R).toFixed(5)}, -${Math.sin(LAT0 * D2R).toFixed(5)}) + vec3(0., 1e-4, 0.), up)); east = normalize(vec3(1., 0., 0.) - up * up.x); vec3 south = cross(east, up); south *= sign(south.z);
        vec3 nt = texture2D(tN, vUv).rgb * 2. - 1.; nt.b = (nt.b + 1.) * 0.5; float dist = length(uCam - vP), nf = smoothstep(30., 3., dist);
        float fine = fbm(vLL * 46.), fine2 = fbm(vLL * 46. + vec2(0.35, 0.)), fine3 = fbm(vLL * 46. + vec2(0., 0.35));
        float med = smoothstep(0.35, 0.65, k.r), oth = smoothstep(0.35, 0.65, k.g) * (1. - med);
        vec3 land = texture2D(tL, vUv).rgb; land = pow(land, vec3(0.92)) * vec3(1.10, 1.0, 0.90) * 1.12; { float lg = dot(land, vec3(0.3, 0.6, 0.1)); land = mix(vec3(lg) * vec3(1.06, 1., 0.86), land, mix(0.80, 0.52, nf)); float sc2 = fbm(vLL * 19.), veg = smoothstep(0.40, 0.62, sc2) * smoothstep(33.5, 36., vLL.y) * nf; land = mix(land, vec3(0.085, 0.105, 0.045), veg * 0.45); land *= 0.86 + 0.32 * fbm(vLL * 120.) * nf + 0.14 * (1. - nf); }
        // the drained sea floor: ochre slopes, terraces left by the falling water, white salt on the flats
        float flat_ = smoothstep(0.55, 0.93, nt.b), nb = fbm(vLL * 5.) - 0.45, dp = -h;
        vec3 bed = mix(vec3(0.40, 0.31, 0.19), vec3(0.47, 0.37, 0.25), fine); bed = mix(bed, vec3(0.30, 0.235, 0.16), smoothstep(0.75, 0.35, nt.b) * 0.7);
        float ring = smoothstep(0.35, 0.95, sin((dp + nb * 300.) * 0.030) * 0.5 + 0.5); bed = mix(bed, vec3(0.70, 0.62, 0.50), ring * 0.28 * smoothstep(120., 700., dp));
        float salt = smoothstep(900., 1750., dp + nb * 1300. + flat_ * 350.) * smoothstep(0.55, 0.92, nt.b + nb * 0.35); salt = max(salt * 0.94, smoothstep(2150., 2500., dp + nb * 200.) * smoothstep(0.3, 0.7, nt.b));
        vec3 sc = mix(vec3(0.60, 0.565, 0.50), vec3(0.82, 0.795, 0.75), smoothstep(0.25, 0.7, fine)); { vec2 cq = vLL * 7. + fine * 1.4; float cr = abs(fbm(cq) - 0.47); sc *= 1. - 0.20 * smoothstep(0.035, 0.0, cr); } sc = mix(sc, vec3(0.78, 0.62, 0.52), smoothstep(0.55, 0.8, fbm(vLL * 2.3 + 9.)) * 0.35);
        bed = mix(bed, sc, salt);
        float inSea = med * step(h, 0.5); vec3 alb = mix(land, bed, inSea * smoothstep(0., 60., dp));
        alb = mix(alb, mix(vec3(0.42, 0.33, 0.21), vec3(0.36, 0.33, 0.20), fine), gk * smoothstep(20., -60., h));
        alb *= 0.90 + 0.22 * fine;
        nt.xy += (vec2(fine - fine2, fine - fine3) * 0.55 + vec2(fbm(vLL * 170.) - fbm(vLL * 170. + vec2(0.35, 0.)), fbm(vLL * 170.) - fbm(vLL * 170. + vec2(0., 0.35))) * 0.75 * smoothstep(9., 2., dist)) * nf * (1. - 0.6 * salt); nt.xy *= 1. - gk * smoothstep(20., -60., h) * 0.7;
        vec3 n = normalize(east * nt.x + up * nt.b + south * nt.y);
        float sh2 = mix(sh, 1., salt * 0.35); 
        float wat = k.r + k.g; float lvl = wat < 0.5 ? -1e5 : (k.r >= k.g ? uL : 0.); float hh = mix(h, max(h, 420.), gk); float dep = lvl - hh;
        float damp = smoothstep(-260., 0., dep) * med * smoothstep(-40., -400., uL); alb *= 1. - 0.42 * damp;
        vec3 c = lightIt(alb, n, up, sh2, ao);
        if (dep > -8.) { float brine = med * smoothstep(-900., -2300., uL); float w = smoothstep(-8., 14., dep);
          vec3 b = lightIt(alb, n, up, mix(sh, 1., 0.5), ao) * 0.55; vec3 wc = water(vP, up, max(dep, 0.), b, brine, vLL);
          wc = mix(wc, vec3(0.62, 0.40, 0.33), brine * 0.55 * smoothstep(120., 10., dep) * smoothstep(0.3, 0.6, fbm(vLL * 3.)));      // salt-loving microbes tint the shallows of the last lakes
          float foam = smoothstep(40., 2., dep) * smoothstep(0.4, 0.7, fine) * 0.35 * nf; wc = mix(wc, vec3(0.85, 0.83, 0.78), foam);
          // the Atlantic flowing in through the strait: bright streaks that follow the water east
          if (uFlow > 0.001) { float ax = vLL.x + 5.6, cy = 35.95 + 0.10 * clamp(ax, 0., 3.) - 0.05 * sin(ax * 1.7), hw = 0.10 + 0.16 * smoothstep(0.2, 3.2, abs(ax)); float q = (vLL.y - cy) / hw; float e = exp(-q * q) * smoothstep(-2.6, -1.0, ax) * smoothstep(3.6, 1.2, ax);
            float st = vnoise(vec2(ax * 3.0 - uT * 2.6, q * 7.)) * 0.55 + vnoise(vec2(ax * 6. - uT * 5.0, q * 17. + 3.)) * 0.45; wc += vec3(0.80, 0.76, 0.62) * e * smoothstep(0.50, 0.88, st) * uFlow * 0.75; }
          c = mix(c, wc, w); }
        c = mix(c, c * vec3(1.18, 1.02, 0.82) + vec3(0.05, 0.03, 0.01), uHeat * 0.5);
        c = air(c, vP);
        gl_FragColor = vec4(min(c, vec3(8.)), 1.); }`,
  });
  const reg = new THREE.Mesh(g, m); reg.frustumCulled = false; group.add(reg);
  // ------------------------------------------------------------ the rest of the planet
  const sg = new THREE.PlaneGeometry(1, 1, 360, 180); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 0.5, 0.5 - p.getY(i), 0); }
  const sm = new THREE.ShaderMaterial({ uniforms: { ...GU, tG: { value: tG }, tE: { value: tE } },
    vertexShader: `varying vec2 vUv, vLL; varying vec3 vP; uniform sampler2D tG; ${GEO}
      void main(){ vUv = position.xy; vLL = vec2(vUv.x * 360. - 180., 90. - 180. * vUv.y); float h = max(texture2D(tG, vUv).r, 0.);
        vec2 e = min(vLL - vec2(${BOX[0]}., ${BOX[3]}.), vec2(${BOX[1]}., ${BOX[2]}.) - vLL); float ins = min(e.x, e.y); if (ins > 1.2) h = -40000.; vP = geo(vLL, h); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `uniform sampler2D tG, tE; uniform float uT; uniform vec3 uSun, uCam; varying vec2 vUv, vLL; varying vec3 vP; ${NOISE} ${GEO} ${AIR} ${LOOK}
      void main(){ vec2 e = min(vLL - vec2(${BOX[0]}., ${BOX[3]}.), vec2(${BOX[1]}., ${BOX[2]}.) - vLL); if (min(e.x, e.y) > 0.02) discard;
        float h = texture2D(tG, vUv).r; vec2 px = vec2(1. / 2048., 1. / 1024.); float hx = texture2D(tG, vUv + vec2(px.x, 0.)).r - texture2D(tG, vUv - vec2(px.x, 0.)).r, hy = texture2D(tG, vUv + vec2(0., px.y)).r - texture2D(tG, vUv - vec2(0., px.y)).r;
        vec3 up = normalize(vP + vec3(0., R, 0.)), east = normalize(vec3(1., 0., 0.) - up * up.x), south = cross(east, up); south *= sign(south.z);
        vec3 alb = texture2D(tE, vUv).rgb; alb = pow(alb, vec3(0.92)) * vec3(1.10, 1.0, 0.90) * 1.12; vec3 n = normalize(up - east * hx * K / 0.39 * 0.8 - south * hy * K / 0.39 * 0.8);
        vec3 c = lightIt(alb, n, up, 1., 0.9); float w = smoothstep(6., -30., h); if (w > 0.) c = mix(c, water(vP, up, max(-h, 0.), alb * 0.5, 0., vLL), w);
        gl_FragColor = vec4(min(air(c, vP), vec3(8.)), 1.); }`,
  });
  const rest = new THREE.Mesh(sg, sm); rest.frustumCulled = false; group.add(rest);
  // ------------------------------------------------------------ thin fair-weather cloud, and its look from above
  const cm = new THREE.ShaderMaterial({ uniforms: { ...GU, uCl: { value: 0.8 } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vLL; varying vec3 vP; ${GEO} void main(){ vLL = vec2(mix(-40., 70., position.x), mix(66., 8., position.y)); vP = geo(vLL, 11000.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `uniform float uT, uCl; uniform vec3 uSun, uCam; varying vec2 vLL; varying vec3 vP; ${NOISE} ${AIR}
      float dens(vec2 p){ vec2 w = vec2(fbm(p * 0.35 + 3.), fbm(p * 0.35 + 11.)); p += w * 3.2; float a = fbm(p * vec2(0.42, 0.62)), b = fbm(p * vec2(2.6, 3.4)), d = fbm(p * vec2(9., 12.)); return smoothstep(0.56, 0.86, a * 0.72 + b * 0.27 + d * 0.13); }
      void main(){ vec2 p = vLL + vec2(uT * 0.045, 0.); float d = dens(p); float inn = smoothstep(9.5, 5., length((vLL - vec2(6., 37.5)) / vec2(2.7, 0.95))); d *= 1. - 0.97 * inn;
        float lit = clamp(0.80 + (d - dens(p + vec2(-0.35, -0.25))) * 1.5, 0.4, 1.25); vec3 c = air(vec3(1.0, 0.96, 0.90) * 1.35 * lit, vP); float near = smoothstep(1.5, 5., length(uCam - vP));
        gl_FragColor = vec4(c, d * uCl * near * 0.92); }`,
  });
  const cloud = new THREE.Mesh(sg, cm); cloud.frustumCulled = false; cloud.renderOrder = 3; group.add(cloud);
  // ------------------------------------------------------------ space, stars and the air's bright edge
  const dm = new THREE.ShaderMaterial({ uniforms: GU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `uniform vec3 uCam, uSun; varying vec3 vD; ${NOISE}
      void main(){ vec3 d = normalize(vD), C = vec3(0., ${(-R).toFixed(3)}, 0.) - uCam; float tc = dot(C, d); float b = sqrt(max(dot(C, C) - tc * tc, 0.)) - ${R.toFixed(3)}; 
        float h = max(b, 0.); vec3 c = vec3(0.30, 0.47, 0.66) * exp(-h / 0.62) * 0.95 + vec3(0.12, 0.23, 0.38) * exp(-h / 1.9) * 0.55; c += vec3(0.75, 0.62, 0.45) * exp(-h / 0.22) * 0.35;
        vec3 q = d * 210.; vec3 id = floor(q); float s = h31(id); float r = length(fract(q) - 0.5); c += vec3(1., 0.96, 0.88) * step(0.9965, s) * smoothstep(0.34, 0.05, r) * (0.25 + 1.2 * fract(s * 917.)) * (1. - exp(-h / 4.));
        gl_FragColor = vec4(c + vec3(0.004, 0.006, 0.010), 1.); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), dm); dome.frustumCulled = false; dome.renderOrder = -10; group.add(dome);
  const heightAt = (lon, lat) => { const x = Math.round((lon + 13) / 52 * (W - 1)), y = Math.round((49 - lat) / 22 * (H - 1)); return hm[y * W + x]; };
  return { group, heightAt, cloud: cm.uniforms.uCl };
}
