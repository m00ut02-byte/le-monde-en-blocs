// Contrôle hors rendu du chapitre C5 : dégagement de la caméra, positions écran, visibilité (lancer de rayon).
// npx esbuild <ce fichier> --bundle --platform=node --outfile=<tmp>.cjs && node <tmp>.cjs
import { getMonde } from '../../../castor/monde';
import { B } from '../../../kit/voxel';
import { project, V3 } from '../../../kit/camera';
import { camC5, etatHumain, teteHumain, CASTOR_S10, HEROS, S10, S11, GRUE, TELEPORTE, DECOLLE, ATTERRIT, TAPE, MOT, PERPLEXE_0, CLIN, POUSSEE, LEVE_NEZ, LEVE_YEUX, REGARD_0 } from './plan';
import { G, pointTete, poseHumain } from '../../../persos/humain/poses';

const m = getMonde();
const g = m.grid;
const W = 1080, H = 1920;
const solide = (x: number, y: number, z: number) => {
  const id = g.get(Math.floor(x), Math.floor(y), Math.floor(z));
  return id !== B.air && id !== B.water && id !== B.reeds;
};
/** le point p est-il caché par un bloc depuis la caméra ? */
function cache(c: V3, p: V3): boolean {
  const n = 200;
  for (let i = 4; i < n - 4; i++) {
    const t = i / n;
    if (solide(c[0] + (p[0] - c[0]) * t, c[1] + (p[1] - c[1]) * t, c[2] + (p[2] - c[2]) * t)) return true;
  }
  return false;
}
console.log('temps', JSON.stringify({ S10: [S10.from, S10.to], S11: [S11.from, S11.to], TAPE, LEVE_YEUX, GRUE, TELEPORTE, DECOLLE, POUSSEE, ATTERRIT, PERPLEXE_0, REGARD_0, CLIN, LEVE_NEZ, MOT }));
/** sommet du chapeau de l'explorateur pendant 'victoire' (monde, approx. : lacet et roulis du corps négligés) */
function chapeau(f: number): V3 | null {
  const h = etatHumain(f);
  if (h.action !== 'victoire') return null;
  const p = poseHumain('victoire', h.f, 'explo');
  const t = pointTete(p, [0, G.tete / 2 + 0.26 + p.chapeau.dy, 0]);
  return [h.at[0] + p.pos[0] + t[0], h.at[1] + p.pos[1] + t[1] * p.s, h.at[2] + p.pos[2] + t[2]];
}
console.log('sol talus', g.top(212, 163) + 1, 'crete h', g.top(212, 168) + 1, 'castor', g.top(210, 166) + 1, 'mare', g.get(222, 18, 154), g.get(222, 18, 156), g.get(223, 18, 156));
const fmt = (p: { x: number; y: number; visible: boolean }) => `${p.x.toFixed(0)},${p.y.toFixed(0)}${p.visible ? '' : '(derriere)'}`;
const pas = Number(process.argv[2] ?? 2), de = Number(process.argv[3] ?? S10.from), a = Number(process.argv[4] ?? S11.to);
for (let f = de; f < a; f += pas) {
  const c = camC5(f);
  const [x, y, z] = c.pos;
  let top = -1;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) top = Math.max(top, g.top(Math.floor(x + dx * 0.4), Math.floor(z + dz * 0.4)) + 1);
  const h = etatHumain(f);
  const tete = teteHumain(f);
  const pied = h.at;
  const ct: V3 = [CASTOR_S10[0], CASTOR_S10[1] + 0.7, CASTOR_S10[2]];
  const hv = cache(c.pos, tete) ? 'cachee' : 'VUE';
  const cv = f < S11.from ? (cache(c.pos, ct) ? 'cache' : 'vu') : '';
  const castorP = f < S11.from ? project(c, ct, W, H) : project(c, [HEROS[0], HEROS[1] + 0.75, HEROS[2]], W, H);
  console.log(
    f,
    'cam', c.pos.map((v) => v.toFixed(1)).join(','),
    'marge', (y - top).toFixed(2), y - top < 0.4 ? '!!!' : '',
    '| tete H', fmt(project(c, tete, W, H)), hv, 'pied', fmt(project(c, pied, W, H)),
    '| castor', fmt(castorP), cv,
    (() => { const ch = chapeau(f); if (!ch) return ''; const q = project(c, ch, W, H); return `| chapeau ${fmt(q)} ${cache(c.pos, ch) ? 'cache' : 'VU'}${q.y < 200 ? ' !!!HAUT' : ''}`; })(),
  );
}
