// scenes/3d/lib/room.js -- the place: a slab of honed travertine under a teal limewash wall with an arched niche that glows amber, late sun coming in from behind
// on the left, a tall window behind the camera. Everything beyond the slab is painted straight out of focus (uSoft = how far), so no blur pass is needed.
import * as THREE from 'three';
import { ENV, ENV_GLSL, RUBY } from './optics.js';
import { mesh, NOISE } from './common.js';

export const KEY = new THREE.Vector3(-.60, .62, -.50).normalize();
const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

export async function buildRoom(renderer, scene) {
  const TL = new THREE.TextureLoader(), load = async (n, srgb) => { const t = await TL.loadAsync(`/assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [stone, stoneH, felt, plaster, barb] = await Promise.all([load('stone', true), load('stone_h'), load('felt'), load('plaster'), load('barb')]);
  const g = new THREE.Group(); scene.add(g);

  // ---- the wall: colour, light and the things in the niche, all with soft edges
  const WU = { tP: { value: plaster }, uSoft: { value: 1.1 }, uT: { value: 0 }, uWarm: { value: 1 }, uSun: { value: 1 }, uTone: { value: new THREE.Vector3(1, 1, 1) }, uNx: { value: 10.5 } };
  const wallMat = new THREE.ShaderMaterial({ uniforms: WU, vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `${NOISE} varying vec3 vP; uniform sampler2D tP; uniform float uSoft, uT, uWarm, uSun, uNx; uniform vec3 uTone;
    float sd(float d){ return smoothstep(uSoft, -uSoft, d); }
    float arch(vec2 p, float w, float h){ p.y -= h; return p.y > 0. ? length(p) - w : abs(p.x) - w; }
    float ell(vec2 p, vec2 c, vec2 r){ vec2 q = (p - c) / r; return (length(q) - 1.) * min(r.x, r.y); }
    void main(){ vec2 p = vP.xy; vec2 pl = texture2D(tP, p * .018, 2.).rb * .75 + texture2D(tP, p * .05 + .3, 2.5).rb * .25;
      vec3 teal = mix(vec3(.040, .135, .135), vec3(.105, .255, .245), pl.x * .75 + .30 * smoothstep(0., 46., p.y)); vec3 c = teal * (.62 + .30 * smoothstep(60., 0., abs(p.x - 6.)));
      // low sun through leaves on the wall, to the right
      vec2 s = p - vec2(-11., 25.); s.x -= s.y * .45; float sway = .5 * sin(uT * .55) + .25 * sin(uT * 1.27); float win = sd(max(abs(s.x) - 7.5, abs(s.y) - 13.)) * (1. - .75 * sd(abs(s.x) - .35)) * (1. - .75 * sd(abs(s.y + 1.) - .4)); vec2 lf = p * .19 + vec2(sway * .16, sway * .05); float leaf = smoothstep(.40, .66, vnoise(lf * 1.3) * .65 + vnoise(lf * 2.7 + 7.) * .35); c += vec3(.92, .50, .20) * (.20 + .80 * leaf) * win * (.62 + .5 * pl.x) * uSun * .62;
      // the niche: warm plaster, light hidden at its foot
      vec2 n = p - vec2(uNx, 0.); float d = arch(n, 8.2, 21.), in1 = sd(d), in2 = sd(arch(n - vec2(1.5, -.8), 8.2, 21.)); float gl = exp(-max(p.y - 1., 0.) * .055), side = .72 + .28 * smoothstep(9., -7., n.x);
      vec3 w = mix(vec3(.30, .115, .055), vec3(1.05, .56, .245), gl) * side * (.84 + .30 * pl.y) * uWarm; vec3 lip = vec3(.62, .30, .13) * (.45 + .75 * gl) * uWarm; w = mix(lip, w, in2); 
      // a tall ivory vase and dry stems, a low terracotta bowl
      float v = min(ell(p, vec2(uNx - 2.6, 5.2), vec2(3.1, 4.9)), max(abs(p.x - uNx + 2.6) - 1.05, abs(p.y - 10.4) - 2.0)); float vx = (p.x - uNx + 2.6) / 3.1; vec3 vc = mix(vec3(.92, .70, .47), vec3(.23, .115, .070), smoothstep(-.8, .95, vx)) * (.75 + .5 * gl); 
      float st = 1.; for (int i = 0; i < 5; i++) { float a = -.34 + float(i) * .17, y = p.y - 12.; float x = uNx - 2.6 + a * y + a * y * y * .022 + .18 * sin(uT * .6 + float(i)) * y * .05; float k = 1. - smoothstep(.12, .12 + uSoft * .8, abs(p.x - x)); float bud = 1. - smoothstep(.0, 1.2 + uSoft, length((p - vec2(x, 24. + 2.2 * sin(float(i) * 2.4))) * vec2(1.25, .55))); st *= 1. - max(k * .55, bud * .85) * smoothstep(-.4 - uSoft * 2.5, uSoft * 2.5, y) * smoothstep(31., 27., p.y + 0. * a); }
      w = mix(vec3(.30, .085, .035), w, st); w = mix(w, vc, sd(v)); float b = max(ell(p, vec2(uNx + 4.2, 2.6), vec2(3.2, 2.5)), p.y - 3.4); w = mix(w, mix(vec3(.80, .25, .10), vec3(.22, .055, .030), smoothstep(-2.6, 2.8, p.x - uNx - 4.2)), sd(b));
      c = mix(c, w, in1); c += vec3(1., .52, .20) * .13 * exp(-max(d, 0.) * .16) * gl * uWarm * (1. - in1);
      c *= mix(.42, 1., smoothstep(-.5, 4. + uSoft, p.y)); gl_FragColor = vec4(c * uTone, 1.); }` });
  const wall = mesh(new THREE.PlaneGeometry(150, 90, 6, 4), wallMat, false, false); wall.position.set(0, 45, -30); g.add(wall);

  // ---- the slab, with the light that comes through glass: ruby from the bulb, bright lines from the tumbler
  const SU = { tH: { value: stoneH }, uBulb: { value: new THREE.Vector4(0, 3, 0, 1.75) }, uBh: { value: 0 }, uTum: { value: new THREE.Vector4(6.3, 0, 0, 2.35) }, uTl: { value: 6.5 }, uKeyD: { value: KEY }, uCa: { value: 1 }, uNeck0: { value: new THREE.Vector3() }, uNeck1: { value: new THREE.Vector3() }, uT: WU.uT, uDark: { value: 0 }, uSoftT: { value: 1 } };
  const slabMat = new THREE.MeshPhysicalMaterial({ map: stone, roughness: .40, clearcoat: .35, clearcoatRoughness: .28, envMapIntensity: .75 });
  slabMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, SU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
    const lf = THREE.ShaderChunk.lights_fragment_begin, key = 'getDirectionalLightInfo( directionalLight, directLight );'; if (!lf.includes(key)) throw new Error('light chunk changed');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vWp; uniform sampler2D tH; uniform vec4 uBulb, uTum; uniform float uBh, uTl, uCa, uT, uDark; uniform vec3 uKeyD, uNeck0, uNeck1;
      vec3 caustic(vec3 P){ vec3 c = vec3(1.);
        { vec3 q = P - uBulb.xyz; float b = dot(q, uKeyD); vec3 m = q - uKeyD * b; float d = length(m), R = uBulb.w, x = d / R; if (b < 0. && x < 1.35) { float h = sqrt(max(R * R - d * d, 0.)); float y0 = m.y - uKeyD.y * h, y1 = m.y + uKeyD.y * h, f = clamp((uBh - y0) / max(y1 - y0, .02), 0., 1.) * smoothstep(1., .93, x); vec3 T = exp(-vec3(${RUBY.sig.join(',')}) * (2. * h * f * .55)); float foc = .55 + 3.4 * exp(-x * x * 5.5) + .9 * exp(-pow((x - .80) / .07, 2.)); vec3 r = mix(vec3(1.), T * foc * vec3(1.25, .8, .8), f); r *= 1. - .55 * exp(-pow((x - .985) / .045, 2.)); c *= mix(vec3(1.), r, uCa); } }
        { vec3 a = uNeck1 - uNeck0, q = P - uNeck0, n = cross(a, uKeyD); float ln = length(n); float d = abs(dot(q, n)) / ln; vec3 m = cross(uKeyD, n); float s = dot(q, m) / dot(a, m); if (s > 0. && s < 1.) c *= 1. - .42 * smoothstep(.46, .32, d) + .55 * exp(-d * d * 90.); }
        { vec3 q = P - uTum.xyz; vec2 k = normalize(uKeyD.xz); float o = q.x * k.y - q.z * k.x, l = dot(q.xz, k), R = uTum.w; if (abs(o) < R * 1.04) { float h = sqrt(max(R * R - o * o, 0.)), a = (-l - h) / length(uKeyD.xz) * uKeyD.y, b2 = (-l + h) / length(uKeyD.xz) * uKeyD.y; if (b2 > 0.) { float x = o / R, lo = max(a, 0.); float inW = smoothstep(uTl + .5, uTl - .5, lo) * step(0., b2); float rim = smoothstep(.80, 1., abs(x)); vec3 w = vec3(.42, .54, .60) * (1. - .5 * rim); float z = clamp(-l / (R * 2.6), 0., 1.6), wd = mix(.72, .16, smoothstep(0., 1.1, z)); float n1 = vnoise(vec2(o * 2.2 + sin(uT * .9) * .3, l * .7 - uT * .35)), n2 = vnoise(vec2(o * 4.1, l * 1.6 + uT * .5)); w += vec3(1.7, 1.55, 1.25) * exp(-x * x / (wd * wd)) * (.35 + 1.1 * n1 * n1 + .8 * pow(max(1. - abs(n2 - .5) * 3.2, 0.), 3.)) * smoothstep(0., .5, -l / R + .9); c *= mix(vec3(1.), w, inW * uCa); float top = smoothstep(uTl + .5, uTl + 1.3, lo) * step(lo, uTl + 1.6); c *= 1. - .35 * top * (1. + rim); } } }
        return c; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n vec4 hT = texture2D(tH, vMapUv); roughnessFactor = clamp(roughnessFactor + (.62 - hT.r) * .55, .18, 1.); diffuseColor.rgb *= mix(vec3(1.), vec3(.55, .60, .62), uDark);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec2 e = vec2(1. / 2048., 0.); float fw = length(fwidth(vMapUv)) * 2048.; vec2 hg = vec2(texture2D(tH, vMapUv + e).r - texture2D(tH, vMapUv - e).r, texture2D(tH, vMapUv + e.yx).r - texture2D(tH, vMapUv - e.yx).r) * 1.6 / (1. + fw); normal = normalize(normal + (viewMatrix * vec4(-hg.x, 0., hg.y, 0.)).xyz); }`)
      .replace('#include <lights_fragment_begin>', lf.replace(key, key + '\n directLight.color *= caustic(vWp);'))
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n float bk = smoothstep(-13., -29.5, vWp.z); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.24, .165, .105) * (.5 + .9 * exp(-pow((vWp.x - 10.5) / 9., 2.))), bk * .62);`); };
  const sg = new THREE.PlaneGeometry(110, 92, 44, 36); sg.rotateX(-Math.PI / 2); sg.translate(0, 0, 16); { const p = sg.attributes.position, u = sg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 34 + .13, -p.getZ(i) / 34 + .27); }
  const slab = mesh(sg, slabMat, false, true); g.add(slab);

  // ---- the light: one warm sun from behind on the left (with shadows), a cool one from the window in front
  const sun = new THREE.DirectionalLight('#ffd6a6', 4.3), fill = new THREE.DirectionalLight('#c9dfe2', .75); sun.position.copy(KEY).multiplyScalar(50); sun.castShadow = true; const sc = sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.left = -17; sc.camera.right = 17; sc.camera.top = 20; sc.camera.bottom = -14; sc.camera.near = 5; sc.camera.far = 95; sc.bias = -.0006; sc.normalBias = .03; sc.radius = 9; sun.target.position.set(3, 6, 0); sun.position.add(sun.target.position);
  fill.position.set(-14, 16, 40); g.add(sun, sun.target, fill); ENV.uKey.value.copy(KEY); ENV.uKeyC.value.set('#ffdcae').multiplyScalar(9);

  // ---- photographed once for the glass and the metal: the room itself plus the walls the camera never sees
  const es = new THREE.Scene(), box = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); es.add(q); return q; };
  const w2 = new THREE.Mesh(wall.geometry, wallMat); w2.position.copy(wall.position); es.add(w2);
  const grad = (a, b, y1 = 60) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) } }, vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }', fragmentShader: `varying vec3 vP; uniform vec3 a, b; void main(){ gl_FragColor = vec4(mix(a, b, smoothstep(0., ${y1.toFixed(1)}, vP.y)), 1.); }` });
  box(.2, 60, 92, -46, 30, 16, grad('#6f4a30', '#33514f')); box(.2, 60, 92, 46, 30, 16, grad('#7a4a2c', '#28474a')); box(92, 60, .2, 0, 30, 62, grad('#4b3a2c', '#1f3a3c')); box(92, .2, 92, 0, 60, 16, grad('#c9b08a', '#c9b08a'));
  const day = basic('#fff0dc', 9), bar = basic('#2b2620'); box(17, 30, .2, -19, 27, 61, day); for (let i = 0; i < 2; i++) box(.7, 30, .5, -19 - 2.9 + i * 5.8, 27, 60.6, bar); for (let i = 0; i < 3; i++) box(17, .7, .5, -19, 19 + i * 8, 60.6, bar);       // the window behind the camera
  box(.3, 34, 12, -45.6, 28, -8, basic('#ffb765', 13)); box(.3, 26, 9, 45.6, 26, 20, basic('#ffcf95', 3.2)); box(16, .3, 16, 8, 59.6, 0, basic('#ffe9cc', 3.5));
  const es2 = new THREE.MeshBasicMaterial({ map: stone, color: new THREE.Color(1.05, .92, .78) }); const s2 = new THREE.Mesh(sg, es2); es.add(s2); { const c = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.25, .75), transparent: true, opacity: .35 })); c.rotation.x = -Math.PI / 2; c.position.set(8, .05, 8); es.add(c); }
  const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.5, 300, rt); cc.position.copy(ENV.uEnvC.value); const sf = WU.uSoft.value; WU.uSoft.value = .8; const tm = renderer.toneMapping; cc.update(renderer, es); renderer.toneMapping = tm; WU.uSoft.value = sf; ENV.tEnv.value = rt.texture;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; pm.dispose(); scene.environment = env;
  return { group: g, wall, WU, slab, SU, sun, fill, env, tex: { stone, stoneH, felt, plaster, barb } };
}
