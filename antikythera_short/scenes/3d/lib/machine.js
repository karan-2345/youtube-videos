// scenes/3d/lib/machine.js -- the Antikythera Mechanism as reconstructed (after Freeth et al. 2006 / 2008 / 2021).
// Units: centimetres. Frame: x across (box 18 wide), y up (34 tall), z towards the front dial (9 deep).
//   buildMachine({ uni }) -> { group, set(state), gears, meshes, ... }
// Parts:
//   * a wooden case (dark oiled wood, open sides so the gearwork shows), front and back bronze plates with engraved
//     dials and inscriptions (canvas engraving masks, FreeSerif Greek capitals);
//   * the gear train of train.js (29 hand-cut gears with triangular teeth, spokes, arbors, collars), a crown gear from
//     the crank, four epicyclic planet gears riding on the big wheel, the pin-and-slot pair riding on the Saros wheel;
//   * front: the zodiac and Egyptian calendar rings, five planet rings with gem markers (the 2021 Cosmos model), the
//     Sun pointer with a gilt sun, the Moon pointer with the half-silvered phase ball, a small Earth at the centre;
//   * back: the calendar (Metonic) spiral with the four-year games dial, the Saros eclipse spiral with its glyph
//     cells and the Exeligmos dial, spiral pointers with followers;
//   * a crank on the right side.
// state = { years, crank, corr, edge, mode: 'normal' | 'ghost' | 'split', explode, ... }; every angle follows `years`.
import * as THREE from 'three';
import { mulberry, patch, NOISE } from './common.js';
import { buildTrain, R } from './train.js';
import { bronzeMat, ghostMat } from './bronze.js';

const TAU = Math.PI * 2;
export const BOX = { w: 18, h: 34, d: 9 };
export const FRONT_Z = 3.75, BACK_Z = -3.75;
export const DIAL = { x: 0, y: 0.6 };                       // front dial centre (the b arbor)
export const META = { x: 0, y: 7.6, r0: 3.1, r1: 6.85, turns: 5, cells: 235 };
export const SAROS = { x: 0, y: -7.6, r0: 2.9, r1: 6.75, turns: 4, cells: 223 };
export const GAMES = { x: -1.55, y: 7.3, r: 1.32 };
export const EXEL = { x: 0, y: -9.25, r: 1.15 };
export const PLANETS = [   // name, ring radius, revolutions per year (geocentric mean, for the look), marker colour
  ['Mercury', 3.75, 4.15, '#D8D2C8'], ['Venus', 4.2, 1.6, '#FFF3D8'], ['Mars', 4.65, 0.53, '#D23B22'],
  ['Jupiter', 5.1, 0.084, '#F1C27A'], ['Saturn', 5.55, 0.034, '#4A3A2C']];
export const MOON_RATE = 254 / 19;               // sidereal months per year
export const MONTHS_PER_YEAR = 235 / 19;         // synodic months per year

// ------------------------------------------------------------------ geometry
/** A hand-cut gear: triangular teeth (pitch 1.8 mm, ~1.5 mm high, slightly uneven), spokes, a square-ish hub hole. */
export function gearGeometry(n, { th = 0.22, spokes = 0, seed = 1, h = 0.15, scale = 1, hub = true, slot = null } = {}) {
  const r = R(n), rnd = mulberry(seed * 977 + n * 13);
  const pa = TAU / n;
  const pts = [];
  for (let k = 0; k < n; k++) {
    const jit = (rnd() - 0.5) * 0.08 * pa, hj = h * (0.9 + rnd() * 0.2);
    const a0 = (k - 0.5) * pa, a1 = k * pa + jit;
    const rr = r - h * 0.5;
    pts.push(new THREE.Vector2(Math.cos(a0) * rr, Math.sin(a0) * rr));
    pts.push(new THREE.Vector2(Math.cos(a0 + 0.12 * pa) * (rr + 0.01), Math.sin(a0 + 0.12 * pa) * (rr + 0.01)));
    pts.push(new THREE.Vector2(Math.cos(a1 - 0.07 * pa) * (rr + hj), Math.sin(a1 - 0.07 * pa) * (rr + hj)));
    pts.push(new THREE.Vector2(Math.cos(a1 + 0.07 * pa) * (rr + hj), Math.sin(a1 + 0.07 * pa) * (rr + hj)));
    pts.push(new THREE.Vector2(Math.cos(a0 + 0.88 * pa) * (rr + 0.01), Math.sin(a0 + 0.88 * pa) * (rr + 0.01)));
  }
  const shape = new THREE.Shape(pts.map((p) => p.multiplyScalar(scale)));
  // hub hole: a rounded square (the arbors had square ends)
  const hs = 0.1 * scale, hole = new THREE.Path();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; const c = Math.cos(a), s = Math.sin(a); const k = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.6; if (i) hole.lineTo(c * hs * k, s * hs * k); else hole.moveTo(c * hs * k, s * hs * k); }
  shape.holes.push(hole);
  if (slot) {     // a radial slot along +x (final units): a rounded slot from x0 to x1, w wide
    const p = new THREE.Path(), hw = slot.w / 2;
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; if (i) p.lineTo(slot.x1 + Math.cos(a) * hw, Math.sin(a) * hw); else p.moveTo(slot.x1 + Math.cos(a) * hw, Math.sin(a) * hw); }
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI; p.lineTo(slot.x0 + Math.cos(a) * hw, Math.sin(a) * hw); }
    shape.holes.push(p);
  }
  if (spokes > 0) {
    const ri = (r - h * 0.5 - Math.max(0.3, r * 0.1)) * scale, rh = Math.max(0.42, r * 0.13) * scale, w = Math.max(0.16, r * 0.045) * scale;
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * TAU + (rnd() - 0.5) * 0.02, b = ((s + 1) / spokes) * TAU;
      const dO = Math.asin(w / ri), dI = Math.asin(Math.min(0.95, w / rh));
      const p = new THREE.Path();
      const N = Math.max(12, Math.round(48 / spokes * (r / 3)));
      for (let i = 0; i <= N; i++) { const t = a + dO + (b - dO - (a + dO)) * (i / N); if (i) p.lineTo(Math.cos(t) * ri, Math.sin(t) * ri); else p.moveTo(Math.cos(t) * ri, Math.sin(t) * ri); }
      const M = 8;
      for (let i = 0; i <= M; i++) { const t = b - dI - (b - dI - (a + dI)) * (i / M); p.lineTo(Math.cos(t) * rh, Math.sin(t) * rh); }
      shape.holes.push(p);
    }
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: th * scale, bevelEnabled: true, bevelThickness: 0.018 * scale, bevelSize: 0.014 * scale, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -th * scale / 2);
  g.computeVertexNormals();
  return g;
}

/** A crown (contrate) gear: a disc with triangular teeth standing on its face (axis z). */
function crownGeometry(n, r, h = 0.16) {
  const geos = [];
  const disc = new THREE.CylinderGeometry(r, r, 0.2, 48); disc.rotateX(Math.PI / 2); geos.push(disc);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const t = new THREE.ConeGeometry(0.09, h, 3); t.rotateX(Math.PI / 2); t.rotateZ(a);
    t.translate(Math.cos(a) * (r - 0.1), Math.sin(a) * (r - 0.1), 0.1 + h / 2);
    geos.push(t);
  }
  return merge(geos);
}

function merge(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of arrs) { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of arrs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// ------------------------------------------------------------------ engraving (canvas masks: white = plate, black = cut)
const GREEK = {
  months: ['ΘΩΘ', 'ΦΑΩΦΙ', 'ΑΘΥΡ', 'ΧΟΙΑΚ', 'ΤΥΒΙ', 'ΜΕΧΙΡ', 'ΦΑΜΕΝΩΘ', 'ΦΑΡΜΟΥΘΙ', 'ΠΑΧΩΝ', 'ΠΑΥΝΙ', 'ΕΠΙΦΙ', 'ΜΕΣΟΡΗ'],
  zodiac: ['ΚΡΙΟΣ', 'ΤΑΥΡΟΣ', 'ΔΙΔΥΜΟΙ', 'ΚΑΡΚΙΝΟΣ', 'ΛΕΩΝ', 'ΠΑΡΘΕΝΟΣ', 'ΧΗΛΑΙ', 'ΣΚΟΡΠΙΟΣ', 'ΤΟΞΟΤΗΣ', 'ΑΙΓΟΚΕΡΩΣ', 'ΥΔΡΟΧΟΟΣ', 'ΙΧΘΥΕΣ'],
  words: ['ΕΠΙΤΕΛΛΕΙ', 'ΔΥΝΕΙ', 'ΠΛΕΙΑΣ', 'ΥΑΔΕΣ', 'ΩΡΙΩΝ', 'ΑΡΚΤΟΥΡΟΣ', 'ΑΙΞ', 'ΣΤΑΧΥΣ', 'ΕΣΠΕΡΙΑ', 'ΕΩΙΑ', 'ΗΛΙΟΣ', 'ΣΕΛΗΝΗ',
    'ΚΟΣΜΟΣ', 'ΑΦΡΟΔΙΤΗ', 'ΕΡΜΗΣ', 'ΑΡΗΣ', 'ΖΕΥΣ', 'ΚΡΟΝΟΣ', 'ΣΦΑΙΡΙΟΝ', 'ΚΥΚΛΟΣ', 'ΓΝΩΜΩΝ', 'ΤΡΟΠΑΙ', 'ΙΣΗΜΕΡΙΑ', 'ΜΗΝΕΣ', 'ΕΤΗ',
    'ΧΡΥΣΕΟΝ', 'ΣΤΗΡΙΓΜΟΣ', 'ΠΡΟΗΓΕΙΤΑΙ', 'ΑΚΡΟΝΥΧΟΣ', 'ΑΠΟ', 'ΚΑΙ', 'ΤΟΥ', 'ΤΗΣ', 'ΕΝ', 'ΩΡΑΙ', 'ΗΜΕΡΑΙ'],
  games: ['ΙΣΘΜΙΑ', 'ΟΛΥΜΠΙΑ', 'ΝΕΜΕΑ', 'ΠΥΘΙΑ'],
};
const FONT = 'FreeSerif, "DejaVu Serif", serif';

function makeCanvas(wcm, hcm, pxPerCm) {
  const c = document.createElement('canvas'); c.width = Math.round(wcm * pxPerCm); c.height = Math.round(hcm * pxPerCm);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  // plate coordinates (cm, origin at centre, y up)
  x.setTransform(pxPerCm, 0, 0, -pxPerCm, c.width / 2, c.height / 2);
  x.strokeStyle = '#000'; x.fillStyle = '#000';
  return { c, x, S: pxPerCm };
}
function textAt(x, str, px, py, size, rot = 0, { align = 'center', bold = false } = {}) {
  x.save(); x.translate(px, py); x.rotate(rot); x.scale(1, -1);
  x.font = `${bold ? 'bold ' : ''}${(size * 10).toFixed(1)}px ${FONT}`; x.textAlign = align; x.textBaseline = 'middle';
  x.scale(0.1, 0.1); x.fillText(str, 0, 0); x.restore();
}
function ring(x, cx, cy, r, lw) { x.lineWidth = lw; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); }
function inscription(x, rnd, x0, y0, x1, y1, size, gap = 1.45) {
  for (let y = y1 - size; y > y0; y -= size * gap) {
    let line = '';
    while (line.length < 200) line += GREEK.words[Math.floor(rnd() * GREEK.words.length)] + ' ';
    x.save(); x.beginPath(); x.rect(x0, y - size, x1 - x0, size * 2); x.clip();
    // ragged ends, worn letters: draw word by word with tiny jitter
    let px = x0 + rnd() * size;
    for (const w of line.split(' ')) {
      if (!w) continue;
      x.font = `${(size * 10).toFixed(1)}px ${FONT}`;
      const wd = x.measureText(w).width / 10;
      if (px + wd > x1) break;
      x.globalAlpha = 0.55 + rnd() * 0.45;
      textAt(x, w, px, y + (rnd() - 0.5) * size * 0.08, size, (rnd() - 0.5) * 0.02, { align: 'left' });
      px += wd + size * 0.45;
    }
    x.globalAlpha = 1; x.restore();
  }
}

function frontMask() {
  const W = 16.6, H = 32.4, { c, x } = makeCanvas(W, H, 118);
  const rnd = mulberry(11);
  const cx = DIAL.x, cy = DIAL.y;
  x.lineCap = 'round';
  // plate border and corner rivets
  x.lineWidth = 0.05; x.strokeRect(-W / 2 + 0.35, -H / 2 + 0.35, W - 0.7, H - 0.7);
  x.lineWidth = 0.02; x.strokeRect(-W / 2 + 0.5, -H / 2 + 0.5, W - 1.0, H - 1.0);
  for (const [px, py] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.beginPath(); x.arc(px * (W / 2 - 0.85), py * (H / 2 - 0.85), 0.16, 0, TAU); x.fill(); }
  // calendar ring 7.25..8.0: 365 days, 12 months of 30 + 5 extra days
  ring(x, cx, cy, 8.02, 0.04); ring(x, cx, cy, 7.26, 0.04); ring(x, cx, cy, 7.55, 0.015);
  for (let d = 0; d < 365; d++) {
    const a = Math.PI / 2 - (d / 365) * TAU, long = d % 30 === 0 || d === 365 - 5;
    x.lineWidth = long ? 0.035 : 0.012;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * (long ? 7.26 : 7.82), cy + Math.sin(a) * (long ? 7.26 : 7.82)); x.lineTo(cx + Math.cos(a) * 8.02, cy + Math.sin(a) * 8.02); x.stroke();
  }
  for (let m = 0; m < 13; m++) {
    const mid = m < 12 ? m * 30 + 15 : 362.5, a = Math.PI / 2 - (mid / 365) * TAU;
    textAt(x, m < 12 ? GREEK.months[m] : 'ΕΠΑΓ', cx + Math.cos(a) * 7.42, cy + Math.sin(a) * 7.42, 0.2, a - Math.PI / 2);
  }
  // zodiac ring 6.15..7.15: degrees, signs
  ring(x, cx, cy, 7.16, 0.04); ring(x, cx, cy, 6.16, 0.04); ring(x, cx, cy, 6.45, 0.015);
  for (let d = 0; d < 360; d++) {
    const a = Math.PI / 2 - (d / 360) * TAU, long = d % 30 === 0, mid = d % 10 === 0;
    x.lineWidth = long ? 0.04 : 0.012;
    const r0 = long ? 6.16 : mid ? 6.3 : 6.36;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * 6.45, cy + Math.sin(a) * 6.45); x.stroke();
  }
  for (let s = 0; s < 12; s++) {
    const a = Math.PI / 2 - ((s * 30 + 15) / 360) * TAU;
    textAt(x, GREEK.zodiac[s], cx + Math.cos(a) * 6.8, cy + Math.sin(a) * 6.8, 0.3, a - Math.PI / 2, { bold: true });
  }
  // the inner field: faint guide circles for the planet rings and the Earth at the centre
  for (const p of PLANETS) ring(x, cx, cy, p[1] + 0.22, 0.008);
  ring(x, cx, cy, 2.6, 0.02);
  // inscription panels above and below (the parapegma)
  x.lineWidth = 0.025;
  x.strokeRect(-W / 2 + 0.9, 9.1, W - 1.8, H / 2 - 10.0);
  inscription(x, rnd, -W / 2 + 1.2, 9.3, W / 2 - 1.2, H / 2 - 1.15, 0.36);
  x.strokeRect(-W / 2 + 0.9, -H / 2 + 0.9, W - 1.8, H / 2 - 9.4);
  inscription(x, rnd, -W / 2 + 1.2, -H / 2 + 1.1, W / 2 - 1.2, -8.75, 0.36);
  for (let i = 0; i < 6; i++) textAt(x, 'ΑΒΓΔΕΖ'[i], -W / 2 + 0.65, 14.6 - i * 0.95, 0.3);
  return tex(c);
}

function spiral(x, D, lw) {
  x.lineWidth = lw; x.beginPath();
  const N = D.turns * 400;
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * D.turns * TAU, r = D.r0 + ((D.r1 - D.r0) * th) / (D.turns * TAU);
    const a = Math.PI / 2 - th;
    if (i === 0) x.moveTo(D.x + Math.cos(a) * r, D.y + Math.sin(a) * r); else x.lineTo(D.x + Math.cos(a) * r, D.y + Math.sin(a) * r);
  }
  x.stroke();
}
export const spiralR = (D, th) => D.r0 + ((D.r1 - D.r0) * th) / (D.turns * TAU);
const pitchR = (D) => (D.r1 - D.r0) / D.turns;

/** The Saros glyph cells: which of the 223 months carry an eclipse prediction (a plausible pattern, ~1 in 4). */
export const GLYPHS = (() => { const out = []; for (let m = 0; m < 223; m++) { const k = (m * 0.0851) % 1; if (k < 0.2 || (m % 6 === 0 && m % 12 !== 0)) out.push(m); } return out; })();

function backMask() {
  const W = 16.6, H = 32.4, { c, x } = makeCanvas(W, H, 118);
  const rnd = mulberry(23);
  x.lineCap = 'round';
  x.lineWidth = 0.05; x.strokeRect(-W / 2 + 0.35, -H / 2 + 0.35, W - 0.7, H - 0.7);
  for (const [px, py] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.beginPath(); x.arc(px * (W / 2 - 0.85), py * (H / 2 - 0.85), 0.16, 0, TAU); x.fill(); }
  for (const D of [META, SAROS]) {
    const p = pitchR(D);
    // the two spiral grooves bounding the track (offset by half a pitch either side of the pointer path)
    spiral(x, { ...D, r0: D.r0 - p / 2, r1: D.r1 - p / 2 }, 0.035);
    spiral(x, { ...D, r0: D.r0 + p / 2, r1: D.r1 + p / 2 }, 0.035);
    // cells: radial dividers across the track, one per month
    for (let m = 0; m <= D.cells; m++) {
      const th = (m / D.cells) * D.turns * TAU, r = spiralR(D, th), a = Math.PI / 2 - th;
      x.lineWidth = 0.014;
      x.beginPath(); x.moveTo(D.x + Math.cos(a) * (r - p * 0.48), D.y + Math.sin(a) * (r - p * 0.48)); x.lineTo(D.x + Math.cos(a) * (r + p * 0.48), D.y + Math.sin(a) * (r + p * 0.48)); x.stroke();
      if (m < D.cells) {
        const thm = ((m + 0.5) / D.cells) * D.turns * TAU, rm = spiralR(D, thm), am = Math.PI / 2 - thm;
        if (D === SAROS && GLYPHS.includes(m)) {
          textAt(x, rnd() < 0.5 ? 'Σ' : 'Η', D.x + Math.cos(am) * rm, D.y + Math.sin(am) * (rm + 0.08), 0.22, am - Math.PI / 2, { bold: true });
          textAt(x, 'Ω' + 'ΑΒΓΔΕΖΗΘΙ'[m % 9], D.x + Math.cos(am) * rm, D.y + Math.sin(am) * (rm - 0.14), 0.1, am - Math.PI / 2);
        } else if (D === META) {
          textAt(x, ['ΦΟΙ', 'ΚΡΑ', 'ΛΑΝ', 'ΜΑΧ', 'ΔΩΔ', 'ΕΥΚ', 'ΑΡΤ', 'ΨΥΔ', 'ΓΑΜ', 'ΑΓΡ', 'ΠΑΝ', 'ΑΠΕ'][m % 12], D.x + Math.cos(am) * rm, D.y + Math.sin(am) * rm, 0.085, am - Math.PI / 2);
        }
      }
    }
  }
  // the games dial: four quarters, a name in each
  ring(x, GAMES.x, GAMES.y, GAMES.r, 0.035); ring(x, GAMES.x, GAMES.y, GAMES.r * 0.38, 0.02);
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 2 - (q / 4) * TAU;
    x.lineWidth = 0.03; x.beginPath(); x.moveTo(GAMES.x + Math.cos(a) * GAMES.r * 0.38, GAMES.y + Math.sin(a) * GAMES.r * 0.38); x.lineTo(GAMES.x + Math.cos(a) * GAMES.r, GAMES.y + Math.sin(a) * GAMES.r); x.stroke();
    const am = a - TAU / 8;
    textAt(x, GREEK.games[q], GAMES.x + Math.cos(am) * GAMES.r * 0.7, GAMES.y + Math.sin(am) * GAMES.r * 0.7, 0.16, am - Math.PI / 2, { bold: true });
  }
  // the Callippic dial (right) and the Exeligmos dial (bottom)
  ring(x, -GAMES.x, GAMES.y, GAMES.r, 0.035);
  for (let q = 0; q < 4; q++) { const a = Math.PI / 2 - (q / 4) * TAU; x.lineWidth = 0.02; x.beginPath(); x.moveTo(-GAMES.x, GAMES.y); x.lineTo(-GAMES.x + Math.cos(a) * GAMES.r, GAMES.y + Math.sin(a) * GAMES.r); x.stroke(); textAt(x, 'ΑΒΓΔ'[q], -GAMES.x + Math.cos(a - 0.78) * 0.8, GAMES.y + Math.sin(a - 0.78) * 0.8, 0.22, 0); }
  ring(x, EXEL.x, EXEL.y, EXEL.r, 0.035);
  for (let q = 0; q < 3; q++) { const a = Math.PI / 2 - (q / 3) * TAU; x.lineWidth = 0.02; x.beginPath(); x.moveTo(EXEL.x, EXEL.y); x.lineTo(EXEL.x + Math.cos(a) * EXEL.r, EXEL.y + Math.sin(a) * EXEL.r); x.stroke(); textAt(x, ['', 'Η', 'ΙΘ'][q], EXEL.x + Math.cos(a - 1.05) * 0.72, EXEL.y + Math.sin(a - 1.05) * 0.72, 0.24, 0); }
  // the back-cover inscription band between the spirals and along the edges
  x.lineWidth = 0.02; x.strokeRect(-W / 2 + 0.9, -0.15, W - 1.8, 0.0);
  inscription(x, rnd, -W / 2 + 0.95, -0.05, W / 2 - 0.95, 0.4, 0.2, 1.3);
  inscription(x, rnd, -W / 2 + 0.95, 15.05, W / 2 - 0.95, 15.7, 0.22, 1.3);
  inscription(x, rnd, -W / 2 + 0.95, -15.7, W / 2 - 0.95, -15.05, 0.22, 1.3);
  return tex(c);
}

function tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Dark oiled wood in centimetres: grain along y, growth rings, pores, worn edges. */
export function woodCm(color = '#4A2E1C', along = 'y', rough = 0.42, show = null) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.55, metalness: 0 });
  return patch(m, {
    vHead: 'varying vec3 vLP;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLP = position;' },
    uniforms: { uRough: { value: rough }, uShow: show || { value: 1 } },
    fHead: 'varying vec3 vLP; float gW; uniform float uRough, uShow;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (uShow < 0.999) { float dn = vnoise3(vLP * 0.5) * 0.7 + vnoise3(vLP * 2.) * 0.3; if (dn > uShow * 1.2) discard; }`,
      '#include <color_fragment>': `#include <color_fragment>
        vec3 q = ${along === 'y' ? 'vLP.xzy' : along === 'x' ? 'vLP.yzx' : 'vLP.xyz'};
        float ringv = sin((q.x * 2.1 + q.y * 0.7 + 1.6 * fbm(q.xy * 0.35 + q.z * 0.02)) * 9.0);
        float pore = vnoise(vec2(q.x * 30., q.z * 1.2)) * vnoise(vec2(q.y * 30., q.z * 0.8));
        gW = 0.78 + 0.22 * ringv * 0.5 + 0.2 * fbm(vec2(q.x * 3., q.z * 0.15));
        diffuseColor.rgb *= gW * (1. - 0.35 * smoothstep(0.35, 0.6, pore));`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = uRough + 0.25 * (1. - gW);`,
    },
  });
}

// ------------------------------------------------------------------ the machine
export function buildMachine({ uni }) {
  const group = new THREE.Group();
  const T = buildTrain();
  const M = {
    gearMat: bronzeMat(uni, { color: '#C99A55', rough: 0.28 }),
    gearMat2: bronzeMat(uni, { color: '#B9844A', rough: 0.34 }),
    hiMat: bronzeMat(uni, { color: '#D8A660', rough: 0.25, hi: 1 }),
    plateF: bronzeMat(uni, { color: '#B88A50', rough: 0.46, map: frontMask(), bump: 0.6, streak: 0.6 }),
    plateB: bronzeMat(uni, { color: '#B88A50', rough: 0.46, map: backMask(), bump: 0.6, streak: 0.6 }),
    ringMat: bronzeMat(uni, { color: '#D2A35D', rough: 0.22 }),
    pointer: bronzeMat(uni, { color: '#C08F52', rough: 0.25 }),
    gold: bronzeMat(uni, { color: '#F2C35E', rough: 0.16 }),
    goldMatte: bronzeMat(uni, { color: '#E8B860', rough: 0.35, metal: 0.55 }),
    silver: bronzeMat(uni, { color: '#E2E4E6', rough: 0.14 }),
    black: new THREE.MeshStandardMaterial({ color: '#0B0A09', roughness: 0.35, metalness: 0.2 }),
    wood: woodCm('#6A4128', 'y', 0.42, uni.uWood), woodX: woodCm('#6A4128', 'x', 0.42, uni.uWood),
  };
  const ghost = ghostMat(uni);
  const meshes = [];                        // every mesh: { mesh, normal: material, ghostable }
  const add = (parent, geo, mat, { ghost: gh = true, shadow = true, name = '' } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; m.name = name;
    parent.add(m); meshes.push({ mesh: m, normal: mat, ghostable: gh });
    return m;
  };

  // ---- the case: posts, top and bottom boards, bezels around the plates (sides open)
  const caseG = new THREE.Group(); group.add(caseG);
  const hw = BOX.w / 2, hh = BOX.h / 2, hd = BOX.d / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.BoxGeometry(0.9, BOX.h, 0.9); p.translate(sx * (hw - 0.45), 0, sz * (hd - 0.45));
    add(caseG, p, M.wood, { name: 'post' });
  }
  for (const sy of [-1, 1]) {
    const b = new THREE.BoxGeometry(BOX.w, 0.9, BOX.d); b.translate(0, sy * (hh - 0.45), 0);
    add(caseG, b, M.woodX, { name: 'board' });
    for (const sz of [-1, 1]) { const r = new THREE.BoxGeometry(BOX.w - 1.8, 0.5, 0.5); r.translate(0, sy * (hh - 1.15), sz * (hd - 0.25)); add(caseG, r, M.woodX); }
  }
  // side rails (low, so the gears show) on both sides
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const r = new THREE.BoxGeometry(0.6, 0.6, BOX.d - 1.8); r.translate(sx * (hw - 0.3), sy * (hh - 3.5), 0); add(caseG, r, M.wood); }
  // ---- plates
  const plateGeo = (z, front) => {
    const g = new THREE.BoxGeometry(16.6, 32.4, 0.22);
    g.translate(0, 0, z);
    // BoxGeometry maps each face so it reads unmirrored from outside: on the back, canvas x = -machine x
    return g;
  };
  const plateF = add(group, plateGeo(FRONT_Z, true), M.plateF, { name: 'plateF' });
  const plateB = add(group, plateGeo(BACK_Z, false), M.plateB, { name: 'plateB' });
  // raised bezel rings on the front dial and the back spirals
  const bezels = [];
  const torus = (r, tube, x, y, z, mat) => { const g = new THREE.TorusGeometry(r, tube, 6, 160); g.translate(x, y, z); const m = add(group, g, mat); bezels.push(m); return m; };
  torus(8.12, 0.07, DIAL.x, DIAL.y, FRONT_Z + 0.12, M.ringMat);
  torus(6.06, 0.05, DIAL.x, DIAL.y, FRONT_Z + 0.12, M.ringMat);
  for (const D of [META, SAROS]) torus(D.r1 + 0.55, 0.06, D.x, D.y, BACK_Z - 0.12, M.ringMat);
  torus(GAMES.r + 0.05, 0.035, GAMES.x, GAMES.y, BACK_Z - 0.12, M.ringMat);
  torus(GAMES.r + 0.05, 0.035, -GAMES.x, GAMES.y, BACK_Z - 0.12, M.ringMat);
  torus(EXEL.r + 0.05, 0.035, EXEL.x, EXEL.y, BACK_Z - 0.12, M.ringMat);

  // ---- the gear train
  const gearG = new THREE.Group(); group.add(gearG);
  const arborObj = {};
  const gearObjs = [];
  for (const a of Object.values(T.arbors)) {
    const o = new THREE.Group(); o.position.set(a.x, a.y, 0); gearG.add(o); arborObj[a.id] = o;
    const z0 = Math.max(BACK_Z + 0.1, a.zmin - 0.25), z1 = Math.min(FRONT_Z - 0.1, a.zmax + 0.25);
    const sh = new THREE.CylinderGeometry(0.1, 0.1, z1 - z0, 10); sh.rotateX(Math.PI / 2); sh.translate(0, 0, (z0 + z1) / 2);
    add(o, sh, M.pointer, { name: 'arbor' });
  }
  let seed = 1;
  for (const g of T.gears) {
    const geo = gearGeometry(g.n, { th: g.th, spokes: g.spokes, seed: seed++ });
    const m = add(arborObj[g.arbor], geo, g.n > 100 ? M.gearMat : (seed % 2 ? M.gearMat : M.gearMat2), { name: 'gear:' + g.id });
    m.position.z = g.z;
    // a collar on each side of the gear
    const col = new THREE.CylinderGeometry(0.2, 0.2, g.th + 0.16, 12); col.rotateX(Math.PI / 2);
    const c = add(arborObj[g.arbor], col, M.gearMat2); c.position.z = g.z;
    gearObjs.push({ g, mesh: m, arbor: g.arbor, home: new THREE.Vector3(T.arbors[g.arbor].x, T.arbors[g.arbor].y, g.z) });
  }
  // epicyclic planet gears riding on b1 (in front of it), meshing with a fixed central gear
  const SUNG = 40, PLAN = 22;
  const fixedSun = add(gearG, gearGeometry(SUNG, { th: 0.2, spokes: 0, seed: 91 }), M.gearMat2, { name: 'gear:fixed' });
  fixedSun.position.set(DIAL.x, DIAL.y, 3.25);
  const planets = [];
  for (let k = 0; k < 4; k++) {
    const m = add(gearG, gearGeometry(PLAN, { th: 0.2, spokes: 0, seed: 60 + k }), M.gearMat, { name: 'gear:planet' + k });
    planets.push(m);
  }
  // the crank: a shaft out of the right side, an arm and a wooden knob; inside, a crown gear on b1's rim
  const crank = new THREE.Group(); crank.position.set(hw - 0.4, DIAL.y, 2.0); group.add(crank);
  { const s = new THREE.CylinderGeometry(0.18, 0.18, 3.6, 14); s.rotateZ(Math.PI / 2); s.translate(0.6, 0, 0); add(crank, s, M.pointer, { name: 'crank' });
    const arm = new THREE.BoxGeometry(0.35, 4.2, 0.45); arm.translate(2.3, 2.0, 0); add(crank, arm, M.pointer);
    const pin = new THREE.CylinderGeometry(0.12, 0.12, 1.2, 10); pin.rotateZ(Math.PI / 2); pin.translate(2.9, 3.9, 0); add(crank, pin, M.pointer);
    const knob = new THREE.CylinderGeometry(0.42, 0.36, 2.0, 18); knob.rotateZ(Math.PI / 2); knob.translate(3.9, 3.9, 0); add(crank, knob, M.woodX);
    const crown = crownGeometry(30, 1.0); crown.rotateY(Math.PI / 2); crown.translate(-1.55, 0, 0);
    add(crank, crown, M.gearMat, { name: 'gear:crown' }); }
  // the pin-and-slot pair riding on the Saros wheel (k1 drives k2 through a pin in a slot; axes offset)
  const eA = T.arbors.e;
  const PS = { r: 2.6, ang0: 0.7, off: 0.11 };           // where on e3 (radius, angle), axis offset (cm, ~1.1 mm)
  const pinPair = new THREE.Group(); gearG.add(pinPair);
  const k1 = add(pinPair, gearGeometry(50, { th: 0.2, spokes: 0, seed: 71 }), M.gearMat, { name: 'gear:k1' });
  const k2 = add(pinPair, gearGeometry(50, { th: 0.2, spokes: 0, seed: 72 }), M.gearMat2, { name: 'gear:k2' });
  k1.position.z = -2.35; k2.position.z = -2.05;
  const pinM = add(k1, new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8).rotateX(Math.PI / 2).translate(0.8, 0, 0.25), M.silver, { name: 'pin' });
  // the slot: a dark radial cut on k2 (a thin box drawn just above its face)
  add(k2, new THREE.BoxGeometry(0.75, 0.13, 0.03).translate(0.8, 0, 0.12), M.black, { ghost: false });

  // ---- the front display
  const front = new THREE.Group(); front.position.set(DIAL.x, DIAL.y, FRONT_Z + 0.11); group.add(front);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16), new THREE.MeshStandardMaterial({ color: '#2E5D7A', roughness: 0.5, metalness: 0.1 }));
  earth.position.z = 0.45; front.add(earth); meshes.push({ mesh: earth, normal: earth.material, ghostable: true });
  const planetRings = [];
  for (const [name, r, rate, colr] of PLANETS) {
    const ringG = new THREE.Group(); front.add(ringG);
    const rg = new THREE.RingGeometry(r - 0.07, r + 0.07, 128, 1);
    const rm = add(ringG, rg, M.ringMat, { name: 'ring:' + name }); rm.position.z = 0.02 + planetRings.length * 0.025;
    const bead = add(ringG, new THREE.SphereGeometry(0.2, 20, 12), new THREE.MeshPhysicalMaterial({ color: colr, roughness: 0.12, metalness: 0, clearcoat: 1, transmission: 0.0 }), { name: 'bead:' + name });
    bead.position.set(0, r, 0.15 + planetRings.length * 0.025);
    planetRings.push({ g: ringG, rate, name, bead });
  }
  const ptr = (len, w, z, mat, name) => {
    const g = new THREE.Group(); front.add(g);
    const shape = new THREE.Shape(); shape.moveTo(-w, -0.9); shape.lineTo(w, -0.9); shape.lineTo(w * 0.45, len); shape.lineTo(0, len + 0.35); shape.lineTo(-w * 0.45, len); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    const m = add(g, geo, mat, { name }); m.position.z = z;
    return g;
  };
  const sunP = ptr(6.75, 0.16, 0.42, M.gold, 'ptr:sun');
  const sunDisc = add(sunP, new THREE.CylinderGeometry(0.5, 0.5, 0.14, 32).rotateX(Math.PI / 2), M.gold, { name: 'sun' });
  sunDisc.position.set(0, 6.0, 0.52);
  for (let k = 0; k < 12; k++) { const ray = new THREE.ConeGeometry(0.09, 0.32, 4); ray.translate(0, 0.66, 0); ray.rotateZ((k / 12) * TAU); ray.translate(0, 6.0, 0.52); add(sunP, ray, M.gold); }
  const moonP = ptr(6.6, 0.11, 0.62, M.silver, 'ptr:moon');
  const moonBall = new THREE.Group(); moonBall.position.set(0, 2.95, 0.95); moonP.add(moonBall);
  const hemi = (mat) => new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16, 0, Math.PI), mat);
  const mbS = hemi(M.silver), mbD = hemi(M.black); mbD.rotation.y = Math.PI;
  moonBall.add(mbS, mbD); for (const m of [mbS, mbD]) { m.castShadow = true; meshes.push({ mesh: m, normal: m.material, ghostable: true }); }
  const cap = add(front, new THREE.CylinderGeometry(0.28, 0.32, 0.3, 20).rotateX(Math.PI / 2), M.gold); cap.position.z = 1.05;

  // ---- the back display: spiral pointers with followers, the games and Exeligmos pointers
  const back = new THREE.Group(); back.position.z = BACK_Z - 0.11; group.add(back);
  const bptr = (D, len, name) => {
    const g = new THREE.Group(); g.position.set(-D.x, D.y, 0); back.add(g);
    const arm = new THREE.BoxGeometry(0.22, len, 0.06); arm.translate(0, len / 2 - 0.6, -0.12);
    add(g, arm, M.goldMatte, { name });
    const fol = new THREE.Group(); g.add(fol);
    add(fol, new THREE.CylinderGeometry(0.17, 0.17, 0.24, 16).rotateX(Math.PI / 2), M.gold, { name: name + ':follower' }).position.z = -0.22;
    add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.25, 16).rotateX(Math.PI / 2), M.gold).position.z = -0.2;
    return { g, fol };
  };
  const metaP = bptr(META, META.r1 + 0.9, 'ptr:meta'), sarosP = bptr(SAROS, SAROS.r1 + 0.9, 'ptr:saros');
  const small = (D, name) => {
    const g = new THREE.Group(); g.position.set(-D.x, D.y, 0); back.add(g);
    const s = new THREE.Shape(); s.moveTo(-0.13, -0.3); s.lineTo(0.13, -0.3); s.lineTo(0.05, D.r * 0.92); s.lineTo(0, D.r * 1.0); s.lineTo(-0.05, D.r * 0.92); s.closePath();
    add(g, new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), M.goldMatte, { name }).position.z = -0.24;
    add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.2, 12).rotateX(Math.PI / 2), M.goldMatte).position.z = -0.2;
    g.rotation.y = 0; return g;
  };
  const gamesP = small(GAMES, 'ptr:games'), callP = small({ ...GAMES, x: -GAMES.x }, 'ptr:call'), exelP = small(EXEL, 'ptr:exel');
  // glowing cell markers (the glyph that lights up, the games quarter that lights up)
  // (the back is seen from behind: a point at view-x X on the engraving sits at machine x = -X)
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.2, 0.45), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cellGlow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), glowMat); cellGlow.position.z = BACK_Z - 0.14; group.add(cellGlow);
  const quarterGlowMat = glowMat.clone();
  const quarterGlow = new THREE.Mesh(new THREE.RingGeometry(GAMES.r * 0.4, GAMES.r * 0.98, 24, 1, Math.PI / 2, TAU / 4), quarterGlowMat);
  quarterGlow.position.set(-GAMES.x, GAMES.y, BACK_Z - 0.14); group.add(quarterGlow);

  // ------------------------------------------------------------------ state
  const gearById = Object.fromEntries(gearObjs.map((o) => [o.g.id, o]));
  let mode = 'normal';
  function setMode(m) {
    if (m === mode) return; mode = m;
    for (const e of meshes) e.mesh.material = m === 'ghost' && e.ghostable ? ghost : e.normal;
  }
  /** Moon pointer anomaly from the pin-and-slot: the follower's angle given the driver's (offset axes). */
  const pinSlot = (th, off = PS.off, rp = 0.8) => { const px = rp * Math.cos(th) + off, py = rp * Math.sin(th); return Math.atan2(py, px); };
  function set(s) {
    const yrs = s.years ?? 0;
    const inA = TAU * yrs;
    for (const a of Object.values(T.arbors)) arborObj[a.id].rotation.z = -(a.ratio * inA + a.phase);
    // epicyclic planets on b1
    const bA = -(T.arbors.b.ratio * inA + T.arbors.b.phase);
    const dPl = R(SUNG) + R(PLAN);
    planets.forEach((m, k) => {
      const c = bA + (k / 4) * TAU + 0.4;
      m.position.set(DIAL.x + Math.cos(c) * dPl, DIAL.y + Math.sin(c) * dPl, 3.25);
      m.rotation.z = c * (1 + SUNG / PLAN) + Math.PI / PLAN;
    });
    crank.rotation.x = -(s.crank ?? inA * (224 / 30));
    // pin-and-slot pair rides on e3
    const eAng = -(T.arbors.e.ratio * inA + T.arbors.e.phase);
    const pos = new THREE.Vector2(eA.x + Math.cos(eAng + PS.ang0) * PS.r, eA.y + Math.sin(eAng + PS.ang0) * PS.r);
    pinPair.position.set(pos.x, pos.y, 0);
    const th1 = inA * 1.7 + 0.3;
    k1.rotation.z = th1; k2.position.set(PS.off, 0, -2.05); k2.rotation.z = pinSlot(th1);
    // front
    const sunAng = -inA;
    sunP.rotation.z = sunAng;
    const mean = inA * MOON_RATE;
    const moonAng = -(mean + 0.11 * Math.sin(mean * 0.991 + 0.4));           // the pin-and-slot's variation (~6 deg)
    moonP.rotation.z = moonAng;
    // phase: the ball turns once per synodic month; silver faces the viewer at full moon
    const phase = moonAng - sunAng;
    moonBall.rotation.y = -phase + Math.PI / 2;
    for (const p of planetRings) { p.g.rotation.z = -inA * p.rate - p.rate * 7.3; p.bead.visible = (s.corr ?? 0) < 0.35 && (s.vanish ?? 0) < 0.45; }
    earth.visible = mbS.visible = mbD.visible = (s.vanish ?? 0) < 0.5;
    // back
    const months = yrs * MONTHS_PER_YEAR + (s.monthOff ?? 0);
    const place = (P, D, frac) => {
      const th = (((frac % 1) + 1) % 1) * D.turns * TAU;
      P.g.rotation.z = th;                       // seen from behind, + turns clockwise
      P.fol.position.set(0, spiralR(D, th), 0);
    };
    place(metaP, META, months / 235);
    place(sarosP, SAROS, months / 223);
    gamesP.rotation.z = (s.gamesAng ?? ((yrs / 4) % 1) * TAU) + TAU / 8;
    callP.rotation.z = ((yrs / 76) % 1) * TAU;
    exelP.rotation.z = ((months / 669) % 1) * TAU;
    // highlights
    glowMat.opacity = s.cellGlow ?? 0;
    if (s.cell != null) {
      const th = ((s.cell + 0.5) / 223) * SAROS.turns * TAU, r = spiralR(SAROS, th), a = Math.PI / 2 - th;
      cellGlow.position.set(-(SAROS.x + Math.cos(a) * r), SAROS.y + Math.sin(a) * r, BACK_Z - 0.14);
    }
    quarterGlowMat.opacity = (s.quarterGlow ?? 0) * 0.14;
    quarterGlow.rotation.z = (s.quarter ?? 1) * TAU / 4;
    // exploded view: every gear slides out along z (and fans out) by `explode`
    const ex = s.explode ?? 0;
    const gh = (s.mode ?? 'normal') === 'ghost';
    caseG.visible = (s.caseOn ?? true) && !gh;
    plateF.visible = plateB.visible = (s.platesOn ?? true) && !gh;
    front.visible = back.visible = (s.dialsOn ?? true) && !gh;
    for (const r of bezels) r.visible = plateF.visible;
    for (const o of gearObjs) {
      const sp = o.g.z;
      o.mesh.position.z = sp + ex * sp * 3.2;
    }
    setMode(s.mode ?? 'normal');
  }
  return { group, set, T, gearObjs, gearById, arborObj, meshes, M, crank, front, back, k1, k2, pinPair, moonP, sunP, moonBall, gamesP,
    sarosP, metaP, plateF, plateB, caseG, gearG, PS, pinSlot, setMode };
}
