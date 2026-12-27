// scenes/3d/lib/optics.js -- glass, ruby liquid and water, traced inside their own shapes. The room is photographed once into a cube (room.js);
// every bent ray looks itself up there, with the parallax of the room's walls (envAt), so the bulb is a real lens for the place it stands in.
import * as THREE from 'three';

export const ENV = { tEnv: { value: null }, uEnvC: { value: new THREE.Vector3(2, 9, 2) }, uBoxA: { value: new THREE.Vector3(-46, 0, -30) }, uBoxB: { value: new THREE.Vector3(46, 60, 62) }, uKey: { value: new THREE.Vector3() }, uKeyC: { value: new THREE.Color() }, uShift: { value: 0 } };
export const ENV_GLSL = `
  uniform samplerCube tEnv; uniform vec3 uEnvC, uBoxA, uBoxB, uKey, uKeyC; uniform float uShift;
  vec3 envDir(vec3 d, float l){ return min(textureLod(tEnv, d, l).rgb, vec3(24.)); }
  vec3 envAt(vec3 P, vec3 d, float l){ P.y -= uShift; vec3 a = (uBoxA - P) / d, b = (uBoxB - P) / d, m = max(a, b); float t = max(min(min(m.x, m.y), m.z), 0.); return envDir(P + d * t - uEnvC, l); }
  float fres(float c, float f0){ c = clamp(1. - c, 0., 1.); float c2 = c * c; return f0 + (1. - f0) * c2 * c2 * c; }`;
const premul = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const VERT = 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';

/** a thin glass wall: what it mirrors, a dark and a bright line where it turns away, nothing else. fog: breath on it (the jar) */
export function skin({ side = THREE.FrontSide, k = 1, edge = .55, tint = [.62, .80, .76], fog = 0, calm = 0, tNoise = null } = {}) {
  const U = { ...ENV, uK: { value: k }, uEdge: { value: edge }, uTint: { value: new THREE.Vector3(...tint) }, uO: { value: 1 }, uFog: { value: fog }, tNoise: { value: tNoise }, uFogT: { value: 0 } };
  const m = new THREE.ShaderMaterial({ ...premul, side, depthWrite: false, uniforms: U, vertexShader: VERT, fragmentShader: `${ENV_GLSL} varying vec3 vW, vN; uniform float uK, uEdge, uO, uFog, uFogT; uniform vec3 uTint; ${tNoise ? 'uniform sampler2D tNoise;' : ''}
    void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float c = dot(N, V), F = fres(c, .042); F = 2. * F / (1. + F);
      vec3 R = reflect(-V, N); vec3 col = envAt(vW, R, .6) * F * uK; float s = max(dot(R, uKey), 0.); s *= s; s *= s; s *= s; s *= s; s *= s; s *= s; col += uKeyC * (s * s * s) * .9 * uK;
      float e = 1. - c; ${calm ? `col *= mix(${(1 - calm).toFixed(2)}, 1., smoothstep(.10, .45, e));` : ''} float rim = smoothstep(.62, .95, e) * (1. - .55 * smoothstep(.95, 1., e)); float a = clamp(rim * uEdge + F * .7, 0., .93); col += envAt(vW, normalize(mix(-V, -N, .55)), 3.) * uTint * rim * .30 * uK;
      ${tNoise ? `if (uFog > .001) { vec3 w3 = pow(abs(normalize(vN)), vec3(3.)); w3 /= w3.x + w3.y + w3.z; vec3 q = vW * .022 + vec3(0., uFogT, 0.); float n = textureLod(tNoise, q.yz, 3.).r * w3.x + textureLod(tNoise, q.xz, 3.).r * w3.y + textureLod(tNoise, q.xy, 3.).r * w3.z; float bd = textureLod(tNoise, q.xy * 9., 0.).b * w3.z + textureLod(tNoise, q.yz * 9., 0.).b * w3.x + textureLod(tNoise, q.xz * 9., 0.).b * w3.y; float f = uFog * (.30 + .62 * smoothstep(.25, .75, n) + .10 * (bd - .5)) * (.55 + .45 * smoothstep(24., 2., vW.y)) * .62; vec3 fc = mix(vec3(.34, .44, .45), envDir(N, 6.), .30) * 1.15; col = col * (1. - .4 * f) + fc * f; a = a + (1. - a) * f; }` : ''}
      { float o = smoothstep(0., 4., c / max(fwidth(c), 1e-4)); col = mix(min(col, vec3(.35)) * .5, col, o); }      // the last pixels before the outline: a highlight thinner than a pixel breaks up into dots
      gl_FragColor = vec4(col, a) * uO; }` });
  return m;
}
/** solid glass (a thick foot, a knob): one bend at the surface, then the room */
export function solid({ tint = [.80, .93, .90], ior = 1.5 } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...ENV, uTint: { value: new THREE.Vector3(...tint) } }, vertexShader: VERT, fragmentShader: `${ENV_GLSL} varying vec3 vW, vN; uniform vec3 uTint;
    void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float c = dot(N, V), F = fres(c, .045); vec3 R = reflect(-V, N), T = refract(-V, N, 1. / ${ior.toFixed(2)}); T = normalize(T - N * .35 * (1. - c)); float s = pow(max(dot(R, uKey), 0.), 240.);
      gl_FragColor = vec4(mix(envAt(vW, T, .8) * uTint, envAt(vW, R, .6), F) + uKeyC * s * .7, 1.); }` });
}

// ================================================================== the ruby liquid
export const RUBY = { sig: [.52, 4.6, 3.1], scat: [.20, .003, .011] };
/** what the neck holds at a point of its axis; shared by the tube outside and the tube inside the bulb. s = height on the neck's axis (bird's own) */
const TUBE = `
  uniform vec3 uPiv, uAx; uniform float uTop, uStrat, uEnd; uniform vec4 uSlug[4];                 // slug: centre, half length
  float slugAt(float s, float rho){ float k = 0., cap = sqrt(max(.0676 - rho * rho, 0.)); for (int i = 0; i < 4; i++) { float h = uSlug[i].y - .26 + cap; k = max(k, smoothstep(-.03, .03, h - abs(s - uSlug[i].x)) * step(.001, uSlug[i].y)); } return k; }
  /** a chord p0 -> p1 through the inside of the tube: colour (premultiplied) and cover */
  vec4 tubeCol(vec3 p0, vec3 p1, vec3 d, vec3 n0){ vec3 m = .5 * (p0 + p1); float s = dot(m - uPiv, uAx); vec3 o = m - uPiv - uAx * s; float rho = length(o), L = distance(p0, p1), cap = sqrt(max(.0676 - rho * rho, 0.));
    float f = smoothstep(-.025, .025, uTop - .12 + cap * .5 - s) * (1. - slugAt(s, rho));
    if (uStrat < .99) { vec3 u = normalize(vec3(0., 1., 0.) - uAx * uAx.y); float a = dot(p0 - uPiv, u), b = dot(p1 - uPiv, u), h = -.27 + .54 * uStrat + .012 * sin(s * 5.); f *= clamp((h - min(a, b)) / max(abs(a - b), .02), 0., 1.); }
    if (f < .003) return vec4(0.);
    vec3 e = refract(d, n0, 1. / 1.42); if (dot(e, e) < .1) e = d; e = normalize(e + normalize(p1 - p0) * .0 - n0 * .45); vec3 T = exp(-vec3(${RUBY.sig.join(',')}) * (L * 1.7 + .12)); float side = rho / .26;
    vec3 c = envAt(p1, e, 1.6) * T + vec3(${RUBY.scat.join(',')}) * .55 * (.35 + .65 * (1. - side * side)); return vec4(c, 1.) * f; }`;
export const tubeU = () => ({ uPiv: { value: new THREE.Vector3() }, uAx: { value: new THREE.Vector3(0, 1, 0) }, uTop: { value: -9 }, uStrat: { value: 1 }, uEnd: { value: -6.85 }, uSlug: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } });

/** the neck outside the bulbs */
export function neckMat(TU) {
  return new THREE.ShaderMaterial({ ...premul, depthWrite: false, uniforms: { ...ENV, ...TU }, vertexShader: VERT, fragmentShader: `${ENV_GLSL} ${TUBE} varying vec3 vW, vN;
    void main(){ vec3 d = normalize(vW - cameraPosition), q = vW - uPiv; float s = dot(q, uAx); vec3 o = q - uAx * s, n = normalize(o), e = refract(d, n, 1. / 1.42); vec3 ep = e - uAx * dot(e, uAx); float L = -2. * dot(o, ep) / max(dot(ep, ep), 1e-4); vec4 c = tubeCol(vW, vW + e * L, d, n);
      if (c.a < .004) discard; gl_FragColor = c; }` });
}

/** the inside of a round bulb: liquid up to a level surface, vapour above it, and (in the lower one) the tube that hangs into it */
export function bulbMat(TU, { tube = true } = {}) {
  const U = { ...ENV, ...TU, uC: { value: new THREE.Vector3() }, uR: { value: 1 }, uN: { value: new THREE.Vector3(0, 1, 0) }, uH: { value: 0 }, uHaze: { value: new THREE.Vector4(0, 0, 0, 0) }, uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, uGlow: { value: 1 } };
  const m = new THREE.ShaderMaterial({ ...premul, depthWrite: false, uniforms: U, vertexShader: VERT, fragmentShader: `${ENV_GLSL} ${TUBE} varying vec3 vW, vN; uniform vec3 uC, uN; uniform float uR, uH, uGlow; uniform vec4 uHaze, uWave;
    const vec3 SIG = vec3(${RUBY.sig.join(',')}), SCA = vec3(${RUBY.scat.join(',')});
    float cyl(vec3 p, vec3 d, float r, out float t2){ vec3 q = p - uPiv, a = q - uAx * dot(q, uAx), b = d - uAx * dot(d, uAx); float A = dot(b, b), B = dot(a, b), C = dot(a, a) - r * r, D = B * B - A * C; if (D < 0. || A < 1e-6) { t2 = -1.; return -1.; } D = sqrt(D); t2 = (-B + D) / A; return (-B - D) / A; }
    vec3 wavy(vec3 p){ vec3 q = p - uC; vec3 n = uN; float r = length(q - uN * dot(q, uN)); vec3 o = q / max(length(q), 1e-4); o -= uN * dot(o, uN); n = normalize(n - o * .9 * exp(-(sqrt(max(uR * uR - uH * uH, 0.)) - r) * 9.)); n.x += uWave.x * sin(q.x * 5.5 + uWave.y) * .5; n.z += uWave.x * cos(q.z * 6.5 + uWave.y * 1.3) * .4; return normalize(n); }
    void main(){
      vec3 d = normalize(vW - cameraPosition), p = cameraPosition, q = p - uC; float B = dot(q, d), D = B * B - dot(q, q) + uR * uR; if (D < 0.) discard; float t0 = max(-B - sqrt(D), .001); p += d * t0; vec3 n = (p - uC) / uR;
      bool L = dot(p - uC, uN) < uH; vec3 thr = vec3(1.), col = vec3(0.); bool bent = false, seen = false; float al = 0.;
      if (L) { d = refract(d, n, 1. / 1.42); bent = true; }
      for (int i = 0; i < 6; i++) {
        q = p - uC; B = dot(q, d); float ts = -B + sqrt(max(B * B - dot(q, q) + uR * uR, 0.)), dn = dot(d, uN), tp = (uH - dot(q, uN)) / (abs(dn) < 1e-5 ? 1e-5 : dn), t = ts; int ev = 0; if (tp > 1e-3 && tp < ts) { t = tp; ev = 1; }
        ${tube ? `if (!seen) { float c2, c1 = cyl(p, d, .34, c2); if (c1 > 1e-3 && c1 < t) { float s = dot(p + d * c1 - uPiv, uAx); if (s > uEnd) { t = c1; ev = 2; } } }` : ''}
        if (L) { vec3 m = p + d * t * .5 - uC; float g = .22 + 2.3 * pow(max(dot(normalize(m - uKey * uR * .4), -uKey), 0.), 2.); col += thr * SCA * uGlow * g * (1. - exp(-t * .55)); thr *= exp(-SIG * t); }
        else col += thr * uHaze.rgb * uHaze.a * t;
        p += d * t;
        if (ev == 2) { seen = true; float c2, c1 = cyl(p - d * .02, d, .26, c2); vec3 o = p - uPiv; o -= uAx * dot(o, uAx); vec3 tn = normalize(o); float e = 1. - abs(dot(d, tn)), rim = smoothstep(.55, .92, e);
          if (L) { thr *= 1. - .5 * rim; col += thr * envAt(p, reflect(d, tn), 2.) * .05; float s = dot(p - uPiv, uAx); if (c2 > 0.) { vec3 m = p + d * (c1 + c2) * .5; float sl = slugAt(dot(m - uPiv, uAx), length(m - uPiv - uAx * dot(m - uPiv, uAx))); sl = max(sl, 1. - smoothstep(-.03, .03, uTop - s)); col += thr * sl * (vec3(1., .42, .30) * .55 + envAt(p, d, 3.) * .5) * (1. - .5 * rim); thr *= 1. - .75 * sl; } }
          else { if (c2 > 0.) { vec4 c = tubeCol(p + d * max(c1 - .02, 0.), p + d * c2, d, tn); col += thr * c.rgb; thr *= 1. - c.a; } vec3 rr = envAt(p, reflect(d, tn), 1.) * (.05 + .5 * e * e * e); col += thr * (rr + envDir(-tn, 4.) * rim * .16); thr *= 1. - .42 * rim; }
          p += d * .001; continue; }
        if (ev == 1) { vec3 N = wavy(p);
          if (L) { vec3 r = refract(d, -N, 1.42); if (dot(r, r) < .1) { d = normalize(reflect(d, N)); if (d.y > 0.) d.y = -d.y * .2; p -= uN * .002; } else { d = r; L = false; p += uN * .002; } }
          else { float F = fres(-dot(d, N), .03); col += thr * F * envAt(p, reflect(d, N), .8); thr *= 1. - F; d = refract(d, N, 1. / 1.42); L = true; bent = true; p -= uN * .002; }
          continue; }
        n = (p - uC) / uR;
        if (L) { vec3 r = refract(d, -n, 1.42); if (dot(r, r) < .1 && i < 4) { d = reflect(d, -n); p -= n * .002; continue; } if (dot(r, r) < .1) r = d; col += thr * envAt(p, r, .5); thr = vec3(0.); }
        else if (bent) { col += thr * envAt(p, d, .5); thr = vec3(0.); }
        break; }
      if (bent) { col += thr * envAt(p, d, 3.) * .6; al = 1.; } else al = 1. - dot(thr, vec3(.333));
      if (al < .004 && dot(col, col) < 1e-6) discard; if (!(dot(col, vec3(1.)) < 1e3)) col = SCA; gl_FragColor = vec4(col, al); }` });
  return m;
}

// ================================================================== the water in the tumbler
export function waterMat() {
  const U = { ...ENV, uCw: { value: new THREE.Vector3() }, uRw: { value: 2.3 }, uLev: { value: 6 }, uBot: { value: .7 }, uB0: { value: new THREE.Vector3(0, 90, 0) }, uB1: { value: new THREE.Vector3(0, 91, 0) }, uRip: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -1, 0)) }, uSun: { value: 1 } };
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: `${ENV_GLSL} varying vec3 vW, vN; uniform vec3 uCw, uB0, uB1; uniform float uRw, uLev, uBot, uSun; uniform vec4 uRip[4];
    vec2 ripple(vec2 p){ vec2 g = vec2(0.); for (int i = 0; i < 4; i++) { float a = uRip[i].z; if (a < 0. || uRip[i].w < .001) continue; vec2 q = p - uRip[i].xy; float r = length(q) + 1e-3, f = r - a * 5.2, e = exp(-f * f * 1.1) * exp(-a * 1.9) * smoothstep(0., .12, a), b = exp(-a * 2.6) * .35; g += q / r * (cos(f * 7.) * e + b * cos(r * 5. - a * 16.) * exp(-r * .6)) * uRip[i].w; } return g; }
    float beak(vec3 p){ vec3 a = uB1 - uB0; float h = clamp(dot(p - uB0, a) / dot(a, a), 0., 1.); return length(p - uB0 - a * h) - mix(.50, .12, pow(h, .8)); }
    void main(){ vec3 d = normalize(vW - cameraPosition), N = normalize(vN), p = vW, col = vec3(0.), thr = vec3(1.); bool top = N.y > .5; if (top) { vec2 g = ripple(p.xz) * .22; float r = length(p.xz - uCw.xz); g -= (p.xz - uCw.xz) / max(r, 1e-3) * .8 * exp(-(uRw - r) * 11.); N = normalize(vec3(-g.x, 1., -g.y)); if (dot(N, d) > -.02) N = normalize(N - d * (dot(N, d) + .04)); }
      float F = fres(-dot(d, N), .021); vec3 R = reflect(d, N); col += F * envAt(p, R, .5) * (top ? 1. : .5); if (top) col += uKeyC * pow(max(dot(R, uKey), 0.), 700.) * 1.6 * uSun; thr *= 1. - F; d = refract(d, N, 1. / 1.333);
      for (int i = 0; i < 4; i++) { vec2 o = p.xz - uCw.xz; float A = dot(d.xz, d.xz), B = dot(o, d.xz), C = dot(o, o) - uRw * uRw, ts = (-B + sqrt(max(B * B - A * C, 0.))) / max(A, 1e-6), ty = d.y > 0. ? (uLev - p.y) / d.y : (uBot - p.y) / min(d.y, -1e-5), t = min(ts, ty);
        if (uB1.y < uLev + .3) { float s = 0.; bool hit = false; for (int k = 0; k < 22; k++) { float h = beak(p + d * s); if (h < .012) { hit = true; break; } s += h; if (s > t) break; } if (hit && s < t) { vec3 h = p + d * s; vec2 e = vec2(.02, 0.); vec3 n = normalize(vec3(beak(h + e.xyy) - beak(h - e.xyy), beak(h + e.yxy) - beak(h - e.yxy), beak(h + e.yyx) - beak(h - e.yyx)));
            vec3 c = vec3(.66, .165, .06) * (envDir(n, 5.) * .9 + uKeyC * .10 * max(dot(n, uKey), 0.)); thr *= exp(-vec3(.17, .066, .016) * s); col += thr * c; thr = vec3(0.); break; } }
        thr *= exp(-vec3(.17, .066, .016) * t); p += d * t; vec3 n = t == ty ? vec3(0., -sign(d.y), 0.) : vec3(-(p.x - uCw.x), 0., -(p.z - uCw.z)) / uRw;
        if (t == ty && d.y > 0.) { vec2 g = ripple(p.xz) * .22; n = normalize(vec3(g.x, -1., g.y)); } vec3 r = refract(d, n, 1.333); if (dot(r, r) < .1 && i < 3) { d = reflect(d, n); p += n * .002; continue; } if (dot(r, r) < .1) r = d; col += thr * envAt(p, r, .4); thr = vec3(0.); break; }
      col += thr * envAt(p, d, 3.); if (!(dot(col, vec3(1.)) < 1e3)) col = vec3(.2, .3, .35); gl_FragColor = vec4(col, 1.); }` });
}

/** a bead of water sitting on something of colour `under` */
export function dropMat(under = '#e9dcc4', { deep = .55 } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...ENV, uUnder: { value: new THREE.Color(under) }, uCool: { value: 0 } }, vertexShader: 'varying vec3 vW, vN, vUp; void main(){ mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(M) * normal); vUp = normalize(mat3(M) * vec3(0., 1., 0.)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${ENV_GLSL} varying vec3 vW, vN, vUp; uniform vec3 uUnder; uniform float uCool;
    void main(){ vec3 d = normalize(vW - cameraPosition), N = normalize(vN); if (dot(N, d) > 0.) N = -N; float c = -dot(d, N), F = fres(c, .02); vec3 R = reflect(d, N), T = refract(d, N, .75); float s = pow(max(dot(R, uKey), 0.), 320.);
      vec3 thru = envDir(normalize(T - vUp * .15), 1.5); float under = max(dot(-T, vUp), 0.), lit = pow(max(dot(normalize(N - uKey * .2), -uKey), 0.), 2.); vec3 base = uUnder * (envDir(vUp, 5.) * .75 + uKeyC * .22 * lit); vec3 col = mix(thru, base, under * ${deep.toFixed(2)}) * mix(vec3(1.), vec3(.86, .96, 1.05), .5) * (.55 + .45 * c);
      col = mix(col, envAt(vW, R, .5), F) + uKeyC * s * 1.3; gl_FragColor = vec4(col, 1.); }` });
}
