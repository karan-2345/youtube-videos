// scenes/3d/lib/sail.js -- the light sail: a 4.1 m disc of thin film billowing forward like a parachute, with hexagonal
// panels, a concentric metagrating that splits the beam into rainbows, thin-film iridescence, a stiff rim and the
// StarChip at the centre. The film ripples (CPU-displaced, periodic over the video) and glows with the light that
// leaks through it.
//   buildSail(opts) -> { group, R, heightAt(r), set({t, ripple, beamCol, beamI, glow, mirror, kick}) }
import * as THREE from 'three';
import { NOISE, patch } from './common.js';
import { SPECTRUM } from './sky.js';

export function buildSail({ R = 2.05, sag = 0.17, rings = 44, segs = 168, D = 60 } = {}) {
  const group = new THREE.Group();
  const heightAt = (r) => sag * (1 - (r / R) * (r / R));
  // ---------------------------------------------------------------- membrane geometry (polar grid + centre fan)
  const nV = 1 + rings * segs;
  const pos = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), base = new Float32Array(nV * 3);
  const rr = new Float32Array(nV), ph = new Float32Array(nV);
  let k = 0;
  base.set([0, heightAt(0), 0], 0); uv.set([0, 0], 0); k = 1;
  for (let i = 1; i <= rings; i++) {
    const r = R * Math.pow(i / rings, 0.92);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      base.set([r * Math.cos(a), heightAt(r), r * Math.sin(a)], k * 3);
      uv.set([r / R, j / segs], k * 2); rr[k] = r; ph[k] = a; k++;
    }
  }
  const idx = [];
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = 1 + (i - 1) * segs + j, b = 1 + (i - 1) * segs + ((j + 1) % segs);
      const c = 1 + i * segs + j, d = 1 + i * segs + ((j + 1) % segs);
      idx.push(a, b, d, a, d, c);
    }
  }
  pos.set(base);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const U = {
    uBeamDir: { value: new THREE.Vector3(0, -1, 0) }, uBeamCol: { value: new THREE.Color(0.5, 0.55, 1) }, uBeamI: { value: 1 },
    uGlow: { value: 1 }, uMirror: { value: 0 }, uR: { value: R }, uScat: { value: 0.3 },
  };
  const mat = patch(new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D9DCE4'), metalness: 0.92, roughness: 0.09, side: THREE.DoubleSide,
    iridescence: 1.0, iridescenceIOR: 1.75, iridescenceThicknessRange: [160, 560], clearcoat: 0.5, clearcoatRoughness: 0.08,
    envMapIntensity: 1.6, specularIntensity: 1.0,
  }), {
    uniforms: U,
    vHead: 'varying vec3 vLoc; varying vec3 vWN; varying vec3 vRd;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvLoc = position; vWN = normalize(mat3(modelMatrix) * normal); vRd = mat3(modelMatrix) * vec3(position.x, 0.0, position.z);' },
    fHead: `uniform vec3 uBeamDir, uBeamCol; uniform float uBeamI, uGlow, uMirror, uR, uScat; varying vec3 vLoc; varying vec3 vWN; varying vec3 vRd;
      ${SPECTRUM}
      // hexagonal panels: distance to the nearest panel edge, and the panel id
      vec3 hexCell(vec2 p){
        vec2 s = vec2(1.0, 1.7320508);
        vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
        vec2 g = dot(a, a) < dot(b, b) ? a : b;
        vec2 id = p - g;
        vec2 q = abs(g);
        float edge = 0.5 - max(dot(q, normalize(vec2(1.0, 1.7320508))), q.x);
        return vec3(edge, h21(floor(id * 7.3)), h21(floor(id * 3.1 + 5.0)));
      }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float rN = length(vLoc.xz) / uR;
        vec3 hx = hexCell(vLoc.xz * 3.4);
        float seam = 1.0 - smoothstep(0.0, 0.035, hx.x);
        float spoke = 0.0;
        { float a = atan(vLoc.z, vLoc.x); float sp = abs(fract(a / 6.2831853 * 6.0 + 0.5) - 0.5) * 6.2831853 * length(vLoc.xz);
          spoke = (1.0 - smoothstep(0.012, 0.03, sp)) * smoothstep(0.12, 0.3, rN); }
        float panelTone = 0.9 + 0.14 * (hx.y - 0.5);
        diffuseColor.rgb *= mix(panelTone * (1.0 - 0.45 * seam - 0.25 * spoke), 1.0, uMirror);
        float rimBand = smoothstep(0.955, 0.985, rN);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.5, 0.45), rimBand * 0.7 * (1.0 - uMirror));`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * (0.75 + 0.6 * hx.z) + seam * 0.25, 0.035, uMirror);`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, uMirror);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        {
          vec3 V = normalize(cameraPosition - vWorldPositionS);
          vec3 Nw = normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 L = normalize(uBeamDir);                   // toward the light source (below)
          float lit = max(dot(Nw, L), 0.0);              // the face the beam falls on
          float back = max(dot(-Nw, L), 0.0);            // the far face: light leaking through the film
          float spot = exp(-rN * rN * 1.6);
          // concentric metagrating: first-order rainbow of the beam light
          vec3 Rd = normalize(vRd + 1e-5);
          float g = abs(dot(L + V, Rd));
          float wl = 380.0 + 520.0 * g;
          float band = smoothstep(380.0, 430.0, wl) * smoothstep(760.0, 680.0, wl);
          vec3 rainbow = wl2rgb(wl) * band * 0.12 * (0.7 + 0.3 * sin(rN * 90.0)) * lit * lit;
          totalEmissiveRadiance += rainbow * uBeamI * (1.0 - uMirror) * (1.0 - seam * 0.6);
          // the film glows where the beam falls on it, and a little through it
          float panel = (1.0 - 0.55 * seam - 0.3 * spoke) * (0.8 + 0.4 * hx.y);
          totalEmissiveRadiance += uBeamCol * uBeamI * uGlow * (lit * (0.035 + 0.15 * spot) * panel * (1.0 - 0.7 * uMirror) + back * (0.01 + 0.1 * spot * spot) * (1.0 - 0.8 * uMirror));
          // scattered light (the haze of an imperfect mirror) makes the lit face shine softly in every direction
          totalEmissiveRadiance += uBeamCol * uBeamI * uScat * lit * (0.25 + 0.75 * spot) * 0.28 * (1.0 - uMirror) * panel;
          // a mirror shows the glowing beam column reflected in it: follow the reflected view ray down and see how close
          // it passes to the beam's axis (the y axis below the sail)
          { vec3 Rr = reflect(-V, Nw);
            if (Rr.y < 0.0 && lit > 0.0) {
              vec2 p = vWorldPositionS.xz, d2 = Rr.xz; float dd = dot(d2, d2);
              float s = dd > 1e-6 ? max(0.0, -dot(p, d2) / dd) : 0.0;
              float dist = length(p + d2 * s);
              float colm = exp(-dist * dist * 0.75) * min(2.5, 0.45 / max(sqrt(dd), 0.18));
              totalEmissiveRadiance += uBeamCol * uBeamI * colm * 0.5 * uMirror;
            } }
          // rim catches the light
          totalEmissiveRadiance += uBeamCol * uBeamI * rimBand * 0.5 * (0.5 + lit);
        }`,
    },
  });
  // vWorldPositionS: physical materials only define vWorldPosition with transmission; carry our own
  const ob = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    ob(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldPositionS;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPositionS = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldPositionS;');
  };
  const film = new THREE.Mesh(geo, mat);
  film.castShadow = false; film.receiveShadow = false;
  group.add(film);

  // ---------------------------------------------------------------- rim, chip
  const rimMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#B9BDC6'), metalness: 1, roughness: 0.22, clearcoat: 0.6, envMapIntensity: 1.5,
    emissive: new THREE.Color(0, 0, 0) });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.014, 10, 220), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = heightAt(R);
  group.add(rim);
  const chip = new THREE.Group();
  {
    const cu = { uT: { value: 0 } };
    const wafer = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.008, 0.15), patch(new THREE.MeshPhysicalMaterial({
      color: '#262A33', metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.6, iridescenceIOR: 1.4, envMapIntensity: 1.8,
    }), {
      uniforms: cu, vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvL = position;' },
      fHead: 'uniform float uT; varying vec3 vL;',
      frag: {
        '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
          { vec2 p = vL.xz * 120.0; vec2 c = floor(p); vec2 f = fract(p);
            float tr = step(0.82, h21(c)) * (1.0 - smoothstep(0.1, 0.2, abs(f.y - 0.5))) + step(0.85, h21(c + 3.0)) * (1.0 - smoothstep(0.1, 0.2, abs(f.x - 0.5)));
            float top = step(0.0035, vL.y);
            float blink = 0.5 + 0.5 * sin(uT * 2.9715 + h21(c) * 30.0);
            totalEmissiveRadiance += vec3(1.0, 0.72, 0.3) * tr * top * 0.25 + vec3(0.3, 0.9, 1.0) * step(0.995, h21(c + 9.0)) * top * blink * 2.0; }`,
      },
    }));
    chip.add(wafer);
    const gold = new THREE.MeshPhysicalMaterial({ color: '#E8B44C', metalness: 1, roughness: 0.25, envMapIntensity: 1.6 });
    for (let s = 0; s < 4; s++) {           // four tiny photon thrusters on the corners
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.012, 12), gold);
      th.position.set((s & 1 ? 1 : -1) * 0.062, 0.009, (s & 2 ? 1 : -1) * 0.062); chip.add(th);
    }
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.014, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({
      color: '#0A1020', metalness: 0, roughness: 0.02, transmission: 0, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, envMapIntensity: 2.5 }));
    lens.position.set(0.02, 0.004, -0.02); chip.add(lens);
    chip.position.y = heightAt(0) + 0.006;
    chip.userData.u = cu;
  }
  group.add(chip);

  // ---------------------------------------------------------------- ripples (periodic over the video length D)
  const W = [[2, 0, 0.010, 0.0], [3, 2, 0.007, 1.3], [5, 3, 0.004, 2.1], [7, 1, 0.003, 0.7], [11, 4, 0.0018, 4.0]];
  const p = geo.attributes.position;
  function ripple(t, amp, kick) {
    for (let v = 0; v < nV; v++) {
      const r = rr[v] / R, a = ph[v];
      let dy = 0;
      for (const [n, m, A, f] of W) {
        const w = (2 * Math.PI * n * 3) / D;
        dy += A * Math.sin(w * t + f + m * a + r * (2.5 + n * 0.6)) * r * (1 - Math.pow(r, 6));
      }
      // a kick: a ring wave running out from the centre
      if (kick > 0) dy += kick * 0.05 * Math.sin(r * 14 - kick * 9) * Math.exp(-r * 1.2) * (1 - r * 0.3);
      p.array[v * 3 + 1] = base[v * 3 + 1] + dy * amp;
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return {
    group, film, rim, chip, R, heightAt, mat, U,
    set({ t = 0, ripple: amp = 1, beamCol, beamI, glow, mirror, scat, kick = 0 }) {
      ripple(t, amp, kick);
      if (beamCol) U.uBeamCol.value.copy(beamCol);
      if (beamI !== undefined) U.uBeamI.value = beamI;
      if (glow !== undefined) U.uGlow.value = glow;
      if (mirror !== undefined) U.uMirror.value = mirror;
      if (scat !== undefined) U.uScat.value = scat;
      chip.userData.u.uT.value = (t * 33 / D) * 2 * Math.PI / 2.9715;
      rimMat.emissive.copy(U.uBeamCol.value).multiplyScalar(0.15 * U.uBeamI.value);
    },
  };
}
