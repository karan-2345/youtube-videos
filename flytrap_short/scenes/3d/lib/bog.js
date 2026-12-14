// scenes/3d/lib/bog.js -- the Carolina bog at macro scale (1 unit = 1 cm): a sky dome painted with a soft, out-of-focus
// pine savanna (it is always far behind the focus), a sphagnum moss floor with white sand, pine needles and grass,
// pitcher plants and sundews nearby, the morning sun, and rain.
import * as THREE from 'three';
import { patch, mulberry, DEG, NOISE, clamp } from './common.js';

export function skyMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: `
      uniform vec3 uSunDir, uTop, uMid, uLow, uSun, uVeg, uVeg2; uniform float uDim, uRain, uWarm;
      varying vec3 vDir;
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 c = mix(uLow, uMid, smoothstep(-0.05, 0.25, h));
        c = mix(c, uTop, smoothstep(0.25, 0.9, h));
        float sd = max(dot(d, uSunDir), 0.);
        c += uSun * (pow(sd, 6.) * 0.9 + pow(sd, 60.) * 3.0 + pow(sd, 900.) * 40.);
        // the far savanna: a band of dark pines and grass with bright gaps, very soft (always out of focus)
        float az = atan(d.z, d.x);
        float trunks = smoothstep(0.55, 0.75, vnoise(vec2(az * 22., 1.3))) * smoothstep(0.45, -0.02, h);
        float crowns = fbm(vec2(az * 5., h * 7.)) ;
        float veg = smoothstep(0.30 + 0.25 * crowns, 0.0, h) ;
        vec3 vegc = mix(uVeg, uVeg2, fbm(vec2(az * 9., h * 12.)));
        vegc += uSun * 0.25 * pow(sd, 2.) * crowns;
        c = mix(c, vegc, clamp(veg * 0.9 + trunks * 0.6, 0., 1.));
        c = mix(c, vec3(dot(c, vec3(.3,.5,.2))) * vec3(0.75, 0.8, 0.88), uRain);
        c *= uDim;
        gl_FragColor = vec4(c, 1.);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
}

export function buildBog({ seed = 5 } = {}) {
  const group = new THREE.Group();
  const rnd = mulberry(seed);
  const SU = {
    uSunDir: { value: new THREE.Vector3(-0.55, 0.32, -0.77).normalize() },
    uTop: { value: new THREE.Color('#7f9ab4') }, uMid: { value: new THREE.Color('#c8ccb4') }, uLow: { value: new THREE.Color('#e9cf9a') },
    uSun: { value: new THREE.Color('#ffd9a0') }, uVeg: { value: new THREE.Color('#0e160a') }, uVeg2: { value: new THREE.Color('#34421a') },
    uDim: { value: 1 }, uRain: { value: 0 }, uWarm: { value: 1 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial(SU));
  sky.frustumCulled = false; sky.renderOrder = -10;
  group.add(sky);

  // ---- the floor: sphagnum moss (star-shaped heads), patches of white sand, a slight relief
  const floorGeo = new THREE.CircleGeometry(160, 160, 0, Math.PI * 2);
  floorGeo.rotateX(-Math.PI / 2);
  {
    const p = floorGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      const y = 0.35 * Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09) + 0.15 * Math.sin(x * 0.4 + z * 0.33) - 0.4 * clamp((r - 40) / 100, 0, 1);
      p.setY(i, y - 0.25);
    }
    floorGeo.computeVertexNormals();
  }
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const FU = { uWet: { value: 0 } };
  patch(floorMat, {
    uniforms: FU,
    vHead: 'varying vec3 vW;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vW; uniform float uWet; float hB;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 q = vW.xz;
        // sphagnum: packed capitula (~6 mm) with star ridges, two scales, dark peat in the crevices
        vec2 qw = q + vec2(fbm(q * 0.8), fbm(q * 0.8 + 3.)) * 0.6;
        vec4 c = cell(qw * 4.2);
        float dome = 1. - c.x * c.x * 1.4;
        vec4 c2 = cell(q * 13.0 + 11.);
        float crev = smoothstep(0.0, 0.32, c.y - c.x) * 0.6 + 0.4 * smoothstep(0.0, 0.4, c2.y - c2.x);
        vec2 lq = fract(qw * 4.2) - .5;
        float star = 0.5 + 0.5 * cos(atan(lq.y, lq.x) * 6. + h21(c.zw) * 6.);
        float fine = 1. - smoothstep(0.0, 0.5, c2.x);
        float n = fbm(q * 0.25), n2 = fbm(q * 1.3 + 4.), hue = h21(c.zw);
        vec3 moss = mix(vec3(0.16, 0.24, 0.05), vec3(0.40, 0.46, 0.10), n2);
        moss = mix(moss, vec3(0.42, 0.14, 0.06), smoothstep(0.55, 0.85, fbm(q * 0.35 + 9.)) * 0.8);   // red sphagnum
        moss = mix(moss, vec3(0.55, 0.50, 0.18), smoothstep(0.75, 1.0, hue) * 0.5);
        moss *= (0.45 + 0.55 * dome) * (0.65 + 0.35 * crev) * (0.8 + 0.3 * star * dome) * (0.8 + 0.35 * fine) * (0.8 + 0.4 * fbm(q * 9.));
        vec3 peat = vec3(0.07, 0.05, 0.03);
        float bare = smoothstep(0.62, 0.72, n + 0.1 * n2);
        vec3 sandc = mix(vec3(0.30, 0.27, 0.22), vec3(0.50, 0.46, 0.38), fbm(q * 4.)) * (0.8 + 0.25 * vnoise(q * 30.));
        diffuseColor.rgb = mix(mix(peat, moss, crev * 0.85 + 0.15), sandc, bare);
        hB = mix(dome * 0.9 + star * dome * 0.25 + fine * 0.2, vnoise(q * 30.) * 0.3, bare);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
          float hx = dFdx(hB), hy = dFdy(hB);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.09);
        }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.25, uWet);`,
    },
    key: 'floor',
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  // ---- leaf litter: small dead leaves and bits of bark on the moss
  {
    const n = 220;
    const g = new THREE.SphereGeometry(0.5, 10, 6); g.scale(1, 0.08, 0.42);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    const im = new THREE.InstancedMesh(g, m, n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 5 + Math.pow(rnd(), 0.8) * 45, a = rnd() * Math.PI * 2;
      p.set(Math.cos(a) * r, -0.2 + rnd() * 0.1, Math.sin(a) * r);
      e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); q.setFromEuler(e);
      const k = 0.8 + rnd() * 1.6; s.set(k, k, k);
      M.compose(p, q, s); im.setMatrixAt(i, M);
      c.setRGB(0.30 + rnd() * 0.2, 0.16 + rnd() * 0.08, 0.06); im.setColorAt(i, c);
    }
    im.receiveShadow = true; im.castShadow = true;
    group.add(im);
  }
  // ---- pine needles (long brown straws lying on the moss)
  {
    const n = 160;
    const g = new THREE.CylinderGeometry(0.035, 0.035, 1, 5, 1); g.rotateZ(Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const im = new THREE.InstancedMesh(g, m, n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 3 + rnd() * 40, a = rnd() * Math.PI * 2;
      p.set(Math.cos(a) * r, -0.12 + rnd() * 0.15, Math.sin(a) * r);
      e.set(0, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.12); q.setFromEuler(e);
      s.set(8 + rnd() * 14, 1, 1);
      M.compose(p, q, s); im.setMatrixAt(i, M);
      c.setRGB(0.45 + rnd() * 0.2, 0.25 + rnd() * 0.1, 0.10); im.setColorAt(i, c);
    }
    im.receiveShadow = true; im.castShadow = true;
    group.add(im);
  }
  // ---- grass and sedge blades: thin curved ribbons, some tall in the background, a few in the foreground
  const grass = (() => {
    const n = 420, SEG = 6;
    const base = new THREE.PlaneGeometry(1, 1, 1, SEG); base.translate(0, 0.5, 0);
    // taper to a point and bend
    const p = base.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i);
      p.setX(i, x * (1 - y * 0.92));
      p.setZ(i, y * y * 0.35);
    }
    base.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide });
    const im = new THREE.InstancedMesh(base, m, n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pp = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 7 + Math.pow(rnd(), 0.8) * 110, a = rnd() * Math.PI * 2;
      pp.set(Math.cos(a) * r, -0.3, Math.sin(a) * r);
      e.set((rnd() - 0.5) * 0.35, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35); q.setFromEuler(e);
      const h = 6 + rnd() * 30 + r * 0.25;
      s.set(0.18 + rnd() * 0.25, h, h * (0.2 + rnd() * 0.6));
      M.compose(pp, q, s); im.setMatrixAt(i, M);
      const dry = rnd();
      c.setRGB(0.25 + dry * 0.45, 0.40 + dry * 0.2, 0.08 + dry * 0.1); im.setColorAt(i, c);
    }
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
    return im;
  })();

  // ---- pitcher plants (yellow trumpets with red veins and a hood), behind the flytrap
  const pitchers = new THREE.Group();
  {
    const pm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide });
    patch(pm, {
      vHead: 'varying vec2 vUv2;', vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vUv2 = uv;' },
      fHead: 'varying vec2 vUv2;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        float vein = smoothstep(0.75, 1.0, abs(sin(vUv2.x * 60. + fbm(vUv2 * vec2(6., 3.)) * 3.)));
        vec3 c = mix(vec3(0.35, 0.45, 0.08), vec3(0.85, 0.72, 0.15), smoothstep(0.1, 0.8, vUv2.y));
        c = mix(c, vec3(0.55, 0.08, 0.05), vein * smoothstep(0.55, 1.0, vUv2.y) * 0.8);
        diffuseColor.rgb = c;` },
      key: 'pitcher',
    });
    const prof = [];
    for (let i = 0; i <= 16; i++) { const y = i / 16; prof.push(new THREE.Vector2(0.25 + 1.6 * Math.pow(y, 1.8), y * 26)); }
    const tube = new THREE.LatheGeometry(prof, 20);
    for (let k = 0; k < 9; k++) {
      const pg = new THREE.Group();
      const a = -0.9 + rnd() * 1.8 + Math.PI * 1.35, r = 22 + rnd() * 30;
      const mesh = new THREE.Mesh(tube, pm); mesh.castShadow = true; pg.add(mesh);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), pm);
      hood.scale.set(1, 0.5, 1); hood.position.set(0.6, 26.5, 0); hood.rotation.z = 0.5; pg.add(hood);
      pg.position.set(Math.cos(a) * r, -0.3, Math.sin(a) * r);
      pg.rotation.set((rnd() - 0.5) * 0.15, rnd() * 6, (rnd() - 0.5) * 0.15);
      pg.scale.setScalar(0.7 + rnd() * 0.6);
      pitchers.add(pg);
    }
    group.add(pitchers);
  }

  // ---- sundews: small red rosettes of spoon leaves with glistening tentacles (dew catches the sun)
  const sundews = new THREE.Group();
  {
    const leafM = new THREE.MeshStandardMaterial({ color: '#7a1a10', roughness: 0.5 });
    const tentM = new THREE.MeshStandardMaterial({ color: '#b02a18', roughness: 0.4 });
    const dewM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.55, envMapIntensity: 3, emissive: new THREE.Color('#ff9a7a'), emissiveIntensity: 0.25 });
    const spots = [[-6.5, 3.5], [7.5, 4.8], [-3.2, -6.5], [9.5, -3.0], [-10, -2]];
    for (const [x, z] of spots) {
      const sd = new THREE.Group();
      const nl = 9;
      for (let i = 0; i < nl; i++) {
        const a = i / nl * Math.PI * 2 + rnd();
        const leaf = new THREE.Group();
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 5), leafM); stalk.rotation.z = Math.PI / 2; stalk.position.x = 0.35; leaf.add(stalk);
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), leafM); pad.scale.set(1, 0.25, 0.8); pad.position.x = 0.95; leaf.add(pad);
        for (let k = 0; k < 14; k++) {
          const b = k / 14 * Math.PI * 2, tl = 0.18 + rnd() * 0.08;
          const tg = new THREE.Group();
          const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, tl, 4), tentM); tn.position.y = tl / 2; tg.add(tn);
          const dw = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), dewM); dw.position.y = tl; tg.add(dw);
          tg.position.set(0.95 + Math.cos(b) * 0.24, 0.03, Math.sin(b) * 0.19);
          tg.rotation.set(Math.sin(b) * 0.7, 0, -Math.cos(b) * 0.7);
          leaf.add(tg);
        }
        leaf.rotation.y = a; leaf.rotation.z = 0.15;
        sd.add(leaf);
      }
      sd.position.set(x, -0.2, z);
      sd.scale.setScalar(1.4 + rnd() * 0.6);
      sundews.add(sd);
    }
    group.add(sundews);
  }

  // ---- lights
  const sun = new THREE.DirectionalLight(new THREE.Color('#ffd49a'), 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  group.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color('#a9c0d8'), new THREE.Color('#3a3a1a'), 0.45);
  group.add(hemi);
  const fill = new THREE.DirectionalLight(new THREE.Color('#d8e6ff'), 0.35);
  group.add(fill, fill.target);

  function setSun(dir, centre = new THREE.Vector3()) {
    SU.uSunDir.value.copy(dir).normalize();
    sun.position.copy(centre).addScaledVector(SU.uSunDir.value, 50);
    sun.target.position.copy(centre);
  }
  setSun(SU.uSunDir.value);

  // ---- rain: streaks (instanced, falling on a loop) and a few drops resting on the leaves
  const RN = 500;
  const rainGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 4, 1);
  const rainMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.5, 1.7), transparent: true, opacity: 0.0, depthWrite: false });
  const rain = new THREE.InstancedMesh(rainGeo, rainMat, RN);
  rain.frustumCulled = false; rain.visible = false;
  const rainSeed = Array.from({ length: RN }, () => [rnd() * 60 - 30, rnd() * 60 - 30, rnd(), 0.6 + rnd() * 0.8]);
  group.add(rain);
  const _M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  function setRain(t, amount, centre = new THREE.Vector3()) {
    rain.visible = amount > 0.001;
    rainMat.opacity = 0.35 * amount;
    if (!rain.visible) return;
    const H = 60, V = 600;   // 6 m/s
    for (let i = 0; i < RN; i++) {
      const [x, z, ph, k] = rainSeed[i];
      const y = H - ((t * V * k + ph * H * 7) % H);
      _p.set(centre.x + x, centre.y + y - 5, centre.z + z);
      _s.set(1, 3.5 * k, 1);
      _M.compose(_p, _q, _s); rain.setMatrixAt(i, _M);
    }
    rain.instanceMatrix.needsUpdate = true;
  }

  return { group, sky, SU, floor, FU, sun, hemi, fill, setSun, setRain, grass, pitchers, sundews };
}
