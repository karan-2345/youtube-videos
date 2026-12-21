// scenes/3d/lib/train.js -- the gear train of the reconstruction, as plain numbers (no three.js, so Node can check it).
// Units: centimetres in the mechanism's frame: x across the box (-8..8), y up (-16..16), z from the back plate (-3.6)
// to the front plate (+3.6). Every gear has the same tooth pitch (the real teeth are ~1.5 mm), so two gears mesh
// when their centres are r1 + r2 apart, and the train turns with the right ratios and with teeth that interlock:
//   angle(arbor) = ratio * input + phase.
// The layout is a free reconstruction in the spirit of Freeth et al. (2006, 2021): the four-spoked main wheel b1
// behind the front dial, the big 223-tooth Saros wheel e3 behind the lower back dial with the pin-and-slot pair riding
// on it, and trains climbing to the upper back dial (calendar, games).
export const PITCH = 0.18;
export const R = (n) => (n * PITCH) / (2 * Math.PI);

export function buildTrain() {
  const arbors = {}, gears = [];
  const arbor = (id, x, y, ratio, phase) => (arbors[id] = { id, x, y, ratio, phase, zmin: 9, zmax: -9 });
  const gear = (id, a, n, z, o = {}) => {
    const g = { id, arbor: a, n, z, r: R(n), th: o.th ?? 0.22, spokes: o.spokes ?? (n > 60 ? 4 : n > 30 ? 3 : 0), ...o };
    gears.push(g);
    const A = arbors[a]; A.zmin = Math.min(A.zmin, z - 0.3); A.zmax = Math.max(A.zmax, z + 0.3);
    return g;
  };
  const byId = (id) => gears.find((g) => g.id === id);
  // a new arbor driven by gear `via` (on an existing arbor), in direction `deg`, carrying gear `id` with n teeth
  const mesh = (aid, via, deg, id, n, z, o = {}) => {
    const P = byId(via), PA = arbors[P.arbor];
    const phi = (deg * Math.PI) / 180, d = P.r + R(n);
    const ratio = (-PA.ratio * P.n) / n;
    const phase = phi + Math.PI - Math.PI / n + ((phi - PA.phase) * P.n) / n;
    arbor(aid, PA.x + d * Math.cos(phi), PA.y + d * Math.sin(phi), ratio, phase);
    return gear(id, aid, n, z, o);
  };

  // the input: b1 turns once a year (the Sun pointer rides on its arbor)
  arbor('b', 0, 0.6, 1, 0);
  gear('b1', 'b', 224, 2.85, { spokes: 4, th: 0.26, hero: true });
  gear('b2', 'b', 64, 1.75);
  // the Moon train towards the lower back dial (Saros)
  mesh('c', 'b2', -38, 'c1', 38, 1.75);
  gear('c2', 'c', 48, 0.65);
  mesh('d', 'c2', -72, 'd1', 24, 0.65);
  gear('d2', 'd', 127, -0.45, { spokes: 4 });
  mesh('e', 'd2', -128, 'e2', 32, -0.45);
  gear('e3', 'e', 223, -2.75, { spokes: 4, th: 0.26 });            // the Saros wheel
  gear('e1', 'e', 32, -1.6);
  // the pin-and-slot pair rides on e3 (see machine.js), so it is not part of this rigid train
  mesh('g', 'e1', 160, 'g1', 54, -1.6);
  gear('g2', 'g', 20, -0.45, { spokes: 0 });
  mesh('h', 'g2', 205, 'h1', 60, -0.45);
  gear('h2', 'h', 15, 0.65, { spokes: 0 });
  // up towards the calendar (Metonic) and games dials on the upper back
  mesh('l', 'b1', 74, 'l1', 38, 2.85);
  gear('l2', 'l', 53, 1.75);
  mesh('m', 'l2', 128, 'm1', 96, 1.75, { spokes: 4 });
  gear('m2', 'm', 15, 0.65, { spokes: 0 });
  mesh('n', 'm2', 12, 'n1', 53, 0.65);
  gear('n2', 'n', 15, -0.45, { spokes: 0 });
  mesh('o', 'n2', 80, 'o1', 57, -0.45);
  gear('o2', 'o', 15, -1.6, { spokes: 0 });
  mesh('p', 'o2', -40, 'p1', 60, -1.6);                             // the games (Olympiad) dial arbor
  gear('p2', 'p', 12, -2.75, { spokes: 0 });
  mesh('q', 'p2', 210, 'q1', 60, -2.75);
  // more train in the lower left, behind the Saros wheel's arbor (calendar corrections, Exeligmos)
  mesh('i', 'h1', 250, 'i1', 40, -0.45);
  gear('i2', 'i', 22, 0.65, { spokes: 0 });
  mesh('j', 'i2', 300, 'j1', 48, 0.65);
  gear('j2', 'j', 16, -1.6, { spokes: 0 });
  mesh('k', 'j2', 20, 'k1', 36, -1.6);
  return { arbors, gears, byId };
}

/** Pairs of gears in the same layer that overlap without meshing (for the Node check). */
export function clashes(T) {
  const out = [];
  for (let i = 0; i < T.gears.length; i++) for (let j = i + 1; j < T.gears.length; j++) {
    const a = T.gears[i], b = T.gears[j];
    if (a.arbor === b.arbor) continue;
    if (Math.abs(a.z - b.z) > 0.4) continue;
    const A = T.arbors[a.arbor], B = T.arbors[b.arbor];
    const d = Math.hypot(A.x - B.x, A.y - B.y), s = a.r + b.r;
    if (Math.abs(d - s) < 1e-6) continue;           // meshing
    if (d < s + 0.25) out.push(`${a.id}-${b.id} d=${d.toFixed(2)} need ${(s + 0.25).toFixed(2)}`);
  }
  // arbors (shafts r 0.12) through other gears' discs (outside their hub)
  for (const g of T.gears) for (const A of Object.values(T.arbors)) {
    if (A.id === g.arbor) continue;
    if (g.z < A.zmin - 0.2 || g.z > A.zmax + 0.2) continue;
    const G = T.arbors[g.arbor];
    const d = Math.hypot(A.x - G.x, A.y - G.y);
    if (d < g.r + 0.15) out.push(`shaft ${A.id} through ${g.id}`);
  }
  for (const A of Object.values(T.arbors)) if (Math.abs(A.x) > 7.6 || Math.abs(A.y) > 15.5) out.push(`arbor ${A.id} out of box ${A.x.toFixed(1)},${A.y.toFixed(1)}`);
  for (const g of T.gears) { const A = T.arbors[g.arbor]; if (Math.abs(A.x) + g.r > 7.9 || Math.abs(A.y) + g.r > 15.8) out.push(`gear ${g.id} sticks out`); }
  return out;
}
