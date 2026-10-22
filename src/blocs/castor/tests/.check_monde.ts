// script de contrôle hors rendu (temps de construction, faces, caméra sous le sol)
import { getMonde } from '../monde';
import { buildMeshes } from '../../kit/voxel';
import { camAt } from '../camera';
import { defaultTint } from '../../kit/World';
const t0 = performance.now();
const m = getMonde();
const t1 = performance.now();
const meshes = buildMeshes(m.grid, { tint: defaultTint });
const t2 = performance.now();
const faces = (meshes.solid.index!.count + meshes.water.index!.count) / 6;
console.log('grille ms', (t1 - t0).toFixed(0), 'maillage ms', (t2 - t1).toFixed(0), 'faces', faces, 'dont eau', meshes.water.index!.count / 6);
console.log('hero', m.hero, 'ends', m.damEnds, 'log', m.logSpot, 'family', JSON.stringify(m.family));
for (let f = 0; f < 300; f += 1) {
  const c = camAt(f);
  const [x, y, z] = c.pos;
  let top = -1;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) top = Math.max(top, m.grid.top(Math.floor(x + dx * 0.3), Math.floor(z + dz * 0.3)) + 1);
  if (y - top < 0.4 || f % 15 === 0) console.log('f', f, 'pos', c.pos.map((v) => v.toFixed(1)).join(','), 'sol', top, y - top < 0.4 ? '!!! TROP BAS' : '');
}
