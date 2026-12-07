// scenes/3d/lib/site.js -- the dig site in the Brazilian cerrado: dry grass, twisted trees, red soil; a trench cut
// down to 9 m in front of an ant nest's mound, so the nest is seen cut open on the trench wall (the plane z = 0);
// the cement cast of the nest, revealed as the soil is dug away; the hose that pours the cement.
import * as THREE from 'three';
import { mulberry, NOISE, patchW, tint } from './common.js';
import { NEST, moundH, tunnelGeometry, chamberInstances, DIG_GLSL, SOIL_GLSL } from './nest.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildSite(P, nest, field) {
  const group = new THREE.Group();
  const { PX, ZB, ZF, FLOOR } = NEST;
  const col = (h) => new THREE.Color(h);
  // ------------------------------------------------ shared uniforms
  const U = {
    uDig: { value: 3 }, uDigAmp: { value: 0.28 }, uFill: { value: 0 }, uLive: { value: 0 }, uTime: { value: 0 },
    uHi: { value: new THREE.Vector4() }, uPulse: { value: -1 }, uGlow: { value: 0 },
    uField: { value: field.tex }, uFieldBox: { value: new THREE.Vector4(...NEST.FIELD) },
    cRed: { value: col('#8E3A22') }, cOrange: { value: col('#B65A2E') }, cYellow: { value: col('#C98A48') },
    cHumus: { value: col('#3A2418') }, cLoose: { value: col('#C46A38') },
    cCement: { value: col('#A39D92') }, cWet: { value: col('#6E6C68') },
    cFungus: { value: col('#E6DCC2') }, cDump: { value: col('#3E2E22') },
    cHiway: { value: col('#FFB04A') }, cAir: { value: col('#6FD8FF') }, cDumpHi: { value: col('#E07A3A') }, cGarden: { value: col('#9CFFB8') },
    uEnt: { value: nest.shaftTop.concat(nest.inflow).map((i) => V3(...nest.nodes[i])) },
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  const HEAD = `${DIG_GLSL}\n${SOIL_GLSL}`;

  // ------------------------------------------------ the cut face (z = 0) with its holes, cement and contents
  const faceGeo = (() => {
    const n = 520, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const x = -PX + 2 * PX * i / n;
      pos.push(x, FLOOR, 0, x, moundH(x, 0), 0);
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  })();
  const faceMat = patchW(std({ color: 0xffffff }), {
    uniforms: U,
    fHead: `${HEAD}
      uniform sampler2D uField; uniform vec4 uFieldBox; uniform float uFill, uLive, uTime;
      uniform vec3 cCement, cWet, cFungus, cDump;
      uniform vec4 uHi; uniform vec3 cDumpHi, cGarden;
      float gH, gR, gWet, gCem;`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        float digL = digLevel(vW.xz);
        if (vW.y > digL) discard;
        vec4 F = texture2D(uField, (vW.xy - uFieldBox.xy) / uFieldBox.zw);
        float sd = F.r, arr = F.g, kind = F.b, uu = F.a;
        bool inside = sd < -0.006;
        float filled = 1.0 - smoothstep(uFill - 0.004, uFill, arr);
        float garden = step(0.5, kind) * step(kind, 1.5) + step(2.5, kind);
        float dump = step(1.5, kind) * step(kind, 2.5);
        float lvl = 0.7 + 0.07 * (vnoise(vW.xy * vec2(9., 3.)) - 0.5);
        float dlvl = 0.56 + 0.1 * (vnoise(vW.xy * vec2(5., 2.)) - 0.5);
        float cont = uLive * (garden * step(uu, lvl) + dump * step(uu, dlvl));
        if (inside && filled < 0.5 && cont < 0.5) discard;
        gCem = inside ? filled : 0.0;
        gWet = (inside && filled > 0.5) ? 1.0 - smoothstep(0.0, 0.25, uFill - arr) : 0.0;`,
      '#include <color_fragment>': `#include <color_fragment>
        {
          float rough;
          vec3 c = soilColor(vW, 0.0, gH, rough);
          // a dark lip round every hole
          c *= mix(1.0, 0.45, (1.0 - smoothstep(0.0, 0.035, sd)) * step(-0.006, sd));
          // spade marks on the freshly cut wall
          float sp = vnoise(vec2(vW.x * 7.0, vW.y * 0.35 + vW.x * 0.3));
          c *= 0.93 + 0.12 * sp;
          gH += sp * 0.6;
          gR = rough;
          if (inside && cont > 0.5 && gCem < 0.5) {
            if (dump > 0.5) {
              float f = vnoise(vW.xy * 60.0), g = vnoise(vW.xy * 19.0 + 4.0);
              c = cDump * (0.6 + 0.6 * f) * (0.8 + 0.3 * g);
              c = mix(c, vec3(0.32, 0.27, 0.2), smoothstep(0.82, 0.9, vnoise(vW.xy * 140.0)) * 0.7);
              gH = f; gR = 0.95;
            } else {
              float s1 = vnoise(vW.xy * 48.0), s2 = vnoise(vW.xy * 130.0 + 3.0);
              float holes = smoothstep(0.62, 0.72, s1);
              c = cFungus * (0.86 + 0.2 * s2) * (1.0 - 0.55 * holes);
              c = mix(c, vec3(0.95, 0.94, 0.9) * 1.2, smoothstep(0.9, 0.95, vnoise(vW.xy * 260.0)) * 0.8);
              gH = s1 * 0.8 + s2 * 0.4; gR = 0.85;
            }
          }
          if (gCem > 0.5) {
            float n = vnoise(vW.xy * 23.0), m = vnoise(vW.xy * 140.0);
            vec3 dry = cCement * (0.86 + 0.14 * n) * (0.9 + 0.12 * m);
            c = mix(dry, cWet * (0.92 + 0.12 * n), max(gWet, 0.55));
            // the leading edge of the flow glows a little lighter
            c += vec3(0.16, 0.15, 0.14) * (1.0 - smoothstep(0.0, 0.006, uFill - arr));
            gH = n * 0.12; gR = mix(0.55, 0.12, max(gWet, 0.5));
          }
          diffuseColor.rgb = c;
        }`,
      '#include <roughnessmap_fragment>': `float roughnessFactor = gR;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        normal = bumpNormal(normal, gH, gCem > 0.5 ? 0.002 : 0.012);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        if (inside && cont > 0.5 && gCem < 0.5) totalEmissiveRadiance += dump > 0.5 ? cDumpHi * uHi.z * 0.55 : cGarden * uHi.w * 0.35;`,
    },
  });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.receiveShadow = true;
  group.add(face);

  // ------------------------------------------------ the pit: walls, trench floor, the dig floor (the soil level)
  const wallMat = patchW(std({ color: 0xffffff }), {
    uniforms: U,
    fHead: `${HEAD}\nfloat gH, gR;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float rough; vec3 c = soilColor(vW, 0.0, gH, rough); gR = rough;
          float sp = vnoise(vec2((vW.x + vW.z) * 6.0, vW.y * 0.4));
          diffuseColor.rgb = c * (0.92 + 0.14 * sp); gH += sp * 0.5; }`,
      '#include <roughnessmap_fragment>': `float roughnessFactor = gR;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>\nnormal = bumpNormal(normal, gH, 0.012);`,
    },
  });
  const quad = (w, h, wsx = 1, wsy = 1) => new THREE.PlaneGeometry(w, h, wsx, wsy);
  const walls = new THREE.Group();
  {
    const L = ZF - ZB, Hh = -FLOOR + 1.4;
    const left = new THREE.Mesh(quad(L, Hh), wallMat); left.rotation.y = Math.PI / 2; left.position.set(-PX, (FLOOR - 1.4) / 2, (ZB + ZF) / 2);
    const right = new THREE.Mesh(quad(L, Hh), wallMat); right.rotation.y = -Math.PI / 2; right.position.set(PX, (FLOOR - 1.4) / 2, (ZB + ZF) / 2);
    const back = new THREE.Mesh(quad(2 * PX, Hh), wallMat); back.position.set(0, (FLOOR - 1.4) / 2, ZB);
    const front = new THREE.Mesh(quad(2 * PX, Hh), wallMat); front.rotation.y = Math.PI; front.position.set(0, (FLOOR - 1.4) / 2, ZF);
    const floor = new THREE.Mesh(quad(2 * PX, ZF), wallMat); floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, ZF / 2);
    for (const m of [left, right, back, front, floor]) { m.receiveShadow = true; m.castShadow = m !== floor; walls.add(m); }
  }
  group.add(walls);
  // the dig floor: the top of the soil left in the block, falling as the earth is dug away
  const digGeo = new THREE.PlaneGeometry(2 * PX, -ZB, 130, 65);
  digGeo.rotateX(-Math.PI / 2); digGeo.translate(0, 0, ZB / 2);
  const digMat = patchW(std({ color: 0xffffff }), {
    uniforms: U,
    vHead: DIG_GLSL,
    vBegin: `{ vec4 wq = modelMatrix * vec4(transformed, 1.0); transformed.y += digLevel(wq.xz) - 0.004; }`,
    fHead: `${HEAD}\nfloat gH, gR;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float rough; vec3 c = soilColor(vW, 0.0, gH, rough);
          float cl = vnoise(vW.xz * 7.0); c *= 0.8 + 0.35 * cl; gH = cl * 1.5 + gH * 0.5; gR = rough;
          diffuseColor.rgb = c; }`,
      '#include <roughnessmap_fragment>': `float roughnessFactor = gR;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>\nnormal = bumpNormal(normal, gH, 0.03);`,
    },
  });
  const digFloor = new THREE.Mesh(digGeo, digMat);
  digFloor.receiveShadow = true;
  group.add(digFloor);

  // ------------------------------------------------ the surface: the block over the nest (mound) and the land round the pit
  const surfHead = `${DIG_GLSL}\n${SOIL_GLSL}
    uniform vec3 uEnt[12]; uniform float uBlock;
    float gH, gR;
    vec3 groundColor(vec3 p, out float hh, out float rr){
      float n1 = fbm(p.xz * 0.35), n2 = vnoise(p.xz * 13.0), n3 = vnoise(p.xz * 61.0);
      vec3 dirt = mix(vec3(0.27, 0.11, 0.05), vec3(0.4, 0.2, 0.1), n2);
      vec3 straw = mix(vec3(0.36, 0.26, 0.11), vec3(0.5, 0.4, 0.2), n3);
      vec3 green = vec3(0.13, 0.15, 0.05);
      vec3 c = mix(dirt, straw, smoothstep(0.35, 0.6, n1 + 0.25 * n2));
      c = mix(c, green, smoothstep(0.55, 0.8, fbm(p.xz * 0.9 + 5.0)) * 0.5);
      c *= 0.85 + 0.3 * n3;
      hh = n2 * 0.6 + n3 * 0.6; rr = 0.95;
      // the mound: bare loose soil, pellets dug up by the ants
      float m = smoothstep(0.004, 0.05, p.y) * uBlock;
      vec3 loose = cLoose * (0.75 + 0.35 * vnoise(p.xz * 90.0)) * (0.85 + 0.25 * n2);
      c = mix(c, loose, m);
      hh = mix(hh, vnoise(p.xz * 90.0) * 1.5, m);
      // the openings (dark holes with a raised rim)
      for (int i = 0; i < 12; i++) {
        float d = length(p.xz - uEnt[i].xz);
        c *= mix(1.0, 0.08, (1.0 - smoothstep(0.035, 0.06, d)) * uBlock);
        hh += (1.0 - smoothstep(0.05, 0.12, abs(d - 0.08))) * 1.5 * uBlock;
      }
      return c;
    }`;
  const surfFrag = {
    '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb = groundColor(vW, gH, gR);`,
    '#include <roughnessmap_fragment>': `float roughnessFactor = gR;`,
    '#include <normal_fragment_maps>': `#include <normal_fragment_maps>\nnormal = bumpNormal(normal, gH, 0.02);`,
  };
  const blockMat = patchW(std({ color: 0xffffff }), {
    uniforms: { ...U, uBlock: { value: 1 } }, fHead: surfHead,
    frag: { '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>\nif (vW.y > digLevel(vW.xz) + 0.02) discard;`, ...surfFrag },
  });
  const blockGeo = new THREE.PlaneGeometry(2 * PX, -ZB, 260, 130);
  blockGeo.rotateX(-Math.PI / 2); blockGeo.translate(0, 0, ZB / 2);
  {
    const p = blockGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, moundH(p.getX(i), p.getZ(i)));
    blockGeo.computeVertexNormals();
  }
  const block = new THREE.Mesh(blockGeo, blockMat);
  block.receiveShadow = true;
  group.add(block);
  const landMat = patchW(std({ color: 0xffffff }), { uniforms: { ...U, uBlock: { value: 0 } }, fHead: surfHead, frag: surfFrag });
  const land = new THREE.Group();
  {
    const big = 400;
    const parts = [[-PX - big / 2, 0, big, 2 * big], [PX + big / 2, 0, big, 2 * big], [0, ZB - big / 2, 2 * PX, big], [0, ZF + big / 2, 2 * PX, big]];
    for (const [cx, cz, w, d] of parts) {
      const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 4), Math.ceil(d / 4));
      g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), r = Math.sqrt(x * x + (z + 10) * (z + 10));
        const hill = Math.max(0, r - 60) * 0.035 * (0.5 + 0.5 * Math.sin(x * 0.013 + 1.3) * Math.cos(z * 0.011));
        p.setY(i, hill);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, landMat); m.receiveShadow = true; land.add(m);
    }
  }
  group.add(land);

  // ------------------------------------------------ the cavities seen through the cut (soil, back halves only)
  const cavHead = `${HEAD}\nfloat gH, gR;`;
  const cavFrag = {
    '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
      if (vW.z > 0.0 || vW.y > digLevel(vW.xz)) discard;`,
    '#include <color_fragment>': `#include <color_fragment>
      { float rough; vec3 c = soilColor(vW, 0.0, gH, rough); gR = rough;
        float k = clamp(-vW.z / 0.22, 0.0, 1.0);
        diffuseColor.rgb = c * mix(0.75, 0.18, k); }`,
    '#include <roughnessmap_fragment>': `float roughnessFactor = gR;`,
    '#include <normal_fragment_maps>': `#include <normal_fragment_maps>\nnormal = bumpNormal(normal, gH, 0.006);`,
  };
  const disp = `{ float dn = vnoise3(position * 2.3 + aInfo.z * 37.0); transformed += normal * uDisp * dn; }`;
  const cavChMat = patchW(std({ color: 0xffffff, side: THREE.BackSide }), {
    uniforms: { ...U, uDisp: { value: 0.09 } }, vHead: 'attribute vec3 aInfo; uniform float uDisp;', vBegin: disp, fHead: cavHead, frag: cavFrag,
  });
  const cavTuMat = patchW(std({ color: 0xffffff, side: THREE.BackSide }), { uniforms: U, fHead: cavHead, frag: cavFrag });
  const nearPlane = (t) => t.n.some((i, k) => {
    const z = nest.nodes[i][2];
    if (Math.abs(z) < t.r * 1.6) return true;
    const zp = k > 0 ? nest.nodes[t.n[k - 1]][2] : z;
    return z * zp < 0;                                  // the segment crosses the plane
  });
  const cavCh = chamberInstances(nest, cavChMat, (c) => Math.abs(c.c[2]) < c.r[2] + 0.02, [18, 12]);
  const cavTu = new THREE.Mesh(tunnelGeometry(nest, nearPlane, { radial: 8, scaleR: 1.3 }), cavTuMat);
  cavTu.frustumCulled = false;
  group.add(cavCh.mesh, cavTu);

  // ------------------------------------------------ the cement cast
  const castHead = `${DIG_GLSL}
    uniform vec4 uHi; uniform float uPulse, uGlow; uniform vec3 cCement, cRed, cHiway, cAir, cDumpHi, cGarden;
    varying vec3 vInfo; float gH, gR;`;
  const castFrag = {
    '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
      if (vW.z > 0.0 && vW.y < digLevel(vW.xz)) discard;`,
    '#include <color_fragment>': `#include <color_fragment>
      { float n = vnoise3(vW * 9.0), m = vnoise3(vW * 41.0), s = fbm(vW.xy * 1.7 + vW.z);
        vec3 c = cCement * (0.84 + 0.18 * n) * (0.9 + 0.14 * m);
        // red soil still stuck in the hollows
        c = mix(c, cRed * 0.9, min(0.85, smoothstep(0.45, 0.8, s) * 0.6 + smoothstep(0.7, 0.92, m) * 0.3 + (1.0 - smoothstep(-8.5, -3.0, vW.y)) * 0.15));
        // pores
        c *= 1.0 - 0.45 * smoothstep(0.88, 0.95, vnoise3(vW * 110.0));
        diffuseColor.rgb = c; gH = n * 0.4 + m * 0.6; gR = 0.92; }`,
    '#include <roughnessmap_fragment>': `float roughnessFactor = gR;`,
    '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
      { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
        float dhx = dFdx(gH), dhy = dFdy(gH); vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
        float det = dot(dpdx, r1); vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
        normal = normalize(abs(det) * normal - 0.004 * grad); }`,
    '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      { float k = vInfo.x, a = vInfo.y;
        float hw = step(0.5, k) * step(k, 1.5) * uHi.x;           // tunnels: 1 highway, 2 air shaft
        float air = step(1.5, k) * uHi.y;
        totalEmissiveRadiance += cHiway * hw * 1.6 + cAir * air * 2.0;
        totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * 2.2 * uGlow * (1.0 - smoothstep(0.0, 0.035, abs(a - uPulse)))
                               + vec3(1.0, 0.8, 0.55) * 0.18 * uGlow * step(a, uPulse); }`,
  };
  const castChMat = patchW(std({ color: 0xffffff }), {
    uniforms: { ...U, uDisp: { value: 0.09 } },
    vHead: 'attribute vec3 aInfo; uniform float uDisp; varying vec3 vInfo;',
    vBegin: `${disp}\nvInfo = vec3(aInfo.x + 10.0, aInfo.y, aInfo.z);`,
    fHead: castHead,
    frag: {
      ...castFrag,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float k = vInfo.x - 10.0, a = vInfo.y;
          float dump = step(0.5, k) * step(k, 1.5), garden = 1.0 - dump;
          totalEmissiveRadiance += cDumpHi * dump * uHi.z * 1.4 + cGarden * garden * uHi.w * 0.9;
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * 2.2 * uGlow * (1.0 - smoothstep(0.0, 0.05, abs(a - uPulse)))
                                 + vec3(1.0, 0.8, 0.55) * 0.18 * uGlow * step(a, uPulse); }`,
    },
  });
  const castTuMat = patchW(std({ color: 0xffffff }), {
    uniforms: U, vHead: 'attribute vec3 aInfo; varying vec3 vInfo;', vBegin: 'vInfo = aInfo;', fHead: castHead, frag: castFrag,
  });
  const castCh = chamberInstances(nest, castChMat, () => true, [18, 12]);
  const castTu = new THREE.Mesh(tunnelGeometry(nest, () => true, { radial: 7 }), castTuMat);
  for (const m of [castCh.mesh, castTu]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); }

  // ------------------------------------------------ dry grass tufts (cerrado), swaying on a loop-safe clock
  const tuftGeo = (() => {
    const R = mulberry(3), geos = [];
    for (let b = 0; b < 9; b++) {
      const a = R() * Math.PI * 2, lean = 0.15 + 0.35 * R(), h = 0.45 + 0.4 * R(), w = 0.012 + 0.008 * R();
      const pos = [], cols = [], idx = [], segs = 4;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, ww = w * (1 - u * 0.9), off = lean * u * u * h;
        const cx = Math.cos(a) * off, cz = Math.sin(a) * off, y = h * u;
        const px = -Math.sin(a) * ww, pz = Math.cos(a) * ww;
        pos.push(cx - px, y, cz - pz, cx + px, y, cz + pz);
        const c = new THREE.Color().lerpColors(col('#3E4A1C'), col(R() < 0.5 ? '#C9A85E' : '#B8955A'), Math.min(1, u * 1.4));
        cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (s < segs) { const k = s * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.setIndex(idx); g.computeVertexNormals();
      geos.push(g);
    }
    return mergeGeometries(geos);
  })();
  const grassMat = patchW(std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), {
    uniforms: U,
    vHead: `${DIG_GLSL}\nuniform float uTime;`,
    vBegin: `{ vec4 wq = instanceMatrix * vec4(0., 0., 0., 1.); wq = modelMatrix * wq;
        float h = transformed.y; float ph = vnoise(wq.xz * 0.15) * 6.28;
        float sw = sin(uTime * 1.3 + ph + wq.x * 0.2) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.25;
        transformed.x += sw * h * h * 0.22; transformed.z += sw * h * h * 0.08; }`,
    fHead: DIG_GLSL,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (vW.z < 0.05 && vW.z > ${ZB.toFixed(2)} && abs(vW.x) < ${PX.toFixed(2)} && vW.y > digLevel(vW.xz) - 0.6) discard;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(0., 0.6, 0.));`,
    },
  });
  const tufts = (() => {
    const R = mulberry(17), list = [];
    const ok = (x, z) => {
      if (Math.abs(x) < PX + 0.25 && z > ZB - 0.25 && z < ZF) {
        if (z > -0.08) return false;                       // never over the trench
        if (Math.sqrt(x * x + z * z) < NEST.RM + 0.5) return false;   // the mound is bare
      }
      return true;
    };
    // dense near the cut, sparser far away
    for (let i = 0; i < 2600; i++) {
      const x = (R() * 2 - 1) * 9, z = -R() * 9;
      if (ok(x, z)) list.push([x, z, 0.75 + 0.6 * R()]);
    }
    for (let i = 0; i < 3800; i++) {
      const a = R() * Math.PI * 2, r = 6 + Math.pow(R(), 0.7) * 55;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 6;
      if (ok(x, z)) list.push([x, z, 0.8 + 0.7 * R()]);
    }
    const m = new THREE.InstancedMesh(tuftGeo, grassMat, list.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(([x, z, s], i) => {
      q.setFromAxisAngle(V3(0, 1, 0), R() * 6.28);
      M.compose(V3(x, -0.02, z), q, V3(s, s * (0.8 + 0.5 * R()), s));
      m.setMatrixAt(i, M);
    });
    m.receiveShadow = true; m.frustumCulled = false;
    return m;
  })();
  group.add(tufts);

  // ------------------------------------------------ twisted cerrado trees
  const trees = new THREE.Group();
  {
    const R = mulberry(23);
    const bark = std({ color: col('#4A3A2E'), roughness: 0.95 });
    const leafMat = patchW(std({ color: col('#4E5A26'), roughness: 0.8, flatShading: true }), {
      fHead: '', frag: { '#include <color_fragment>': `#include <color_fragment>\ndiffuseColor.rgb *= 0.7 + 0.5 * vnoise3(vW * 3.0);` },
    });
    const spots = [[-9, -14], [11, -17], [-17, -26], [4, -31], [21, -24], [-27, -12], [16, -40], [-6, -46], [30, -9], [-34, -35], [8, -22], [-13, -6]];
    for (const [x, z] of spots) {
      const t = new THREE.Group();
      const h = 2.6 + R() * 2.2;
      const pts = [V3(0, 0, 0)];
      let p = V3(0, 0, 0);
      for (let k = 1; k <= 4; k++) { p = p.clone().add(V3((R() - 0.5) * 0.9, h / 4, (R() - 0.5) * 0.9)); pts.push(p); }
      t.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.13 + R() * 0.08, 7), bark));
      for (let b = 0; b < 4; b++) {
        const s = pts[2 + (b % 3)].clone(), a = R() * 6.28;
        const e = s.clone().add(V3(Math.cos(a) * (1 + R()), 0.6 + R() * 0.8, Math.sin(a) * (1 + R())));
        t.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([s, s.clone().lerp(e, 0.5).add(V3(0, 0.2, 0)), e]), 8, 0.06, 5), bark));
        for (let c = 0; c < 3; c++) {
          const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + R() * 0.6, 1), leafMat);
          blob.position.copy(e).add(V3((R() - 0.5) * 1.2, (R() - 0.2) * 0.6, (R() - 0.5) * 1.2));
          blob.scale.set(1.2, 0.65, 1.1);
          t.add(blob);
        }
      }
      t.position.set(x, 0, z); t.rotation.y = R() * 6.28;
      trees.add(t);
    }
  }
  group.add(trees);

  // ------------------------------------------------ the hose and the stream of cement
  const hose = new THREE.Group();
  const NOZ = V3(0.06, 0.95, -0.05);
  {
    const curve = new THREE.CatmullRomCurve3([V3(7.5, 6.0, -6.0), V3(3.6, 3.4, -2.4), V3(1.3, 1.8, -0.8), V3(0.35, 1.25, -0.25), NOZ.clone().add(V3(0, 0.12, 0)), NOZ]);
    const rubber = std({ color: col('#151515'), roughness: 0.5 });
    hose.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.06, 12), rubber));
    const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.16, 16), std({ color: col('#8A8D90'), metalness: 0.8, roughness: 0.35 }));
    nz.position.copy(NOZ).add(V3(0, -0.04, 0));
    hose.add(nz);
    hose.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  const streamMat = patchW(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 }), {
    uniforms: U,
    vHead: 'uniform float uTime; varying float vS;',
    vBegin: `vS = position.y; transformed.xz *= 1.0 + 0.18 * sin(position.y * 40.0 - uTime * 30.0);`,
    fHead: 'uniform float uTime; uniform vec3 cWet, cCement; varying float vS;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float n = vnoise(vec2(atan(vW.z + 0.05, vW.x - 0.06) * 3.0, vS * 18.0 + uTime * 9.0));
          diffuseColor.rgb = mix(cWet, cCement, 0.25 + 0.5 * n); }`,
    },
  });
  const STREAM_BOT = 0.38;
  const streamGeo = new THREE.CylinderGeometry(0.03, 0.038, 1, 14, 24, true);
  streamGeo.translate(0, -0.5, 0);                    // top at 0, bottom at -1
  const stream = new THREE.Mesh(streamGeo, streamMat);
  stream.position.copy(NOZ).add(V3(0, -0.1, 0));
  hose.add(stream);
  group.add(hose);
  function setHose(drop, flow) {
    // drop: 0 = in place, 1 = lifted out of sight; flow: 0..1 length of the stream
    hose.position.set(0, drop * drop * 6.0, 0);
    const len = (NOZ.y - 0.1 - STREAM_BOT) * flow;
    stream.visible = flow > 0.001;
    stream.scale.set(1, Math.max(len, 1e-3), 1);
  }

  // ------------------------------------------------ flying dirt while the soil is dug away
  const dirt = (() => {
    const n = 520, R = mulberry(41);
    const g = new THREE.IcosahedronGeometry(0.05, 0);
    const m = new THREE.InstancedMesh(g, std({ color: col('#9A4426'), roughness: 1, flatShading: true }), n);
    const P0 = [];
    for (let i = 0; i < n; i++) P0.push({ x: (R() * 2 - 1) * (PX - 0.4), z: ZB + 0.3 + R() * (-ZB - 0.3), t0: R(), vx: (R() - 0.5) * 2.4, vy: 2.5 + R() * 3.5, vz: (R() - 0.3) * 2.2, s: 0.5 + R() * 1.4, r: R() * 6 });
    m.frustumCulled = false; m.castShadow = false;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    function update(t, t0, t1, digAt) {
      let vis = 0;
      for (let i = 0; i < n; i++) {
        const p = P0[i], ts = t0 + p.t0 * (t1 - t0), a = t - ts;
        if (a < 0 || a > 1.4) { M.makeScale(0, 0, 0); m.setMatrixAt(i, M); continue; }
        const y0 = digAt(ts);
        const y = y0 + p.vy * a - 4.9 * a * a;
        if (y < y0 - 0.5) { M.makeScale(0, 0, 0); m.setMatrixAt(i, M); continue; }
        e.set(p.r + a * 5, p.r * 2 + a * 3, 0); q.setFromEuler(e);
        M.compose(V3(p.x + p.vx * a, y, p.z + p.vz * a), q, V3(p.s, p.s * 0.8, p.s));
        m.setMatrixAt(i, M); vis++;
      }
      m.instanceMatrix.needsUpdate = true;
      m.visible = vis > 0;
    }
    return { mesh: m, update };
  })();
  group.add(dirt.mesh);

  // ------------------------------------------------ a scale figure (a plain white mannequin, 1.75 m)
  const person = (() => {
    const g = new THREE.Group();
    const mat = std({ color: col('#EDEBE6'), roughness: 0.6 });
    const cap = (r, l, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 12), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
    cap(0.075, 0.72, -0.1, 0.44, 0); cap(0.075, 0.72, 0.1, 0.44, 0);            // legs
    cap(0.17, 0.4, 0, 1.17, 0);                                               // torso
    cap(0.055, 0.6, -0.27, 1.12, 0, 0, 0.12); cap(0.055, 0.6, 0.27, 1.12, 0, 0, -0.12);   // arms
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), mat); head.position.set(0, 1.63, 0); head.castShadow = true; g.add(head);
    return g;
  })();
  group.add(person);

  return { group, U, face, cavCh, cavTu, castCh, castTu, block, digFloor, walls, tufts, trees, hose, setHose, dirt, person, NOZ, STREAM_BOT };
}

// ---------------------------------------------------------------- sky dome
export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color('#2E62B0') }, uHor: { value: new THREE.Color('#B9CFE0') }, uSunDir: { value: V3(-0.45, 0.72, 0.53).normalize() },
      uSunCol: { value: new THREE.Color('#FFE2B8') }, uCloud: { value: 1 }, uTime: { value: 0 }, uGlowCol: { value: new THREE.Color('#000000') } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `${NOISE}
      uniform vec3 uTop, uHor, uSunDir, uSunCol, uGlowCol; uniform float uCloud, uTime; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = max(d.y, 0.0);
        vec3 c = mix(uHor, uTop, pow(h, 0.5));
        c = mix(c, uHor * 0.9, smoothstep(0.0, -0.08, d.y));
        float s = max(dot(d, uSunDir), 0.0);
        c += uSunCol * (pow(s, 1200.0) * 40.0 + pow(s, 14.0) * 0.3);
        c += uGlowCol * pow(max(1.0 - h, 0.0), 6.0);
        if (d.y > 0.0) {
          vec2 cp = d.xz / (d.y + 0.06) * 1.3 + vec2(uTime * 0.01, 0.0);
          float cl = fbm(cp * 0.7) * 0.75 + fbm(cp * 2.3 + 4.0) * 0.25;
          cl = smoothstep(0.48, 0.72, cl) * smoothstep(0.0, 0.12, d.y);
          float lit = 0.75 + 0.5 * smoothstep(0.5, 0.8, fbm(cp * 0.7 + uSunDir.xz * 0.2));
          vec3 cc = mix(uHor * 1.05, vec3(1.0, 0.97, 0.93) * 1.35 * lit, 0.75);
          c = mix(c, cc, cl * uCloud);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

export { tint };
