// scenes/3d/lib/ram.js -- the hydraulic ram: green enamelled castings with brass valves, baked by tools/castings.py.
// Every casting is a back half and a mirrored front half; `cut` slides a plane through the front halves until the machine
// stands open on z = 0, where the cut face is drawn from a distance map (sharp at any size, hatched like a drawing).
//   loadRam() -> data;   buildRam(data, { env }) -> { group, parts, U, pose(state) }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from './common.js';

export async function loadRam() {
  const get = async (n) => { const [h, b] = await Promise.all([fetch(`/assets/ram/${n}.json`).then((r) => r.json()), fetch(`/assets/ram/${n}.bin`).then((r) => r.arrayBuffer())]); return { h, b }; };
  const [parts, flow] = await Promise.all([get('parts'), get('flow')]);
  return { parts, flow, plan: parts.h.plan };
}
const RED = '#C1121F';

// ---------------------------------------------------------------- materials
export function makeMaterials(env) {
  const U = { uCut: { value: 1 }, uAge: { value: 0 }, uDim: { value: 0 } };
  const cutHead = 'varying vec3 vWZ; uniform float uCut;';
  const enamel = (front) => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#0c3a29', roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.16, side: front ? THREE.DoubleSide : THREE.FrontSide });
    return patch(m, { uniforms: U,
      vHead: 'attribute vec4 aSkin; varying vec4 vSk; varying vec3 vOP; varying vec3 vON;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vSk = aSkin; vOP = position; vON = normal;' },
      fHead: `varying vec4 vSk; varying vec3 vOP; varying vec3 vON; uniform float uCut, uAge, uDim; float gBare = 0., gWet = 0., gMoss = 0., gFine = 0.;`,
      frag: {
        '#include <color_fragment>': `#include <color_fragment>
          ${front ? 'if (-vOP.z > uCut) discard;' : ''}
          { float fw = length(dFdx(vOP)) + length(dFdy(vOP)); vec3 q = vOP * vec3(1., 1., ${front ? '-1.' : '1.'}) + 3.7;
            float n1 = vnoise3(q * 9.), n2 = vnoise3(q * 46.), n3 = mix(vnoise3(q * 190.), .5, smoothstep(.0015, .004, fw));
            vec3 g = diffuseColor.rgb * (.82 + .30 * n1) * (.93 + .14 * n3);
            float edge = vSk.g + .30 * (n2 - .5) + .22 * (n3 - .5); float worn = .74 - .22 * uAge;
            float chip = smoothstep(worn, worn + .05, edge), prim = smoothstep(worn - .09, worn - .03, edge);
            g = mix(g, vec3(.020, .040, .032), prim * .8); g = mix(g, mix(vec3(.30, .30, .29), vec3(.20, .085, .035), smoothstep(.35, .7, n2) * (.35 + .6 * uAge)), chip); gBare = chip;
            float dirt = smoothstep(.75, .25, vSk.r); g *= mix(1., .38, dirt * (.55 + .45 * n2));
            float up = smoothstep(.35, .95, vON.y); float mo = uAge * smoothstep(.40, .62, n1 * .55 + n2 * .35 + up * .28 + dirt * .30 - .12);
            g = mix(g, mix(vec3(.055, .105, .018), vec3(.16, .23, .045), n3), mo); gMoss = mo; gFine = n3;
            // the wet inside: dark cast iron
            gWet = vSk.b; vec3 iron = mix(vec3(.085, .092, .098), vec3(.15, .15, .15), n2) * mix(.65, 1.1, n1); g = mix(g, iron, gWet); g *= mix(.35, 1., vSk.r);
            diffuseColor.rgb = g * (1. - .72 * uDim); }`,
        '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor + .12 * (gFine - .5), .5, gBare); roughnessFactor = mix(roughnessFactor, .55, gWet); roughnessFactor = mix(roughnessFactor, .95, gMoss);`,
        '#include <metalnessmap_fragment>': '#include <metalnessmap_fragment>\n metalnessFactor = mix(0., .75, gBare * (1. - gWet)); metalnessFactor *= 1. - gMoss;',
        '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
          { float fw = length(dFdx(vOP)) + length(dFdy(vOP)); vec3 q = vOP * 120.; float e = .35; float k = .05 * smoothstep(.006, .001, fw) * mix(1., 2.4, gWet);
            float a = vnoise3(q); vec3 gr = vec3(vnoise3(q + vec3(e, 0., 0.)) - a, vnoise3(q + vec3(0., e, 0.)) - a, vnoise3(q + vec3(0., 0., e)) - a) / e; normal = normalize(normal - k * (viewMatrix * vec4(gr, 0.)).xyz); }`,
        '#include <clearcoat_normal_fragment_maps>': '#include <clearcoat_normal_fragment_maps>\n clearcoatNormal = normalize(mix(clearcoatNormal, normal, .4));',
        '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\n material.clearcoat *= (1. - gBare) * (1. - gWet) * (1. - gMoss) * (1. - .5 * uAge);',
      } });
  };
  const metal = (o, front, kind) => patch(new THREE.MeshStandardMaterial({ metalness: 1, ...o, side: front ? THREE.DoubleSide : THREE.FrontSide }), { uniforms: U,
    vHead: 'varying vec3 vOP; varying vec3 vMW;', vert: { '#include <begin_vertex>': `#include <begin_vertex>
      vOP = position; vec4 mw = vec4(position, 1.);
      #ifdef USE_INSTANCING
        mw = instanceMatrix * mw;
      #endif
      vMW = mw.xyz;` },
    fHead: 'varying vec3 vOP; varying vec3 vMW; uniform float uCut, uAge, uDim; float gT = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
        ${front === 'mirror' ? 'if (-vOP.z > uCut) discard;' : front ? 'if (vMW.z > uCut) discard;' : ''}
        { float n1 = vnoise3(vMW * 17. + 5.), n2 = vnoise3(vMW * 90.); gT = smoothstep(.45, .8, n1 * .7 + n2 * .3 + .30 * uAge);
          diffuseColor.rgb *= mix(vec3(1.), ${kind !== 'steel' ? 'mix(vec3(.62, .50, .40), vec3(.35, .55, .45), uAge)' : 'mix(vec3(.62), vec3(.55, .30, .18), uAge)'}, gT); diffuseColor.rgb *= 1. - .80 * uDim * ${kind === 'valve' ? '0.' : '1.'}; }`, ...(kind === 'valve' ? { '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .55 * uDim;' } : {}),
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + gT * .28, .05, 1.);' } });
  const brassO = { color: '#c08a42', roughness: 0.24 }, steelO = { color: '#9aa0a4', roughness: 0.36 }, zincO = { color: '#aeb4b8', roughness: 0.42 };
  const M = { U, enamel: enamel(false), enamelF: enamel(true), brass: metal(brassO, false, 'brass'), valve: metal({ ...brassO, side: 0 }, false, 'valve'), brassF: metal(brassO, true, 'brass'), brassM: metal(brassO, 'mirror', 'brass'), steel: metal(steelO, false, 'steel'), steelF: metal(steelO, true, 'steel'), zinc: metal(zincO, false, 'steel'), zincF: metal(zincO, true, 'steel'),
    rubber: new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.7 }), red: new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.1 }) };
  for (const m of Object.values(M)) if (m.isMaterial && env) m.envMap = env;
  return M;
}

/** the machined cut face of a casting, from its distance map */
function capMaterial(part, bin, range, tintHex, U) {
  const [o, n] = part.sdf, tex = new THREE.DataTexture(new Uint8Array(bin, o, n), part.sw, part.sh, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return patch(new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.40, metalness: 0.35 }), { uniforms: { ...U, uSdf: { value: tex }, uTx: { value: new THREE.Vector2(1 / part.sw, 1 / part.sh) } },
    vHead: 'varying vec2 vU; varying vec2 vP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vU = uv; vP = position.xy;' },
    fHead: `varying vec2 vU; varying vec2 vP; uniform sampler2D uSdf; uniform vec2 uTx; uniform float uCut, uDim; float sd(vec2 u){ return (texture2D(uSdf, u).r - .5) * ${(range * 2).toFixed(4)}; }`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        float dE = sd(vU); if (dE > 0.) discard;
        { float fw = length(dFdx(vP)) + length(dFdy(vP)); float s = (vP.x + vP.y) / .0125; float a = abs(fract(s) - .5) * .0125; float ln = smoothstep(.0011 + fw * .5, .0004, .00625 - a) * smoothstep(.009, .003, fw);
          diffuseColor.rgb *= 1. - .34 * ln * smoothstep(.0, -.002, dE); float br = vnoise(vec2(vP.x + vP.y, (vP.x - vP.y) * .06) * 900.); diffuseColor.rgb *= .95 + .10 * mix(br, .5, smoothstep(.0008, .002, fw));
          diffuseColor.rgb *= mix(.55, 1., smoothstep(0., -.0016, dE)); diffuseColor.rgb *= 1. - .55 * uDim; }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec2 g = vec2(sd(vU + vec2(uTx.x, 0.)) - sd(vU - vec2(uTx.x, 0.)), sd(vU + vec2(0., uTx.y)) - sd(vU - vec2(0., uTx.y))); float l = length(g) + 1e-6; normal = normalize(normal + (viewMatrix * vec4(g / l, 0., 0.)).xyz * .8 * smoothstep(-.0022, -.0006, dE)); }`,
      '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .10;' } });
}

// ---------------------------------------------------------------- small turned parts
const BACK = [Math.PI / 2, Math.PI], FRONT = [-Math.PI / 2, Math.PI], FULL = [0, Math.PI * 2];
const lathe = (pts, seg = 72, arc = FULL) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, arc[0], arc[1]);
const hard = (pts) => { const o = []; for (let i = 0; i < pts.length; i++) { o.push(pts[i]); if (i && i < pts.length - 1) o.push([pts[i][0] + 1e-6, pts[i][1] + 1e-6]); } return o; };
/** turn a profile with small bevels at its corners (crisp machined edges that still catch the light) */
export function turned(pts, bev = 0.0016, seg = 72, arc = FULL) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]]; const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), k = Math.min(bev, lu * .4, lv * .4);
    o.push([b[0] + u[0] / lu * k, b[1] + u[1] / lu * k], [b[0] + v[0] / lv * k, b[1] + v[1] / lv * k]); }
  o.push(pts[pts.length - 1]);
  const flat = lathe(o, seg, arc).toNonIndexed(); flat.computeVertexNormals();
  // smooth round the axis, flat along the profile: recompute normals from the segment's slope
  const p = flat.attributes.position, n = flat.attributes.normal; for (let i = 0; i < p.count; i += 3) { let nx = 0, ny = 0; for (let j = 0; j < 3; j++) { const x = p.getX(i + j), z = p.getZ(i + j), r = Math.sqrt(x * x + z * z) || 1; const nr = n.getX(i + j) * x / r + n.getZ(i + j) * z / r; nx += nr; ny += n.getY(i + j); } const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (let j = 0; j < 3; j++) { const x = p.getX(i + j), z = p.getZ(i + j), r = Math.sqrt(x * x + z * z); if (r > 1e-5) n.setXYZ(i + j, nx * x / r, ny, nx * z / r); else n.setXYZ(i + j, 0, Math.sign(ny) || 1, 0); } }
  return flat;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
export const join = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; }), false);
function boltGeo(len, s = 1) {                                             // along +y: the head sits above y = 0, the nut below y = -len
  const hex = (r, h, y) => { const g = turned([[0, y], [r, y], [r, y + h], [0, y + h]], .0014, 6); g.computeVertexNormals(); return g; };
  return join([turned([[0, 0], [.0195 * s, 0], [.0195 * s, .003 * s], [0, .003 * s]], .0006, 24), hex(.0155 * s, .0125 * s, .003 * s), turned([[0, -len - .003 * s], [.0195 * s, -len - .003 * s], [.0195 * s, -len], [0, -len]], .0006, 24), hex(.0155 * s, .013 * s, -len - .016 * s), turned([[0, -len - .026 * s], [.0078 * s, -len - .026 * s], [.0078 * s, -len - .012 * s]], .001, 14)]);
}
/** a ring of bolts through a flange pair: two instanced halves (behind and in front of the cut) */
function boltRing(M, { c, axis, R, n, len, s = 1, mat = 'steel' }) {
  const g = new THREE.Group(), geo = boltGeo(len, s), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis), sets = [[], []];
  const u = Math.abs(axis.y) > .5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), w = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, p = new THREE.Vector3(...c).addScaledVector(u, Math.cos(a) * R).addScaledVector(w, Math.sin(a) * R); sets[p.z > 0 ? 1 : 0].push(new THREE.Matrix4().compose(p, q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7)), new THREE.Vector3(1, 1, 1))); }
  sets.forEach((L, k) => { const m = new THREE.InstancedMesh(geo, M[mat], L.length); L.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.userData.front = k === 1; g.add(m); });
  return g;
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), NX = new THREE.Vector3(-1, 0, 0);

// ---------------------------------------------------------------- the machine
export function buildRam(data, { env = null } = {}) {
  const { h, b } = data.parts, plan = h.plan, M = makeMaterials(env), group = new THREE.Group(), parts = {}, fronts = [];
  const NX_ = plan.neckX, BX = plan.bowlX;
  const casting = (name, { skin = 'enamel', cap = '#c9ccce' } = {}) => {
    const p = h.parts[name], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, ...p.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, ...p.nor), 4, true)); g.setAttribute('aSkin', new THREE.BufferAttribute(new Uint8Array(b, ...p.ao), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, ...p.idx), 1));
    const G = new THREE.Group(), bk = new THREE.Mesh(g, M[skin]), fr = new THREE.Mesh(g, skin === 'enamel' ? M.enamelF : M.brassM); fr.scale.z = -1; fr.userData.front = true;
    const [x0, y0, x1, y1] = p.rect, pl = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), cp = new THREE.Mesh(pl, capMaterial(p, b, h.sdfRange, cap, M.U)); cp.userData.cap = true;
    for (const m of [bk, fr]) { m.castShadow = m.receiveShadow = true; } cp.receiveShadow = true; G.add(bk, fr, cp); parts[name] = G; group.add(G); return G;
  };
  /** a turned part made as two halves, so it opens with the castings; `cutPts` = its section, drawn flat on z = 0 */
  const halved = (G, geoFn, mat, front = mat + 'F') => { const a = new THREE.Mesh(geoFn(BACK), M[mat]), c = new THREE.Mesh(geoFn(FRONT), M[front]); c.userData.front = true; for (const m of [a, c]) { m.castShadow = m.receiveShadow = true; G.add(m); } };
  const BR = '#d2a765';
  casting('tee'); casting('box'); casting('seat', { skin: 'brass', cap: BR }); casting('dome'); casting('bowl'); casting('wseat', { skin: 'brass', cap: BR }); casting('gate'); casting('lid');
  { const g = casting('blade', { skin: 'brass', cap: BR }); g.children[2].position.z = 0.0004; }
  const HX = Math.PI / 2;
  // bolts belong to the part that arrives with them
  parts.tee.add(boltRing(M, { c: [-.431, 0, 0], axis: X, R: .138, n: 8, len: .058 }));
  const right = () => boltRing(M, { c: [.229, 0, 0], axis: X, R: .138, n: 8, len: .058 }); parts.bowl.add(right()); parts.gate.add(right());
  parts.lid.add(boltRing(M, { c: [NX_, .236, 0], axis: Y, R: .138, n: 8, len: .055 }));
  parts.box.add(boltRing(M, { c: [NX_, .278, 0], axis: Y, R: .147, n: 8, len: .097, s: .9 }));
  parts.dome.add(boltRing(M, { c: [NX_, .468, 0], axis: Y, R: .1965, n: 12, len: .056, s: .72, mat: 'brass' }));
  // the dome's riveted band and hoops
  { const s = new THREE.SphereGeometry(.0068, 12, 8), L = [[], []]; for (let i = 0; i < 28; i++) { const a = (i + .5) / 28 * Math.PI * 2, z = Math.sin(a) * .196; L[z > 0 ? 1 : 0].push(new THREE.Matrix4().makeTranslation(NX_ + Math.cos(a) * .196, .515, z)); } L.forEach((l, k) => { const m = new THREE.InstancedMesh(s, M.brass, l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.userData.front = k === 1; m.castShadow = true; parts.dome.add(m); }); }
  const hoop = (G, x, y, R, w = .011, t = .0045) => halved(G, (arc) => at(turned([[R - .002, y - w], [R + t, y - w], [R + t, y + w], [R - .002, y + w]], .0018, 80, arc), x, 0, 0), 'brass');
  hoop(parts.dome, NX_, .565, .186); hoop(parts.dome, NX_, .995, .186); hoop(parts.bowl, BX, .205, .168); hoop(parts.bowl, BX, -.045, .168); hoop(parts.box, NX_, .392, .134, .007);

  // the check valve: a brass disc on a stem, with a rubber face
  const check = new THREE.Group(); { const y = plan.seatHi; const d = new THREE.Mesh(join([turned([[0, y + .003], [.077, y + .003], [.077, y + .011], [.030, y + .015], [.024, y + .024], [0, y + .024]]), turned([[0, y - .118], [.0085, y - .118], [.0085, y + .040], [0, y + .040]], .001, 24), turned([[0, y - .118], [.0155, y - .118], [.0155, y - .104], [0, y - .104]], .001, 6), turned([[0, y + .024], [.0165, y + .024], [.0165, y + .036], [0, y + .036]], .001, 6)]).translate(NX_, 0, 0), M.valve); const r = new THREE.Mesh(turned([[0, y - .002], [.073, y - .002], [.075, y + .003], [0, y + .003]]).translate(NX_, 0, 0), M.rubber); for (const m of [d, r]) { m.castShadow = m.receiveShadow = true; check.add(m); } } parts.check = check; group.add(check);

  // the waste valve: disc under its seat, stem through the yoke, a brass weight on top
  const waste = new THREE.Group(); { const g = [turned([[0, .240], [.020, .240], [.030, .252], [.086, .264], [.091, .268], [.091, .278], [0, .278]]), turned([[0, .222], [.0105, .222], [.0105, .735], [0, .735]], .0015, 24), turned([[0, .226], [.0185, .226], [.0185, .240], [0, .240]], .001, 6),
      turned([[0, .600], [.060, .600], [.060, .622], [.056, .625], [.056, .631], [.060, .634], [.060, .662], [.040, .668], [.040, .682], [0, .682]], .0016, 72), turned([[0, .682], [.0185, .682], [.0185, .698], [0, .698]], .001, 6), turned([[0, .700], [.0165, .700], [.0165, .712], [0, .712]], .001, 6)];
    const m = new THREE.Mesh(join(g).translate(BX, 0, 0), M.valve), r = new THREE.Mesh(turned([[0, .278], [.089, .278], [.087, .285], [0, .285]]).translate(BX, 0, 0), M.rubber); for (const o of [m, r]) { o.castShadow = o.receiveShadow = true; waste.add(o); } } parts.waste = waste; group.add(waste);
  const yoke = new THREE.Group(); { const post = (x) => at(turned([[0, .285], [.022, .285], [.022, .296], [.0125, .300], [.0125, .520], [0, .520]], .0015, 28), x, 0, 0), cap = (x) => at(turned([[0, .548], [.018, .548], [.018, .562], [.009, .570], [0, .571]], .0015, 6), x, 0, 0);
    const pg = join([post(BX - .165), post(BX + .165)]), bar = new THREE.BoxGeometry(.372, .029, .044, 1, 1, 1).translate(BX, .533, 0);
    const round = new THREE.Shape(); round.absarc(-.165, 0, .024, HX, 3 * HX); round.absarc(.165, 0, .024, -HX, HX); const eg = new THREE.ExtrudeGeometry(round, { depth: .022, bevelEnabled: true, bevelSize: .0025, bevelThickness: .0025, bevelSegments: 2, curveSegments: 20 }).rotateX(-HX).translate(BX, .5235, 0);
    const skin = (g) => { g.setAttribute('aSkin', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 4).map((_, i) => [255, 60, 0, 255][i % 4]), 4, true)); return g; };
    for (const [g, m] of [[skin(pg), 'enamel'], [skin(eg), 'enamel'], [join([cap(BX - .165), cap(BX + .165), at(turned([[0, .514], [.026, .514], [.026, .5475], [0, .5475]], .0015, 40), BX, 0, 0)]), 'brass']]) { const o = new THREE.Mesh(g, M[m]); o.castShadow = o.receiveShadow = true; yoke.add(o); } } parts.yoke = yoke; group.add(yoke);
  { const g = boltRing(M, { c: [BX, .285, 0], axis: Y, R: .171, n: 10, len: .027, s: .62, mat: 'brass' }); parts.bowl.add(g); }

  // the gate's stem and the lever that slams it
  const stem = new THREE.Mesh(join([turned([[0, .11], [.0115, .11], [.0115, .432], [0, .432]], .001, 24)]).translate(plan.gateX, 0, 0), M.brass), lever = new THREE.Group(), LP = new THREE.Vector3(plan.gateX - .118, .505, 0);
  { const bar = new THREE.Shape(); bar.absarc(0, 0, .026, HX, 3 * HX); bar.lineTo(.62, -.011); bar.absarc(.62, 0, .011, -HX, HX); bar.lineTo(0, .026); const e = new THREE.ExtrudeGeometry(bar, { depth: .012, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -.006);
    const a = new THREE.Mesh(e, M.steel), k = new THREE.Mesh(new THREE.SphereGeometry(.036, 40, 28).translate(.665, 0, 0), M.red), c = new THREE.Mesh(turned([[0, -.024], [.014, -.024], [.014, .024], [0, .024]], .002, 28).rotateX(HX), M.brass); lever.add(a, k, c); lever.position.copy(LP); }
  const brk = new THREE.Group(); { for (const z of [-.021, .021]) { const s = new THREE.Shape(); s.moveTo(.012, 0); s.lineTo(.072, 0); s.lineTo(.022, .145); s.absarc(0, .140, .022, .2, Math.PI - .1); s.lineTo(-.012, .06); s.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 2 }).translate(LP.x, .365, z - .004), M.steel); m.castShadow = m.receiveShadow = true; brk.add(m); } }
  lever.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); stem.castShadow = true; parts.gate.add(brk, lever, stem);

  // a pressure gauge on the drive pipe
  const gauge = new THREE.Group(), needle = new THREE.Group(); { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, 512, 512); c.translate(256, 256);
    c.lineWidth = 34; c.strokeStyle = RED; c.beginPath(); c.arc(0, 0, 186, -.05 * Math.PI, .25 * Math.PI); c.stroke(); c.strokeStyle = '#1a1a1a'; c.lineCap = 'butt'; for (let i = 0; i <= 30; i++) { const a = (.75 + 1.5 * i / 30) * Math.PI, big = i % 5 === 0; c.lineWidth = big ? 9 : 4; c.beginPath(); c.moveTo(Math.cos(a) * (big ? 158 : 176), Math.sin(a) * (big ? 158 : 176)); c.lineTo(Math.cos(a) * 206, Math.sin(a) * 206); c.stroke(); } c.fillStyle = '#1a1a1a'; c.font = 'bold 40px Gelasio, Georgia, serif'; c.textAlign = 'center'; c.fillText('PRESSURE', 0, 112);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const face = new THREE.Mesh(new THREE.CircleGeometry(.082, 64).translate(0, 0, .012), new THREE.MeshStandardMaterial({ map: t, roughness: .5 }));
    const rim = new THREE.Mesh(turned([[0, -.018], [.088, -.018], [.094, -.012], [.094, .024], [.084, .026], [.081, .012]], .002, 80).rotateX(HX), M.brass), glass = new THREE.Mesh(new THREE.CircleGeometry(.083, 48).translate(0, 0, .022), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .04, transparent: true, opacity: .10, envMap: env }));
    const nd = new THREE.Shape(); nd.moveTo(-.022, -.0042); nd.lineTo(.066, -.0012); nd.lineTo(.066, .0012); nd.lineTo(-.022, .0042); nd.closePath(); needle.add(new THREE.Mesh(new THREE.ExtrudeGeometry(nd, { depth: .002, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: RED, roughness: .4 })), new THREE.Mesh(turned([[0, 0], [.0085, 0], [.0085, .005], [0, .005]], .001, 24).rotateX(HX), M.brass)); needle.position.z = .014;
    const neck = new THREE.Mesh(join([turned([[0, -.175], [.013, -.175], [.013, -.09], [0, -.09]], .001, 24), turned([[0, -.150], [.022, -.150], [.022, -.128], [0, -.128]], .0015, 6)]), M.brass); gauge.add(rim, face, needle, glass, neck); gauge.traverse((o) => { if (o.isMesh && o !== glass) o.castShadow = o.receiveShadow = true; }); } parts.gauge = gauge; gauge.position.set(-.80, .268, 0); group.add(gauge);

  // the snifter: a tiny brass nipple with a hole, on the left of the neck, just under the check valve
  const sn = new THREE.Group(); { const pr = [[.0036, 0], [.0125, 0], [.0125, .020], [.0165, .020], [.0165, .030], [.0036, .030]], y0 = .158, x0 = NX_ - .104; halved(sn, (arc) => turned(pr, .0008, 32, arc).rotateZ(HX).translate(x0, y0, 0), 'brass');
    // the cut: brass above and below a fine bore that runs on through the wall
    const flat = (pts, m, z) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); const o = new THREE.Mesh(new THREE.ShapeGeometry(sh), m); o.position.z = z; o.userData.cap = true; sn.add(o); }, bm = new THREE.MeshStandardMaterial({ color: BR, roughness: .4, metalness: .35 }), dk = new THREE.MeshStandardMaterial({ color: '#0d1216', roughness: .9 }); for (const k of [-1, 1]) flat(pr.map(([r, l]) => [x0 - l, y0 + k * r]), bm, .0004); flat([[x0 - .031, y0 - .0036], [NX_ - .0785, y0 - .0036], [NX_ - .0785, y0 + .0036], [x0 - .031, y0 + .0036]], dk, .0007); } parts.snifter = sn; group.add(sn);

  // the riser of the second pipe (its foot is a wide chamber), as halves with a drawn section
  const riser = new THREE.Group(); { const H = 3.4, out = [[.108, .21], [.165, .21], [.165, .239], [.136, .2395], [.132, .245], [.132, .345], [.094, .425], [.092, .432], [.092, H]], inn = [[.078, H], [.078, .412], [.108, .338], [.108, .21]];
    halved(riser, (arc) => at(turned([...out, ...inn], .0018, 72, arc), NX_, 0, 0), 'zinc'); for (const s of [-1, 1]) { const sh = new THREE.Shape(); [...out, ...inn].forEach(([r, y], i) => (i ? sh.lineTo(NX_ + s * r, y) : sh.moveTo(NX_ + s * r, y))); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), sectionMaterial(M)); m.userData.cap = true; m.receiveShadow = true; riser.add(m); }
    riser.add(boltRing(M, { c: [NX_, .239, 0], axis: Y, R: .147, n: 8, len: .058, s: .9 })); } parts.riser = riser; group.add(riser);

  const allFront = [], allCap = []; group.traverse((o) => { if (o.userData.front) allFront.push(o); if (o.userData.cap) allCap.push(o); });
  // the cut plane passes the front halves: hide what is wholly in front of it (bolts, rivets) as it goes by
  function setCut(z) { M.U.uCut.value = z; for (const o of allFront) { o.visible = z > (o.isInstancedMesh ? .06 : .0005); o.userData.cast ??= o.castShadow; o.castShadow = o.userData.cast && z > .15; } for (const o of allCap) o.visible = z < .299; }   // the cut face lies ready behind the front half while it opens
  return { group, parts, M, U: M.U, plan, needle, setCut,
    /** lift: 0 closed .. 1 open */
    setCheck(u) { check.position.y = plan.checkLift * u + (check.userData.dy || 0); },
    setWaste(u) { waste.position.y = -plan.wDrop * u; },
    /** gate: 0 shut .. 1 open */
    setGate(u) { const l = .172 * u; parts.blade.position.y = l; stem.position.y = l; const yp = .432 + l; lever.rotation.z = Math.atan2(yp - .008 - LP.y, .118); },
    setNeedle(u) { needle.rotation.z = (1.25 - 1.5 * u) * Math.PI; },
  };
}
let secMat = null;
/** a plain cut face (for turned pipes), hatched like the castings' */
export function sectionMaterial(M) {
  if (secMat) return secMat;
  secMat = patch(new THREE.MeshStandardMaterial({ color: '#c9ccce', roughness: .40, metalness: .35, side: THREE.DoubleSide }), { uniforms: M.U, vHead: 'varying vec2 vP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position.xy;' }, fHead: 'varying vec2 vP; uniform float uCut, uDim;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { float fw = length(dFdx(vP)) + length(dFdy(vP)); float a = abs(fract((vP.x + vP.y) / .0125) - .5) * .0125; float ln = smoothstep(.0011 + fw * .5, .0004, .00625 - a) * smoothstep(.009, .003, fw); diffuseColor.rgb *= (1. - .34 * ln) * (1. - .55 * uDim); }`,
      '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .10;' } });
  return secMat;
}
