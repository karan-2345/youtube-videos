// scenes/3d/lib/head.js -- hero heads: a man's (Tesla's by default), a girl's (girl: true) or a woman's (woman: true),
// with options { skin, hair, iris, stubble, full, bob, hide }, sculpted once at load as one signed-distance field and meshed (surface nets).
//
// Frame: the figurines' head frame (x forward, y up, z to the side; the head sits on the neck at y = 0), so the
// group simply takes the figure's head matrix. Units are the figurine's (the figure is scaled 1.1 on top).
//   face: cranium, high forehead, brow ridge, deep sockets with lids round real eyeballs, a long thin nose with
//         nostrils, high cheekbones over gaunt cheeks, lips, a narrow chin, jaw lines, neck and Adam's apple, ears
//         with a hollow;
//   skin: warm albedo with redder cheeks, nose and ears, a shaved jaw's blue-grey shadow, darker lids, mottling, pores
//         (bump), oilier T-zone, wrap lighting for the light that bleeds through skin, cavity AO baked per vertex;
//   eyes: sclera, grey-blue iris with fibres and a dark ring, pupil, a glossy cornea coat, lid shadow;
//   hair: parted in the middle and combed back to both sides (a shell over the scalp with a groove at the part),
//         strands and clumps in the shader; thick eyebrows and a neat moustache meshed the same way.
import * as THREE from 'three';
import { meshSDF } from './sdf.js';
import { patch, vnoise } from './common.js';

// ---------------------------------------------------------------- fast primitives (all take |z| where symmetric)
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
/** a tapered capsule (radius ra at a, rb at b; linear along the segment) */
function capT(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const pax = x - ax, pay = y - ay, paz = z - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  let h = (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz);
  h = h < 0 ? 0 : h > 1 ? 1 : h;
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
}
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
const sst = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };

export const EYE = [0.078, 0.171, 0.032], ER = 0.0122;          // eyeball centre (side +z) and radius
const OPEN_U = 0.0047, OPEN_L = 0.0043, RU = 0.022, RL = 0.026;  // the almond of the eye opening
function almond(dy, dz) {
  const t = dy - 0.05 * dz;                                       // the outer corner a little higher
  const d1 = Math.sqrt(dz * dz + (t + (RU - OPEN_U)) ** 2) - RU;
  const d2 = Math.sqrt(dz * dz + (t - (RL - OPEN_L)) ** 2) - RL;
  return Math.max(d1, d2);
}

// the ear: an ellipsoid in its own frame (flared out at the back, tilted back at the top) with hollows
const EAR = { c: [-0.014, 0.152, 0.079], tilt: 0.22, flare: 0.32 };
const ecT = Math.cos(EAR.tilt), esT = Math.sin(EAR.tilt); let ecF = Math.cos(EAR.flare), esF = Math.sin(EAR.flare);
function ear(x, y, az) {
  let u = x - EAR.c[0], v = y - EAR.c[1], w = az - EAR.c[2];
  // flare: rotate about y so the back edge stands out from the head
  const u1 = u * ecF + w * esF, w1 = -u * esF + w * ecF;
  // tilt back about z
  const u2 = u1 * ecT + v * esT, v2 = -u1 * esT + v * ecT;
  let d = ell(u2, v2, w1, 0, 0, 0.003, 0.019, 0.034, 0.0065);
  d = smin(d, ell(u2, v2, w1, 0.004, -0.024, 0.002, 0.009, 0.011, 0.006), 0.006);      // lobe
  d = smax(d, -ell(u2, v2, w1, 0.004, -0.006, 0.0085, 0.0095, 0.014, 0.0055), 0.0025); // concha
  d = smax(d, -ell(u2, v2, w1, -0.001, 0.014, 0.0085, 0.0105, 0.012, 0.0042), 0.002);  // the fold above it
  return d;
}

function faceGirl(x, y, az) {
  const b = Math.min(ell(x, y, az, 0.012, 0.16, 0, 0.152, 0.178, 0.125), capT(x, y, az, -0.03, -0.09, 0, 0, 0.1, 0, 0.06, 0.06));
  if (b > 0.03) return b;
  let d = ell(x, y, az, -0.012, 0.192, 0, 0.11, 0.108, 0.083);                         // a rounder, fuller cranium
  d = smin(d, ell(x, y, az, 0.03, 0.208, 0, 0.07, 0.062, 0.068), 0.024);                 // a smooth round forehead
  d = smin(d, ell(x, y, az, 0.026, 0.14, 0, 0.074, 0.064, 0.054), 0.024);                // midface
  d = smin(d, ell(x, y, az, 0.047, 0.104, 0, 0.05, 0.04, 0.038), 0.02);                  // a small mouth mass
  d = smin(d, capT(x, y, az, -0.012, 0.096, 0.044, 0.062, 0.066, 0.02, 0.012, 0.01), 0.03); // a soft short jaw
  d = smin(d, ell(x, y, az, 0.072, 0.068, 0, 0.018, 0.017, 0.019), 0.02);               // a small round chin
  d = smin(d, ell(x, y, az, 0.054, 0.128, 0.046, 0.028, 0.024, 0.022), 0.028);            // full round cheeks
  d = smin(d, capT(x, y, az, 0.097, 0.188, 0.004, 0.086, 0.19, 0.046, 0.0065, 0.005), 0.018); // a faint brow
  d = smax(d, -ell(x, y, az, EYE[0] + 0.013, EYE[1] + 0.001, EYE[2], 0.0175, 0.0145, 0.021), 0.008);
  const ex = x - EYE[0], ey = y - EYE[1], ez = az - EYE[2];
  const er = Math.sqrt(ex * ex + ey * ey + ez * ez);
  const alm = almond(ey * 0.86, ez);                                                       // a rounder, more open eye
  const lid = Math.max(Math.abs(er - (ER + 0.0022)) - 0.0017, -alm, -(ex + 0.002));
  d = smin(d, lid, 0.003);
  d = smax(d, -Math.max(alm, er - (ER + 0.0009)), 0.0009);
  // a small, short, slightly upturned nose
  d = smin(d, capT(x, y, az, 0.093, 0.176, 0, 0.113, 0.14, 0, 0.0048, 0.0068), 0.012);
  d = smin(d, ell(x, y, az, 0.1135, 0.137, 0, 0.0078, 0.0076, 0.0074), 0.01);
  d = smin(d, ell(x, y, az, 0.1005, 0.13, 0.0078, 0.0062, 0.005, 0.005), 0.01);           // wings
  d = smax(d, -ell(x, y, az, 0.1085, 0.1295, 0.0048, 0.0042, 0.0017, 0.0024), 0.0015);    // nostrils
  // small full lips
  // small full lips, at the height the skin shader paints them
  d = smin(d, ell(x, y, az, 0.093, 0.1, 0, 0.0125, 0.012, 0.02), 0.012);
  d = smin(d, ell(x, y, az, 0.0995, 0.0912, 0, 0.0066, 0.0042, 0.0135), 0.004);
  d = smin(d, ell(x, y, az, 0.097, 0.0832, 0, 0.0074, 0.0052, 0.0125), 0.005);
  d = smax(d, -ell(x, y, az, 0.104, 0.0872, 0, 0.011, 0.0008, 0.0134), 0.001);
  d = smax(d, -ell(x, y, az, 0.0905, 0.087, 0.0134, 0.003, 0.002, 0.0025), 0.0025);       // mouth corners
  // a slimmer neck, no Adam's apple
  d = smin(d, capT(x, y, az, -0.034, -0.09, 0, -0.01, 0.1, 0, 0.037, 0.037), 0.012);
  d = smin(d, ear(x, y, az), 0.005);
  return d;
}

function faceWoman(x, y, az) {
  const b = Math.min(ell(x, y, az, 0.012, 0.16, 0, 0.152, 0.178, 0.125), capT(x, y, az, -0.03, -0.09, 0, 0, 0.1, 0, 0.06, 0.06));
  if (b > 0.03) return b;
  let d = ell(x, y, az, -0.01, 0.19, 0, 0.106, 0.105, 0.08);                           // cranium
  d = smin(d, ell(x, y, az, 0.03, 0.21, 0, 0.068, 0.06, 0.066), 0.022);                 // a smooth forehead
  d = smin(d, ell(x, y, az, 0.026, 0.142, 0, 0.074, 0.066, 0.052), 0.022);               // midface
  d = smin(d, ell(x, y, az, 0.049, 0.102, 0, 0.052, 0.043, 0.038), 0.02);                // mouth mass
  d = smin(d, capT(x, y, az, -0.012, 0.094, 0.044, 0.066, 0.06, 0.017, 0.011, 0.0095), 0.027); // a soft jaw
  d = smin(d, ell(x, y, az, 0.077, 0.06, 0, 0.018, 0.018, 0.018), 0.018);               // chin
  d = smin(d, ell(x, y, az, 0.056, 0.14, 0.048, 0.025, 0.015, 0.018), 0.018);            // cheekbones
  d = smin(d, ell(x, y, az, 0.046, 0.108, 0.034, 0.036, 0.04, 0.0235), 0.03);            // soft cheeks
  d = smin(d, capT(x, y, az, 0.097, 0.188, 0.004, 0.0855, 0.191, 0.047, 0.0068, 0.0055), 0.018); // brow
  d = smax(d, -ell(x, y, az, EYE[0] + 0.013, EYE[1] + 0.001, EYE[2], 0.0175, 0.0145, 0.021), 0.008);
  const ex = x - EYE[0], ey = y - EYE[1], ez = az - EYE[2], er = Math.sqrt(ex * ex + ey * ey + ez * ez), alm = almond(ey * 1.12, ez);
  d = smin(d, Math.max(Math.abs(er - (ER + 0.0022)) - 0.0017, -alm, -(ex + 0.002)), 0.003);
  d = smax(d, -Math.max(alm, er - (ER + 0.0009)), 0.0009);
  d = smin(d, capT(x, y, az, 0.095, 0.18, 0, 0.118, 0.137, 0, 0.0052, 0.0072), 0.011);     // nose
  d = smin(d, ell(x, y, az, 0.118, 0.1335, 0, 0.0078, 0.0078, 0.0072), 0.009);
  d = smin(d, ell(x, y, az, 0.1035, 0.1255, 0.0082, 0.0065, 0.0052, 0.005), 0.01);
  d = smax(d, -ell(x, y, az, 0.112, 0.1222, 0.0051, 0.0046, 0.0017, 0.0025), 0.0015);
  d = smin(d, ell(x, y, az, 0.097, 0.1, 0, 0.013, 0.0125, 0.0215), 0.011);                // lips, fuller than the man's
  d = smin(d, ell(x, y, az, 0.1032, 0.0915, 0, 0.007, 0.0047, 0.0158), 0.004);
  d = smin(d, ell(x, y, az, 0.1005, 0.0826, 0, 0.0079, 0.0058, 0.0145), 0.005);
  d = smax(d, -ell(x, y, az, 0.108, 0.0872, 0, 0.0115, 0.0008, 0.0155), 0.001);
  d = smax(d, -ell(x, y, az, 0.094, 0.087, 0.0153, 0.0032, 0.002, 0.0026), 0.0025);
  d = smin(d, capT(x, y, az, -0.035, -0.09, 0, -0.009, 0.1, 0, 0.046, 0.045), 0.014);       // a slim neck
  return d;                                                                             // the ears are under the hair
}

// GIRL = 1 sculpts a young girl's face instead of the adult man's: a rounder, larger cranium, full cheeks, a small
// upturned nose, a small soft chin and jaw, fuller small lips, no Adam's apple, a slimmer neck and long hair
let GIRL = 0, BOB = -0.03, FULL = 0;     // GIRL = 2: an adult woman; BOB: where long hair ends; FULL: 1 = no gaunt cheeks
/** the head and neck, without hair */
export function face(x, y, z) {
  const az = Math.abs(z);
  if (GIRL === 2) return faceWoman(x, y, az);
  if (GIRL) return faceGirl(x, y, az);
  // cheap bound far from the head
  const b = Math.min(ell(x, y, az, 0.012, 0.16, 0, 0.152, 0.178, 0.125), capT(x, y, az, -0.03, -0.09, 0, 0, 0.1, 0, 0.06, 0.06));
  if (b > 0.03) return b;
  let d = ell(x, y, az, -0.008, 0.19, 0, 0.104, 0.104, 0.079);                         // cranium
  d = smin(d, ell(x, y, az, 0.03, 0.212, 0, 0.068, 0.058, 0.066), 0.02);                 // forehead
  d = smin(d, ell(x, y, az, 0.025, 0.142, 0, 0.076, 0.066, 0.052), 0.022);               // midface
  d = smin(d, ell(x, y, az, 0.05, 0.1, 0, 0.056, 0.044, 0.04), 0.018);                   // mouth mass
  d = smin(d, capT(x, y, az, -0.014, 0.09, 0.047, 0.072, 0.052, 0.016, 0.011, 0.009), 0.022); // jaw line
  d = smin(d, ell(x, y, az, 0.082, 0.056, 0, 0.021, 0.021, 0.021), 0.016);               // chin
  d = smin(d, ell(x, y, az, 0.056, 0.143, 0.05, 0.024, 0.011, 0.016), 0.012);            // cheekbones
  if (FULL) d = smin(d, ell(x, y, az, 0.046, 0.106, 0.036, 0.036, 0.04, 0.0235), 0.03);        // full cheeks
  else d = smax(d, -ell(x, y, az, 0.07, 0.104, 0.052, 0.028, 0.022, 0.009), 0.024);           // or gaunt ones
  d = smax(d, -ell(x, y, az, -0.02, 0.21, 0.084, 0.05, 0.03, 0.012), 0.02);              // temples
  d = smin(d, capT(x, y, az, 0.098, 0.189, 0.004, 0.085, 0.192, 0.048, 0.009, 0.0075), 0.016); // brow ridge
  // the socket, the lids round the eyeball and the opening between them
  d = smax(d, -ell(x, y, az, EYE[0] + 0.013, EYE[1] + 0.001, EYE[2], 0.0175, 0.0145, 0.021), 0.008);
  const ex = x - EYE[0], ey = y - EYE[1], ez = az - EYE[2];
  const er = Math.sqrt(ex * ex + ey * ey + ez * ez);
  const alm = almond(ey * (FULL ? 1.22 : 1), ez);
  const lid = Math.max(Math.abs(er - (ER + 0.0022)) - 0.0017, -alm, -(ex + 0.002));
  d = smin(d, lid, 0.003);
  d = smax(d, -Math.max(alm, er - (ER + 0.0009)), 0.0009);
  // nose: a long straight bridge, a narrow tip, the wings and nostrils
  d = smin(d, capT(x, y, az, 0.096, 0.182, 0, 0.124, 0.134, 0, 0.0066, 0.0082), 0.01);
  d = smin(d, ell(x, y, az, 0.1232, 0.1302, 0, 0.0082, 0.0086, 0.0078), 0.009);           // tip
  d = smin(d, capT(x, y, az, 0.1205, 0.1235, 0, 0.108, 0.1135, 0, 0.0032, 0.0028), 0.006); // columella
  d = smin(d, ell(x, y, az, 0.107, 0.1215, 0.0088, 0.0072, 0.0058, 0.0055), 0.011);       // wings
  d = smax(d, -ell(x, y, az, 0.1155, 0.1162, 0.0056, 0.0052, 0.0019, 0.0028), 0.0015);    // nostrils
  // the folds from the nose to the mouth corners
  d = smax(d, -capT(x, y, az, 0.103, 0.125, 0.023, 0.095, 0.09, 0.029, 0.0013, 0.0008), 0.0035);
  // upper lip, lips and the line of the mouth
  d = smin(d, ell(x, y, az, 0.101, 0.1, 0, 0.0135, 0.013, 0.023), 0.01);
  d = smin(d, ell(x, y, az, 0.107, 0.0915, 0, 0.0072, 0.0046, 0.0175), 0.004);
  d = smin(d, ell(x, y, az, 0.1035, 0.0825, 0, 0.0082, 0.0056, 0.0158), 0.005);
  d = smax(d, -ell(x, y, az, 0.112, 0.0872, 0, 0.012, 0.0009, 0.0172), 0.001);
  d = smax(d, -ell(x, y, az, 0.097, 0.087, 0.0168, 0.0035, 0.0022, 0.0028), 0.0025);     // mouth corners
  // neck and Adam's apple
  d = smin(d, capT(x, y, az, -0.036, -0.09, 0, -0.008, 0.1, 0, FULL ? 0.055 : 0.044, FULL ? 0.053 : 0.044), FULL ? 0.016 : 0.008);
  if (!FULL) d = smin(d, ell(x, y, az, 0.03, 0.026, 0, 0.0095, 0.014, 0.0095), 0.008);
  // ears
  d = smin(d, ear(x, y, az), 0.005);
  return d;
}

// ---------------------------------------------------------------- hair over the scalp
// the hairline as a height round the head (angle from the front, about the cranium's centre)
const HL = [[0, 0.262], [0.5, 0.247], [0.78, 0.224], [0.98, 0.205], [1.08, 0.145], [1.22, 0.145], [1.32, 0.18], [1.9, 0.18], [2.3, 0.13], [3.2, 0.095]];
function hairline(th) {
  if (GIRL === 2 && th > 0.86) return 0.215 + (0.085 - 0.215) * sst(0.86, 1.25, th);      // a woman's hair falls over the ears
  for (let i = 1; i < HL.length; i++) if (th <= HL[i][0]) { const [a, ya] = HL[i - 1], [b, yb] = HL[i]; return ya + (yb - ya) * sst(0, 1, (th - a) / (b - a)); }
  return HL[HL.length - 1][1];
}
const EARX = [EAR.c[0] + 0.002, EAR.c[1], EAR.c[2], 0.027, 0.044, 0.03];
export function hairMask(x, y, az) {
  if (GIRL && (y < 0.13 || x < -0.06)) return 1;
  const H = hairline(Math.atan2(az, x + 0.008));
  return sst(H - 0.002, H + 0.012, y) * (GIRL === 2 ? 1 : sst(-0.004, 0.006, ell(x, y, az, ...EARX)));
}
function hairT(x, y, az) {     // hair thickness over the skin (negative: under it)
  const H = hairline(Math.atan2(az, x + 0.008));
  const m = sst(H - 0.002, H + 0.012, y) * (GIRL === 2 ? 1 : sst(-0.004, 0.006, ell(x, y, az, ...EARX)));
  let t = (GIRL === 2 ? 0.005 : 0) + 0.0016 + 0.0095 * sst(H, H + 0.045, y);                      // thin at the hairline, fuller above
  // combed clumps: ridges along the strands (the same family of planes as the shader's strands)
  const id = (-x + 3.3 * y - 0.5 * az) / 3.47;
  t += 0.0022 * (vnoise(id * 260, x * 14 + y * 9) - 0.5) * sst(H, H + 0.02, y);
  if (FULL && !GIRL) return (t + 0.0055 * sst(0.225, 0.275, y) + 0.0075 * (vnoise(x * 38 + 9, az * 30 + y * 24) - 0.4) * sst(H, H + 0.03, y)) * m - 0.004 * (1 - m);   // short and loose, no parting
  t += 0.005 * Math.exp(-(((az - 0.036) / 0.022) ** 2)) * sst(0.0, 0.07, x) * sst(0.2, 0.26, y); // swept up beside the part
  t -= 0.0105 * Math.exp(-((az / 0.0032) ** 2)) * sst(-0.06, 0.0, x);  // the parting
  t -= 0.003 * sst(0.0, -0.1, x) * sst(0.2, 0.1, y);                    // close at the nape
  return t * m - 0.004 * (1 - m);
}
function longHair(x, y, az) {
  // a fall of hair from the crown down the back and the sides to the shoulders, with a soft wave at the ends
  const w = 0.004 * Math.sin(y * 60 + az * 40);
  let d = capT(x, y, az, -0.05, 0.2, 0.0, -0.062, BOB, 0.0, 0.085, 0.062) + w;          // the back
  d = smin(d, capT(x, y, az, -0.012, 0.2, 0.066, -0.004, BOB + 0.03, 0.073, 0.034, 0.028) + w, 0.035); // behind the ears
  d = smax(d, x - (GIRL === 2 ? 0.034 : 0.02), 0.02);                                                          // nothing over the face
  return Math.max(d, -face(x, y, az) - 0.002);
}
function hair(x, y, z) {
  if (GIRL) {
    const az = Math.abs(z), f = face(x, y, z);
    if (y < -0.06) return 0.05;
    let d = (f > 0.05 || f < -0.03 || y < 0.06) ? Math.max(f, 0.0) + 0.02 : f - hairT(x, y, az);
    return Math.min(d, longHair(x, y, az));
  }
  if (y < 0.06) return 0.05;
  const f = face(x, y, z);
  if (f > 0.05 || f < -0.03) return f;
  return f - hairT(x, y, Math.abs(z));
}
// the moustache: a short thick shell over the upper lip, trimmed at the lip line, its ends a little down
function moustM(x, y, az) {
  const yc = 0.0985 - 0.16 * az - 4 * az * az, hh = 0.0084 * Math.sqrt(Math.max(0, 1 - (az / 0.031) ** 2)) + 0.0008;
  return sst(0.0022, -0.0022, Math.abs(y - yc) - hh) * sst(0.033, 0.027, az) * sst(0.088, 0.096, x);
}
function moust(x, y, z) {
  const az = Math.abs(z);
  const f = face(x, y, z);
  if (f > 0.03 || f < -0.02) return f;
  const m = moustM(x, y, az);
  const t = (0.0028 + 0.0022 * Math.exp(-(((az - 0.012) / 0.01) ** 2)) - 0.001 * Math.exp(-((az / 0.003) ** 2))) * m - 0.003 * (1 - m);
  return f - t;
}

// ---------------------------------------------------------------- brows (painted on the skin; their line is snapped to it)
function grad(fn, x, y, z, e = 1e-4) {
  const gx = fn(x + e, y, z) - fn(x - e, y, z), gy = fn(x, y + e, z) - fn(x, y - e, z), gz = fn(x, y, z + e) - fn(x, y, z - e);
  const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
  return [gx / l, gy / l, gz / l];
}
function snap(p) {
  let [x, y, z] = p;
  for (let i = 0; i < 8; i++) { const d = face(x, y, z), g = grad(face, x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
  return [x, y, z];
}
const BROW_PTS = [[0.1, 0.184, 0.006, 0.0042], [0.1, 0.188, 0.015, 0.0054], [0.096, 0.1915, 0.028, 0.0052], [0.088, 0.1905, 0.041, 0.0042], [0.077, 0.1855, 0.052, 0.0024]];

// ---------------------------------------------------------------- shading
const f5 = (v) => v.toFixed(5);
const GLSL = `
  vec3 heroBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
    vec3 vSigmaX = normalize(dFdx(surf_pos)); vec3 vSigmaY = normalize(dFdy(surf_pos)); vec3 vN = surf_norm;
    vec3 R1 = cross(vSigmaY, vN); vec3 R2 = cross(vN, vSigmaX);
    float fDet = dot(vSigmaX, R1) * faceDir;
    vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
    return normalize(abs(fDet) * surf_norm - vGrad);
  }
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
  float gss(vec3 q, vec3 c, vec3 r) { vec3 d = (q - c) / r; return exp(-dot(d, d)); }
  float ellG(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
  float almondG(float dy, float dz) { float t = dy - 0.05 * dz;
    return max(length(vec2(dz, t + ${f5(RU - OPEN_U)})) - ${f5(RU)}, length(vec2(dz, t - ${f5(RL - OPEN_L)})) - ${f5(RL)}); }
  const float EYS = __EYS__;
  const float HX[10] = float[10](${HL.map((h) => f5(h[0])).join(', ')});
  const float HY[10] = float[10](${HL.map((h) => f5(h[1])).join(', ')});
  float hairlineG(float th) {
    for (int i = 1; i < 10; i++) if (th <= HX[i]) return mix(HY[i - 1], HY[i], ss(0., 1., (th - HX[i - 1]) / (HX[i] - HX[i - 1])));
    return HY[9];
  }
  float earOut(vec3 q) { return ss(-0.004, 0.006, ellG(q - vec3(${EARX.slice(0, 3).map(f5).join(', ')}), vec3(${EARX.slice(3).map(f5).join(', ')}))); }
  float moustG(vec3 q, float grow) {
    float yc = 0.0985 - 0.16 * q.z - 4. * q.z * q.z, hh = 0.0084 * sqrt(max(0., 1. - (q.z / 0.031) * (q.z / 0.031))) + 0.0008;
    return ss(0.0022 + grow, -0.0022, abs(q.y - yc) - hh) * ss(0.033 + grow, 0.027, q.z) * ss(0.088 - grow, 0.096, q.x);
  }
`;
// light that wraps past the terminator, redder than it is green or blue (skin scatters red the furthest)
const WRAP = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );',
  `{ float nlw = dot( geometryNormal, directLight.direction );
     vec3 wr = vec3( 0.5, 0.24, 0.16 );
     vec3 wn = clamp( ( vec3( nlw ) + wr ) / ( 1.0 + wr ), 0.0, 1.0 );
     reflectedLight.directDiffuse += directLight.color * wn * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F ); }`);
if (WRAP === THREE.ShaderChunk.lights_physical_pars_fragment) console.warn('head.js: wrap lighting patch did not apply');

let EYSV = 1;                                                       // how far the lids are closed, for the paint round the eyes
function skinMaterial(skinHex, hairHex, brow, girl = 0, stubble = 0.35) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, ior: 1.42, specularIntensity: FULL ? 0.4 : 0.7,
    sheen: 0.15, sheenColor: new THREE.Color('#C89080'), sheenRoughness: 0.55, envMapIntensity: 0.9 });
  const U = { uSkin: { value: new THREE.Color(skinHex) }, uHair: { value: new THREE.Color(hairHex) },
    uBrow: { value: brow.map(([x, y, z, r]) => new THREE.Vector4(x, y, z, r)) }, uEye: { value: new THREE.Vector3(...EYE) } };
  patch(mat, {
    uniforms: U,
    vHead: 'attribute float aAO; varying vec3 vOP; varying float vAO;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position; vAO = aAO;' },
    fHead: `uniform vec3 uSkin; uniform vec3 uHair; uniform vec4 uBrow[5]; uniform vec3 uEye; varying vec3 vOP; varying float vAO; ${GLSL.replace('__EYS__', EYSV.toFixed(3))}
      float tzone; float lipsK; float hairK; float bH;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vOP; vec3 q = vec3(p.x, p.y, abs(p.z));
          vec3 c = uSkin;
          float cheek = gss(q, vec3(0.082, 0.13, 0.045), vec3(0.026, 0.022, 0.02));
          float nose = gss(q, vec3(0.125, 0.127, 0.), vec3(0.016, 0.015, 0.015));
          float earK = gss(q, vec3(-0.012, 0.15, 0.083), vec3(0.03, 0.045, 0.018));
          lipsK = gss(q, vec3(0.106, 0.0845, 0.), vec3(0.008, 0.0058, 0.0155));
          float beard = ss(0.118, 0.098, p.y) * ss(-0.03, 0.03, p.x) * ss(0.02, 0.06, p.y) * (1. - min(lipsK * 1.6, 1.))
                      + 0.6 * gss(q, vec3(0.03, 0.09, 0.05), vec3(0.04, 0.03, 0.03));
          float lid = gss(q, vec3(0.086, 0.177, 0.033), vec3(0.012, 0.008, 0.019));
          float under = gss(q, vec3(0.088, 0.16, 0.035), vec3(0.01, 0.005, 0.016));
          tzone = max(gss(q, vec3(0.1, 0.235, 0.), vec3(0.02, 0.03, 0.035)), nose);
          c *= 0.92 + 0.14 * vnoise3(p * 90.) + 0.06 * vnoise3(p * 260.);
          c = mix(c, c * vec3(1.0, 0.72, 0.66), clamp(0.45 * cheek + 0.35 * nose + 0.45 * earK, 0., 1.));
          c = mix(c, c * vec3(0.82, 0.84, 0.9), ${girl ? '0.0' : stubble.toFixed(3)} * clamp(beard, 0., 1.));   // stubble (not on the girl)
          c = mix(c, c * vec3(0.78, 0.66, 0.65), clamp(0.45 * lid + 0.2 * under, 0., 1.));
          c = mix(c, ${girl ? 'c * vec3(0.95, 0.62, 0.6)' : 'vec3(0.26, 0.075, 0.065)'}, clamp(lipsK * ${girl ? '0.7' : '0.9'}, 0., 1.));
          c *= 1. - 0.62 * gss(q, vec3(0.106, 0.0862, 0.), vec3(0.016, 0.0021, 0.0165));      // the shadow in the line of the mouth
          float fwp = length(fwidth(p));
          float spk = ss(0.78, 0.95, vnoise3(p * 700.)) * (1. - ss(0.5, 1.2, fwp * 700.));
          c *= 1. - 0.1 * spk;
          // the hairline: fine hairs thinning out below the edge of the hair
          float H = hairlineG(atan(q.z, q.x + 0.008));
          float hs = vnoise(vec2(dot(q, normalize(vec3(-1., 3.3, -0.5))) * 2600., q.y * 60.)) * (1. - ss(0.5, 1.2, fwp * 2600.));
          float hl = ss(H - 0.007, H + 0.008, q.y + 0.004 * (vnoise3(q * 380.) - 0.5)) * earOut(q);
          hairK = hl * (0.6 + 0.4 * hs);
          // the eyebrows: thick and dark, hairs growing out and up
          float bd = 1.; vec3 bdir = vec3(0., 0., 1.);
          for (int i = 1; i < 5; i++) { vec3 a = uBrow[i - 1].xyz, ba = uBrow[i].xyz - a; float hh = clamp(dot(q - a, ba) / dot(ba, ba), 0., 1.);
            float dd = length(q - a - ba * hh) - mix(uBrow[i - 1].w, uBrow[i].w, hh); if (dd < bd) { bd = dd; bdir = normalize(ba); } }
          vec3 bup = normalize(cross(vec3(1., 0., 0.), bdir));
          float bs = vnoise(vec2(dot(q, bup) * 2200. - dot(q, bdir) * 1400., dot(q, bdir) * 220.)) * (1. - ss(0.5, 1.2, fwp * 2200.));
          float bm = ss(0.0012, -0.0008, bd + 0.0018 * (vnoise3(q * 900.) - 0.5));
          float browK = bm * (0.78 + 0.22 * bs);
          // the lash line round the eye opening, heavier on the upper lid
          vec3 e = q - uEye; float al = almondG(e.y * EYS, e.z);
          float lash = ss(0.0015, 0.0001, al) * (0.3 + 0.7 * ss(-0.002, 0.002, e.y)) * ss(-0.006, -0.002, e.x);
          // stray hairs round the moustache
          float mh = ${girl || !stubble ? '0.;' : ''} moustG(q, 0.0018) * (0.55 + 0.45 * vnoise(vec2(q.z * 2600. + q.y * 1500., q.y * 300.)));   // (none on the girl)
          hairK = max(hairK, max(browK * ${girl ? '0.7' : '1.0'}, mh * 0.85));
          bH = 0.6 * hs * hl + bs * bm;
          c = mix(c, uHair * (0.55 + 0.5 * max(hs * hl, bs * bm)), hairK);
          c = mix(c, vec3(0.012, 0.009, 0.008), lash * 0.9);
          diffuseColor.rgb = c * mix(1., vAO, 0.55); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.56, 0.4, tzone) + 0.3 * lipsK + 0.08 * (vnoise3(vOP * 300.) - 0.5);
        roughnessFactor = mix(roughnessFactor, 0.62, hairK);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 p = vOP;
          float fw = length(fwidth(p));
          float kF = 1. - ss(0.35, 1.0, fw * 1600.), kM = 1. - ss(0.35, 1.0, fw * 450.);
          float h = 0.00008 * kF * vnoise3(p * 1600.) + 0.0002 * kM * vnoise3(p * 450.) + 0.00012 * bH * hairK;
          // a few lines across the forehead and at the corners of the eyes
          vec3 q = vec3(p.x, p.y, abs(p.z));
          float fh = gss(q, vec3(0.1, 0.228, 0.), vec3(0.02, 0.018, 0.04));
          h += 0.0003 * kM * fh * ss(0.55, 1., sin(p.y * 1250. + 3. * vnoise3(p * 60.)));
          float cf = gss(q, vec3(0.068, 0.17, 0.06), vec3(0.011, 0.011, 0.01));
          h += 0.00025 * kM * cf * ss(0.5, 1., sin(atan(p.y - 0.171, q.z - 0.04) * 22.));
          normal = heroBump(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)), faceDirection); }`,
      '#include <lights_physical_pars_fragment>': FULL ? WRAP.replace('vec3( 0.5, 0.24, 0.16 )', 'vec3( 0.42, 0.29, 0.23 )') : WRAP,
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= vAO * vAO;`,
    },
  });
  return { mat, U };
}

function eyeMaterial(side, iris = '#8FA0A8') {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.8 });
  const U = { uGaze: { value: new THREE.Vector3(1, -0.12, 0).normalize() }, uSide: { value: side }, uIris: { value: new THREE.Color(iris) } };
  patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vOP;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;' },
    fHead: `uniform vec3 uGaze; uniform vec3 uIris; uniform float uSide; varying vec3 vOP; ${GLSL.replace('__EYS__', EYSV.toFixed(3))}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 q = normalize(vOP); float c = dot(q, uGaze);
          vec3 a1 = normalize(cross(uGaze, vec3(0., 1., 0.))), a2 = cross(a1, uGaze);
          float ang = atan(dot(q, a2), dot(q, a1));
          float r = acos(clamp(c, -1., 1.));                       // 0 at the pupil centre
          float fib = vnoise(vec2(ang * 18., r * 40.)) * 0.6 + vnoise(vec2(ang * 45., r * 12.)) * 0.4;
          vec3 irisC = mix(uIris * 0.45, uIris * 1.25, fib);
          irisC = mix(irisC, vec3(0.28, 0.21, 0.12), ss(0.3, 0.19, r) * 0.6);   // warm round the pupil
          irisC *= 1. - 0.75 * ss(0.38, 0.46, r);                               // the dark outer ring
          vec3 scl = vec3(0.74, 0.7, 0.66) * (1. - 0.35 * ss(0.5, -0.4, c));
          scl = mix(scl, vec3(0.72, 0.46, 0.43), 0.35 * ss(0.55, 0.0, c) * vnoise(vec2(ang * 6., r * 8.)));
          vec3 col = mix(scl, irisC, ss(0.475, 0.445, r));
          col = mix(col, vec3(0.008), ss(0.19, 0.165, r));
          // the lids shadow the eyeball near their edges
          float e = almondG(vOP.y * EYS, vOP.z * uSide);
          col *= mix(0.3, 1., ss(-0.0002, -0.0026, e));
          diffuseColor.rgb = col; }`,
    },
  });
  return { mat, U };
}

/** kind 0: the hair on the head, 1: the moustache */
function hairMaterial(hairHex, kind) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0, ior: 1.55, specularIntensity: 0.6, envMapIntensity: 0.55,
    sheen: 0.4, sheenColor: new THREE.Color('#5A4C44'), sheenRoughness: 0.45, transparent: true, depthWrite: true });
  const U = { uHair: { value: new THREE.Color(hairHex) } };
  // strands are where the hair meets planes of one family (their normal nP): combed from the parting to the sides
  // and back (a crown whorl at the back), and for the moustache down and out from the middle
  const nP = kind ? 'normalize(vec3(0., 0.6, 1.))' : 'normalize(vec3(-1., 3.3, -0.5))';
  patch(mat, {
    uniforms: U,
    vHead: 'attribute float aAO; attribute float aM; varying vec3 vOP; varying vec3 vON; varying float vAO; varying float vM;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position; vON = normal; vAO = aAO; vM = aM;' },
    fHead: `uniform vec3 uHair; varying vec3 vOP; varying vec3 vON; varying float vAO; varying float vM; ${GLSL.replace('__EYS__', '1.0')}
      float hClump; float hC2; float hFine;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float sg = vOP.z >= 0. ? 1. : -1.;
          vec3 q = vec3(vOP.x, vOP.y, abs(vOP.z)), nq = normalize(vec3(vON.x, vON.y, vON.z * sg));
          vec3 nP = ${nP};
          float id = dot(q, nP);
          vec3 d = normalize(cross(nq, nP) + vec3(1e-5));
          float al = dot(q, d);
          float fwI = fwidth(id);
          hClump = vnoise(vec2(id * 380., al * 22.));
          hC2 = vnoise(vec2(id * 950. + 7., al * 45.)) * (1. - ss(0.4, 1.1, fwI * 950.));
          hFine = vnoise(vec2(id * 2600., al * 90.)) * (1. - ss(0.4, 1.1, fwI * 2600.));
          vec3 c = uHair * (0.45 + 1.1 * hClump + 0.6 * hC2) * (0.7 + 0.6 * hFine);
          diffuseColor.rgb = c * mix(1., vAO, 0.6);
          // thinning out at the edges into single strands
          float st = vnoise(vec2(id * 1700., al * 12.));
          diffuseColor.a = ss(${kind ? '0.42, 0.95' : '0.5, 0.8'}, vM + 0.45 * (st - 0.5) + 0.2 * (hClump - 0.5)); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = ${kind ? '0.5' : '0.36'} + 0.2 * (1. - hClump) + 0.1 * hFine;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float h = 0.0005 * hClump + 0.0002 * hC2 + 0.00008 * hFine;
          normal = heroBump(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)), faceDirection); }`,
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= vAO;`,
    },
  });
  return { mat, U };
}

// cavity occlusion per vertex, from the field (fn includes hair so the hairline and moustache shade the skin)
function bakeAO(geo, fn) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, n = P.length / 3;
  const ao = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    let occ = 0, w = 1;
    for (let i = 1; i <= 5; i++) {
      const hgt = 0.0035 * i;
      const d = fn(P[v * 3] + N[v * 3] * hgt, P[v * 3 + 1] + N[v * 3 + 1] * hgt, P[v * 3 + 2] + N[v * 3 + 2] * hgt);
      w *= 0.75; occ += Math.max(hgt - d, 0) * w;
    }
    ao[v] = Math.max(0.25, Math.min(1, 1 - occ * 30));
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
}
/** keep only the triangles whose centre passes */
function keepTris(geo, keep) {
  const P = geo.attributes.position.array, I = geo.index.array, out = [];
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
    if (keep((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) out.push(I[i], I[i + 1], I[i + 2]);
  }
  geo.setIndex(out);
  return geo;
}
function mergeAll(list) {
  const g = new THREE.BufferGeometry();
  let nv = 0, ni = 0;
  for (const a of list) { nv += a.attributes.position.count; ni += a.index.count; }
  const idx = new Uint32Array(ni);
  for (const k of ['position', 'normal']) {
    const arr = new Float32Array(nv * 3); let o = 0;
    for (const a of list) { arr.set(a.attributes[k].array, o * 3); o += a.attributes.position.count; }
    g.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  }
  let o = 0, oi = 0;
  for (const a of list) { const ia = a.index.array; for (let i = 0; i < ia.length; i++) idx[oi + i] = ia[i] + o; oi += ia.length; o += a.attributes.position.count; }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** opts: { skin, hair, res } -> { group, look(dir), timing } */
const CACHE = {};
export function buildHead(opts = {}) {
  const fl = opts.full ? 0.14 : EAR.flare; ecF = Math.cos(fl); esF = Math.sin(fl);
  GIRL = opts.woman ? 2 : opts.girl ? 1 : 0; BOB = opts.bob ?? -0.03; FULL = opts.full ?? 0;
  const H = opts.res ?? 0.002, HF = opts.fine ?? 0.0007;
  const t0 = performance.now();
  const brow = BROW_PTS.map(([x, y, z, r]) => [...snap([x, y, z]), r * (GIRL ? 0.7 : 1)]);
  // the eyes, nose and mouth are meshed finer, in patches cut out of the main mesh (they overlap it by ~1.5 mm)
  const PATCH = [[[0.054, 0.146, 0.004], [0.108, 0.2, 0.064]], [[0.054, 0.146, -0.064], [0.108, 0.2, -0.004]], [[0.086, 0.07, -0.034], [0.146, 0.14, 0.034]]];
  const inBox = (x, y, z, b, m) => x > b[0][0] + m && x < b[1][0] - m && y > b[0][1] + m && y < b[1][1] - m && z > b[0][2] + m && z < b[1][2] - m;
  const key = [GIRL, BOB, FULL, H, HF].join();
  if (!CACHE[key]) {
  const main = meshSDF(face, [[-0.125, -0.06, -0.106], [0.152, 0.305, 0.106]], H);
  keepTris(main, (x, y, z) => !PATCH.some((b) => inBox(x, y, z, b, 0.0015)) && !(y > 0.06 && hairT(x, y, Math.abs(z)) > 0.006));
  const faceG = mergeAll([main, ...PATCH.map((b) => meshSDF(face, b, HF))]);
  
  const hairG = keepTris(meshSDF(hair, GIRL ? [[-0.17, -0.06, -0.12], [0.12, 0.32, 0.12]] : [[-0.13, 0.07, -0.106], [0.12, 0.32, 0.106]], H), (x, y, z) => face(x, y, z) > -0.002);
  const moustG = keepTris(meshSDF(moust, [[0.084, 0.07, -0.038], [0.13, 0.114, 0.038]], 0.0006), (x, y, z) => face(x, y, z) > -0.0015);
  // the density of hair at each vertex: the shader fades the shells' edges out into strands
  for (const [g, fn] of [[hairG, hairMask], [moustG, moustM]]) {
    const P = g.attributes.position.array, a = new Float32Array(P.length / 3);
    for (let v = 0; v < a.length; v++) a[v] = fn(P[v * 3], P[v * 3 + 1], Math.abs(P[v * 3 + 2]));
    g.setAttribute('aM', new THREE.BufferAttribute(a, 1));
  }
  
  const full = (x, y, z) => { const f = face(x, y, z); return f > 0.03 ? f : Math.min(f, hair(x, y, z), moust(x, y, z)); };
  bakeAO(faceG, full); bakeAO(hairG, full); bakeAO(moustG, full);
  CACHE[key] = [faceG, hairG, moustG];
  }
  const [faceG, hairG, moustG] = CACHE[key];
  const t3 = performance.now();

  const group = new THREE.Group();
  EYSV = GIRL === 2 ? 1.12 : GIRL ? 0.86 : FULL ? 1.22 : 1;
  const skin = skinMaterial(opts.skin || '#E2BC9A', opts.hair || '#17120F', brow, GIRL, opts.stubble ?? 0.35);
  const hairM = hairMaterial(opts.hair || '#17120F', 0), moustMt = hairMaterial(opts.hair || '#17120F', 1);
  group.add(new THREE.Mesh(faceG, skin.mat), new THREE.Mesh(hairG, hairM.mat), new THREE.Mesh(moustG, moustMt.mat));
  const eyes = [];
  for (const s of [-1, 1]) {
    const em = eyeMaterial(s, opts.iris);
    const e = new THREE.Mesh(new THREE.SphereGeometry(ER, 40, 28), em.mat);
    e.position.set(EYE[0], EYE[1], s * EYE[2]);
    group.add(e); eyes.push(em);
  }
  for (const m of group.children) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  for (const k of opts.hide || []) group.children[{ face: 0, hair: 1, moust: 2 }[k]].visible = false;
  GIRL = 0; FULL = 0; BOB = -0.03;
  const timing = { ms: t3 - t0, tris: group.children.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count / 3 : 0), 0) };
  /** gaze: a direction in the head frame */
  function look(dir) { for (const e of eyes) e.U.uGaze.value.copy(dir).normalize(); }
  return { group, look, timing, skin: skin.U };
}
