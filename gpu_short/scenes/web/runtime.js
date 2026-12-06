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
  const opts = { type: THREE.HalfFloatType, depthBuffer: true, samples: cfg.msaa ?? 4 };
  const sub = new THREE.WebGLRenderTarget(w, h, opts);
  if (cfg.dof) { sub.depthTexture = new THREE.DepthTexture(w, h); sub.depthTexture.type = THREE.UnsignedIntType; }
  const acc = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); return s; };
  const accMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: sub.texture }, wgt: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    // alpha 1: AdditiveBlending is (SRC_ALPHA, ONE), so alpha = wgt would weight every sub-frame by wgt twice
    fragmentShader: 'uniform sampler2D src; uniform float wgt; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(src, vUv).rgb * wgt, 1.0); }',
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const outMat = new THREE.ShaderMaterial({
    uniforms: {
      src: { value: acc.texture }, texel: { value: new THREE.Vector2(1 / w, 1 / h) }, seed: { value: 0 },
      grain: { value: cfg.grain ?? 0.035 }, vignette: { value: cfg.vignette ?? 0.22 }, exposure: { value: cfg.exposure ?? 1.0 },
      fade: { value: 0 }, fadeColor: { value: new THREE.Color(cfg.bg ?? 0x0b110f) }, mono: { value: 0 },
      bloomNear: { value: null }, bloomFar: { value: null }, bloomK: { value: 0 },
      sat: { value: cfg.grade?.sat ?? 1.0 }, contrast: { value: cfg.grade?.contrast ?? 1.0 }, ca: { value: cfg.grade?.ca ?? 0.0 },
      toneLo: { value: new THREE.Color(cfg.grade?.shadows ?? '#000000') }, toneHi: { value: new THREE.Color(cfg.grade?.highlights ?? '#000000') },
      toneK: { value: cfg.grade?.split ?? 0.0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D src; uniform vec2 texel; uniform float seed, grain, vignette, exposure, fade, mono; uniform vec3 fadeColor;
      uniform sampler2D bloomNear, bloomFar; uniform float bloomK;
      uniform float sat, contrast, ca, toneK; uniform vec3 toneLo, toneHi;
      varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-0.055, step(0.0031308, c)); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main(){
        // 4-tap box downsample from the supersampled buffer (bilinear taps at +-0.5 texel)
        vec3 c = 0.25*(texture2D(src, vUv+texel*vec2(-.5,-.5)).rgb + texture2D(src, vUv+texel*vec2(.5,-.5)).rgb
                     + texture2D(src, vUv+texel*vec2(-.5,.5)).rgb + texture2D(src, vUv+texel*vec2(.5,.5)).rgb);
        if (ca > 0.0) {                                   // lens fringe, strongest at the edges
          vec2 dq = (vUv - 0.5) * ca * dot(vUv - 0.5, vUv - 0.5);
          c.r = mix(c.r, texture2D(src, vUv + dq).r, 0.85);
          c.b = mix(c.b, texture2D(src, vUv - dq).b, 0.85);
        }
        if (bloomK > 0.0) c += bloomK * (0.6 * texture2D(bloomNear, vUv).rgb + 0.9 * texture2D(bloomFar, vUv).rgb);
        c = aces(c * exposure);
        // grade: saturation, an S-curve, and a split tone (cool shadows, warm highlights)
        float lg = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(lg), c, sat);
        c = clamp((c - 0.5) * contrast + 0.5 + 0.06 * (contrast - 1.0) * sin(6.2832 * c), 0.0, 1.0);
        c += toneK * (toneLo * (1.0 - smoothstep(0.0, 0.45, lg)) + toneHi * smoothstep(0.55, 1.0, lg));
        float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(c, vec3(l), mono);
        vec2 q = vUv - .5; c *= 1. - vignette * dot(q, q) * 2.2;
        c = toSRGB(c);
        c += (hash(vUv * vec2(1080., 1920.)) - .5) * grain;
        c = mix(c, fadeColor, fade);
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const accScene = quad(accMat), outScene = quad(outMat);
  // depth of field (cfg.dof): a 48-tap gather blur sized by each pixel's circle of confusion. A sample may spread onto
  // this pixel only if its own blur reaches it, and a sample behind this pixel is clamped to this pixel's blur, so a
  // sharp subject never gets a halo from the blurred background.
  let dof = null;
  if (cfg.dof) {
    const dofRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    const dofMat = new THREE.ShaderMaterial({
      uniforms: { src: { value: acc.texture }, depth: { value: sub.depthTexture }, texel: { value: new THREE.Vector2(1 / w, 1 / h) },
        near: { value: 0.1 }, far: { value: 100 }, focus: { value: 5 }, aperture: { value: 0 }, maxR: { value: 18 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D src, depth; uniform vec2 texel; uniform float near, far, focus, aperture, maxR; varying vec2 vUv;
        float linZ(vec2 uv){ float d = texture2D(depth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - d * (far - near)); }
        float cocOf(float z){ return clamp(aperture * abs(z - focus) / max(z, 1e-3), 0.0, 1.0) * maxR; }
        void main(){
          float zc = linZ(vUv), cc = cocOf(zc);
          vec3 sum = texture2D(src, vUv).rgb; float wsum = 1.0;
          for (int i = 1; i < 48; i++) {
            float fi = float(i);
            float r = sqrt(fi / 48.0) * maxR, a = fi * 2.39996;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
            float zs = linZ(uv), cs = cocOf(zs);
            if (zs > zc) cs = min(cs, cc);                  // background can't bleed over a nearer pixel
            float wgt = smoothstep(r - 1.5, r + 0.5, cs);
            sum += texture2D(src, uv).rgb * wgt; wsum += wgt;
          }
          gl_FragColor = vec4(sum / wsum, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });
    const dofScene = quad(dofMat);
    dof = {
      rt: dofRT, mat: dofMat,
      run(camera, look) {
        const u = dofMat.uniforms;
        u.near.value = camera.near; u.far.value = camera.far;
        u.focus.value = look.focus ?? 5; u.aperture.value = look.aperture ?? 0; u.maxR.value = (look.maxBlur ?? 18) * (w / W);
        if (u.aperture.value <= 0) return false;
        renderer.setRenderTarget(dofRT); renderer.clear(); renderer.render(dofScene, quadCam);
        return true;
      },
    };
  }
  // bloom (cfg.bloom > 0): a soft threshold of the linear HDR image, blurred at 1/4 and 1/8 size, added back before
  // tone mapping. Cheap enough for software WebGL: the blurs run on 270 x 480 and 135 x 240 pixels.
  const bloomK = cfg.bloom ?? 0;
  let bloom = null;
  if (bloomK > 0) {
    const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const q = [new THREE.WebGLRenderTarget(W / 4, H / 4, rtOpts), new THREE.WebGLRenderTarget(W / 4, H / 4, rtOpts)];
    const e = [new THREE.WebGLRenderTarget(W / 8, H / 8, rtOpts), new THREE.WebGLRenderTarget(W / 8, H / 8, rtOpts)];
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
    const brightMat = new THREE.ShaderMaterial({
      uniforms: { src: { value: acc.texture }, texel: { value: new THREE.Vector2(1 / w, 1 / h) }, thr: { value: cfg.bloomThreshold ?? 0.9 } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D src; uniform vec2 texel; uniform float thr; varying vec2 vUv;
        void main(){
          vec3 c = vec3(0.0);
          for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++)
            c += texture2D(src, vUv + texel * vec2(float(i) - 1.5, float(j) - 1.5) * 1.0).rgb;
          c /= 16.0;
          float l = max(max(c.r, c.g), c.b);
          float k = smoothstep(thr * 0.6, thr * 1.6, l);
          gl_FragColor = vec4(c * k, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });
    const blurMat = new THREE.ShaderMaterial({
      uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(src, vUv).rgb * 0.2270270270;
          c += (texture2D(src, vUv + dir * 1.3846153846).rgb + texture2D(src, vUv - dir * 1.3846153846).rgb) * 0.3162162162;
          c += (texture2D(src, vUv + dir * 3.2307692308).rgb + texture2D(src, vUv - dir * 3.2307692308).rgb) * 0.0702702703;
          gl_FragColor = vec4(c, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });
    const brightScene = quad(brightMat), blurScene = quad(blurMat);
    const pass = (scene, target) => { renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, quadCam); };
    const blur2 = (rt, size) => {
      blurMat.uniforms.src.value = rt[0].texture; blurMat.uniforms.dir.value.set(1 / size[0], 0); pass(blurScene, rt[1]);
      blurMat.uniforms.src.value = rt[1].texture; blurMat.uniforms.dir.value.set(0, 1 / size[1]); pass(blurScene, rt[0]);
    };
    bloom = {
      run() {
        renderer.autoClear = false;
        renderer.setClearColor(0x000000, 1);
        pass(brightScene, q[0]);
        blur2(q, [W / 4, H / 4]);
        blur2(q, [W / 4, H / 4]);
        blurMat.uniforms.src.value = q[0].texture; blurMat.uniforms.dir.value.set(0, 0); pass(blurScene, e[0]);
        blur2(e, [W / 8, H / 8]);
        blur2(e, [W / 8, H / 8]);
      },
      near: q[0].texture, far: e[0].texture,
      setSource(tex) { brightMat.uniforms.src.value = tex; },
    };
    outMat.uniforms.bloomNear.value = bloom.near;
    outMat.uniforms.bloomFar.value = bloom.far;
    outMat.uniforms.bloomK.value = bloomK;
  }
  return {
    samples: cfg.samples ?? 6, shutter: cfg.shutter ?? 0.5,
    accumulate(scene, camera, k, K) {
      renderer.autoClear = false;                      // the accumulation buffer must survive between passes
      renderer.setRenderTarget(sub);
      renderer.setClearColor(cfg.bg ?? 0x0b110f, 1);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(acc);
      if (k === 0) { renderer.setClearColor(0x000000, 0); renderer.clear(); }
      accMat.uniforms.wgt.value = 1 / K;
      renderer.render(accScene, quadCam);
    },
    finish(t, look, camera) {
      const usedDof = dof ? dof.run(camera, look) : false;
      const srcTex = usedDof ? dof.rt.texture : acc.texture;
      outMat.uniforms.src.value = srcTex;
      if (bloom) { bloom.setSource(srcTex); bloom.run(); }
      const u = outMat.uniforms;
      u.seed.value = (Math.round(t * 60) % 997) * 1.37;
      u.fade.value = look.fade ?? 0; u.mono.value = look.mono ?? 0;
      u.exposure.value = look.exposure ?? (cfg.exposure ?? 1.0);
      u.grain.value = look.grain ?? (cfg.grain ?? 0.035);
      if (bloom) u.bloomK.value = look.bloom ?? bloomK;
      renderer.setRenderTarget(null);
      renderer.render(outScene, quadCam);
    },
  };
}

// ---------------------------------------------------------------- boot
export async function boot() {
  const id = new URLSearchParams(location.search).get('scene');
  const data = await (await fetch(`/renders/cache/scenes/${id}.json`, { cache: 'no-store' })).json();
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(new THREE.Color(data.palette.bg), 1);
  const mod = await import(`/scenes/3d/${id}.js`);
  const ctx = { THREE, renderer, data, overlay: new Overlay(), W, H };
  const sc = await mod.setup(ctx);
  await document.fonts.ready;
  window.sceneDuration = data.timing.duration;
  window.sceneCues = sc.cues || [];       // [t, sound, dB, (length)] rows: tools/capture.py saves them for tools/sfx.py
  const post = sc.post ? makePost(renderer, sc.post) : null;
  window.setTime = async (t) => {
    if (!post) {
      await sc.update(t);            // a scene may return a promise (e.g. archive film frames decoding)
      renderer.render(sc.scene, sc.camera);
      return true;
    }
    // motion blur: average K sub-frames spread over the shutter interval, rendered supersampled in linear HDR;
    // then one exact update at t (so DOM overlays sit at t) and the film pass (tone map, grain, vignette)
    const K = sc.blurSamples ? sc.blurSamples(t) : post.samples;
    for (let k = 0; k < K; k++) {
      const tk = K > 1 ? t + ((k + 0.5) / K - 0.5) * post.shutter / data.fps : t;
      await sc.update(tk, { sub: true, frameT: t });   // frameT: shot cuts follow the frame, not the sub-frame
      post.accumulate(sc.scene, sc.camera, k, K);
    }
    await sc.update(t, { sub: false, frameT: t });
    post.finish(t, sc.look ? sc.look(t) : {}, sc.camera);
    return true;
  };
  await window.setTime(0);           // warm-up: the first render compiles shaders and builds the environment map,
  await window.setTime(0);           // which left frame 0 darker than frame 1 (S04, 2026-10-17)
  window.selfTest = () => (sc.selfTest ? sc.selfTest() : null);
  window.glInfo = renderer.getContext().getParameter(renderer.getContext().RENDERER);
  window.ready = true;
}
