// scenes/3d/lib/layout.js -- the map of Commercial Street, Boston North End, 1919 (a reconstruction, metres).
// x runs along Commercial Street, +z toward the harbour, y up. The fluid simulation and the street builder both
// read this, so every wall the molasses meets is a wall you see.
export const TANK = { x: 0, z: 30, r: 13.7, h: 15.2, fill: 14.0 };        // 90 ft across, 50 ft tall, nearly full
export const STREET = { z0: -8.5, z1: 8.5 };                               // Commercial Street (cobbles), the El above
export const EL = { y: 7.4, cols: [-3.4, 3.4], pitch: 11, x0: -88, x1: 88 };
export const PIER_Z = 50;                                                  // the waterfront; the harbour beyond
export const DOMAIN = { x0: -84, x1: 84, z0: -48, z1: 58, cell: 0.6 };

// buildings: [x0, x1, z0, z1, height, kind, id]; kind: brick | wood | fire | shed | warehouse
// 'smash' = carried away by the wave (removed from the simulation's walls once the flow hits it hard)
export const BUILDINGS = [];
{
  // the North End side: four- and five-storey brick tenements in rows, broken by two side streets
  const rows = [[-90, -27], [-18, 13], [22, 90]];
  let k = 0;
  for (const [a, b] of rows) {
    let x = a;
    while (x < b - 3) {
      const w = Math.min(b - x, 6.5 + ((k * 37) % 5) * 0.9);
      const st = 3 + ((k * 13) % 3);
      BUILDINGS.push({ x0: x, x1: x + w, z0: -22, z1: -8.6, h: st * 3.3 + 0.8, storeys: st, kind: 'brick', id: 'b' + k, seed: k });
      x += w; k++;
    }
  }
  // behind them, a second row across a back street
  for (const [a, b] of [[-90, -27], [-18, 13], [22, 90]]) {
    let x = a;
    while (x < b - 3) {
      const w = Math.min(b - x, 7 + ((k * 29) % 4) * 1.1);
      const st = 4 + ((k * 7) % 2);
      BUILDINGS.push({ x0: x, x1: x + w, z0: -48, z1: -27.5, h: st * 3.3 + 0.8, storeys: st, kind: 'brick', id: 'b' + k, seed: k });
      x += w; k++;
    }
  }
  // the waterfront side
  BUILDINGS.push({ x0: -31, x1: -22, z0: 12, z1: 20, h: 7.4, storeys: 2, kind: 'wood', id: 'house1', smash: true, seed: 101 });
  BUILDINGS.push({ x0: -44, x1: -35, z0: 15, z1: 23, h: 7.6, storeys: 2, kind: 'wood', id: 'house2', smash: true, seed: 102 });
  BUILDINGS.push({ x0: 17, x1: 29, z0: 12, z1: 21, h: 4.6, storeys: 1, kind: 'shed', id: 'shed', smash: true, seed: 103 });
  BUILDINGS.push({ x0: 34, x1: 47, z0: 28, z1: 40, h: 8.2, storeys: 2, kind: 'fire', id: 'fire', smash: true, seed: 104 });
  BUILDINGS.push({ x0: -84, x1: -52, z0: 18, z1: 46, h: 11, storeys: 2, kind: 'warehouse', id: 'wh1', seed: 105 });
  BUILDINGS.push({ x0: 58, x1: 84, z0: 20, z1: 46, h: 10, storeys: 2, kind: 'warehouse', id: 'wh2', seed: 106 });
}
