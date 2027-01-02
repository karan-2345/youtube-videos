// scenes/3d/lib/section.js -- the cut face: one big sheet at z = c. Where it meets rock it is strata, concrete and hatched steel; where it meets a hole (the pipe,
// the chamber, the second shaft, the air main, the pool and the river) it looks into the hole: a ray is followed to the wall behind, through the water or the air in
// between. Every hole comes from plan.js, so the machine grows by uniforms. It writes the depth of what it shows, so bubbles and ironwork sit inside the holes.
//   buildSection(T) -> { mesh, U, set(c) }
import * as THREE from 'three';
import { NOISE } from './common.js';
import { TRI, ROCKC, SUN } from './nature.js';
import { PLAN, height, upper, lower, past, funnel, XD, XR, YU, YL, YP, LC, CH, LIP } from './plan.js';

const f = (x) => x.toFixed(4);
export function buildSection(T) {
  const NX = 768, NZ = 256, d = new Uint16Array(NX * NZ * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = -24 + 48 * (i + .5) / NX, z = -8 + 16 * (j + .5) / NZ, dl = past(x, z), up = dl < .15, [q, lv] = up ? upper(x, z) : lower(x, z), k = (j * NX + i) * 4; const r = Math.hypot(x - XD, z); d[k] = hf(height(x, z)); d[k + 1] = hf((up && r < 2.5 ? funnel(r) : lv) - Math.max(0, q - .7) * 1.5); d[k + 2] = hf(Math.hypot(x - XR, z) < 2.5 && !up ? .05 : 0); d[k + 3] = hf(1); }
  const tH = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
  const u = (v) => ({ value: v }), U = { ...T, tNz: T.tN, tH: u(tH), uC: u(0), uPipe: u(YP), uBell: u(1), uCh: u(1), uRis: u(YL + .6), uPas: u(1), uMain: u(1), uT: u(0), uX: u(0), uXr: u(0), uLev: u(LC), uRw: u(YL), uAir: u(1), uDay: u(1), uFoam: u(1), uCrim: u(new THREE.Color('#b01020')), uSun: u(SUN), uGlowW: u(0), uLitR: u(0), uFun: u(1), uRush: u(0) };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform mat4 projectionMatrix; uniform float uT, uX, uXr, uLev, uRw, uAir, uDay, uFoam, uGlowW, uLitR, uFun, uRush; uniform vec3 uCrim, uSun; ${NOISE} ${TRI} ${ROCKC} ${PLAN}
      const float CH1 = ${f(CH.x1 + .8)};
      float open(vec3 p){ return p.y < -6.8 ? 9. : (groundH(p.xz) - p.y) * .55; }
      float sdA(vec3 p){ return min(voids(p), open(p)); }
      vec3 bump(vec2 q){ return vec3(texture2D(tRn, q).rg - .5, 0.); }
      // the rock: layers that differ in colour, hardness and grain
      vec3 strata(vec3 p, float gh, out vec3 dn, out float gl){ float n = texture2D(tN, vec2(p.x * .030, p.y * .012)).r - .5, n2 = texture2D(tN, vec2(p.x * .11, p.y * .05) + .3).g - .5, y = p.y + p.x * .085 + 2.6 * n + .5 * n2, dep = gh - p.y; float rh; vec3 tx = rockCol(vec3(p.xy, p.z * .2), vec3(0., 0., 1.), dn, rh, .85); float l = clamp(dot(tx, vec3(.45, .45, .1)) * 3.1, .25, 1.75);
        vec3 c = vec3(.400, .385, .345); float k, hard = 1.;                                                                             // pale limestone
        #define BED(a, col, h) k = smoothstep(a + .09, a - .09, y); c = mix(c, col, k); hard = mix(hard, h, k);
        BED(-5.2, vec3(.150, .165, .180), .5) BED(-6.4, vec3(.345, .315, .270), 1.) BED(-11.5, vec3(.215, .245, .260), .7) BED(-15.2, vec3(.360, .300, .245), .9) BED(-16.6, vec3(.130, .145, .160), .5) BED(-21.5, vec3(.300, .305, .300), 1.) BED(-27.0, vec3(.185, .215, .235), .7) BED(-31.0, vec3(.330, .285, .245), .9) BED(-34.5, vec3(.205, .212, .226), 1.2)
        float lam = texture2D(tN, vec2(y * .034 + .11, y * .41)).b * .6 + texture2D(tN, vec2(p.x * .02, y * 1.3)).r * .4; c *= mix(1., .62 + .78 * lam, .9 / hard * .8); c *= mix(vec3(1.), vec3(1.05, .99, .92), texture2D(tN, p.xy * .07).b);
        c *= mix(1., .265 / dot(c, vec3(.213, .715, .072)), uRush);                                                                        // at full speed the layers keep their colours but not their light and dark, or the whole picture flickers (tools/flash.py)
        float cr = abs(texture2D(tN, vec2(p.x * .09 + y * .02, p.y * .028)).g - .5); l *= mix(1., .62, smoothstep(.012, .002, cr) * smoothstep(.45, .6, texture2D(tN, p.xy * .02 + .7).g) * .8);
        // soil with stones on top
        float s1 = smoothstep(1.55, 1.05, dep + .9 * n2), s0 = smoothstep(.34, .20, dep + .18 * n2); vec2 g = p.xy * 5.2 + n2; vec2 ic = floor(g); float dm = 9.; vec2 id = vec2(0.); if (s1 > .01) for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 o = ic + vec2(float(i), float(j)), q = o + .5 + .32 * vec2(h21(o) - .5, h21(o + 7.) - .5) * 2.; float r = .18 + .30 * h21(o + 3.); vec2 dd = (g - q) * vec2(1., 1.25); float e = length(dd) - r; if (e < dm){ dm = e; id = o; dn = mix(dn, vec3(dd / r * .8, 0.), s1 * step(e, 0.)); } }
        vec3 soil = mix(vec3(.155, .130, .100), vec3(.245, .215, .170), texture2D(tN, p.xy * .5).g) * (.7 + .5 * l), st = mix(vec3(.30, .30, .29), vec3(.42, .39, .34), h21(id + 11.)) * (.75 + .5 * l); soil = mix(soil, st, smoothstep(.02, -.04, dm)); soil *= 1. - .45 * smoothstep(.10, .0, abs(dm)); c = mix(c * l, soil, s1); c = mix(c, vec3(.060, .050, .034) * (.6 + 1.0 * texture2D(tN, p.xy * 1.7).g), s0); gl = 0.; return c; }
      vec3 wallCol(vec3 p, vec3 N, float kind, out vec3 dn){ float rh; if (kind < .5) { dn = vec3(0.); float a = atan(p.x - XD, -p.z), s = texture2D(tN, vec2(a * .22, p.y * .09)).g; vec3 c = vec3(.215, .25, .275) * (.80 + .35 * s); float fl = abs(fract(p.y / 2.5) - .5) * 2.5; c *= 1. - .5 * smoothstep(.035, .012, fl); c *= 1. + .25 * smoothstep(.10, .05, fl) * smoothstep(.03, .05, fl); return c; }      // steel plates with a seam every 2.5 m
        vec3 c = rockCol(p * .9, N, dn, rh, 1.); c *= vec3(.96, 1., 1.06); return c * 1.15; }
      void main(){
        vec3 ro = vW, rd = normalize(vW - cameraPosition), P = ro; vec4 hx = texture2D(tH, vec2((ro.x + 24.) / 48., (ro.z + 8.) / 16.)); float gh = hx.r, wl = hx.g; if (abs(ro.x - XD) < 2.6) wl *= uFun; vec3 col; vec3 sunC = vec3(1.27, 1.18, 1.05) * uDay, amb = vec3(.30, .36, .44);
        float dv = voids(ro), dg = gh - ro.y; bool air = dg < 0.; if (air && ro.y > (dPipe(ro) < 0. ? max(wl, -1.05 * uFun) + .07 + .06 * (texture2D(tN, vec2(ro.x * .5 + uT * .2, uT * .31)).r - .5) : wl) && dShell(ro) > 0.) discard;
        float shell = min(dShell(ro), dMainShell(ro)), px = length(vec2(dFdx(ro.x), dFdy(ro.y))) * .7 + 1e-4;
        if (dv > 0. && !(air && shell > 0.)) {                                                                                                  // ---- solid: rock, concrete, steel
          vec3 dn = vec3(0.); float gl = 0.; if (shell < .0) { float h = abs(fract((ro.x + ro.y) * 26.) - .5) * 2.; float w = clamp(px * 52., .0, .5); col = mix(vec3(.37, .39, .405), vec3(.17, .185, .195), smoothstep(.34 + w, .34 - w, h) * (1. - smoothstep(.004, .012, px)) + .35 * smoothstep(.004, .012, px)); dn = vec3(0.); }
          else { col = strata(ro, gh, dn, gl); float dp = length(ro.xz - vec2(XD, 0.)) - rBell(ro.y) - TH, dr = dRiser(ro), g2 = texture2D(tN, ro.xy * 1.9).g; float coll = min(max(dp - .34, max(mix(-.9, -3.1, uBell) - ro.y, ro.y - YB + .02)), max(dr - .30, max(YL - 2.6 - ro.y, ro.y - YL - .35)));          // concrete round the bell mouth and the top of the second shaft
            if (ro.y > uPipe - .1) coll = min(coll, max(dp - .11, ro.y + 2.9));
            float cm = uBell > .01 ? smoothstep(px, -px, coll) : 0.; if (cm > 0.) { vec2 g = ro.xy * 15. + .6 * (texture2D(tN, ro.xy * .9).rg - .5); float s = h21(floor(g)), e = length(fract(g) - .5 - .55 * (vec2(h21(floor(g) + 2.), h21(floor(g) + 9.)) - .5)) - .06 - .20 * s * s; vec3 cc = vec3(.315, .315, .305) * (.86 + .28 * texture2D(tN, ro.xy * .8).g); cc = mix(cc, mix(vec3(.28, .29, .30), vec3(.52, .49, .45), h21(floor(g) + 5.)), smoothstep(.05, -.03, e) * .55 * (1. - smoothstep(.01, .04, px))); col = mix(col, cc, cm * step(.01, uBell)); dn *= 1. - .8 * cm; }
            float rim = min(dv, 9.); if (ro.y < -5.) { col *= mix(1.45, 1., smoothstep(.0, .05 + px, rim)); col *= mix(.80, 1., smoothstep(.05, .9, rim)); } }
          vec3 N = normalize(vec3(0., 0., 1.) + dn * 1.15); float dd = mix(1., .74, smoothstep(-2., -26., ro.y)); col *= (sunC * max(dot(N, normalize(uSun + vec3(-.5, .25, .30))), 0.) + amb) * dd; }
        else {                                                                                                                                  // ---- a hole: follow the ray to its back wall
          float t = 0., s = 0.; for (int i = 0; i < 30; i++) { s = -sdA(ro + rd * t); if (s < .008 + .002 * t) break; t += max(s * .92, .012); if (t > 11.) break; } P = ro + rd * t;
          float pd = dPipe(P - rd * .03), kind = pd < .03 && P.y > uPipe - .02 ? 0. : 1.; float pool = air ? 1. : smoothstep(-15., -3.5, P.y);          // daylight from above fades with the depth
          vec2 e = vec2(.03, -.03); vec3 N = kind < .5 ? normalize(vec3(XD - P.x, 0., -P.z) + 1e-5) : vec3(0.); if (kind > .5) N = -normalize(e.xyy * sdA(P + e.xyy) + e.yyx * sdA(P + e.yyx) + e.yxy * sdA(P + e.yxy) + e.xxx * sdA(P + e.xxx) + 1e-6);
          vec3 dn; vec3 w = wallCol(P, N, kind, dn); vec3 Nb = normalize(N + dn * 1.0); float ao = clamp(-sdA(P + N * .5) / .5, 0., 1.), ao2 = clamp(-sdA(P + N * 1.6) / 1.6, 0., 1.); float dz = exp(-max(0., ro.z - P.z) * .16);
          vec3 L1 = normalize(vec3(-.35, .55, .75)); float dayl = exp(min(0., P.y) * .16); vec3 lit = w * (vec3(1.05, 1.02, .98) * (.22 + .85 * max(dot(Nb, L1), 0.)) * (.35 + .65 * ao) * (.45 + .55 * ao2) * dz + vec3(.20, .30, .36) * (.5 + .5 * Nb.y) * ao);
          lit = mix(lit, w * (sunC * .55 + amb), .6 * pool);
          // what fills it: water up to a level, air above
          float inP = min(dPipe(ro), 1.) < 0. ? 1. : 0., top = inP > .5 ? max(wl, -1.05 * uFun) + .07 + .06 * (texture2D(tN, vec2(ro.x * .5 + uT * .2, uT * .31)).r - .5) : air ? wl : (ro.x > ${f(CH.x1 + .8)} || ro.y > -30. ? (ro.y > LIPY ? uRw : 99.) : uLev); if (dMain(ro) < 0.) top = -99.; top += (ro.x < ${f(CH.x1 + .8)} && ro.y < -30. && !air ? 1. : 0.) * .035 * sin(ro.x * 2.1 - uT * 1.7) * sin(ro.x * 3.7 + uT * 1.1);
          float tc = abs(rd.y) > 1e-4 ? (top - ro.y) / rd.y : 1e5; bool under = ro.y < top; float Lw, La = 0., surf = -1.; if (under) { Lw = tc > 0. ? min(t, tc) : t; La = t - Lw; if (tc > 0. && tc < t) surf = tc; } else { La = tc > 0. ? min(t, tc) : t; Lw = t - La; if (tc > 0. && tc < t) surf = tc; }
          col = lit; vec3 sig = vec3(1.05, .52, .27) * (air ? 1.3 : inP > .5 ? 2.1 : ro.x > XR - 1.6 && ro.y > LIPY ? 1.5 : .66); vec3 Sc = mix(vec3(.009, .052, .150), vec3(.018, .088, .205), mix(inP * .8, .5, pool)); Sc *= mix(1., .62 + .6 * exp(-abs(ro.y) * .05), 1. - inP);
          float fl = 0.;                                                                                                                       // the water moves: streaks that travel with it
          if (Lw > 0.) { vec3 q = ro + rd * min(Lw, .35), q2 = ro + rd * min(Lw, .9); float a, b; 
            if (inP > .5) { a = texture2D(tN, vec2(q.x * .55, (q.y + uX) * .085)).b; b = texture2D(tN, vec2(q2.x * 1.3 + .4, (q2.y + uX) * .17)).g; fl = smoothstep(.46, .80, a * .6 + b * .4) * (.34 + .5 * uFoam * exp(ro.y * .12)); }
            else if (ro.x > XR - 1.6 && ro.y > LIPY - .2 && (ro.x > ${f(CH.x1 + .8)} || ro.y > -30.)) { a = texture2D(tN, vec2(q.x * .42, (q.y - uXr) * .10)).b; b = texture2D(tN, vec2(q2.x * 1.0 + .4, (q2.y - uXr) * .19)).g; fl = smoothstep(.50, .84, a * .6 + b * .4) * .42; }
            else if (!air) { a = texture2D(tN, vec2((q.x - uXr * .8) * .10, q.y * .42 + .1 * sin(q.x))).b; b = texture2D(tN, vec2((q2.x - uXr * .8) * .19, q2.y * .8)).g; fl = smoothstep(.52, .84, a * .6 + b * .4) * .30; }
            else { a = texture2D(tN, q.xy * vec2(.21, .30) + vec2(-uT * .10, uT * .05)).g; fl = smoothstep(.5, .9, a) * .09; } }
          // the far wall, through the water or the air in front of it
          vec3 ex = exp(-sig * Lw); if (!under) { col = col * ex + Sc * (1. - ex); } if (surf > 0. && !air) { vec3 sp = ro + rd * surf; float rp = texture2D(tN, sp.xz * .55 + vec2(-uXr * .25, uT * .05)).r - .5 + .5 * (texture2D(tN, sp.xz * 1.9 + uT * .11).g - .5), fr = mix(.05, .75, pow(1. - min(1., abs(rd.y)), 3.)); vec3 rf = mix(vec3(.20, .21, .22), uCrim * .55, .55 * uAir * step(ro.x, CH1) * step(ro.y, -30.)) * (1. + 1.6 * rp); col = mix(col, rf, clamp(fr + rp * .35, 0., .9)); }
          if (under) { col = mix(col, vec3(.16, .25, .30), surf > 0. && !air ? .55 : 0.); if (air && surf > 0.) col = vec3(.20, .34, .46); col = col * ex + Sc * (1. - ex); }
          col += vec3(.17, .235, .30) * fl * (inP > .5 ? 1. : .8); col += vec3(.008, .045, .12) * uGlowW * (inP < .5 && !air && (ro.x > ${f(CH.x1 + .8)} || ro.y > -30.) ? 1. : 0.);
          float ca = (!air && inP < .5 && ro.x < ${f(CH.x1 + .8)} && ro.y < -30. && La > 0.) ? uAir : 0.; if (ca > 0.) { float n = texture2D(tN, ro.xy * .16 + vec2(uT * .020, -uT * .013)).r; float top2 = smoothstep(-43.6, -39.8, ro.y); if (under) ca *= .25; float k = ca * (1. - exp(-La * .11)) * (.35 + 1.1 * n) * (.55 + .75 * top2); vec3 hz = uCrim * (.50 + .4 * n); if (dMain(ro) < 0.) { k = .80 * ca; hz = uCrim * (.55 + .45 * smoothstep(.13, .0, abs(ro.x - XA))); } col = mix(col * mix(vec3(1.), vec3(1.12, .74, .70), ca * .8), hz, clamp(k, 0., .9)); }
          if (!under || surf > 0.) {} if (top > -90. && top < 50.) { float ln = abs(ro.y - top); col = mix(col, vec3(.72, .86, .92), smoothstep(.030 + px, .006, ln) * .75); }                                    // the water line on the cut itself
        }
        if (any(isnan(col))) col = vec3(.1); vec4 cp = projectionMatrix * viewMatrix * vec4(P, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.); gl_FragColor = vec4(col, 1.); }` });
  // tiles, so that no corner of the sheet ever crosses the camera's plane
  const g = new THREE.PlaneGeometry(64, 62, 32, 31); g.translate(0, -25, 0); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 0; mesh.visible = false; mesh.name = 'section';
  return { mesh, U, tH, set(c) { mesh.visible = c !== null; if (c !== null) { mesh.position.z = c; U.uC.value = c; } } };
}
