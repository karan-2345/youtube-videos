// scenes/web/runtime.js -- shared runtime for every web/three.js scene.
//
// A scene module (scenes/3d/<Id>.js) exports  async setup(ctx) -> { scene, camera, update(t), selfTest? }
// ctx = { THREE, renderer, data, overlay, W, H }. `data` is renders/cache/scenes/<Id>.json,
// written by scenes/3d/export.py (numbers from config/facts.py, timings from the TTS).
import * as THREE from 'three';

export const W = 1080, H = 1920;   // vertical Short

// ---------------------------------------------------------------- easing / tracks
export const ease = {
  linear: t => t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
};
export const clamp01 = x => Math.min(1, Math.max(0, x));
export const lerp = (a, b, u) => a + (b - a) * u;

/** 0 -> 1 between t0 and t1 with easing. */
export function ramp(t, t0, t1, fn = ease.inOut) { return fn(clamp01((t - t0) / (t1 - t0))); }

/** Piecewise keyframes [[time, value], ...]; eased between keys, held outside. log=true for zooms. */
export function track(t, keys, { fn = ease.inOut, log = false } = {}) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
    if (t <= t1) {
      const u = fn(clamp01((t - t0) / Math.max(t1 - t0, 1e-9)));
      return log ? Math.exp(lerp(Math.log(v0), Math.log(v1), u)) : lerp(v0, v1, u);
    }
  }
  return keys[keys.length - 1][1];
}

/** Integral of a piecewise-linear rate (keys [[t, rate], ...]) from 0 to t. Used for time-lapse. */
export function integrateRate(t, keys) {
  let acc = 0, prevT = 0, prevR = keys[0][1];
  for (const [kt, kr] of keys) {
    if (kt <= prevT) { prevR = kr; continue; }
    const end = Math.min(t, kt);
    if (end > prevT) {
      const rEnd = prevR + (kr - prevR) * (end - prevT) / (kt - prevT);
      acc += 0.5 * (prevR + rEnd) * (end - prevT);
    }
    if (t <= kt) return acc;
    prevT = kt; prevR = kr;
  }
  return acc + prevR * (t - prevT);
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- overlay (DOM labels)
export class Overlay {
  constructor() {
    this.root = document.getElementById('overlay');
    this.svg = document.getElementById('leaders');
  }
  el(html, cls = '', accent = null) {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    if (accent) d.style.setProperty('--accent', accent);
    // Every overlay element is positioned only by place(): take it out of the normal flow so
    // elements never stack under one another.
    d.style.position = 'absolute';
    d.style.left = '0';
    d.style.top = '0';
    d.style.opacity = 0;
    this.root.appendChild(d);
    return d;
  }
  /** Position an element; anchor = which point of the box sits at (x, y): 'l','r','t','b','c','tl','tr'... */
  place(d, x, y, { anchor = 'l', opacity = 1, dy = 0 } = {}) {
    const w = d.offsetWidth, h = d.offsetHeight;
    let ox = 0, oy = -h / 2;
    if (anchor.includes('r')) ox = -w;
    if (anchor === 'c' || anchor === 't' || anchor === 'b') ox = -w / 2;
    if (anchor.includes('t')) oy = 0;
    if (anchor.includes('b')) oy = -h;
    d.style.transform = `translate(${Math.round(x + ox)}px, ${Math.round(y + oy + dy)}px)`;
    d.style.opacity = opacity;
    return { x: x + ox, y: y + oy + dy, w, h };
  }
  line(color, width = 2) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', color);
    p.setAttribute('stroke-width', width);
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    this.svg.appendChild(p);
    return p;
  }
  dot(color, r = 5) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('r', r);
    c.setAttribute('fill', color);
    this.svg.appendChild(c);
    return c;
  }
}

/** World position -> pixel coordinates (+ whether it is in front of the camera). */
export function toScreen(v, camera) {
  camera.updateMatrixWorld();             // the camera may have moved this frame, before any render
  const p = v.clone().project(camera);
  return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, front: p.z < 1 };
}

// ---------------------------------------------------------------- post: supersampling, motion blur, film look
// cfg = { ss: render scale (1.5 = 2880x1620), samples: sub-frames per frame, shutter: fraction of a frame (0.5 =
// a 180-degree shutter), grain, vignette, exposure }. Everything is rendered linear (half float) and tone-mapped
// once at the end (ACES fit), so the blur averages light, not display values.
function makePost(renderer, cfg) {
  const ss = cfg.ss || 1.5;
  const w = Math.round(W * ss), h = Math.round(H * ss);
  const opts = { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: true, samples: cfg.msaa ?? 4 };   // stencil: section caps (Taj)
  const sub = new THREE.WebGLRenderTarget(w, h, opts);
  // depth of field (optional, per frame from look.dof = { focus, range, max }): the sharp sub-frame and its depth go
  // through a half-resolution disc gather (bokeh), then the accumulate pass mixes sharp and blurred by circle size
  sub.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type); sub.depthTexture.format = THREE.DepthStencilFormat;
  const dofRT = new THREE.WebGLRenderTarget(Math.round(w / 2), Math.round(h / 2), { type: THREE.HalfFloatType, depthBuffer: false });
  const dofU = { src: { value: sub.texture }, dep: { value: sub.depthTexture }, texel: { value: new THREE.Vector2(2 / w, 2 / h) },
    near: { value: 0.1 }, far: { value: 100 }, focus: { value: 1 }, range: { value: 1 }, maxR: { value: 12 }, aspect: { value: w / h }, uTurn: { value: 0 } };
  const DOF_GLSL = `
    uniform sampler2D dep; uniform float near, far, focus, range, maxR;
    float linZ(vec2 uv){ float d = texture2D(dep, uv).r; return near * far / (far - d * (far - near)); }
    float cocOf(float z){ return clamp(abs(z - focus) / (range * max(z, 1e-6) / max(focus, 1e-6)), 0., 1.) * maxR; }`;
  const dofMat = new THREE.ShaderMaterial({
    uniforms: dofU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D src; uniform vec2 texel; uniform float uTurn; ${DOF_GLSL}
      vec3 ok(vec3 c){ return any(isnan(c)) || any(isinf(c)) ? vec3(0.) : c; }      // one broken pixel must never spread
      varying vec2 vUv;
      void main(){
        float zc = linZ(vUv), cc = cocOf(zc);
        vec3 acc = ok(texture2D(src, vUv).rgb) * 0.05; float wsum = 0.05, fg = 0.;
        for (int i = 0; i < ${cfg.dofTaps ?? 44}; i++) {
          float r = sqrt((float(i) + 0.5) / ${cfg.dofTaps ?? 44}.) * maxR;
          float a = float(i) * 2.39996 + uTurn;                               // each sub-frame turns the pattern
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
          float zs = linZ(uv), cs = cocOf(zs);
          if (zs > zc) cs = min(cs, cc * 2.);
          float m = smoothstep(r - 1.5, r + 0.5, cs);
          if (zs < zc) fg = max(fg, m * cs);
          vec3 c = ok(texture2D(src, uv).rgb);
          float lum = dot(c, vec3(0.3, 0.6, 0.1));
          float bw = m * (1. + 2.5 * smoothstep(1.2, 4., lum));           // bright points bloom into discs
          acc += c * bw; wsum += bw;
        }
        gl_FragColor = vec4(acc / wsum, max(cc, fg));
      }`,
    depthTest: false, depthWrite: false,
  });
  // ambient occlusion (optional, per frame from look.ao = { radius: world units, strength, bias }): a half-resolution
  // spiral gather on the depth buffer, smoothed with a depth-aware 4 x 4 box; it darkens creases and contact edges
  const aoOpt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const aoRT = new THREE.WebGLRenderTarget(Math.round(w / 2), Math.round(h / 2), aoOpt), aoRT2 = new THREE.WebGLRenderTarget(Math.round(w / 2), Math.round(h / 2), aoOpt);
  const aoU = { dep: { value: sub.depthTexture }, near: dofU.near, far: dofU.far, proj: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(Math.round(w / 2), Math.round(h / 2)) },
    rad: { value: 0.3 }, str: { value: 1 }, bias: { value: 0.02 }, src: { value: aoRT.texture } };
  const AO_GLSL = `uniform sampler2D dep; uniform float near, far, rad, str, bias; uniform vec2 proj, res; varying vec2 vUv;
    float lz(vec2 uv){ float d = texture2D(dep, uv).r; return near * far / (far - d * (far - near)); }
    vec3 vp(vec2 uv){ float z = lz(uv); return vec3((uv * 2. - 1.) * proj * z, -z); }`;
  const aoMat = new THREE.ShaderMaterial({ uniforms: aoU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false, depthWrite: false,
    fragmentShader: `${AO_GLSL}
      void main(){
        vec3 P = vp(vUv); float z = -P.z; float zmax = sqrt(near * rad) * 420.; if (z > min(far * .5, zmax)) { gl_FragColor = vec4(1., z, 0., 1.); return; }
        vec2 e = 1. / res; vec3 l = vp(vUv - vec2(e.x, 0.)), r = vp(vUv + vec2(e.x, 0.)), b = vp(vUv - vec2(0., e.y)), u = vp(vUv + vec2(0., e.y));
        vec3 dx = abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P, dy = abs(b.z - P.z) < abs(u.z - P.z) ? P - b : u - P;
        vec3 N = normalize(cross(dx, dy)); vec2 ip = mod(floor(gl_FragCoord.xy), 4.); float rot = (ip.x + ip.y * 4.) * .3927 + ip.y * 1.7;
        float pr = min(rad / (z * proj.y) * .5, .09), a = 0.;                       // the radius on screen (fraction of the height)
        for (int i = 0; i < 14; i++) { float f = (float(i) + .5 + .4 * fract(rot * 3.1)) / 14.; float an = float(i) * 2.39996 + rot; vec2 o = vec2(cos(an) * res.y / res.x, sin(an)) * pr * f;
          vec3 v = vp(vUv + o) - P; float d2 = dot(v, v); a += max(0., dot(v, N) / sqrt(d2 + 1e-8) - bias) * smoothstep(rad * rad * 2.2, 0., d2); }
        gl_FragColor = vec4(clamp(1. - str * a / 14. * 2.6 * smoothstep(zmax, zmax * .4, z), 0., 1.), z, 0., 1.); }` });
  const aoBlur = new THREE.ShaderMaterial({ uniforms: aoU, vertexShader: aoMat.vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D src; uniform vec2 res; varying vec2 vUv;
      void main(){ vec2 e = 1. / res; vec4 c = texture2D(src, vUv); float s = 0., k = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 q = texture2D(src, vUv + (vec2(float(x), float(y)) - 1.5) * e); float g = step(abs(q.y - c.y), .03 * c.y + .01) + 1e-3; s += q.x * g; k += g; } gl_FragColor = vec4(s / k, c.y, 0., 1.); }` });
  const acc = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); return s; };
  const accMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: sub.texture }, wgt: { value: 1 }, blur: { value: dofRT.texture }, useDof: { value: 0 }, ao: { value: aoRT2.texture }, useAo: { value: 0 }, aoRes: { value: new THREE.Vector2(Math.round(w / 2), Math.round(h / 2)) },
      dep: dofU.dep, near: dofU.near, far: dofU.far, focus: dofU.focus, range: dofU.range, maxR: dofU.maxR },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    // alpha 1: AdditiveBlending is (SRC_ALPHA, ONE), so alpha = wgt would weight every sub-frame by wgt twice
    fragmentShader: `uniform sampler2D src, blur, ao; uniform float wgt, useDof, useAo; uniform vec2 aoRes; ${DOF_GLSL} varying vec2 vUv; vec3 ok(vec3 c){ return any(isnan(c)) || any(isinf(c)) ? vec3(0.) : c; }
      // upsample the occlusion with the depth, so it never bleeds over an edge
      float aoAt(vec2 uv){ float z = linZ(uv); vec2 p = uv * aoRes - .5, f = fract(p); p = (floor(p) + .5) / aoRes; vec2 e = 1. / aoRes; float s = 0., k = 0.;
        for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i % 2), float(i / 2)); vec2 q = texture2D(ao, p + o * e).xy; vec2 b = mix(1. - f, f, o); float g = b.x * b.y / (1e-3 + abs(q.y - z) / z) + 1e-5; s += q.x * g; k += g; } return s / k; }
      void main(){
        vec3 c = ok(texture2D(src, vUv).rgb); if (useAo > .5) { float a = aoAt(vUv); float l = max(c.r, max(c.g, c.b)); c *= mix(a, 1., smoothstep(1.2, 4., l)); }
        if (useDof > 0.5) { vec4 b = texture2D(blur, vUv); float cc = max(cocOf(linZ(vUv)), b.a); c = mix(c, b.rgb, smoothstep(0.4, 2.0, cc)); }
        gl_FragColor = vec4(c * wgt, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const outMat = new THREE.ShaderMaterial({
    uniforms: {
      src: { value: acc.texture }, texel: { value: new THREE.Vector2(1 / w, 1 / h) }, seed: { value: 0 },
      grain: { value: cfg.grain ?? 0.035 }, vignette: { value: cfg.vignette ?? 0.22 }, exposure: { value: cfg.exposure ?? 1.0 },
      fade: { value: 0 }, fadeColor: { value: new THREE.Color(cfg.bg ?? 0x0b110f) }, mono: { value: 0 }, sepia: { value: 0 }, umber: { value: 0 }, neutral: { value: cfg.tone === 'neutral' ? 1 : 0 }, contrast: { value: cfg.contrast ?? .22 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D src, bloomTex; uniform vec2 texel; uniform float seed, grain, vignette, exposure, fade, mono, sepia, umber, bloomAmt, neutral, contrast; uniform vec3 fadeColor;
      varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
      // Khronos PBR Neutral: keeps a material's own colour up to 0.76, and lets only what is brighter roll off towards white
      vec3 pbrNeutral(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o * .75; float p = max(c.r, max(c.g, c.b)); const float S = .70; if (p < S) return max(c, 0.);
        float d = 1. - S, np = 1. - d * d / (p + d - S); c *= np / p; return max(mix(c, vec3(np), 1. - 1. / (.15 * (p - np) + 1.)), 0.); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-0.055, step(0.0031308, c)); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main(){
        // 4-tap box downsample from the supersampled buffer (bilinear taps at +-0.5 texel)
        vec3 c = 0.25*(texture2D(src, vUv+texel*vec2(-.5,-.5)).rgb + texture2D(src, vUv+texel*vec2(.5,-.5)).rgb
                     + texture2D(src, vUv+texel*vec2(-.5,.5)).rgb + texture2D(src, vUv+texel*vec2(.5,.5)).rgb);
        c += texture2D(bloomTex, vUv).rgb * bloomAmt;
        c = neutral > .5 ? pbrNeutral(c * exposure) : aces(c * exposure);
        // umber: pulls yellow towards brown and ivory (warm light on pale stone otherwise turns mustard)
        { float yl = max(0., min(c.r, c.g) - c.b) * umber; c.b += .22 * yl; c.g -= .015 * yl; }
        float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(c, vec3(l), mono);
        // an archive-film grade (the long video's sepia): warm highlights, brown shadows, lifted blacks
        vec3 sep = vec3(l) * vec3(1.1, 0.97, 0.78) + vec3(0.025, 0.017, 0.008) * (1. - l); c = mix(c, sep, sepia);
        vec2 q = vUv - .5; c *= 1. - vignette * dot(q, q) * 2.2;
        c = toSRGB(c); if (neutral > .5) { vec3 k = clamp(c, 0., 1.); c = mix(c, k * k * (3. - 2. * k), contrast); }
        c += (hash(vUv * vec2(1080., 1920.)) - .5) * grain;
        c = mix(c, fadeColor, fade);
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  // bloom: a mip chain from the linear HDR image (soft-knee threshold, dual-filter down/up), added before the tone
  // map, so only what is really brighter than white glows (the fat, the specks, the breath).
  const LV = 6, levels = [];
  for (let i = 0, lw = w, lh = h; i < LV; i++) {
    lw = Math.max(1, Math.round(lw / 2)); lh = Math.max(1, Math.round(lh / 2));
    levels.push(new THREE.WebGLRenderTarget(lw, lh, { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const downMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: null }, texel: { value: new THREE.Vector2() }, thr: { value: 1.0 }, knee: { value: 0.5 }, pre: { value: 0 } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D src; uniform vec2 texel; uniform float thr, knee, pre; varying vec2 vUv;
      vec3 f(vec3 c){
        if (pre < .5) return c;
        float b = max(c.r, max(c.g, c.b));
        float s = clamp(b - thr + knee, 0., 2. * knee); s = s * s / (4. * knee + 1e-4);
        return c * max(s, b - thr) / max(b, 1e-4);
      }
      void main(){
        vec3 c = f(texture2D(src, vUv).rgb) * 4.;
        c += f(texture2D(src, vUv + texel * vec2(-1., -1.)).rgb) + f(texture2D(src, vUv + texel * vec2(1., -1.)).rgb);
        c += f(texture2D(src, vUv + texel * vec2(-1., 1.)).rgb) + f(texture2D(src, vUv + texel * vec2(1., 1.)).rgb);
        gl_FragColor = vec4(min(c / 8., vec3(64.)), 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const upMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: null }, texel: { value: new THREE.Vector2() }, wgt: { value: 1 } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D src; uniform vec2 texel; uniform float wgt; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(src, vUv + texel * vec2(-2., 0.)).rgb + texture2D(src, vUv + texel * vec2(2., 0.)).rgb
               + texture2D(src, vUv + texel * vec2(0., -2.)).rgb + texture2D(src, vUv + texel * vec2(0., 2.)).rgb;
        c += 2. * (texture2D(src, vUv + texel * vec2(-1., -1.)).rgb + texture2D(src, vUv + texel * vec2(1., -1.)).rgb
                 + texture2D(src, vUv + texel * vec2(-1., 1.)).rgb + texture2D(src, vUv + texel * vec2(1., 1.)).rgb);
        gl_FragColor = vec4(c / 12. * wgt, 1.);
      }`,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const downScene = quad(downMat), upScene = quad(upMat);
  function bloom(look) {
    downMat.uniforms.thr.value = look.bloomThreshold ?? (cfg.bloomThreshold ?? 1.0);
    let src = acc.texture, sw = w, sh = h;
    for (let i = 0; i < LV; i++) {
      downMat.uniforms.src.value = src; downMat.uniforms.texel.value.set(1 / sw, 1 / sh); downMat.uniforms.pre.value = i === 0 ? 1 : 0;
      renderer.setRenderTarget(levels[i]); renderer.render(downScene, quadCam);
      src = levels[i].texture; sw = levels[i].width; sh = levels[i].height;
    }
    for (let i = LV - 2; i >= 0; i--) {
      upMat.uniforms.src.value = levels[i + 1].texture;
      upMat.uniforms.texel.value.set(1 / levels[i + 1].width, 1 / levels[i + 1].height);
      upMat.uniforms.wgt.value = 1.0;
      renderer.setRenderTarget(levels[i]); renderer.render(upScene, quadCam);
    }
  }
  outMat.uniforms.bloomTex = { value: levels[0].texture };
  outMat.uniforms.bloomAmt = { value: 0 };
  const accScene = quad(accMat), outScene = quad(outMat), dofScene = quad(dofMat), aoScene = quad(aoMat), aoBlurScene = quad(aoBlur);
  return {
    samples: cfg.samples ?? 6, shutter: cfg.shutter ?? 0.5, jitter: cfg.jitter ?? false, shadowOnce: cfg.shadowOnce ?? false,
    accumulate(scene, camera, k, K, look = {}, w = 1, keep = false) {
      if (cfg.jitter) dofU.uTurn.value = k * 1.2566;
      renderer.autoClear = false;                      // the accumulation buffer must survive between passes
      renderer.setRenderTarget(sub);
      renderer.setClearColor(cfg.bg ?? 0x0b110f, 1);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
      look.lap?.('scene');
      const ao = look.ao; accMat.uniforms.useAo.value = ao ? 1 : 0;
      if (ao) {
        aoU.near.value = camera.near; aoU.far.value = camera.far; const th = Math.tan(camera.fov * Math.PI / 360); aoU.proj.value.set(th * camera.aspect, th);
        aoU.rad.value = ao.radius; aoU.str.value = ao.strength ?? 1; aoU.bias.value = ao.bias ?? 0.05;
        renderer.setRenderTarget(aoRT); renderer.render(aoScene, quadCam); renderer.setRenderTarget(aoRT2); renderer.render(aoBlurScene, quadCam);
      }
      const dof = look.dof;
      accMat.uniforms.useDof.value = dof && dof.max > 0.3 ? 1 : 0;
      if (accMat.uniforms.useDof.value) {
        dofU.near.value = camera.near; dofU.far.value = camera.far;
        dofU.focus.value = dof.focus; dofU.range.value = dof.range; dofU.maxR.value = dof.max;
        renderer.setRenderTarget(dofRT); renderer.render(dofScene, quadCam);
      }
      renderer.setRenderTarget(acc);
      if (k === 0 && !keep) { renderer.setClearColor(0x000000, 0); renderer.clear(); }
      accMat.uniforms.wgt.value = w / K;
      renderer.render(accScene, quadCam);
    },
    finish(t, look) {
      const u = outMat.uniforms;
      u.seed.value = (Math.round(t * 60) % 997) * 1.37;
      u.fade.value = look.fade ?? 0; u.mono.value = look.mono ?? 0; u.sepia.value = look.sepia ?? 0; u.umber.value = look.umber ?? 0;
      if (look.fadeColor) u.fadeColor.value.set(look.fadeColor);
      u.exposure.value = look.exposure ?? (cfg.exposure ?? 1.0);
      u.grain.value = look.grain ?? (cfg.grain ?? 0.035);
      u.bloomAmt.value = look.bloom ?? (cfg.bloom ?? 0);
      if (u.bloomAmt.value > 0) bloom(look);
      renderer.setRenderTarget(null);
      renderer.render(outScene, quadCam);
    },
  };
}

// ---------------------------------------------------------------- boot
export async function boot() {
  const data = await (await fetch(`/renders/cache/scene.json`, { cache: 'no-store' })).json();
  const id = new URLSearchParams(location.search).get("scene") || data.scene || "Fat";
  const renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('gl'), antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance',
  });
  // a lost GPU context (memory pressure with several capture workers) is counted, so the capture can re-render
  const canvas = document.getElementById('gl');
  window.ctxLost = 0; window.ctxRestored = 0;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); window.ctxLost++; });
  canvas.addEventListener('webglcontextrestored', () => { window.ctxRestored++; });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(new THREE.Color(data.palette.bg), 1);
  const mod = await import(`/scenes/3d/${id}.js`);
  const ctx = { THREE, renderer, data, overlay: new Overlay(), W, H };
  const sc = await mod.setup(ctx);
  await document.fonts.ready;
  window.sceneDuration = data.duration;
  // ?type=only: the overlay alone on a transparent page (tools/typelayer.py); ?type=none: the picture alone; without it, both (stills)
  const type = new URLSearchParams(location.search).get('type'); if (type === 'none') document.getElementById('overlay').style.display = 'none';
  if (type === 'only') { document.getElementById('gl').style.display = 'none'; document.documentElement.style.background = document.body.style.background = 'transparent'; }
  const post = sc.post && type !== 'only' ? makePost(renderer, sc.post) : null;
  // window.PROF = [] before setTime: the time each stage takes, in ms (waits for the GPU after every stage)
  const gl0 = renderer.getContext(), px0 = new Uint8Array(4); let tp = 0;
  const lap = (name) => { if (!window.PROF) return; renderer.setRenderTarget(null); gl0.readPixels(0, 0, 1, 1, gl0.RGBA, gl0.UNSIGNED_BYTE, px0); const n = performance.now(); if (name) window.PROF.push([name, Math.round(n - tp)]); tp = n; };
  window.setTime = async (t) => {
    if (type === 'only') { await sc.update(t, { frameT: t, typeOnly: true }); return true; }
    if (!post) {
      await sc.update(t);            // a scene may return a promise (e.g. archive film frames decoding)
      renderer.render(sc.scene, sc.camera);
      return true;
    }
    // motion blur: average K sub-frames spread over the shutter interval, rendered supersampled in linear HDR;
    // then one exact update at t (so DOM overlays sit at t) and the film pass (tone map, grain, vignette)
    const K = sc.blurSamples ? sc.blurSamples(t) : post.samples; lap();
    for (let k = 0; k < K; k++) {
      const tk = K > 1 ? t + ((k + 0.5) / K - 0.5) * post.shutter / data.fps : t;
      await sc.update(tk, { sub: true, frameT: t });   // frameT: shot cuts follow the frame, not the sub-frame
      lap('update'); const lk = sc.look ? sc.look(tk) : {};
      // a cross-dissolve between two cameras (two sets): look.mix = { m, dof }; sc.select(0|1) shows each set alone
      const m = lk.mix ? lk.mix.m : 0;
      if (m > 0.002 && sc.camera2) {
        if (m < 0.998) { sc.select?.(0); post.accumulate(sc.scene, sc.camera, k, K, lk, 1 - m); }
        sc.select?.(1);
        post.accumulate(sc.scene, sc.camera2, k, K, { dof: lk.mix.dof }, m, m < 0.998);
        sc.select?.(-1);
      } else {
        // post.jitter: every sub-frame also looks through its own fraction of a pixel, so the blur samples smooth edges as
        // well, and a lower ss does (3 samples at ss 1.25 beat ss 2 without it, at 40 % of the pixels)
        if (post.shadowOnce) { renderer.shadowMap.autoUpdate = false; if (k === 0) renderer.shadowMap.needsUpdate = true; }   // one set of shadow maps a frame
        const jit = post.jitter && K > 1; if (jit) sc.camera.setViewOffset(1080, 1920, (k + 0.5) / K - 0.5, ((k * 0.618034 + 0.31) % 1) - 0.5, 1080, 1920);
        post.accumulate(sc.scene, sc.camera, k, K, window.PROF ? { ...lk, lap } : lk);
        if (jit) sc.camera.clearViewOffset();
      }
      lap('draw');
    }
    await sc.update(t, { sub: false, frameT: t }); lap('update');
    post.finish(t, sc.look ? sc.look(t) : {}); lap('finish');
    return true;
  };
  await window.setTime(0);           // warm-up: the first render compiles shaders and builds the environment map,
  await window.setTime(0);           // which left frame 0 darker than frame 1 (S04, 2026-10-17)
  window.shaderErrors = () => renderer.info.programs.filter((p) => p.diagnostics && !p.diagnostics.runnable).map((p) => p.name + ': ' + (p.diagnostics.fragmentShader?.log || p.diagnostics.vertexShader?.log || p.diagnostics.programLog || '').slice(0, 400));   // every scene has it; `stills` prints it
  window.selfTest = () => (sc.selfTest ? sc.selfTest() : null);
  window.glInfo = renderer.getContext().getParameter(renderer.getContext().RENDERER);
  window.ready = true;
}
