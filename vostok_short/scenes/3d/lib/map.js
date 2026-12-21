// scenes/3d/lib/map.js -- Antarctica as a relief model (assets/antarctica.png from tools/antmap.py): the ice sheet
// displaced in the vertex shader (height exaggerated, as the screen says), shaded white-blue with flow streaks and
// crevassed coasts, ice shelves, a dark sea with drifting sea ice; Vostok's pin; a dashed route to the nearest coast;
// streams of warm sea air (orange) that cool and die out on the climb, and cold air sliding back down to the sea (blue).
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export const MAP = { size: 200, hScale: 16 };    // 200 units across the 2048 px map; 4 km of ice -> 16 units (exaggerated)

export function buildMap({ tex, img }) {
  const g = new THREE.Group();
  const { size, hScale } = MAP;
  const U = { uTex: { value: tex }, uH: { value: hScale }, uSun: { value: new THREE.Vector3(-0.75, 0.32, 0.3).normalize() }, uT: { value: 0 }, uLift: { value: 1 } };
  const geo = new THREE.PlaneGeometry(size, size, 600, 600); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      uniform sampler2D uTex; uniform float uH, uLift; varying vec2 vUv; varying vec3 vWp; varying float vHgt;
      void main(){
        vUv = vec2(uv.x, 1. - uv.y);
        vec4 s = texture2D(uTex, vUv);
        float h = s.g * uH * uLift * smoothstep(0.02, 0.4, s.r);
        vec3 p = position + vec3(0., h + 0.02, 0.);
        vHgt = s.g;
        vec4 w = modelMatrix * vec4(p, 1.); vWp = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform sampler2D uTex; uniform float uH, uT, uLift; uniform vec3 uSun; varying vec2 vUv; varying vec3 vWp; varying float vHgt;
      void main(){
        vec2 px = vec2(1. / 2048.);
        vec4 s = texture2D(uTex, vUv);
        float land = smoothstep(0.35, 0.65, s.r);
        // normal from the height texture (scaled to world units)
        float e = 2.5;
        float hx = texture2D(uTex, vUv + vec2(px.x * e, 0.)).g - texture2D(uTex, vUv - vec2(px.x * e, 0.)).g;
        float hz = texture2D(uTex, vUv + vec2(0., px.y * e)).g - texture2D(uTex, vUv - vec2(0., px.y * e)).g;
        float wpp = 200. / 2048. * e * 2.;
        vec3 n = normalize(vec3(-hx * uH * uLift / wpp, 1., hz * uH * uLift / wpp));
        // flow streaks downhill and fine texture
        float st = fbm(vec2(atan(vUv.y - 0.5, vUv.x - 0.5) * 40., length(vUv - 0.5) * 6.)) ;
        float fine = fbm(vUv * 900.);
        n = normalize(n + vec3(fine - 0.5, 0., fbm(vUv * 900. + 7.) - 0.5) * 0.08);
        float dif = clamp(dot(n, uSun), 0., 1.);
        vec3 snow = mix(vec3(0.28, 0.4, 0.62), vec3(0.98, 0.97, 0.95), smoothstep(0.05, 0.75, dif));
        snow = mix(snow, snow * vec3(0.9, 0.95, 1.08), smoothstep(0.2, 0.9, vHgt));
        snow *= 0.9 + 0.1 * st;
        // coasts: blue glacier ice and crevasses near the edge; the plateau slightly warmer white
        float coast = 1. - smoothstep(0.0, 0.08, s.g);
        snow = mix(snow, vec3(0.45, 0.66, 0.85) * (0.6 + 0.6 * dif), coast * 0.55 * smoothstep(0.4, 0.9, fbm(vUv * 300.)));
        snow *= 1. - 0.08 * smoothstep(0.6, 1., vHgt);
        // sea: deep blue-black, sea ice floes near the coast, a soft glow off the ice edge
        float floe = smoothstep(0.55, 0.62, fbm(vUv * 160. + vec2(uT * 0.002, 0.))) * smoothstep(0.02, 0.35, s.b) ;
        vec3 sea = mix(vec3(0.01, 0.03, 0.07), vec3(0.03, 0.09, 0.16), s.b);
        sea = mix(sea, vec3(0.6, 0.7, 0.82) * 0.8, floe * 0.7);
        vec3 c = mix(sea, snow, land);
        c *= 1. - smoothstep(0.36, 0.5, length(vUv - 0.5)) * (1. - land);
        // graticule: faint rings of latitude every 10 degrees
        float rr = length(vUv - 0.5);
        c += vec3(0.25, 0.4, 0.6) * 0.12 * (1. - land * 0.6) * smoothstep(0.0012, 0., abs(fract(rr * 7.85) - 0.5) / 7.85 - 0.0) * 0.;
        gl_FragColor = vec4(c * 0.92, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); g.add(mesh);
  // a side skirt so the tilted view shows a section, not a paper edge
  const sea = new THREE.Mesh(new THREE.CircleGeometry(700, 64), new THREE.MeshBasicMaterial({ color: '#020610' })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.05; g.add(sea);

  // ---- data from the image: heights and the nearest coast to Vostok
  const W = img.width, H = img.height, pix = img.data;
  const sample = (u, v) => { const x = Math.min(W - 1, Math.max(0, Math.round(u * W))), y = Math.min(H - 1, Math.max(0, Math.round(v * H))); const i = (y * W + x) * 4; return { land: pix[i] / 255, h: pix[i + 1] / 255 }; };
  const toWorld = (u, v) => { const s = sample(u, v); return new THREE.Vector3((u - 0.5) * size, s.h * hScale * (s.land > 0.3 ? 1 : 0), (v - 0.5) * size); };
  const proj = (lon, lat) => { const RMAX = 2 * Math.tan((35 * Math.PI / 180) / 2); const r = 2 * Math.tan(((90 + lat) * Math.PI / 180) / 2) / RMAX; const a = lon * Math.PI / 180; return [0.5 + 0.5 * r * Math.sin(a), 0.5 - 0.5 * r * Math.cos(a)]; };
  const [vu, vv] = proj(106.84, -78.46);
  // nearest sea pixel (coarse search)
  let best = null, bd = 1e9;
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const i = (y * W + x) * 4; if (pix[i] < 100) { const du = x / W - vu, dv = y / H - vv, d = du * du + dv * dv; if (d < bd) { bd = d; best = [x / W, y / H]; } } }
  const vostok = toWorld(vu, vv);
  // the route to the coast, draped on the surface
  const route = [];
  for (let i = 0; i <= 80; i++) { const k = i / 80; const p = toWorld(vu + (best[0] - vu) * k, vv + (best[1] - vv) * k); p.y += 0.5; route.push(p); }
  const routeGeo = new THREE.BufferGeometry().setFromPoints(route);
  const routeMat = new THREE.LineDashedMaterial({ color: '#FFB347', dashSize: 1.0, gapSize: 0.6, transparent: true });
  const routeLine = new THREE.Line(routeGeo, routeMat); routeLine.computeLineDistances(); g.add(routeLine);
  const routeTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(route), 120, 0.45, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.2, 0.35), transparent: true }));
  g.add(routeTube);
  // the pin: a glowing stalk and a head, and a ring on the ice
  const pin = new THREE.Group(); pin.position.copy(vostok); g.add(pin); const PS = 2.6;
  const pinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.5, 0.25) });
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * PS, 0.08 * PS, 4 * PS, 10), pinMat); stalk.position.y = 2 * PS; pin.add(stalk);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55 * PS, 24, 12), pinMat); head.position.y = 4.2 * PS; pin.add(head);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9 * PS, 1.15 * PS, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.6, 0.3), transparent: true, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.1; pin.add(ring);
  // the height bar (sea level to Vostok) beside the pin, shown in the tilted view
  const bar = new THREE.Group(); bar.position.set(vostok.x + 5, 0, vostok.z + 2); g.add(bar);
  const barMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.6, 2.4), transparent: true });
  const barLine = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 8), barMat); barLine.geometry.translate(0, 0.5, 0); bar.add(barLine);
  const tickA = new THREE.Mesh(new THREE.BoxGeometry(3, 0.22, 0.22), barMat); bar.add(tickA);
  const tickB = new THREE.Mesh(new THREE.BoxGeometry(3, 0.22, 0.22), barMat); bar.add(tickB);
  // sea-level plane glimpse under the bar (a glass sheet at y=0)
  // ---- air: warm streams from the sea and cold drainage back out
  const n = 900, rr = mulberry(21);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = rr() * Math.PI * 2; a[i * 4 + 1] = rr(); a[i * 4 + 2] = rr(); a[i * 4 + 3] = rr() < 0.62 ? 1 : 0; }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); ag.setAttribute('ra', new THREE.BufferAttribute(a, 4));
  const AU = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Vector3(vostok.x * 0.6, 0, vostok.z * 0.6) }, uTex: { value: tex }, uH: { value: hScale }, uPx: { value: 1080 * 1.5 / 2 / Math.tan(20 * Math.PI / 180) } };
  const air = new THREE.Points(ag, new THREE.ShaderMaterial({
    uniforms: AU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 ra; uniform float uT, uK, uH, uPx; uniform vec3 uC; uniform sampler2D uTex; varying vec4 vC;
      void main(){
        float warm = ra.w;
        float life = 3.2 + ra.z * 1.6;
        float tt = mod(uT + ra.y * life, life) / life;           // 0..1
        float r0 = warm > 0.5 ? 78. + 10. * ra.z : 8. + 30. * ra.z;
        float r1 = warm > 0.5 ? 34. + 16. * ra.y : 80. + 6. * ra.y;
        float ang = ra.x + (warm > 0.5 ? 0.25 : -0.15) * tt;
        float r = mix(r0, r1, warm > 0.5 ? tt * (2. - tt) * 0.9 + 0.1 * tt : tt);
        vec3 p = uC + vec3(cos(ang) * r, 0., sin(ang) * r * 0.92);
        vec2 uv = vec2(p.x / 200. + 0.5, p.z / 200. + 0.5);
        vec4 s = texture2D(uTex, uv);
        p.y = s.g * uH * smoothstep(0.02, 0.4, s.r) + (warm > 0.5 ? 2.5 + 4. * tt : 1.2);
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vec3 hot = vec3(1.0, 0.45, 0.12), cool = vec3(0.35, 0.65, 1.0);
        vec3 c = warm > 0.5 ? mix(hot, cool, smoothstep(0.25, 0.8, tt)) : cool * 0.8;
        float a = warm > 0.5 ? smoothstep(0., 0.08, tt) * (1. - smoothstep(0.45, 0.85, tt)) : smoothstep(0., 0.15, tt) * (1. - smoothstep(0.7, 1., tt)) * 0.6;
        vC = vec4(c * 2.2, a * uK);
        gl_PointSize = clamp(1.4 * uPx / -mv.z, 1.5, 24.);
      }`,
    fragmentShader: 'varying vec4 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 12.) * vC.a; gl_FragColor = vec4(vC.rgb, a); }',
  }));
  air.frustumCulled = false; g.add(air);
  return { group: g, U, AU, pin, head, ring, routeLine, routeTube, routeMat, bar, barLine, tickA, tickB, vostok, coast: toWorld(best[0], best[1]) };
}
