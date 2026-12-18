// scenes/3d/lib/materials.js -- procedural surfaces shared by the sets: wood, plaster, clay, leather, parchment,
// brick, rough stone, iron, molten metal, and canvas-drawn textures (handwriting).
import * as THREE from 'three';
import { patch, mulberry } from '/scenes/3d/lib/common.js';

const LOC = { vHead: 'varying vec3 vLoc; varying vec3 vWN;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;', '#include <beginnormal_vertex>': '#include <beginnormal_vertex>\n vWN = objectNormal;' } };

/** Wood: rings along x (planks), walnut by default. */
export function wood({ dark = 0x2A170C, light = 0x6B4226, scale = 1, varnish = 0.35, worn = 0.4 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, clearcoat: varnish, clearcoatRoughness: 0.35 });
  const U = { uDark: { value: new THREE.Color(dark) }, uLight: { value: new THREE.Color(light) }, uS: { value: scale }, uWorn: { value: worn } };
  patch(m, { uniforms: U, ...LOC,
    fHead: 'varying vec3 vLoc; varying vec3 vWN; uniform vec3 uDark, uLight; uniform float uS, uWorn; float gW;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 p = vLoc * uS;
        float plank = floor(p.z * 6.5);
        vec2 q = vec2(p.x * 0.3 + plank * 7.1, p.y * 30. + p.z * 22.);
        float ring = fbm(vec2(q.x * 0.9, q.y * 0.08) + plank * 3.3) * 5. + q.y * 0.45 + fbm(q * vec2(1.2, 0.03)) * 2.;
        float r = fract(ring);
        float grain = smoothstep(0.0, 0.35, r) * smoothstep(1.0, 0.6, r);
        float fine = vnoise(vec2(p.x * 3., p.z * 900.)) * 0.5 + vnoise(vec2(p.x * 1.5, p.z * 330.)) * 0.5;
        vec3 c = mix(uDark, uLight, grain * 0.75 + fine * 0.25);
        float seam = smoothstep(0.012, 0.0, abs(fract(p.z * 6.5) - 0.0)) + smoothstep(0.988, 1.0, fract(p.z * 6.5));
        c *= 1. - 0.6 * seam;
        float wear = smoothstep(0.55, 0.8, fbm(p.xz * 3.1 + 5.)) * uWorn;
        c = mix(c, c * 1.35 + 0.02, wear);
        gW = wear + 0.4 * fine;
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + 0.25 * gW, 0., 1.);',
    } });
  return m;
}

/** Plaster / lime wash wall. */
export function plaster({ color = 0x6E6152, stain = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
  patch(m, { ...LOC, fHead: 'varying vec3 vLoc; varying vec3 vWN;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vLoc.xy * 3.;
      float n = fbm(p * 2.) * 0.6 + fbm(p * 9.) * 0.4;
      float st = smoothstep(0.45, 0.75, fbm(vec2(p.x * 1.5, p.y * 0.4) + 3.)) * ${stain.toFixed(2)};
      diffuseColor.rgb *= (0.78 + 0.35 * n) * (1. - 0.35 * st);` } });
  return m;
}

/** Fired clay (crucibles, furnace walls): rough, cracked, with soot. uHot glows the clay. */
export function clay({ color = 0x9A5B36, soot = 0.5 } = {}) {
  const U = { uHot: { value: 0 }, uSoot: { value: soot }, uDis: { value: -1 }, uCutZ: { value: 9 } };
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  patch(m, { uniforms: U, ...LOC, fHead: 'varying vec3 vLoc; varying vec3 vWN; uniform float uHot, uSoot, uDis, uCutZ; float gCr, gDn;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        gDn = vnoise3(vLoc * 45.) * 0.7 + vnoise3(vLoc * 140.) * 0.3;
        if (gDn < uDis || vLoc.z > uCutZ) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        vec3 p = vLoc * 30.;
        float n = vnoise3(p) * 0.5 + vnoise3(p * 2.7) * 0.3 + vnoise3(p * 7.) * 0.2;
        float cr = abs(vnoise3(p * 0.9 + 4.) - 0.5); gCr = smoothstep(0.012, 0.0, cr) * smoothstep(0.35, 0.65, vnoise3(p * 0.45 + 17.));
        float so = smoothstep(0.3, 0.8, vnoise3(p * 0.4 + 9.)) * uSoot;
        diffuseColor.rgb *= (0.75 + 0.45 * n) * (1. - 0.35 * gCr);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.04, 0.035), so * 0.8);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(2.4, 0.55, 0.08) * uHot * (0.35 + 0.65 * vnoise3(vLoc * 40.)) + vec3(3., 0.9, 0.15) * uHot * gCr;
        totalEmissiveRadiance += vec3(6., 2.4, 0.5) * smoothstep(0.05, 0., gDn - uDis) * step(-0.5, uDis);`,
    } });
  return { mat: m, U };
}

/** Leather (book covers). */
export function leather(color = 0x4A2214) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  patch(m, { ...LOC, fHead: 'varying vec3 vLoc; varying vec3 vWN;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = vnoise3(vLoc * 400.) * 0.5 + vnoise3(vLoc * 90.) * 0.5;
      float wear = smoothstep(0.55, 0.85, vnoise3(vLoc * 25. + 2.));
      diffuseColor.rgb *= (0.8 + 0.3 * n) * (1. + 0.5 * wear);` } });
  return m;
}

/** Brick wall (the smithy): running bond, mortar, soot. */
export function brick({ color = 0x7A3E26, grime = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  patch(m, { ...LOC, fHead: 'varying vec3 vLoc; varying vec3 vWN; float gM;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vLoc.xy * vec2(4.2, 12.);
        float row = floor(p.y); p.x += mod(row, 2.) * 0.5;
        vec2 f = fract(p), id = floor(p);
        float sp = vnoise(vLoc.xy * 60.) * 0.6 + vnoise(vLoc.xy * 190.) * 0.4;
        float e = min(min(f.x, 1. - f.x) * 0.36, min(f.y, 1. - f.y)) + (vnoise(vLoc.xy * 95.) - 0.5) * 0.035;
        float mo = 1. - smoothstep(0.025, 0.06, e);
        gM = mo;
        float b = h21(id);
        vec3 c = diffuseColor.rgb * (0.55 + 0.6 * b) * (0.72 + 0.5 * sp);
        c = mix(c, c * vec3(0.62, 0.5, 0.55), step(0.78, h21(id + 7.)));          // a few dark, over-fired bricks
        c = mix(c, vec3(0.13, 0.12, 0.11) * (0.8 + 0.4 * sp), mo);
        float gr = smoothstep(0.25, 0.85, fbm(vLoc.xy * 1.3 + 3.)) * ${grime.toFixed(2)};
        c *= 1. - 0.55 * gr;
        float soot = smoothstep(0.2, 1.4, vLoc.y + 0.6 * fbm(vLoc.xy * 2.));
        diffuseColor.rgb = c * (1. - 0.7 * soot);`,
    } });
  return m;
}

/** Rough stone / dirt ground. */
export function ground({ color = 0x3A2E24, scale = 4 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.97 });
  patch(m, { ...LOC, fHead: 'varying vec3 vLoc; varying vec3 vWN;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vLoc.xz * ${scale.toFixed(1)};
      float n = fbm(p) * 0.5 + fbm(p * 5.) * 0.3 + vnoise(p * 40.) * 0.2;
      float ash = smoothstep(0.55, 0.8, fbm(p * 0.7 + 7.));
      diffuseColor.rgb *= 0.6 + 0.7 * n;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.3, 0.28), ash * 0.5);` } });
  return m;
}

/** Hot iron / forging stock: dark scale when cool, blackbody glow by uHeat. */
export function hotIron() {
  const U = { uHeat: { value: 0 }, uT: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0x2B2A28, roughness: 0.7, metalness: 0.6 });
  patch(m, { uniforms: U, ...LOC, fHead: `varying vec3 vLoc; varying vec3 vWN; uniform float uHeat, uT;
      vec3 heatC(float k){ vec3 c = mix(vec3(0.6, 0.02, 0.0), vec3(1.6, 0.35, 0.03), smoothstep(0.0, 0.45, k)); c = mix(c, vec3(3.2, 1.6, 0.45), smoothstep(0.45, 0.85, k)); return mix(c, vec3(5., 4., 2.6), smoothstep(0.85, 1., k)) * smoothstep(0., 0.12, k); }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float sc = vnoise3(vLoc * 260.) * 0.6 + vnoise3(vLoc * 60.) * 0.4;
        diffuseColor.rgb *= 0.6 + 0.6 * sc;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float sc2 = smoothstep(0.35, 0.7, vnoise3(vLoc * 150. + 3.));
        totalEmissiveRadiance += heatC(uHeat * (0.75 + 0.25 * vnoise3(vLoc * 80.)) * (1. - 0.4 * sc2));`,
    } });
  return { mat: m, U };
}

/** Molten metal: bright, wobbling, glowing. */
export function molten() {
  const U = { uT: { value: 0 }, uHeat: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 1 });
  patch(m, { uniforms: U, ...LOC, fHead: 'varying vec3 vLoc; varying vec3 vWN; uniform float uT, uHeat;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float n = fbm(vLoc.xz * 90. + vec2(uT * 0.7, -uT * 0.5)) ;
      float skin = smoothstep(0.55, 0.75, n) * 0.35;
      totalEmissiveRadiance += mix(vec3(5.5, 3.2, 1.1), vec3(2.6, 0.7, 0.08), skin + 0.5) * uHeat * (0.8 + 0.3 * n);` } });
  return { mat: m, U };
}

/** A canvas texture with handwriting (cursive-looking strokes) and an optional title and sketch. */
export function handwriting({ w = 1024, h = 1400, title = '', seed = 3, sketch = null, ink = '#3B2412', paper = '#E8D9B5', lines = 22 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const R = mulberry(seed);
  // paper: base, fibres, foxing
  g.fillStyle = paper; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${90 + R() * 60},${60 + R() * 40},${20 + R() * 20},${R() * 0.05})`; const s = R() * 26; g.fillRect(R() * w, R() * h, s, s * (0.2 + R())); }
  for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h, r = 6 + R() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(140,90,30,0.18)'); gr.addColorStop(1, 'rgba(140,90,30,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const vg = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(90,55,20,0.35)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round'; g.lineJoin = 'round';
  let y0 = 110;
  if (title) { g.font = `italic ${Math.round(w * 0.062)}px Georgia, 'DejaVu Serif', serif`; g.fillText(title, w * 0.09, y0); y0 += 80; }
  const lh = (h - y0 - 80) / lines;
  for (let L = 0; L < lines; L++) {
    const y = y0 + L * lh;
    if (sketch && y > sketch.y0 * h && y < sketch.y1 * h) continue;
    let x = w * 0.08 + (L === 0 ? 0 : R() * 20);
    const xe = w * (0.86 + R() * 0.06) - (L % 7 === 6 ? w * 0.4 : 0);
    while (x < xe) {
      const wl = 30 + R() * 90;
      g.lineWidth = 2.2 + R() * 1.2;
      g.beginPath();
      const n = Math.floor(wl / 7);
      for (let k = 0; k <= n; k++) {
        const xx = x + k * wl / n, yy = y + Math.sin(k * 2.2 + R() * 1.5) * (6 + R() * 6) - (R() < 0.12 ? 14 : 0);
        if (k === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
      }
      g.stroke();
      x += wl + 14 + R() * 10;
    }
  }
  if (sketch) sketch.draw(g, w, h, R);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
