// scenes/3d/lib/layout.js -- the plan of the underground city, as data (metres).
//
// x runs left-right along the cut, y is up (the ground is y = 0), z points at the viewer: the city is cut open on the
// plane z = 0 like an ant farm, and everything carved lies at z < 0 (rooms run back 6 to 12 m into the rock).
// Level 0 is the 1963 house's cellar; levels 1-8 are the city's floors, about 85 m down to the water in the well.
//
// A simplified, compressed layout (labelled on screen): the real Derinkuyu sprawls on every side.

export const LV = [0, -8, -16.5, -25.5, -34.5, -44.5, -54.5, -64.5, -75];       // floor y of level 0..8
export const WATER_Y = -83.2;                                                    // water in the deepest well
export const BOTTOM_Y = -85;                                                     // the "85 m" mark

// rooms: x0, x1 (along the cut), lvl (floor = LV[lvl] unless y given), h, zb (back wall z), kind, arch (0 flat .. 1 round)
export const ROOMS = [
  // level 0: the house cellar (1963)
  { id: 'cellar', x0: -15.2, x1: -8.4, lvl: 0, y: -3.4, h: 2.9, zb: -6.0, kind: 'cellar', arch: 0.40 },
  // level 1
  { id: 'stable', x0: -21, x1: -11, lvl: 1, h: 3.4, zb: -9, kind: 'stable', arch: 0.50 },
  { id: 'hallA', x0: -6.5, x1: 1.2, lvl: 1, h: 3.2, zb: -7.5, kind: 'store', arch: 0.60 },
  { id: 'press', x0: 4, x1: 12, lvl: 1, h: 3.3, zb: -7, kind: 'press', arch: 0.60 },
  // level 2
  { id: 'school', x0: -24.5, x1: -12, lvl: 2, h: 4.8, zb: -10.5, kind: 'school', arch: 1.00 },
  { id: 'live2', x0: -7.2, x1: 0.8, lvl: 2, h: 3.2, zb: -7, kind: 'live', arch: 0.60 },
  { id: 'kitchen', x0: 4.5, x1: 12.5, lvl: 2, h: 3.4, zb: -6.5, kind: 'kitchen', arch: 0.50 },
  // level 3
  { id: 'live3', x0: -16.5, x1: -8, lvl: 3, h: 3.1, zb: -6.5, kind: 'live', arch: 0.60 },
  { id: 'well3', x0: -6.2, x1: 0.4, lvl: 3, h: 3.1, zb: -6, kind: 'live', arch: 0.60 },
  { id: 'store3', x0: 3.8, x1: 14.2, lvl: 3, h: 3.2, zb: -8, kind: 'jars', arch: 0.40 },
  // level 4: the great hall with rock pillars
  { id: 'hall4', x0: -12.5, x1: 6.2, lvl: 4, h: 3.7, zb: -12, kind: 'hall', arch: 0.40, pillars: true },
  { id: 'live4', x0: 9.8, x1: 16.2, lvl: 4, h: 3.0, zb: -6, kind: 'live', arch: 0.60 },
  // level 5
  { id: 'live5', x0: -22.5, x1: -14, lvl: 5, h: 3.0, zb: -6.5, kind: 'live', arch: 0.60 },
  { id: 'well5', x0: -7.2, x1: 1.2, lvl: 5, h: 3.1, zb: -7, kind: 'live', arch: 0.50 },
  { id: 'arm5', x0: 5, x1: 13, lvl: 5, h: 3.0, zb: -6.5, kind: 'store', arch: 0.50 },
  // level 6
  { id: 'live6a', x0: -14.5, x1: -6, lvl: 6, h: 3.0, zb: -6, kind: 'live', arch: 0.60 },
  { id: 'live6b', x0: 3, x1: 11.2, lvl: 6, h: 2.9, zb: -6, kind: 'live', arch: 0.60 },
  // level 7
  { id: 'live7a', x0: -7.4, x1: 0.6, lvl: 7, h: 2.9, zb: -6, kind: 'live', arch: 0.60 },
  { id: 'live7b', x0: 5.5, x1: 13.2, lvl: 7, h: 2.9, zb: -6, kind: 'live', arch: 0.50 },
  // level 8: the church (cross-shaped, a dome over the crossing) and the start of the long tunnel
  { id: 'chapel', x0: -17, x1: -5, lvl: 8, h: 3.6, zb: -7, kind: 'chapel', arch: 0.80 },
  { id: 'live8', x0: 1, x1: 9, lvl: 8, h: 3.0, zb: -6, kind: 'live', arch: 0.60 },
  // in-between floors and side rooms (the real plan is a dense warren)
  { id: 'cellar2', x0: 14.3, x1: 20.3, lvl: 1, y: -3.7, h: 2.6, zb: -6, kind: 'store', arch: 0.5 },
  { id: 'cellar3', x0: -4.8, x1: 2.4, lvl: 1, y: -3.7, h: 2.6, zb: -6.5, kind: 'live', arch: 0.6 },
  { id: 'mid1', x0: -10.4, x1: -5.2, lvl: 1, y: -12.6, h: 2.6, zb: -6, kind: 'live', arch: 0.6 },
  { id: 'live3w', x0: -25.5, x1: -19.4, lvl: 3, h: 3.0, zb: -6, kind: 'live', arch: 0.6 },
  { id: 'live4w', x0: -26.5, x1: -21.6, lvl: 4, h: 3.0, zb: -6, kind: 'store', arch: 0.5 },
  { id: 'mid4e', x0: 13.4, x1: 19.0, lvl: 4, y: -39.8, h: 2.6, zb: -6, kind: 'live', arch: 0.6 },
  { id: 'mid5w', x0: -26.5, x1: -20.6, lvl: 5, y: -49.8, h: 2.6, zb: -6, kind: 'store', arch: 0.55 },
  { id: 'mid5e', x0: 13.6, x1: 19.4, lvl: 5, y: -49.8, h: 2.6, zb: -6, kind: 'live', arch: 0.5 },
  { id: 'live6w', x0: -25, x1: -17.6, lvl: 6, h: 2.9, zb: -6, kind: 'live', arch: 0.6 },
  { id: 'live6e', x0: 14.2, x1: 19.4, lvl: 6, h: 2.8, zb: -6, kind: 'store', arch: 0.55 },
  { id: 'mid6', x0: -5.6, x1: 0.9, lvl: 6, y: -59.9, h: 2.5, zb: -6, kind: 'live', arch: 0.6 },
  { id: 'live7w', x0: -22.5, x1: -12.2, lvl: 7, h: 3.0, zb: -7.5, kind: 'stable', arch: 0.45 },
  { id: 'mid7e', x0: 11.2, x1: 17.2, lvl: 7, y: -70.0, h: 2.5, zb: -6, kind: 'live', arch: 0.55 },
  { id: 'crypt', x0: -25, x1: -19.4, lvl: 8, h: 2.8, zb: -6, kind: 'store', arch: 0.7 },
];

// tunnels: a and b are points on the floor centreline [x, y, z]; w wide, h high (arched top)
const S = (a, b, w = 1.3, h = 2.05, extra = {}) => ({ a, b, w, h, ...extra });
const Z = -0.12;                     // tunnels cut lengthwise: the cut runs just in front of their middle
export const TUNNELS = [
  // the hidden entrance from the surface down into the stable
  S([-31.6, 0.15, Z - 0.2], [-29.6, 0.0, Z - 0.2], 1.7, 2.4, { id: 'entryTop' }),
  S([-29.6, 0.0, Z - 0.2], [-21.0, -8, Z - 0.2], 1.7, 2.3, { id: 'entry', stairs: true }),
  // the 1963 man's tunnel: from behind the cellar wall down into the press room
  S([-8.7, -3.4, Z], [-7.2, -3.65, Z], 1.3, 2.0, { id: 'manA' }),
  S([-7.2, -3.65, Z], [-4.2, -8, Z], 1.3, 2.0, { id: 'manB', stairs: true, solid: -8.0 }),
  // the cellar stairs up into the house
  S([-8.3, 0.25, -1.4], [-11.0, -3.4, -1.4], 1.0, 2.3, { id: 'cellarStairs', stairs: true, solid: -3.45 }),
  // hallA -> live2 (steep)
  S([0.6, -8, Z], [6.4, -16.5, Z], 1.2, 2.0, { id: 'st12', stairs: true }),
  // stable -> school
  S([-13.2, -8, Z - 0.3], [-20.6, -16.5, Z - 0.3], 1.3, 2.0, { id: 'st12w', stairs: true }),
  // level corridors to the stair spine on the right
  S([11.5, -8, Z], [20.4, -8, Z], 1.25, 2.0, { id: 'c1' }),
  S([12.0, -16.5, Z], [27.4, -16.5, Z], 1.25, 2.0, { id: 'c2' }),
  S([13.7, -25.5, Z], [20.4, -25.5, Z], 1.25, 2.0, { id: 'c3' }),
  S([15.7, -34.5, Z], [27.4, -34.5, Z], 1.25, 2.0, { id: 'c4' }),
  S([12.5, -44.5, Z], [20.4, -44.5, Z], 1.25, 2.0, { id: 'c5' }),
  S([10.7, -54.5, Z], [27.4, -54.5, Z], 1.25, 2.0, { id: 'c6' }),
  S([12.7, -64.5, Z], [20.4, -64.5, Z], 1.25, 2.0, { id: 'c7' }),
  S([8.5, -75, Z], [33, -75.4, Z], 1.35, 2.1, { id: 'long' }),
  // the spine: switchback stairs on the right
  S([20.2, -8, Z], [27.2, -16.5, Z], 1.15, 2.0, { id: 's1', stairs: true }),
  S([27.2, -16.5, Z], [20.2, -25.5, Z], 1.15, 2.0, { id: 's2', stairs: true }),
  S([20.2, -25.5, Z], [27.2, -34.5, Z], 1.15, 2.0, { id: 's3', stairs: true }),
  S([27.2, -34.5, Z], [20.2, -44.5, Z], 1.15, 2.0, { id: 's4', stairs: true }),
  S([20.2, -44.5, Z], [27.2, -54.5, Z], 1.15, 2.0, { id: 's5', stairs: true }),
  S([27.2, -54.5, Z], [20.2, -64.5, Z], 1.15, 2.0, { id: 's6', stairs: true }),
  S([20.2, -64.5, Z], [27.2, -75, Z], 1.15, 2.0, { id: 's7', stairs: true }),
  // left links
  S([-14.6, -25.5, Z], [-20.6, -34.5, Z], 1.15, 2.0, { id: 'st34w', stairs: true }),
  S([-20.6, -34.5, Z], [-12.2, -34.5, Z], 1.2, 2.0, { id: 'c4w' }),
  S([-12.8, -34.5, Z], [-19.8, -44.5, Z], 1.15, 2.0, { id: 'st45w', stairs: true }),
  S([-14.6, -44.5, Z], [-7.2, -54.5, Z], 1.15, 2.0, { id: 'st56w', stairs: true }),
  S([-13.6, -54.5, Z], [-6.6, -64.5, Z], 1.15, 2.0, { id: 'st67', stairs: true }),
  S([0.2, -64.5, Z], [-6.5, -75, Z], 1.15, 2.0, { id: 'st78', stairs: true }),
  S([-12.4, -16.5, Z], [-7.0, -16.5, Z], 1.2, 2.0, { id: 'c2w' }),
  S([-8.2, -25.5, Z], [-6.0, -25.5, Z], 1.2, 2.0, { id: 'c3m' }),
  S([0.2, -25.5, Z], [4.0, -25.5, Z], 1.2, 2.0, { id: 'c3e' }),
  S([-6.2, -44.5, Z], [-14.2, -44.5, Z], 1.2, 2.0, { id: 'c5w' }),
  S([1.0, -44.5, Z], [5.2, -44.5, Z], 1.2, 2.0, { id: 'c5e' }),
  S([0.4, -64.5, Z], [5.7, -64.5, Z], 1.2, 2.0, { id: 'c7e' }),
  S([-5.2, -75, Z], [1.2, -75, Z], 1.2, 2.0, { id: 'c8' }),
  S([-6.0, -54.5, Z], [3.2, -54.5, Z], 1.2, 2.0, { id: 'c6m' }),
  S([-0.2, -16.5, Z], [4.7, -16.5, Z], 1.2, 2.0, { id: 'c2e' }),
  S([-11.2, -8, Z], [-6.3, -8, Z], 1.25, 2.0, { id: 'c1w' }),
  S([1.0, -8, Z], [4.2, -8, Z], 1.25, 2.0, { id: 'c1e' }),
];

// ventilation shafts: x, z, top, bottom, r (A is the deep one: it reaches the water and is a well)
export const SHAFTS = [
  { id: 'A', x: -3.0, z: -0.2, y0: 0.6, y1: -84.6, r: 0.62 },
  { id: 'B', x: -19.2, z: -0.2, y0: 0.6, y1: -44.0, r: 0.5 },
  { id: 'C', x: 6.6, z: -0.25, y0: 0.6, y1: -14.3, r: 0.5 },     // ends in the kitchen ceiling, over the oven
];

// doorways in back walls guarded by a rolling stone (x of the opening, the room, which side the stone rests on)
export const DOORS = [
  { room: 'hallA', x: -3.6, side: 1, hero: true },
  { room: 'live2', x: -1.0, side: -1 },
  { room: 'store3', x: 11.4, side: -1 },
  { room: 'hall4', x: -8.0, side: 1 },
  { room: 'arm5', x: 10.6, side: -1 },
  { room: 'live6b', x: 8.6, side: -1 },
  { room: 'live7b', x: 10.6, side: -1 },
  { room: 'live8', x: 6.6, side: -1 },
];
export const OVEN = { x: 6.6, z: -0.55, r: 0.55 };   // the tandir under shaft C
export const DOOR_R = 0.82, DOOR_T = 0.36, DOOR_W = 1.05, DOOR_H = 1.75;

export const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const floorOf = (r) => (r.y ?? LV[r.lvl]);

// the house of the man who found it (on the surface, cut open with the rest)
export const HOUSE = { x0: -16.2, x1: -7.6, z0: -8.2, z1: 1.0, h: 3.6, wall: 0.55, doorZ: -3.0 };
// the hidden entrance hut, and the village street (raiders, the crowd, the walkers of the loop)
export const ENTRY = { x0: -33.6, x1: -26.0, z0: -4.4, z1: 1.0, h: 2.7, doorX: -32.3 };   // cut open; door in the back wall
export const STREET_Z = -11.5;
