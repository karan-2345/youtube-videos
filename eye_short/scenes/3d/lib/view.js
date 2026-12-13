// scenes/3d/lib/view.js -- "what your eye sends": the world is rendered into a texture and drawn full-screen through
// one shader that can (a) blur and grey the periphery outside a sharp spot (the fovea), (b) keep a set of sharp
// snapshots where the eye has jumped, (c) punch a hole in the picture (the blind spot) and paint it back over, and
// (d) show it the way an event camera does: only what changed since the last moment sparkles, the rest is black.
import * as THREE from 'three';

const VS_CLIP = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const NT = 14;

export function buildView(renderer, W, H, ss = 1) {
  const w = Math.round(W * ss), h = Math.round(H * ss);
  const mk = (ww, hh, msaa = 0) => new THREE.WebGLRenderTarget(ww, hh, { type: THREE.HalfFloatType, samples: msaa, depthBuffer: true });
  const rtA = mk(w, h, 4), rtB = mk(w, h, 4);
  const bw = Math.round(W / 4), bh = Math.round(H / 4);
  const b1 = mk(bw, bh), b2 = mk(bw, bh);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); return s; };
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS_CLIP, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(src, vUv).rgb * 0.2270;
        c += (texture2D(src, vUv + dir * 1.3846).rgb + texture2D(src, vUv - dir * 1.3846).rgb) * 0.3162;
        c += (texture2D(src, vUv + dir * 3.2308).rgb + texture2D(src, vUv - dir * 3.2308).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.); }`,
  });
  const blurScene = pass(blurMat);

  const U = {
    tSharp: { value: rtA.texture }, tBlur: { value: b1.texture }, tPrev: { value: rtB.texture },
    uRes: { value: new THREE.Vector2(W, H) },
    uFov: { value: new THREE.Vector3(540, 900, 150) }, uPeri: { value: 0 }, uFovRing: { value: 0 },
    uTiles: { value: Array.from({ length: NT }, () => new THREE.Vector3(-999, -999, 0)) },
    uTileAmt: { value: new Array(NT).fill(0) }, uAllSharp: { value: 0 },
    uHole: { value: new THREE.Vector3(760, 820, 120) }, uHoleOpen: { value: 0 }, uHoleFill: { value: 0 }, uHoleRing: { value: 0 },
    uEvent: { value: 0 }, uTime: { value: 0 }, uAmt: { value: 1 }, uGhost: { value: 0.022 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VS_CLIP, depthTest: false, depthWrite: false, transparent: true,
    fragmentShader: `
      uniform sampler2D tSharp, tBlur, tPrev; uniform vec2 uRes;
      uniform vec3 uFov; uniform float uPeri, uFovRing, uAllSharp;
      uniform vec3 uTiles[${NT}]; uniform float uTileAmt[${NT}];
      uniform vec3 uHole; uniform float uHoleOpen, uHoleFill, uHoleRing, uEvent, uTime, uAmt, uGhost;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;          // pixel coords, y down (like the overlay)
        vec3 sharp = texture2D(tSharp, vUv).rgb, blur = texture2D(tBlur, vUv).rgb;
        // sharp where the fovea looks, where a snapshot was taken, or everywhere once stitched
        float k = smoothstep(uFov.z, uFov.z * 0.72, length(px - uFov.xy));
        for (int i = 0; i < ${NT}; i++) {
          float d = length(px - uTiles[i].xy);
          k = max(k, uTileAmt[i] * smoothstep(uTiles[i].z, uTiles[i].z * 0.8, d));
        }
        k = max(k, uAllSharp);
        float m = uPeri * (1. - k);
        float lb = dot(blur, vec3(.2126, .7152, .0722));
        vec3 peri = mix(blur, vec3(lb) * vec3(0.95, 0.97, 1.02), 0.3) * 0.92;
        vec3 c = mix(sharp, peri, m);
        float fr = length(px - uFov.xy);
        c += vec3(0.25, 1.4, 1.3) * uFovRing * smoothstep(5., 0., abs(fr - uFov.z * 0.86)) * 0.9;
        // the blind spot: a black hole, then the brain's paint creeping in from its edge
        float hd = length(px - uHole.xy) / max(uHole.z, 1.);
        float edgeN = vn(px * 0.045) * 0.6 + vn(px * 0.11) * 0.4;
        float hole = uHoleOpen > 0.001 ? smoothstep(uHoleOpen * 1.02, uHoleOpen * 0.94, hd) : 0.;
        float painted = smoothstep(1.0 - uHoleFill * 1.25, 1.12 - uHoleFill * 1.25, hd + (edgeN - 0.5) * 0.35);    // creeps in from the edge
        vec3 fill = mix(blur, sharp, 0.5);
        c = mix(c, vec3(0.0), hole * (1. - painted));
        c += vec3(1.9, 1.35, 0.4) * hole * smoothstep(0.08, 0.0, abs(painted - 0.5)) * step(0.01, uHoleFill) * step(uHoleFill, 0.99) * 1.6;
        c += vec3(2.4, 0.18, 0.22) * uHoleRing * smoothstep(0.05, 0.0, abs(hd - 1.08)) * step(0.5, fract(atan(px.y - uHole.y, px.x - uHole.x) * 4.77));
        // event camera: change since the previous moment, as sparse dots, the rest black
        if (uEvent > 0.001) {
          vec3 prev = texture2D(tPrev, vUv).rgb;
          float l1 = dot(sharp, vec3(.2126, .7152, .0722)), l0 = dot(prev, vec3(.2126, .7152, .0722));
          float e = log(l1 + 0.03) - log(l0 + 0.03);
          vec2 cell = floor(px / 3.);
          float spark = step(0.38, hash(cell + floor(uTime * 60.) * 1.7));
          spark = step(0.55, hash(cell + floor(uTime * 60.) * 1.7));
          float pos = smoothstep(0.12, 0.32, e) * spark, neg = smoothstep(0.12, 0.32, -e) * spark;
          vec3 ev = vec3(0.012, 0.014, 0.02) + vec3(l1) * uGhost + vec3(0.2, 1.7, 1.55) * pos + vec3(1.7, 0.22, 1.1) * neg;
          c = mix(c, ev, uEvent);
        }
        gl_FragColor = vec4(c * uAmt, 1.);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false; quad.renderOrder = -100;

  /** Render the world into target A (and B: the previous moment, or the other eye). Call from update(). */
  function render(world, cam, t, { prevT = null, camB = null, blur = true } = {}) {
    const keep = renderer.getRenderTarget();
    const ac = renderer.autoClear; renderer.autoClear = true;
    world.update(t);
    renderer.setRenderTarget(rtA); renderer.render(world.scene, cam);
    if (prevT !== null || camB) {
      if (prevT !== null) world.update(prevT);
      renderer.setRenderTarget(rtB); renderer.render(world.scene, camB || cam);
      world.update(t);
    }
    if (blur) {
      blurMat.uniforms.src.value = rtA.texture; blurMat.uniforms.dir.value.set(1 / w * 2.2, 0);
      renderer.setRenderTarget(b2); renderer.render(blurScene, quadCam);
      for (let i = 0; i < 3; i++) {
        blurMat.uniforms.src.value = i === 0 ? b2.texture : b1.texture; blurMat.uniforms.dir.value.set(0, 1 / bh * (1.2 + i));
        renderer.setRenderTarget(i === 0 ? b1 : b2); renderer.render(blurScene, quadCam);
        if (i > 0) { blurMat.uniforms.src.value = b2.texture; blurMat.uniforms.dir.value.set(1 / bw * (1.2 + i), 0); renderer.setRenderTarget(b1); renderer.render(blurScene, quadCam); }
      }
    }
    renderer.setRenderTarget(keep); renderer.autoClear = ac;
  }
  return { quad, U, render, rtA, rtB, NT };
}
